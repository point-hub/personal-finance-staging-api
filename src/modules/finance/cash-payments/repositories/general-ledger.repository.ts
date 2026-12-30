import type { IPipeline } from '@point-hub/papi';
import { type Db, ObjectId } from 'mongodb';

import { FINANCE_BANK_PAYMENTS_MODULE } from '../../bank-payments/constants';
import { FINANCE_CASH_PAYMENTS_MODULE } from '../constants';

const CHART_OF_ACCOUNTS = 'master_chart_of_accounts';

export interface IGeneralLedgerQuery {
  'account_id'?: string
  'filter.account_id'?: string
  'date_from'?: string // YYYY-MM-DD
  'filter.date_from'?: string
  'date_to'?: string // YYYY-MM-DD
  'filter.date_to'?: string
  'page'?: number
  'page_size'?: number
  'user_id'?: string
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
    const id = String(query['filter.account_id'] ?? query.account_id ?? '');
    if (!ObjectId.isValid(id)) {
      throw new Error('account_id is required');
    }

    const accountId = new ObjectId(id);
    const dateFrom = query['filter.date_from'] ?? query.date_from;
    const dateTo = query['filter.date_to'] ?? query.date_to;
    const page = Math.max(Number(query.page) || 1, 1);
    const pageSize = Math.max(Number(query.page_size) || 10, 1);

    const inPeriod: IPipeline[] = dateFrom ? [{ $match: { date: { $gte: dateFrom } } }] : [];
    const beforePeriod: IPipeline = dateFrom
      ? { $match: { date: { $lt: dateFrom } } }
      : { $match: { $expr: false } };

    const source = (name: 'cash' | 'bank', field: string): IPipeline[] => [
      {
        $match: {
          is_archived: { $ne: true },
          ...(dateTo && { date: { $lte: dateTo } }),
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
      // Before the balance and totals, so hidden amounts aren't counted
      ...await this.pipeHidePrivate(query),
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
                from: CHART_OF_ACCOUNTS,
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

  /** Hides private accounts on payments created by other users. */
  private async pipeHidePrivate(query: IGeneralLedgerQuery): Promise<IPipeline[]> {

    if (String(query?.private) === 'true') return [];
    const accounts = await this.database
      .collection(CHART_OF_ACCOUNTS)
      .find({ is_private: true }, { projection: { _id: 1 } })
      .toArray();

    if (accounts.length === 0) return [];

    const privateIds = accounts.map(account => account._id);
    const value = String(query.user_id ?? '');
    const ownRecord = ObjectId.isValid(value) ? [{ created_by_id: new ObjectId(value) }] : [];

    return [{
      $match: {
        $or: [
          ...ownRecord,
          { cash_account_id: { $nin: privateIds }, 'details.account_id': { $nin: privateIds } },
        ],
      },
    }];
  }
}