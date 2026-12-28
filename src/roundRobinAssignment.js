function assignNext(agents, cursor = 0, options = {}) {
  if (!Array.isArray(agents) || !agents.length) throw new TypeError('At least one agent is required.');
  const eligible = agents.filter((agent) => agent && agent.available !== false && agent.active !== false);
  if (!eligible.length) return { agent: null, nextCursor: cursor, eligibleCount: 0 };
  const start = ((Number.isInteger(cursor) ? cursor : 0) % eligible.length + eligible.length) % eligible.length;
  const preferred = options.preferredId;
  const preferredIndex = preferred == null ? -1 : eligible.findIndex((agent) => String(agent.id) === String(preferred));
  const index = preferredIndex >= 0 ? preferredIndex : start;
  return { agent: eligible[index], nextCursor: (index + 1) % eligible.length, eligibleCount: eligible.length };
}
module.exports = { assignNext };