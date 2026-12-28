const FORMULA_PREFIX = /^[\s\u0000-\u001f]*[=+@-]/;
function safeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (FORMULA_PREFIX.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
function toCsv(rows, columns) {
  if (!Array.isArray(rows) || !Array.isArray(columns) || !columns.length) throw new TypeError('Rows and columns are required.');
  const header = columns.map((column) => safeCsvCell(column.label || column.key)).join(',');
  const body = rows.map((row) => columns.map((column) => safeCsvCell(row && row[column.key])).join(','));
  return [header, ...body].join('\r\n');
}
module.exports = { FORMULA_PREFIX, safeCsvCell, toCsv };