/**
 * MongoDB Schema
 *
 * https://www.mongodb.com/docs/current/core/schema-validation/update-schema-validation/
 * https://www.mongodb.com/docs/drivers/node/current/fundamentals/indexes/
 */

import type { ISchema } from '@point-hub/papi';

import { MASTER_CHART_OF_ACCOUNTS_MODULE } from './constants';

/**
 * Defines the database schema and validation rules for the Master Chart of Accounts collection.
 *
 * Includes unique constraints, conditional unique constraints, indexes,
 * and MongoDB document validation.
 */
export const schema: ISchema[] = [
  {
    /** MongoDB collection name. */
    collection: MASTER_CHART_OF_ACCOUNTS_MODULE.COLLECTION,

    /**
     * Fields or field combinations that must contain unique values.
     * Names are unique per parent, so a group and its child account may share a name.
     */
    unique: [['code'], ['parent_id', 'name']],

    /** Conditional unique constraints applied when the fields exist. */
    uniqueIfExists: [],

    /** Additional database indexes. */
    indexes: [
      { spec: ['parent_id'], options: {} },
      { spec: ['ancestors'], options: {} },
    ],

    /** MongoDB JSON Schema validation rules. */
    schema: {
      bsonType: 'object',
      required: ['code', 'name', 'ancestors', 'normal_balance', 'is_postable'],
      additionalProperties: false,
      properties: {
        _id: {
          bsonType: 'objectId',
          description: 'Unique ID for the document.',
        },
        parent_id: {
          bsonType: ['objectId', 'null'],
          description: 'The ID of the parent account. Empty for root accounts.',
        },
        ancestors: {
          bsonType: 'array',
          items: { bsonType: 'objectId' },
          description: 'Ancestor account IDs, ordered from root to parent.',
        },
        code: {
          bsonType: 'string',
          description: 'The unique account code.',
        },
        name: {
          bsonType: 'string',
          description: 'The name of the account.',
        },
        account_role: {
          bsonType: ['string', 'null'],
          description: 'Classification of the account role.',
        },
        normal_balance: {
          enum: ['debit', 'credit'],
          description: 'Default balance side of the account.',
        },
        is_postable: {
          bsonType: 'bool',
          description: 'Indicates whether journal entries can post to this account.',
        },
        is_private: {
          bsonType: 'bool',
          description: 'Indicates whether this account is hides from other user.',
        },
        notes: {
          bsonType: ['string', 'null'],
          description: 'Additional notes about the account.',
        },
        is_archived: {
          bsonType: 'bool',
          description: 'Indicates whether the record is archived.',
        },
        created_at: {
          bsonType: 'date',
          description: 'Timestamp indicating when this record was created.',
        },
        created_by_id: {
          bsonType: 'objectId',
          description: 'The ID of the user who created this record.',
        },
        updated_at: {
          bsonType: 'date',
          description: 'Timestamp indicating when this record was updated.',
        },
        updated_by_id: {
          bsonType: 'objectId',
          description: 'The ID of the user who updated this record.',
        },
      },
    },
  },
];