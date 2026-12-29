import { type IPagination, type IPipeline, type IQuery, MongoQueryBuilder, MongoService } from '@point-hub/papi';
import type { AggregateOptions, Db } from 'mongodb';

import { MASTER_CHART_OF_ACCOUNTS_MODULE } from '../constants';
import type { IRetrieveOutput } from './retrieve.repository';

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
 *
 * Supports searching across multiple fields, filtering by individual fields,
 * and joining creator information from the users collection.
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
   * Retrieves multiple records based on the provided query parameters.
   *
   * Applies query filters before pagination, then joins creator information
   * and projects the selected fields after pagination.
   *
   * @param query - Query parameters for filtering, sorting, and pagination.
   * @returns Retrieved records and pagination metadata.
   */
  async handle(query?: IQuery): Promise<IRetrieveManyOutput> {
    const mongoService = new MongoService(this.database);
    const allowedFields = [
      'parent_id',
      'ancestors',
      'code',
      'name',
      'account_role',
      'normal_balance',
      'is_postable',
      'notes',
      'is_archived',
      'created_at',
      'created_by',
      'updated_at',
      'updated_by',
    ];
    const fields = MongoQueryBuilder.resolveFields(query?.fields, allowedFields);

    const pipeline: IPipeline[] = [
      ...this.pipeQueryFilter(query),
    ];

    const response = await mongoService.retrievePaginated<IRetrieveOutput>(MASTER_CHART_OF_ACCOUNTS_MODULE.COLLECTION, pipeline, {
      page: query?.page,
      pageSize: query?.page_size,
      sort: query?.sort,
      afterPagination: [
        ...this.pipeJoinUser('created_by'),
        ...this.pipeJoinUser('updated_by'),
        ...this.pipeJoinParent(),
        ...this.pipeJoinAncestors(),
        ...this.pipeProject(fields),
      ],
      aggregateOptions: {
        ...this.options,
      },
    });

    return {
      data: response.data.map(item =>
        MongoQueryBuilder.fromObjectIds<IRetrieveOutput>(item, MASTER_CHART_OF_ACCOUNTS_MODULE.OBJECT_ID_FIELDS),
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
    const search = MongoQueryBuilder.getQueryString(query, 'search.all');
    if (search) {
      const searchRegex = { $regex: search, $options: 'i' };
      const fields = ['code', 'name'];
      filters.push({
        $or: fields.map((field) => ({ [field]: searchRegex })),
      });
    }

    // Label search
    const searchLabel = MongoQueryBuilder.getQueryString(query, 'search.label');
    if (searchLabel) {
      const searchRegex = { $regex: searchLabel, $options: 'i' };
      const fields = ['code', 'name'];
      filters.push({
        $or: fields.map((field) => ({ [field]: searchRegex })),
      });
    }

    // Filter Date
    MongoQueryBuilder.addDateRangeFilter(filters, 'created_at', query?.['filter.created_at_from'], query?.['filter.created_at_to']);
    MongoQueryBuilder.addDateRangeFilter(filters, 'updated_at', query?.['filter.updated_at_from'], query?.['filter.updated_at_to']);

    // Filter ObjectId
    MongoQueryBuilder.addObjectIdFilter(filters, '_id', MongoQueryBuilder.getQueryString(query, 'filter._id'));
    MongoQueryBuilder.addObjectIdFilter(filters, 'parent_id', MongoQueryBuilder.getQueryString(query, 'filter.parent_id'));
    MongoQueryBuilder.addObjectIdFilter(filters, 'ancestors', MongoQueryBuilder.getQueryString(query, 'filter.ancestors'));

    // Filter Regex
    MongoQueryBuilder.addRegexFilter(filters, 'code', MongoQueryBuilder.getQueryString(query, 'search.code'));
    MongoQueryBuilder.addRegexFilter(filters, 'name', MongoQueryBuilder.getQueryString(query, 'search.name'));

    // Filter Exact
    MongoQueryBuilder.addExactFilter(filters, 'code', MongoQueryBuilder.getQueryString(query, 'filter.code'));
    MongoQueryBuilder.addExactFilter(filters, 'name', MongoQueryBuilder.getQueryString(query, 'filter.name'));
    MongoQueryBuilder.addExactFilter(filters, 'account_role', MongoQueryBuilder.getQueryString(query, 'filter.account_role'));
    MongoQueryBuilder.addExactFilter(filters, 'normal_balance', MongoQueryBuilder.getQueryString(query, 'filter.normal_balance'));

    // Filter Boolean
    MongoQueryBuilder.addBooleanFilter(filters, 'is_postable', MongoQueryBuilder.getQueryString(query, 'filter.is_postable'));
    MongoQueryBuilder.addBooleanFilter(filters, 'is_archived', MongoQueryBuilder.getQueryString(query, 'filter.is_archived'));
    MongoQueryBuilder.addBooleanFilter(filters, 'is_private', MongoQueryBuilder.getQueryString(query, 'filter.is_private'));

    return filters.length > 0 ? [{ $match: { $and: filters } }] : [];
  }

  /**
   * Builds aggregation stages to join user information from the users collection.
   *
   * Uses the specified field to find the corresponding user and includes their
   * ID, name, username, and email in the response field.
   *
   * Preserves the document when no matching user is found.
   *
   * @param field - User reference field name (e.g. `created_by`, `updated_by`).
   * @returns MongoDB lookup and unwind stages.
   */
  private pipeJoinUser(field: 'created_by' | 'updated_by'): IPipeline[] {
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
   * Fields returned for a related account, with the ID as a string.
   */
  private accountReferenceProjection() {
    return {
      _id: { $toString: '$_id' },
      code: 1,
      name: 1,
      normal_balance: 1,
      is_postable: 1,
    };
  }

  /**
   * Builds aggregation stages to join the parent account. Root accounts have none.
   *
   * @returns MongoDB lookup and unwind stages.
   */
  private pipeJoinParent(): IPipeline[] {
    return [
      {
        $lookup: {
          from: MASTER_CHART_OF_ACCOUNTS_MODULE.COLLECTION,
          localField: 'parent_id',
          foreignField: '_id',
          pipeline: [{ $project: this.accountReferenceProjection() }],
          as: 'parent',
        },
      },
      {
        $unwind: {
          path: '$parent',
          preserveNullAndEmptyArrays: true,
        },
      },
    ];
  }

  /**
   * Builds aggregation stages to replace ancestor IDs with account summaries.
   *
   * `$lookup` doesn't keep array order, so the result is re-ordered from root to parent.
   *
   * @returns MongoDB lookup and field stages.
   */
  private pipeJoinAncestors(): IPipeline[] {
    return [
      {
        $lookup: {
          from: MASTER_CHART_OF_ACCOUNTS_MODULE.COLLECTION,
          localField: 'ancestors',
          foreignField: '_id',
          pipeline: [{ $project: this.accountReferenceProjection() }],
          as: 'ancestor_accounts',
        },
      },
      {
        $addFields: {
          ancestors: {
            $map: {
              input: { $ifNull: ['$ancestors', []] },
              as: 'ancestorId',
              in: {
                $first: {
                  $filter: {
                    input: '$ancestor_accounts',
                    as: 'account',
                    cond: { $eq: ['$$account._id', { $toString: '$$ancestorId' }] },
                  },
                },
              },
            },
          },
        },
      },
    ];
  }

  /**
   * Builds the aggregation projection stage.
   *
   * Includes only the fields required by the retrieve-many response,
   * excluding all other fields from the response documents.
   *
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