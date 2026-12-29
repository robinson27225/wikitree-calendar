// Loads the calendar with one request to WikiTree+ and draws the page.
(function () {
  "use strict";
  const VERSION = "1.1.0";
  const SOURCE = "https://plus.wikitree.com/calendarExp.json?appID=WikiTreeCalendar";
  const REFRESH_AFTER = 30 * 60000; // when someone comes back to a tab left open this long
  const C = window.WikiTreeCalendar;
  if (!C) return; // calendar.js did not load: the script in index.html reloads the page
  const $ = (id) => document.getElementById(id);

  const hour12 = !!new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions().hour12;
  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  let events = [], triedAt = 0, loading = false, drawn = "";

  function el(tag, props, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter((c) => c !== null && c !== undefined && c !== ""));
    return node;
  }
  const link = (href, text, props) => el("a", { href, ...props }, text);

  // --- Pieces of the page ---
  const title = (e) => el("span", { className: "event-name" }, e.url ? link(e.url, e.name) : e.name);

  // Original logo files, except the calendar, which is from Bootstrap Icons (MIT license). Sizes keep each file's shape.
  const ICONS = {
    youtube: { src: "img/PFWC-6.png", width: 32, height: 32 },
    zoom: { src: "img/PFWC-11.png", width: 60, height: 14 },
    g2g: { src: "img/DBE_Admin-13.png", width: 46, height: 22 },
    calendar: { src: "img/add-to-calendar.svg", width: 20, height: 20 }
  };
  // An icon button, or a text link if the person chose Text. On a button, the name is the tooltip and what screen readers say,
  // so the picture itself has empty alt text.
  function iconLink(href, icon, what, e, props) {
    const a = $("Links-Text").checked
      ? link(href, what, { className: icon === "youtube" || icon === "zoom" ? "join" : "", ...props })
      : el("a", { href, className: "icon-link-btn", title: what, ...props }, el("img", { alt: "", ...ICONS[icon] }));
    a.setAttribute("aria-label", what + ": " + e.name);
    return a;
  }

  function saveIcs(e) {
    const href = URL.createObjectURL(new Blob([C.icsFile(e, Date.now())], { type: "text/calendar;charset=utf-8" }));
    const a = link(href, "", { download: e.name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") + ".ics" });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 60000);
  }

  function calendarMenu(e) {
    const menu = el("details", { className: "cal-menu" });
    const web = (href, text) => link(href, text, { target: "_blank", rel: "noopener" });
    const file = (text) => el("button", { type: "button", onclick: () => saveIcs(e) }, text);
    const summary = el("summary", { title: "Add to calendar" }, $("Links-Text").checked ? "Add to calendar" : el("img", { alt: "", ...ICONS.calendar }));
    if (!$("Links-Text").checked) summary.className = "icon-link-btn";
    summary.setAttribute("aria-label", "Add to calendar: " + e.name);
    menu.append(summary, el("div", { className: "cal-choices" }, web(C.googleUrl(e), "Google Calendar"), file("Apple Calendar"), file("Outlook on Windows"), web(C.outlookUrl(e), "Outlook.com")));
    return menu;
  }
  function closeMenus(except) {
    document.querySelectorAll(".cal-menu[open]").forEach((m) => { if (m !== except) m.open = false; });
  }

  function actions(e, state) {
    const box = el("div", { className: "event-links" });
    const about = (a, what) => { a.setAttribute("aria-label", what + ": " + e.name); return a; };
    if (e.join && e.join.kind === "youtube") box.append(iconLink(e.join.url, "youtube", "Watch on YouTube", e));
    if (e.join && e.join.kind === "zoom" && state !== "past") box.append(iconLink(e.join.url, "zoom", "Join on Zoom", e));
    e.links.forEach((l) => box.append(link(l.url, l.label)));
    if (e.g2g) box.append(iconLink(e.g2g, "g2g", "G2G post", e));
    if (e.score && state !== "future") box.append(about(link(e.score, "Scoreboards"), "Scoreboards"));
    if (e.type !== "challenge" && state === "future") box.append(calendarMenu(e));
    return box.children.length ? box : null;
  }

  function sessionRow(e, state, zone) {
    const from = C.clock(e.start, zone, hour12), to = C.clock(e.end, zone, hour12);
    return el("li", { className: "session" + (state === "now" ? " is-now" : "") },
      el("div", { className: "when mono" }, el("time", { dateTime: new Date(e.start).toISOString() }, from), el("span", { className: "until" }, " to " + to)),
      el("div", {}, state === "now" ? el("span", { className: "now-badge" }, "On now") : null, title(e), e.note ? el("div", { className: "note" }, e.note) : null, actions(e, state)));
  }

  const challengeRow = (e, state) => el("li", {}, title(e), e.note ? el("div", { className: "note" }, e.note) : null, actions(e, state));

  function groups(list, keyOf, headingOf, rowOf, tag, listClass) {
    const map = new Map();
    list.forEach((e) => { const k = keyOf(e); if (!map.has(k)) map.set(k, []); map.get(k).push(e); });
    return [...map.values()].map((g) => el("div", { className: "group" }, el(tag, { className: "group-heading" }, headingOf(g[0])), el("ul", { className: listClass }, ...g.map(rowOf))));
  }

  // --- Drawing ---
  function dayHeading(ms, now, zone) {
    const key = C.dayKey(ms, zone), name = C.weekday(ms, zone);
    if (key === C.dayKey(now, zone)) return "Today, " + name;
    if (key === C.dayKey(now + C.DAY, zone)) return "Tomorrow, " + name;
    return name;
  }

  function draw(force) {
    const now = Date.now(), zone = $("Zone").value;
    const type = document.querySelector("input[name=type]:checked").value, words = $("Search").value.trim();
    // Redraw on the minute timer only when something started, ended, or the day changed, so nobody loses their place.
    const signature = events.map((e) => C.status(e, now)[0]).join("") + C.dayKey(now, zone);
    if (!force && (signature === drawn || document.querySelector(".cal-menu[open]"))) return;
    drawn = signature;
    // Redrawing replaces the links, so remember which one a keyboard user was on.
    const at = document.activeElement, spot = at && at.closest("#Calendar") && at.href ? [at.href, at.textContent] : null;

    const found = events.filter((e) => C.matches(e, type, words));
    const by = { past: [], now: [], future: [] };
    found.forEach((e) => by[C.status(e, now)].push(e));
    const isChallenge = (e) => e.type === "challenge";
    const range = (e) => C.rangeText(e, zone, hour12);
    const none = (text) => el("p", { className: "empty" }, words ? `Nothing current or coming up matches “${words}”.` : text);

    const sessions = [...by.now, ...by.future].filter((e) => !isChallenge(e));
    // A session that began before midnight still belongs under today while it is on.
    const shownOn = (e) => Math.max(e.start, Math.min(now, e.end));
    $("Sessions-List").replaceChildren(...(sessions.length
      ? groups(sessions, (e) => C.dayKey(shownOn(e), zone), (e) => dayHeading(shownOn(e), now, zone), (e) => sessionRow(e, C.status(e, now), zone), "h3", "sessions")
      : [none("No livecasts or meetings are scheduled right now.")]));

    const running = by.now.filter(isChallenge).sort((a, b) => a.end - b.end || a.start - b.start || a.name.localeCompare(b.name));
    const next = by.future.filter(isChallenge);
    const block = (heading, list, state) => (list.length ? [el("h3", {}, heading), ...groups(list, range, range, (e) => challengeRow(e, state), "h4", "challenges")] : []);
    $("Challenges-List").replaceChildren(...(running.length || next.length
      ? [...block("Running now", running, "now"), ...block("Starting soon", next, "future")]
      : [none("No challenges are listed right now.")]));

    const past = by.past.sort((a, b) => b.end - a.end);
    $("Past-List").replaceChildren(...(past.length
      ? groups(past, (e) => (isChallenge(e) ? range(e) : C.dayKey(e.start, zone)), (e) => (isChallenge(e) ? range(e) : C.weekday(e.start, zone)), (e) => (isChallenge(e) ? challengeRow(e, "past") : sessionRow(e, "past", zone)), "h3", "past-items")
      : [el("p", { className: "empty" }, words ? `No past event matches “${words}”.` : "Nothing has ended in the last 45 days.")]));
    $("Past-Note").textContent = `${past.length}${words ? (past.length === 1 ? " match" : " matches") : ""} in the last 45 days`;

    $("Sessions-Column").hidden = type === "challenge";
    $("Challenges-Column").hidden = type === "livecast" || type === "meeting";
    $("Sessions").textContent = { livecast: "Livecasts", meeting: "Meetings" }[type] || "Livecasts and Meetings";
    const current = sessions.length + running.length + next.length;
    $("Count").textContent = `${current} current and future events, ${past.length} past events.`;
    if (spot) {
      const again = [...document.querySelectorAll("#Calendar a")].find((a) => a.href === spot[0] && a.textContent === spot[1]);
      if (again) again.focus({ preventScroll: true });
    }
  }

  // --- Loading ---
  function showProblem(message, extra) {
    const retry = el("button", { type: "button", className: "btn btn-primary btn-sm", onclick: load }, "Try again");
    $("Status").className = "notice problem";
    $("Status").replaceChildren(el("p", {}, message, " ", extra), retry);
    $("Status").hidden = false;
  }

  async function load() {
    if (loading) return;
    loading = true;
    triedAt = Date.now();
    if (!events.length) { $("Status").className = "notice"; $("Status").textContent = "Loading the calendar…"; }
    try {
      const stop = new AbortController();
      setTimeout(() => stop.abort(), 20000);
      const reply = await fetch(SOURCE, { signal: stop.signal });
      if (reply.status === 429) {
        showProblem("WikiTree+ is not accepting requests from your network.", link("https://plus.wikitree.com/", "Open WikiTree+ to see how to fix that."));
        return;
      }
      if (!reply.ok) throw new Error("HTTP " + reply.status);
      events = C.parseCalendar(await reply.json());
      $("Status").hidden = true;
      $("Tools").hidden = $("Calendar").hidden = false;
      draw(true);
    } catch (err) {
      console.error(err);
      showProblem(events.length ? "The calendar could not be updated, so these events may be out of date." : "The calendar could not be loaded from WikiTree+.",
        link("https://www.wikitree.com/wiki/Help:Calendar", "See Help:Calendar instead."));
    } finally { loading = false; }
  }

  // --- Start ---
  function fillZones() {
    const zones = [[localZone, "Your time (" + localZone.split("/").pop().replace(/_/g, " ") + ")"], ["America/New_York", "Eastern Time (ET)"], ["UTC", "UTC / GMT"]];
    zones.filter(([z], i) => i === 0 || z !== localZone).forEach(([z, name]) => $("Zone").append(new Option(name, z)));
    try { const saved = localStorage.getItem("wikitreeCalendar.zone"); if (saved && zones.some(([z]) => z === saved)) $("Zone").value = saved; } catch (e) { /* storage is off */ }
  }

  $("Version").textContent = `WikiTree Calendar v${VERSION}.`;
  fillZones();
  $("Zone").addEventListener("change", () => { try { localStorage.setItem("wikitreeCalendar.zone", $("Zone").value); } catch (e) { /* storage is off */ } draw(true); });
  try { if (localStorage.getItem("wikitreeCalendar.links") === "icons") $("Links-Icons").checked = true; } catch (e) { /* storage is off */ }
  $("Links").addEventListener("change", (e) => { try { localStorage.setItem("wikitreeCalendar.links", e.target.value); } catch (err) { /* storage is off */ } draw(true); });
  $("Search").addEventListener("input", () => draw(true));
  $("Types").addEventListener("change", () => draw(true));
  $("Tools").addEventListener("submit", (e) => e.preventDefault());
  // A click anywhere else, or a choice, closes an open "Add to calendar" menu. Escape does too, and goes back to its button.
  document.addEventListener("click", (e) => closeMenus(e.target.closest(".cal-choices") ? null : e.target.closest(".cal-menu")));
  document.addEventListener("keydown", (e) => {
    const open = e.key === "Escape" && document.querySelector(".cal-menu[open]");
    if (open) { open.open = false; open.querySelector("summary").focus(); }
  });
  setInterval(() => draw(false), 60000);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || !events.length) return;
    if (Date.now() - triedAt > REFRESH_AFTER) load(); else draw(false);
  });
  window.calendarStarted = true;
  load();
})();
