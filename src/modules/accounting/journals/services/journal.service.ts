import { randomUUID } from 'node:crypto';

import { type Db, ObjectId } from 'mongodb';

import { ACCOUNTING_JOURNALS_MODULE } from '../constants';
import { AccountingJournalEntity, type IAccountingJournal } from '../entities/entity';
import { CreateManyRepository } from '../repositories/create-many.repository';
import { toDebitCredit } from '../utils/to-debit-credit';

/** Largest difference posted to the diff account. Larger ones are rejected. */
const MAX_DIFF = 1;

/** Amounts are compared to 4 decimals, as whole numbers. */
const SCALE = 10_000;
const toUnits = (amount: number) => Math.round(amount * SCALE);

/** Returns the account that receives differences, taken from settings. */
export type IGetDiffAccountId = () => Promise<string | undefined>;

/** Contract for journal operations. */
export interface IAccountingJournalService {
  /**
   * Posts the pairs of one journal posting.
   *
   * @param pairs - Debit and credit pairs of one transaction.
   * @returns IDs and number of the inserted lines.
   */
  posting(pairs: IJournalPair[]): Promise<ICreateManyResponse>

  /**
   * Cancels all posted lines of a document.
   *
   * @param sourceType - Type of the source document.
   * @param sourceId - ID of the source document.
   * @param userId - User who triggers the reversal.
   */
  reverse(sourceType: string, sourceId: string, userId?: string): Promise<void>
}

/**
 * Input data for one journal line. The service sets the status and pair_id.
 */
export type IAccountingJournalEntries = Omit<IAccountingJournal, '_id' | 'status' | 'pair_id'> &
  Required<Pick<IAccountingJournal,
    | 'date'
    | 'source_type'
    | 'source_id'
    | 'chart_of_account_id'
    | 'description'
    | 'debit'
    | 'credit'
  >>;

/** One debit line and the credit line that offsets it, chosen by the caller. */
export type IJournalPair = [debit: IAccountingJournalEntries, credit: IAccountingJournalEntries];

/** A line with the ID of its pair. */
type IPairedEntry = IAccountingJournalEntries & { pair_id: string };

/** Response returned after creating journal lines. */
export interface ICreateManyResponse {
  inserted_ids: string[]
  inserted_count: number
}

/**
 * Service for creating and reversing journal entries.
 *
 * Line status:
 * - posted: active line.
 * - reversed: original line that has been cancelled.
 * - reversal: line that cancels a reversed line.
 */
export class JournalService implements IAccountingJournalService {
  private createManyRepository;

  /**
   * @param database - MongoDB database instance.
   * @param options - MongoDB options. Pass the transaction session here.
   * @param getDiffAccountId - Reads the differences account from settings.
   */
  constructor(
    public database: Db,
    public options?: Record<string, unknown>,
    public getDiffAccountId?: IGetDiffAccountId,
  ) {
    this.createManyRepository = new CreateManyRepository(this.database, this.options);
  }

  /**
   * Posts the pairs of one journal posting.
   *
   * @param pairs - Debit and credit pairs of one transaction.
   * @throws Error when a line is invalid or a pair differs by too much.
   */
  async posting(pairs: IJournalPair[]): Promise<ICreateManyResponse> {
    return await this.insert(pairs, 'posted');
  }

