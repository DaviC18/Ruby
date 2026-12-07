import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { loadEnv } from "./env";
import { testApp } from "./test/helpers";

const VALID_ENV = {
	DATABASE_URL: "postgres://ruby:ruby@localhost:5433/ruby_test",
	API_URL: "http://localhost:3333",
	WEB_URL: "http://localhost:3000",
	BETTER_AUTH_SECRET: "x".repeat(32),
	GOOGLE_CLIENT_ID: "google-id",
	GOOGLE_CLIENT_SECRET: "google-secret",
	TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64"),
	NODE_ENV: "test",
};

const PRODUCTION_ENV = {
	...VALID_ENV,
	NODE_ENV: "production",
	META_APP_ID: "meta-app-id",
	META_APP_SECRET: "meta-app-secret",
	WHATSAPP_WEBHOOK_VERIFY_TOKEN: "verify-token",
};

describe("loadEnv", () => {
	it("parses a valid environment", () => {
		expect(loadEnv(VALID_ENV).WEB_URL).toBe("http://localhost:3000");
	});

	it("throws when BETTER_AUTH_SECRET is missing", () => {
		const { BETTER_AUTH_SECRET: _omit, ...rest } = VALID_ENV;
		expect(() => loadEnv(rest)).toThrow(/BETTER_AUTH_SECRET/);
	});

	it("throws when BETTER_AUTH_SECRET is shorter than 32 chars", () => {
		expect(() =>
			loadEnv({ ...VALID_ENV, BETTER_AUTH_SECRET: "short" }),
		).toThrow(/BETTER_AUTH_SECRET/);
	});

	it("allows missing Google credentials outside production", () => {
		const {
			GOOGLE_CLIENT_ID: _id,
			GOOGLE_CLIENT_SECRET: _secret,
			...rest
		} = VALID_ENV;
		expect(loadEnv({ ...rest, NODE_ENV: "development" }).GOOGLE_CLIENT_ID).toBe(
			"",
		);
	});

	it("requires Google credentials when NODE_ENV=production", () => {
		expect(() =>
			loadEnv({ ...VALID_ENV, NODE_ENV: "production", GOOGLE_CLIENT_ID: "" }),
		).toThrow(/GOOGLE_CLIENT_ID/);
		expect(() =>
			loadEnv({
				...VALID_ENV,
				NODE_ENV: "production",
				GOOGLE_CLIENT_SECRET: undefined,
			}),
		).toThrow(/GOOGLE_CLIENT_SECRET/);
	});

	it("throws when TOKEN_ENCRYPTION_KEY is missing", () => {
		const { TOKEN_ENCRYPTION_KEY: _omit, ...rest } = VALID_ENV;
		expect(() => loadEnv(rest)).toThrow(/TOKEN_ENCRYPTION_KEY/);
	});

	it("throws when TOKEN_ENCRYPTION_KEY does not decode to 32 bytes", () => {
		expect(() =>
			loadEnv({
				...VALID_ENV,
				TOKEN_ENCRYPTION_KEY: Buffer.alloc(16, 1).toString("base64"),
			}),
		).toThrow(/TOKEN_ENCRYPTION_KEY/);
	});

	it("defaults the Meta/WhatsApp settings outside production", () => {
		const env = loadEnv(VALID_ENV);
		expect(env.META_APP_SECRET).toBe("");
		expect(env.WHATSAPP_WEBHOOK_VERIFY_TOKEN).toBe("");
		expect(env.META_GRAPH_API_VERSION).toBe("v24.0");
		expect(env.META_GRAPH_BASE_URL).toBe("https://graph.facebook.com");
		expect(env.WHATSAPP_SEND_TIMEOUT_MS).toBe(10000);
		expect(env.WHATSAPP_MANUAL_CONNECT).toBe(false);
	});

	it("accepts a complete production environment", () => {
		expect(loadEnv(PRODUCTION_ENV).META_APP_ID).toBe("meta-app-id");
	});

	it("requires the Meta credentials when NODE_ENV=production", () => {
		expect(() =>
			loadEnv({ ...PRODUCTION_ENV, META_APP_SECRET: undefined }),
		).toThrow(/META_APP_SECRET/);
		expect(() => loadEnv({ ...PRODUCTION_ENV, META_APP_ID: "" })).toThrow(
			/META_APP_ID/,
		);
		expect(() =>
			loadEnv({ ...PRODUCTION_ENV, WHATSAPP_WEBHOOK_VERIFY_TOKEN: "" }),
		).toThrow(/WHATSAPP_WEBHOOK_VERIFY_TOKEN/);
	});

	it("forbids WHATSAPP_MANUAL_CONNECT when NODE_ENV=production", () => {
		expect(() =>
			loadEnv({ ...PRODUCTION_ENV, WHATSAPP_MANUAL_CONNECT: "true" }),
		).toThrow(/WHATSAPP_MANUAL_CONNECT/);
	});
});

