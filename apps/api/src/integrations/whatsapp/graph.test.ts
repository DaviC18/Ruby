import { afterEach, describe, expect, it, vi } from "vitest";
import {
	exchangeCode,
	GraphError,
	getPhoneNumber,
	registerPhone,
	subscribeApp,
} from "./graph";

const CFG = {
	baseUrl: "https://graph.test",
	apiVersion: "v24.0",
	timeoutMs: 1000,
};

function lastCall(spy: { mock: { calls: unknown[][] } }) {
	const [url, init] = (spy.mock.calls.at(-1) ?? []) as [
		string | URL,
		RequestInit | undefined,
	];
	return { url: new URL(String(url)), init };
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe("exchangeCode", () => {
	it("GETs oauth/access_token with client_id, client_secret and code", async () => {
		const spy = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValue(
				Response.json({ access_token: "EAAG-biz", token_type: "bearer" }),
			);

		const token = await exchangeCode(CFG, {
			appId: "APP1",
			appSecret: "s3cr3t",
			code: "the-code",
		});

		expect(token).toBe("EAAG-biz");
		const { url, init } = lastCall(spy);
		expect(init?.method ?? "GET").toBe("GET");
		expect(`${url.origin}${url.pathname}`).toBe(
			"https://graph.test/v24.0/oauth/access_token",
		);
		expect(url.searchParams.get("client_id")).toBe("APP1");
		expect(url.searchParams.get("client_secret")).toBe("s3cr3t");
		expect(url.searchParams.get("code")).toBe("the-code");
	});

	it("throws GraphError with the HTTP status on 400, without secrets", async () => {
		vi.spyOn(globalThis, "fetch").mockResolvedValue(
			Response.json(
				{
					error: {
						message: "Error validating verification code.",
						type: "OAuthException",
						code: 100,
					},
				},
				{ status: 400 },
			),
		);

		const error = await exchangeCode(CFG, {
			appId: "APP1",
			appSecret: "s3cr3t",
			code: "the-code",
		}).catch((e) => e);

		expect(error).toBeInstanceOf(GraphError);
		expect(error.status).toBe(400);
		expect(error.providerCode).toBe(100);
		expect(error.message).not.toContain("s3cr3t");
		expect(error.message).not.toContain("the-code");
	});

	it("throws GraphError when the response has no access_token", async () => {
		vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({}));

		const error = await exchangeCode(CFG, {
			appId: "APP1",
			appSecret: "s3cr3t",
			code: "the-code",
		}).catch((e) => e);

		expect(error).toBeInstanceOf(GraphError);
	});
});

describe("subscribeApp", () => {
	it("POSTs {wabaId}/subscribed_apps with the business token", async () => {
		const spy = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValue(Response.json({ success: true }));

		await subscribeApp(CFG, { wabaId: "WABA1", accessToken: "biz-tok" });

		const { url, init } = lastCall(spy);
		expect(url.href).toBe("https://graph.test/v24.0/WABA1/subscribed_apps");
		expect(init?.method).toBe("POST");
		expect(new Headers(init?.headers).get("Authorization")).toBe(
			"Bearer biz-tok",
		);
	});

	it("throws GraphError on HTTP failure", async () => {
		vi.spyOn(globalThis, "fetch").mockResolvedValue(
			Response.json({ error: { code: 200 } }, { status: 403 }),
		);

		const error = await subscribeApp(CFG, {
			wabaId: "WABA1",
			accessToken: "biz-tok",
		}).catch((e) => e);

		expect(error).toBeInstanceOf(GraphError);
		expect(error.status).toBe(403);
		expect(error.message).not.toContain("biz-tok");
	});
});

describe("registerPhone", () => {
	it("POSTs {phoneNumberId}/register with messaging_product and pin", async () => {
		const spy = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValue(Response.json({ success: true }));

		await registerPhone(CFG, {
			phoneNumberId: "PN1",
			accessToken: "biz-tok",
			pin: "123456",
		});

		const { url, init } = lastCall(spy);
		expect(url.href).toBe("https://graph.test/v24.0/PN1/register");
		expect(init?.method).toBe("POST");
		const headers = new Headers(init?.headers);
		expect(headers.get("Authorization")).toBe("Bearer biz-tok");
		expect(headers.get("Content-Type")).toBe("application/json");
		expect(JSON.parse(String(init?.body))).toEqual({
			messaging_product: "whatsapp",
			pin: "123456",
		});
	});
});

describe("getPhoneNumber", () => {
	it("GETs {phoneNumberId} with display_phone_number and verified_name", async () => {
		const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
			Response.json({
				display_phone_number: "+55 11 99999-9999",
				verified_name: "Clínica Sol",
				id: "PN1",
			}),
		);

		const phone = await getPhoneNumber(CFG, {
			phoneNumberId: "PN1",
			accessToken: "biz-tok",
		});

		expect(phone).toEqual({
			displayPhoneNumber: "+55 11 99999-9999",
			verifiedName: "Clínica Sol",
		});
		const { url, init } = lastCall(spy);
		expect(init?.method ?? "GET").toBe("GET");
		expect(`${url.origin}${url.pathname}`).toBe("https://graph.test/v24.0/PN1");
		expect(url.searchParams.get("fields")).toBe(
			"display_phone_number,verified_name",
		);
		expect(new Headers(init?.headers).get("Authorization")).toBe(
			"Bearer biz-tok",
		);
	});

	it("returns a null verifiedName when Meta omits it", async () => {
		vi.spyOn(globalThis, "fetch").mockResolvedValue(
			Response.json({ display_phone_number: "+55 11 99999-9999", id: "PN1" }),
		);

		const phone = await getPhoneNumber(CFG, {
			phoneNumberId: "PN1",
			accessToken: "biz-tok",
		});

		expect(phone.verifiedName).toBeNull();
	});
});
