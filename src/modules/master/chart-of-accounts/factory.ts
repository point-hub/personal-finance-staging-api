import { faker } from '@faker-js/faker';
import { BaseFactory } from '@point-hub/papi';
import type { Db } from 'mongodb';

import { type IMasterChartOfAccount } from './entities/entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

/**
 * Factory for generating chart of accounts records.
 *
 * Provides methods to generate and persist single or multiple
 * chart of accounts records using Faker.
 */
export default class MasterChartOfAccountFactory extends BaseFactory<IMasterChartOfAccount> {
  /**
   * Creates a new chart of accounts factory instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Optional repository configuration.
   */
  constructor(public database: Db, public options?: Record<string, unknown>) {
    super();
  }

  /**
   * Generates a fake root, postable account.
   * `notes` and `account_role` are left out so seeded records don't receive fake values.
   *
   * @returns A generated chart of accounts record.
   */
  definition(): IMasterChartOfAccount {
    const now = new Date();

    return {
      parent_id: undefined,
      ancestors: [],
      code: faker.string.numeric(5),
      name: faker.finance.accountName(),
      normal_balance: faker.helpers.arrayElement(['debit', 'credit'] as const),
      is_postable: true,
      is_archived: false,
      created_at: now,
      created_by_id: undefined, // injected
      updated_at: now,
      updated_by_id: undefined, // injected
    };
  }

  /**
   * Generates and persists a single chart of accounts record.
   *
   * @returns The created record.
   */
  async create() {
    const createRepository = new CreateRepository(this.database, this.options);
    return await createRepository.handle(this.makeOne());
  }

  /**
   * Generates and persists multiple chart of accounts records.
   *
   * @param count - Number of records to generate.
   * @returns The created records.
   */
  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.database, this.options);
    return await createManyRepository.handle(this.makeMany(count));
  }
}