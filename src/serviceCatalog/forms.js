'use strict';

const DEFINITIONS = Object.freeze({
  Access: [
    { key: 'system', label: 'System or application', type: 'text', required: true, maxLength: 120 },
    { key: 'accessLevel', label: 'Access level requested', type: 'select', required: true, options: ['Read only', 'Standard', 'Elevated', 'Administrator'] },
    { key: 'businessReason', label: 'Business justification', type: 'textarea', required: true, maxLength: 1000 },
    { key: 'durationDays', label: 'Access duration in days', type: 'number', required: false, min: 1, max: 365 }
  ],
  Accounts: [
    { key: 'accountType', label: 'Account type', type: 'select', required: true, options: ['New account', 'Password reset', 'Unlock', 'Account closure'] },
    { key: 'username', label: 'Username or employee ID', type: 'text', required: true, maxLength: 100 },
    { key: 'department', label: 'Department', type: 'text', required: false, maxLength: 100 }
  ],
  Hardware: [
    { key: 'deviceType', label: 'Device type', type: 'select', required: true, options: ['Laptop', 'Desktop', 'Monitor', 'Keyboard', 'Mouse', 'Mobile', 'Other'] },
    { key: 'location', label: 'Delivery location', type: 'text', required: true, maxLength: 160 },
    { key: 'replacement', label: 'Is this a replacement?', type: 'boolean', required: false },
    { key: 'assetTag', label: 'Existing asset tag', type: 'text', required: false, maxLength: 80 }
  ],
  Software: [
    { key: 'product', label: 'Software product', type: 'text', required: true, maxLength: 120 },
    { key: 'licenseType', label: 'License type', type: 'select', required: true, options: ['Trial', 'Individual', 'Team', 'Enterprise'] },
    { key: 'businessReason', label: 'Business justification', type: 'textarea', required: true, maxLength: 1000 }
  ],
  Network: [
    { key: 'resource', label: 'Network resource', type: 'select', required: true, options: ['VPN', 'Wi-Fi', 'Shared drive', 'Firewall rule', 'Other'] },
    { key: 'location', label: 'Office or remote location', type: 'text', required: false, maxLength: 160 },
    { key: 'durationDays', label: 'Access duration in days', type: 'number', required: false, min: 1, max: 365 }
  ],
  Security: [
    { key: 'asset', label: 'Affected system or asset', type: 'text', required: true, maxLength: 160 },
    { key: 'incidentType', label: 'Security request type', type: 'select', required: true, options: ['Security review', 'Vulnerability report', 'Phishing report', 'Access review', 'Other'] },
    { key: 'severity', label: 'Severity', type: 'select', required: true, options: ['Low', 'Medium', 'High', 'Critical'] },
    { key: 'details', label: 'Additional details', type: 'textarea', required: true, maxLength: 2000 }
  ],
  Facilities: [
    { key: 'site', label: 'Site or building', type: 'text', required: true, maxLength: 120 },
    { key: 'requestType', label: 'Request type', type: 'select', required: true, options: ['Desk move', 'Meeting room', 'Badge', 'Repair', 'Other'] },
    { key: 'preferredDate', label: 'Preferred date', type: 'date', required: false }
  ],
  Data: [
    { key: 'dataset', label: 'Dataset or report', type: 'text', required: true, maxLength: 160 },
    { key: 'purpose', label: 'Business purpose', type: 'textarea', required: true, maxLength: 1000 },
    { key: 'sensitivity', label: 'Data sensitivity', type: 'select', required: true, options: ['Public', 'Internal', 'Confidential', 'Restricted'] }
  ]
});

function getFormDefinition(category) {
  const fields = DEFINITIONS[category] || [
    { key: 'requestDetails', label: 'Request details', type: 'textarea', required: true, maxLength: 2000 }
  ];
  return {
    category: DEFINITIONS[category] ? category : 'Other',
    fields: fields.map((field) => ({ ...field, options: field.options ? [...field.options] : undefined }))
  };
}

