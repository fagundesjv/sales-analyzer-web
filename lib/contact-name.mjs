// What the channel gives when it knows nobody: never shown to a person.
const raw = /@(?:lid|s\.whatsapp\.net|c\.us|g\.us)$/i;
export const unnamed = "Contato sem nome";
/** A title that came alone, without the name of the person beside it. */
export const personName = title => {
  const text = (title ?? "").trim();
  return text && !raw.test(text) ? text : unnamed;
};
/** Where the API has the name of the person, the title is only the identifier of the conversation, even when there is no name. */
export function contactName(item) {
  const own = typeof item?.displayName === "string" ? item.displayName.trim() : "";
  return own || (item && !Object.hasOwn(item,"displayName") ? personName(item.title) : unnamed);
}
