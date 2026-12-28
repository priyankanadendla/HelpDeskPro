function toMinutes(value) {
  if (typeof value !== 'string' || !/^([01]\\d|2[0-3]):[0-5]\\d$/.test(value)) return null;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}
function isWithinQuietHours(now, start, end) {
  const current = toMinutes(now), from = toMinutes(start), until = toMinutes(end);
  if ([current, from, until].some((value) => value === null)) throw new TypeError('Times must use HH:MM in 24-hour format.');
  if (from === until) return true;
  if (from < until) return current >= from && current < until;
  return current >= from || current < until;
}
function shouldDeliverNotification(preferences, now) {
  if (!preferences || preferences.enabled !== true) return true;
  return !isWithinQuietHours(now, preferences.start, preferences.end);
}
module.exports = { toMinutes, isWithinQuietHours, shouldDeliverNotification };