
import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Represents an master suppliergroup document stored in the Master Supplier Groups: collection.
 */
export interface IMasterSupplierGroup {
  /** Unique master suppliergroup identifier. */
  _id?: string;

  /** MasterSupplierGroup code. */
  code?: string;

  /** MasterSupplierGroup name. */
  name?: string;

  /** Additional notes about the master suppliergroup. */
  notes?: string;

  /** Indicates whether the master suppliergroup is archived. */
  is_archived?: boolean | null | undefined;

  /** Date and time when the master suppliergroup was created. */
  created_at?: Date;

  /** Identifier of the user who created the master suppliergroup. */
  created_by_id?: string;

  /** Date and time when the master suppliergroup was updated. */
  updated_at?: Date;

  /** Identifier of the user who updated the master suppliergroup. */
  updated_by_id?: string;
}

/**
 * Represents an master suppliergroup entity with normalized document data.
 */
export class MasterSupplierGroupEntity extends BaseEntity<IMasterSupplierGroup> {
  /**
   * Creates an master suppliergroup entity and normalizes its data.
   *
   * @param data - MasterSupplierGroup document data.
   */
  constructor(public data: IMasterSupplierGroup) {
    super();

    this.data = this.normalize(this.data);
  }
}
