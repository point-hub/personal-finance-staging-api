import type { ISettingValues } from '@/modules/settings/entities/entity';

export const getSettings = (): ISettingValues[] => {
  return [
    {
      'theme': 'light',
      'language': 'en',
      'master_supplier_groups_list_table': {
        page_size: 10,
        columns: {},
      },
      'master_suppliers_audit_table': {
        page_size: 10,
        columns: {},
      },
      'master_supplier_groups_history_table': {
        page_size: 10,
        columns: {},
      },
    },
  ];
};
