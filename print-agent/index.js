#!/usr/bin/env node
/**
 * SmartPrint print agent.
 *
 * Runs on the counter PC connected to the printer. It:
 *   1. checks in with the backend (heartbeat) so staff see the printer online
 *   2. claims the next paid job in strict FIFO order
 *   3. downloads the PDF through a short-lived signed link
 *   4. prints it through a pluggable adapter (mock or real)
 *   5. reports PRINTING / COMPLETED / FAILED back
 *
 * Start it with:  PRINT_AGENT_TOKEN=... SMARTPRINT_URL=... node print-agent/index.js
 */
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { config } from "./config.js";
import { log } from "./logger.js";
import { MockPrintAdapter, WindowsSumatraAdapter, CupsAdapter } from "./adapters.js";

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
  const dir = mkdtempSync(join(tmpdir(), "smartprint-"));
  const file = join(dir, `${orderNumber}.pdf`);
  writeFileSync(file, buffer);
  return { file, dir };
}

async function handleJob(job, adapter) {
  log(`Claimed ${job.orderNumber}`, job.settings);
  await api("status", { queueId: job.queueId, status: "PRINTING" });

  let downloaded = null;
  try {
    downloaded = await downloadPdf(job.downloadUrl, job.orderNumber);

    let lastError = "Print failed";
    for (let attempt = 1; attempt <= config.maxAttempts; attempt += 1) {
      const result = await adapter.printJob(downloaded.file, job.settings);
      if (result.success) {
        await api("status", { queueId: job.queueId, status: "COMPLETED" });
        log(`Completed ${job.orderNumber}`);
        return;
      }
      lastError = result.error ?? lastError;
      log(`Attempt ${attempt} failed for ${job.orderNumber}: ${lastError}`);
    }
    await api("status", { queueId: job.queueId, status: "FAILED", error: lastError });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown printing error";
    log(`Job ${job.orderNumber} errored: ${message}`);
    await api("status", { queueId: job.queueId, status: "FAILED", error: message }).catch(() => undefined);
  } finally {
    if (downloaded) rmSync(downloaded.dir, { recursive: true, force: true });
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
    log(`Heartbeat failed (will retry): ${error.message}`);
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
  if (!config.token) {
    log("PRINT_AGENT_TOKEN is not set. Stopping.");
    process.exit(1);
  }
  log(`SmartPrint agent started against ${config.baseUrl}`);

  while (running) {
    await tick();
    await new Promise((resolve) => setTimeout(resolve, config.pollIntervalMs));
  }
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    running = false;
    log("Shutting down, reporting printer offline…");
    api("heartbeat", { status: "OFFLINE" })
      .catch(() => undefined)
      .finally(() => process.exit(0));
  });
}

main();
