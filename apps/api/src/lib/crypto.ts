import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const VERSION = "v1";

function keyFrom(keyB64: string): Buffer {
	const key = Buffer.from(keyB64, "base64");
	if (key.length !== 32) {
		throw new Error("Encryption key must decode to 32 bytes");
	}
	return key;
}

/** Encrypts `plain` with AES-256-GCM as `"v1.<iv>.<tag>.<ciphertext>"` (base64url parts). */
export function encryptSecret(plain: string, keyB64: string): string {
	const iv = randomBytes(IV_BYTES);
	const cipher = createCipheriv(ALGORITHM, keyFrom(keyB64), iv);
	const ciphertext = Buffer.concat([
		cipher.update(plain, "utf8"),
		cipher.final(),
	]);
	const tag = cipher.getAuthTag();
	return [VERSION, iv, tag, ciphertext]
		.map((part) =>
			typeof part === "string" ? part : part.toString("base64url"),
		)
		.join(".");
}

/** Reverses `encryptSecret`; throws on a malformed or tampered blob or the wrong key. */
export function decryptSecret(blob: string, keyB64: string): string {
	const [version, iv, tag, ciphertext, ...extra] = blob.split(".");
	if (
		version !== VERSION ||
		iv === undefined ||
		tag === undefined ||
		ciphertext === undefined ||
		extra.length > 0
	) {
		throw new Error("Malformed encrypted secret");
	}
	const ivBytes = Buffer.from(iv, "base64url");
	const tagBytes = Buffer.from(tag, "base64url");
	// Node accepts GCM tags down to 4 bytes unless told otherwise; a truncated
	// tag would weaken the tamper check.
	if (ivBytes.length !== IV_BYTES || tagBytes.length !== TAG_BYTES) {
		throw new Error("Malformed encrypted secret");
	}
	const decipher = createDecipheriv(ALGORITHM, keyFrom(keyB64), ivBytes, {
		authTagLength: TAG_BYTES,
	});
	decipher.setAuthTag(tagBytes);
	return Buffer.concat([
		decipher.update(Buffer.from(ciphertext, "base64url")),
		decipher.final(),
	]).toString("utf8");
}
