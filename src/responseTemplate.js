function renderTemplate(template, values = {}, options = {}) {
  if (typeof template !== 'string') throw new TypeError('Template must be text.');
  const strict = options.strict === true;
  const missing = [];
  const output = template.replace(/\{\{\s*([a-zA-Z][a-zA-Z0-9_.]*)\s*\}\}/g, (_, path) => {
    const value = path.split('.').reduce((current, key) => current == null ? undefined : current[key], values);
    if (value === undefined || value === null) { missing.push(path); return ''; }
    return String(value);
  });
  if (strict && missing.length) throw new Error('Missing template values: ' + [...new Set(missing)].join(', '));
  return { text: output, missing: [...new Set(missing)] };
}
module.exports = { renderTemplate };