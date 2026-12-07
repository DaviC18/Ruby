import { sql } from "drizzle-orm";
import {
	boolean,
	check,
	index,
	jsonb,
	pgTable,
	text,
	timestamp,
	unique,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { tenant } from "./tenant";

// Mirrored in @ruby/shared (whatsapp.ts); keep both lists in sync.
const CONNECTION_STATUSES = ["connected", "disconnected"] as const;
const MESSAGE_DIRECTIONS = ["inbound", "outbound"] as const;
const MESSAGE_STATUSES = [
	"received",
	"pending",
	"sending",
	"sent",
	"delivered",
	"read",
	"failed",
	"unknown",
] as const;

export const whatsappConnection = pgTable(
	"whatsapp_connection",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		tenantId: uuid("tenant_id")
			.notNull()
			.references(() => tenant.id, { onDelete: "cascade" }),
		wabaId: text("waba_id").notNull(),
		phoneNumberId: text("phone_number_id").notNull(),
		displayPhoneNumber: text("display_phone_number").notNull(),
		verifiedName: text("verified_name"),
		// Ciphertext only: the API encrypts these before writing them.
		accessTokenEnc: text("access_token_enc"),
		registrationPinEnc: text("registration_pin_enc"),
		coexistence: boolean("coexistence").notNull().default(false),
		status: text("status", { enum: CONNECTION_STATUSES }).notNull(),
		connectedAt: timestamp("connected_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date()),
	},
	(t) => [
		unique("whatsapp_connection_tenant_id_unique").on(t.tenantId),
		// Partial: a disconnected row must not hold the number for another tenant.
		uniqueIndex("whatsapp_connection_phone_number_id_connected_unique")
			.on(t.phoneNumberId)
			.where(sql`${t.status} = 'connected'`),
		check(
			"whatsapp_connection_status_check",
			sql`${t.status} in ('connected', 'disconnected')`,
		),
	],
);

export const contact = pgTable(
	"contact",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		tenantId: uuid("tenant_id")
			.notNull()
			.references(() => tenant.id, { onDelete: "cascade" }),
		// Digits only, exactly as Meta sends it.
		waId: text("wa_id").notNull(),
		// E.164: "+" + waId.
		phone: text("phone").notNull(),
		// WhatsApp profile name, refreshed on every inbound message.
		profileName: text("profile_name"),
		// Set by the owner or the bot (Phase 4); wins over profileName.
		name: text("name"),
		tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
		optOutAt: timestamp("opt_out_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(t) => [unique("contact_tenant_id_wa_id_unique").on(t.tenantId, t.waId)],
);

export const conversation = pgTable(
	"conversation",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		tenantId: uuid("tenant_id")
			.notNull()
			.references(() => tenant.id, { onDelete: "cascade" }),
		contactId: uuid("contact_id")
			.notNull()
			.references(() => contact.id, { onDelete: "cascade" }),
		state: text("state").notNull().default("idle"),
		context: jsonb("context")
			.$type<Record<string, unknown>>()
			.notNull()
			.default({}),
		botPausedUntil: timestamp("bot_paused_until", { withTimezone: true }),
		lastInboundAt: timestamp("last_inbound_at", { withTimezone: true }),
		lastMessageAt: timestamp("last_message_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(t) => [
		// One conversation per contact in Phase 2; Phase 3 may relax this.
		unique("conversation_tenant_id_contact_id_unique").on(
			t.tenantId,
			t.contactId,
		),
		index("conversation_tenant_id_last_message_at_idx").on(
			t.tenantId,
			t.lastMessageAt.desc(),
		),
		// Backs the contact FK so deleting a contact does not scan conversations.
		index("conversation_contact_id_idx").on(t.contactId),
	],
);

export const message = pgTable(
	"message",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		tenantId: uuid("tenant_id")
			.notNull()
			.references(() => tenant.id, { onDelete: "cascade" }),
		conversationId: uuid("conversation_id")
			.notNull()
			.references(() => conversation.id, { onDelete: "cascade" }),
		direction: text("direction", { enum: MESSAGE_DIRECTIONS }).notNull(),
		// "text", "interactive", "image", ... (open set, follows Meta).
		type: text("type").notNull(),
		body: text("body"),
		payload: jsonb("payload")
			.$type<Record<string, unknown>>()
			.notNull()
			.default({}),
		waMessageId: text("wa_message_id"),
		status: text("status", { enum: MESSAGE_STATUSES }).notNull(),
		error: text("error"),
		// Set on the pending -> sending claim (Task 10); the reaper reads it.
		claimedAt: timestamp("claimed_at", { withTimezone: true }),
		idempotencyKey: uuid("idempotency_key"),
		sentByUserId: text("sent_by_user_id").references(() => user.id, {
			onDelete: "set null",
		}),
		// For inbound messages: the timestamp Meta reports.
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(t) => [
		// Webhook idempotency: Meta ids are global, so not scoped by tenant.
		unique("message_wa_message_id_unique").on(t.waMessageId),
		unique("message_tenant_id_idempotency_key_unique").on(
			t.tenantId,
			t.idempotencyKey,
		),
		index("message_conversation_id_created_at_idx").on(
			t.conversationId,
			t.createdAt,
		),
		// Backs the user FK so deleting a user does not scan messages.
		index("message_sent_by_user_id_idx").on(t.sentByUserId),
		check(
			"message_direction_check",
			sql`${t.direction} in ('inbound', 'outbound')`,
		),
		check(
			"message_status_check",
			sql`${t.status} in ('received', 'pending', 'sending', 'sent', 'delivered', 'read', 'failed', 'unknown')`,
		),
	],
);

export type WhatsappConnection = typeof whatsappConnection.$inferSelect;
export type NewWhatsappConnection = typeof whatsappConnection.$inferInsert;
export type Contact = typeof contact.$inferSelect;
export type NewContact = typeof contact.$inferInsert;
export type Conversation = typeof conversation.$inferSelect;
export type NewConversation = typeof conversation.$inferInsert;
export type Message = typeof message.$inferSelect;
export type NewMessage = typeof message.$inferInsert;
