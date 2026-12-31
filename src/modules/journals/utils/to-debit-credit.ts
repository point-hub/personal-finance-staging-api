/** A positive value is a debit, a negative value is a credit. */
export function toDebitCredit(value: number) {
  return value >= 0
    ? { debit: value, credit: 0 }
    : { debit: 0, credit: -value };
}
