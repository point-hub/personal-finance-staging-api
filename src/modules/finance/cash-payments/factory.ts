import { faker } from '@faker-js/faker';
import { BaseFactory } from '@point-hub/papi';
import type { Db } from 'mongodb';

import { type IFinanceCashPayment } from './entities/entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

/**
 * Factory for generating finance cashpayment records.
 *
 * Provides methods to generate and persist single or multiple
 * finance cashpayment records using Faker.
 */
export default class FinanceCashPaymentFactory extends BaseFactory < IFinanceCashPayment > {
  /**
   * Creates a new finance cashpayment factory instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Optional repository configuration.
   */
  constructor(public database: Db, public options?: Record<string, unknown>) {
    super();
  }

  /**
   * Generates a fake finance cashpayment record.
   *
   * @returns A generated finance cashpayment record.
   */
  definition() {
    const now = new Date();

    return {
      code: 'FINANCE/CASHPAYMENT/' + faker.number.int({ min: 1, max: 99999 }).toString().padStart(5, '0'),
      name: faker.person.fullName(),
      notes: faker.lorem.words(),
      is_archived: false,
      created_at: now,
      created_by_id: undefined, // injected
      updated_at: now,
      updated_by_id: undefined, // injected
    } as IFinanceCashPayment;
  }

  /**
   * Generates and persists a single finance cashpayment record.
   *
   * @returns The created finance cashpayment record.
   */
  async create() {
    const createRepository = new CreateRepository(this.database, this.options);
    return await createRepository.handle(this.makeOne());
  }

  /**
   * Generates and persists multiple finance cashpayment records.
   *
   * @param count - Number of records to generate.
   * @returns The created finance cashpayment records.
   */
  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.database, this.options);
    return await createManyRepository.handle(this.makeMany(count));
  }
}