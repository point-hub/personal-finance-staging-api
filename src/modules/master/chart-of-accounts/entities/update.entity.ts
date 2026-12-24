import { BaseEntity } from '@/modules/_shared/entity/base.entity';
import type { UpdateEntityData } from '@/modules/_shared/types/entity.type';

import type { IMasterChartOfAccount } from './entity';

/** Fields that cannot be modified during updates. */
type IMasterChartOfAccountProtectedKeys = keyof Pick<
  IMasterChartOfAccount,
  | '_id'
  | 'created_at'
  | 'created_by_id'
>;

/** Fields that can be set to `null` to remove them during updates. */
type IMasterChartOfAccountNullableKeys = keyof Pick<
  IMasterChartOfAccount,
  | 'notes'
>;

/**
 * Data allowed when updating this entity.
 *
 * - Protected fields cannot be modified.
 * - Nullable fields accept `null` to remove the field.
 * - Remaining fields are optional.
 */
export type IUpdateMasterChartOfAccount = UpdateEntityData<
  IMasterChartOfAccount,
  IMasterChartOfAccountProtectedKeys,
  IMasterChartOfAccountNullableKeys
>;

/**
 * Entity representing master chartofaccount update data and providing data normalization.
 */
export class UpdateMasterChartOfAccountEntity extends BaseEntity<IUpdateMasterChartOfAccount> {
  /**
   * Creates an master chartofaccount update entity and normalizes its data.
   *
   * @param data - MasterChartOfAccount update data used to initialize the entity.
   */
  constructor(public data: IUpdateMasterChartOfAccount) {
    super();

    this.data = this.normalize(this.data);
  }
}