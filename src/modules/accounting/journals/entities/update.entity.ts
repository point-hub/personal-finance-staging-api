import { BaseEntity } from '@/modules/_shared/entity/base.entity';
import type { UpdateEntityData } from '@/modules/_shared/types/entity.type';

import type { IAccountingJournal } from './entity';

/** Fields that cannot be modified during updates. */
type IAccountingJournalProtectedKeys = keyof Pick<
  IAccountingJournal,
  | '_id'
  | 'created_at'
  | 'created_by_id'
>;

/** Fields that can be set to `null` to remove them during updates. */
type IAccountingJournalNullableKeys = keyof Pick<
  IAccountingJournal,
  never
>;

/**
 * Data allowed when updating this entity.
 *
 * - Protected fields cannot be modified.
 * - Nullable fields accept `null` to remove the field.
 * - Remaining fields are optional.
 */
export type IUpdateAccountingJournal = UpdateEntityData<
  IAccountingJournal,
  IAccountingJournalProtectedKeys,
  IAccountingJournalNullableKeys
>;

/**
 * Entity representing accounting journal update data and providing data normalization.
 */
export class UpdateAccountingJournalEntity extends BaseEntity<IUpdateAccountingJournal> {
  /**
   * Creates an accounting journal update entity and normalizes its data.
   *
   * @param data - AccountingJournal update data used to initialize the entity.
   */
  constructor(public data: IUpdateAccountingJournal) {
    super();

    this.data = this.normalize(this.data);
  }
}