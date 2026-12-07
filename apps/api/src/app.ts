import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import type { Db } from "@ruby/db";
import Fastify, { type FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { createAuth } from "./auth/auth";
import { registerAuth, requireAuth } from "./auth/plugin";
import type { Env } from "./env";
import { redactSensitiveQuery } from "./lib/redact";
import { businessHoursRoutes } from "./modules/business-hours/routes";
import { serviceRoutes } from "./modules/services/routes";
import { tenantRoutes } from "./modules/tenants/routes";
import { registerTenancy } from "./tenancy/plugin";

declare module "fastify" {
	interface FastifyInstance {
		db: Db;
	}
}

export type AppDeps = {
	db: Db;
	env: Env;
	/** Test-only log destination; enables logging even when NODE_ENV=test. */
	logStream?: { write(msg: string): void };
};

export async function buildApp({
	db,
	env,
	logStream,
}: AppDeps): Promise<FastifyInstance> {
	const app = Fastify({
		logger:
			env.NODE_ENV === "test" && !logStream
				? false
				: {
						level: "info",
						...(logStream ? { stream: logStream } : {}),
						hooks: {
							// Text messages also carry the raw URL, e.g. Fastify's
							// "Route GET:/x?... not found", which bypasses serializers.req.
							logMethod(args, method) {
								method.apply(
									this,
									args.map((arg) =>
										typeof arg === "string" ? redactSensitiveQuery(arg) : arg,
									) as Parameters<typeof method>,
								);
							},
						},
						serializers: {
							// Webhook verify tokens and OAuth codes travel in the query string.
							req: (request) => ({
								method: request.method,
								url: redactSensitiveQuery(request.url),
								host: request.host,
								remoteAddress: request.ip,
								remotePort: request.socket?.remotePort,
							}),
						},
					},
		trustProxy: env.TRUST_PROXY,
	});

	await app.register(helmet);
	await app.register(cors, { origin: env.WEB_URL, credentials: true });
	// Keyed per signed-in user, else per IP: the web's Server Components call
	// from the Next server's single IP, so an IP bucket would be shared by every
	// owner. The plugin hooks each route's onRequest, which runs after the
	// app-wide auth hook has resolved request.session (and before requireAuth
	// can answer 401), so a forged session cookie still lands in the IP bucket.
	await app.register(rateLimit, {
		max: 100,
		timeWindow: "1 minute",
		hook: "onRequest",
		keyGenerator: (request) =>
			request.session ? `user:${request.session.user.id}` : `ip:${request.ip}`,
	});

	app.setErrorHandler((error, request, reply) => {
		if (error instanceof ZodError) {
			return reply
				.status(400)
				.send({ error: "validation", issues: error.issues });
		}
		// Fastify's own 4xx answers (malformed JSON, 429...) are safe to pass on;
		// anything else may carry database or internal details, so it is only logged.
		const status = (error as { statusCode?: number }).statusCode;
		if (status !== undefined && status >= 400 && status < 500) {
			return reply.send(error);
		}
		request.log.error(error);
		return reply.status(500).send({ error: "internal" });
	});

	app.decorate("db", db);
	await registerAuth(app, createAuth(db, env), env.API_URL);

	app.get("/health", async () => ({ status: "ok" }));

	app.get("/v1/me", { preHandler: requireAuth }, async (request, reply) => {
		// requireAuth already answered 401 without a session; this narrows the type.
		if (!request.session)
			return reply.status(401).send({ error: "unauthorized" });
		const { id, email, name } = request.session.user;
		return { id, email, name };
	});

	registerTenancy(app);
	await app.register(tenantRoutes);
	await app.register(businessHoursRoutes);
	await app.register(serviceRoutes);

	return app;
}
