import { type IPipeline, MongoQueryBuilder } from '@point-hub/papi';
import { type AggregateOptions, type Db, ObjectId } from 'mongodb';

import type { IUserReference } from '@/modules/users/entities/entity';

import { JOURNALS_MODULE } from '../constants';
import type { IJournal } from '../entities/entity';

/**
 * Repository contract for retrieving a single journal.
 */
export interface IRetrieveRepository {
  /**
   * Retrieves a journal by its ID.
   *
   * @param _id - Journal ID.
   * @returns The journal if found, otherwise null.
   */
  handle(_id: string): Promise<IRetrieveOutput | null>
}

/**
 * Represents the formatted output of a retrieved journal.
 */
export type IRetrieveOutput = IJournal & {
  created_by?: IUserReference
}

/**
 * Repository for retrieving a single journal.
 *
 * Uses MongoDB aggregation to retrieve the journal,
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
    public options?: AggregateOptions,
  ) { }

  /**
   * Retrieves a journal by its ID.
   *
   * @param _id - Journal ID.
   * @returns The journal if found, otherwise null.
   */
  async handle(_id: string): Promise<IRetrieveOutput | null> {
    // An invalid ID cannot match any record.
    if (!ObjectId.isValid(_id)) {
      return null;
    }

    const pipeline: IPipeline[] = [
      ...this.pipeFilter(_id),
      ...this.pipeJoinUser(),
      ...this.pipeProject(),
    ];

    const response = await this.database
      .collection(JOURNALS_MODULE.COLLECTION)
      .aggregate<IRetrieveOutput>(pipeline, {
        ...this.options,
      })
      .toArray();

    if (response.length === 0) {
      return null;
    }

    return MongoQueryBuilder.fromObjectIds(response[0], JOURNALS_MODULE.OBJECT_ID_FIELDS);
  }

  /** Matches the journal by its ID. */
  private pipeFilter(_id: string): IPipeline[] {
    return [{
      $match: {
        _id: new ObjectId(_id),
      },
    }];
  }

  /**
   * Joins the user who created the journal.
   * Preserves the journal when no matching user is found.
   */
  private pipeJoinUser(): IPipeline[] {
    return [
      {
        $lookup: {
          from: 'users',
          localField: 'created_by_id',
          foreignField: '_id',
          pipeline: [
            { $project: { _id: 1, name: 1, username: 1, email: 1 } },
          ],
          as: 'created_by',
        },
      },
      {
        $unwind: {
          path: '$created_by',
          preserveNullAndEmptyArrays: true,
        },
      },
    ];
  }

  /** Selects the journal fields returned to the caller. */
  private pipeProject(): IPipeline[] {
    return [
      {
        $project: {
          _id: 1,
          date: 1,
          source_type: 1,
          source_id: 1,
          chart_of_account_id: 1,
          subledger_type: 1,
          subledger_id: 1,
          allocation_id: 1,
          description: 1,
          debit: 1,
          credit: 1,
          created_at: 1,
          created_by_id: 1,
          created_by: 1,
        },
      },
    ];
  }
}