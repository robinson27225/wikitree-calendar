// Turns WikiTree+'s calendarExp.json into events the page can show. No page code here, so it can be tested with Node.
(function (root) {
  "use strict";

  const DAY = 86400000;
  const WIKI = "https://www.wikitree.com/wiki/";

  // "2026-12-23" and "18:30:00.000" (always UTC) to milliseconds. Rounded to the minute: some events start at 23:59:59 to mean midnight.
  function toMs(date, time) {
    const ms = Date.parse(date + "T" + (time ? time.slice(0, 8) : "00:00:00") + "Z");
    return Math.round(ms / 60000) * 60000;
  }

  function wikiUrl(page) {
    let clean = String(page || "").trim().replace(/^:/, "").replace(/^([^:#]+):\s+/, "$1:").replace(/\s+/g, "_");
    try { clean = decodeURIComponent(clean); } catch (e) { /* a plain % sign, not an encoded address */ }
    if (!clean) return "";
    const [name, ...anchor] = clean.split("#");
    const path = encodeURIComponent(name).replace(/%3A/g, ":").replace(/%2F/g, "/").replace(/%2C/g, ",");
    return WIKI + path + (anchor.length ? "#" + encodeURIComponent(anchor.join("#")).replace(/%3A/g, ":") : "");
  }

  function g2gUrl(id) {
    const m = /^\s*(\d+)/.exec(id || "");
    return m ? "https://www.wikitree.com/g2g/" + m[1] : "";
  }

  // Labels that only repeat what the link button already says.
  const PLAIN_LABEL = /^(meet|meeting|livecast|zoom)$/i;

  // The free-text "fsp" field: wiki links, {{YouTube}}, {{Zoom}}, [url label], and plain words.
  function parseExtra(text) {
    const out = { links: [], note: "", join: null };
    const notes = [];
    const setJoin = (join, label) => {
      if (!out.join) out.join = join;
      if (label && !PLAIN_LABEL.test(label)) notes.push(label);
    };
    const token = /\[\[([^\]|]+)(?:\|([^\]]*))?\]\]|\{\{([^{}|]+)((?:\|[^{}]*)?)\}\}|\[(https?:\/\/[^\s\]]+)\s*([^\]]*)\]/g;
    const rest = String(text || "").replace(token, (all, page, pageLabel, template, args, url, urlLabel) => {
      if (page) {
        out.links.push({ url: wikiUrl(page), label: (pageLabel || page).replace(/_/g, " ").trim() });
      } else if (template) {
        const [id = "", label = ""] = args.split("|").slice(1).map((s) => s.trim()).filter((s) => !/^\w+\s*=/.test(s));
        if (/^youtube$/i.test(template.trim()) && /^[\w-]{11}$/.test(id)) {
          setJoin({ kind: "youtube", url: "https://www.youtube.com/watch?v=" + id }, label);
        } else if (/^zoom$/i.test(template.trim()) && /^\d{9,12}$/.test(id)) {
          setJoin({ kind: "zoom", url: "https://wikitree.zoom.us/j/" + id }, label);
        } else if (label) notes.push(label);
      } else {
        const host = new URL(url).hostname;
        if (/(^|\.)zoom\.us$/.test(host)) setJoin({ kind: "zoom", url }, urlLabel.trim());
        else if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) setJoin({ kind: "youtube", url }, urlLabel.trim());
        else out.links.push({ url, label: urlLabel.trim() || host });
      }
      return " ";
    });
    const words = rest.replace(/'{2,}/g, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").replace(/^[\s,;:.-]+|[\s,;:-]+$/g, "");
    if (words) notes.push(words);
    out.note = notes.join(", ");
    return out;
  }

  // WikiTree+ names the folder after the challenge without spaces or punctuation, and the start date
  // (a day earlier for Suggestions challenges, as in Template:Calendar Event).
  function scoreUrl(raw) {
    if (!raw.tracking) return "";
    const early = raw.tracking.trim() === "Suggestions" ? DAY : 0;
    const day = new Date(toMs(raw.startDate) - early).toISOString().slice(0, 10).replace(/-/g, "");
    const folder = raw.name.replace(/[^\p{L}\p{N}]/gu, "");
    return "https://plus.wikitree.com/Challenges/" + encodeURIComponent(folder) + "/" + day + "/User.htm";
  }

  function toEvent(raw) {
    const start = toMs(raw.startDate, raw.startTime);
    // The export leaves the time out when it is midnight UTC (7 PM ET in winter), so a length in hours or minutes marks a timed event.
    const short = /^\s*([\d.]+)\s*(hour|min)/i.exec(raw.length || "");
    let end = toMs(raw.endDate, raw.endTime);
    if (short && !(end > start)) end = start + short[1] * (/^h/i.test(short[2]) ? 3600000 : 60000);
    if (!raw.name || !(start < end)) return null;
    const extra = parseExtra(raw.fsp);
    const allDay = !raw.startTime && !short;
    const long = allDay || end - start >= DAY;
    return {
      name: raw.name.trim(), start, end, allDay,
      type: long ? "challenge" : extra.join && extra.join.kind === "youtube" ? "livecast" : "meeting",
      url: wikiUrl(raw.page), g2g: g2gUrl(raw.g2g), score: scoreUrl(raw),
      join: extra.join, links: extra.links, note: extra.note === raw.name.trim() ? "" : extra.note
    };
  }

  // The calendar pages sometimes list one event twice, often because someone added a corrected entry and left the old one.
  function mergeRepeats(events) {
    const byName = collapse(events, (e) => [e.name.toLowerCase(), e.start, e.end], combine);
    // The same time, page, and link under two names: keep the fuller name.
    return collapse(byName, (e) => [e.start, e.end, e.url, e.join ? e.join.url : e.name, e.note, ...e.links.map((l) => l.url)],
      (a, b) => ({ ...combine(a, b), name: b.name.length > a.name.length ? b.name : a.name, score: (b.name.length > a.name.length ? b.score || a.score : a.score || b.score) }));
  }

  function collapse(events, keyOf, join) {
    const seen = new Map();
    for (const e of events) {
      const key = keyOf(e).join("|");
      seen.set(key, seen.has(key) ? join(seen.get(key), e) : e);
    }
    return [...seen.values()];
  }

  // Two entries for one event. The one with the newer G2G post (the higher number) is the correction, and the other only fills blanks.
  // Without two different posts there is no telling which is right, so the event keeps the links from both.
  function combine(a, b) {
    const post = (e) => Number(e.g2g.split("/").pop());
    const newer = a.g2g && b.g2g && a.g2g !== b.g2g;
    const [best, other] = newer && post(b) > post(a) ? [b, a] : [a, b];
    const links = [...best.links];
    if (!newer) {
      const add = (url, label) => { if (url && ![best.url, best.join && best.join.url, ...links.map((l) => l.url)].includes(url)) links.push({ url, label }); };
      other.links.forEach((l) => add(l.url, l.label));
      if (best.url && other.url) add(other.url, decodeURIComponent(other.url.slice(WIKI.length)).replace(/_/g, " "));
      if (best.join && other.join) add(other.join.url, other.join.kind === "zoom" ? "Other Zoom link" : "Other YouTube link");
    } else if (!links.length) links.push(...other.links);
    const join = best.join || other.join;
    return { ...best, url: best.url || other.url, g2g: best.g2g || other.g2g, score: best.score || other.score, join, links, note: best.note || other.note,
      type: best.type === "challenge" ? "challenge" : join && join.kind === "youtube" ? "livecast" : "meeting" };
  }

  function parseCalendar(data) {
    if (!data || !Array.isArray(data.activeChallenges)) throw new Error("Unexpected calendar format");
    const events = [];
    for (const raw of data.activeChallenges) {
      try { const e = toEvent(raw); if (e) events.push(e); } catch (err) { console.warn("Skipped a calendar entry", raw, err); }
    }
    return mergeRepeats(events).sort((a, b) => a.start - b.start || a.end - b.end || a.name.localeCompare(b.name));
  }

  const status = (e, now) => (now >= e.end ? "past" : now >= e.start ? "now" : "future");

  // Lower case without accents, so "ales" finds "Aleš".
  const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

  function matches(e, type, words) {
    if (type !== "all" && e.type !== type) return false;
    const text = plain([e.name, e.note, decodeURIComponent(e.url), ...e.links.map((l) => l.label)].join(" ").replace(/_/g, " "));
    return plain(words).split(/\s+/).every((w) => text.includes(w));
  }

  // --- Dates in words ---
  const formats = {};
  function fmt(ms, zone, options) {
    const key = zone + JSON.stringify(options);
    formats[key] = formats[key] || new Intl.DateTimeFormat("en-GB", { timeZone: zone, ...options });
    return formats[key].format(ms);
  }
  const dayKey = (ms, zone) => fmt(ms, zone, { year: "numeric", month: "2-digit", day: "2-digit" });
  const dayMonth = (ms, zone) => fmt(ms, zone, { day: "numeric", month: "long" });
  const weekday = (ms, zone) => fmt(ms, zone, { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
  function clock(ms, zone, hour12) {
    return hour12
      ? fmt(ms, zone, { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s?([ap])m$/i, (m, x) => " " + x.toUpperCase() + "M").replace(/^0:/, "12:")
      : fmt(ms, zone, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  }

  // Whole-day events are calendar dates, so they never shift with the time zone. Timed ones (such as a weekend sprint) do.
  function rangeText(e, zone, hour12) {
    if (!e.allDay) return `${dayMonth(e.start, zone)}, ${clock(e.start, zone, hour12)} to ${dayMonth(e.end, zone)}, ${clock(e.end, zone, hour12)}`;
    const last = e.end - DAY;
    const a = new Date(e.start), b = new Date(last);
    if (e.start === last) return dayMonth(e.start, "UTC");
    if (a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear()) return `${a.getUTCDate()} to ${dayMonth(last, "UTC")}`;
    return `${dayMonth(e.start, "UTC")} to ${dayMonth(last, "UTC")}`;
  }

  // --- Adding one event to someone's own calendar ---
  const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const detailsOf = (e) => [e.note, e.url && "Event page: " + e.url, e.g2g && "G2G: " + e.g2g].filter(Boolean).join("\n");

  function googleUrl(e) {
    const details = detailsOf(e);
    const q = new URLSearchParams({ action: "TEMPLATE", text: e.name, dates: stamp(e.start) + "/" + stamp(e.end), details, location: e.join ? e.join.url : "" });
    return "https://calendar.google.com/calendar/render?" + q;
  }

  // Outlook.com shows a + as a plus sign, so spaces have to be %20.
  function outlookUrl(e) {
    const q = { path: "/calendar/action/compose", rru: "addevent", subject: e.name, startdt: new Date(e.start).toISOString(), enddt: new Date(e.end).toISOString(), body: detailsOf(e), location: e.join ? e.join.url : "" };
    return "https://outlook.live.com/calendar/0/action/compose?" + Object.entries(q).map(([k, v]) => k + "=" + encodeURIComponent(v)).join("&");
  }

  // A calendar file (.ics), which Apple Calendar and Outlook on Windows open. Lines may be 75 bytes at most, and longer ones continue after a space.
  function icsFile(e, now) {
    const text = (s) => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
    const fold = (line) => {
      let out = "", size = 0;
      for (const c of line) {
        const bytes = new TextEncoder().encode(c).length;
        if (size + bytes > 75) { out += "\r\n "; size = 1; }
        out += c; size += bytes;
      }
      return out;
    };
    const place = e.join ? e.join.url : e.url;
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//WikiTree Calendar//EN", "METHOD:PUBLISH", "BEGIN:VEVENT",
      "UID:" + stamp(e.start) + "-" + encodeURIComponent(e.name) + "@apps.wikitree.com", "DTSTAMP:" + stamp(now),
      "DTSTART:" + stamp(e.start), "DTEND:" + stamp(e.end), "SUMMARY:" + text(e.name), "DESCRIPTION:" + text(detailsOf(e)),
      place && "LOCATION:" + text(place), "END:VEVENT", "END:VCALENDAR"].filter(Boolean).map(fold).join("\r\n") + "\r\n";
  }

  const api = { DAY, parseCalendar, parseExtra, wikiUrl, status, matches, dayKey, dayMonth, weekday, clock, rangeText, googleUrl, outlookUrl, icsFile };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.WikiTreeCalendar = api;
})(this);
