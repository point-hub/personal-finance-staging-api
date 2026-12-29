import { type IPagination, type IPipeline, type IQuery, MongoQueryBuilder, MongoService } from '@point-hub/papi';
import { type AggregateOptions, type Db, ObjectId } from 'mongodb';

import { FINANCE_BANK_PAYMENTS_MODULE } from '../../bank-payments/constants';
import { FINANCE_CASH_PAYMENTS_MODULE } from '../constants';
import type { IRetrieveOutput } from './retrieve.repository';

export type ICashBankReportData = IRetrieveOutput & { source: 'cash' | 'bank' };
const CHART_OF_ACCOUNTS = 'master_chart_of_accounts';

/**
 * Repository contract for the combined cash and bank report.
 */
export interface ICashBankReportRepository {
  handle(query?: IQuery): Promise<ICashBankReportOutput>
}

export interface ICashBankReportOutput {
  data: ICashBankReportData[]
  pagination: IPagination
}

/**
 * Combined report of cash and bank payments.
 */
export class CashBankReportRepository {
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /** Hides private accounts on payments created by other users. */
  private async pipeHidePrivate(query?: IQuery): Promise<IPipeline[]> {
    const accounts = await this.database
      .collection(CHART_OF_ACCOUNTS)
      .find({ is_private: true }, { projection: { _id: 1 }, session: this.options?.session })
      .toArray();

    console.log({
      user_id: query?.user_id,
      private_accounts: accounts.map(account => String(account._id)),
    });

    if (accounts.length === 0) return [];

    const privateIds = accounts.map(account => account._id);
    const value = String(query?.user_id ?? '');
    const userId = ObjectId.isValid(value) ? new ObjectId(value) : null;
    // Without a valid user, nobody counts as the creator
    const isOwner = userId ? { $eq: ['$created_by_id', userId] } : false;
    const ownRecord = userId ? [{ created_by_id: userId }] : [];
    const visibleTotal = (type: 'receive' | 'pay', field: string) => ({
      $cond: [
        { $and: [{ $not: [isOwner] }, { $eq: ['$type', type] }] },
        { $sum: '$details.amount' },
        `$${field}`,
      ],
    });

    return [
      { $match: { $or: [...ownRecord, { cash_account_id: { $nin: privateIds } }] } },
      {
        $set: {
          details: {
            $filter: {
              input: { $ifNull: ['$details', []] },
              as: 'detail',
              cond: { $or: [isOwner, { $not: [{ $in: ['$$detail.account_id', privateIds] }] }] },
            },
          },
        },
      },
      { $match: { $or: [...ownRecord, { 'details.0': { $exists: true } }] } },
      { $set: { received: visibleTotal('receive', 'received'), disbursed: visibleTotal('pay', 'disbursed') } },
    ];
  }


  async handle(query: IQuery = {}): Promise<ICashBankReportOutput> {
    const response = await new MongoService(this.database).retrievePaginated<ICashBankReportData>(
      FINANCE_CASH_PAYMENTS_MODULE.COLLECTION,
      [...this.pipeUnion(), ...await this.pipeHidePrivate(query), ...this.pipeMatch(query)],
      {
        page: query.page,
        pageSize: query.page_size,
        sort: query.sort,
        afterPagination: [
          ...this.pipeFilterDetails(query),
          ...this.pipeJoin(),
        ],
        aggregateOptions: { ...this.options },
      },
    );

    return {
      data: response.data.map(item =>
        MongoQueryBuilder.fromObjectIds<ICashBankReportData>(item, FINANCE_CASH_PAYMENTS_MODULE.OBJECT_ID_FIELDS),
      ),
      pagination: response.pagination,
    };
  }

  /** Cash and bank records with the same field names. */
  private pipeUnion(): IPipeline[] {
    return [
      { $set: { source: 'cash' } },
      {
        $unionWith: {
          coll: FINANCE_BANK_PAYMENTS_MODULE.COLLECTION,
          pipeline: [{ $set: { source: 'bank', cash_account_id: '$bank_account_id' } }],
        },
      },
    ];
  }

