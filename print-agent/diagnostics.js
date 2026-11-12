import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { config } from "./config.js";
import { log } from "./logger.js";

/**
 * Enumerate installed printers on Windows via PowerShell
 */
export function getInstalledPrinters() {
  if (process.platform !== "win32") {
    return [{ name: "Default (Non-Windows platform)", isDefault: true, status: "Unknown" }];
  }

  try {
    const cmd = `powershell -NoProfile -Command "try { Get-Printer | Select-Object Name, Type, Shared | ConvertTo-Json -Compress } catch { Get-CimInstance Win32_Printer | Select-Object Name, Default, PrinterStatus, WorkOffline | ConvertTo-Json -Compress }"`;
    const output = execSync(cmd, { encoding: "utf8", timeout: 8000 }).trim();
    if (!output) return [];
    const parsed = JSON.parse(output);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list.map((p) => ({
      name: p.Name,
      isDefault: Boolean(p.Default),
      isOffline: Boolean(p.WorkOffline),
      status: p.WorkOffline ? "OFFLINE" : "READY",
    }));
  } catch {
    return [];
  }
}

/**
 * Full agent diagnostic check
 */
export async function runDiagnostics() {
  console.log("====================================================");
  console.log("  SMARTPRINT AGENT — HARDWARE & SYSTEM DIAGNOSTICS   ");
  console.log("====================================================\n");

  console.log("1. CONFIGURATION CHECK:");
  console.log(`   - Backend Base URL: ${config.baseUrl}`);
  console.log(`   - Agent Token Set:  ${config.token ? "YES (Configured)" : "NO (Missing PRINT_AGENT_TOKEN!)"}`);
  console.log(`   - Target Printer:   ${config.printerName || "(System Default Printer)"}`);
  console.log(`   - Fallback Mode:    ${config.fallbackMode}`);
  console.log(`   - Poll Interval:    ${config.pollIntervalMs} ms\n`);

  console.log("2. SUMATRAPDF SPOOLER CHECK:");
  if (process.platform === "win32") {
    const sumatraFound = existsSync(config.sumatraPath);
    console.log(`   - SumatraPDF Path: ${config.sumatraPath}`);
    console.log(`   - Exists on Disk:  ${sumatraFound ? "YES [OK]" : "NO [MISSING — Download from https://www.sumatrapdfreader.org/]"}`);
  } else {
    console.log("   - Non-Windows platform. CUPS lp tool will be used.\n");
  }

  console.log("\n3. INSTALLED PRINTERS DETECTED:");
  const printers = getInstalledPrinters();
  if (printers.length === 0) {
    console.log("   - [!] No installed printers were detected on this computer.");
  } else {
    for (const p of printers) {
      console.log(`   - [${p.isDefault ? "DEFAULT" : "PRINTER"}] ${p.name} (Status: ${p.status})`);
    }
  }

  console.log("\n4. BACKEND CONNECTIVITY CHECK:");
  if (!config.token) {
    console.log("   - [SKIPPED] Missing PRINT_AGENT_TOKEN. Please set PRINT_AGENT_TOKEN in .env.");
  } else {
    try {
      const res = await fetch(`${config.baseUrl}/api/public/agent/heartbeat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.token}`,
        },
        body: JSON.stringify({ status: "ONLINE", printerName: config.printerName || undefined }),
      });

      if (res.ok) {
        const body = await res.json();
        console.log("   - Backend connection: SUCCESS [200 OK]");
        console.log(`   - Registered Printer ID: ${body.printerId}`);
        console.log(`   - Server Printer Mode:   ${body.mode}`);
        console.log(`   - Queue Paused:          ${body.queuePaused}`);
      } else {
        console.log(`   - Backend connection: FAILED [HTTP ${res.status}] - ${await res.text()}`);
      }
    } catch (err) {
      console.log(`   - Backend connection: FAILED (${err.message})`);
    }
  }

  console.log("\n====================================================");
  console.log("  DIAGNOSTICS COMPLETE");
  console.log("====================================================\n");
}
