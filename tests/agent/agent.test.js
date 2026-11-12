import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { agentGuard } from "../../src/lib/agent.server.js";
import { WindowsSumatraAdapter, MockPrintAdapter } from "../../print-agent/adapters.js";

describe("Windows Print Agent & Hardware Adapters", () => {
  test("agentGuard authenticates correct bearer token", () => {
    process.env.PRINT_AGENT_TOKEN = "super_secret_agent_key_abc123";

    const validReq = new Request("http://localhost:8080/api/public/agent/claim", {
      headers: { Authorization: "Bearer super_secret_agent_key_abc123" },
    });
    assert.equal(agentGuard(validReq).ok, true);

    const invalidReq = new Request("http://localhost:8080/api/public/agent/claim", {
      headers: { Authorization: "Bearer wrong_agent_token" },
    });
    assert.equal(agentGuard(invalidReq).ok, false);

    const missingReq = new Request("http://localhost:8080/api/public/agent/claim");
    assert.equal(agentGuard(missingReq).ok, false);
  });

  test("WindowsSumatraAdapter constructs correct spooler settings flags", () => {
    const adapter = new WindowsSumatraAdapter({
      sumatraPath: "C:/Program Files/SumatraPDF/SumatraPDF.exe",
      printerName: "Counter HP LaserJet Pro",
    });

    const settingsDoubleColor = adapter.buildSettings({
      duplex: "DOUBLE",
      colorMode: "COLOR",
      orientation: "PORTRAIT",
      copies: 3,
      pageRange: "ALL",
    });

    assert.equal(settingsDoubleColor, "duplexlong,color,portrait,3x");

    const settingsSingleBW = adapter.buildSettings({
      duplex: "SINGLE",
      colorMode: "BW",
      orientation: "LANDSCAPE",
      copies: 1,
      pageRange: "ALL",
    });

    assert.equal(settingsSingleBW, "simplex,monochrome,landscape");
  });

  test("MockPrintAdapter completes simulated printing job successfully", async () => {
    const mock = new MockPrintAdapter(0.05); // 50ms fast mock for tests
    const result = await mock.printJob("test-doc.pdf", {
      colorMode: "BW",
      duplex: "SINGLE",
      copies: 1,
      orientation: "PORTRAIT",
    });

    assert.equal(result.success, true);
  });

  test("validates PDF magic header bytes", () => {
    const validPdfBuffer = Buffer.from("%PDF-1.7\n%some content...");
    const header = validPdfBuffer.subarray(0, 5).toString("utf-8");
    assert.equal(header, "%PDF-");

    const corruptBuffer = Buffer.from("<html><body>Error 404</body></html>");
    const badHeader = corruptBuffer.subarray(0, 5).toString("utf-8");
    assert.notEqual(badHeader, "%PDF-");
  });
});