  private pipeMatch(query: IQuery): IPipeline[] {
    const get = (key: string) => MongoQueryBuilder.getQueryString(query, key);
    const filters: Record<string, unknown>[] = [];

    const search = get('search.all');
    if (search) {
      filters.push({ code: { $regex: this.escape(search), $options: 'i' } });
    }

    MongoQueryBuilder.addDateRangeFilter(filters, 'created_at', query['filter.created_at_from'], query['filter.created_at_to']);
    MongoQueryBuilder.addObjectIdFilter(filters, 'cash_account_id', get('filter.cash_account_id'));
    MongoQueryBuilder.addObjectIdFilter(filters, 'contact_id', get('filter.contact_id'));
    MongoQueryBuilder.addExactFilter(filters, 'source', get('filter.source'));
    MongoQueryBuilder.addRegexFilter(filters, 'code', get('search.code'));
    MongoQueryBuilder.addNumberFilter(filters, 'received', get('filter.received'));
    MongoQueryBuilder.addNumberFilter(filters, 'disbursed', get('filter.disbursed'));

    // The same detail row must match all detail filters
    const rowFilters: Record<string, unknown>[] = [];
    MongoQueryBuilder.addObjectIdFilter(rowFilters, 'account_id', get('filter.account_id'));
    MongoQueryBuilder.addObjectIdFilter(rowFilters, 'allocation_id', get('filter.allocation_id'));

    const description = get('filter.description');
    if (description) {
      rowFilters.push({ description: { $regex: this.escape(description), $options: 'i' } });
    }

    if (rowFilters.length > 0) {
      filters.push({ details: { $elemMatch: { $and: rowFilters } } });
    }

    return filters.length > 0 ? [{ $match: { $and: filters } }] : [];
  }

  /** Removes detail rows that don't match. */
  private pipeFilterDetails(query: IQuery): IPipeline[] {
    const conditions: Record<string, unknown>[] = [];

    for (const field of ['account_id', 'allocation_id']) {
      const value = MongoQueryBuilder.getQueryString(query, `filter.${field}`);
      if (value && ObjectId.isValid(value)) {
        conditions.push({ $eq: [`$$detail.${field}`, new ObjectId(value)] });
      }
    }

    const description = MongoQueryBuilder.getQueryString(query, 'filter.description');
    if (description) {
      conditions.push({
        $regexMatch: { input: { $ifNull: ['$$detail.description', ''] }, regex: this.escape(description), options: 'i' },
      });
    }

    if (conditions.length === 0) return [];

    return [{
      $set: {
        details: { $filter: { input: '$details', as: 'detail', cond: { $and: conditions } } },
      },
    }];
  }

  private pipeJoin(): IPipeline[] {
    const lookup = (from: string, localField: string, as: string): IPipeline => ({
      $lookup: {
        from,
        localField,
        foreignField: '_id',
        pipeline: [{ $project: { _id: 1, code: 1, name: 1 } }],
        as,
      },
    });

    const findById = (source: string, id: string) => ({
      $ifNull: [{ $first: { $filter: { input: source, cond: { $eq: ['$$this._id', id] } } } }, null],
    });

    return [
      lookup('master_chart_of_accounts', 'cash_account_id', '_cash_accounts'),
      lookup('master_chart_of_accounts', 'details.account_id', '_accounts'),
      lookup('master_allocations', 'details.allocation_id', '_allocations'),
      lookup('master_customers', 'contact_id', '_customers'),
      lookup('master_suppliers', 'contact_id', '_suppliers'),
      {
        $set: {
          cash_account: { $first: '$_cash_accounts' },
          contact: {
            $switch: {
              branches: [
                { case: { $in: ['$contact_type', ['customer', 'customers']] }, then: { $first: '$_customers' } },
                { case: { $in: ['$contact_type', ['supplier', 'suppliers']] }, then: { $first: '$_suppliers' } },
              ],
              default: null,
            },
          },
          details: {
            $map: {
              input: { $ifNull: ['$details', []] },
              as: 'detail',
              in: {
                $mergeObjects: ['$$detail', {
                  account: findById('$_accounts', '$$detail.account_id'),
                  allocation: findById('$_allocations', '$$detail.allocation_id'),
                }],
              },
            },
          },
        },
      },
      { $unset: ['_cash_accounts', '_accounts', '_allocations', '_customers', '_suppliers'] },
    ];
  }

  private escape(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}