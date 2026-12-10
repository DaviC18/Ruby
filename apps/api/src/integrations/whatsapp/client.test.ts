import { afterEach, describe, expect, it, vi } from "vitest";
import { WhatsAppClient } from "./client";
import { WhatsAppSendError } from "./errors";

const CONFIG = {
	baseUrl: "https://graph.test",
	apiVersion: "v24.0",
	timeoutMs: 1000,
	accessToken: "tok",
	phoneNumberId: "PN1",
};

async function sendError(client: WhatsAppClient): Promise<WhatsAppSendError> {
	const error = await client.sendText("5511999999999", "oi").catch((e) => e);
	expect(error).toBeInstanceOf(WhatsAppSendError);
	return error as WhatsAppSendError;
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe("WhatsAppClient", () => {
	it("sends text to {base}/{version}/{phoneNumberId}/messages with bearer token", async () => {
		const fetchSpy = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValue(
				Response.json({ messages: [{ id: "wamid.X" }] }, { status: 200 }),
			);

		const result = await new WhatsAppClient(CONFIG).sendText(
			"5511999999999",
			"Olá 👋",
		);

		expect(result).toEqual({ waMessageId: "wamid.X" });
		expect(fetchSpy).toHaveBeenCalledTimes(1);
		const [url, init] = fetchSpy.mock.calls[0] ?? [];
		expect(String(url)).toBe("https://graph.test/v24.0/PN1/messages");
		expect(init?.method).toBe("POST");
		const headers = new Headers(init?.headers);
		expect(headers.get("Authorization")).toBe("Bearer tok");
		expect(headers.get("Content-Type")).toBe("application/json");
		expect(JSON.parse(String(init?.body))).toEqual({
			messaging_product: "whatsapp",
			to: "5511999999999",
			type: "text",
			text: { body: "Olá 👋", preview_url: false },
		});
	});

	it("classifies 429 and 408 as retryable, 5xx as uncertain, 400 as permanent", async () => {
		const client = new WhatsAppClient(CONFIG);
		const body = JSON.stringify({
			error: { code: 131048, error_subcode: 2494010 },
		});

		vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
			new Response(body, { status: 429 }),
		);
		const tooMany = await sendError(client);
		expect(tooMany.kind).toBe("retryable");
		expect(tooMany.httpStatus).toBe(429);
		expect(tooMany.providerCode).toBe(131048);
		expect(tooMany.providerSubcode).toBe(2494010);

		vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
			new Response("", { status: 408 }),
		);
		const requestTimeout = await sendError(client);
		expect(requestTimeout.kind).toBe("retryable");
		expect(requestTimeout.httpStatus).toBe(408);

		// A 5xx may come after Meta already accepted the send: never re-send.
		for (const status of [500, 502, 503, 504]) {
			vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
				new Response("oops", { status }),
			);
			const serverError = await sendError(client);
			expect(serverError.kind).toBe("uncertain");
			expect(serverError.retryable).toBe(false);
			expect(serverError.httpStatus).toBe(status);
		}

		vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
			new Response(JSON.stringify({ error: { code: 100 } }), { status: 400 }),
		);
		const invalid = await sendError(client);
		expect(invalid.kind).toBe("permanent");
		expect(invalid.httpStatus).toBe(400);
		expect(invalid.providerCode).toBe(100);
	});

	it("times out as uncertain", async () => {
		vi.spyOn(globalThis, "fetch").mockImplementation(
			() => new Promise<Response>(() => {}),
		);

		const error = await sendError(
			new WhatsAppClient({ ...CONFIG, timeoutMs: 20 }),
		);

		expect(error.kind).toBe("uncertain");
		expect(error.uncertain).toBe(true);
		expect(error.retryable).toBe(false);
	});

	it("network error is uncertain", async () => {
		const cause = new TypeError("fetch failed");
		vi.spyOn(globalThis, "fetch").mockRejectedValue(cause);

		const error = await sendError(new WhatsAppClient(CONFIG));

		expect(error.kind).toBe("uncertain");
		expect(error.cause).toBe(cause);
	});

	it("keeps the access token out of error messages", async () => {
		vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
			new Response("{}", { status: 401 }),
		);

		const error = await sendError(new WhatsAppClient(CONFIG));

		expect(error.kind).toBe("permanent");
		expect(error.message).not.toContain("tok");
	});
});
