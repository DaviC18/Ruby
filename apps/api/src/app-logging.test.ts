import { Writable } from "node:stream";
import { describe, expect, it } from "vitest";
import { buildApp } from "./app";
import { testDb, testEnv } from "./test/helpers";

describe("request logging", () => {
	it("redacts sensitive query values from Fastify's 404 log line", async () => {
		const lines: string[] = [];
		const logStream = new Writable({
			write(chunk, _encoding, done) {
				lines.push(chunk.toString());
				done();
			},
		});
		const db = await testDb();
		const app = await buildApp({ db, env: testEnv(), logStream });
		try {
			const res = await app.inject({
				method: "GET",
				url: "/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=s3cr3t-verify&code=s3cr3t-code",
			});
			expect(res.statusCode).toBe(404);
		} finally {
			await app.close();
			await db.$client.end();
		}
		const output = lines.join("");
		expect(output).toContain("not found");
		expect(output).toContain("hub.verify_token=%5BRedacted%5D");
		expect(output).not.toContain("s3cr3t");
	});
});
