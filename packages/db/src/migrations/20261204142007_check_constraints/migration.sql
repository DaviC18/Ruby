ALTER TABLE "business_hours" ADD CONSTRAINT "business_hours_weekday_check" CHECK ("weekday" between 0 and 6);--> statement-breakpoint
ALTER TABLE "business_hours" ADD CONSTRAINT "business_hours_close_after_open_check" CHECK ("close" > "open");--> statement-breakpoint
ALTER TABLE "service" ADD CONSTRAINT "service_modality_check" CHECK ("modality" in ('in_person', 'online'));--> statement-breakpoint
ALTER TABLE "service" ADD CONSTRAINT "service_duration_min_check" CHECK ("duration_min" > 0);--> statement-breakpoint
ALTER TABLE "service" ADD CONSTRAINT "service_price_brl_cents_check" CHECK ("price_brl_cents" is null or "price_brl_cents" >= 0);--> statement-breakpoint
ALTER TABLE "tenant" ADD CONSTRAINT "tenant_plan_id_check" CHECK ("plan_id" in ('free', 'pro', 'business'));