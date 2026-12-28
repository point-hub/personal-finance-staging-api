import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';

/**
 * Defines the module configuration for master customers.
 *
 * Includes collection metadata, ObjectId conversion fields,
 * sensitive field redaction, and audit log actions.
 */
export const MASTER_CUSTOMERS_MODULE = {
  /** Module identifier. */
  NAME: 'master_customers',

  /** MongoDB collection name. */
  COLLECTION: 'master_customers',

  /** Fields that should be converted to MongoDB ObjectId. */
  OBJECT_ID_FIELDS: ['_id', 'group_id', 'created_by_id', 'updated_by_id'],

  /** Fields that should be excluded from responses or redacted in audit log records. */
  REDACT_FIELDS: [],

  /** Audit log action definitions inherited from the audit logs module. */
  ACTION: {
    ...AUDIT_LOGS_MODULE.ACTION,
  },
} as const;

export const MASTER_CUSTOMER_GROUPS_MODULE = {
  /** Module identifier. */
  NAME: 'master_customer_groups',

  /** MongoDB collection name. */
  COLLECTION: 'master_customer_groups',

  /** Fields that should be converted to MongoDB ObjectId. */
  OBJECT_ID_FIELDS: ['_id', 'created_by_id', 'updated_by_id'],

  /** Fields that should be excluded from responses or redacted in audit log records. */
  REDACT_FIELDS: [],

  /** Audit log action definitions inherited from the audit logs module. */
  ACTION: {
    ...AUDIT_LOGS_MODULE.ACTION,
  },
} as const;