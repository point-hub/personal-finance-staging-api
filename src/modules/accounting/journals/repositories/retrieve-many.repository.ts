import { type IPagination, type IPipeline, type IQuery, MongoQueryBuilder, MongoService } from '@point-hub/papi';
import type { AggregateOptions, Db } from 'mongodb';

import { COLLECTIONS } from '@/database/collections';
import { MASTER_ALLOCATIONS_MODULE } from '@/modules/master/allocations/constants';
import { MASTER_CHART_OF_ACCOUNTS_MODULE } from '@/modules/master/chart-of-accounts/constants';
import { USERS_MODULE } from '@/modules/users/constants';

import { ACCOUNTING_JOURNALS_MODULE } from '../constants';
import type { IRetrieveOutput } from './retrieve.repository';

/**
 * Defines the contract for retrieving multiple journal lines with pagination.
 */
export interface IRetrieveManyRepository {
  handle(query?: IQuery): Promise<IRetrieveManyOutput>
}

/**
 * Represents the response of retrieving multiple journal lines.
 */
export interface IRetrieveManyOutput {
  /** Retrieved journal lines. */
  data: IRetrieveOutput[]

  /** Pagination metadata. */
  pagination: IPagination
}

/** Collections that post journals. Add new source modules here. */
const SOURCE_COLLECTIONS = [
  COLLECTIONS.FINANCE_CASH_PAYMENTS_MODULE,
  COLLECTIONS.FINANCE_BANK_PAYMENTS_MODULE,
];

/**
 * Repository for retrieving journal lines with filtering, sorting, and pagination.
 *
 * Joins the chart of account and the creator of each line.
 */
export class RetrieveManyRepository implements IRetrieveManyRepository {
  /**
   * Creates a new retrieve-many repository instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Optional MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /**
   * Retrieves journal lines based on the provided query parameters.
   *
   * @param query - Query parameters for filtering, sorting, and pagination.
   * @returns Retrieved journal lines and pagination metadata.
   */
  async handle(query?: IQuery): Promise<IRetrieveManyOutput> {
    const mongoService = new MongoService(this.database);
    const allowedFields = [
      'date',
      'source_type',
      'source_id',
      'source',
      'chart_of_account_id',
      'chart_of_account',
      'subledger_type',
      'subledger_id',
      'subledger',
      'allocation_id',
      'allocation',
      'description',
      'debit',
      'credit',
      'status',
      'pair_id',
      'created_at',
      'created_by_id',
      'created_by',
    ];
    const fields = MongoQueryBuilder.resolveFields(query?.fields, allowedFields);

    const pipeline: IPipeline[] = [
      ...this.pipeQueryFilter(query),
    ];

    const response = await mongoService.retrievePaginated<IRetrieveOutput>(ACCOUNTING_JOURNALS_MODULE.COLLECTION, pipeline, {
      page: query?.page,
      pageSize: query?.page_size,
      sort: query?.sort,
      afterPagination: [
        ...this.pipeJoinChartOfAccount(),
        ...this.pipeJoinSource(),
        ...this.pipeJoinUser(),
        ...this.pipeJoinAllocation(),
        ...this.pipeProject(fields),
      ],
      aggregateOptions: {
        ...this.options,
      },
    });

    return {
      data: response.data.map(item =>
        MongoQueryBuilder.fromObjectIds<IRetrieveOutput>(item, ACCOUNTING_JOURNALS_MODULE.OBJECT_ID_FIELDS),
      ),
      pagination: response.pagination,
    };
  }

