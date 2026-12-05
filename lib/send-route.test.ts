import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/[action]/route";

const smtp = vi.hoisted(() => ({ sendMail: vi.fn(), close: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("nodemailer", () => ({ default: { createTransport: vi.fn(() => smtp) } }));

function send(payload: object) {
  return POST(new Request("http://localhost/api/test-send", { method: "POST", body: JSON.stringify(payload) }), {
    params: Promise.resolve({ action: "test-send" }),
  });
}
const message = { subject: "Demo", body: "Sample text", to: "someone@example.org", cc: "someone@example.org", bcc: "someone@example.org" };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("test send route", () => {
  it("returns a test log without calling SMTP in dry run", async () => {
    vi.stubEnv("SEND_MODE", "dry-run");
    vi.stubEnv("TEST_RECIPIENT", "");
    const response = await send(message);
    expect(await response.json()).toMatchObject({ status: "sent (test)", mode: "dry-run" });
    expect(smtp.sendMail).not.toHaveBeenCalled();
  });

  it("requires the token and fixes the envelope and visible recipient", async () => {
    for (const [key, value] of Object.entries({
      SEND_MODE: "smtp", TEST_RECIPIENT: "self@example.org", SMTP_USER: "self@example.org",
      TEST_SEND_TOKEN: "sample-token", SMTP_HOST: "mail.example.org", SMTP_PASS: "sample-pass",
    })) vi.stubEnv(key, value);
    expect((await send(message)).status).toBe(403);
    expect(smtp.sendMail).not.toHaveBeenCalled();
    expect((await send({ ...message, token: "sample-token" })).status).toBe(200);
    expect(smtp.sendMail).toHaveBeenCalledExactlyOnceWith({
      from: "self@example.org", to: "self@example.org",
      envelope: { from: "self@example.org", to: ["self@example.org"] },
      subject: message.subject, text: message.body,
    });
  });
});
