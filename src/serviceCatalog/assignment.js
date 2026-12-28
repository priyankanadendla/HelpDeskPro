'use strict';

const ACTIVE_STATES = new Set(['Submitted', 'Awaiting Approval', 'Approved', 'In Progress', 'Waiting for Requester']);
const AVAILABILITY_SCORE = Object.freeze({ available: 25, busy: 12, away: 4, offline: 0 });

function normalizeAgent(agent) {
  return {
    id: Number(agent.id),
    name: String(agent.name || 'Support agent'),
    email: String(agent.email || ''),
    availability: AVAILABILITY_SCORE[agent.availability] === undefined ? 'unknown' : agent.availability,
    skills: Array.isArray(agent.skills) ? agent.skills.filter((skill) => typeof skill === 'string') : [],
    activeRequests: Math.max(0, Number(agent.activeRequests) || 0),
    activeTickets: Math.max(0, Number(agent.activeTickets) || 0),
    overdueRequests: Math.max(0, Number(agent.overdueRequests) || 0),
    maxCapacity: Math.max(1, Number(agent.maxCapacity) || 12)
  };
}

function skillMatchScore(skills, category) {
  const wanted = String(category || '').trim().toLocaleLowerCase('en');
  if (!wanted) return { score: 0, matches: [] };
  const matches = skills.filter((skill) => skill.trim().toLocaleLowerCase('en') === wanted);
  return { score: matches.length ? 50 : 0, matches };
}

function capacityScore(agent) {
  const active = agent.activeRequests + agent.activeTickets;
  const remaining = Math.max(0, agent.maxCapacity - active);
  const ratio = remaining / agent.maxCapacity;
  return Math.round(ratio * 25);
}

function urgencyPenalty(agent) {
  return Math.min(15, agent.overdueRequests * 3);
}

function explainAgent(agent, category) {
  const skill = skillMatchScore(agent.skills, category);
  const availability = AVAILABILITY_SCORE[agent.availability] || 0;
  const capacity = capacityScore(agent);
  const penalty = urgencyPenalty(agent);
  const active = agent.activeRequests + agent.activeTickets;
  const score = Math.max(0, skill.score + availability + capacity - penalty);
  const reasons = [];
  reasons.push(skill.matches.length ? 'Has a skill matching the service category.' : 'No exact category skill is recorded.');
  reasons.push(agent.availability === 'available' ? 'Currently marked available.' : 'Availability is ' + agent.availability + '.');
  reasons.push(active + ' active ticket or service request(s) assigned.');
  if (agent.overdueRequests) reasons.push(agent.overdueRequests + ' overdue service request(s) reduce capacity score.');
  if (active >= agent.maxCapacity) reasons.push('At or above configured workload capacity.');
  return {
    id: agent.id,
    name: agent.name,
    email: agent.email,
    availability: agent.availability,
    activeRequests: agent.activeRequests,
    activeTickets: agent.activeTickets,
    overdueRequests: agent.overdueRequests,
    capacity: agent.maxCapacity,
    score,
    matchingSkills: skill.matches,
    reasons
  };
}

function rankServiceAgents(agents, category, options = {}) {
  if (!Array.isArray(agents)) throw new TypeError('Agents must be an array.');
  const normalized = agents.map(normalizeAgent).filter((agent) => Number.isSafeInteger(agent.id) && agent.id > 0);
  const ranked = normalized.map((agent) => explainAgent(agent, category));
  ranked.sort((left, right) => {
    if (right.score !== left.score) return right.score - left.score;
    const leftLoad = left.activeRequests + left.activeTickets;
    const rightLoad = right.activeRequests + right.activeTickets;
    if (leftLoad !== rightLoad) return leftLoad - rightLoad;
    return left.name.localeCompare(right.name);
  });
  const limit = Math.min(50, Math.max(1, Number(options.limit) || ranked.length || 1));
  return ranked.slice(0, limit);
}

function recommendationSummary(recommendations) {
  const list = recommendations || [];
  if (!list.length) return { available: false, recommendedAgentId: null, reason: 'No support agents are configured.' };
  const top = list[0];
  if (top.availability === 'offline' && top.score === 0) {
    return { available: false, recommendedAgentId: null, reason: 'No agent is currently available; review the support roster.' };
  }
  return { available: true, recommendedAgentId: top.id, reason: 'Highest combined skill, availability and capacity score.' };
}

function shouldRecommendReassignment(currentAssignee, recommendations, minimumImprovement = 20) {
  if (!recommendations || !recommendations.length) return false;
  const best = recommendations[0];
  if (Number(best.id) === Number(currentAssignee?.id)) return false;
  const current = recommendations.find((item) => Number(item.id) === Number(currentAssignee?.id));
  if (!current) return true;
  return best.score - current.score >= minimumImprovement;
}

module.exports = {
  ACTIVE_STATES, normalizeAgent, skillMatchScore, capacityScore, urgencyPenalty,
  explainAgent, rankServiceAgents, recommendationSummary, shouldRecommendReassignment
};
