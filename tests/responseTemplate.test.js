const test = require('node:test');
const assert = require('node:assert/strict');
const { renderTemplate } = require('../src/responseTemplate');
test('renders nested placeholders and reports missing values', () => {
  const result = renderTemplate('Hello {{user.name}}, ticket {{ticket.id}}', { user: { name: 'Priya' } });
  assert.equal(result.text, 'Hello Priya, ticket ');
  assert.deepEqual(result.missing, ['ticket.id']);
});
test('strict mode rejects unresolved placeholders', () => {
  assert.throws(() => renderTemplate('Hi {{name}}', {}, { strict: true }), /Missing template values/);
});