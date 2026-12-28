const PRIORITIES = Object.freeze(['Low', 'Medium', 'High', 'Urgent']);
const STATUSES = Object.freeze(['Open', 'In Progress', 'Waiting', 'Resolved', 'Closed']);
const CATEGORIES = Object.freeze(['Account', 'Hardware', 'Software', 'Network', 'Access', 'Other']);

function validateTicketInput(input = {}) {
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  const category = typeof input.category === 'string' ? input.category.trim() : '';
  const priority = input.priority || 'Medium';
  const errors = {};

  if (title.length < 4 || title.length > 120) {
    errors.title = 'Title must contain between 4 and 120 characters.';
  }
  if (description.length < 10 || description.length > 5000) {
    errors.description = 'Description must contain between 10 and 5000 characters.';
  }
  if (!CATEGORIES.includes(category)) errors.category = 'Choose a supported ticket category.';
  if (!PRIORITIES.includes(priority)) errors.priority = 'Choose a supported priority.';

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: { title, description, category, priority }
  };
}

function validateTicketUpdate(input = {}) {
  const allowedKeys = new Set(['status', 'priority', 'assigned_to']);
  const errors = {};
  const unknownKeys = Object.keys(input).filter((key) => !allowedKeys.has(key));
  if (unknownKeys.length) errors.fields = `Unsupported fields: ${unknownKeys.join(', ')}.`;

  const value = {};
  if (Object.hasOwn(input, 'status')) {
    if (!STATUSES.includes(input.status)) errors.status = 'Choose a supported status.';
    else value.status = input.status;
  }
  if (Object.hasOwn(input, 'priority')) {
    if (!PRIORITIES.includes(input.priority)) errors.priority = 'Choose a supported priority.';
    else value.priority = input.priority;
  }
  if (Object.hasOwn(input, 'assigned_to')) {
    if (typeof input.assigned_to !== 'string' || input.assigned_to.trim().length > 80) {
      errors.assigned_to = 'Assignee must be a string of at most 80 characters.';
    } else {
      value.assigned_to = input.assigned_to.trim();
    }
  }
  if (!Object.keys(input).length) errors.fields = 'Provide at least one field to update.';

  return { valid: Object.keys(errors).length === 0, errors, value };
}

module.exports = { PRIORITIES, STATUSES, CATEGORIES, validateTicketInput, validateTicketUpdate };
