/**
 * SmartPrint local print agent — configuration.
 *
 * Copy .env.example to .env (or set these variables in the shell) on the PC
 * that is physically connected to the printer.
 */
export const config = {
  /** Base URL of the SmartPrint web app (no trailing slash). */
  baseUrl: process.env.SMARTPRINT_URL ?? "http://localhost:8080",
  /** Shared secret. Must equal the PRINT_AGENT_TOKEN stored in the backend. */
  token: process.env.PRINT_AGENT_TOKEN ?? "",
  /** How often to check in and ask for the next job (ms). */
  pollIntervalMs: Number(process.env.POLL_INTERVAL_MS ?? 4000),
  /** Windows printer name as shown in "Printers & scanners". Empty = default printer. */
  printerName: process.env.PRINTER_NAME ?? "",
  /** Path to SumatraPDF.exe (used by the Windows adapter). */
  sumatraPath: process.env.SUMATRA_PATH ?? "C:/Program Files/SumatraPDF/SumatraPDF.exe",
  /** MOCK is decided by the server, but this is the local fallback. */
  fallbackMode: process.env.PRINTER_MODE ?? "MOCK",
  /** Seconds the mock printer pretends to print for. */
  mockPrintSeconds: Number(process.env.MOCK_PRINT_SECONDS ?? 6),
  /** Attempts per job before it is reported as FAILED. */
  maxAttempts: Number(process.env.MAX_ATTEMPTS ?? 2),
};
