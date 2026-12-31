import { describe, expect, it } from "vitest";
import { allowRequest, requiredEmail, requiredPhone, safeHttpsUrl } from "../src/security";

describe("request security", () => {
  it("accepts a normal customer email and rejects junk", () => {
    expect(requiredEmail("Maya.Ellison@Example.com")).toBe("maya.ellison@example.com");
    expect(() => requiredEmail("not-an-email")).toThrow(/valid email/);
  });

  it("accepts a US phone number", () => {
    expect(requiredPhone("206-555-0142")).toBe("206-555-0142");
    expect(() => requiredPhone("abc")).toThrow(/phone/);
  });

  it("allows only https review links", () => {
    expect(safeHttpsUrl("https://search.google.com/local/writereview?placeid=demo", "https://fallback.example")).toContain("https://");
    expect(() => safeHttpsUrl("http://evil.example", "https://fallback.example")).toThrow(/https/);
  });

  it("rate limits a noisy client", () => {
    const key = `test-${crypto.randomUUID()}`;
    expect(allowRequest(key, 2, 60_000, 1_000)).toBe(true);
    expect(allowRequest(key, 2, 60_000, 1_100)).toBe(true);
    expect(allowRequest(key, 2, 60_000, 1_200)).toBe(false);
  });
});
