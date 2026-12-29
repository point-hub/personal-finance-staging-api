import type { IPipeline } from '@point-hub/papi';
import { type Db, ObjectId } from 'mongodb';

import { FINANCE_BANK_PAYMENTS_MODULE } from '../../bank-payments/constants';
import { FINANCE_CASH_PAYMENTS_MODULE } from '../constants';

export interface IGeneralLedgerQuery {
  account_id: string
  date_from?: string // YYYY-MM-DD
  date_to?: string // YYYY-MM-DD
  page?: number
  page_size?: number
}

export interface IGeneralLedgerRow {
  _id: string
  row_id: string
  source: 'cash' | 'bank'
  date: string
  code: string
  description?: string
  offset_account: { _id: string, code: string, name: string } | null
  debit: number
  credit: number
  balance: number
}

export interface IGeneralLedgerOutput {
  data: IGeneralLedgerRow[]
  opening_balance: number
  total_debit: number
  total_credit: number
  closing_balance: number
  pagination: { page: number, page_size: number, page_count: number, total_document: number }
}

export interface IGeneralLedgerRepository {
  handle(query: IGeneralLedgerQuery): Promise<IGeneralLedgerOutput>
}

export class GeneralLedgerRepository implements IGeneralLedgerRepository {
  constructor(public database: Db) { }

  async handle(query: IGeneralLedgerQuery): Promise<IGeneralLedgerOutput> {
    const accountId = new ObjectId(query['filter.account_id']);
    console.log('=====', accountId);
    const page = Math.max(Number(query.page) || 1, 1);
    const pageSize = Math.max(Number(query.page_size) || 10, 1);

    const inPeriod: IPipeline[] = query.date_from ? [{ $match: { date: { $gte: query.date_from } } }] : [];
    const beforePeriod: IPipeline = query.date_from
      ? { $match: { date: { $lt: query.date_from } } }
      : { $match: { $expr: false } };

    const source = (name: 'cash' | 'bank', field: string): IPipeline[] => [
      {
        $match: {
          is_archived: { $ne: true },
          ...(query.date_to && { date: { $lte: query.date_to } }),
          $or: [{ [field]: accountId }, { 'details.account_id': accountId }],
        },
      },
      { $set: { source: name, cash_account_id: `$${field}` } },
    ];

    const amountWhen = (type: 'receive' | 'pay') => ({
      $cond: [{ $eq: ['$type', type] }, { $ifNull: ['$details.amount', 0] }, 0],
    });

    const pipeline: IPipeline[] = [
      ...source('cash', 'cash_account_id'),
      {
        $unionWith: {
          coll: FINANCE_BANK_PAYMENTS_MODULE.COLLECTION,
          pipeline: source('bank', 'bank_account_id'),
        },
      },
      { $unwind: '$details' },
      // Two lines per detail row
      {
        $set: {
          line: [
            { account_id: '$cash_account_id', offset_id: '$details.account_id', debit: amountWhen('receive'), credit: amountWhen('pay') },
            { account_id: '$details.account_id', offset_id: '$cash_account_id', debit: amountWhen('pay'), credit: amountWhen('receive') },
          ],
        },
      },
      { $unwind: '$line' },
      { $match: { 'line.account_id': accountId } },
      // Running balance, calculated before pagination
      {
        $setWindowFields: {
          sortBy: { date: 1, created_at: 1, _id: 1, 'details.row_id': 1 },
          output: {
            balance: {
              $sum: { $subtract: ['$line.debit', '$line.credit'] },
              window: { documents: ['unbounded', 'current'] },
            },
          },
        },
      },
      {
        $facet: {
          opening: [
            beforePeriod,
            { $group: { _id: null, amount: { $sum: { $subtract: ['$line.debit', '$line.credit'] } } } },
          ],
          totals: [
            ...inPeriod,
            { $group: { _id: null, debit: { $sum: '$line.debit' }, credit: { $sum: '$line.credit' }, count: { $sum: 1 } } },
          ],
          data: [
            ...inPeriod,
            { $sort: { date: 1, created_at: 1, _id: 1, 'details.row_id': 1 } },
            { $skip: (page - 1) * pageSize },
            { $limit: pageSize },
            {
              $lookup: {
                from: 'master_chart_of_accounts',
                localField: 'line.offset_id',
                foreignField: '_id',
                pipeline: [{ $project: { _id: { $toString: '$_id' }, code: 1, name: 1 } }],
                as: 'offset',
              },
            },
            {
              $project: {
                _id: { $toString: '$_id' },
                row_id: '$details.row_id',
                source: 1,
                date: 1,
                code: 1,
                description: '$details.description',
                offset_account: { $ifNull: [{ $first: '$offset' }, null] },
                debit: '$line.debit',
                credit: '$line.credit',
                balance: 1,
              },
            },
          ],
        },
      },
    ];

    const [result] = await this.database
      .collection(FINANCE_CASH_PAYMENTS_MODULE.COLLECTION)
      .aggregate(pipeline, { allowDiskUse: true })
      .toArray();

    const opening = result?.opening[0]?.amount ?? 0;
    const totals = result?.totals[0] ?? { debit: 0, credit: 0, count: 0 };

    return {
      data: (result?.data ?? []) as IGeneralLedgerRow[],
      opening_balance: opening,
      total_debit: totals.debit,
      total_credit: totals.credit,
      closing_balance: opening + totals.debit - totals.credit,
      pagination: {
        page,
        page_size: pageSize,
        page_count: Math.ceil(totals.count / pageSize),
        total_document: totals.count,
      },
    };
  }
}