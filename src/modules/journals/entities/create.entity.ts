import { BaseEntity } from '@/modules/_shared/entity/base.entity';

import type { IJournal } from './entity';

export type ICreateJournal = IJournal

/**
 * Journal entity.
 *
 * Encapsulates journal data and applies base entity normalization
 * during initialization.
 */
export class CreateJournalEntity extends BaseEntity<IJournal> {
  /**
   * Create an journal entity.
   *
   * @param data - Journal data to initialize the entity.
   */
  constructor(public data: IJournal) {
    super();

    this.data = this.normalize(this.data);
    this.data = this.removeNull(this.data);
  }
}