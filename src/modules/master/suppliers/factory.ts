import { faker } from '@faker-js/faker';
import { BaseFactory } from '@point-hub/papi';
import type { Db } from 'mongodb';

import { type IMasterSupplier } from './entities/entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

/**
 * Factory for generating master supplier records.
 *
 * Provides methods to generate and persist single or multiple
 * master supplier records using Faker.
 */
export default class MasterSupplierFactory extends BaseFactory < IMasterSupplier > {
  /**
   * Creates a new master supplier factory instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Optional repository configuration.
   */
  constructor(public database: Db, public options?: Record<string, unknown>) {
    super();
  }

  /**
   * Generates a fake master supplier record.
   *
   * @returns A generated master supplier record.
   */
  definition() {
    const now = new Date();

    return {
      code: 'MASTER/SUPPLIER/' + faker.number.int({ min: 1, max: 99999 }).toString().padStart(5, '0'),
      name: faker.person.fullName(),
      notes: faker.lorem.words(),
      is_archived: false,
      created_at: now,
      created_by_id: undefined, // injected
      updated_at: now,
      updated_by_id: undefined, // injected
    } as IMasterSupplier;
  }

  /**
   * Generates and persists a single master supplier record.
   *
   * @returns The created master supplier record.
   */
  async create() {
    const createRepository = new CreateRepository(this.database, this.options);
    return await createRepository.handle(this.makeOne());
  }

  /**
   * Generates and persists multiple master supplier records.
   *
   * @param count - Number of records to generate.
   * @returns The created master supplier records.
   */
  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.database, this.options);
    return await createManyRepository.handle(this.makeMany(count));
  }
}