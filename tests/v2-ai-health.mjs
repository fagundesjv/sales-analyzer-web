// Paired release entry point. Run both the operational health and the staff-only AI controls.
await import("./v2-motor.mjs");
await import("./v2-ai-admin.mjs");
