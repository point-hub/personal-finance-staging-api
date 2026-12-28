
import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Represents an master customer document stored in the Master Customers: collection.
 */
export interface IMasterCustomer {
  /** Unique master customer identifier. */
  _id?: string;

  /** MasterCustomer code. */
  code?: string;

  /** MasterCustomer name. */
  name?: string;

  /** MasterCustomer email. */
  email?: string;

  /** MasterCustomer phone. */
  phone?: string;

  /** MasterCustomer address. */
  address?: string;

  /** MasterCustomer group_id. */
  group_id?: string;

  /** Additional notes about the master customer. */
  notes?: string;

  /** Indicates whether the master customer is archived. */
  is_archived?: boolean | null | undefined;

  /** Date and time when the master customer was created. */
  created_at?: Date;

  /** Identifier of the user who created the master customer. */
  created_by_id?: string;

  /** Date and time when the master customer was updated. */
  updated_at?: Date;

  /** Identifier of the user who updated the master customer. */
  updated_by_id?: string;
}

/**
 * Represents an master customer entity with normalized document data.
 */
export class MasterCustomerEntity extends BaseEntity<IMasterCustomer> {
  /**
   * Creates an master customer entity and normalizes its data.
   *
   * @param data - MasterCustomer document data.
   */
  constructor(public data: IMasterCustomer) {
    super();

    this.data = this.normalize(this.data);
  }
}
