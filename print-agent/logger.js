import { appendFileSync } from "node:fs";

const LOG_FILE = process.env.AGENT_LOG_FILE ?? "print-agent.log";

export function log(message, extra) {
  const line = `[${new Date().toISOString()}] ${message}${extra ? ` ${JSON.stringify(extra)}` : ""}`;
  console.log(line);
  try {
    appendFileSync(LOG_FILE, `${line}\n`);
  } catch {
    /* logging must never crash the agent */
  }
}
