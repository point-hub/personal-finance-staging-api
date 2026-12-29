import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';

/**
 * Defines the module configuration for finance cashpayments.
 *
 * Includes collection metadata, ObjectId conversion fields,
 * sensitive field redaction, and audit log actions.
 */
export const FINANCE_CASH_PAYMENTS_MODULE = {
  /** Module identifier. */
  NAME: 'finance_cash_payments',

  /** MongoDB collection name. */
  COLLECTION: 'finance_cash_payments',

  /** Fields that should be converted to MongoDB ObjectId. */
  OBJECT_ID_FIELDS: ['_id', 'cash_account_id', 'contact_id', 'details.account_id', 'details.allocation_id', 'created_by_id', 'updated_by_id'],

  /** Fields that should be excluded from responses or redacted in audit log records. */
  REDACT_FIELDS: [],

  /** Audit log action definitions inherited from the audit logs module. */
  ACTION: {
    ...AUDIT_LOGS_MODULE.ACTION,
  },
} as const;