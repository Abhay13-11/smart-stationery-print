#!/usr/bin/env node
/**
 * SmartPrint print agent.
 *
 * Runs on the counter PC connected to the printer. It:
 *   1. checks in with the backend (heartbeat) so staff see the printer online
 *   2. claims the next paid job in strict FIFO order
 *   3. downloads the PDF through a short-lived signed link
 *   4. validates the PDF magic header and file integrity
 *   5. prints it through SumatraPDF or configured adapter
 *   6. reports PRINTING / COMPLETED / FAILED back
 *
 * Usage:
 *   node print-agent/index.js             # Normal polling daemon
 *   node print-agent/index.js --diagnose  # Run full system diagnostics
 *   node print-agent/index.js --printers  # List Windows installed printers
 */
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { config } from "./config.js";
import { log } from "./logger.js";
import { MockPrintAdapter, WindowsSumatraAdapter, CupsAdapter } from "./adapters.js";
import { runDiagnostics, getInstalledPrinters } from "./diagnostics.js";

let running = true;
let printerId = null;

async function api(path, body) {
  const response = await fetch(`${config.baseUrl}/api/public/agent/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.token}` },
    body: JSON.stringify(body ?? {}),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`${path} failed: ${response.status} ${text}`);
  }
  return response.json();
}

function makeAdapter(mode) {
  if (mode !== "REAL") return new MockPrintAdapter(config.mockPrintSeconds);
  if (process.platform === "win32") {
    return new WindowsSumatraAdapter({ sumatraPath: config.sumatraPath, printerName: config.printerName });
  }
  return new CupsAdapter(config.printerName);
}

async function downloadPdf(url, orderNumber) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`download failed: ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());

  // PDF Magic Bytes validation
  if (buffer.length < 100) {
    throw new Error("Downloaded document appears empty or truncated.");
  }
  const header = buffer.subarray(0, 5).toString("utf-8");
  if (header !== "%PDF-") {
    throw new Error("Downloaded file is not a valid PDF document (magic bytes mismatch).");
  }

  const dir = mkdtempSync(join(tmpdir(), "smartprint-"));
  const file = join(dir, `${orderNumber}.pdf`);
  writeFileSync(file, buffer);
  return { file, dir };
}

async function handleJob(job, adapter) {
  log(`Claimed ${job.orderNumber}`, job.settings);
  await api("status", { queueId: job.queueId, status: "PRINTING" }).catch((e) =>
    log(`Status update warning: ${e.message}`),
  );

  let downloaded = null;
  try {
    downloaded = await downloadPdf(job.downloadUrl, job.orderNumber);

    let lastError = "Print failed";
    for (let attempt = 1; attempt <= config.maxAttempts; attempt += 1) {
      const result = await adapter.printJob(downloaded.file, job.settings);
      if (result.success) {
        await api("status", { queueId: job.queueId, status: "COMPLETED" });
        log(`Successfully printed ${job.orderNumber}`);
        return;
      }
      lastError = result.error ?? lastError;
      log(`Attempt ${attempt}/${config.maxAttempts} failed for ${job.orderNumber}: ${lastError}`);
      if (attempt < config.maxAttempts) {
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
    await api("status", { queueId: job.queueId, status: "FAILED", error: lastError });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown printing error";
    log(`Job ${job.orderNumber} error: ${message}`);
    await api("status", { queueId: job.queueId, status: "FAILED", error: message }).catch(() => undefined);
  } finally {
    if (downloaded) {
      try {
        rmSync(downloaded.dir, { recursive: true, force: true });
      } catch {
        // Ignored
      }
    }
  }
}

async function tick() {
  let mode = config.fallbackMode;
  let paused = false;

  try {
    const heartbeat = await api("heartbeat", {
      printerName: config.printerName || undefined,
      status: "ONLINE",
    });
    printerId = heartbeat.printerId;
    mode = heartbeat.mode;
    paused = heartbeat.queuePaused;
  } catch (error) {
    log(`Heartbeat failed (will retry next tick): ${error.message}`);
    return;
  }

  if (paused) return;

  try {
    const { job } = await api("claim", { printerId });
    if (!job) return;
    await handleJob(job, makeAdapter(mode));
  } catch (error) {
    log(`Claim failed: ${error.message}`);
  }
}

async function main() {
  const args = process.argv.slice(2);

  if (args.includes("--diagnose") || args.includes("-d")) {
    await runDiagnostics();
    process.exit(0);
  }

  if (args.includes("--printers") || args.includes("-p")) {
    console.log("Installed Windows Printers:");
    const list = getInstalledPrinters();
    console.table(list);
    process.exit(0);
  }

  if (!config.token) {
    log("ERROR: PRINT_AGENT_TOKEN is not configured in .env or environment.");
    log("Run `node print-agent/index.js --diagnose` for troubleshooting.");
    process.exit(1);
  }

  log(`SmartPrint Windows Print Agent started.`);
  log(`Target backend: ${config.baseUrl}`);
  log(`Printer: ${config.printerName || "(Default system printer)"}`);
  log(`Poll interval: ${config.pollIntervalMs} ms`);

  while (running) {
    await tick();
    await new Promise((resolve) => setTimeout(resolve, config.pollIntervalMs));
  }
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    running = false;
    log("Agent stopping, notifying backend that printer is offline…");
    api("heartbeat", { status: "OFFLINE" })
      .catch(() => undefined)
      .finally(() => {
        log("Agent stopped cleanly.");
        process.exit(0);
      });
  });
}

main().catch((err) => {
  log(`Fatal agent error: ${err.message}`);
  process.exit(1);
});
