const HANDLE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{1,38}$/;
function extractMentions(text) {
  if (typeof text !== 'string' || !text) return [];
  const matches = text.match(/(^|[^a-zA-Z0-9_])@([a-zA-Z0-9][a-zA-Z0-9_-]{1,38})/g) || [];
  const handles = matches.map((match) => match.slice(match.lastIndexOf('@') + 1));
  return [...new Set(handles.filter((handle) => HANDLE.test(handle)).map((handle) => handle.toLowerCase()))];
}
function resolveMentionRecipients(text, users = []) {
  const handles = new Set(extractMentions(text));
  return users.filter((user) => user && typeof user.username === 'string' && handles.has(user.username.toLowerCase()));
}
module.exports = { extractMentions, resolveMentionRecipients };