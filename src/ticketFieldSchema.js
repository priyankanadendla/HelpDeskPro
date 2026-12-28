const FIELD_RULES = Object.freeze({
  title: { type: 'string', required: true, min: 4, max: 120 },
  description: { type: 'string', required: true, min: 10, max: 5000 },
  category: { type: 'enum', required: true, values: ['Account', 'Hardware', 'Software', 'Network', 'Access', 'Other'] },
  priority: { type: 'enum', required: false, values: ['Low', 'Medium', 'High', 'Urgent'] },
  dueAt: { type: 'date', required: false }
});
function validateBySchema(input, schema = FIELD_RULES, options = {}) {
  const errors = {}, value = {}, allowUnknown = options.allowUnknown === true;
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { valid: false, errors: { input: 'Expected an object.' }, value };
  for (const key of Object.keys(input)) if (!schema[key] && !allowUnknown) errors[key] = 'Unknown field.';
  for (const [key, rule] of Object.entries(schema)) {
    const raw = input[key];
    if (raw === undefined || raw === null || raw === '') { if (rule.required) errors[key] = 'This field is required.'; continue; }
    if (rule.type === 'string') {
      if (typeof raw !== 'string') errors[key] = 'Expected text.';
      else { const clean = raw.trim(); if (clean.length < rule.min || clean.length > rule.max) errors[key] = 'Text length is outside the allowed range.'; else value[key] = clean; }
    } else if (rule.type === 'enum') {
      if (!rule.values.includes(raw)) errors[key] = 'Value is not supported.'; else value[key] = raw;
    } else if (rule.type === 'date') {
      if (typeof raw !== 'string' || !Number.isFinite(Date.parse(raw))) errors[key] = 'Expected a valid date.';
      else value[key] = new Date(raw).toISOString();
    }
  }
  return { valid: Object.keys(errors).length === 0, errors, value };
}
module.exports = { FIELD_RULES, validateBySchema };