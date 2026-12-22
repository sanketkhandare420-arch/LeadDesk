/**
 * Escape one CSV cell.
 * Cells starting with = + - @ are prefixed with ' so Excel/Sheets never run them as formulas.
 */
export function csvCell(value) {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function csvRow(values) {
  return values.map(csvCell).join(',') + '\n';
}
