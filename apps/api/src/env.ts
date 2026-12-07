import { z } from "zod";

const envSchema = z
	.object({
		DATABASE_URL: z.url(),
		API_URL: z.url().default("http://localhost:3333"),
		WEB_URL: z.url().default("http://localhost:3000"),
		BETTER_AUTH_SECRET: z.string().min(32),
		// Google OAuth is optional in development/test (the provider is simply left out),
		// but required when NODE_ENV=production; see the refinement below.
		GOOGLE_CLIENT_ID: z.string().default(""),
		GOOGLE_CLIENT_SECRET: z.string().default(""),
		// Behind a load balancer, request.ip is the proxy's address unless Fastify
		// trusts X-Forwarded-For; without it every anonymous client shares one
		// rate-limit bucket.
		TRUST_PROXY: z.stringbool().default(false),
		// Parent domain shared by the panel and the API in production (app.<domain>
		// and api.<domain>). Empty keeps the session cookie host-only, which is
		// what localhost needs.
		COOKIE_DOMAIN: z.string().default(""),
		// Meta (WhatsApp Cloud API). The empty defaults only let the API boot
		// without Meta outside production; with META_APP_SECRET or
		// WHATSAPP_WEBHOOK_VERIFY_TOKEN empty the webhook stays off.
		META_APP_ID: z.string().default(""),
		META_APP_SECRET: z.string().default(""),
		META_GRAPH_API_VERSION: z.string().default("v24.0"),
		META_GRAPH_BASE_URL: z.url().default("https://graph.facebook.com"),
		WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string().default(""),
		WHATSAPP_SEND_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
		// Development shortcut to connect a number by hand; forbidden in production.
		WHATSAPP_MANUAL_CONNECT: z.stringbool().default(false),
		// AES-256-GCM key for secrets stored in the database (base64 of 32 bytes).
		TOKEN_ENCRYPTION_KEY: z
			.string()
			.refine((value) => Buffer.from(value, "base64").length === 32, {
				message: "TOKEN_ENCRYPTION_KEY must be base64 that decodes to 32 bytes",
			}),
		NODE_ENV: z
			.enum(["development", "test", "production"])
			.default("development"),
	})
	.superRefine((env, ctx) => {
		if (env.NODE_ENV !== "production") return;
		for (const key of [
			"GOOGLE_CLIENT_ID",
			"GOOGLE_CLIENT_SECRET",
			"META_APP_ID",
			"META_APP_SECRET",
			"WHATSAPP_WEBHOOK_VERIFY_TOKEN",
		] as const) {
			if (!env[key]) {
				ctx.addIssue({
					code: "custom",
					path: [key],
					message: `${key} is required when NODE_ENV=production`,
				});
			}
		}
		if (env.WHATSAPP_MANUAL_CONNECT) {
			ctx.addIssue({
				code: "custom",
				path: ["WHATSAPP_MANUAL_CONNECT"],
				message:
					"WHATSAPP_MANUAL_CONNECT is forbidden when NODE_ENV=production",
			});
		}
	});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(
	source: Record<string, string | undefined> = process.env,
): Env {
	const result = envSchema.safeParse(source);
	if (!result.success) {
		throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
	}
	return result.data;
}
