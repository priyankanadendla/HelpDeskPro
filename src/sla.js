const SLA_HOURS = Object.freeze({
  Urgent: 4,
  High: 8,
  Medium: 24,
  Low: 72
});

function calculateDueAt(priority, createdAt = new Date()) {
  const hours = SLA_HOURS[priority];
  if (!hours) throw new RangeError('Unsupported priority for SLA calculation.');

  const start = new Date(createdAt);
  if (Number.isNaN(start.getTime())) throw new TypeError('createdAt must be a valid date.');

  return new Date(start.getTime() + hours * 60 * 60 * 1000).toISOString();
}

function isOverdue(ticket, now = new Date()) {
  if (!ticket?.due_at || ['Resolved', 'Closed'].includes(ticket.status)) return false;
  const dueAt = new Date(ticket.due_at);
  return !Number.isNaN(dueAt.getTime()) && dueAt.getTime() < new Date(now).getTime();
}

module.exports = { SLA_HOURS, calculateDueAt, isOverdue };
