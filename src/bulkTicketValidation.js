const { validateTicketUpdate } = require('./ticketValidation');
function validateBulkTicketUpdate(input = {}) {
  const errors = {};
  const ids = Array.isArray(input.ids) ? [...new Set(input.ids)] : [];
  if (!Array.isArray(input.ids) || ids.length < 1 || ids.length > 50 || ids.some((id) => !Number.isSafeInteger(Number(id)) || Number(id) < 1)) {
    errors.ids = 'Provide between 1 and 50 unique positive ticket IDs.';
  }
  const update = validateTicketUpdate(input.update || {});
  if (!update.valid) errors.update = update.errors;
  return { valid: Object.keys(errors).length === 0, errors, value: { ids: ids.map(Number), update: update.value } };
}
module.exports = { validateBulkTicketUpdate };
