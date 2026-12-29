import { type IPagination, type IPipeline, type IQuery, MongoQueryBuilder, MongoService } from '@point-hub/papi';
import { type AggregateOptions, type Db, ObjectId } from 'mongodb';

import { FINANCE_CASH_PAYMENTS_MODULE } from '../constants';
import type { IRetrieveOutput } from './retrieve.repository';

const CHART_OF_ACCOUNTS = 'master_chart_of_accounts';
const ALLOCATIONS = 'master_allocations';
const CUSTOMERS = 'master_customers';
const SUPPLIERS = 'master_suppliers';

/**
 * Defines the contract for retrieving multiple records with pagination.
 */
export interface IRetrieveManyRepository {
  handle(query?: IQuery): Promise<IRetrieveManyOutput>
}

/**
 * Represents the response of retrieving multiple records.
 */
export interface IRetrieveManyOutput {
  /** Retrieved records. */
  data: IRetrieveOutput[]

  /** Pagination metadata. */
  pagination: IPagination
}

/**
 * Repository for retrieving multiple records with filtering, sorting, and pagination.
 */
export class RetrieveManyRepository implements IRetrieveManyRepository {
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /**
   * Filters before pagination, then joins and projects only the current page.
   */
  async handle(query?: IQuery): Promise<IRetrieveManyOutput> {
    const mongoService = new MongoService(this.database);
    const allowedFields = [
      'type',
      'date',
      'code',
      'contact_id',
      'contact_type',
      'contact',
      'cash_account_id',
      'cash_account',
      'details',
      'received',
      'disbursed',
      'notes',
      'is_archived',
      'created_at',
      'created_by',
      'updated_at',
      'updated_by',
    ];
    const fields = MongoQueryBuilder.resolveFields(query?.fields, allowedFields);

    const pipeline: IPipeline[] = [
      ...await this.pipeHidePrivate(query),
      ...this.pipeQueryFilter(query),
    ];

    const response = await mongoService.retrievePaginated<IRetrieveOutput>(FINANCE_CASH_PAYMENTS_MODULE.COLLECTION, pipeline, {
      page: query?.page,
      pageSize: query?.page_size,
      sort: query?.sort,
      afterPagination: [
        ...this.pipeFilterDetails(query),
        ...this.pipeJoinUser('created_by'),
        ...this.pipeJoinUser('updated_by'),
        ...this.pipeJoinCashAccount(),
        ...this.pipeJoinContact(),
        ...this.pipeJoinDetails(),
        ...this.pipeProject(fields),
      ],
      aggregateOptions: {
        ...this.options,
      },
    });

    return {
      data: response.data.map(item =>
        MongoQueryBuilder.fromObjectIds<IRetrieveOutput>(item, FINANCE_CASH_PAYMENTS_MODULE.OBJECT_ID_FIELDS),
      ),
      pagination: response.pagination,
    };
  }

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

  private pipeQueryFilter(query?: IQuery): IPipeline[] {
    const filters: Record<string, unknown>[] = [];

    if (!query) {
      return [];
    }

    // General search across multiple fields
    if (query?.['search.all']) {
      const searchRegex = { $regex: query?.['search.all'], $options: 'i' };
      const fields = ['code', 'name'];
      filters.push({
        $or: fields.map((field) => ({ [field]: searchRegex })),
      });
    }
    console.log('=======');
    if (!query.private) {
      // TODO: if chart_of_accounts.private === true, then should be filtered
    }
    console.log('=======');

    // Filter Date
    MongoQueryBuilder.addDateRangeFilter(filters, 'created_at', query?.['filter.created_at_from'], query?.['filter.created_at_to']);
    MongoQueryBuilder.addDateRangeFilter(filters, 'updated_at', query?.['filter.updated_at_from'], query?.['filter.updated_at_to']);

    // Filter ObjectId
    MongoQueryBuilder.addObjectIdFilter(filters, '_id', MongoQueryBuilder.getQueryString(query, 'filter._id'));
    MongoQueryBuilder.addObjectIdFilter(filters, 'cash_account_id', MongoQueryBuilder.getQueryString(query, 'filter.cash_account_id'));
    MongoQueryBuilder.addObjectIdFilter(filters, 'contact_id', MongoQueryBuilder.getQueryString(query, 'filter.contact_id'));

    // Filter Regex
    MongoQueryBuilder.addRegexFilter(filters, 'code', MongoQueryBuilder.getQueryString(query, 'search.code'));
    MongoQueryBuilder.addRegexFilter(filters, 'contact.code', MongoQueryBuilder.getQueryString(query, 'search.contact.code'));
    MongoQueryBuilder.addRegexFilter(filters, 'contact.name', MongoQueryBuilder.getQueryString(query, 'search.contact.name'));
    MongoQueryBuilder.addRegexFilter(filters, 'cash_account.code', MongoQueryBuilder.getQueryString(query, 'search.cash_account.code'));
    MongoQueryBuilder.addRegexFilter(filters, 'cash_account.name', MongoQueryBuilder.getQueryString(query, 'search.cash_account.name'));
    MongoQueryBuilder.addRegexFilter(filters, 'notes', MongoQueryBuilder.getQueryString(query, 'search.notes'));

    // Filter Exact
    MongoQueryBuilder.addExactFilter(filters, 'code', MongoQueryBuilder.getQueryString(query, 'filter.code'));

    MongoQueryBuilder.addNumberFilter(filters, 'received', MongoQueryBuilder.getQueryString(query, 'filter.received'));
    MongoQueryBuilder.addNumberFilter(filters, 'disbursed', MongoQueryBuilder.getQueryString(query, 'filter.disbursed'));

    // Filter Boolean
    MongoQueryBuilder.addBooleanFilter(filters, 'is_archived', MongoQueryBuilder.getQueryString(query, 'filter.is_archived'));

    // Filter Details: the same row must match all of them
    const rowFilters: Record<string, unknown>[] = [];

    MongoQueryBuilder.addObjectIdFilter(rowFilters, 'account_id', MongoQueryBuilder.getQueryString(query, 'filter.account_id'));
    MongoQueryBuilder.addObjectIdFilter(rowFilters, 'allocation_id', MongoQueryBuilder.getQueryString(query, 'filter.allocation_id'));

    const description = this.descriptionPattern(query);
    if (description) {
      rowFilters.push({ description: { $regex: description, $options: 'i' } });
    }

    if (rowFilters.length > 0) {
      filters.push({ details: { $elemMatch: { $and: rowFilters } } });
    }

    return filters.length > 0 ? [{ $match: { $and: filters } }] : [];
  }

