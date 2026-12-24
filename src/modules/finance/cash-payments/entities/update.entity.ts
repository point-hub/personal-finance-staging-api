import { BaseEntity } from '@/modules/_shared/entity/base.entity';
import type { UpdateEntityData } from '@/modules/_shared/types/entity.type';

import type { IFinanceCashPayment } from './entity';

/** Fields that cannot be modified during updates. */
type IFinanceCashPaymentProtectedKeys = keyof Pick<
  IFinanceCashPayment,
  | '_id'
  | 'created_at'
  | 'created_by_id'
>;

/** Fields that can be set to `null` to remove them during updates. */
type IFinanceCashPaymentNullableKeys = keyof Pick<
  IFinanceCashPayment,
  | 'notes'
>;

/**
 * Data allowed when updating this entity.
 *
 * - Protected fields cannot be modified.
 * - Nullable fields accept `null` to remove the field.
 * - Remaining fields are optional.
 */
export type IUpdateFinanceCashPayment = UpdateEntityData<
  IFinanceCashPayment,
  IFinanceCashPaymentProtectedKeys,
  IFinanceCashPaymentNullableKeys
>;

/**
 * Entity representing finance cashpayment update data and providing data normalization.
 */
export class UpdateFinanceCashPaymentEntity extends BaseEntity<IUpdateFinanceCashPayment> {
  /**
   * Creates an finance cashpayment update entity and normalizes its data.
   *
   * @param data - FinanceCashPayment update data used to initialize the entity.
   */
  constructor(public data: IUpdateFinanceCashPayment) {
    super();

    this.data = this.normalize(this.data);
  }
}