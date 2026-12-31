import { faker } from '@faker-js/faker';
import { BaseFactory } from '@point-hub/papi';
import type { Db } from 'mongodb';

import { type IAccountingJournal } from './entities/entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

/**
 * Factory for generating accounting journal records.
 *
 * Provides methods to generate and persist single or multiple
 * accounting journal records using Faker.
 */
export default class AccountingJournalFactory extends BaseFactory < IAccountingJournal > {
  /**
   * Creates a new accounting journal factory instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Optional repository configuration.
   */
  constructor(public database: Db, public options?: Record<string, unknown>) {
    super();
  }

  /**
   * Generates a fake accounting journal record.
   *
   * @returns A generated accounting journal record.
   */
  definition() {
    const now = new Date();

    return {
      code: 'ACCOUNTING/JOURNAL/' + faker.number.int({ min: 1, max: 99999 }).toString().padStart(5, '0'),
      name: faker.person.fullName(),
      notes: faker.lorem.words(),
      is_archived: false,
      created_at: now,
      created_by_id: undefined, // injected
      updated_at: now,
      updated_by_id: undefined, // injected
    } as IAccountingJournal;
  }

  /**
   * Generates and persists a single accounting journal record.
   *
   * @returns The created accounting journal record.
   */
  async create() {
    const createRepository = new CreateRepository(this.database, this.options);
    return await createRepository.handle(this.makeOne());
  }

  /**
   * Generates and persists multiple accounting journal records.
   *
   * @param count - Number of records to generate.
   * @returns The created accounting journal records.
   */
  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.database, this.options);
    return await createManyRepository.handle(this.makeMany(count));
  }
}