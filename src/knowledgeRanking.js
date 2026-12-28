function tokens(value) {
  return String(value || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((token) => token.length > 1);
}
function rankArticle(query, article) {
  const terms = [...new Set(tokens(query))];
  if (!terms.length || !article) return 0;
  const title = new Set(tokens(article.title)), body = new Set(tokens(article.body || article.content));
  let score = 0;
  for (const term of terms) { if (title.has(term)) score += 4; if (body.has(term)) score += 1; }
  const coverage = terms.filter((term) => title.has(term) || body.has(term)).length / terms.length;
  return Number((score * (0.5 + coverage / 2)).toFixed(4));
}
function rankArticles(query, articles = []) {
  if (!Array.isArray(articles)) throw new TypeError('Articles must be an array.');
  return articles.map((article) => ({ article, score: rankArticle(query, article) })).filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || Number(a.article.id) - Number(b.article.id));
}
module.exports = { tokens, rankArticle, rankArticles };