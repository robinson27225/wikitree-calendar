const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../js/calendar.js");
const sample = require("./calendarExp-20261223.json");
const now = Date.parse("2026-12-23T12:00:00Z");
const events = C.parseCalendar(sample);
const one = (raw) => C.parseCalendar({ activeChallenges: [{ page: "", length: "", ...raw }] })[0];
const day = { startDate: "2026-12-01", endDate: "2027-01-01" };

test("every entry in the export is shown, apart from repeats", () => {
  for (const raw of sample.activeChallenges) {
    const start = Math.round(Date.parse(raw.startDate + "T" + (raw.startTime || "00:00:00").slice(0, 8) + "Z") / 60000) * 60000;
    assert.ok(events.some((e) => e.start === start && (e.name === raw.name.trim() || (e.join && raw.fsp && e.url === C.wikiUrl(raw.page)))), raw.name + " " + raw.startDate);
  }
});
test("events past Help:Calendar's cut-off are there", () => {
  assert.ok(events.some((e) => e.name === "Monday 8AM Wrap-up"));
  assert.ok(events.some((e) => e.name === "WT Challenge Reveal"));
});
test("repeats become one event with the fuller name", () => {
  assert.equal(events.filter((e) => e.name === "Link Builders Challenge" && C.status(e, now) === "now").length, 1);
  const stamm = events.filter((e) => /Stamm/.test(e.name) && e.start === Date.parse("2026-12-23T18:30:00Z"));
  assert.deepEqual(stamm.map((e) => e.name), ["German Stammtisch"]);
});
test("sessions at different times are never merged", () => assert.equal(events.filter((e) => e.name.startsWith("Friday ") && e.start > now && e.url.includes("Hangouts")).length, 6));
test("no end time means midnight, and 23:59:59 means midnight", () => {
  const tech = events.find((e) => e.name === "Tech Talk" && e.start > now);
  assert.equal(tech.end - tech.start, 3600000);
  assert.equal(C.clock(events.find((e) => e.name === "WT Challenge Reveal" && e.start > now).start, "UTC", false), "00:00");
});
test("sessions that start at midnight UTC keep their time, though the export leaves it out", () => {
  const e = one({ name: "Chat", startDate: "2027-01-09", endDate: "2027-01-09", length: "1 hour", fsp: "{{Zoom|00000000004}}" });
  assert.equal(e.end - e.start, 3600000);
  assert.equal(e.type, "meeting");
  assert.equal(e.allDay, false);
  assert.equal(C.clock(e.start, "America/New_York", true), "7:00 PM");
});
test("scoreboards use the start date, a day earlier for Suggestions, with no punctuation", () => {
  assert.equal(one({ ...day, name: "Ambassadors Pop-Up Challenge", tracking: "all" }).score, "https://plus.wikitree.com/Challenges/AmbassadorsPopUpChallenge/20261201/User.htm");
  assert.equal(one({ ...day, name: "Data Doctors", tracking: "Suggestions" }).score, "https://plus.wikitree.com/Challenges/DataDoctors/20261130/User.htm");
  assert.equal(one({ ...day, name: "QOTW" }).score, "");
});
test("the free text field", () => {
  assert.deepEqual(C.parseExtra("{{YouTube|tIL0MGArTzQ|4th Day|playlist=X}}"), { links: [], note: "4th Day", join: { kind: "youtube", url: "https://www.youtube.com/watch?v=tIL0MGArTzQ" } });
  assert.equal(C.parseExtra("{{YouTube|E48JZfFm6nY|playlist=X}}").note, "");
  assert.equal(C.parseExtra("{{YouTube|E48JZfFm6nY|Marathon Livecast|playlist=X}}").note, "Marathon Livecast");
  assert.equal(C.parseExtra("{{Zoom|123456789|Marathon Zoom}}").note, "Marathon Zoom");
  assert.equal(C.parseExtra("{{Zoom|123456789|Meet}}").note, "");
  assert.equal(C.parseExtra("{{Zoom|00000000003|Meet}}").join.url, "https://wikitree.zoom.us/j/00000000003");
  assert.deepEqual(C.parseExtra("[[Space:A_B|My page]], bring '''notes'''"), { links: [{ url: "https://www.wikitree.com/wiki/Space:A_B", label: "My page" }], note: "bring notes", join: null });
  assert.equal(C.parseExtra("[javascript:alert(1) hi]").links.length, 0);
});
test("wiki addresses", () => {
  assert.equal(C.wikiUrl("Space: Connectors_Challenge"), "https://www.wikitree.com/wiki/Space:Connectors_Challenge");
  assert.equal(C.wikiUrl("Space:Secret Santa Challenge, 2026 edition"), "https://www.wikitree.com/wiki/Space:Secret_Santa_Challenge,_2026_edition");
  assert.equal(C.wikiUrl("Help:Challenges#Big One"), "https://www.wikitree.com/wiki/Help:Challenges#Big_One");
  assert.equal(C.wikiUrl(""), "");
});
test("dates in words", () => {
  assert.equal(C.rangeText(one({ ...day, name: "x" }), "America/Los_Angeles", true), "1 to 31 December");
  assert.equal(C.rangeText(one({ name: "x", startDate: "2026-12-13", endDate: "2027-01-13" }), "UTC", true), "13 December to 12 January");
  const t = Date.parse("2026-12-24T17:00:00Z");
  assert.equal(C.clock(t, "America/New_York", true), "12:00 PM");
  assert.equal(C.clock(t + 12 * 3600000, "America/New_York", true), "12:00 AM");
  assert.equal(C.clock(t, "UTC", false), "17:00");
});
test("one bad entry does not break the page", () => assert.equal(C.parseCalendar({ activeChallenges: [{ name: "bad", startDate: "nope", endDate: "" }, null, { ...day, name: "ok" }] }).length, 1));
test("search and type filter", () => {
  assert.ok(events.filter((e) => C.matches(e, "all", "missouri")).length >= 2);
  assert.ok(events.filter((e) => C.matches(e, "livecast", "")).every((e) => e.join.kind === "youtube"));
});
const pair = (a, b) => C.parseCalendar({ activeChallenges: [{ ...day, name: "A", ...a }, { ...day, name: "A", ...b }] });
test("a corrected entry replaces the old one, whichever comes first", () => {
  const old = { g2g: "999", page: "Space:Old", fsp: "[[Space:Old_List]]" }, fixed = { g2g: "1000", page: "Space:New", fsp: "[[Space:New_List]]" };
  for (const list of [pair(old, fixed), pair(fixed, old)]) {
    assert.equal(list.length, 1);
    assert.match(list[0].url, /Space:New$/);
    assert.match(list[0].g2g, /1000$/);
    assert.deepEqual(list[0].links.map((l) => l.label), ["Space:New List"]);
  }
});
test("a correction with a blank keeps the older entry's detail", () => {
  const [e] = pair({ g2g: "1", page: "Space:X", tracking: "All" }, { g2g: "2" });
  assert.match(e.url, /Space:X$/);
  assert.ok(e.score);
});
test("when it is not clear which entry is right, one event shows both links", () => {
  const list = pair({ page: "Space:One" }, { page: "Space:Two" });
  assert.equal(list.length, 1);
  assert.deepEqual([list[0].url, list[0].links[0].url].map((u) => u.split(":").pop()), ["One", "Two"]);
  const zoom = pair({ length: "1 hour", startTime: "12:00:00", endTime: "13:00:00", endDate: "2026-12-01", fsp: "{{Zoom|11111111111}}" }, { length: "1 hour", startTime: "12:00:00", endTime: "13:00:00", endDate: "2026-12-01", fsp: "{{Zoom|22222222222}}" });
  assert.equal(zoom.length, 1);
  assert.equal(zoom[0].links[0].label, "Other Zoom link");
});
test("search ignores accents, both ways", () => {
  const e = one({ ...day, name: "Ask Aleš" });
  assert.ok(C.matches(e, "all", "ales") && C.matches(e, "all", "Aleš"));
});
test("wiki addresses written in other ways", () => {
  assert.equal(C.wikiUrl(":Category:Germany"), "https://www.wikitree.com/wiki/Category:Germany");
  assert.equal(C.wikiUrl("Space:My%20Page"), "https://www.wikitree.com/wiki/Space:My%20Page");
  assert.equal(C.wikiUrl("Space:100%"), "https://www.wikitree.com/wiki/Space:100%25");
});

