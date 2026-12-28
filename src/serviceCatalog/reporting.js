'use strict';

const COLUMNS = Object.freeze([
  ['id', 'Request ID'],
  ['catalogTitle', 'Catalog item'],
  ['title', 'Request title'],
  ['requesterName', 'Requester'],
  ['category', 'Category'],
  ['priority', 'Priority'],
  ['status', 'Status'],
  ['assignedTo', 'Assignee'],
  ['estimatedCost', 'Estimated cost'],
  ['actualCost', 'Actual cost'],
  ['targetAt', 'Target date'],
  ['completedAt', 'Completed date'],
  ['createdAt', 'Created date'],
  ['updatedAt', 'Updated date']
]);

function csvCell(value) {
  if (value === null || value === undefined) return '';
  const text = String(value);
  const safe = /^[\\s]*[=+@\\-]/.test(text) ? "'" + text : text;
  return '"' + safe.replace(/"/g, '""') + '"';
}

function toCsv(records, columns = COLUMNS) {
  const header = columns.map((column) => csvCell(column[1])).join(',');
  const rows = (records || []).map((record) => columns.map(([key]) => csvCell(record[key])).join(','));
  return [header, ...rows].join('\\r\\n') + '\\r\\n';
}

function parseDateRange(input = {}) {
  const from = input.from ? new Date(input.from) : null;
  const to = input.to ? new Date(input.to) : null;
  if (input.from && !Number.isFinite(from.getTime())) return { valid: false, error: 'Start date is invalid.' };
  if (input.to && !Number.isFinite(to.getTime())) return { valid: false, error: 'End date is invalid.' };
  if (from && to && to < from) return { valid: false, error: 'End date must not be earlier than start date.' };
  return { valid: true, value: { from: from && from.toISOString(), to: to && to.toISOString() } };
}

function filterRecords(records, filters = {}) {
  const status = typeof filters.status === 'string' ? filters.status : '';
  const category = typeof filters.category === 'string' ? filters.category : '';
  const priority = typeof filters.priority === 'string' ? filters.priority : '';
  const assignedTo = filters.assignedTo === undefined ? null : String(filters.assignedTo);
  const search = typeof filters.search === 'string' ? filters.search.trim().toLocaleLowerCase('en') : '';
  const range = parseDateRange(filters);
  if (!range.valid) throw new TypeError(range.error);
  const from = range.value.from ? new Date(range.value.from) : null;
  const to = range.value.to ? new Date(range.value.to) : null;
  return (records || []).filter((record) => {
    if (status && record.status !== status) return false;
    if (category && record.category !== category) return false;
    if (priority && record.priority !== priority) return false;
    if (assignedTo !== null && String(record.assignedTo || '') !== assignedTo) return false;
    if (search) {
      const haystack = [record.title, record.description, record.catalogTitle, record.requesterName, record.category].join(' ').toLocaleLowerCase('en');
      if (!haystack.includes(search)) return false;
    }
    const created = new Date(record.createdAt);
    if (from && created < from) return false;
    if (to && created > to) return false;
    return true;
  });
}

function groupByMonth(records) {
  const groups = new Map();
  for (const record of records || []) {
    const date = new Date(record.createdAt);
    if (!Number.isFinite(date.getTime())) continue;
    const key = date.toISOString().slice(0, 7);
    const group = groups.get(key) || { month: key, created: 0, fulfilled: 0, estimatedCost: 0, actualCost: 0 };
    group.created += 1;
    if (record.status === 'Fulfilled') group.fulfilled += 1;
    group.estimatedCost += Math.max(0, Number(record.estimatedCost) || 0);
    group.actualCost += Math.max(0, Number(record.actualCost) || 0);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => a.month.localeCompare(b.month)).map((item) => ({
    ...item,
    estimatedCost: Math.round(item.estimatedCost * 100) / 100,
    actualCost: Math.round(item.actualCost * 100) / 100
  }));
}

function costVariance(records) {
  let estimated = 0;
  let actual = 0;
  let actualCount = 0;
  for (const record of records || []) {
    estimated += Math.max(0, Number(record.estimatedCost) || 0);
    if (record.actualCost !== null && record.actualCost !== undefined) {
      actual += Math.max(0, Number(record.actualCost) || 0);
      actualCount += 1;
    }
  }
  const difference = actual - estimated;
  return {
    estimated: Math.round(estimated * 100) / 100,
    actual: Math.round(actual * 100) / 100,
    difference: Math.round(difference * 100) / 100,
    variancePercent: estimated ? Math.round((difference / estimated) * 10000) / 100 : null,
    recordedActuals: actualCount
  };
}

function buildCategoryReport(records) {
  const map = new Map();
  for (const record of records || []) {
    const key = record.category || 'Other';
    const value = map.get(key) || { category: key, requests: 0, active: 0, fulfilled: 0, overdue: 0, estimatedCost: 0, actualCost: 0 };
    value.requests += 1;
    if (!['Rejected', 'Fulfilled', 'Cancelled'].includes(record.status)) value.active += 1;
    if (record.status === 'Fulfilled') value.fulfilled += 1;
    if (record.overdue) value.overdue += 1;
    value.estimatedCost += Math.max(0, Number(record.estimatedCost) || 0);
    value.actualCost += Math.max(0, Number(record.actualCost) || 0);
    map.set(key, value);
  }
  return [...map.values()].map((item) => ({
    ...item,
    estimatedCost: Math.round(item.estimatedCost * 100) / 100,
    actualCost: Math.round(item.actualCost * 100) / 100
  })).sort((a, b) => b.requests - a.requests || a.category.localeCompare(b.category));
}

function buildPriorityReport(records) {
  const order = ['Urgent', 'High', 'Medium', 'Low'];
  const map = new Map(order.map((priority) => [priority, { priority, total: 0, active: 0, fulfilled: 0, overdue: 0 }]));
  for (const record of records || []) {
    const item = map.get(record.priority);
    if (!item) continue;
    item.total += 1;
    if (!['Rejected', 'Fulfilled', 'Cancelled'].includes(record.status)) item.active += 1;
    if (record.status === 'Fulfilled') item.fulfilled += 1;
    if (record.overdue) item.overdue += 1;
  }
  return order.map((priority) => map.get(priority));
}

function buildRequesterReport(records) {
  const map = new Map();
  for (const record of records || []) {
    const key = record.requesterName || String(record.requesterId || 'Unknown');
    const item = map.get(key) || { requester: key, total: 0, active: 0, fulfilled: 0 };
    item.total += 1;
    if (!['Rejected', 'Fulfilled', 'Cancelled'].includes(record.status)) item.active += 1;
    if (record.status === 'Fulfilled') item.fulfilled += 1;
    map.set(key, item);
  }
  return [...map.values()].sort((a, b) => b.total - a.total || a.requester.localeCompare(b.requester));
}

function buildReportBundle(records) {
  const list = records || [];
  return {
    generatedAt: new Date().toISOString(),
    total: list.length,
    monthly: groupByMonth(list),
    categories: buildCategoryReport(list),
    priorities: buildPriorityReport(list),
    requesters: buildRequesterReport(list),
    cost: costVariance(list)
  };
}

module.exports = {
  COLUMNS, csvCell, toCsv, parseDateRange, filterRecords, groupByMonth,
  costVariance, buildCategoryReport, buildPriorityReport, buildRequesterReport,
  buildReportBundle
};
