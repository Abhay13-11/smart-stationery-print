// Shared, framework-free business rules. Used by BOTH the client (for live
// previews) and the server (as the authoritative calculation).

export type ColorMode = "BW" | "COLOR";
export type Duplex = "SINGLE" | "DOUBLE";
export type Orientation = "PORTRAIT" | "LANDSCAPE";

export type PrintOptions = {
  orientation: Orientation;
  colorMode: ColorMode;
  duplex: Duplex;
  copies: number;
  pageRange: string; // "ALL" or e.g. "1-5, 8, 10-12"
};

export type PriceRow = { color_mode: ColorMode; duplex: Duplex; price_per_unit: number };

export const ORDER_STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  PAYMENT_PENDING: "Payment processing",
  PAYMENT_FAILED: "Payment failed",
  PAYMENT_EXPIRED: "Payment expired",
  PAID: "Payment successful",
  QUEUED: "Queued",
  PROCESSING: "Sent to printer",
  PRINTING: "Printing",
  COMPLETED: "Completed",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};

/** Parses "1-5, 8, 10-12" into a sorted unique list of page numbers. */
export function parsePageRange(range: string, pageCount: number): number[] {
  const trimmed = (range ?? "").trim();
  if (!trimmed || trimmed.toUpperCase() === "ALL") {
    return Array.from({ length: pageCount }, (_, i) => i + 1);
  }
  if (!/^[0-9,\-\s]+$/.test(trimmed)) throw new Error("Page range can only contain numbers, commas and dashes.");

  const pages = new Set<number>();
  for (const part of trimmed.split(",")) {
    const chunk = part.trim();
    if (!chunk) continue;
    const match = chunk.match(/^(\d+)\s*-\s*(\d+)$/);
    if (match) {
      const start = Number(match[1]);
      const end = Number(match[2]);
      if (start < 1 || end < 1) throw new Error("Page numbers start at 1.");
      if (start > end) throw new Error(`Invalid range "${chunk}" — start page is after end page.`);
      if (end > pageCount) throw new Error(`Your document has only ${pageCount} pages.`);
      for (let p = start; p <= end; p++) pages.add(p);
      continue;
    }
    if (/^\d+$/.test(chunk)) {
      const page = Number(chunk);
      if (page < 1) throw new Error("Page numbers start at 1.");
      if (page > pageCount) throw new Error(`Your document has only ${pageCount} pages.`);
      pages.add(page);
      continue;
    }
    throw new Error(`"${chunk}" is not a valid page or range.`);
  }
  if (pages.size === 0) throw new Error("Select at least one page.");
  return [...pages].sort((a, b) => a - b);
}

export function priceFor(rows: PriceRow[], colorMode: ColorMode, duplex: Duplex): number {
  const row = rows.find((r) => r.color_mode === colorMode && r.duplex === duplex);
  if (!row) throw new Error("Pricing is not configured for this combination.");
  return Number(row.price_per_unit);
}

export type Quote = {
  printablePages: number;
  billedUnits: number;
  unitPrice: number;
  copies: number;
  total: number;
};

/**
 * Double-sided is billed per SHEET (2 pages per sheet), single-sided per page.
 */
export function calculateQuote(
  rows: PriceRow[],
  options: PrintOptions,
  pageCount: number,
): Quote {
  const pages = parsePageRange(options.pageRange, pageCount).length;
  const unitPrice = priceFor(rows, options.colorMode, options.duplex);
  const billedUnits = options.duplex === "DOUBLE" ? Math.ceil(pages / 2) : pages;
  const total = Math.round(billedUnits * options.copies * unitPrice * 100) / 100;
  return { printablePages: pages, billedUnits, unitPrice, copies: options.copies, total };
}

export function formatMoney(amount: number, currency = "INR"): string {
  const symbol = currency === "INR" ? "₹" : "";
  const value = Number(amount ?? 0);
  return `${symbol}${Number.isInteger(value) ? value : value.toFixed(2)}`;
}

export function formatWait(seconds: number): string {
  if (seconds <= 0) return "Almost your turn";
  const minutes = Math.round(seconds / 60);
  if (minutes < 1) return "Less than a minute";
  return `~${minutes} minute${minutes === 1 ? "" : "s"}`;
}
