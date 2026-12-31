import { ObjectId } from 'mongodb';

import type { IMasterChartOfAccount } from '@/modules/master/chart-of-accounts/entities/entity';

type NormalBalance = 'debit' | 'credit';

interface IAccountSeed {
  code: string;
  name: string;
  normal_balance?: NormalBalance; // inherited from parent when omitted
  account_role?: string; // inherited from parent when omitted
  children?: IAccountSeed[]; // accounts with children are not postable
}

const group = (
  code: string,
  name: string,
  children: IAccountSeed[],
  normal_balance?: NormalBalance,
): IAccountSeed => ({ code, name, children, normal_balance });

const account = (
  code: string,
  name: string,
  extra: Pick<IAccountSeed, 'normal_balance' | 'account_role'> = {},
): IAccountSeed => ({ code, name, ...extra });

const accountTree: IAccountSeed[] = [
  group('10000', 'Asset', [
    group('11000', 'Current Asset', [
      group('11100', 'Cash & Bank', [
        account('11101', 'Cash', { account_role: 'cash' }),
        account('11102', 'Cash Bank Transfer'),
        account('11103', 'Bank', { account_role: 'bank' }),
      ]),
      group('11200', 'Supplies & Inventory', [
        account('11201', 'Supplies'),
        account('11202', 'Raw Material Inventory'),
        account('11203', 'Indirect Material Inventory'),
        account('11204', 'Work in Process Inventory'),
        account('11205', 'Finished Goods Inventory'),
        account('11206', 'Inventory in Distribution'),
      ]),
      group('11300', 'Receivables', [
        account('11301', 'Notes Receivable'),
        account('11302', 'Accounts Receivable'),
        account('11303', 'Accounts Receivable – Management'),
        account('11304', 'Accounts Receivable – Employee'),
        account('11305', 'Other Accounts Receivable'),
        account('11306', 'Income Tax Receivable'),
      ]),
      group('11400', 'Down Payments & Prepaids', [
        account('11401', 'Purchase Down Payment'),
        account('11402', 'Expedition Down Payment'),
        account('11403', 'Marketable Securities'),
        account('11404', 'Prepaid Advertising'),
        account('11405', 'Prepaid Rent'),
        account('11406', 'Prepaid Insurance'),
      ]),
    ]),
    group('12000', 'Fixed Asset', [
      group('12100', 'Real Estate & Buildings', [
        account('12101', 'Land'),
        account('12102', 'Factory Building'),
        account('12103', 'Office Building'),
      ]),
      group('12200', 'Machinery & Equipment', [
        account('12201', 'Machine'),
        account('12202', 'Equipment'),
        account('12203', 'Intangible Fixed Assets'),
      ]),
      group('12300', 'Vehicles', [
        account('12301', 'Factory Vehicle'),
        account('12302', 'Office Vehicle'),
      ]),
    ]),
    group('13000', 'Accumulated Depreciation', [
      group('13100', 'Building & Intangible Depreciation', [
        account('13101', 'Accumulated Depreciation of Factory Building'),
        account('13102', 'Accumulated Depreciation of Office Building'),
        account('13103', 'Accumulated Amortization of Intangible Fixed Assets'),
      ]),
      group('13200', 'Machinery & Vehicle Depreciation', [
        account('13201', 'Accumulated Depreciation of Machine'),
        account('13202', 'Accumulated Depreciation of Equipment'),
        account('13203', 'Accumulated Depreciation of Factory Vehicle'),
        account('13204', 'Accumulated Depreciation of Office Vehicle'),
      ]),
    ], 'credit'),
  ], 'debit'),

  group('20000', 'Liability', [
    group('21000', 'Current Liability', [
      group('21100', 'Trade & Operational Payables', [
        account('21101', 'Notes Payable'),
        account('21102', 'Accounts Payable'),
        account('21103', 'Accounts Payable – Expedition'),
        account('21104', 'Other Current Payables'),
      ]),
      group('21200', 'Customer Deposits, Taxes & Accruals', [
        account('21201', 'Sales Down Payment'),
        account('21202', 'Income Tax Payable'),
        account('21203', 'Salary Payable'),
        account('21204', 'Interest Payable'),
        account('21205', 'Bank Payable'),
      ]),
    ]),
    group('22000', 'Long-Term Liability', [
      group('22100', 'Loans & Financing', [
        account('22101', 'Mortgage Payable'),
        account('22102', 'Bonds Payable'),
        account('22103', 'Other Long-Term Payables'),
      ]),
    ]),
  ], 'credit'),

  group('30000', 'Equity', [
    group('31000', 'Owner Equity', [
      group('31100', 'Capital', [
        account('31101', 'Stock Capital'),
      ]),
    ]),
    group('32000', 'Dividend', [
      group('32100', 'Profit Distribution', [
        account('32101', 'Dividend'),
      ]),
    ], 'debit'),
    group('33000', 'Retained Earning', [
      group('33100', 'Accumulated Earnings', [
        account('33101', 'Retained Earnings'),
      ]),
    ]),
    group('34000', 'Net Income', [
      group('34100', 'Period Earnings', [
        account('34101', 'Net Income for the Month'),
        account('34102', 'Net Income for the Year'),
      ]),
    ]),
  ], 'credit'),

  group('40000', 'Income', [
    group('41000', 'Operating Income', [
      group('41100', 'Core Sales & Adjustments', [
        account('41101', 'Sales'),
        account('41102', 'Sales Return', { normal_balance: 'debit' }),
        account('41103', 'Sales Discount', { normal_balance: 'debit' }),
      ]),
    ]),
    group('42000', 'Non-Operating Income', [
      group('42100', 'Secondary Income', [
        account('42101', 'Interest Income'),
        account('42102', 'Exchange Rate Gain/Loss'),
        account('42103', 'Other Income'),
      ]),
    ]),
  ], 'credit'),

  group('50000', 'Expense', [
    group('51000', 'Cost of Sales', [
      group('51100', 'Direct Cost', [
        account('51101', 'Cost of Sales'),
      ]),
    ]),
    group('52000', 'Operating Expense', [
      group('52100', 'Personnel & Office Operations', [
        account('52101', 'Salary Expense'),
        account('52102', 'Office Electricity Expense'),
        account('52103', 'Office Water Expense'),
        account('52104', 'Office Catering Expense'),
        account('52105', 'Office Maintenance Expense'),
        account('52106', 'Supplies Expense'),
        account('52107', 'Rent Expense'),
        account('52108', 'Insurance Expense'),
        account('52109', 'Telephone Expense'),
        account('52110', 'Internet Expense'),
        account('52111', 'Consultant Service Expense'),
        account('52112', 'Accommodation Expense'),
        account('52113', 'Office Gasoline Expense'),
      ]),
      group('52200', 'Logistics, Finance & Tax', [
        account('52201', 'Delivery Expense'),
        account('52202', 'Inventory Difference Expense'),
        account('52203', 'Bank Administration Expense'),
        account('52204', 'Interest Expense'),
        account('52205', 'Tax Expense'),
        account('52206', 'Other Expense'),
      ]),
      group('52300', 'Office Depreciation & Amortization', [
        account('52301', 'Office Building Depreciation Expense'),
        account('52302', 'Equipment Depreciation Expense'),
        account('52303', 'Office Vehicle Depreciation Expense'),
        account('52304', 'Amortization Expense'),
      ]),
    ]),
    group('53000', 'Non-Operating Expense', [
      group('53100', 'Commercial & Non-Core Expenses', [
        account('53101', 'Entertainment Expense'),
        account('53102', 'Advertising Expense'),
        account('53103', 'Sales Commission Expense'),
      ]),
    ]),
    group('54000', 'Factory Overhead Cost', [
      group('54100', 'Factory Labor & Utilities', [
        account('54101', 'Factory Labor Wage Expense'),
        account('54102', 'Factory Gasoline Expense'),
        account('54103', 'Factory Electricity Expense'),
        account('54104', 'Factory Water Expense'),
        account('54105', 'Factory Catering Expense'),
      ]),
      group('54200', 'Factory Maintenance & Depreciation', [
        account('54201', 'Factory Maintenance Expense'),
        account('54202', 'Factory Building Depreciation Expense'),
        account('54203', 'Factory Machine Depreciation Expense'),
        account('54204', 'Factory Vehicle Depreciation Expense'),
      ]),
    ]),
  ], 'debit'),
];

export const getChartOfAccounts = (userId: string): IMasterChartOfAccount[] => {
  const now = new Date();

  const flatten = (
    seeds: IAccountSeed[],
    ancestors: string[],
    inheritedBalance: NormalBalance,
  ): IMasterChartOfAccount[] =>
    seeds.flatMap(({ children, normal_balance = inheritedBalance, ...seed }) => {
      const _id = new ObjectId().toString();

      const document: IMasterChartOfAccount = {
        _id,
        parent_id: ancestors.at(-1),
        ancestors,
        ...seed,
        normal_balance,
        is_postable: !children,
        is_archived: false,
        is_private: false,
        created_by_id: userId,
        updated_by_id: userId,
        created_at: now,
        updated_at: now,
      };

      return [document, ...flatten(children ?? [], [...ancestors, _id], normal_balance)];
    });

  // Every root account sets its own balance, so this initial value is only a fallback.
  return flatten(accountTree, [], 'debit');
};