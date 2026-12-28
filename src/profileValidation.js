const NAME_MIN = 2;
const NAME_MAX = 80;
function validateProfile(input = {}) {
  const errors = {};
  const keys = Object.keys(input);
  if (keys.some((key) => key !== 'name')) errors.fields = 'Only the name field can be updated.';
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < NAME_MIN || name.length > NAME_MAX) errors.name = `Name must contain between ${NAME_MIN} and ${NAME_MAX} characters.`;
  return { valid: keys.length === 1 && Object.keys(errors).length === 0, errors, value: { name } };
}
module.exports = { validateProfile };
