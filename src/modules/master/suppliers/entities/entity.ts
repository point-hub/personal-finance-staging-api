
import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Represents an master supplier document stored in the Master Suppliers: collection.
 */
export interface IMasterSupplier {
  /** Unique master supplier identifier. */
  _id?: string;

  /** MasterSupplier code. */
  code?: string;

  /** MasterSupplier name. */
  name?: string;

  /** MasterSupplier email. */
  email?: string;

  /** MasterSupplier phone. */
  phone?: string;

  /** MasterSupplier address. */
  address?: string;

  /** MasterSupplier group_id. */
  group_id?: string;

  /** Additional notes about the master supplier. */
  notes?: string;

  /** Indicates whether the master supplier is archived. */
  is_archived?: boolean | null | undefined;

  /** Date and time when the master supplier was created. */
  created_at?: Date;

  /** Identifier of the user who created the master supplier. */
  created_by_id?: string;

  /** Date and time when the master supplier was updated. */
  updated_at?: Date;

  /** Identifier of the user who updated the master supplier. */
  updated_by_id?: string;
}

/**
 * Represents an master supplier entity with normalized document data.
 */
export class MasterSupplierEntity extends BaseEntity<IMasterSupplier> {
  /**
   * Creates an master supplier entity and normalizes its data.
   *
   * @param data - MasterSupplier document data.
   */
  constructor(public data: IMasterSupplier) {
    super();

    this.data = this.normalize(this.data);
  }
}