  /**
   * Cancels all posted lines of a document. Call it inside a transaction.
   *
   * @param sourceType - Type of the source document.
   * @param sourceId - ID of the source document.
   * @param userId - User who triggers the reversal.
   */
  async reverse(sourceType: string, sourceId: string, userId?: string): Promise<void> {
    const collection = this.database.collection(ACCOUNTING_JOURNALS_MODULE.COLLECTION);

    const postedLines = await collection
      .find({ source_type: sourceType, source_id: new ObjectId(sourceId), status: 'posted' }, this.options)
      .toArray();

    if (!postedLines.length) {
      return;
    }

    const toReversal = (line: (typeof postedLines)[number]): IAccountingJournalEntries => ({
      date: line['date'],
      source_type: sourceType,
      source_id: sourceId,
      chart_of_account_id: String(line['chart_of_account_id']),
      // Add optional fields only when the original line has them.
      ...(line['allocation_id'] && { allocation_id: String(line['allocation_id']) }),
      ...(line['subledger_type'] && { subledger_type: line['subledger_type'] }),
      ...(line['subledger_id'] && { subledger_id: String(line['subledger_id']) }),
      created_by_id: userId,
      description: `[Reversal] ${line['description'] ?? ''}`.trim(),
      debit: line['credit'],
      credit: line['debit'],
    });

    const grouped = new Map<string, typeof postedLines>();

    for (const line of postedLines) {
      const key = String(line['pair_id']);
      grouped.set(key, [...(grouped.get(key) ?? []), line]);
    }

    const reversals = [...grouped.values()].map((lines): IJournalPair => {
      const debit = lines.find((line) => line['debit'] > 0);
      const credit = lines.find((line) => line['credit'] > 0);

      if (lines.length !== 2 || !debit || !credit || !debit['pair_id']) {
        throw new Error('Cannot reverse: posted lines are not paired.');
      }

      // The original credit line becomes the reversal debit line.
      return [toReversal(credit), toReversal(debit)];
    });

    await this.insert(reversals, 'reversal');

    await collection.updateMany(
      { _id: { $in: postedLines.map((line) => line._id) } },
      { $set: { status: 'reversed' } },
      this.options,
    );
  }

  /** Validates, pairs and saves lines with the given status. */
  private async insert(
    pairs: IJournalPair[],
    status: 'posted' | 'reversal',
  ): Promise<ICreateManyResponse> {
    if (!pairs.length) {
      throw new Error('Journal posting needs at least 1 pair.');
    }

    let totalDiff = 0;

    for (const [debit, credit] of pairs) {
      this.validateLine(debit);
      this.validateLine(credit);

      if (toUnits(debit.debit) === 0 || toUnits(credit.credit) === 0) {
        throw new Error('A pair must be [debit line, credit line].');
      }

      totalDiff += Math.abs(toUnits(debit.debit) - toUnits(credit.credit));
    }

    if (totalDiff > toUnits(MAX_DIFF)) {
      throw new Error(`Journal posting is not balanced by ${totalDiff / SCALE}.`);
    }

    // Read the setting only when there is a difference.
    const diffAccountId = totalDiff === 0 ? undefined : await this.getDiffAccountId?.();

    if (totalDiff !== 0 && !diffAccountId) {
      throw new Error('Differences account is not set in settings.');
    }

    const createdAt = new Date();
    const data = pairs
      .flatMap((pair) => this.toPairedLines(pair, diffAccountId))
      .map((line) =>
        new AccountingJournalEntity({ ...line, status, created_at: line.created_at ?? createdAt }).data,
      );

    return await this.createManyRepository.handle(data);
  }

  /**
   * Gives both lines the same pair_id.
   * A difference becomes a second pair against the diff account.
   */
  private toPairedLines([debit, credit]: IJournalPair, diffAccountId?: string): IPairedEntry[] {
    const debitUnits = toUnits(debit.debit);
    const creditUnits = toUnits(credit.credit);
    const amount = Math.min(debitUnits, creditUnits) / SCALE;
    const pairId = randomUUID();
    const lines: IPairedEntry[] = [
      { ...debit, debit: amount, credit: 0, pair_id: pairId },
      { ...credit, debit: 0, credit: amount, pair_id: pairId },
    ];

    const diff = (debitUnits - creditUnits) / SCALE;

    if (diff === 0) {
      return lines;
    }

    const larger = diff > 0 ? debit : credit;
    const diffPairId = randomUUID();
    const { date, source_type, source_id, created_by_id } = larger;

    return [
      ...lines,
      // The leftover of the larger line, offset by the diff account.
      { ...larger, ...toDebitCredit(diff), pair_id: diffPairId },
      {
        date,
        source_type,
        source_id,
        created_by_id,
        chart_of_account_id: diffAccountId!,
        description: 'Rounding difference',
        ...toDebitCredit(-diff),
        pair_id: diffPairId,
      },
    ];
  }

  /** Throws when a line does not have exactly one of debit or credit above zero. */
  private validateLine(line: IAccountingJournalEntries): void {
    const { debit, credit } = line;

    if (
      !Number.isFinite(debit) || !Number.isFinite(credit)
      || debit < 0 || credit < 0
      // Checked after rounding, so a tiny amount is not silently dropped.
      || (toUnits(debit) > 0) === (toUnits(credit) > 0)
    ) {
      throw new Error('A journal line needs either a debit or a credit above zero.');
    }
  }
}