function validateField(field, value) {
  if (value === undefined || value === null || value === '') {
    return field.required ? { valid: false, error: field.label + ' is required.' } : { valid: true, value: undefined };
  }
  if (field.type === 'text' || field.type === 'textarea' || field.type === 'date') {
    if (typeof value !== 'string') return { valid: false, error: field.label + ' must be text.' };
    const normalized = value.trim();
    if (field.required && !normalized) return { valid: false, error: field.label + ' is required.' };
    if (field.maxLength && normalized.length > field.maxLength) return { valid: false, error: field.label + ' is too long.' };
    if (field.type === 'date' && normalized && !/^\\d{4}-\\d{2}-\\d{2}$/.test(normalized)) return { valid: false, error: field.label + ' must use YYYY-MM-DD.' };
    return { valid: true, value: normalized };
  }
  if (field.type === 'select') {
    return field.options.includes(value)
      ? { valid: true, value }
      : { valid: false, error: 'Choose a valid option for ' + field.label + '.' };
  }
  if (field.type === 'boolean') {
    return typeof value === 'boolean' ? { valid: true, value } : { valid: false, error: field.label + ' must be true or false.' };
  }
  if (field.type === 'number') {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < field.min || parsed > field.max) return { valid: false, error: field.label + ' is outside the allowed range.' };
    return { valid: true, value: parsed };
  }
  return { valid: false, error: 'Unsupported field type for ' + field.label + '.' };
}

function validateCategoryAnswers(category, answers = {}) {
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) return { valid: false, errors: ['Form answers must be an object.'] };
  const definition = getFormDefinition(category);
  const errors = [];
  const normalized = {};
  const known = new Set(definition.fields.map((field) => field.key));
  for (const key of Object.keys(answers)) {
    if (!known.has(key)) errors.push('Unknown form field: ' + key + '.');
  }
  for (const field of definition.fields) {
    const result = validateField(field, answers[field.key]);
    if (!result.valid) errors.push(result.error);
    else if (result.value !== undefined) normalized[field.key] = result.value;
  }
  return errors.length ? { valid: false, errors } : { valid: true, value: normalized, definition };
}

function serializeFormDefinition(category) {
  const definition = getFormDefinition(category);
  return JSON.stringify(definition);
}

function parseFormDefinition(value) {
  if (typeof value !== 'string') return { valid: false, errors: ['Form definition must be JSON text.'] };
  let parsed;
  try {
    parsed = JSON.parse(value);
  } catch {
    return { valid: false, errors: ['Form definition contains invalid JSON.'] };
  }
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.fields) || parsed.fields.length > 30) {
    return { valid: false, errors: ['Form definition must contain a fields array with at most 30 entries.'] };
  }
  const keys = new Set();
  const errors = [];
  for (const field of parsed.fields) {
    if (!field || typeof field.key !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(field.key)) errors.push('Every field needs a valid key.');
    else if (keys.has(field.key)) errors.push('Form field keys must be unique.');
    else keys.add(field.key);
    if (!['text', 'textarea', 'select', 'boolean', 'number', 'date'].includes(field.type)) errors.push('Unsupported form field type.');
    if (typeof field.label !== 'string' || !field.label.trim() || field.label.length > 80) errors.push('Every field needs a short label.');
    if (field.type === 'select' && (!Array.isArray(field.options) || !field.options.length || field.options.length > 30 || field.options.some((option) => typeof option !== 'string' || !option.trim() || option.length > 80))) errors.push('Select fields need between 1 and 30 valid options.');
    if (field.required !== undefined && typeof field.required !== 'boolean') errors.push('Field required flag must be boolean.');
  }
  return errors.length ? { valid: false, errors } : { valid: true, value: parsed };
}

module.exports = { DEFINITIONS, getFormDefinition, validateField, validateCategoryAnswers, serializeFormDefinition, parseFormDefinition };
