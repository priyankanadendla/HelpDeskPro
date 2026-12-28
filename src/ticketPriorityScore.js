const WEIGHTS = Object.freeze({ urgency: 0.35, impact: 0.3, age: 0.2, vip: 0.15 });
function scoreTicket(ticket, options = {}) {
  if (!ticket || typeof ticket !== 'object') throw new TypeError('Ticket is required.');
  const weights = { ...WEIGHTS, ...(options.weights || {}) };
  for (const [key, weight] of Object.entries(weights)) if (!Number.isFinite(weight) || weight < 0) throw new TypeError('Weights must be non-negative numbers.');
  const totalWeight = Object.values(weights).reduce((sum, value) => sum + value, 0);
  if (!totalWeight) throw new RangeError('At least one weight must be positive.');
  const signals = {
    urgency: Math.max(0, Math.min(5, Number(ticket.urgency) || 0)) / 5,
    impact: Math.max(0, Math.min(5, Number(ticket.impact) || 0)) / 5,
    age: Math.max(0, Math.min(5, Number(ticket.ageDays) || 0)) / 5,
    vip: ticket.vip === true ? 1 : 0
  };
  const score = Object.keys(weights).reduce((sum, key) => sum + (signals[key] || 0) * weights[key], 0) / totalWeight * 100;
  return { score: Math.round(score * 100) / 100, signals, priority: score >= 80 ? 'Urgent' : score >= 60 ? 'High' : score >= 35 ? 'Medium' : 'Low' };
}
module.exports = { WEIGHTS, scoreTicket };