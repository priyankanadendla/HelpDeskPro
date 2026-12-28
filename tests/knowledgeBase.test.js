const test = require('node:test');
const assert = require('node:assert/strict');
const { ARTICLES, searchArticles } = require('../src/knowledgeBase');

test('knowledge base returns published articles and filters by category and text', () => {
  assert.ok(ARTICLES.length >= 5);
  assert.equal(searchArticles({ category: 'network' }).length, 1);
  assert.equal(searchArticles({ q: 'manager approval' }).length, 1);
  assert.equal(searchArticles({ q: 'no matching phrase' }).length, 0);
});
