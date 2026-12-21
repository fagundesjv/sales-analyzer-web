// What the channel gives when it knows nobody: never shown to a person.
const raw = /@(?:lid|s\.whatsapp\.net|c\.us|g\.us)$/i;
export const unnamed = "Contato sem nome";
/** A person without a name is still told apart by the phone: "5511987654321@s.whatsapp.net" reads "+55 11 98765-4321". A hidden identifier (@lid) has no phone. */
export function phoneOf(title) {
  const digits = String(title ?? "").trim().match(/^(\d{10,15})@(?:s\.whatsapp\.net|c\.us)$/i)?.[1];
  if (!digits) return null;
  const br = digits.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return br ? `+55 ${br[1]} ${br[2]}-${br[3]}` : "+" + digits;
}
/** A title that came alone, without the name of the person beside it. */
export const personName = title => {
  const text = (title ?? "").trim();
  return text && !raw.test(text) ? text : phoneOf(text) ?? unnamed;
};
/** A line of the desk, whose contact comes alone: the identifier of the channel never reaches the screen. */
export const named = item => ({...item, contact:personName(item.contact)});
/** Where the API has the name of the person, the title is only the identifier of the conversation, even when there is no name. */
export function contactName(item) {
  const own = typeof item?.displayName === "string" ? item.displayName.trim() : "";
  return own || (item && !Object.hasOwn(item,"displayName") ? personName(item.title) : phoneOf(item?.title) ?? unnamed);
}
