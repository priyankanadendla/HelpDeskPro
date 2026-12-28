const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function validateRegistration(input = {}) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = normalizeEmail(input.email);
  const password = typeof input.password === 'string' ? input.password : '';
  const errors = {};

  if (name.length < 2 || name.length > 80) {
    errors.name = 'Name must contain between 2 and 80 characters.';
  }
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (password.length < 8 || password.length > 128) {
    errors.password = 'Password must contain between 8 and 128 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: { name, email, password }
  };
}

function validateLogin(input = {}) {
  const email = normalizeEmail(input.email);
  const password = typeof input.password === 'string' ? input.password : '';
  const errors = {};

  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (!password || password.length > 128) {
    errors.password = 'Password is required and must be at most 128 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: { email, password }
  };
}

module.exports = { normalizeEmail, validateRegistration, validateLogin };
