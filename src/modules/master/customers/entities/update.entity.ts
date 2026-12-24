import { BaseEntity } from '@/modules/_shared/entity/base.entity';
import type { UpdateEntityData } from '@/modules/_shared/types/entity.type';

import type { IMasterCustomer } from './entity';

/** Fields that cannot be modified during updates. */
type IMasterCustomerProtectedKeys = keyof Pick<
  IMasterCustomer,
  | '_id'
  | 'created_at'
  | 'created_by_id'
>;

/** Fields that can be set to `null` to remove them during updates. */
type IMasterCustomerNullableKeys = keyof Pick<
  IMasterCustomer,
  | 'notes'
>;

/**
 * Data allowed when updating this entity.
 *
 * - Protected fields cannot be modified.
 * - Nullable fields accept `null` to remove the field.
 * - Remaining fields are optional.
 */
export type IUpdateMasterCustomer = UpdateEntityData<
  IMasterCustomer,
  IMasterCustomerProtectedKeys,
  IMasterCustomerNullableKeys
>;

/**
 * Entity representing master customer update data and providing data normalization.
 */
export class UpdateMasterCustomerEntity extends BaseEntity<IUpdateMasterCustomer> {
  /**
   * Creates an master customer update entity and normalizes its data.
   *
   * @param data - MasterCustomer update data used to initialize the entity.
   */
  constructor(public data: IUpdateMasterCustomer) {
    super();

    this.data = this.normalize(this.data);
  }
}