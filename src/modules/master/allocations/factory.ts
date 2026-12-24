import { faker } from '@faker-js/faker';
import { BaseFactory } from '@point-hub/papi';
import type { Db } from 'mongodb';

import { type IMasterAllocation } from './entities/entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

/**
 * Factory for generating master allocation records.
 *
 * Provides methods to generate and persist single or multiple
 * master allocation records using Faker.
 */
export default class MasterAllocationFactory extends BaseFactory < IMasterAllocation > {
  /**
   * Creates a new master allocation factory instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Optional repository configuration.
   */
  constructor(public database: Db, public options?: Record<string, unknown>) {
    super();
  }

  /**
   * Generates a fake master allocation record.
   *
   * @returns A generated master allocation record.
   */
  definition() {
    const now = new Date();

    return {
      code: 'MASTER/ALLOCATION/' + faker.number.int({ min: 1, max: 99999 }).toString().padStart(5, '0'),
      name: faker.person.fullName(),
      notes: faker.lorem.words(),
      is_archived: false,
      created_at: now,
      created_by_id: undefined, // injected
      updated_at: now,
      updated_by_id: undefined, // injected
    } as IMasterAllocation;
  }

  /**
   * Generates and persists a single master allocation record.
   *
   * @returns The created master allocation record.
   */
  async create() {
    const createRepository = new CreateRepository(this.database, this.options);
    return await createRepository.handle(this.makeOne());
  }

  /**
   * Generates and persists multiple master allocation records.
   *
   * @param count - Number of records to generate.
   * @returns The created master allocation records.
   */
  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.database, this.options);
    return await createManyRepository.handle(this.makeMany(count));
  }
}