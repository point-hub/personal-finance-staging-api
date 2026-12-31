import type { IAccountingJournalEntries } from '@/modules/accounting/journals/services/journal.service';
import { toDebitCredit } from '@/modules/accounting/journals/utils/to-debit-credit';

import { FINANCE_CASH_PAYMENTS_MODULE } from '../constants';
import type { ICreateFinanceCashPayment } from '../entities/create.entity';

type IDetail = NonNullable<ICreateFinanceCashPayment['details']>[number];

/** The payment fields needed to build journal lines. */
export type IJournalPayment = Partial<Pick<ICreateFinanceCashPayment,
  | 'type'
  | 'date'
  | 'cash_account_id'
  | 'contact_type'
  | 'contact_id'
  | 'details'
  | 'received'
  | 'disbursed'
  | 'notes'
>>;

/**
 * Builds the journal lines of a cash payment. Used by create and update.
 *
 * Pay:     debit the detail account, credit cash.
 * Receive: debit cash, credit the detail account.
 * A negative amount swaps debit and credit.
 *
 * @param payment - The complete payment, not only the changed fields.
 * @param sourceId - ID of the payment.
 * @param userId - User who creates or updates the payment.
 */
export function buildJournalEntries(
  payment: IJournalPayment,
  sourceId: string,
  userId?: string,
): IAccountingJournalEntries[] {
  const details = payment.details ?? [];
  const isPay = payment.type === 'pay';

  const common = {
    date: new Date(payment.date as string),
    source_type: FINANCE_CASH_PAYMENTS_MODULE.COLLECTION,
    source_id: sourceId,
    created_by_id: userId,
  };

  /** Line for the account chosen in a payment detail. */
  const detailLine = (detail: IDetail): IAccountingJournalEntries => ({
    ...common,
    chart_of_account_id: detail.account_id as string,
    allocation_id: detail.allocation_id,
    subledger_type: payment.contact_type,
    subledger_id: payment.contact_id,
    description: detail.description ?? payment.notes ?? '',
    ...toDebitCredit(isPay ? Number(detail.amount) : -Number(detail.amount)),
  });

  /** Line for the cash account. It takes the opposite side of a detail line. */
  const cashLine = (amount: number, description?: string): IAccountingJournalEntries => ({
    ...common,
    chart_of_account_id: payment.cash_account_id as string,
    description: description ?? payment.notes ?? '',
    ...toDebitCredit(isPay ? -amount : amount),
  });

  const entries = details.flatMap((detail) => [
    detailLine(detail),
    cashLine(Number(detail.amount), detail.description),
  ]);

  // Part of the cash total that the details do not explain.
  const cashTotal = Number(isPay ? payment.disbursed : payment.received);
  const detailTotal = details.reduce((total, detail) => total + Number(detail.amount), 0);
  const unexplained = Number((cashTotal - detailTotal).toFixed(4));

  if (unexplained !== 0) {
    entries.push(cashLine(unexplained, 'Rounding difference'));
  }

  return entries;
}