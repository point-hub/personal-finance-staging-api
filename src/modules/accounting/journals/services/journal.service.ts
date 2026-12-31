import { type Db, ObjectId } from 'mongodb';

import { ACCOUNTING_JOURNALS_MODULE } from '../constants';
import { AccountingJournalEntity, type IAccountingJournal } from '../entities/entity';
import { CreateManyRepository } from '../repositories/create-many.repository';
import { toDebitCredit } from '../utils/to-debit-credit';

/** Largest difference posted to the diff account. Larger ones are rejected. */
const MAX_DIFF = 1;

/** Returns the account that receives differences, taken from settings. */
export type IGetDiffAccountId = () => Promise<string | undefined>;

/** Contract for journal operations. */
export interface IAccountingJournalService {
  /**
   * Posts the lines of one journal posting.
   *
   * @param journalEntries - Debit and credit lines of one transaction.
   * @returns IDs and number of the inserted lines.
   */
  posting(journalEntries: IAccountingJournalEntries[]): Promise<ICreateManyResponse>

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
 * Input data for one journal line. The service sets the status.
 */
export type IAccountingJournalEntries = Omit<IAccountingJournal, '_id' | 'status'> &
  Required<Pick<IAccountingJournal,
    | 'date'
    | 'source_type'
    | 'source_id'
    | 'chart_of_account_id'
    | 'description'
    | 'debit'
    | 'credit'
  >>;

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
   * Posts the lines of one journal posting.
   *
   * @param journalEntries - Debit and credit lines of one transaction.
   * @throws Error when a line is invalid or the posting is not balanced.
   */
  async posting(journalEntries: IAccountingJournalEntries[]): Promise<ICreateManyResponse> {
    return await this.insert(journalEntries, 'posted');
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

    const reversals: IAccountingJournalEntries[] = postedLines.map((line) => ({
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
    }));

    await this.insert(reversals, 'reversal');

    await collection.updateMany(
      { _id: { $in: postedLines.map((line) => line._id) } },
      { $set: { status: 'reversed' } },
      this.options,
    );
  }

  /** Validates, balances and saves lines with the given status. */
  private async insert(
    journalEntries: IAccountingJournalEntries[],
    status: 'posted' | 'reversal',
  ): Promise<ICreateManyResponse> {
    if (journalEntries.length < 2) {
      throw new Error('Journal posting needs at least 2 lines.');
    }

    journalEntries.forEach((line) => this.validateLine(line));
    // Read the setting only when there is a difference.
    const diffAccountId = this.getDiff(journalEntries) === 0 ? undefined : await this.getDiffAccountId?.();
    const balanced = this.handleFloatingDiff(journalEntries, diffAccountId);
    const diff = this.getDiff(balanced);

    if (diff !== 0) {
      throw new Error(`Journal posting is not balanced by ${diff}.`);
    }

    const createdAt = new Date();
    const data = balanced.map((line) =>
      new AccountingJournalEntity({ ...line, status, created_at: line.created_at ?? createdAt }).data,
    );

    return await this.createManyRepository.handle(data);
  }

  /** Adds a line to the diff account when the difference is within MAX_DIFF. */
  private handleFloatingDiff(journalEntries: IAccountingJournalEntries[], diffAccountId?: string): IAccountingJournalEntries[] {
    const diff = this.getDiff(journalEntries);

    if (diff === 0 || Math.abs(diff) > MAX_DIFF) {
      return journalEntries;
    }

    if (!diffAccountId) {
      throw new Error('Differences account is not set in settings.');
    }

    const { date, source_type, source_id, created_by_id } = journalEntries[0];

    return [
      ...journalEntries,
      {
        date,
        source_type,
        source_id,
        created_by_id,
        chart_of_account_id: diffAccountId,
        description: 'Rounding difference',
        // Opposite of the difference, so the posting balances.
        ...toDebitCredit(-diff),
      },
    ];
  }

  /**
   * Total debit minus total credit.
   * toFixed(4) removes floating-point noise, such as 0.010000000000047.
   */
  private getDiff(journalEntries: IAccountingJournalEntries[]): number {
    const diff = journalEntries.reduce((total, line) => total + line.debit - line.credit, 0);

    return Number(diff.toFixed(4));
  }

  /** Throws when a line does not have exactly one of debit or credit above zero. */
  private validateLine(line: IAccountingJournalEntries): void {
    const { debit, credit } = line;

    if (
      !Number.isFinite(debit) || !Number.isFinite(credit)
      || debit < 0 || credit < 0
      || (debit > 0) === (credit > 0)
    ) {
      throw new Error('A journal line needs either a debit or a credit above zero.');
    }
  }
}