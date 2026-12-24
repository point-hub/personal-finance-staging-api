
import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Represents an master customergroup document stored in the Master Customer Groups: collection.
 */
export interface IMasterCustomerGroup {
  /** Unique master customergroup identifier. */
  _id?: string;

  /** MasterCustomerGroup code. */
  code?: string;

  /** MasterCustomerGroup name. */
  name?: string;

  /** Additional notes about the master customergroup. */
  notes?: string;

  /** Indicates whether the master customergroup is archived. */
  is_archived?: boolean | null | undefined;

  /** Date and time when the master customergroup was created. */
  created_at?: Date;

  /** Identifier of the user who created the master customergroup. */
  created_by_id?: string;

  /** Date and time when the master customergroup was updated. */
  updated_at?: Date;

  /** Identifier of the user who updated the master customergroup. */
  updated_by_id?: string;
}

/**
 * Represents an master customergroup entity with normalized document data.
 */
export class MasterCustomerGroupEntity extends BaseEntity<IMasterCustomerGroup> {
  /**
   * Creates an master customergroup entity and normalizes its data.
   *
   * @param data - MasterCustomerGroup document data.
   */
  constructor(public data: IMasterCustomerGroup) {
    super();

    this.data = this.normalize(this.data);
  }
}
