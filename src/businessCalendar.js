function parseClock(clock) {
  if (typeof clock !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) throw new TypeError('Clock must use HH:MM format.');
  const [h, m] = clock.split(':').map(Number);
  return h * 60 + m;
}
function businessMinutesBetween(startValue, endValue, options = {}) {
  const start = new Date(startValue), end = new Date(endValue);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end < start) throw new RangeError('A valid ascending date range is required.');
  const open = parseClock(options.open || '09:00'), close = parseClock(options.close || '17:00');
  if (close <= open) throw new RangeError('Business close must be later than open.');
  const weekends = new Set(options.weekendDays || [0, 6]), holidays = new Set(options.holidays || []);
  let total = 0;
  const cursor = new Date(start); cursor.setHours(0, 0, 0, 0);
  while (cursor <= end) {
    const dateKey = cursor.toISOString().slice(0, 10);
    if (!weekends.has(cursor.getDay()) && !holidays.has(dateKey)) {
      const dayStart = new Date(cursor); dayStart.setHours(Math.floor(open / 60), open % 60, 0, 0);
      const dayEnd = new Date(cursor); dayEnd.setHours(Math.floor(close / 60), close % 60, 0, 0);
      total += Math.max(0, Math.min(end.getTime(), dayEnd.getTime()) - Math.max(start.getTime(), dayStart.getTime())) / 60000;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return total;
}
module.exports = { parseClock, businessMinutesBetween };