function scoreAgent(agent, options = {}) {
  const maxOpen = Number(options.maxOpenTickets || 12);
  if (!agent || !Number.isFinite(Number(agent.openTickets)) || Number(agent.openTickets) < 0 || maxOpen <= 0) throw new TypeError('Agent workload and capacity must be valid numbers.');
  const open = Number(agent.openTickets), urgent = Math.max(0, Number(agent.urgentTickets) || 0), available = agent.available !== false;
  const capacityRatio = Math.min(1, open / maxOpen), urgentPenalty = Math.min(0.4, urgent * 0.08);
  return { eligible: available && open < maxOpen, score: available ? Math.max(0, 1 - capacityRatio - urgentPenalty) : 0, openTickets: open, remainingCapacity: Math.max(0, maxOpen - open) };
}
function rankAgents(agents, options) {
  if (!Array.isArray(agents)) throw new TypeError('Agents must be an array.');
  return agents.map((agent) => ({ agent, ...scoreAgent(agent, options) })).filter((item) => item.eligible)
    .sort((a, b) => b.score - a.score || a.openTickets - b.openTickets || String(a.agent.id).localeCompare(String(b.agent.id)));
}
module.exports = { scoreAgent, rankAgents };