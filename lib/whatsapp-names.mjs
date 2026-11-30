// What went wrong with WhatsApp is in how the code ends. The beginning depends on the version of the API: an older one
// uses a word of nine letters of its own. Neither is ever shown.
const prefix = "(?:whatsapp|e[a-z]{8})";
const codes = new RegExp("^" + prefix + "_(reconciliation_limit|invalid_response|inconsistent_page|window_limit|unavailable|instance_mismatch|unconfigured|send_unconfirmed)$");
const older = /^e[a-z]{8}_/, sources = new RegExp("^" + prefix + "$");
/** How a code about WhatsApp ends, or null when it is about something else. */
export const whatsappError = code => typeof code === "string" ? codes.exec(code)?.[1] ?? (older.test(code) ? "other" : null) : null;
export const fromWhatsApp = source => typeof source === "string" && sources.test(source);
