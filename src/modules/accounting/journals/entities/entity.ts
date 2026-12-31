
import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Represents an accounting journal document stored in the Accounting Journals: collection.
 */
export interface IAccountingJournal {
  /** Unique identifier of the journal. */
  _id?: string

  /** Accounting date of the journal line. */
  date?: Date

  /** Type of document that produced the line (e.g. invoice, payment). */
  source_type?: string

  /** ID of the source document. */
  source_id?: string

  /** ID of the account being debited or credited. */
  chart_of_account_id?: string

  /** Type of subledger (e.g. customer, supplier, inventory). */
  subledger_type?: string

  /** ID of the subledger record. */
  subledger_id?: string

  /** ID of the allocation. */
  allocation_id?: string

  /** Line memo. */
  description?: string

  /** Debit amount. Use 0 for credit lines. */
  debit?: number

  /** Credit amount. Use 0 for debit lines. */
  credit?: number

  /** Date and time when the journal was created. */
  created_at?: Date

  /** ID of the user who created the journal. */
  created_by_id?: string

  /** ID of the user who created the journal. */
  status?: string
}

/**
 * Represents an accounting journal entity with normalized document data.
 */
export class AccountingJournalEntity extends BaseEntity<IAccountingJournal> {
  /**
   * Creates an accounting journal entity and normalizes its data.
   *
   * @param data - AccountingJournal document data.
   */
  constructor(public data: IAccountingJournal) {
    super();

    this.data = this.normalize(this.data);
  }
}
