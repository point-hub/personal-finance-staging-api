
import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Represents an master allocation document stored in the Master Allocations: collection.
 */
export interface IMasterAllocation {
  /** Unique master allocation identifier. */
  _id?: string;

  /** MasterAllocation code. */
  code?: string;

  /** MasterAllocation name. */
  name?: string;

  /** Additional notes about the master allocation. */
  notes?: string;

  /** Indicates whether the master allocation is archived. */
  is_archived?: boolean | null | undefined;

  /** Date and time when the master allocation was created. */
  created_at?: Date;

  /** Identifier of the user who created the master allocation. */
  created_by_id?: string;

  /** Date and time when the master allocation was updated. */
  updated_at?: Date;

  /** Identifier of the user who updated the master allocation. */
  updated_by_id?: string;
}

/**
 * Represents an master allocation entity with normalized document data.
 */
export class MasterAllocationEntity extends BaseEntity<IMasterAllocation> {
  /**
   * Creates an master allocation entity and normalizes its data.
   *
   * @param data - MasterAllocation document data.
   */
  constructor(public data: IMasterAllocation) {
    super();

    this.data = this.normalize(this.data);
  }
}
