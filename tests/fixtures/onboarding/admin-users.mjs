// The users and the gains of the Central, in memory, in the shape of the package's contract (openapi-adm7.json): who is in the companies, since when, how they use it, and what they won.
// Everything is made up from what the companies of admin.mjs have; what the V2 does not measure comes null, never zero. Test values, with no meaning outside the tests.
const DAY = 86400000, today = () => new Date().toISOString().slice(0, 10), dayOf = (iso, plus = 0) => new Date(Date.parse(iso.slice(0, 10) + "T00:00:00Z") + plus * DAY).toISOString().slice(0, 10);
const between = (day, from, to) => day >= from && day <= to;
const dateLabel = day => day.slice(8, 10) + "/" + day.slice(5, 7) + "/" + day.slice(0, 4);
// The whole of a total, shared by the weights: the last one takes what is left, so the parts always add up.
const split = (total, weights) => {const sumOf = weights.reduce((a, b) => a + b, 0) || 1;let left = total;return weights.map((w, i) => {const part = i === weights.length - 1 ? left : Math.min(left, Math.round(total * w / sumOf));left -= part;return part;});};

export function createUsers({companies, audit, hashOf, ago, reportOf, numbersOf, weight, reviewing}) {
  // Nothing seen is in the future: today's signal is at most a little before the fixture was born, always the same instant, so two answers order the people the same way.
  const cap = new Date(Date.now() - 600000).toISOString(), notAfterNow = iso => iso > cap ? cap : iso;
  // The window of the question: days (1, 7, 14, 30, 90), a range of dates, or everything. Days of the calendar, in UTC for the tests.
  const first = () => dayOf([...everyone().values()].map(x => x.createdAt ?? ago(24 * 30)).sort()[0]);
  const periodOf = (params, {monthsAfter = 180} = {}) => {
    const to0 = today();
    let from, to = to0, label;
    if (params.get("all") === "true") {from = first();label = "Todo o período";}
    else if (params.get("from")) {from = params.get("from");to = params.get("to") ?? to0;label = dateLabel(from) + " a " + dateLabel(to);}
    else {const days = Number(params.get("days") ?? 30);from = dayOf(to0, -(days - 1));label = days === 1 ? "Hoje" : "Últimos " + days + " dias";}
    const span = Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / DAY) + 1, all = params.get("all") === "true";
    return {from, to, label, span, all, bucket:span > monthsAfter ? "month" : "day", previousFrom:all ? null : dayOf(from, -span), previousTo:all ? null : dayOf(from, -1)};
  };
  // Measured since: the first signal. Before it nobody has "used" or "not used", only "not measured".
  const measuredSince = ago(24 * 45);
  const measuredDay = dayOf(measuredSince);
  const everyone = () => {
    const found = new Map();for (const c of companies.values()) for (const one of c.crew) if (!found.has(one.id)) found.set(one.id, {...one, member:one, createdAt:null});
    for (const [id, row] of found) {
      Object.assign(row, derive(row.member));
      // Someone who is in two companies has been coming in: that is how a person ends up in two.
      if ([...companies.values()].filter(c => c.crew.includes(row.member)).length > 1) Object.assign(row, {never:false, pending:false, signedInAt:row.signedInAt ?? ago(5)});
    }
    // Whoever left every company is still a person of the platform, with where she was.
    for (const [id, gone] of left) if (!found.has(id)) {const row = {...gone.member, member:gone.member, createdAt:null};Object.assign(row, derive(gone.member));found.set(id, row);}
    return found;
  };
  const left = new Map();
  const derive = one => {
    const seed = hashOf(one.email), never = seed % 6 === 1, pending = seed % 9 === 4;
    return {seed, never:never || pending, pending, createdAt:seed % 13 === 5 ? null : ago(24 * (1 + seed % 70) + seed % 19), signedInAt:never || pending ? null : ago(1 + seed % 600)};
  };
  // Did this person use the platform that day? A pattern of the person's own, only after the first signal and only if they ever came in.
  const restsAfter = row => {const c = [...companies.values()].find(x => x.crew.includes(row.member)), at = c && {suspended:16, paused:4}[c.situation];return at ? dayOf(today(), -at) : null;};
  const used = (row, day) => !row.never && !(restsAfter(row) && day > restsAfter(row)) && day >= measuredDay && day <= today() && hashOf(row.email + day) % 7 < 3 + row.seed % 2;
  const daysIn = (row, from, to) => {const list = [];for (let day = from; day <= to; day = dayOf(day, 1)) if (used(row, day)) list.push(day);return list;};
  const lastSeen = row => {for (let i = 0; i < 60; i++) {const day = dayOf(today(), -i);if (used(row, day)) return notAfterNow(new Date(Date.parse(day + "T00:00:00Z") + (9 + row.seed % 9) * 3600000).toISOString());}return null;};
  const placesOf = row => [...companies.values()].filter(c => c.crew.includes(row.member));
  const zoeOf = c => c.situation === "paused" ? "pausado" : ["setup", "suspended"].includes(c.situation) ? "desligado" : "ligado";
  const active14Of = (c, rows) => c.crew.map(x => rows.get(x.id)).filter(x => daysIn(x, dayOf(today(), -13), today()).length > 0).length;
  const reviewOf = (c, rows) => zoeOf(c) === "ligado" && (active14Of(c, rows) === 0 || reviewing(c));
  const companyRow = (c, rows) => {
    const mine = c.crew.map(x => rows.get(x.id)), contact = c.crew.find(x => x.role === "manager"), seen = mine.map(lastSeen).filter(Boolean).sort().at(-1) ?? null, signed = mine.map(x => x.signedInAt).filter(Boolean).sort().at(-1) ?? null;
    const active14 = active14Of(c, rows), zoe = zoeOf(c);
    return {id:c.id, name:c.name, createdAt:ago(24 * 30), contact:contact ? {name:contact.name, email:contact.email} : null, members:c.crew.length, managers:c.crew.filter(x => x.role === "manager").length, sellers:c.crew.filter(x => x.role === "seller").length,
      activeMembers14d:active14, lastSeenAt:seen, lastSignInAt:signed, connected:c.lines.some(x => x.status === "connected"), zoe, review:reviewOf(c, rows)};
  };
  const timeline = (period, rows) => {
    const entries = [];
    for (let day = period.from; day <= period.to; day = dayOf(day, 1)) entries.push(day);
    const key = day => period.bucket === "month" ? day.slice(0, 7) + "-01" : day, buckets = [...new Set(entries.map(key))];
    return buckets.map(bucket => {
      const mine = entries.filter(day => key(day) === bucket), before = mine.map(day => dayOf(day, -period.span));
      const signups = [...rows.values()].filter(x => x.createdAt && mine.includes(dayOf(x.createdAt))).length, previous = period.all ? null : [...rows.values()].filter(x => x.createdAt && before.includes(dayOf(x.createdAt))).length;
      const active = [...rows.values()].filter(x => mine.some(day => used(x, day))).length;
      return {day:bucket, signups, previousSignups:previous, active:mine.every(day => day < measuredDay) ? null : active};
    });
  };
  const roleOfIn = (row, c) => c.crew.find(x => x.id === row.id)?.role;
  const listRow = (row, period, rows) => {
    const places = placesOf(row), mine = daysIn(row, period.from, period.to), blocked = row.member.suspendedAt !== null;
    return {id:row.id, name:row.name, email:row.email, createdAt:row.createdAt, lastSignInAt:row.signedInAt, lastSeenAt:lastSeen(row), activeDays:mine.length, inactive14d:!row.never && daysIn(row, dayOf(today(), -13), today()).length === 0, account:blocked ? "blocked" : row.pending ? "pending" : "confirmed",
      companies:places.map(c => ({id:c.id, role:roleOfIn(row, c), name:c.name, connected:c.lines.some(x => x.status === "connected"), zoe:zoeOf(c), review:reviewOf(c, rows)})), _used:mine.length > 0, _places:places};
  };
  const strip = ({_used, _places, ...row}) => row;

  function usersRoute(url) {
    const p = url.searchParams, period = periodOf(p), rows = everyone(), q = (p.get("q") ?? "").toLowerCase();
    const list = [...rows.values()], inPeriod = x => x.createdAt && between(dayOf(x.createdAt), period.from, period.to), wasBefore = x => x.createdAt && !period.all && between(dayOf(x.createdAt), period.previousFrom, period.previousTo);
    const signups = list.filter(inPeriod), previous = period.all ? null : list.filter(wasBefore).length, measuredAll = period.from >= measuredDay, companyRows = [...companies.values()].map(c => companyRow(c, rows));
    const usedIn = x => daysIn(x, period.from, period.to).length > 0, signed = list.filter(x => !x.never), usingNow = signed.filter(usedIn).length;
    const insights = {from:period.from, to:period.to, label:period.label, bucket:period.bucket, measuredSince, signInsSince:ago(24 * 200), total:list.length, withoutDate:list.filter(x => !x.createdAt).length,
      signupsToday:list.filter(x => x.createdAt && dayOf(x.createdAt) === today()).length, signups:signups.length, previousSignups:previous, signupChange:previous ? Math.round((signups.length - previous) / previous * 1000) / 10 : null,
      active:usingNow, usage:{active:usingNow, inactive:measuredAll ? signed.length - usingNow : 0, never:list.length - signed.length, unmeasured:measuredAll ? 0 : signed.length - usingNow},
      inactive14d:signed.filter(x => daysIn(x, dayOf(today(), -13), today()).length === 0).length, pending:list.filter(x => x.pending).length, neverSignedIn:list.filter(x => x.never).length,
      activation:{registered:signups.length, confirmed:signups.filter(x => !x.pending).length, signedIn:signups.filter(x => !x.never).length, used:signups.filter(x => usedIn(x)).length},
      zoe:{using:companyRows.filter(x => x.zoe === "ligado" && !x.review).length, review:companyRows.filter(x => x.review).length, observing:companyRows.filter(x => x.zoe === "pausado").length, without:companyRows.filter(x => x.zoe === "desligado").length},
      zoeCompanies:companyRows.filter(x => x.zoe !== "desligado").length, zoeReviewCompanies:companyRows.filter(x => x.review).length, timeline:timeline(period, rows)};
    let items = list.map(x => listRow(x, period, rows)).filter(x => (!q || x.name.toLowerCase().includes(q) || x.email.toLowerCase().includes(q) || x.companies.some(c => c.name.toLowerCase().includes(q)))
      && (!p.get("account") || x.account === p.get("account")) && (!p.get("companyId") || x.companies.some(c => c.id === p.get("companyId"))) && (!p.get("role") || x.companies.some(c => c.role === p.get("role")))
      && (!p.get("connection") || x.companies.some(c => c.connected) === (p.get("connection") === "connected")) && (!p.get("zoe") || x.companies.some(c => c.zoe === "ligado") === (p.get("zoe") === "active"))
      && (p.get("signup") !== "today" || (x.createdAt && dayOf(x.createdAt) === today())) && (p.get("signup") !== "period" || (x.createdAt && between(dayOf(x.createdAt), period.from, period.to)))
      && (p.get("activity") !== "period" || x._used) && (p.get("activity") !== "inactive" || (!rows.get(x.id).never && !x._used && measuredAll)) && (p.get("activity") !== "never" || rows.get(x.id).never) && (p.get("activity") !== "unmeasured" || (!measuredAll && !rows.get(x.id).never && !x._used))
      && (p.get("focus") !== "zoe_review" || x.companies.some(c => c.review)));
    const order = p.get("sort") ?? "last_access_desc", stamp = x => x.lastSeenAt ?? "", made = x => x.createdAt ?? "";
    items.sort((a, b) => (order === "last_access_asc" ? (stamp(a) || "9").localeCompare(stamp(b) || "9") : order === "created_desc" ? made(b).localeCompare(made(a)) : order === "created_asc" ? (made(a) || "9").localeCompare(made(b) || "9") : stamp(b).localeCompare(stamp(a))) || a.name.localeCompare(b.name, "pt-BR"));
    const page = Number(p.get("page") ?? 1), limit = 10;
    return {insights, companies:companyRows.filter(c => !q || c.name.toLowerCase().includes(q) || (c.contact?.name ?? "").toLowerCase().includes(q) || (c.contact?.email ?? "").toLowerCase().includes(q)), total:items.length, page, limit, items:items.slice((page - 1) * limit, page * limit).map(strip)};
  }

  function fileRoute(id, url) {
    const row = everyone().get(id);if (!row) return null;
    const p = url.searchParams, days = Number(p.get("days") ?? 30), scope = p.get("scope") === "platform" ? "platform" : "companies", to = today(), from = dayOf(to, -(days - 1)), page = Number(p.get("page") ?? 1), limit = 10;
    const places = placesOf(row).filter(c => !p.get("companyId") || c.id === p.get("companyId")), mine = daysIn(row, from, to).sort().reverse();
    const records = scope === "platform" ? mine.map(day => ({id:id + ":" + day, companyId:null, company:null, role:null, startedAt:notAfterNow(day + "T09:00:00.000Z"), lastSeenAt:notAfterNow(day + "T" + String(9 + row.seed % 8).padStart(2, "0") + ":30:00.000Z")}))
      : mine.flatMap(day => places.map(c => ({id:id + ":" + c.id + ":" + day, companyId:c.id, company:c.name, role:roleOfIn(row, c), startedAt:notAfterNow(day + "T" + String(8 + row.seed % 4).padStart(2, "0") + ":10:00.000Z"), lastSeenAt:notAfterNow(day + "T" + String(10 + row.seed % 7).padStart(2, "0") + ":40:00.000Z")})));
    const changes = audit.filter(x => x.target === id && x.action !== "desk_read").slice(0, 10).map(x => ({id:x.id, action:x.action, route:x.route, actor:x.staff.name, reason:x.reason, at:x.at}));
    return {person:{id:row.id, name:row.name, email:row.email, suspendedAt:row.member.suspendedAt, companies:placesOf(row).map(c => ({id:c.id, name:c.name, role:roleOfIn(row, c), occupies:c.crew.find(x => x.id === id).occupies, lines:c.lines.filter(x => x.members.some(m => m.id === id)).map(({id, name, type, status}) => ({id, name, type, status}))})),
      createdAt:row.createdAt, lastSignInAt:row.signedInAt, lastSeenAt:lastSeen(row), openSessions:row.never ? 0 : 1 + row.seed % 2, leftCompanies:left.get(id)?.places ?? []},
      since:measuredSince, days, scope, page, limit, wholePeriodMeasured:from >= measuredDay, activeDays:mine.length, usageMs:null, focusMs:null, total:records.length, dates:mine, records:records.slice((page - 1) * limit, page * limit), changes};
  }

  function rename(id, name, who, note) {
    const row = everyone().get(id);if (!row) return false;
    const was = row.name;row.member.name = name;
    for (const c of placesOf(row)) {
      for (const line of c.lines) {line.members = line.members.map(m => m.id === id ? {id, name} : m);if (line.responsible === was) line.responsible = name;}
      c.history.unshift({at:new Date().toISOString(), actor:who.name, action:"Mudou o nome de uma pessoa", reason:""});note(who, c.id, "user_rename", {target:id});
    }
    return true;
  }

  function gainsRoute(url) {
    const period = periodOf(url.searchParams, {monthsAfter:90}), span = period.all ? 180 : period.span;
    const keys = [], entries = [];for (let day = period.all ? dayOf(today(), -(span - 1)) : period.from; day <= period.to; day = dayOf(day, 1)) entries.push(day);
    const key = day => period.bucket === "month" ? day.slice(0, 7) + "-01" : day;for (const day of entries) if (!keys.includes(key(day))) keys.push(key(day));
    const weights = keys.map((k, i) => 1 + hashOf(k) % 5 * (i % 3 === 0 ? 0 : 1)), list = [...companies.values()].map(c => {
      const report = reportOf(c, Math.max(1, span)), f = weight(c), numbers = numbersOf(c), won = Math.round(Number(report.results.won.amountCents) * f), sales = Math.round(report.results.won.count * f);
      const cents = split(won, weights), count = split(sales, weights);
      return {id:c.id, name:c.name, operational:c.lines.some(x => x.status === "connected") && ["trial", "invoiced", "exempt"].includes(c.situation), riskCents:numbers?.valorEmRiscoCents ?? null, leadsAtRisk:numbers?.leadsEmRisco ?? null, readingAt:c.lastReadingAt,
        wonCents:String(won), sales, daily:keys.map((k, i) => ({day:k, wonCents:String(cents[i]), sales:count[i]}))};
    });
    const sellers = [...companies.values()].flatMap(c => c.crew.filter(x => x.role === "seller").map(x => ({id:x.id, name:x.name}))).filter((x, i, all) => all.findIndex(y => y.id === x.id) === i && hashOf(x.name) % 3 === 0);
    const total = list.reduce((a, c) => a + Number(c.wonCents), 0), count = list.reduce((a, c) => a + c.sales, 0), shares = split(total, sellers.map(x => 1 + hashOf(x.name) % 4)), counts = split(count, sellers.map(x => 1 + hashOf(x.name) % 4));
    const risks = list.filter(c => c.riskCents !== null);
    return {from:period.all ? keys[0] : period.from, to:period.to, label:period.label, bucket:period.bucket, wonCents:String(total), sales:count, daily:keys.map((k, i) => ({day:k, wonCents:String(list.reduce((a, c) => a + Number(c.daily[i].wonCents), 0)), sales:list.reduce((a, c) => a + c.daily[i].sales, 0)})),
      riskCents:risks.length ? risks.reduce((a, c) => a + c.riskCents, 0) : null, companies:list, people:sellers.map((x, i) => ({id:x.id, name:x.name, wonCents:String(shares[i]), sales:counts[i]})).filter(x => x.sales > 0).sort((a, b) => Number(b.wonCents) - Number(a.wonCents))};
  }
  // A person taken out of a company is remembered with the company she left.
  const departed = (one, c) => {const gone = left.get(one.id) ?? {member:one, places:[]};gone.places.push({id:c.id, name:c.name, at:new Date().toISOString()});left.set(one.id, gone);};
  // ---- Use and focus (adm5): what each person did in the platform, never what a conversation said. Nothing is measured before the first signal: those figures come null. ----
  const hoursOf = (row, day) => day < measuredDay || row.never ? null : used(row, day) ? (20 + hashOf(row.email + day) % 70) * 60000 : 0;
  const focusOf = (row, day) => hoursOf(row, day) === null ? null : hoursOf(row, day) > 0 && hashOf(row.email + "f" + day) % 3 === 0 ? (10 + hashOf(row.email + day) % 30) * 60000 : 0;
  const peopleUsage = (row, from, to) => {
    const days = [];for (let day = from; day <= to; day = dayOf(day, 1)) days.push(day);
    const usage = days.map(day => hoursOf(row, day)), focus = days.map(day => focusOf(row, day)), measured = usage.some(x => x !== null);
    const rounds = focus.filter(x => x > 0).length, opened = usage.reduce((sum, x) => sum + (x ? Math.round(x / 90000) : 0), 0), sent = Math.round(opened * .6), concluded = Math.round(opened * .25);
    return {days, usage, focus, usageMs:measured ? usage.reduce((sum, x) => sum + (x ?? 0), 0) : null, focusMs:measured ? focus.reduce((sum, x) => sum + (x ?? 0), 0) : null, rounds, completed:Math.max(0, rounds - (row.seed % 2)), opened, sent, concluded, wonCents:String(concluded * 18000)};
  };
  // What was done in some days, from the time of use of each: the same shares as the totals of a person.
  const actsOf = at => {
    const opened = at.reduce((sum, x) => sum + (x.usage ? Math.round(x.usage / 90000) : 0), 0), concluded = at.reduce((sum, x) => sum + (x.usage ? Math.round(x.usage / 360000) : 0), 0), rounds = at.filter(x => x.focus > 0).length;
    return {rounds, completed:rounds, opened, sent:Math.round(opened * .6), concluded, wonCents:String(concluded * 18000)};
  };
  const bucketKey = (period, day) => period.bucket === "month" ? day.slice(0, 7) + "-01" : day;
  function usageRoute(url) {
    const p = url.searchParams, period = periodOf(p), rows = [...everyone().values()].filter(x => x.member.role !== "manager" || true), q = (p.get("q") ?? "").toLowerCase();
    const per = rows.map(row => ({row, ...peopleUsage(row, period.from, period.to)})), keys = [...new Set(per[0].days.map(day => bucketKey(period, day)))];
    const sum = (list, pick) => list.reduce((total, x) => total + (pick(x) ?? 0), 0), someMeasured = per.some(x => x.usageMs !== null);
    const daily = keys.map(key => {const at = per.map(x => x.days.map((day, i) => bucketKey(period, day) === key ? i : -1).filter(i => i >= 0).map(i => ({usage:x.usage[i], focus:x.focus[i]}))).flat();const measured = at.some(x => x.usage !== null);
      return {day:key, usageMs:measured ? sum(at, x => x.usage) : null, focusMs:measured ? sum(at, x => x.focus) : null, ...actsOf(at)};});
    const visible = per.filter(x => !q || x.row.name.toLowerCase().includes(q) || x.row.email.toLowerCase().includes(q)), sort = p.get("sort") ?? "usage";
    visible.sort((a, b) => sort === "name" ? a.row.name.localeCompare(b.row.name, "pt-BR") : sort === "completed" ? b.completed - a.completed || (b.focusMs ?? -1) - (a.focusMs ?? -1) : (sort === "focus" ? (b.focusMs ?? -1) - (a.focusMs ?? -1) : (b.usageMs ?? -1) - (a.usageMs ?? -1)) || a.row.name.localeCompare(b.row.name, "pt-BR"));
    const page = Number(p.get("page") ?? 1), limit = 20, person = p.get("personId") ? per.find(x => x.row.id === p.get("personId")) : null;
    return {from:period.from, to:period.to, label:period.label, bucket:period.bucket, measuredSince:someMeasured ? measuredSince : null,
      summary:{usageMs:someMeasured ? sum(per, x => x.usageMs) : null, focusMs:someMeasured ? sum(per, x => x.focusMs) : null, rounds:sum(per, x => x.rounds), completed:sum(per, x => x.completed), opened:sum(per, x => x.opened), sent:sum(per, x => x.sent), concluded:sum(per, x => x.concluded), wonCents:String(sum(per, x => Number(x.wonCents))), users:per.length, activeUsers:someMeasured ? per.filter(x => (x.usageMs ?? 0) > 0).length : null},
      daily, total:visible.length, page, limit, items:visible.slice((page - 1) * limit, page * limit).map(x => ({id:x.row.id, name:x.row.name, email:x.row.email, usageMs:x.usageMs, focusMs:x.focusMs, rounds:x.rounds, completed:x.completed, opened:x.opened, sent:x.sent, concluded:x.concluded, wonCents:x.wonCents})),
      rounds:person ? person.days.flatMap((day, i) => person.focus[i] > 0 ? [{id:hashId(person.row.id, i), companyId:placesOf(person.row)[0]?.id ?? "00000000-0000-4000-8000-000000000000", company:placesOf(person.row)[0]?.name ?? "—", status:"finished", startedAt:day + "T10:00:00.000Z", finishedAt:day + "T10:" + String(10 + Math.round(person.focus[i] / 60000) % 50).padStart(2, "0") + ":00.000Z", activeMs:person.focus[i], opened:3 + i % 5}] : []).slice(-10) : []};
  }
  const hashId = (base, i) => base.slice(0, 24) + String(i + 1).padStart(12, "0");
  // The days of the period (or its months) of one person or of a whole company.
  const daysOf = (list, period) => [...new Set(list[0]?.days.map(day => bucketKey(period, day)) ?? [])].map(key => {
    const at = list.flatMap(u => u.days.map((day, i) => ({day, usage:u.usage[i], focus:u.focus[i]}))).filter(x => bucketKey(period, x.day) === key), measured = at.some(x => x.usage !== null), {opened, concluded, wonCents} = actsOf(at);
    return {day:key, usageMs:measured ? at.reduce((n, x) => n + (x.usage ?? 0), 0) : null, focusMs:measured ? at.reduce((n, x) => n + (x.focus ?? 0), 0) : null, opened, concluded, wonCents};
  });
  function usageCompaniesRoute(url, allCompanies = false) {
    const p = url.searchParams, period = periodOf(p), q = (p.get("q") ?? "").toLowerCase(), by = p.get("companyId"), rows = everyone();
    const items = [...companies.values()].filter(c => (!q || c.name.toLowerCase().includes(q)) && (!by || c.id === by)).map(c => {
      const people = c.crew.map(one => {const row = rows.get(one.id), u = peopleUsage(row, period.from, period.to);return {id:one.id, name:one.name, email:one.email, usageMs:u.usageMs, focusMs:u.focusMs, opened:u.opened, concluded:u.concluded, wonCents:u.wonCents, daily:daysOf([u], period)};});
      const measured = people.some(x => x.usageMs !== null);
      return {id:c.id, name:c.name, memberCount:c.crew.length, activeUsers:measured ? people.filter(x => (x.usageMs ?? 0) > 0).length : null, usageMs:measured ? people.reduce((sum, x) => sum + (x.usageMs ?? 0), 0) : null, focusMs:measured ? people.reduce((sum, x) => sum + (x.focusMs ?? 0), 0) : null, opened:people.reduce((sum, x) => sum + x.opened, 0), concluded:people.reduce((sum, x) => sum + x.concluded, 0), wonCents:String(people.reduce((sum, x) => sum + Number(x.wonCents), 0)),
        daily:daysOf(c.crew.map(one => peopleUsage(rows.get(one.id), period.from, period.to)), period), people};
    }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    if (allCompanies) return items;
    const page = Number(p.get("page") ?? 1), limit = 5;
    return {from:period.from, to:period.to, label:period.label, bucket:period.bucket, measuredSince:items.some(x => x.usageMs !== null) ? measuredSince : null, total:items.length, page, limit, items:items.slice((page - 1) * limit, page * limit)};
  }
  // Who is in right now (a signal in the last two minutes) and, per company, who came in and when: from the same rule of the day pattern, with the last two minutes made up for the ones "online".
  const onlineNow = () => [...everyone().values()].filter(row => !row.never && !restsAfter(row) && row.seed % 4 === 0 && placesOf(row).length > 0).slice(0, 12);
  function presenceRoute() {
    const now = new Date().toISOString(), online = onlineNow().map(row => ({id:row.id, name:row.name, companyId:placesOf(row)[0].id, company:placesOf(row)[0].name, lastSeenAt:new Date(Date.now() - (20 + row.seed % 80) * 1000).toISOString()}));
    return {at:now, since:measuredSince, online, companies:[...new Set(online.map(x => x.companyId))].map(id => ({id, lastSeenAt:online.filter(x => x.companyId === id).map(x => x.lastSeenAt).sort().at(-1), online:online.filter(x => x.companyId === id).length}))};
  }
  function accessesRoute(id, url) {
    const c = companies.get(id);if (!c) return null;
    const p = url.searchParams, period = periodOf(p), rows = everyone(), role = p.get("role"), page = Number(p.get("page") ?? 1), limit = 10;
    const items = c.crew.filter(one => !role || one.role === role).flatMap(one => {const row = rows.get(one.id);return daysIn(row, period.from, period.to).map(day => {
      const starts = 11 + hashOf(row.email + day) % 5, at = h => new Date(Date.parse(day + "T00:00:00Z") + h * 3600000 + 600000).toISOString(), startedAt = notAfterNow(at(starts)), ends = at(starts + 1 + hashOf(day + row.email) % 7);
      return {id:one.id.slice(0, 24) + day.replaceAll("-", "") + "0000", personId:one.id, name:one.name, email:one.email, role:one.role, startedAt, lastSeenAt:notAfterNow(ends) < startedAt ? startedAt : notAfterNow(ends)};});}).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const days = [];for (let day = period.from; day <= period.to; day = dayOf(day, 1)) days.push(day);
    const key = day => period.bucket === "month" ? day.slice(0, 7) + "-01" : day, keys = [...new Set(days.map(key))];
    return {from:period.from, to:period.to, label:period.label, measuredSince, total:items.length, page, limit, items:items.slice((page - 1) * limit, page * limit),
      timeline:keys.map(k => ({day:k, managers:new Set(c.crew.filter(one => one.role === "manager" && days.filter(d => key(d) === k).some(d => used(rows.get(one.id), d))).map(one => one.id)).size, sellers:new Set(c.crew.filter(one => one.role === "seller" && days.filter(d => key(d) === k).some(d => used(rows.get(one.id), d))).map(one => one.id)).size}))};
  }
  return {periodOf, usersRoute, fileRoute, rename, gainsRoute, everyone, departed, usageRoute, usageCompaniesRoute, presenceRoute, accessesRoute};
}
