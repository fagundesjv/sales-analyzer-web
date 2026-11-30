// One field takes the site or the Instagram, as the person has it at hand.
export function presence(value) {
  const text = value.trim();
  if (!text) return {};
  if (/^@?[A-Za-z0-9._]{1,30}$/.test(text) && (text.startsWith("@") || !text.includes("."))) return {instagram:"@" + text.replace(/^@/,"")};
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : "https://" + text);
    if (!url.hostname.includes(".")) throw Error();
    const profile = /(^|\.)instagram\.com$/i.test(url.hostname) && url.pathname.split("/")[1];
    return profile ? {instagram:"@" + profile} : {website:url.href.replace(/\/$/,"")};
  } catch {return {error:"Informe um site ou o @ do Instagram."};}
}
/** One or two letters of the name. Emoji, numbers of a list and symbols stay out. */
export function initials(name) {
  const words = name.normalize("NFC").match(/[\p{L}\p{N}]+/gu)?.filter(word => /\p{L}/u.test(word)) ?? [];
  const [first,...rest] = words;
  if (!first) return "";
  const second = rest.findLast(word => word.length > 2) ?? rest.at(-1);
  return (first[0] + (second?.[0] ?? "")).toLocaleLowerCase("pt-BR");
}
/** Says the limit and the size, so nothing is cut in silence. */
export function tooLong(value, limit) {
  const size = [...value.trim()].length;
  return size > limit ? "Use até " + limit + " caracteres. Este tem " + size + "." : "";
}
