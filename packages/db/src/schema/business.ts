import { sql } from "drizzle-orm";
import {
	boolean,
	check,
	index,
	integer,
	pgTable,
	smallint,
	text,
	time,
	timestamp,
	unique,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { tenant } from "./tenant";

export const membership = pgTable(
	"membership",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		tenantId: uuid("tenant_id")
			.notNull()
			.references(() => tenant.id, { onDelete: "cascade" }),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		// Only owners in v1; staff is a future role (spec 8.5).
		role: text("role", { enum: ["owner"] })
			.notNull()
			.default("owner"),
	},
	(t) => [
		unique("membership_tenant_id_user_id_unique").on(t.tenantId, t.userId),
		index("membership_tenant_id_idx").on(t.tenantId),
		index("membership_user_id_idx").on(t.userId),
		check("membership_role_check", sql`${t.role} in ('owner')`),
	],
);

export const businessHours = pgTable(
	"business_hours",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		tenantId: uuid("tenant_id")
			.notNull()
			.references(() => tenant.id, { onDelete: "cascade" }),
		weekday: smallint("weekday").notNull(),
		open: time("open").notNull(),
		close: time("close").notNull(),
	},
	(t) => [
		index("business_hours_tenant_id_idx").on(t.tenantId),
		check("business_hours_weekday_check", sql`${t.weekday} between 0 and 6`),
		check("business_hours_close_after_open_check", sql`${t.close} > ${t.open}`),
	],
);

export const service = pgTable(
	"service",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		tenantId: uuid("tenant_id")
			.notNull()
			.references(() => tenant.id, { onDelete: "cascade" }),
		name: text("name").notNull(),
		durationMin: integer("duration_min").notNull(),
		priceBrlCents: integer("price_brl_cents"),
		modality: text("modality", { enum: ["in_person", "online"] }).notNull(),
		active: boolean("active").notNull().default(true),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(t) => [
		index("service_tenant_id_idx").on(t.tenantId),
		check(
			"service_modality_check",
			sql`${t.modality} in ('in_person', 'online')`,
		),
		check("service_duration_min_check", sql`${t.durationMin} > 0`),
		check(
			"service_price_brl_cents_check",
			sql`${t.priceBrlCents} is null or ${t.priceBrlCents} >= 0`,
		),
	],
);

export type Membership = typeof membership.$inferSelect;
export type NewMembership = typeof membership.$inferInsert;
export type BusinessHours = typeof businessHours.$inferSelect;
export type NewBusinessHours = typeof businessHours.$inferInsert;
export type Service = typeof service.$inferSelect;
export type NewService = typeof service.$inferInsert;