  /** Description search as plain text, so characters such as ( or * are safe. */
  private descriptionPattern(query?: IQuery): string | undefined {
    if (!query) return undefined;

    const value = MongoQueryBuilder.getQueryString(query, 'filter.description');

    return value?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /** Keeps only the detail rows that match every detail filter. */
  private pipeFilterDetails(query?: IQuery): IPipeline[] {
    if (!query) return [];

    const conditions: Record<string, unknown>[] = [];

    for (const field of ['account_id', 'allocation_id']) {
      const value = MongoQueryBuilder.getQueryString(query, `filter.${field}`);
      if (value && ObjectId.isValid(value)) {
        conditions.push({ $eq: [`$$detail.${field}`, new ObjectId(value)] });
      }
    }

    const description = this.descriptionPattern(query);
    if (description) {
      conditions.push({
        $regexMatch: { input: { $ifNull: ['$$detail.description', ''] }, regex: description, options: 'i' },
      });
    }

    if (conditions.length === 0) return [];

    return [{
      $set: {
        details: {
          $filter: {
            input: { $ifNull: ['$details', []] },
            as: 'detail',
            cond: { $and: conditions },
          },
        },
      },
    }];
  }

  private pipeJoinUser(field: 'created_by' | 'updated_by'): IPipeline[] {
    return [
      {
        $lookup: {
          from: 'users',
          let: { userId: `$${field}_id` },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$userId'] } } },
            { $project: { _id: 1, name: 1, username: 1, email: 1 } },
          ],
          as: field,
        },
      },
      {
        $unwind: {
          path: `$${field}`,
          preserveNullAndEmptyArrays: true,
        },
      },
    ];
  }

  /** Looks up records by ID, keeping only what the response shows. */
  private pipeLookup(from: string, localField: string, as: string): IPipeline {
    return {
      $lookup: {
        from,
        localField,
        foreignField: '_id',
        pipeline: [{ $project: { _id: 1, code: 1, name: 1 } }],
        as,
      },
    };
  }

  /** `contact_type` decides which collection `contact_id` belongs to. */
  private pipeJoinContact(): IPipeline[] {
    return [
      this.pipeLookup(CUSTOMERS, 'contact_id', '_customers'),
      this.pipeLookup(SUPPLIERS, 'contact_id', '_suppliers'),
      {
        $set: {
          contact: {
            $switch: {
              branches: [
                { case: { $in: ['$contact_type', ['customer', 'customers']] }, then: { $first: '$_customers' } },
                { case: { $in: ['$contact_type', ['supplier', 'suppliers']] }, then: { $first: '$_suppliers' } },
              ],
              default: null,
            },
          },
        },
      },
    ];
  }

  private pipeJoinCashAccount(): IPipeline[] {
    return [
      this.pipeLookup(CHART_OF_ACCOUNTS, 'cash_account_id', 'cash_account'),
      { $unwind: { path: '$cash_account', preserveNullAndEmptyArrays: true } },
    ];
  }

  /**
   * Adds `account` and `allocation` to every detail row. All IDs are fetched
   * at once, then matched to their rows, which keeps the row order.
   */
  private pipeJoinDetails(): IPipeline[] {
    const findById = (source: string, id: string) => ({
      $ifNull: [
        {
          $first: {
            $filter: { input: source, cond: { $eq: ['$$this._id', id] } },
          },
        },
        null,
      ],
    });

    return [
      this.pipeLookup(CHART_OF_ACCOUNTS, 'details.account_id', '_accounts'),
      this.pipeLookup(ALLOCATIONS, 'details.allocation_id', '_allocations'),
      {
        $set: {
          details: {
            $map: {
              input: { $ifNull: ['$details', []] },
              as: 'detail',
              in: {
                $mergeObjects: [
                  '$$detail',
                  {
                    account: findById('$_accounts', '$$detail.account_id'),
                    allocation: findById('$_allocations', '$$detail.allocation_id'),
                  },
                ],
              },
            },
          },
        },
      },
    ];
  }

  /** Includes only the requested fields, which also drops the temporary arrays. */
  private pipeProject(fields: string[]): IPipeline[] {
    return [
      {
        $project: {
          _id: 1,
          ...Object.fromEntries(fields.map(f => [f, 1])),
          ...(fields.includes('contact_id') && { contact: 1 }),
          ...(fields.includes('cash_account_id') && { cash_account: 1 }),
        },
      },
    ];
  }
}