
import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Represents an master chartofaccount document stored in the Master Chart of Accounts: collection.
 */
export interface IMasterChartOfAccount {
  /** Unique master chartofaccount identifier. */
  _id?: string;

  /** MasterChartOfAccount code. */
  code?: string;

  /** MasterChartOfAccount name. */
  name?: string;

  /** Additional notes about the master chartofaccount. */
  notes?: string;

  /** Indicates whether the master chartofaccount is archived. */
  is_archived?: boolean | null | undefined;

  /** Date and time when the master chartofaccount was created. */
  created_at?: Date;

  /** Identifier of the user who created the master chartofaccount. */
  created_by_id?: string;

  /** Date and time when the master chartofaccount was updated. */
  updated_at?: Date;

  /** Identifier of the user who updated the master chartofaccount. */
  updated_by_id?: string;
}

/**
 * Represents an master chartofaccount entity with normalized document data.
 */
export class MasterChartOfAccountEntity extends BaseEntity<IMasterChartOfAccount> {
  /**
   * Creates an master chartofaccount entity and normalizes its data.
   *
   * @param data - MasterChartOfAccount document data.
   */
  constructor(public data: IMasterChartOfAccount) {
    super();

    this.data = this.normalize(this.data);
  }
}
