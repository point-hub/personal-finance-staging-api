import { BaseFactory } from '@point-hub/papi';
import type { Db } from 'mongodb';

import { type IJournal } from './entities/entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

/**
 * Factory for generating and persisting journal test data.
 *
 * Provides methods to generate individual or multiple journal records
 * and persist them through the corresponding repositories.
 */
export default class JournalFactory extends BaseFactory<IJournal> {
  /**
   * Creates a journal factory.
   *
   * @param database - MongoDB database instance.
   * @param options - Default options passed to repository operations.
   */
  constructor(public database: Db, public options?: Record<string, unknown>) {
    super();
  }

  /**
   * Defines the shape of a journal line.
   *
   * Every field is left undefined because its value must match the source
   * document. Inject the values with state() or sequence().
   *
   * @returns Journal data template.
   */
  definition() {
    return {
      date: undefined, // injected
      source_type: undefined, // injected
      source_id: undefined, // injected
      chart_of_account_id: undefined, // injected
      subledger_type: undefined, // injected
      subledger_id: undefined, // injected
      allocation_id: undefined, // injected
      description: undefined, // injected
      debit: undefined, // injected
      credit: undefined, // injected
      created_at: undefined, // injected
      created_by_id: undefined, // injected
    } as IJournal;
  }

  /**
   * Generates and persists a single journal record.
   *
   * Factory default options are merged with the provided insert options.
   * Provided options take precedence over factory defaults.
   *
   * @returns Result of the insert operation.
   */
  async create() {
    const createRepository = new CreateRepository(this.database, this.options);
    return await createRepository.handle(this.makeOne());
  }

  /**
   * Generates and persists multiple journal records.
   *
   * Factory default options are merged with the provided bulk write options.
   * Provided options take precedence over factory defaults.
   *
   * @param count - Number of journal records to generate.
   * @returns Result of the bulk insert operation.
   */
  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.database, this.options);
    return await createManyRepository.handle(this.makeMany(count));
  }
}