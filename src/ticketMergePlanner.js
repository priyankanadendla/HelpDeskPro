function planTicketMerge(primary, duplicates = []) {
 if (!primary || primary.id == null) throw new TypeError('Primary ticket with an id is required.');
 if (!Array.isArray(duplicates)) throw new TypeError('Duplicates must be an array.');
 const seen = new Set([String(primary.id)]), mergeIds = [];
 for (const ticket of duplicates) { if (!ticket || ticket.id == null) continue; const id = String(ticket.id); if (!seen.has(id)) { seen.add(id); mergeIds.push(ticket.id); } }
 return { primaryId: primary.id, mergeIds, count: mergeIds.length, requiresConfirmation: mergeIds.length > 0 };
}
module.exports = { planTicketMerge };