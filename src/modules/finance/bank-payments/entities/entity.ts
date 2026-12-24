
import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Represents an finance bankpayment document stored in the Finance Bank Payments: collection.
 */
export interface IFinanceBankPayment {
  /** Unique finance bankpayment identifier. */
  _id?: string;

  /** FinanceBankPayment code. */
  code?: string;

  /** FinanceBankPayment name. */
  name?: string;

  /** Additional notes about the finance bankpayment. */
  notes?: string;

  /** Indicates whether the finance bankpayment is archived. */
  is_archived?: boolean | null | undefined;

  /** Date and time when the finance bankpayment was created. */
  created_at?: Date;

  /** Identifier of the user who created the finance bankpayment. */
  created_by_id?: string;

  /** Date and time when the finance bankpayment was updated. */
  updated_at?: Date;

  /** Identifier of the user who updated the finance bankpayment. */
  updated_by_id?: string;
}

/**
 * Represents an finance bankpayment entity with normalized document data.
 */
export class FinanceBankPaymentEntity extends BaseEntity<IFinanceBankPayment> {
  /**
   * Creates an finance bankpayment entity and normalizes its data.
   *
   * @param data - FinanceBankPayment document data.
   */
  constructor(public data: IFinanceBankPayment) {
    super();

    this.data = this.normalize(this.data);
  }
}
