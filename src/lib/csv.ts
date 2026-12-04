// CSV export for admin lists and reports (ADM-22, TESTING.md J18). Imported only by admin code.
//
// - A byte-order mark, so Excel opens the file as UTF-8 (names such as "Wanjirũ" survive).
// - Numbers stay numbers, without separators. Callers convert money from minor units to shillings,
//   so a spreadsheet can sum the column.
// - Text that a spreadsheet would run as a formula (=, +, -, @, tab, carriage return) is prefixed
//   with an apostrophe (OWASP "CSV injection"). Customer names and messages are untrusted input.

export type CsvValue = string | number | bigint | boolean | null | undefined;

const BOM = "\uFEFF";
const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;

function cell(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new RangeError(`CSV cell is not a finite number: ${value}`);
    return String(value);
  }
  if (typeof value === "bigint" || typeof value === "boolean") return String(value);
  const text = FORMULA_START.test(value) ? `'${value}` : value;
  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** A complete CSV document: BOM, header row, data rows, CRLF line endings (RFC 4180). */
export function toCsv(header: readonly string[], rows: readonly (readonly CsvValue[])[]): string {
  const lines = [header, ...rows].map((row) => row.map(cell).join(","));
  return `${BOM}${lines.join("\r\n")}\r\n`;
}

/** "orders-2026-12-04.csv": a safe file name from a label and an EAT day key. */
export function csvFileName(label: string, day: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${slug || "export"}-${day}.csv`;
}

/** Saves a CSV document through the browser's download. */
export function downloadCsv(fileName: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  // Revoked on the next task: some browsers start the download after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
