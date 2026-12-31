import type { IAccountingJournalEntries, IJournalPair } from '@/modules/accounting/journals/services/journal.service';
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
 * Builds the journal pairs of a cash payment, one per detail. Used by create and update.
 *
 * Pay:     debit the detail account, credit cash.
 * Receive: debit cash, credit the detail account.
 * A negative amount swaps debit and credit.
 *
 * A gap between the cash total and the details is added to the cash line of the
 * largest detail. The journal service posts it to the differences account.
 *
 * @param payment - The complete payment, not only the changed fields.
 * @param sourceId - ID of the payment.
 * @param userId - User who creates or updates the payment.
 */
export function buildJournalPairs(
  payment: IJournalPayment,
  sourceId: string,
  userId?: string,
): IJournalPair[] {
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

  // Part of the cash total that the details do not explain.
  const cashTotal = Number(isPay ? payment.disbursed : payment.received);
  const detailTotal = details.reduce((total, detail) => total + Number(detail.amount), 0);
  const unexplained = Number((cashTotal - detailTotal).toFixed(4));

  const amounts = details.map((detail) => Math.abs(Number(detail.amount)));
  const largestIndex = amounts.indexOf(Math.max(...amounts));

  return details.map((detail, index): IJournalPair => {
    const debitOrCredit = detailLine(detail);
    const cashAmount = Number(detail.amount) + (index === largestIndex ? unexplained : 0);
    const cash = cashLine(cashAmount, detail.description);

    // The service expects [debit, credit].
    return debitOrCredit.debit > 0 ? [debitOrCredit, cash] : [cash, debitOrCredit];
  });
}