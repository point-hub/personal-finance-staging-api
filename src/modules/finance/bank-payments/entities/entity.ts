
import { BaseEntity } from '@/modules/_shared/entity/base.entity';

export interface IFinanceBankPaymentDetail {
  row_id: string
  account_id: string
  allocation_id: string
  description: string
  amount: number
}

/**
 * Represents an finance bankpayment document stored in the Finance Bank Payments: collection.
 */
export interface IFinanceBankPayment {
  /** Unique finance bankpayment identifier. */
  _id?: string;

  /** FinanceBankPayment type. */
  type?: string;

  /** FinanceBankPayment date. */
  date?: string;

  /** FinanceBankPayment code. */
  code?: string;

  /** FinanceBankPayment contact_id. */
  contact_id?: string;

  /** FinanceBankPayment contact_type. */
  contact_type?: string;

  /** FinanceBankPayment bank_account_id. */
  bank_account_id?: string;

  /** FinanceBankPayment details. */
  details?: IFinanceBankPaymentDetail[];

  /** Additional received about the finance bankpayment. */
  received?: number;

  /** Additional disbursed about the finance bankpayment. */
  disbursed?: number;

  /** Additional notes about the finance bankpayment. */
  notes?: string;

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
