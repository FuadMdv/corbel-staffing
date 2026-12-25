export type PayrollRow = { worker: string; regularMinutes: number; overtimeMinutes: number };

const hours = (minutes: number) => (minutes / 60).toFixed(2);
// A leading =, +, - or @ would run as a formula when the file is opened in a spreadsheet.
const cell = (text: string) => `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;

/** The file a payroll service imports: approved hours for one week. */
export const payrollCsv = (rows: PayrollRow[]) =>
  ["Worker,Regular hours,Overtime hours", ...rows.map((r) => [cell(r.worker), hours(r.regularMinutes), hours(r.overtimeMinutes)].join(","))].join("\r\n");