describe("app", () => {
	let app: FastifyInstance;

	beforeAll(async () => {
		app = await testApp();
		app.post("/__test/validate", async (req) => {
			const body = z.object({ name: z.string().min(1) }).parse(req.body);
			return { name: body.name };
		});
		app.get("/__test/boom", async () => {
			throw new Error(
				'duplicate key value violates unique constraint "tenant_slug_key"',
			);
		});
		await app.ready();
	});

	afterAll(async () => {
		await app.close();
	});

	it("GET /health returns 200 { status: 'ok' }", async () => {
		const res = await app.inject({ method: "GET", url: "/health" });
		expect(res.statusCode).toBe(200);
		expect(res.json()).toEqual({ status: "ok" });
	});

	it("converts a ZodError into 400 { error: 'validation', issues }", async () => {
		const res = await app.inject({
			method: "POST",
			url: "/__test/validate",
			payload: { name: 123 },
		});
		expect(res.statusCode).toBe(400);
		const body = res.json();
		expect(body.error).toBe("validation");
		expect(Array.isArray(body.issues)).toBe(true);
		expect(body.issues[0].path).toEqual(["name"]);
	});

	it("hides internal error details behind 500 { error: 'internal' }", async () => {
		const res = await app.inject({ method: "GET", url: "/__test/boom" });
		expect(res.statusCode).toBe(500);
		expect(res.json()).toEqual({ error: "internal" });
	});

	it("keeps Fastify's own 4xx answers, such as malformed JSON", async () => {
		const res = await app.inject({
			method: "POST",
			url: "/__test/validate",
			headers: { "content-type": "application/json" },
			payload: "{",
		});
		expect(res.statusCode).toBe(400);
	});

	it("allows CORS from WEB_URL with credentials", async () => {
		const res = await app.inject({
			method: "GET",
			url: "/health",
			headers: { origin: "http://localhost:3000" },
		});
		expect(res.headers["access-control-allow-origin"]).toBe(
			"http://localhost:3000",
		);
		expect(res.headers["access-control-allow-credentials"]).toBe("true");
	});
});

describe("session cookie domain", () => {
	const signUpCookies = async (app: FastifyInstance) => {
		const res = await app.inject({
			method: "POST",
			url: "/auth/sign-up/email",
			headers: { origin: "http://localhost:3000" },
			payload: { email: "ana@x.com", password: "password123", name: "ana" },
		});
		expect(res.statusCode).toBe(200);
		return ([] as string[]).concat(res.headers["set-cookie"] ?? []).join("\n");
	};

	// In production the panel (app.<domain>) and the API (api.<domain>) share
	// the session, so the cookie must be scoped to the parent domain.
	it("scopes the session cookie to COOKIE_DOMAIN when set", async () => {
		const app = await testApp({ COOKIE_DOMAIN: "ruby.app" });
		try {
			expect(await signUpCookies(app)).toMatch(/Domain=\.?ruby\.app/i);
		} finally {
			await app.close();
		}
	});

	it("keeps the cookie host-only without COOKIE_DOMAIN", async () => {
		const app = await testApp();
		try {
			expect(await signUpCookies(app)).not.toMatch(/Domain=/i);
		} finally {
			await app.close();
		}
	});
});
