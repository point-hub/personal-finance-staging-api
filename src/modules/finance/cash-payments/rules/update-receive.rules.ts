/**
 * Available rules
 * https://github.com/mikeerickson/validatorjs?tab=readme-ov-file#available-rules
 */

export const updateReceiveRules = {
  type: ['required', 'string'],
  date: ['required', 'string'],
  code: ['required', 'string'],
  contact_id: ['required', 'string'],
  contact_type: ['required', 'string'],
  cash_account_id: ['required', 'string'],
  received: ['required', 'numeric', 'positive'],
  'details.*.account_id': ['required', 'string'],
  'details.*.description': ['required', 'string'],
  'details.*.amount': ['required', 'required_nonzero'],
  notes: ['string'],
};
