/**
 * MongoDB Schema
 *
 * https://www.mongodb.com/docs/current/core/schema-validation/update-schema-validation/
 * https://www.mongodb.com/docs/drivers/node/current/fundamentals/indexes/
 */

import type { ISchema } from '@point-hub/papi';

import { JOURNALS_MODULE } from './constants';

export const schema: ISchema[] = [
  {
    collection: JOURNALS_MODULE.COLLECTION,
    unique: [[]],
    uniqueIfExists: [[]],
    indexes: [
      { spec: ['source_type', 'source_id'], options: {} },
      { spec: ['chart_of_account_id', 'date'], options: {} },
      { spec: ['subledger_type', 'subledger_id', 'date'], options: {} },
    ],
    schema: {
      bsonType: 'object',
      required: [
        'date',
        'source_type',
        'source_id',
        'chart_of_account_id',
        'debit',
        'credit',
      ],
      additionalProperties: false,
      properties: {
        _id: {
          bsonType: 'objectId',
          description: 'Unique ID for this journals.',
        },
        date: {
          bsonType: 'date',
          description: '',
        },
        source_type: {
          bsonType: 'string',
          description: '',
        },
        source_id: {
          bsonType: 'objectId',
          description: '',
        },
        chart_of_account_id: {
          bsonType: 'objectId',
          description: '',
        },
        subledger_type: {
          bsonType: 'string',
          description: '',
        },
        subledger_id: {
          bsonType: 'objectId',
          description: '',
        },
        allocation_id: {
          bsonType: 'objectId',
          description: '',
        },
        description: {
          bsonType: 'string',
          description: '',
        },
        debit: {
          bsonType: 'number',
          description: '',
        },
        credit: {
          bsonType: 'number',
          description: '',
        },
        created_at: {
          bsonType: 'date',
          description: 'Timestamp indicating when the action was performed.',
        },
        created_by_id: {
          bsonType: 'objectId',
          description: 'The ID of the user who created this record.',
        },
      },
    },
  },
];
