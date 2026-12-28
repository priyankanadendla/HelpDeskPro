function canManageComment(user, comment) {
  if (!user || !comment) return false;
  return ['admin', 'agent'].includes(user.role) || Number(user.id) === Number(comment.user_id);
}
module.exports = { canManageComment };
