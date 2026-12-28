function validatePasswordChange(input = {}) {
  const errors = {};
  const currentPassword = typeof input.currentPassword === 'string' ? input.currentPassword : '';
  const newPassword = typeof input.newPassword === 'string' ? input.newPassword : '';
  if (currentPassword.length < 1 || currentPassword.length > 128) errors.currentPassword = 'Enter your current password.';
  if (newPassword.length < 10 || newPassword.length > 128) errors.newPassword = 'New password must contain between 10 and 128 characters.';
  if (currentPassword && newPassword && currentPassword === newPassword) errors.newPassword = 'Choose a password different from the current one.';
  if (Object.keys(input).some((key) => !['currentPassword', 'newPassword'].includes(key))) errors.fields = 'Unsupported password fields were provided.';
  return { valid: Object.keys(errors).length === 0, errors, value: { currentPassword, newPassword } };
}
module.exports = { validatePasswordChange };
