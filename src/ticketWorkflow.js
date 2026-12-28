const TRANSITIONS = Object.freeze({
  Open: ['In Progress', 'Waiting', 'Resolved'],
  'In Progress': ['Open', 'Waiting', 'Resolved'],
  Waiting: ['Open', 'In Progress', 'Resolved'],
  Resolved: ['Open', 'Closed'],
  Closed: ['Open']
});
function canTransitionStatus(current, next) {
  if (current === next) return true;
  return Array.isArray(TRANSITIONS[current]) && TRANSITIONS[current].includes(next);
}
module.exports = { TRANSITIONS, canTransitionStatus };
