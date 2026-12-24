import type { ICounter } from '@/modules/counters/entities/entity';

export const getCounters = (): ICounter[] => {
  return [
    { name: 'master_supplier_groups', template: 'MAS/SPG/<seq>', seq: 0 },
    { name: 'master_suppliers', template: 'MAS/SP/<seq>', seq: 0 },
    { name: 'master_customer_groups', template: 'MAS/CSG/<seq>', seq: 0 },
    { name: 'master_customers', template: 'MAS/CS/<seq>', seq: 0 },
    { name: 'master_allocations', template: 'MAS/ALC/<seq>', seq: 0 },
    { name: 'master_chart_of_accounts', template: 'MAS/COA/<seq>', seq: 0 },
    { name: 'finance_cash_payments_in', template: 'FIN/CASH/IN/<seq>', seq: 0 },
    { name: 'finance_cash_payments_out', template: 'FIN/CASH/OUT/<seq>', seq: 0 },
    { name: 'finance_bank_payments_in', template: 'FIN/BANK/IN/<seq>', seq: 0 },
    { name: 'finance_bank_payments_out', template: 'FIN/BANK/OUT/<seq>', seq: 0 },
  ];
};
