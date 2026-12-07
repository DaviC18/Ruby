import { describe, expect, it } from "vitest";
import {
	TestNetworkEgressError,
	takeBlockedEgressAttempts,
} from "./network-guard";

describe("test network guard", () => {
	it("blocks non-loopback egress in tests", async () => {
		await expect(fetch("https://graph.facebook.com/")).rejects.toBeInstanceOf(
			TestNetworkEgressError,
		);
		// Drain the deliberate block so the exit check does not fail this file.
		expect(takeBlockedEgressAttempts()).toEqual(["graph.facebook.com"]);
	});
});
