const DEFAULT_STAGES = Object.freeze([
  { afterMinutes: 0, level: 0, notify: 'assignee' },
  { afterMinutes: 15, level: 1, notify: 'team_lead' },
  { afterMinutes: 60, level: 2, notify: 'manager' },
  { afterMinutes: 240, level: 3, notify: 'service_owner' }
]);
function planEscalation(elapsedMinutes, stages = DEFAULT_STAGES) {
  const elapsed = Number(elapsedMinutes);
  if (!Number.isFinite(elapsed) || elapsed < 0) throw new RangeError('Elapsed minutes must be a non-negative number.');
  if (!Array.isArray(stages) || !stages.length) throw new TypeError('At least one escalation stage is required.');
  const ordered = stages.slice().sort((a, b) => a.afterMinutes - b.afterMinutes);
  if (ordered.some((stage) => !Number.isFinite(stage.afterMinutes) || stage.afterMinutes < 0 || !Number.isInteger(stage.level) || !stage.notify)) {
    throw new TypeError('Escalation stages contain invalid values.');
  }
  const reached = ordered.filter((stage) => elapsed >= stage.afterMinutes);
  const current = reached[reached.length - 1] || null;
  const next = ordered.find((stage) => elapsed < stage.afterMinutes) || null;
  return { level: current ? current.level : null, notify: current ? current.notify : null, next, overdueMinutes: current ? elapsed - current.afterMinutes : 0 };
}
module.exports = { DEFAULT_STAGES, planEscalation };