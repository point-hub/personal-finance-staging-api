import { BaseEntity } from '@/modules/_shared/entity/base.entity';
import type { UpdateEntityData } from '@/modules/_shared/types/entity.type';

import type { IMasterSupplier } from './entity';

/** Fields that cannot be modified during updates. */
type IMasterSupplierProtectedKeys = keyof Pick<
  IMasterSupplier,
  | '_id'
  | 'created_at'
  | 'created_by_id'
>;

/** Fields that can be set to `null` to remove them during updates. */
type IMasterSupplierNullableKeys = keyof Pick<
  IMasterSupplier,
  | 'notes'
>;

/**
 * Data allowed when updating this entity.
 *
 * - Protected fields cannot be modified.
 * - Nullable fields accept `null` to remove the field.
 * - Remaining fields are optional.
 */
export type IUpdateMasterSupplier = UpdateEntityData<
  IMasterSupplier,
  IMasterSupplierProtectedKeys,
  IMasterSupplierNullableKeys
>;

/**
 * Entity representing master supplier update data and providing data normalization.
 */
export class UpdateMasterSupplierEntity extends BaseEntity<IUpdateMasterSupplier> {
  /**
   * Creates an master supplier update entity and normalizes its data.
   *
   * @param data - MasterSupplier update data used to initialize the entity.
   */
  constructor(public data: IUpdateMasterSupplier) {
    super();

    this.data = this.normalize(this.data);
  }
}