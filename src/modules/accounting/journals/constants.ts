import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';

/**
 * Defines the module configuration for accounting journals.
 *
 * Includes collection metadata, ObjectId conversion fields,
 * sensitive field redaction, and audit log actions.
 */
export const ACCOUNTING_JOURNALS_MODULE = {
  /** Module identifier. */
  NAME: 'accounting_journals',

  /** MongoDB collection name. */
  COLLECTION: 'accounting_journals',

  /** Fields that should be converted to MongoDB ObjectId. */
  OBJECT_ID_FIELDS: [
    '_id',
    'source_id',
    'chart_of_account_id',
    'allocation_id',
    'subledger_id',
    'created_by_id',
    'updated_by_id',
  ],

  /** Fields that should be excluded from responses or redacted in audit log records. */
  REDACT_FIELDS: [],

  /** Audit log action definitions inherited from the audit logs module. */
  ACTION: {
    ...AUDIT_LOGS_MODULE.ACTION,
  },
} as const;