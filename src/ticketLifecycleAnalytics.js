function summarizeLifecycle(events = []) {
  if (!Array.isArray(events)) throw new TypeError('events must be an array');
  const ordered = events.filter((event) => event && event.at && event.type)
    .map((event) => ({ ...event, time: Date.parse(event.at) }))
    .filter((event) => Number.isFinite(event.time))
    .sort((a, b) => a.time - b.time);
  const counts = {};
  let firstResponseAt = null;
  let resolvedAt = null;
  let reopened = 0;
  let previousStatus = null;
  for (const event of ordered) {
    counts[event.type] = (counts[event.type] || 0) + 1;
    if (event.type === 'agent_reply' && firstResponseAt === null) firstResponseAt = event.time;
    if (event.type === 'status' && event.value === 'Resolved') resolvedAt = event.time;
    if (event.type === 'status' && event.value === 'Open' && previousStatus === 'Resolved') reopened += 1;
    if (event.type === 'status') previousStatus = event.value;
  }
  const createdAt = ordered.length ? ordered[0].time : null;
  return {
    eventCount: ordered.length, counts, reopened,
    firstResponseMinutes: createdAt !== null && firstResponseAt !== null ? Math.max(0, (firstResponseAt - createdAt) / 60000) : null,
    resolutionMinutes: createdAt !== null && resolvedAt !== null ? Math.max(0, (resolvedAt - createdAt) / 60000) : null
  };
}
function percentile(values, p) {
  if (!Array.isArray(values) || !values.length || p < 0 || p > 100) return null;
  const sorted = values.filter(Number.isFinite).slice().sort((a, b) => a - b);
  if (!sorted.length) return null;
  const index = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(index), upper = Math.ceil(index);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
}
module.exports = { summarizeLifecycle, percentile };