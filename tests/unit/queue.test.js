import { test, describe } from "node:test";
import assert from "node:assert/strict";

describe("Print Queue Lifecycle & State Transitions", () => {
  const VALID_TRANSITIONS = {
    DRAFT: ["UPLOADED", "PAYMENT_PENDING", "CANCELLED"],
    UPLOADED: ["PAYMENT_PENDING", "CANCELLED"],
    PAYMENT_PENDING: ["PAID", "PAYMENT_FAILED", "PAYMENT_EXPIRED", "CANCELLED"],
    PAID: ["QUEUED"],
    QUEUED: ["PROCESSING", "CANCELLED"],
    PROCESSING: ["PRINTING", "FAILED", "OUTCOME_UNKNOWN"],
    PRINTING: ["COMPLETED", "FAILED", "OUTCOME_UNKNOWN"],
    FAILED: ["QUEUED", "CANCELLED"], // Retryable
    COMPLETED: [], // Terminal state
    CANCELLED: [], // Terminal state
    OUTCOME_UNKNOWN: ["COMPLETED", "FAILED", "QUEUED"], // Admin reconciliation
  };

  function canTransition(from, to) {
    return VALID_TRANSITIONS[from]?.includes(to) ?? false;
  }

  test("allows legitimate forward progression", () => {
    assert.equal(canTransition("PAYMENT_PENDING", "PAID"), true);
    assert.equal(canTransition("PAID", "QUEUED"), true);
    assert.equal(canTransition("QUEUED", "PROCESSING"), true);
    assert.equal(canTransition("PROCESSING", "PRINTING"), true);
    assert.equal(canTransition("PRINTING", "COMPLETED"), true);
  });

  test("prevents illegal skipping and backwards transitions", () => {
    // Cannot jump from PAYMENT_PENDING directly to COMPLETED without printing
    assert.equal(canTransition("PAYMENT_PENDING", "COMPLETED"), false);
    // Cannot move from COMPLETED back to PROCESSING
    assert.equal(canTransition("COMPLETED", "PROCESSING"), false);
    // Cannot print an unpaid draft
    assert.equal(canTransition("DRAFT", "PRINTING"), false);
  });

  test("allows retry from FAILED state back to QUEUED", () => {
    assert.equal(canTransition("FAILED", "QUEUED"), true);
  });

  test("supports uncertain outcome reconciliation", () => {
    assert.equal(canTransition("PRINTING", "OUTCOME_UNKNOWN"), true);
    assert.equal(canTransition("OUTCOME_UNKNOWN", "COMPLETED"), true);
  });
});
