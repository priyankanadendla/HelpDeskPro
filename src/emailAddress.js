'use strict';

function normalizeEmail(value) {
  if (typeof value !== 'string') throw new TypeError('Email must be a string.');
  return value.trim().toLowerCase();
}

function isValidEmail(value) {
  if (typeof value !== 'string') return false;
  const email = normalizeEmail(value);
  if (email.length > 254 || /\s/.test(email)) return false;
  const parts = email.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  if (!domain || !domain.includes('.')) return false;
  return domain.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label));
}

module.exports = { normalizeEmail, isValidEmail };
