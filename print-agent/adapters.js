/**
 * PrintAdapter interface
 * ----------------------
 *   printJob(filePath, settings) -> Promise<{ success: boolean, error?: string }>
 *
 * settings = { orientation, colorMode, duplex, copies, pageRange }
 *
 * Swap in a different adapter for CUPS/Linux, a network printer SDK, or a
 * different Windows helper without touching the rest of the agent.
 */
import { execFile } from "node:child_process";
import { log } from "./logger.js";

export class MockPrintAdapter {
  constructor(seconds) {
    this.seconds = seconds;
  }
  async printJob(filePath, settings) {
    log(`MOCK printing ${filePath} (${settings.copies} copy/copies, ${settings.colorMode})`);
    await new Promise((resolve) => setTimeout(resolve, this.seconds * 1000));
    return { success: true };
  }
}

/**
 * Windows adapter using SumatraPDF's silent print mode — the most reliable
 * free way to send a PDF with settings to the Windows print spooler.
 */
export class WindowsSumatraAdapter {
  constructor({ sumatraPath, printerName }) {
    this.sumatraPath = sumatraPath;
    this.printerName = printerName;
  }

  buildSettings(settings) {
    const parts = [];
    parts.push(settings.duplex === "DOUBLE" ? "duplexlong" : "simplex");
    parts.push(settings.colorMode === "COLOR" ? "color" : "monochrome");
    parts.push(settings.orientation === "LANDSCAPE" ? "landscape" : "portrait");
    if (settings.copies > 1) parts.push(`${settings.copies}x`);
    return parts.join(",");
  }

  async printJob(filePath, settings) {
    const args = [];
    if (this.printerName) args.push("-print-to", this.printerName);
    else args.push("-print-to-default");
    args.push("-print-settings", this.buildSettings(settings));
    if (settings.pageRange && settings.pageRange !== "ALL") {
      args.push("-page-range", settings.pageRange.replace(/\s/g, ""));
    }
    args.push("-silent", "-exit-when-done", filePath);

    return new Promise((resolve) => {
      execFile(this.sumatraPath, args, { timeout: 5 * 60 * 1000 }, (error) => {
        if (error) resolve({ success: false, error: error.message });
        else resolve({ success: true });
      });
    });
  }
}

/** CUPS (Linux/macOS) adapter — kept as an example of the pluggable interface. */
export class CupsAdapter {
  constructor(printerName) {
    this.printerName = printerName;
  }
  async printJob(filePath, settings) {
    const args = [];
    if (this.printerName) args.push("-d", this.printerName);
    args.push("-n", String(settings.copies));
    args.push("-o", settings.duplex === "DOUBLE" ? "sides=two-sided-long-edge" : "sides=one-sided");
    args.push("-o", settings.orientation === "LANDSCAPE" ? "landscape" : "portrait");
    args.push("-o", settings.colorMode === "COLOR" ? "ColorModel=RGB" : "ColorModel=Gray");
    if (settings.pageRange && settings.pageRange !== "ALL") {
      args.push("-o", `page-ranges=${settings.pageRange.replace(/\s/g, "")}`);
    }
    args.push(filePath);
    return new Promise((resolve) => {
      execFile("lp", args, (error) => {
        if (error) resolve({ success: false, error: error.message });
        else resolve({ success: true });
      });
    });
  }
}
