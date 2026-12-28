function summarizeIncident(incident) {
  if (!incident || typeof incident !== 'object') throw new TypeError('Incident data is required.');
  const started = Date.parse(incident.startedAt);
  const detected = incident.detectedAt ? Date.parse(incident.detectedAt) : null;
  const mitigated = incident.mitigatedAt ? Date.parse(incident.mitigatedAt) : null;
  const resolved = incident.resolvedAt ? Date.parse(incident.resolvedAt) : null;
  if (!Number.isFinite(started)) throw new TypeError('Incident start time is invalid.');
  for (const value of [detected, mitigated, resolved]) if (value !== null && (!Number.isFinite(value) || value < started)) throw new TypeError('Incident milestones must be valid and not precede start time.');
  const minutes = (value) => value === null ? null : Math.round((value - started) / 60000);
  return {
    affectedUsers: Math.max(0, Number(incident.affectedUsers) || 0),
    severity: ['SEV1', 'SEV2', 'SEV3', 'SEV4'].includes(incident.severity) ? incident.severity : 'Unclassified',
    timeToDetectMinutes: minutes(detected), timeToMitigateMinutes: minutes(mitigated), timeToResolveMinutes: minutes(resolved),
    status: resolved === null ? 'open' : 'resolved'
  };
}
function aggregateIncidents(incidents = []) {
  if (!Array.isArray(incidents)) throw new TypeError('Incidents must be an array.');
  const summaries = incidents.map(summarizeIncident);
  const totalAffectedUsers = summaries.reduce((sum, item) => sum + item.affectedUsers, 0);
  const resolved = summaries.filter((item) => item.status === 'resolved');
  const meanResolutionMinutes = resolved.length ? resolved.reduce((sum, item) => sum + item.timeToResolveMinutes, 0) / resolved.length : null;
  return { total: summaries.length, open: summaries.length - resolved.length, resolved: resolved.length, totalAffectedUsers, meanResolutionMinutes };
}
module.exports = { summarizeIncident, aggregateIncidents };