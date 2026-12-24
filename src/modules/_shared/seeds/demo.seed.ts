
import type { Db } from 'mongodb';

import { COUNTERS_MODULE } from '@/modules/counters/constants';
import MasterSupplierGroupFactory from '@/modules/master/supplier-groups/factory';
import UserFactory from '@/modules/users/factory';

export const seed = async (database: Db, options: Record<string, unknown>) => {
  console.info('[seed:demo]');

  const userFactory = new UserFactory(database, options);

  const users = [
    await userFactory.create(),
    await userFactory.create(),
    await userFactory.create(),
  ];

  const count = 100;

  const masterSupplierGroupFactory = new MasterSupplierGroupFactory(database, options);

  masterSupplierGroupFactory.sequence(
    Array.from({ length: count }, (_, index) => ({
      code: `MAS/SPG/${String(index + 1).padStart(4, '0')}`,
      created_by_id: users[index % users.length]!.inserted_id,
    })),
  );

  await database.collection(COUNTERS_MODULE.COLLECTION).updateOne(
    { name: 'master_supplier_groups' }, // must match the name your create use case uses
    { $set: { seq: count, updated_at: new Date() } },
    { ...options },
  );

  await masterSupplierGroupFactory.createMany(count);
};
