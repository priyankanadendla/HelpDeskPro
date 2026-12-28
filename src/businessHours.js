'use strict';

function minutes(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw new TypeError('Time must be HH:MM in 24-hour format.');
  }
  const [hours, minutesPart] = value.split(':').map(Number);
  return hours * 60 + minutesPart;
}

function businessMinutes(from, to, schedule) {
  const start = new Date(from);
  const end = new Date(to);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
    throw new TypeError('Valid dates are required.');
  }
  if (!schedule || typeof schedule !== 'object') throw new TypeError('A schedule is required.');
  if (end <= start) return 0;

  const opening = minutes(schedule.open);
  const closing = minutes(schedule.close);
  if (closing <= opening) throw new RangeError('Closing time must follow opening time.');
  const workingDays = new Set(schedule.days || [1, 2, 3, 4, 5]);
  let total = 0;
  const cursor = new Date(start);
  cursor.setHours(0, 0, 0, 0);

  while (cursor < end) {
    if (workingDays.has(cursor.getDay())) {
      const dayStart = new Date(cursor);
      const dayEnd = new Date(cursor);
      dayStart.setMinutes(opening);
      dayEnd.setMinutes(closing);
      total += Math.max(0, Math.min(end, dayEnd) - Math.max(start, dayStart)) / 60000;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return Math.floor(total);
}

module.exports = { minutes, businessMinutes };
