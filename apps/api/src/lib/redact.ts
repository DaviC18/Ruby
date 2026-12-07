const SENSITIVE_QUERY_KEY = /(token|secret|key|signature|password)$/i;
const SENSITIVE_QUERY_NAMES = new Set(["code", "state"]);
const QUERY_PARAM = /([?&])([^=&\s#?]+)=([^&\s#]*)/g;
const REDACTED = encodeURIComponent("[Redacted]");

function isSensitiveQueryName(rawName: string): boolean {
	let name = rawName;
	try {
		name = decodeURIComponent(rawName);
	} catch {
		// Malformed name: judge it as it came.
	}
	return SENSITIVE_QUERY_KEY.test(name) || SENSITIVE_QUERY_NAMES.has(name);
}

/**
 * Masks sensitive query string values (webhook verify tokens, OAuth `code`
 * and `state`, etc.) in URLs or log messages. Works on the raw text, without
 * `new URL`, so it never throws on malformed paths.
 */
export function redactSensitiveQuery(text: string): string {
	if (!text.includes("?")) {
		return text;
	}
	return text.replace(QUERY_PARAM, (match, separator: string, name: string) =>
		isSensitiveQueryName(name) ? `${separator}${name}=${REDACTED}` : match,
	);
}
