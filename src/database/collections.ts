import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';
import { COUNTERS_MODULE } from '@/modules/counters/constants';
import { FINANCE_BANK_PAYMENTS_MODULE } from '@/modules/finance/bank-payments/constants';
import { FINANCE_CASH_PAYMENTS_MODULE } from '@/modules/finance/cash-payments/constants';
import { MASTER_ALLOCATIONS_MODULE } from '@/modules/master/allocations/constants';
import { MASTER_CHART_OF_ACCOUNTS_MODULE } from '@/modules/master/chart-of-accounts/constants';
import { MASTER_CUSTOMER_GROUPS_MODULE } from '@/modules/master/customer-groups/constants';
import { MASTER_CUSTOMERS_MODULE } from '@/modules/master/customers/constants';
import { MASTER_SUPPLIER_GROUPS_MODULE } from '@/modules/master/supplier-groups/constants';
import { MASTER_SUPPLIERS_MODULE } from '@/modules/master/suppliers/constants';
import { PERMISSIONS_MODULE } from '@/modules/permissions/constants';
import { ROLES_MODULE } from '@/modules/roles/constants';
import { SETTINGS_MODULE } from '@/modules/settings/constants';
import { USERS_MODULE } from '@/modules/users/constants';

/**
 * Registry of all MongoDB collection names.
 */
export const COLLECTIONS = {
  USERS: USERS_MODULE.COLLECTION,
  ROLES: ROLES_MODULE.COLLECTION,
  PERMISSIONS: PERMISSIONS_MODULE.COLLECTION,
  COUNTERS: COUNTERS_MODULE.COLLECTION,
  SETTINGS: SETTINGS_MODULE.COLLECTION,
  AUDIT_LOGS: AUDIT_LOGS_MODULE.COLLECTION,
  MASTER_SUPPLIER_GROUPS_MODULE: MASTER_SUPPLIER_GROUPS_MODULE.COLLECTION,
  MASTER_SUPPLIERS_MODULE: MASTER_SUPPLIERS_MODULE.COLLECTION,
  MASTER_CUSTOMER_GROUPS_MODULE: MASTER_CUSTOMER_GROUPS_MODULE.COLLECTION,
  MASTER_CUSTOMERS_MODULE: MASTER_CUSTOMERS_MODULE.COLLECTION,
  MASTER_ALLOCATIONS_MODULE: MASTER_ALLOCATIONS_MODULE.COLLECTION,
  MASTER_CHART_OF_ACCOUNTS_MODULE: MASTER_CHART_OF_ACCOUNTS_MODULE.COLLECTION,
  FINANCE_BANK_PAYMENTS_MODULE: FINANCE_BANK_PAYMENTS_MODULE.COLLECTION,
  FINANCE_CASH_PAYMENTS_MODULE: FINANCE_CASH_PAYMENTS_MODULE.COLLECTION,
} as const;