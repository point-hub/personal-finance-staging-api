import { BaseEntity } from '@/modules/_shared/entity/base.entity';
import type { UpdateEntityData } from '@/modules/_shared/types/entity.type';

import type { IMasterSupplierGroup } from './entity';

/** Fields that cannot be modified during updates. */
type IMasterSupplierGroupProtectedKeys = keyof Pick<
  IMasterSupplierGroup,
  | '_id'
  | 'created_at'
  | 'created_by_id'
>;

/** Fields that can be set to `null` to remove them during updates. */
type IMasterSupplierGroupNullableKeys = keyof Pick<
  IMasterSupplierGroup,
  | 'notes'
>;

/**
 * Data allowed when updating this entity.
 *
 * - Protected fields cannot be modified.
 * - Nullable fields accept `null` to remove the field.
 * - Remaining fields are optional.
 */
export type IUpdateMasterSupplierGroup = UpdateEntityData<
  IMasterSupplierGroup,
  IMasterSupplierGroupProtectedKeys,
  IMasterSupplierGroupNullableKeys
>;

/**
 * Entity representing master suppliergroup update data and providing data normalization.
 */
export class UpdateMasterSupplierGroupEntity extends BaseEntity<IUpdateMasterSupplierGroup> {
  /**
   * Creates an master suppliergroup update entity and normalizes its data.
   *
   * @param data - MasterSupplierGroup update data used to initialize the entity.
   */
  constructor(public data: IUpdateMasterSupplierGroup) {
    super();

    this.data = this.normalize(this.data);
  }
}