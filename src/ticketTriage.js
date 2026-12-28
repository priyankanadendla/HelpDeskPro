const PRIORITY_WEIGHT = Object.freeze({ Critical: 50, High: 35, Medium: 20, Low: 10 });
const DAY_MS = 24 * 60 * 60 * 1000;

function validDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function scoreTicket(ticket, now = new Date()) {
  const reasons = [];
  let score = PRIORITY_WEIGHT[ticket.priority] || 10;
  if (ticket.priority === 'Critical') reasons.push('Critical priority');
  else if (ticket.priority === 'High') reasons.push('High priority');

  const dueAt = validDate(ticket.due_at);
  if (dueAt) {
    const hoursRemaining = (dueAt.getTime() - now.getTime()) / 3600000;
    if (hoursRemaining < 0) {
      score += 60;
      reasons.push('SLA overdue');
    } else if (hoursRemaining <= 4) {
      score += 40;
      reasons.push('SLA due within four hours');
    } else if (hoursRemaining <= 24) {
      score += 20;
      reasons.push('SLA due within 24 hours');
    }
  }

  const createdAt = validDate(ticket.created_at);
  const updatedAt = validDate(ticket.updated_at);
  const ageDays = createdAt ? Math.max(0, (now.getTime() - createdAt.getTime()) / DAY_MS) : 0;
  const idleDays = updatedAt ? Math.max(0, (now.getTime() - updatedAt.getTime()) / DAY_MS) : ageDays;
  if (ageDays >= 7) {
    score += Math.min(20, Math.floor(ageDays / 7) * 5);
    reasons.push('Long-running ticket');
  }
  if (idleDays >= 2) {
    score += Math.min(15, Math.floor(idleDays / 2) * 5);
    reasons.push('No recent update');
  }
  if (!ticket.assigned_to) {
    score += 15;
    reasons.push('Unassigned');
  }
  if (ticket.status === 'Open') score += 5;
  if (ticket.status === 'In Progress' && idleDays >= 1) {
    score += 5;
    reasons.push('In-progress ticket may be stalled');
  }

  return {
    ...ticket,
    triage_score: score,
    triage_reasons: reasons.length ? reasons : ['Standard queue priority'],
    age_days: Math.round(ageDays * 10) / 10,
    idle_days: Math.round(idleDays * 10) / 10
  };
}

function rankTickets(tickets, now = new Date()) {
  if (!Array.isArray(tickets)) throw new TypeError('tickets must be an array');
  return tickets.map((ticket) => scoreTicket(ticket, now))
    .sort((a, b) => b.triage_score - a.triage_score || a.id - b.id);
}

module.exports = { scoreTicket, rankTickets };
