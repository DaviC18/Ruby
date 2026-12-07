import { describe, expect, it } from "vitest";
import { redactSensitiveQuery } from "./redact";

describe("redactSensitiveQuery", () => {
	it("masks hub.verify_token and keeps hub.challenge", () => {
		const out = redactSensitiveQuery(
			"/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=abc&hub.challenge=1",
		);
		expect(out).toContain("hub.verify_token=%5BRedacted%5D");
		expect(out).toContain("hub.challenge=1");
		expect(out).toContain("hub.mode=subscribe");
		expect(out).not.toContain("abc");
	});

	it("masks OAuth code and state", () => {
		const out = redactSensitiveQuery("/cb?code=xyz&state=s1&page=2");
		expect(out).toBe("/cb?code=%5BRedacted%5D&state=%5BRedacted%5D&page=2");
	});

	it("leaves text without a query untouched", () => {
		expect(redactSensitiveQuery("/health")).toBe("/health");
	});
});
