function normalizeText(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
}
function similarity(left, right) {
  const a = new Set(normalizeText(left)), b = new Set(normalizeText(right));
  if (!a.size && !b.size) return 1;
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  return intersection / (a.size + b.size - intersection);
}
function findPossibleDuplicates(candidate, tickets = [], threshold = 0.35) {
  if (!candidate || !Array.isArray(tickets)) return [];
  const rawThreshold = Number(threshold);
  const limit = Number.isFinite(rawThreshold) ? Math.max(0, Math.min(1, rawThreshold)) : 0.35;
  return tickets.map((ticket) => ({
    ticket,
    score: similarity(String(candidate.title || '') + ' ' + String(candidate.description || ''),
      String(ticket.title || '') + ' ' + String(ticket.description || ''))
  })).filter((item) => item.score >= limit)
    .sort((a, b) => b.score - a.score || Number(a.ticket.id) - Number(b.ticket.id));
}
module.exports = { normalizeText, similarity, findPossibleDuplicates };