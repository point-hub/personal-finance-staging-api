import type { ISettingValues } from '@/modules/settings/entities/entity';

const MODULES = {
  master: {
    prefix: 'master',
    modules: {
      supplier_groups: ['list', 'audit', 'history'],
      suppliers: ['list', 'audit', 'history'],
      customer_groups: ['list', 'audit', 'history'],
      customers: ['list', 'audit', 'history'],
      chart_of_accounts: ['list', 'audit', 'history'],
      allocations: ['list', 'audit', 'history'],
    },
  },
  finance: {
    prefix: 'finance',
    modules: {
      bank_payments: ['list', 'audit', 'history'],
      cash_payments: ['list', 'audit', 'history'],
      bank_report: ['list'],
      cash_report: ['list'],
      allocation_report: ['list'],
    },
  },
} as const;

export const getSettings = (): ISettingValues[] => {
  const settings: Record<string, unknown> = {
    theme: 'light',
    language: 'en',
  };

  for (const config of Object.values(MODULES)) {
    for (const [module, tables] of Object.entries(config.modules)) {
      for (const table of tables) {
        settings[`${config.prefix}_${module}_${table}_table`] = {
          page_size: 10,
          columns: {},
        };
      }
    }
  }

  return [settings as ISettingValues];
};