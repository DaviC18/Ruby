import { describe, expect, it } from "vitest";
import { safeEqual } from "./constant-time";

describe("safeEqual", () => {
	it("returns true for equal strings", () => {
		expect(safeEqual("verify-token", "verify-token")).toBe(true);
	});

	it("returns false for different strings", () => {
		expect(safeEqual("verify-token", "verify-tokem")).toBe(false);
	});

	it("returns false for different lengths without throwing", () => {
		expect(safeEqual("short", "a-much-longer-secret")).toBe(false);
	});
});
