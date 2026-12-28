const { calculateDueAt } = require('./sla');
function resolveUpdatedDueAt(existingTicket, nextPriority, now = new Date()) {
  if (existingTicket?.priority === nextPriority && existingTicket?.due_at) return existingTicket.due_at;
  return calculateDueAt(nextPriority, now);
}
module.exports = { resolveUpdatedDueAt };
