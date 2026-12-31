/**
 * MongoDB Schema
 *
 * https://www.mongodb.com/docs/current/core/schema-validation/update-schema-validation/
 * https://www.mongodb.com/docs/drivers/node/current/fundamentals/indexes/
 */

import type { ISchema } from '@point-hub/papi';

import { ACCOUNTING_JOURNALS_MODULE } from './constants';

export const schema: ISchema[] = [
  {
    collection: ACCOUNTING_JOURNALS_MODULE.COLLECTION,
    unique: [[]],
    uniqueIfExists: [[]],
    indexes: [
      { spec: ['source_type', 'source_id', 'status'], options: {} },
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
        'status',
      ],
      additionalProperties: false,
      properties: {
        _id: {
          bsonType: 'objectId',
          description: 'Unique ID for this journal line.',
        },
        date: {
          bsonType: 'date',
          description: 'Accounting date.',
        },
        source_type: {
          bsonType: 'string',
          description: 'Type of the source document.',
        },
        source_id: {
          bsonType: 'objectId',
          description: 'ID of the source document.',
        },
        chart_of_account_id: {
          bsonType: 'objectId',
          description: 'Account being debited or credited.',
        },
        subledger_type: {
          bsonType: 'string',
          description: 'Type of subledger (e.g. customer, supplier).',
        },
        subledger_id: {
          bsonType: ['objectId', 'string'],
          description: 'ID of the subledger record.',
        },
        allocation_id: {
          bsonType: 'objectId',
          description: 'ID of the allocation.',
        },
        description: {
          bsonType: 'string',
          description: 'Line memo.',
        },
        debit: {
          bsonType: 'number',
          minimum: 0,
          description: 'Debit amount. 0 for credit lines.',
        },
        credit: {
          bsonType: 'number',
          minimum: 0,
          description: 'Credit amount. 0 for debit lines.',
        },
        status: {
          enum: ['posted', 'reversed', 'reversal'],
          description: 'State of the line.',
        },
        pair_id: {
          bsonType: 'string',
          description: 'UUID shared by the debit and credit lines that offset each other.',
        },
        created_at: {
          bsonType: 'date',
          description: 'Timestamp when the line was created.',
        },
        created_by_id: {
          bsonType: 'objectId',
          description: 'User who created the line.',
        },
      },
    },
  },
];