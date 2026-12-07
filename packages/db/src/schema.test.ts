import { fileURLToPath } from "node:url";
import { eq, like, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "./client";
import {
	businessHours,
	contact,
	conversation,
	membership,
	message,
	service,
	tenant,
	user,
	whatsappConnection,
} from "./schema";

const TEST_URL =
	process.env.DATABASE_URL_TEST ??
	"postgres://ruby:ruby@localhost:5433/ruby_test";

const db = createDb(TEST_URL);
const SLUG_PREFIX = "schema-test-";

// Deleting the tenants cascades to every business table, so this cleans all rows the test created.
async function cleanup() {
	await db.delete(tenant).where(like(tenant.slug, `${SLUG_PREFIX}%`));
	await db.delete(user).where(like(user.id, `${SLUG_PREFIX}%`));
}

async function insertUser(suffix: string) {
	const [u] = await db
		.insert(user)
		.values({
			id: `${SLUG_PREFIX}${suffix}`,
			name: "Schema Test",
			email: `${SLUG_PREFIX}${suffix}@x.com`,
		})
		.returning();
	if (!u) throw new Error("user not inserted");
	return u;
}

beforeAll(async () => {
	await migrate(db, {
		migrationsFolder: fileURLToPath(new URL("./migrations", import.meta.url)),
	});
	await cleanup();
});

afterAll(async () => {
	await cleanup();
	await db.$client.end();
});

describe("tenant schema", () => {
	it("cascades service deletion when the tenant is deleted", async () => {
		const [t] = await db
			.insert(tenant)
			.values({
				name: "Studio Cascade",
				slug: `${SLUG_PREFIX}cascade`,
				timezone: "America/Sao_Paulo",
			})
			.returning();
		if (!t) throw new Error("tenant not inserted");
		expect(t.planId).toBe("free");

		await db.insert(service).values({
			tenantId: t.id,
			name: "Corte",
			durationMin: 30,
			priceBrlCents: 5000,
			modality: "in_person",
		});
		expect(
			await db.select().from(service).where(eq(service.tenantId, t.id)),
		).toHaveLength(1);

		await db.delete(tenant).where(eq(tenant.id, t.id));

		expect(
			await db.select().from(service).where(eq(service.tenantId, t.id)),
		).toHaveLength(0);
	});

	it("rejects duplicate membership for the same tenant and user", async () => {
		const [t] = await db
			.insert(tenant)
			.values({
				name: "Studio Membership",
				slug: `${SLUG_PREFIX}membership`,
				timezone: "America/Sao_Paulo",
			})
			.returning();
		if (!t) throw new Error("tenant not inserted");

		const u = await insertUser("dup");
		await db.insert(membership).values({ tenantId: t.id, userId: u.id });

		await expect(
			db.insert(membership).values({ tenantId: t.id, userId: u.id }),
		).rejects.toMatchObject({ cause: { code: "23505" } });
	});

	it("rejects a membership for a user that does not exist", async () => {
		const [t] = await db
			.insert(tenant)
			.values({ name: "Studio FK", slug: `${SLUG_PREFIX}fk` })
			.returning();
		if (!t) throw new Error("tenant not inserted");

		await expect(
			db.insert(membership).values({ tenantId: t.id, userId: "ghost-user" }),
		).rejects.toMatchObject({ cause: { code: "23503" } });
	});

	it("cascades membership deletion when the user is deleted", async () => {
		const [t] = await db
			.insert(tenant)
			.values({
				name: "Studio User Cascade",
				slug: `${SLUG_PREFIX}user-cascade`,
			})
			.returning();
		if (!t) throw new Error("tenant not inserted");
		const u = await insertUser("cascade");
		await db.insert(membership).values({ tenantId: t.id, userId: u.id });

		await db.delete(user).where(eq(user.id, u.id));

		expect(
			await db.select().from(membership).where(eq(membership.tenantId, t.id)),
		).toHaveLength(0);
	});

	it("defaults tenant.timezone to America/Sao_Paulo in the database", async () => {
		const rows = await db.execute<{ timezone: string }>(
			sql`insert into tenant (name, slug) values ('Studio TZ', ${`${SLUG_PREFIX}tz`}) returning timezone`,
		);
		expect(rows[0]?.timezone).toBe("America/Sao_Paulo");
	});
});

// Zod guards the API, but the database must refuse the same bad values so a
// bug or a manual write cannot store something the DTOs fail to parse.
const CHECK_VIOLATION = { cause: { code: "23514" } };
const UNIQUE_VIOLATION = { cause: { code: "23505" } };

describe("check constraints", () => {
	let tenantId: string;

	beforeAll(async () => {
		const [t] = await db
			.insert(tenant)
			.values({ name: "Studio Checks", slug: `${SLUG_PREFIX}checks` })
			.returning();
		if (!t) throw new Error("tenant not inserted");
		tenantId = t.id;
	});

	it("rejects an unknown plan_id", async () => {
		await expect(
			db.execute(
				sql`insert into tenant (name, slug, plan_id) values ('X', ${`${SLUG_PREFIX}plan`}, 'gold')`,
			),
		).rejects.toMatchObject(CHECK_VIOLATION);
	});

	it("rejects a weekday outside 0-6", async () => {
		await expect(
			db
				.insert(businessHours)
				.values({ tenantId, weekday: 7, open: "09:00", close: "18:00" }),
		).rejects.toMatchObject(CHECK_VIOLATION);
	});

	it("rejects business hours closing before they open", async () => {
		await expect(
			db
				.insert(businessHours)
				.values({ tenantId, weekday: 1, open: "18:00", close: "09:00" }),
		).rejects.toMatchObject(CHECK_VIOLATION);
	});

	it("rejects an unknown service modality", async () => {
		await expect(
			db.execute(
				sql`insert into service (tenant_id, name, duration_min, modality) values (${tenantId}, 'Corte', 30, 'presencial')`,
			),
		).rejects.toMatchObject(CHECK_VIOLATION);
	});

	it("rejects an unknown membership role", async () => {
		const u = await insertUser("role");
		await expect(
			db.execute(
				sql`insert into membership (tenant_id, user_id, role) values (${tenantId}, ${u.id}, 'admin')`,
			),
		).rejects.toMatchObject(CHECK_VIOLATION);
	});

	it("rejects a non-positive duration and a negative price", async () => {
		const base = { tenantId, name: "Corte", modality: "in_person" as const };
		await expect(
			db.insert(service).values({ ...base, durationMin: 0 }),
		).rejects.toMatchObject(CHECK_VIOLATION);
		await expect(
			db
				.insert(service)
				.values({ ...base, durationMin: 30, priceBrlCents: -1 }),
		).rejects.toMatchObject(CHECK_VIOLATION);
	});
});

describe("whatsapp schema", () => {
	async function insertTenant(suffix: string) {
		const [t] = await db
			.insert(tenant)
			.values({ name: `Studio ${suffix}`, slug: `${SLUG_PREFIX}wa-${suffix}` })
			.returning();
		if (!t) throw new Error("tenant not inserted");
		return t;
	}

	function connectionValues(
		tenantId: string,
		phoneNumberId: string,
		status: "connected" | "disconnected" = "connected",
	) {
		return {
			tenantId,
			wabaId: "100200300",
			phoneNumberId,
			displayPhoneNumber: "+55 11 99999-0000",
			status,
		};
	}

	async function insertConversation(tenantId: string, waId: string) {
		const [c] = await db
			.insert(contact)
			.values({ tenantId, waId, phone: `+${waId}` })
			.returning();
		if (!c) throw new Error("contact not inserted");
		const [conv] = await db
			.insert(conversation)
			.values({ tenantId, contactId: c.id })
			.returning();
		if (!conv) throw new Error("conversation not inserted");
		return { contact: c, conversation: conv };
	}

	it("one WhatsApp connection per tenant and per connected phone_number_id", async () => {
		const a = await insertTenant("conn-a");
		const b = await insertTenant("conn-b");
		await db.insert(whatsappConnection).values(connectionValues(a.id, "111"));

		await expect(
			db.insert(whatsappConnection).values(connectionValues(a.id, "222")),
		).rejects.toMatchObject(UNIQUE_VIOLATION);
		await expect(
			db.insert(whatsappConnection).values(connectionValues(b.id, "111")),
		).rejects.toMatchObject(UNIQUE_VIOLATION);
	});

	it("a disconnected row does not hold the phone_number_id", async () => {
		const a = await insertTenant("disc-a");
		const b = await insertTenant("disc-b");
		await db
			.insert(whatsappConnection)
			.values(connectionValues(a.id, "333", "disconnected"));

		await expect(
			db.insert(whatsappConnection).values(connectionValues(b.id, "333")),
		).resolves.toBeDefined();
	});

	it("rejects an unknown connection status", async () => {
		const t = await insertTenant("conn-status");
		await expect(
			db.execute(
				sql`insert into whatsapp_connection (tenant_id, waba_id, phone_number_id, display_phone_number, status) values (${t.id}, '1', '444', '+1', 'paused')`,
			),
		).rejects.toMatchObject(CHECK_VIOLATION);
	});

	it("contact is unique per tenant and wa_id, not across tenants", async () => {
		const a = await insertTenant("contact-a");
		const b = await insertTenant("contact-b");
		const values = { waId: "5511999990001", phone: "+5511999990001" };
		await db.insert(contact).values({ tenantId: a.id, ...values });

		await expect(
			db.insert(contact).values({ tenantId: a.id, ...values }),
		).rejects.toMatchObject(UNIQUE_VIOLATION);
		await expect(
			db.insert(contact).values({ tenantId: b.id, ...values }),
		).resolves.toBeDefined();
	});

	it("wa_message_id is globally unique", async () => {
		const a = await insertTenant("wamid-a");
		const b = await insertTenant("wamid-b");
		const ca = await insertConversation(a.id, "5511999990002");
		const cb = await insertConversation(b.id, "5511999990002");
		const base = {
			direction: "inbound" as const,
			type: "text",
			status: "received" as const,
			waMessageId: "wamid.schema-test-1",
		};
		await db.insert(message).values({
			tenantId: a.id,
			conversationId: ca.conversation.id,
			...base,
		});

		await expect(
			db.insert(message).values({
				tenantId: b.id,
				conversationId: cb.conversation.id,
				...base,
			}),
		).rejects.toMatchObject(UNIQUE_VIOLATION);
	});

	it("idempotency_key is unique per tenant", async () => {
		const a = await insertTenant("idem-a");
		const b = await insertTenant("idem-b");
		const ca = await insertConversation(a.id, "5511999990003");
		const cb = await insertConversation(b.id, "5511999990003");
		const base = {
			direction: "outbound" as const,
			type: "text",
			status: "pending" as const,
			idempotencyKey: "6f1c2c1e-3b8a-4c39-9d0e-2a4b5c6d7e8f",
		};
		await db.insert(message).values({
			tenantId: a.id,
			conversationId: ca.conversation.id,
			...base,
		});

		await expect(
			db.insert(message).values({
				tenantId: a.id,
				conversationId: ca.conversation.id,
				...base,
			}),
		).rejects.toMatchObject(UNIQUE_VIOLATION);
		await expect(
			db.insert(message).values({
				tenantId: b.id,
				conversationId: cb.conversation.id,
				...base,
			}),
		).resolves.toBeDefined();
	});

	it("rejects unknown message direction and status", async () => {
		const t = await insertTenant("msg-check");
		const { conversation: conv } = await insertConversation(
			t.id,
			"5511999990004",
		);
		await expect(
			db.execute(
				sql`insert into message (tenant_id, conversation_id, direction, type, status) values (${t.id}, ${conv.id}, 'sideways', 'text', 'received')`,
			),
		).rejects.toMatchObject(CHECK_VIOLATION);
		await expect(
			db.execute(
				sql`insert into message (tenant_id, conversation_id, direction, type, status) values (${t.id}, ${conv.id}, 'inbound', 'text', 'lost')`,
			),
		).rejects.toMatchObject(CHECK_VIOLATION);
	});

	it("deleting the tenant removes connection, contacts, conversations and messages", async () => {
		const t = await insertTenant("wa-cascade");
		await db.insert(whatsappConnection).values(connectionValues(t.id, "555"));
		const { conversation: conv } = await insertConversation(
			t.id,
			"5511999990005",
		);
		await db.insert(message).values({
			tenantId: t.id,
			conversationId: conv.id,
			direction: "inbound",
			type: "text",
			body: "Oi",
			status: "received",
		});

		await db.delete(tenant).where(eq(tenant.id, t.id));

		const counts = await Promise.all([
			db
				.select()
				.from(whatsappConnection)
				.where(eq(whatsappConnection.tenantId, t.id)),
			db.select().from(contact).where(eq(contact.tenantId, t.id)),
			db.select().from(conversation).where(eq(conversation.tenantId, t.id)),
			db.select().from(message).where(eq(message.tenantId, t.id)),
		]);
		expect(counts.map((rows) => rows.length)).toEqual([0, 0, 0, 0]);
	});
});
