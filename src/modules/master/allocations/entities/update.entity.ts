import { BaseEntity } from '@/modules/_shared/entity/base.entity';
import type { UpdateEntityData } from '@/modules/_shared/types/entity.type';

import type { IMasterAllocation } from './entity';

/** Fields that cannot be modified during updates. */
type IMasterAllocationProtectedKeys = keyof Pick<
  IMasterAllocation,
  | '_id'
  | 'created_at'
  | 'created_by_id'
>;

/** Fields that can be set to `null` to remove them during updates. */
type IMasterAllocationNullableKeys = keyof Pick<
  IMasterAllocation,
  | 'notes'
>;

/**
 * Data allowed when updating this entity.
 *
 * - Protected fields cannot be modified.
 * - Nullable fields accept `null` to remove the field.
 * - Remaining fields are optional.
 */
export type IUpdateMasterAllocation = UpdateEntityData<
  IMasterAllocation,
  IMasterAllocationProtectedKeys,
  IMasterAllocationNullableKeys
>;

/**
 * Entity representing master allocation update data and providing data normalization.
 */
export class UpdateMasterAllocationEntity extends BaseEntity<IUpdateMasterAllocation> {
  /**
   * Creates an master allocation update entity and normalizes its data.
   *
   * @param data - MasterAllocation update data used to initialize the entity.
   */
  constructor(public data: IUpdateMasterAllocation) {
    super();

    this.data = this.normalize(this.data);
  }
}