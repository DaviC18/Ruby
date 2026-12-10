/**
 * Typed send error from the WhatsApp API (Graph API).
 *
 * Classifies the failure so the outbox can decide between:
 *   - sending again (retryable),
 *   - failing for good (permanent),
 *   - marking it as uncertain (unknown).
 */
export type WhatsAppSendErrorKind = "permanent" | "retryable" | "uncertain";

export class WhatsAppSendError extends Error {
	readonly kind: WhatsAppSendErrorKind;
	readonly httpStatus?: number;
	readonly providerCode?: number;
	readonly providerSubcode?: number;
	readonly responseBody?: string;

	constructor({
		kind,
		message,
		httpStatus,
		providerCode,
		providerSubcode,
		responseBody,
		cause,
	}: {
		kind: WhatsAppSendErrorKind;
		message: string;
		httpStatus?: number;
		providerCode?: number;
		providerSubcode?: number;
		responseBody?: string;
		cause?: unknown;
	}) {
		super(message, { cause });
		this.name = "WhatsAppSendError";
		this.kind = kind;
		this.httpStatus = httpStatus;
		this.providerCode = providerCode;
		this.providerSubcode = providerSubcode;
		this.responseBody = responseBody;
	}

	get retryable(): boolean {
		return this.kind === "retryable";
	}

	get uncertain(): boolean {
		return this.kind === "uncertain";
	}
}

function parseProviderError(
	body: string,
): { code?: number; subcode?: number } | undefined {
	try {
		const parsed = JSON.parse(body) as {
			error?: { code?: number; error_subcode?: number };
		};
		return {
			code: parsed.error?.code,
			subcode: parsed.error?.error_subcode,
		};
	} catch {
		return undefined;
	}
}

/**
 * Maps a Graph API HTTP status to a failure kind.
 *
 * 408/429 are transient. Other 4xx are permanent (invalid payload,
 * invalid token, policy). 5xx and anything else are uncertain, so we never
 * risk a re-send that would deliver a duplicate message.
 */
export function classifyWhatsAppHttpError(
	httpStatus: number,
	responseBody: string,
): WhatsAppSendError {
	const { code, subcode } = parseProviderError(responseBody) ?? {};

	if (httpStatus === 408 || httpStatus === 429) {
		return new WhatsAppSendError({
			httpStatus,
			kind: "retryable",
			message: `WhatsApp API transient failure HTTP ${httpStatus}`,
			providerCode: code,
			providerSubcode: subcode,
			responseBody,
		});
	}

	// A 5xx (e.g. a 502/504 from Meta's edge) can arrive after the backend
	// already accepted the send, so it is as uncertain as our own timeout:
	// re-sending would risk delivering the message twice.
	if (httpStatus >= 500) {
		return new WhatsAppSendError({
			httpStatus,
			kind: "uncertain",
			message: `WhatsApp API server failure HTTP ${httpStatus}; delivery is uncertain`,
			providerCode: code,
			providerSubcode: subcode,
			responseBody,
		});
	}

	if (httpStatus >= 400) {
		return new WhatsAppSendError({
			httpStatus,
			kind: "permanent",
			message: `WhatsApp API permanent failure HTTP ${httpStatus}`,
			providerCode: code,
			providerSubcode: subcode,
			responseBody,
		});
	}

	return new WhatsAppSendError({
		httpStatus,
		kind: "uncertain",
		message: `WhatsApp API unexpected response HTTP ${httpStatus}`,
		providerCode: code,
		providerSubcode: subcode,
		responseBody,
	});
}
