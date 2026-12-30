import { type IPagination, type IPipeline, type IQuery, MongoQueryBuilder, MongoService } from '@point-hub/papi';
import { type AggregateOptions, type Db } from 'mongodb';

import { JOURNALS_MODULE } from '../constants';
import type { IRetrieveOutput } from './retrieve.repository';

/**
 * Repository contract for retrieving journals with pagination.
 */
export interface IRetrieveManyRepository {
  /**
   * Retrieve journals matching the specified query.
   *
   * @param query - Search, filter, pagination, and sorting parameters.
   * @returns Journals and pagination metadata.
   */
  handle(query?: IQuery): Promise<IRetrieveManyOutput>
}

/**
 * Output structure for retrieving multiple journals.
 */
export interface IRetrieveManyOutput {
  /** Retrieved journal records. */
  data: IRetrieveOutput[]

  /** Pagination metadata for the retrieved records. */
  pagination: IPagination
}

/**
 * Repository for retrieving multiple journals.
 *
 * Supports searching, filtering, field projection, sorting, and pagination.
 */
export class RetrieveManyRepository implements IRetrieveManyRepository {
  /**
   * Create a retrieve-many repository.
   *
   * @param database - MongoDB database connection.
   * @param options - Default MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /**
   * Retrieve journals with pagination.
   *
   * @param query - Search, filter, pagination, and sorting parameters.
   * @returns Retrieved journals and pagination metadata.
   */
  async handle(query?: IQuery): Promise<IRetrieveManyOutput> {
    const mongoService = new MongoService(this.database);
    const allowedFields = [
      'date',
      'source_type',
      'source_id',
      'chart_of_account_id',
      'subledger_type',
      'subledger_id',
      'allocation_id',
      'description',
      'debit',
      'credit',
      'created_at',
      'created_by_id',
      'created_by',
    ];
    const fields = MongoQueryBuilder.resolveFields(query?.fields, allowedFields);

    const pipeline: IPipeline[] = [
      ...this.pipeQueryFilter(query),
    ];

    const response = await mongoService.retrievePaginated<IRetrieveOutput>(JOURNALS_MODULE.COLLECTION, pipeline, {
      page: query?.page,
      pageSize: query?.page_size,
      sort: query?.sort,
      aggregateOptions: {
        ...this.options,
      },
      afterPagination: [
        ...this.pipeJoinUser('created_by'),
        ...this.pipeProject(fields),
      ],
    });

    return {
      data: response.data.map(item =>
        MongoQueryBuilder.fromObjectIds<IRetrieveOutput>(item, JOURNALS_MODULE.OBJECT_ID_FIELDS),
      ),
      pagination: response.pagination,
    };
  }

  /**
   * Builds MongoDB match stages from the provided query parameters.
   *
   * Multiple filters are combined using `$and`, while general search
   * across multiple fields uses `$or`.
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
      const keyword = String(query['search.all']).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const searchRegex = { $regex: keyword, $options: 'i' };
      filters.push({
        $or: ['source_type', 'subledger_type', 'description'].map((field) => ({ [field]: searchRegex })),
      });
    }

    // Filter Date
    MongoQueryBuilder.addDateRangeFilter(filters, 'date', query['filter.date_from'], query['filter.date_to']);
    MongoQueryBuilder.addDateRangeFilter(filters, 'created_at', query['filter.created_at_from'], query['filter.created_at_to']);

    // Filter Regex
    MongoQueryBuilder.addRegexFilter(filters, 'description', MongoQueryBuilder.getQueryString(query, 'search.description'));

    // Filter Exact
    MongoQueryBuilder.addExactFilter(filters, 'source_type', MongoQueryBuilder.getQueryString(query, 'filter.source_type'));
    MongoQueryBuilder.addExactFilter(filters, 'subledger_type', MongoQueryBuilder.getQueryString(query, 'filter.subledger_type'));

    // Filter ObjectId
    for (const field of ['source_id', 'chart_of_account_id', 'subledger_id', 'allocation_id', 'created_by_id']) {
      MongoQueryBuilder.addObjectIdFilter(filters, field, MongoQueryBuilder.getQueryString(query, `filter.${field}`));
    }

    return filters.length > 0 ? [{ $match: { $and: filters } }] : [];
  }

  /**
   * Builds aggregation stages to join user information from the users collection.
   *
   * Preserves the document when no matching user is found.
   *
   * @param field - User reference field name (e.g. `created_by`).
   * @returns MongoDB lookup and unwind stages.
   */
  private pipeJoinUser(field: 'created_by'): IPipeline[] {
    return [
      {
        $lookup: {
          from: 'users',
          let: { userId: `$${field}_id` },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$userId'] } } },
            {
              $project: {
                _id: 1,
                name: 1,
                username: 1,
                email: 1,
              },
            },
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

  /**
   * Build the aggregation projection stage.
   *
   * Includes only the journal fields exposed in the retrieve-many response.
   *
   * @returns Aggregation projection stage.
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