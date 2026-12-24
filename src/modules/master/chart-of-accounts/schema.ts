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

    /** Fields or field combinations that must contain unique values. */
    unique: [['code'], ['name']],

    /** Conditional unique constraints applied when the fields exist. */
    uniqueIfExists: [],

    /** Additional database indexes. */
    indexes: [],

    /** MongoDB JSON Schema validation rules. */
    schema: {
      bsonType: 'object',
      required: ['code', 'name'],
      additionalProperties: false,
      properties: {
        _id: {
          bsonType: 'objectId',
          description: 'Unique ID for the document.',
        },
        code: {
          bsonType: 'string',
          description: 'The code of the master chartofaccount entity.',
        },
        name: {
          bsonType: 'string',
          description: 'The name of the master chartofaccount entity.',
        },
        notes: {
          bsonType: 'string',
          description: 'Additional notes or information about the master chartofaccount entity.',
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