test("calendar file and Outlook link carry the event", () => {
  const e = { name: "Ask Aleš, live; Q&A", start: Date.UTC(2027, 0, 8, 14), end: Date.UTC(2027, 0, 8, 15), note: "", url: "https://www.wikitree.com/wiki/Space:Ask_Ale%C5%A1", g2g: "https://www.wikitree.com/g2g/2121816", join: { kind: "zoom", url: "https://wikitree.zoom.us/j/00000000003" } };
  const ics = C.icsFile(e, Date.UTC(2026, 11, 29));
  assert.ok(ics.includes("\r\nDTSTART:20270108T140000Z\r\nDTEND:20270108T150000Z\r\n"));
  assert.ok(ics.includes("SUMMARY:Ask Aleš\\, live\\; Q&A\r\n"));
  assert.ok(ics.split("\r\n").every((l) => Buffer.byteLength(l) <= 75));
  assert.ok(ics.replace(/\r\n /g, "").includes("DESCRIPTION:Event page: " + e.url + "\\nG2G: " + e.g2g + "\r\n"));
  const q = new URL(C.outlookUrl(e)).searchParams;
  assert.equal(q.get("subject"), e.name);
  assert.equal(q.get("startdt"), "2027-01-08T14:00:00.000Z");
  assert.ok(!C.outlookUrl(e).includes("+"));
});
