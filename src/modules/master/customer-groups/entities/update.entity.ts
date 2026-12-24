import { BaseEntity } from '@/modules/_shared/entity/base.entity';
import type { UpdateEntityData } from '@/modules/_shared/types/entity.type';

import type { IMasterCustomerGroup } from './entity';

/** Fields that cannot be modified during updates. */
type IMasterCustomerGroupProtectedKeys = keyof Pick<
  IMasterCustomerGroup,
  | '_id'
  | 'created_at'
  | 'created_by_id'
>;

/** Fields that can be set to `null` to remove them during updates. */
type IMasterCustomerGroupNullableKeys = keyof Pick<
  IMasterCustomerGroup,
  | 'notes'
>;

/**
 * Data allowed when updating this entity.
 *
 * - Protected fields cannot be modified.
 * - Nullable fields accept `null` to remove the field.
 * - Remaining fields are optional.
 */
export type IUpdateMasterCustomerGroup = UpdateEntityData<
  IMasterCustomerGroup,
  IMasterCustomerGroupProtectedKeys,
  IMasterCustomerGroupNullableKeys
>;

/**
 * Entity representing master customergroup update data and providing data normalization.
 */
export class UpdateMasterCustomerGroupEntity extends BaseEntity<IUpdateMasterCustomerGroup> {
  /**
   * Creates an master customergroup update entity and normalizes its data.
   *
   * @param data - MasterCustomerGroup update data used to initialize the entity.
   */
  constructor(public data: IUpdateMasterCustomerGroup) {
    super();

    this.data = this.normalize(this.data);
  }
}