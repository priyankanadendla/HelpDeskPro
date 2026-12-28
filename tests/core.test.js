const test = require('node:test');
const assert = require('node:assert/strict');
const { loadConfig, parsePort } = require('../src/config');
const { normalizeEmail, validateRegistration, validateLogin } = require('../src/validation');
const { validateTicketInput, validateTicketUpdate } = require('../src/ticketValidation');
const { parsePagination, paginationMetadata } = require('../src/pagination');
const { escapeCsvCell, toCsv } = require('../src/csvExport');
const { SLA_HOURS, calculateDueAt, isOverdue } = require('../src/sla');

test('configuration validates ports and requires a production JWT secret', () => {
  assert.equal(parsePort('8080'), 8080);
  assert.throws(() => parsePort('70000'), /PORT/);
  assert.throws(() => parsePort('bad'), /PORT/);
  assert.throws(() => loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'short' }), /JWT_SECRET/);
});

test('configuration parses allowed origins and body limit', () => {
  const config = loadConfig({
    NODE_ENV: 'test',
    PORT: '4301',
    JWT_SECRET: 'a'.repeat(40),
    ALLOWED_ORIGINS: 'https://one.example, https://two.example',
    JSON_BODY_LIMIT: '50kb'
  });
  assert.deepEqual(config.allowedOrigins, ['https://one.example', 'https://two.example']);
  assert.equal(config.jsonLimit, '50kb');
});

test('email normalization and registration validation are consistent', () => {
  assert.equal(normalizeEmail('  USER@Example.COM '), 'user@example.com');
  const valid = validateRegistration({ name: ' Priya ', email: 'P@Example.com', password: 'correct-horse' });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.value, { name: 'Priya', email: 'p@example.com', password: 'correct-horse' });
});

test('registration and login reject invalid credentials', () => {
  const registration = validateRegistration({ name: 'P', email: 'bad', password: '123' });
  assert.equal(registration.valid, false);
  assert.ok(registration.errors.name && registration.errors.email && registration.errors.password);
  assert.equal(validateLogin({ email: 'a@b.com', password: '' }).valid, false);
  assert.equal(validateLogin({ email: 'a@b.com', password: 'x'.repeat(129) }).valid, false);
});

test('ticket creation trims valid fields and rejects invalid categories', () => {
  const valid = validateTicketInput({
    title: '  Cannot connect  ',
    description: '  VPN connection fails after sign in.  ',
    category: 'Network',
    priority: 'High'
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.value.title, 'Cannot connect');
  assert.equal(valid.value.description, 'VPN connection fails after sign in.');

  const invalid = validateTicketInput({
    title: 'A valid title',
    description: 'A sufficiently detailed description.',
    category: 'Unknown',
    priority: 'Critical'
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.category && invalid.errors.priority);
});

test('ticket updates reject unknown fields and accept supported changes', () => {
  assert.equal(validateTicketUpdate({}).valid, false);
  assert.equal(validateTicketUpdate({ role: 'admin' }).valid, false);
  const result = validateTicketUpdate({ status: 'Resolved', assigned_to: 'agent@example.com' });
  assert.equal(result.valid, true);
  assert.equal(result.value.status, 'Resolved');
});

test('pagination applies defaults, caps limits, and reports navigation', () => {
  assert.deepEqual(parsePagination({}), { page: 1, limit: 10, offset: 0 });
  assert.deepEqual(parsePagination({ page: '3', limit: '500' }), { page: 3, limit: 50, offset: 100 });
  assert.deepEqual(paginationMetadata(21, 2, 10), {
    page: 2, limit: 10, total: 21, pages: 3, hasPreviousPage: true, hasNextPage: true
  });
});

test('CSV output escapes delimiters and neutralizes spreadsheet formulas', () => {
  assert.equal(escapeCsvCell('Hello, "team"'), '"Hello, ""team"""');
  assert.equal(escapeCsvCell('=1+1'), '"\'=1+1"');
  assert.equal(escapeCsvCell('  @SUM(A1:A2)'), '"\'  @SUM(A1:A2)"');
  assert.equal(
    toCsv([{ id: 4, title: 'Printer issue' }], ['id', 'title']),
    '"id","title"\r\n"4","Printer issue"\r\n'
  );
});

test('SLA deadlines match priority targets and overdue excludes completed tickets', () => {
  const start = new Date('2026-01-01T00:00:00.000Z');
  for (const [priority, hours] of Object.entries(SLA_HOURS)) {
    assert.equal(new Date(calculateDueAt(priority, start)).getTime() - start.getTime(), hours * 3600000);
  }
  assert.throws(() => calculateDueAt('Critical'), RangeError);
  assert.throws(() => calculateDueAt('High', 'not-a-date'), TypeError);
  const now = new Date('2026-01-02T00:00:00.000Z');
  assert.equal(isOverdue({ status: 'Resolved', due_at: '2026-01-01T00:00:00.000Z' }, now), false);
  assert.equal(isOverdue({ status: 'Open', due_at: '2026-01-01T00:00:00.000Z' }, now), true);
});
