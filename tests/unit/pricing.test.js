import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { parsePageRange, calculateQuote } from "../../src/lib/printing.js";

describe("Printing Price Quote Engine", () => {
  const samplePricing = [
    { color_mode: "BW", duplex: "SINGLE", price_per_unit: 2.0 },
    { color_mode: "BW", duplex: "DOUBLE", price_per_unit: 3.0 },
    { color_mode: "COLOR", duplex: "SINGLE", price_per_unit: 10.0 },
    { color_mode: "COLOR", duplex: "DOUBLE", price_per_unit: 18.0 },
  ];

  test("calculates single-sided black-and-white print", () => {
    const quote = calculateQuote(
      samplePricing,
      { orientation: "PORTRAIT", colorMode: "BW", duplex: "SINGLE", copies: 2, pageRange: "ALL" },
      10,
    );

    assert.equal(quote.printablePages, 10);
    assert.equal(quote.units, 10);
    assert.equal(quote.unitPrice, 2.0);
    assert.equal(quote.subtotal, 20.0);
    assert.equal(quote.total, 40.0); // 10 pages * 2 copies * 2.00
  });

  test("calculates double-sided color print with odd page count", () => {
    const quote = calculateQuote(
      samplePricing,
      { orientation: "PORTRAIT", colorMode: "COLOR", duplex: "DOUBLE", copies: 1, pageRange: "ALL" },
      5,
    );

    assert.equal(quote.printablePages, 5);
    assert.equal(quote.units, 3); // ceil(5 / 2) = 3 sheets
    assert.equal(quote.unitPrice, 18.0);
    assert.equal(quote.total, 54.0); // 3 sheets * 18.00
  });

  test("parses custom page range correctly", () => {
    assert.equal(parsePageRange("1, 3, 5-7", 10), 5); // 1, 3, 5, 6, 7 = 5 pages
    assert.equal(parsePageRange("2-4", 10), 3); // 2, 3, 4 = 3 pages
    assert.equal(parsePageRange("ALL", 20), 20);
    assert.equal(parsePageRange("", 15), 15);
  });

  test("handles page range boundary checks safely", () => {
    // Page requested beyond document page count should be skipped
    assert.equal(parsePageRange("8-15", 10), 3); // 8, 9, 10 = 3 pages
    // Duplicate pages in range should only be counted once
    assert.equal(parsePageRange("1, 1, 2, 2, 1-2", 5), 2);
  });

  test("throws error when range produces 0 printable pages", () => {
    assert.throws(() => parsePageRange("50-60", 10), /No valid pages/);
  });
});
