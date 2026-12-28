import { type IPipeline, MongoQueryBuilder } from '@point-hub/papi';
import { type Db, type FindOneOptions, ObjectId } from 'mongodb';

import type { IUserReference } from '@/modules/users/entities/entity';

import { MASTER_CHART_OF_ACCOUNTS_MODULE } from '../constants';
import type { IMasterChartOfAccount } from '../entities/entity';

/**
 * Repository contract for retrieving a single record.
 */
export interface IRetrieveRepository {
  /**
   * Retrieves a record by its ID.
   *
   * @param _id - Account ID.
   * @returns The record if found, otherwise null.
   */
  handle(_id: string): Promise<IRetrieveOutput | null>
}

/**
 * Summary of a related account.
 */
export type IAccountReference = Pick<IMasterChartOfAccount, '_id' | 'code' | 'name' | 'normal_balance' | 'is_postable'>

/**
 * Represents the output of a retrieved record.
 */
export type IRetrieveOutput = Omit<IMasterChartOfAccount, 'ancestors' | 'created_by_id' | 'updated_by_id'> & {
  parent?: IAccountReference
  ancestors: IAccountReference[]
  created_by: IUserReference
  updated_by: IUserReference
} & Required<Pick<IMasterChartOfAccount, 'code' | 'name'>>

/**
 * Repository for retrieving a single record.
 *
 * Uses MongoDB aggregation to retrieve the record,
 * join the associated user information, and format the output.
 */
export class RetrieveRepository implements IRetrieveRepository {
  /**
   * Creates a retrieve repository instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Default MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: FindOneOptions,
  ) { }

  /**
   * Retrieves a record by its ID.
   *
   * Applies filtering, user lookup, and output projection stages.
   *
   * @param _id - Account ID.
   * @returns The record if found, otherwise null (also for an invalid ID).
   */
  async handle(_id: string): Promise<IRetrieveOutput | null> {
    if (!ObjectId.isValid(_id)) {
      return null;
    }

    const pipeline: IPipeline[] = [
      ...this.pipeFilter(_id),
      ...this.pipeJoinParent(),
      ...this.pipeJoinAncestors(),
      ...this.pipeJoinUser('created_by'),
      ...this.pipeJoinUser('updated_by'),
      ...this.pipeProject(),
    ];

    const response = await this.database
      .collection(MASTER_CHART_OF_ACCOUNTS_MODULE.COLLECTION)
      .aggregate<IRetrieveOutput>(pipeline, this.options)
      .toArray();

    if (response.length === 0) {
      return null;
    }

    return MongoQueryBuilder.fromObjectIds(response[0], MASTER_CHART_OF_ACCOUNTS_MODULE.OBJECT_ID_FIELDS);
  }

  /**
   * Creates a pipeline stage to filter a record by its ID.
   *
   * Converts string IDs into ObjectId instances before matching.
   *
   * @param _id - Account ID.
   * @returns Aggregation pipeline stages for filtering.
   */
  private pipeFilter(_id: string | ObjectId): IPipeline[] {
    return [{
      $match: {
        _id: new ObjectId(_id),
      },
    }];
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
   * Creates a pipeline stage to format the record output.
   *
   * Selects the required record fields and structures
   * the associated user information.
   *
   * @returns Aggregation pipeline stages for projecting the output.
   */
  private pipeProject(): IPipeline[] {
    return [
      {
        $project: {
          _id: 1,
          parent_id: 1,
          parent: 1,
          ancestors: 1,
          code: 1,
          name: 1,
          account_role: 1,
          account_role_id: 1,
          subledger_id: 1,
          is_private: 1,
          normal_balance: 1,
          is_postable: 1,
          notes: 1,
          is_archived: 1,
          created_at: 1,
          created_by: 1,
          updated_at: 1,
          updated_by: 1,
        },
      },
    ];
  }
}