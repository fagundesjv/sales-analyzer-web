/** A day as it is typed in a form: 2026-12-19 is 19/12/2026. */
export const typed = iso => iso.split("-").reverse().join("/");
/** Chooses a day in the calendar of a period, going back as many months as it takes. The first call opens it. */
export async function pickDay(page, iso) {
  const calendar = page.getByRole("dialog", {name:"Escolher período", exact:true}), day = calendar.locator('[data-date="' + iso + '"]:not([data-outside="true"])');
  if (!await calendar.count()) await page.getByRole("group", {name:"Dias do período", exact:true}).getByRole("button").first().click();
  await calendar.waitFor();
  for (let n = 0; n < 120 && !await day.count(); n++) await calendar.getByRole("button", {name:"Mês anterior", exact:true}).click();
  await day.click();
}
