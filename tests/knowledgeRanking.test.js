const test = require('node:test');
const assert = require('node:assert/strict');
const { rankArticles, rankArticle } = require('../src/knowledgeRanking');
test('weights title matches above body-only matches', () => {
  assert.ok(rankArticle('VPN access', { title: 'VPN access', body: '' }) > rankArticle('VPN access', { title: 'Other', body: 'VPN access' }));
});
test('returns only relevant articles in deterministic order', () => {
  const result = rankArticles('password reset', [{ id: 2, title: 'Password reset' }, { id: 1, title: 'Password reset' }, { id: 3, title: 'Printer setup' }]);
  assert.deepEqual(result.map((item) => item.article.id), [1, 2]);
});