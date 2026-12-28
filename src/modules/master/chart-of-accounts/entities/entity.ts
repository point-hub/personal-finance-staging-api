import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Represents a chart of accounts document.
 */
export interface IMasterChartOfAccount {
  /** Unique account identifier. */
  _id?: string;

  /** Identifier of the parent account. Not set for root accounts. */
  parent_id?: string;

  /** Ancestor account identifiers, ordered from root to parent. */
  ancestors?: string[];

  /** Unique account code. */
  code?: string;

  /** Account name. */
  name?: string;

  /** Classification of the account's role, used instead of hardcoded codes, names, or IDs. */
  account_role?: string;

  /** Default balance side of the account. */
  normal_balance?: 'debit' | 'credit';

  /** Indicates whether journal entries can post directly to the account. */
  is_postable?: boolean;

  /** Indicates whether the account is hidden from other user. */
  is_private?: boolean;

  /** subledger of the account. */
  subledger?: string;

  /** Additional notes about the account. */
  notes?: string;

  /** Indicates whether the account is archived. */
  is_archived?: boolean | null | undefined;

  /** Date and time when the account was created. */
  created_at?: Date;

  /** Identifier of the user who created the account. */
  created_by_id?: string;

  /** Date and time when the account was last updated. */
  updated_at?: Date;

  /** Identifier of the user who last updated the account. */
  updated_by_id?: string;
}

/**
 * Represents a chart of accounts entity with normalized document data.
 */
export class MasterChartOfAccountEntity extends BaseEntity<IMasterChartOfAccount> {
  /**
   * Creates a chart of accounts entity and normalizes its data.
   *
   * @param data - Chart of accounts document data.
   */
  constructor(public data: IMasterChartOfAccount) {
    super();

    this.data = this.normalize(this.data);
  }
}