import { classifyWhatsAppHttpError, WhatsAppSendError } from "./errors";

/** Graph API location and per-request timeout; the caller reads them from env. */
export type GraphConfig = {
	baseUrl: string;
	apiVersion: string;
	timeoutMs: number;
};

export type WhatsAppClientOptions = GraphConfig & {
	accessToken: string;
	phoneNumberId: string;
};

type SendMessageResponse = {
	messages?: Array<{ id?: string }>;
};

/** `{baseUrl}/{vX.Y}` with no trailing slash, accepting `24.0` or `v24.0`. */
export function graphRoot(cfg: GraphConfig): string {
	const version = cfg.apiVersion.startsWith("v")
		? cfg.apiVersion
		: `v${cfg.apiVersion}`;
	return `${cfg.baseUrl.replace(/\/+$/, "")}/${version}`;
}

/**
 * Races the promise against the signal: rejects on timeout even if the
 * request ignores the `AbortSignal`.
 */
export function raceAbort<T>(
	promise: Promise<T>,
	signal: AbortSignal,
): Promise<T> {
	if (signal.aborted) {
		return Promise.reject(signal.reason);
	}
	return Promise.race([
		promise,
		new Promise<never>((_, reject) => {
			signal.addEventListener("abort", () => reject(signal.reason), {
				once: true,
			});
		}),
	]);
}

/**
 * WhatsApp Cloud API sender for one business phone number. It never logs:
 * failures surface as `WhatsAppSendError` and the caller decides what to log.
 */
export class WhatsAppClient {
	private readonly accessToken: string;
	private readonly messagesUrl: string;
	private readonly timeoutMs: number;

	constructor(opts: WhatsAppClientOptions) {
		this.accessToken = opts.accessToken;
		this.messagesUrl = `${graphRoot(opts)}/${encodeURIComponent(opts.phoneNumberId)}/messages`;
		this.timeoutMs = opts.timeoutMs;
	}

	async sendText(to: string, body: string): Promise<{ waMessageId: string }> {
		return await this.postMessage({
			messaging_product: "whatsapp",
			to,
			type: "text",
			text: { body, preview_url: false },
		});
	}

	/**
	 * Posts to the Graph API with a timeout. A timeout or network error becomes
	 * `uncertain`: the request may have reached Meta, so the outbox marks the
	 * message `unknown` and never sends it again.
	 */
	private async postMessage(
		payload: Record<string, unknown>,
	): Promise<{ waMessageId: string }> {
		const signal = AbortSignal.timeout(this.timeoutMs);

		try {
			return await this.request(payload, signal);
		} catch (error) {
			if (error instanceof WhatsAppSendError) {
				throw error;
			}
			const timedOut = signal.aborted;
			throw new WhatsAppSendError({
				cause: error,
				kind: "uncertain",
				message: timedOut
					? `WhatsApp send timed out after ${this.timeoutMs}ms`
					: "Failed to send WhatsApp message due to network error",
			});
		}
	}

	private async request(
		payload: Record<string, unknown>,
		signal: AbortSignal,
	): Promise<{ waMessageId: string }> {
		const response = await raceAbort(
			fetch(this.messagesUrl, {
				body: JSON.stringify(payload),
				headers: {
					Authorization: `Bearer ${this.accessToken}`,
					"Content-Type": "application/json",
				},
				method: "POST",
				signal,
			}),
			signal,
		);

		if (!response.ok) {
			// Meta already answered with an error: classify by status even if the
			// body does not arrive in time.
			const errorData = await raceAbort(response.text(), signal).catch(
				() => "",
			);
			throw classifyWhatsAppHttpError(response.status, errorData);
		}

		const data = (await raceAbort(
			response.json(),
			signal,
		)) as SendMessageResponse;
		const waMessageId = data.messages?.[0]?.id;
		if (!waMessageId) {
			// 2xx without a message id: Meta may have accepted it, so never re-send.
			throw new WhatsAppSendError({
				httpStatus: response.status,
				kind: "uncertain",
				message: "WhatsApp API response has no message id",
			});
		}
		return { waMessageId };
	}
}
