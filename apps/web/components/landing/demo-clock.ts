import { demoNow } from "@/lib/demo-data";

// The landing is prerendered, so its sample panel runs on a fixed clock
// (14:10 in São Paulo) instead of the time of the build.
export const LANDING_DEMO_NOW = demoNow(Date.UTC(2026, 0, 15, 17, 10));
