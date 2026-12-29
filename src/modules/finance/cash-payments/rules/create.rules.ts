/**
 * Available rules
 * https://github.com/mikeerickson/validatorjs?tab=readme-ov-file#available-rules
 */

export const createRules = {
  date: ['required', 'string'],
  code: ['required', 'string'],
  contact_id: ['required', 'string'],
  contact_type: ['required', 'string'],
  cash_account_id: ['required', 'string'],
  'details.*.account_id': ['required', 'string'],
  'details.*.allocation_id': ['required', 'string'],
  'details.*.description': ['required', 'string'],
  'details.*.amount': ['required', 'numeric', 'positive'],
  notes: ['string'],
};
