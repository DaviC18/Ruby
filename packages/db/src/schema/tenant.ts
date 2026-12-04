import { sql } from "drizzle-orm";
import { check, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const tenant = pgTable(
	"tenant",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		name: text("name").notNull(),
		slug: text("slug").notNull().unique(),
		timezone: text("timezone").notNull().default("America/Sao_Paulo"),
		planId: text("plan_id", { enum: ["free", "pro", "business"] })
			.notNull()
			.default("free"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(t) => [
		check(
			"tenant_plan_id_check",
			sql`${t.planId} in ('free', 'pro', 'business')`,
		),
	],
);

export type Tenant = typeof tenant.$inferSelect;
export type NewTenant = typeof tenant.$inferInsert;
