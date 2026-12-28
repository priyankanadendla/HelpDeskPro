const FORMULA_PREFIX = /^[\u0000-\u0020]*[=+@-]/;

function escapeCsvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (FORMULA_PREFIX.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(rows, columns) {
  if (!Array.isArray(rows) || !Array.isArray(columns) || columns.length === 0) {
    throw new TypeError('Rows and a non-empty column list are required.');
  }

  const header = columns.map(escapeCsvCell).join(',');
  const records = rows.map((row) =>
    columns.map((column) => escapeCsvCell(row[column])).join(',')
  );
  return [header, ...records].join('\r\n') + '\r\n';
}

module.exports = { escapeCsvCell, toCsv };
