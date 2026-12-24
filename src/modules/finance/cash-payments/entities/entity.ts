
import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Represents an finance cashpayment document stored in the Finance Cash Payments: collection.
 */
export interface IFinanceCashPayment {
  /** Unique finance cashpayment identifier. */
  _id?: string;

  /** FinanceCashPayment code. */
  code?: string;

  /** FinanceCashPayment name. */
  name?: string;

  /** Additional notes about the finance cashpayment. */
  notes?: string;

  /** Indicates whether the finance cashpayment is archived. */
  is_archived?: boolean | null | undefined;

  /** Date and time when the finance cashpayment was created. */
  created_at?: Date;

  /** Identifier of the user who created the finance cashpayment. */
  created_by_id?: string;

  /** Date and time when the finance cashpayment was updated. */
  updated_at?: Date;

  /** Identifier of the user who updated the finance cashpayment. */
  updated_by_id?: string;
}

/**
 * Represents an finance cashpayment entity with normalized document data.
 */
export class FinanceCashPaymentEntity extends BaseEntity<IFinanceCashPayment> {
  /**
   * Creates an finance cashpayment entity and normalizes its data.
   *
   * @param data - FinanceCashPayment document data.
   */
  constructor(public data: IFinanceCashPayment) {
    super();

    this.data = this.normalize(this.data);
  }
}
