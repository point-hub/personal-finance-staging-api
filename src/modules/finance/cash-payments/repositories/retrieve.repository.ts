import { type IPipeline, MongoQueryBuilder } from '@point-hub/papi';
import { type Db, type FindOneOptions, ObjectId } from 'mongodb';

import type { IUserReference } from '@/modules/users/entities/entity';

import { FINANCE_CASH_PAYMENTS_MODULE } from '../constants';
import type { IFinanceCashPayment } from '../entities/entity';

const CHART_OF_ACCOUNTS = 'master_chart_of_accounts';
const ALLOCATIONS = 'master_allocations';
const CUSTOMERS = 'master_customers';
const SUPPLIERS = 'master_suppliers';

/**
 * Repository contract for retrieving a single record.
 */
export interface IRetrieveRepository {
  /**
   * Retrieves a record by its ID.
   *
   * @param _id - Activity log ID.
   * @returns The record if found, otherwise null.
   */
  handle(_id: string): Promise<IRetrieveOutput | null>
}

/**
 * Represents the output of a retrieved record.
 */
export type IRetrieveOutput = Omit<IFinanceCashPayment, 'created_by_id' | 'updated_by_id'> & {
  created_by: IUserReference
  updated_by: IUserReference
} & Required<Pick<IFinanceCashPayment, 'code' | 'name'>>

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
   * Applies filtering, actor lookup, and output projection stages.
   *
   * @param _id - Activity log ID.
   * @returns The record if found, otherwise null.
   */
  async handle(_id: string): Promise<IRetrieveOutput | null> {
    const pipeline: IPipeline[] = [
      ...this.pipeFilter(_id),
      ...this.pipeJoinUser('created_by'),
      ...this.pipeJoinUser('updated_by'),
      ...this.pipeJoinContact(),
      ...this.pipeJoinCashAccount(),
      ...this.pipeJoinDetails(),
      ...this.pipeProject(),
    ];

    const response = await this.database
      .collection(FINANCE_CASH_PAYMENTS_MODULE.COLLECTION)
      .aggregate<IRetrieveOutput>(pipeline, this.options)
      .toArray();

    if (response.length === 0) {
      return null;
    }

    return MongoQueryBuilder.fromObjectIds(response[0], FINANCE_CASH_PAYMENTS_MODULE.OBJECT_ID_FIELDS);
  }

  /**
   * Creates a pipeline stage to filter an record by its ID.
   *
   * Converts string IDs into ObjectId instances before matching.
   *
   * @param _id - Activity log ID.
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
     * Adds `account` and `allocation` to every detail row. All IDs are fetched
     * at once, then matched to their rows, which keeps the row order.
     */
  private pipeJoinDetails(): IPipeline[] {
    const findById = (source: string, id: string) => ({
      $first: {
        $filter: { input: source, cond: { $eq: ['$$this._id', id] } },
      },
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
   * the associated actor information.
   *
   * @returns Aggregation pipeline stages for projecting the output.
   */
  private pipeProject(): IPipeline[] {
    return [
      {
        $project: {
          _id: 1,
          type: 1,
          date: 1,
          code: 1,
          name: 1,
          contact_id: 1,
          contact_type: 1,
          contact: 1,
          cash_account_id: 1,
          cash_account: 1,
          details: 1,
          received: 1,
          disbursed: 1,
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