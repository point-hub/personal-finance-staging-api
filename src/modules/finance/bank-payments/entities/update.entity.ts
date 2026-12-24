import { BaseEntity } from '@/modules/_shared/entity/base.entity';
import type { UpdateEntityData } from '@/modules/_shared/types/entity.type';

import type { IFinanceBankPayment } from './entity';

/** Fields that cannot be modified during updates. */
type IFinanceBankPaymentProtectedKeys = keyof Pick<
  IFinanceBankPayment,
  | '_id'
  | 'created_at'
  | 'created_by_id'
>;

/** Fields that can be set to `null` to remove them during updates. */
type IFinanceBankPaymentNullableKeys = keyof Pick<
  IFinanceBankPayment,
  | 'notes'
>;

/**
 * Data allowed when updating this entity.
 *
 * - Protected fields cannot be modified.
 * - Nullable fields accept `null` to remove the field.
 * - Remaining fields are optional.
 */
export type IUpdateFinanceBankPayment = UpdateEntityData<
  IFinanceBankPayment,
  IFinanceBankPaymentProtectedKeys,
  IFinanceBankPaymentNullableKeys
>;

/**
 * Entity representing finance bankpayment update data and providing data normalization.
 */
export class UpdateFinanceBankPaymentEntity extends BaseEntity<IUpdateFinanceBankPayment> {
  /**
   * Creates an finance bankpayment update entity and normalizes its data.
   *
   * @param data - FinanceBankPayment update data used to initialize the entity.
   */
  constructor(public data: IUpdateFinanceBankPayment) {
    super();

    this.data = this.normalize(this.data);
  }
}