
import { BaseEntity } from '@/modules/_shared/entity/base.entity';

export interface IFinanceCashPaymentDetail {
  row_id: string
  account_id: string
  allocation_id: string
  description: string
  amount: number
}

/**
 * Represents an finance cashpayment document stored in the Finance Cash Payments: collection.
 */
export interface IFinanceCashPayment {
  /** Unique finance cashpayment identifier. */
  _id?: string;

  /** FinanceCashPayment type. */
  type?: string;

  /** FinanceCashPayment date. */
  date?: string;

  /** FinanceCashPayment code. */
  code?: string;

  /** FinanceCashPayment contact_id. */
  contact_id?: string;

  /** FinanceCashPayment contact_type. */
  contact_type?: string;

  /** FinanceCashPayment cash_account_id. */
  cash_account_id?: string;

  /** FinanceCashPayment details. */
  details?: IFinanceCashPaymentDetail[];

  /** Additional received about the finance cashpayment. */
  received?: number;

  /** Additional disbursed about the finance cashpayment. */
  disbursed?: number;

  /** Additional notes about the finance cashpayment. */
  notes?: string;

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
