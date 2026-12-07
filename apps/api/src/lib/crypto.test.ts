import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "./crypto";

const KEY = Buffer.alloc(32, 7).toString("base64");
const OTHER_KEY = Buffer.alloc(32, 9).toString("base64");

describe("encryptSecret / decryptSecret", () => {
	it("round-trips a secret", () => {
		const blob = encryptSecret("EAAG-access-token", KEY);
		expect(blob).toMatch(/^v1\.[\w-]+\.[\w-]+\.[\w-]+$/);
		expect(decryptSecret(blob, KEY)).toBe("EAAG-access-token");
	});

	it("uses a fresh IV each time", () => {
		expect(encryptSecret("same", KEY)).not.toBe(encryptSecret("same", KEY));
	});

	it("rejects a tampered ciphertext", () => {
		const blob = encryptSecret("EAAG-access-token", KEY);
		const cut = blob.lastIndexOf(".") + 1;
		const swapped = blob[cut] === "A" ? "B" : "A";
		const tampered = blob.slice(0, cut) + swapped + blob.slice(cut + 1);
		expect(() => decryptSecret(tampered, KEY)).toThrow();
	});

	it("rejects a truncated auth tag", () => {
		const [version, iv, tag, ciphertext] = encryptSecret("EAAG", KEY).split(
			".",
		);
		const shortTag = Buffer.from(tag ?? "", "base64url")
			.subarray(0, 4)
			.toString("base64url");
		expect(() =>
			decryptSecret([version, iv, shortTag, ciphertext].join("."), KEY),
		).toThrow();
	});

	it("rejects an IV that is not 12 bytes", () => {
		const [version, , tag, ciphertext] = encryptSecret("EAAG", KEY).split(".");
		const iv = Buffer.alloc(16, 1).toString("base64url");
		expect(() =>
			decryptSecret([version, iv, tag, ciphertext].join("."), KEY),
		).toThrow();
	});

	it("rejects the wrong key", () => {
		const blob = encryptSecret("EAAG-access-token", KEY);
		expect(() => decryptSecret(blob, OTHER_KEY)).toThrow();
	});
});
