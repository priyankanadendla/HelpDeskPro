'use strict';

const DEFAULT_CALENDAR = Object.freeze({
  open: '09:00',
  close: '17:00',
  workingDays: [1, 2, 3, 4, 5],
  holidays: []
});

function parseClock(value) {
  if (typeof value !== 'string' || !/^([01]\\d|2[0-3]):[0-5]\\d$/.test(value)) {
    throw new TypeError('Time must use HH:MM in 24-hour format.');
  }
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function normalizeCalendar(input = {}) {
  const open = input.open || DEFAULT_CALENDAR.open;
  const close = input.close || DEFAULT_CALENDAR.close;
  const openMinute = parseClock(open);
  const closeMinute = parseClock(close);
  if (closeMinute <= openMinute) throw new RangeError('Closing time must be later than opening time.');
  const workingDays = input.workingDays || DEFAULT_CALENDAR.workingDays;
  if (!Array.isArray(workingDays) || !workingDays.length || workingDays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) {
    throw new TypeError('Working days must contain weekday numbers from 0 to 6.');
  }
  const holidays = input.holidays || [];
  if (!Array.isArray(holidays) || holidays.some((day) => typeof day !== 'string' || !/^\\d{4}-\\d{2}-\\d{2}$/.test(day))) {
    throw new TypeError('Holidays must be ISO calendar dates.');
  }
  return {
    open,
    close,
    openMinute,
    closeMinute,
    workingDays: [...new Set(workingDays)],
    holidays: [...new Set(holidays)]
  };
}

function dateKey(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function isWorkingDay(date, calendar) {
  return calendar.workingDays.includes(date.getDay()) && !calendar.holidays.includes(dateKey(date));
}

function setClock(date, minuteOfDay) {
  const result = new Date(date);
  result.setHours(Math.floor(minuteOfDay / 60), minuteOfDay % 60, 0, 0);
  return result;
}

function nextWorkingStart(value, calendar) {
  let cursor = new Date(value);
  for (let attempts = 0; attempts < 370; attempts += 1) {
    if (isWorkingDay(cursor, calendar)) {
      const opening = setClock(cursor, calendar.openMinute);
      const closing = setClock(cursor, calendar.closeMinute);
      if (cursor < opening) return opening;
      if (cursor < closing) return cursor;
    }
    cursor.setDate(cursor.getDate() + 1);
    cursor = setClock(cursor, calendar.openMinute);
  }
  throw new RangeError('No working day found in the next 370 days.');
}

function addBusinessMinutes(startValue, minutes, options = {}) {
  const calendar = normalizeCalendar(options);
  const amount = Number(minutes);
  const start = new Date(startValue);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(amount) || amount < 0 || amount > 525600) {
    throw new RangeError('A valid start date and business-minute duration are required.');
  }
  let cursor = nextWorkingStart(start, calendar);
  let remaining = amount;
  for (let attempts = 0; attempts < 3700 && remaining > 0; attempts += 1) {
    if (!isWorkingDay(cursor, calendar)) {
      cursor.setDate(cursor.getDate() + 1);
      cursor = setClock(cursor, calendar.openMinute);
      continue;
    }
    const closing = setClock(cursor, calendar.closeMinute);
    const available = Math.max(0, (closing.getTime() - cursor.getTime()) / 60000);
    if (available >= remaining) {
      cursor = new Date(cursor.getTime() + remaining * 60000);
      remaining = 0;
      break;
    }
    remaining -= available;
    cursor.setDate(cursor.getDate() + 1);
    cursor = setClock(cursor, calendar.openMinute);
  }
  if (remaining > 0) throw new RangeError('Business duration exceeds the supported calendar horizon.');
  return cursor.toISOString();
}

function businessMinutesRemaining(startValue, endValue, options = {}) {
  const calendar = normalizeCalendar(options);
  const start = new Date(startValue);
  const end = new Date(endValue);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end < start) {
    throw new RangeError('A valid ascending date range is required.');
  }
  let total = 0;
  const cursor = new Date(start);
  cursor.setHours(0, 0, 0, 0);
  const last = new Date(end);
  last.setHours(0, 0, 0, 0);
  for (let day = new Date(cursor); day <= last; day.setDate(day.getDate() + 1)) {
    if (!isWorkingDay(day, calendar)) continue;
    const opening = setClock(day, calendar.openMinute);
    const closing = setClock(day, calendar.closeMinute);
    const overlapStart = Math.max(start.getTime(), opening.getTime());
    const overlapEnd = Math.min(end.getTime(), closing.getTime());
    if (overlapEnd > overlapStart) total += (overlapEnd - overlapStart) / 60000;
  }
  return Math.round(total * 100) / 100;
}

function calculateServiceDueAt(createdAt, targetHours, options = {}) {
  const hours = Number(targetHours);
  if (!Number.isFinite(hours) || hours < 1 || hours > 24 * 365) throw new RangeError('Target hours must be between 1 and 8760.');
  return addBusinessMinutes(createdAt, hours * 60, options);
}

function isWithinServiceTarget(request, now = new Date(), options = {}) {
  if (!request || !request.targetAt) return null;
  const current = new Date(now);
  const due = new Date(request.targetAt);
  if (!Number.isFinite(current.getTime()) || !Number.isFinite(due.getTime())) return null;
  return current <= due;
}

function calculatePauseMinutes(pauses = []) {
  let total = 0;
  for (const pause of pauses) {
    const start = new Date(pause.startedAt);
    const end = new Date(pause.endedAt);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end < start) continue;
    total += (end.getTime() - start.getTime()) / 60000;
  }
  return Math.round(total * 100) / 100;
}

function adjustedTargetAt(originalTarget, pauses = []) {
  const target = new Date(originalTarget);
  if (!Number.isFinite(target.getTime())) throw new TypeError('Original target date is invalid.');
  const pauseMinutes = calculatePauseMinutes(pauses);
  return new Date(target.getTime() + pauseMinutes * 60000).toISOString();
}

function summarizeSla(requests, now = new Date()) {
  const active = (requests || []).filter((request) => !['Fulfilled', 'Rejected', 'Cancelled'].includes(request.status));
  const overdue = active.filter((request) => request.targetAt && new Date(request.targetAt) < new Date(now));
  const dueToday = active.filter((request) => {
    if (!request.targetAt) return false;
    const due = new Date(request.targetAt);
    const current = new Date(now);
    return due.toDateString() === current.toDateString();
  });
  return {
    active: active.length,
    overdue: overdue.length,
    dueToday: dueToday.length,
    compliancePercent: active.length ? Math.round(((active.length - overdue.length) / active.length) * 10000) / 100 : 100
  };
}

module.exports = {
  DEFAULT_CALENDAR, parseClock, normalizeCalendar, dateKey, isWorkingDay,
  nextWorkingStart, addBusinessMinutes, businessMinutesRemaining,
  calculateServiceDueAt, isWithinServiceTarget, calculatePauseMinutes,
  adjustedTargetAt, summarizeSla
};
