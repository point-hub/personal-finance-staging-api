import { faker } from '@faker-js/faker';
import { BaseFactory } from '@point-hub/papi';
import type { Db } from 'mongodb';

import { type IMasterCustomerGroup } from './entities/entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

/**
 * Factory for generating master customergroup records.
 *
 * Provides methods to generate and persist single or multiple
 * master customergroup records using Faker.
 */
export default class MasterCustomerGroupFactory extends BaseFactory < IMasterCustomerGroup > {
  /**
   * Creates a new master customergroup factory instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Optional repository configuration.
   */
  constructor(public database: Db, public options?: Record<string, unknown>) {
    super();
  }

  /**
   * Generates a fake master customergroup record.
   *
   * @returns A generated master customergroup record.
   */
  definition() {
    const now = new Date();

    return {
      code: 'MASTER/CUSTOMERGROUP/' + faker.number.int({ min: 1, max: 99999 }).toString().padStart(5, '0'),
      name: faker.person.fullName(),
      notes: faker.lorem.words(),
      is_archived: false,
      created_at: now,
      created_by_id: undefined, // injected
      updated_at: now,
      updated_by_id: undefined, // injected
    } as IMasterCustomerGroup;
  }

  /**
   * Generates and persists a single master customergroup record.
   *
   * @returns The created master customergroup record.
   */
  async create() {
    const createRepository = new CreateRepository(this.database, this.options);
    return await createRepository.handle(this.makeOne());
  }

  /**
   * Generates and persists multiple master customergroup records.
   *
   * @param count - Number of records to generate.
   * @returns The created master customergroup records.
   */
  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.database, this.options);
    return await createManyRepository.handle(this.makeMany(count));
  }
}