'use strict';

const TERMINAL = new Set(['Rejected', 'Fulfilled', 'Cancelled']);

function validDate(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function durationHours(start, end) {
  const from = validDate(start);
  const to = validDate(end);
  if (!from || !to || to < from) return null;
  return (to.getTime() - from.getTime()) / 3600000;
}

function average(values) {
  const usable = values.filter((value) => Number.isFinite(value));
  return usable.length ? usable.reduce((sum, value) => sum + value, 0) / usable.length : 0;
}

function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function percentile(values, fraction) {
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) throw new RangeError('Percentile fraction must be between 0 and 1.');
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const position = (sorted.length - 1) * fraction;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

function groupCount(records, selector) {
  const counts = new Map();
  for (const record of records || []) {
    const key = String(selector(record) ?? 'Unknown');
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function groupCost(records, selector) {
  const totals = new Map();
  for (const record of records || []) {
    const key = String(selector(record) ?? 'Unknown');
    const cost = Number(record.actualCost ?? record.estimatedCost ?? 0);
    const current = totals.get(key) || { label: key, count: 0, totalCost: 0 };
    current.count += 1;
    if (Number.isFinite(cost) && cost >= 0) current.totalCost += cost;
    totals.set(key, current);
  }
  return [...totals.values()].map((item) => ({ ...item, totalCost: Math.round(item.totalCost * 100) / 100, averageCost: item.count ? Math.round((item.totalCost / item.count) * 100) / 100 : 0 })).sort((a, b) => b.totalCost - a.totalCost);
}

function buildTrend(records, options = {}) {
  const days = Math.min(366, Math.max(1, Number(options.days) || 30));
  const now = validDate(options.now || new Date()) || new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - days + 1);
  const buckets = new Map();
  for (let index = 0; index < days; index += 1) {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const key = date.toISOString().slice(0, 10);
    buckets.set(key, { date: key, created: 0, fulfilled: 0, rejected: 0, cancelled: 0 });
  }
  for (const record of records || []) {
    const created = validDate(record.createdAt);
    if (created) {
      const key = created.toISOString().slice(0, 10);
      if (buckets.has(key)) buckets.get(key).created += 1;
    }
    const completed = validDate(record.completedAt || record.updatedAt);
    if (completed && record.status === 'Fulfilled') {
      const key = completed.toISOString().slice(0, 10);
      if (buckets.has(key)) buckets.get(key).fulfilled += 1;
    }
    if (completed && ['Rejected', 'Cancelled'].includes(record.status)) {
      const key = completed.toISOString().slice(0, 10);
      if (buckets.has(key)) buckets.get(key)[record.status.toLowerCase()] += 1;
    }
  }
  return [...buckets.values()];
}

function summarize(records, options = {}) {
  const list = records || [];
  const fulfilled = list.filter((item) => item.status === 'Fulfilled');
  const active = list.filter((item) => !TERMINAL.has(item.status));
  const completedDurations = fulfilled.map((item) => durationHours(item.createdAt, item.completedAt || item.updatedAt)).filter((value) => value !== null);
  const costs = list.map((item) => Number(item.actualCost ?? item.estimatedCost ?? 0)).filter((value) => Number.isFinite(value) && value >= 0);
  const overdue = active.filter((item) => {
    const due = validDate(item.targetAt);
    return due && due.getTime() < (validDate(options.now || new Date()) || new Date()).getTime();
  });
  const total = list.length;
  return {
    total,
    active: active.length,
    fulfilled: fulfilled.length,
    rejected: list.filter((item) => item.status === 'Rejected').length,
    cancelled: list.filter((item) => item.status === 'Cancelled').length,
    awaitingApproval: list.filter((item) => item.status === 'Awaiting Approval').length,
    overdue: overdue.length,
    fulfillmentRate: total ? Math.round((fulfilled.length / total) * 10000) / 100 : 0,
    averageFulfillmentHours: Math.round(average(completedDurations) * 100) / 100,
    medianFulfillmentHours: Math.round(median(completedDurations) * 100) / 100,
    p90FulfillmentHours: Math.round(percentile(completedDurations, 0.9) * 100) / 100,
    estimatedSpend: Math.round(costs.reduce((sum, value) => sum + value, 0) * 100) / 100,
    byStatus: groupCount(list, (item) => item.status),
    byCategory: groupCount(list, (item) => item.category),
    byPriority: groupCount(list, (item) => item.priority),
    byCatalogItem: groupCount(list, (item) => item.catalogTitle),
    spendByCategory: groupCost(list, (item) => item.category),
    trend: buildTrend(list, options)
  };
}

function comparePeriods(current, previous) {
  const fields = ['total', 'fulfilled', 'active', 'overdue', 'estimatedSpend'];
  const result = {};
  for (const field of fields) {
    const now = Number(current && current[field]) || 0;
    const before = Number(previous && previous[field]) || 0;
    result[field] = { current: now, previous: before, difference: Math.round((now - before) * 100) / 100, changePercent: before === 0 ? (now === 0 ? 0 : null) : Math.round(((now - before) / Math.abs(before)) * 10000) / 100 };
  }
  return result;
}

function filterByPeriod(records, from, to) {
  const start = from ? validDate(from) : null;
  const end = to ? validDate(to) : null;
  if (from && !start) throw new TypeError('Invalid start date.');
  if (to && !end) throw new TypeError('Invalid end date.');
  if (start && end && end < start) throw new RangeError('End date must not precede start date.');
  return (records || []).filter((record) => {
    const date = validDate(record.createdAt);
    if (!date) return false;
    return (!start || date >= start) && (!end || date <= end);
  });
}

function buildAgentWorkload(records) {
  const agents = new Map();
  for (const record of records || []) {
    const key = record.assignedTo || 'Unassigned';
    const item = agents.get(key) || { agent: key, total: 0, active: 0, fulfilled: 0, overdue: 0, estimatedCost: 0 };
    item.total += 1;
    if (record.status === 'Fulfilled') item.fulfilled += 1;
    else if (!TERMINAL.has(record.status)) item.active += 1;
    const due = validDate(record.targetAt);
    if (due && due < new Date() && !TERMINAL.has(record.status)) item.overdue += 1;
    item.estimatedCost += Math.max(0, Number(record.estimatedCost) || 0);
    agents.set(key, item);
  }
  return [...agents.values()].map((item) => ({ ...item, estimatedCost: Math.round(item.estimatedCost * 100) / 100 })).sort((a, b) => b.active - a.active || a.agent.localeCompare(b.agent));
}

function topCatalogItems(records, limit = 10) {
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));
  return groupCount(records || [], (item) => item.catalogTitle).slice(0, safeLimit);
}

module.exports = {
  durationHours, average, median, percentile, groupCount, groupCost,
  buildTrend, summarize, comparePeriods, filterByPeriod, buildAgentWorkload,
  topCatalogItems
};
