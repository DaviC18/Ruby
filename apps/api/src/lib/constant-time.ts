import { createHash, timingSafeEqual } from "node:crypto";

function digest(value: string): Buffer {
	return createHash("sha256").update(value, "utf8").digest();
}

/**
 * Compares two secrets in constant time. Both sides are hashed with SHA-256
 * (32 bytes) before `timingSafeEqual`, so the input length does not leak and
 * different lengths never throw.
 */
export function safeEqual(given: string, expected: string): boolean {
	if (typeof given !== "string" || typeof expected !== "string") {
		return false;
	}
	return timingSafeEqual(digest(given), digest(expected));
}
