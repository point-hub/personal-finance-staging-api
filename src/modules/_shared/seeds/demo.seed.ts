
import type { Db } from 'mongodb';

import { COUNTERS_MODULE } from '@/modules/counters/constants';
import MasterAllocationFactory from '@/modules/master/allocations/factory';
import MasterCustomerFactory from '@/modules/master/customers/factory';
import MasterSupplierFactory from '@/modules/master/suppliers/factory';
import UserFactory from '@/modules/users/factory';

export const seed = async (database: Db, options: Record<string, unknown>) => {
  console.info('[seed:demo]');

  const userFactory = new UserFactory(database, options);

  const users = [
    await userFactory.create(),
    await userFactory.create(),
    await userFactory.create(),
  ];

  const count = 10;

  // Suppliers

  const masterSuppliersFactory = new MasterSupplierFactory(database, options);

  masterSuppliersFactory.sequence(
    Array.from({ length: count }, (_, index) => ({
      code: `M/SP/${String(index + 1).padStart(4, '0')}`,
      created_by_id: users[index % users.length]!.inserted_id,
    })),
  );

  await database.collection(COUNTERS_MODULE.COLLECTION).updateOne(
    { name: 'master_suppliers' },
    {
      $inc: { seq: count },
      $set: { updated_at: new Date() },
    },
    { ...options },
  );

  await masterSuppliersFactory.createMany(count);

  // Customers

  const masterCustomerFactory = new MasterCustomerFactory(database, options);

  masterCustomerFactory.sequence(
    Array.from({ length: count }, (_, index) => ({
      code: `M/CS/${String(index + 1).padStart(4, '0')}`,
      created_by_id: users[index % users.length]!.inserted_id,
    })),
  );

  await database.collection(COUNTERS_MODULE.COLLECTION).updateOne(
    { name: 'master_customers' },
    {
      $inc: { seq: count },
      $set: { updated_at: new Date() },
    },
    { ...options },
  );

  await masterCustomerFactory.createMany(count);

  // Allocations

  const masterAllocationFactory = new MasterAllocationFactory(database, options);

  masterAllocationFactory.sequence(
    Array.from({ length: count }, (_, index) => ({
      code: `M/AL/${String(index + 1).padStart(4, '0')}`,
      created_by_id: users[index % users.length]!.inserted_id,
    })),
  );

  await database.collection(COUNTERS_MODULE.COLLECTION).updateOne(
    { name: 'master_allocations' },
    {
      $inc: { seq: count },
      $set: { updated_at: new Date() },
    },
    { ...options },
  );

  await masterAllocationFactory.createMany(count);
};
