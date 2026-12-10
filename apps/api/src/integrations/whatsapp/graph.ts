// Graph API calls for WhatsApp Embedded Signup, all server to server:
// https://developers.facebook.com/docs/whatsapp/embedded-signup/onboarding-customers-as-a-tech-provider
// Error messages never carry the access token, the app secret or the code.
import { type GraphConfig, graphRoot, raceAbort } from "./client";

export class GraphError extends Error {
	readonly status: number;
	readonly providerCode?: number;

	constructor(message: string, status: number, providerCode?: number) {
		super(message);
		this.name = "GraphError";
		this.status = status;
		this.providerCode = providerCode;
	}
}

type GraphRequest = {
	/** Short name of the call, used in error messages. */
	label: string;
	method: "GET" | "POST";
	path: string;
	query?: Record<string, string>;
	accessToken?: string;
	body?: Record<string, unknown>;
};

function providerCodeOf(body: unknown): number | undefined {
	if (typeof body !== "object" || body === null) {
		return undefined;
	}
	const code = (body as { error?: { code?: unknown } }).error?.code;
	return typeof code === "number" ? code : undefined;
}

async function graphRequest(
	cfg: GraphConfig,
	req: GraphRequest,
): Promise<unknown> {
	const url = new URL(`${graphRoot(cfg)}/${req.path}`);
	for (const [key, value] of Object.entries(req.query ?? {})) {
		url.searchParams.set(key, value);
	}
	const headers: Record<string, string> = {};
	if (req.accessToken) {
		headers.Authorization = `Bearer ${req.accessToken}`;
	}
	if (req.body) {
		headers["Content-Type"] = "application/json";
	}

	const signal = AbortSignal.timeout(cfg.timeoutMs);
	const response = await raceAbort(
		fetch(url, {
			method: req.method,
			headers,
			body: req.body ? JSON.stringify(req.body) : undefined,
			signal,
		}),
		signal,
	);
	const data: unknown = await raceAbort(response.json(), signal).catch(
		() => undefined,
	);

	if (!response.ok) {
		throw new GraphError(
			`Graph API ${req.label} failed with HTTP ${response.status}`,
			response.status,
			providerCodeOf(data),
		);
	}
	return data;
}

/** Exchanges the Embedded Signup code for a business integration token. */
export async function exchangeCode(
	cfg: GraphConfig,
	{
		appId,
		appSecret,
		code,
	}: { appId: string; appSecret: string; code: string },
): Promise<string> {
	const data = (await graphRequest(cfg, {
		label: "oauth/access_token",
		method: "GET",
		path: "oauth/access_token",
		query: { client_id: appId, client_secret: appSecret, code },
	})) as { access_token?: unknown } | undefined;

	if (typeof data?.access_token !== "string" || data.access_token === "") {
		throw new GraphError(
			"Graph API oauth/access_token returned no access_token",
			200,
		);
	}
	return data.access_token;
}

/** Subscribes our app to the customer's WABA webhooks. */
export async function subscribeApp(
	cfg: GraphConfig,
	{ wabaId, accessToken }: { wabaId: string; accessToken: string },
): Promise<void> {
	await graphRequest(cfg, {
		label: "subscribed_apps",
		method: "POST",
		path: `${encodeURIComponent(wabaId)}/subscribed_apps`,
		accessToken,
	});
}

/** Registers the customer's business phone number on the Cloud API. */
export async function registerPhone(
	cfg: GraphConfig,
	{
		phoneNumberId,
		accessToken,
		pin,
	}: { phoneNumberId: string; accessToken: string; pin: string },
): Promise<void> {
	await graphRequest(cfg, {
		label: "register",
		method: "POST",
		path: `${encodeURIComponent(phoneNumberId)}/register`,
		accessToken,
		body: { messaging_product: "whatsapp", pin },
	});
}

/** Reads the display number and verified name of a business phone number. */
export async function getPhoneNumber(
	cfg: GraphConfig,
	{
		phoneNumberId,
		accessToken,
	}: { phoneNumberId: string; accessToken: string },
): Promise<{ displayPhoneNumber: string; verifiedName: string | null }> {
	const data = (await graphRequest(cfg, {
		label: "phone number",
		method: "GET",
		path: encodeURIComponent(phoneNumberId),
		query: { fields: "display_phone_number,verified_name" },
		accessToken,
	})) as
		| { display_phone_number?: unknown; verified_name?: unknown }
		| undefined;

	if (typeof data?.display_phone_number !== "string") {
		throw new GraphError(
			"Graph API phone number returned no display_phone_number",
			200,
		);
	}
	return {
		displayPhoneNumber: data.display_phone_number,
		verifiedName:
			typeof data.verified_name === "string" ? data.verified_name : null,
	};
}
