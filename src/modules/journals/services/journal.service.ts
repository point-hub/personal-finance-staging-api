import type { Db } from 'mongodb';

import { CreateJournalEntity, type ICreateJournal } from '../entities/create.entity';
import { CreateManyRepository } from '../repositories/create-many.repository';

/**
 * Temporary ID of the differences_expense chart of account.
 * TODO: replace with the account chosen by the user.
 */
const DIFF_CHART_OF_ACCOUNT_ID = '000000000000000000000d1f';

/**
 * Largest difference posted to the diff account, in currency units.
 *
 * @example
 * // Posted: debit 1000, three credits of 333.33 (999.99 in total).
 * // Adds differences_expense: debit 0, credit 0.01
 *
 * @example
 * // Posted: debit 1000, credit 999.25.
 * // Adds differences_expense: debit 0, credit 0.75
 *
 * @example
 * // Rejected: debit 1000, credit 998.50.
 * // Throws "Journal entry is not balanced by 1.5."
 */
const MAX_DIFF = 1;

/**
 * Input data for creating a journal line.
 */
export type IJournalEntries = Omit<ICreateJournal, '_id'> &
  Required<Pick<ICreateJournal,
    | 'date'
    | 'source_type'
    | 'source_id'
    | 'chart_of_account_id'
    | 'description'
    | 'debit'
    | 'credit'
  >>

/**
 * Response returned after creating multiple journal lines.
 */
export interface ICreateManyResponse {
  /** IDs of the inserted journal lines. */
  inserted_ids: string[]

  /** Number of inserted journal lines. */
  inserted_count: number
}

/**
 * Contract for journal operations.
 */
export interface ICreateJournalService {
  entry(journalEntries: IJournalEntries[]): Promise<ICreateManyResponse>
}

/**
 * Service for creating journal entries.
 *
 * @example
 * // Call from another module, inside its MongoDB transaction.
 * const journalService = new JournalService(database, { session });
 * const source = { date: invoice.date, source_type: 'invoice', source_id: invoice._id };
 *
 * await journalService.entry([
 *   { ...source, chart_of_account_id: receivableId, description: 'Receivable', debit: 111000, credit: 0 },
 *   { ...source, chart_of_account_id: revenueId, description: 'Sales', debit: 0, credit: 100000 },
 *   { ...source, chart_of_account_id: taxId, description: 'VAT', debit: 0, credit: 11000 },
 * ]);
 */
export class JournalService implements ICreateJournalService {
  private createManyRepository;

  /**
   * Creates a journal service instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Default MongoDB insertion options (e.g. session).
   */
  constructor(
    public database: Db,
    public options?: Record<string, unknown>,
  ) {
    this.createManyRepository = new CreateManyRepository(this.database, this.options);
  }

  /**
   * Inserts the lines of one journal entry.
   *
   * @param journalEntries - Debit and credit lines of one transaction.
   * @throws Error when a line is invalid or the entry is not balanced.
   *
   * @example
   * // Splitting 100 into three: give the remainder to the last line.
   * await journalService.entry([
   *   { ...source, chart_of_account_id: cashId, description: 'Cash', debit: 100, credit: 0 },
   *   { ...source, chart_of_account_id: aId, description: 'Share A', debit: 0, credit: 33.33 },
   *   { ...source, chart_of_account_id: bId, description: 'Share B', debit: 0, credit: 33.33 },
   *   { ...source, chart_of_account_id: cId, description: 'Share C', debit: 0, credit: 33.34 },
   * ]);
   *
   * // Invoice of 1000 with three items of 333.33 (999.99 in total).
   * await journalService.entry([
   *   { ...source, chart_of_account_id: receivableId, description: 'Invoice', debit: 1000, credit: 0 },
   *   { ...source, chart_of_account_id: itemAId, description: 'Item A', debit: 0, credit: 333.33 },
   *   { ...source, chart_of_account_id: itemBId, description: 'Item B', debit: 0, credit: 333.33 },
   *   { ...source, chart_of_account_id: itemCId, description: 'Item C', debit: 0, credit: 333.33 },
   * ]);
   * // Also inserts differences_expense: debit 0, credit 0.01
   */
  async entry(journalEntries: IJournalEntries[]): Promise<ICreateManyResponse> {
    if (journalEntries.length < 2) {
      throw new Error('Journal entry needs at least 2 lines.');
    }

    journalEntries.forEach((line) => this.validateLine(line));
    const balanced = this.handleFloatingDiff(journalEntries);

    if (!this.isBalance(balanced)) {
      throw new Error(`Journal entry is not balanced by ${this.getDiff(balanced)}.`);
    }

    const data = balanced.map((line) =>
      new CreateJournalEntity({ ...line, created_at: new Date() }).data,
    );

    return await this.createManyRepository.handle(data);
  }

  /** Checks whether total debit equals total credit. */
  private isBalance(journalEntries: IJournalEntries[]): boolean {
    return this.getDiff(journalEntries) === 0;
  }

  /**
   * Adds a line to the diff account when the difference is within MAX_DIFF.
   * Larger differences are left for isBalance() to reject.
   *
   * @example
   * // Total debit 100 and total credit 99.99
   * // adds: { description: 'Rounding difference', debit: 0, credit: 0.01 }
   */
  private handleFloatingDiff(journalEntries: IJournalEntries[]): IJournalEntries[] {
    const diff = this.getDiff(journalEntries);

    if (diff === 0 || Math.abs(diff) > MAX_DIFF) {
      return journalEntries;
    }

    const { date, source_type, source_id, created_by_id } = journalEntries[0];

    return [
      ...journalEntries,
      {
        date,
        source_type,
        source_id,
        created_by_id,
        chart_of_account_id: DIFF_CHART_OF_ACCOUNT_ID,
        description: 'Rounding difference',
        debit: diff < 0 ? -diff : 0,
        credit: diff > 0 ? diff : 0,
      },
    ];
  }

  /**
   * Total debit minus total credit.
   * toFixed(4) removes floating-point noise, such as 0.010000000000047.
   */
  private getDiff(journalEntries: IJournalEntries[]): number {
    const diff = journalEntries.reduce((total, line) => total + line.debit - line.credit, 0);

    return Number(diff.toFixed(4));
  }

  /** Throws when a line does not have exactly one of debit or credit above zero. */
  private validateLine(line: IJournalEntries): void {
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