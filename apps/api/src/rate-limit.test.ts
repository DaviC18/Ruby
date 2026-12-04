import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { signUpAndLogin, testApp } from "./test/helpers";

// The panel's Server Components call the API from the Next server, so every
// owner arrives from that one IP. Signed-in requests must be limited per user,
// not per IP, or a handful of owners would exhaust a shared bucket.
describe("rate limit", () => {
	let app: FastifyInstance;

	beforeEach(async () => {
		app = await testApp();
	});

	afterEach(async () => {
		await app.close();
	});

	const me = (cookie?: string) =>
		app.inject({
			method: "GET",
			url: "/v1/me",
			remoteAddress: "10.0.0.1",
			headers: cookie ? { cookie } : {},
		});

	test("signed-in owners from the same IP each get their own budget", async () => {
		const ana = await signUpAndLogin(app, "ana@x.com");
		const bia = await signUpAndLogin(app, "bia@x.com");
		for (let i = 0; i < 60; i++) {
			expect((await me(ana.cookie)).statusCode).toBe(200);
			expect((await me(bia.cookie)).statusCode).toBe(200);
		}
	});

	test("one owner over the limit gets 429", async () => {
		const ana = await signUpAndLogin(app, "ana@x.com");
		let last = 0;
		for (let i = 0; i < 101; i++) last = (await me(ana.cookie)).statusCode;
		expect(last).toBe(429);
	});

	test("anonymous requests stay limited per IP, even with forged session cookies", async () => {
		let last = 0;
		for (let i = 0; i < 101; i++) {
			last = (await me(`better-auth.session_token=forjado-${i}.assinatura`))
				.statusCode;
		}
		expect(last).toBe(429);
	});

	test("behind a trusted proxy, anonymous clients are told apart by X-Forwarded-For", async () => {
		await app.close();
		app = await testApp({ TRUST_PROXY: "true" });
		const anon = (ip: string) =>
			app.inject({
				method: "GET",
				url: "/v1/me",
				remoteAddress: "10.0.0.1",
				headers: { "x-forwarded-for": ip },
			});
		for (let i = 0; i < 100; i++) await anon("203.0.113.1");
		expect((await anon("203.0.113.1")).statusCode).toBe(429);
		expect((await anon("203.0.113.2")).statusCode).toBe(401);
	});
});
