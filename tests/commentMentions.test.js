const test = require('node:test');
const assert = require('node:assert/strict');
const { extractMentions, resolveMentionRecipients } = require('../src/commentMentions');
test('extracts unique valid handles without matching email addresses', () => {
  assert.deepEqual(extractMentions('Hi @Priya, ask @agent_2 and @priya; mail a@host.com'), ['priya', 'agent_2']);
});
test('resolves only users whose handles were mentioned', () => {
  const users = [{ username: 'priya' }, { username: 'other' }];
  assert.deepEqual(resolveMentionRecipients('@PRIYA please review', users), [users[0]]);
});