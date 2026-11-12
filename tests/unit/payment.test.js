import { test, describe } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { verifyRazorpaySignature, verifyWebhookSignature } from "../../src/lib/payment.server.js";

describe("Payment Verification Security Tests", () => {
  const secret = "test_rzp_secret_key_12345";
  const orderId = "order_N123456789";
  const paymentId = "pay_P987654321";

  test("validates genuine Razorpay client signature", () => {
    const payload = `${orderId}|${paymentId}`;
    const validSignature = crypto.createHmac("sha256", secret).update(payload).digest("hex");

    const result = verifyRazorpaySignature(orderId, paymentId, validSignature, secret);
    assert.equal(result, true);
  });

  test("rejects tampered payment signature", () => {
    const fakeSignature = "d7a8fbb307d7809469ca933b02abe3fa1cf71234567890abcdef1234567890ab";
    const result = verifyRazorpaySignature(orderId, paymentId, fakeSignature, secret);
    assert.equal(result, false);
  });

  test("rejects mismatched secret", () => {
    const payload = `${orderId}|${paymentId}`;
    const signatureWithWrongSecret = crypto.createHmac("sha256", "wrong_secret").update(payload).digest("hex");

    const result = verifyRazorpaySignature(orderId, paymentId, signatureWithWrongSecret, secret);
    assert.equal(result, false);
  });

  test("validates genuine Razorpay webhook payload signature", () => {
    const webhookSecret = "webhook_secret_998877";
    const webhookRawBody = JSON.stringify({
      entity: "event",
      event: "payment.captured",
      payload: { payment: { entity: { id: paymentId, amount: 5000 } } },
    });

    const validWebhookSig = crypto.createHmac("sha256", webhookSecret).update(webhookRawBody).digest("hex");
    const result = verifyWebhookSignature(webhookRawBody, validWebhookSig, webhookSecret);
    assert.equal(result, true);
  });

  test("rejects tampered webhook payload body", () => {
    const webhookSecret = "webhook_secret_998877";
    const originalBody = '{"event":"payment.captured","amount":5000}';
    const tamperedBody = '{"event":"payment.captured","amount":100}';

    const sig = crypto.createHmac("sha256", webhookSecret).update(originalBody).digest("hex");
    const result = verifyWebhookSignature(tamperedBody, sig, webhookSecret);
    assert.equal(result, false);
  });
});