  /**
   * Builds MongoDB match stages from the provided query parameters.
   *
   * @param query - Query parameters containing search filters.
   * @returns MongoDB aggregation match stages.
   */
  private pipeQueryFilter(query?: IQuery): IPipeline[] {
    const filters: Record<string, unknown>[] = [];

    if (!query) {
      return [];
    }

    // General search across multiple fields
    if (query['search.all']) {
      // Escape special characters so the input is searched as plain text.
      const keyword = String(query['search.all']).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const searchRegex = { $regex: keyword, $options: 'i' };
      filters.push({
        $or: ['description', 'source_type', 'subledger_type'].map((field) => ({ [field]: searchRegex })),
      });
    }

    // Filter Date
    MongoQueryBuilder.addDateRangeFilter(filters, 'date', query['filter.date_from'], query['filter.date_to']);
    MongoQueryBuilder.addDateRangeFilter(filters, 'created_at', query['filter.created_at_from'], query['filter.created_at_to']);

    // Filter Regex
    MongoQueryBuilder.addRegexFilter(filters, 'description', MongoQueryBuilder.getQueryString(query, 'search.description'));

    // Filter Number
    MongoQueryBuilder.addNumberFilter(filters, 'debit', MongoQueryBuilder.getQueryString(query, 'filter.debit'));
    MongoQueryBuilder.addNumberFilter(filters, 'credit', MongoQueryBuilder.getQueryString(query, 'filter.credit'));

    // Filter ObjectId
    for (const field of ['_id', 'source_id', 'chart_of_account_id', 'allocation_id', 'subledger_id', 'created_by_id']) {
      MongoQueryBuilder.addObjectIdFilter(filters, field, MongoQueryBuilder.getQueryString(query, `filter.${field}`));
    }

    return filters.length > 0 ? [{ $match: { $and: filters } }] : [];
  }

  /**
   * Joins the allocation of the line.
   * Preserves the line when it has no allocation, such as a cash line.
   */
  private pipeJoinAllocation(): IPipeline[] {
    return [
      {
        $lookup: {
          from: MASTER_ALLOCATIONS_MODULE.COLLECTION,
          localField: 'allocation_id',
          foreignField: '_id',
          pipeline: [{ $project: { _id: 1, code: 1, name: 1 } }],
          as: 'allocation',
        },
      },
      { $unwind: { path: '$allocation', preserveNullAndEmptyArrays: true } },
    ];
  }

  /** Joins the document that posted the line, whichever collection it is in. */
  private pipeJoinSource(): IPipeline[] {
    return [
      ...SOURCE_COLLECTIONS.map((collection) => ({
        $lookup: {
          from: collection,
          localField: 'source_id',
          foreignField: '_id',
          pipeline: [{ $project: { _id: 1, code: 1 } }],
          as: `source_${collection}`,
        },
      })),
      {
        $addFields: {
          source: {
            $first: {
              $concatArrays: SOURCE_COLLECTIONS.map((collection) => `$source_${collection}`),
            },
          },
        },
      },
    ];
  }

  /**
   * Joins the code and name of the chart of account.
   * Preserves the line when no matching account is found.
   */
  private pipeJoinChartOfAccount(): IPipeline[] {
    return [
      {
        $lookup: {
          from: MASTER_CHART_OF_ACCOUNTS_MODULE.COLLECTION,
          localField: 'chart_of_account_id',
          foreignField: '_id',
          pipeline: [{ $project: { _id: 1, code: 1, name: 1 } }],
          as: 'chart_of_account',
        },
      },
      { $unwind: { path: '$chart_of_account', preserveNullAndEmptyArrays: true } },
    ];
  }

  /**
   * Joins the user who created the line.
   * Preserves the line when no matching user is found.
   */
  private pipeJoinUser(): IPipeline[] {
    return [
      {
        $lookup: {
          from: USERS_MODULE.COLLECTION,
          localField: 'created_by_id',
          foreignField: '_id',
          pipeline: [{ $project: { _id: 1, name: 1, username: 1, email: 1 } }],
          as: 'created_by',
        },
      },
      { $unwind: { path: '$created_by', preserveNullAndEmptyArrays: true } },
    ];
  }

  /**
   * Builds the aggregation projection stage.
   *
   * @param fields - Fields to include in the response.
   * @returns MongoDB projection stage.
   */
  private pipeProject(fields: string[]): IPipeline[] {
    return [
      {
        $project: {
          _id: 1,
          ...Object.fromEntries(fields.map(f => [f, 1])),
        },
      },
    ];
  }
}