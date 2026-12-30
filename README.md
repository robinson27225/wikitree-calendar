# WikiTree Calendar

One page with every WikiTree challenge, livecast, and meeting. It replaces the event lists on Help:Calendar, which stop part-way when the page reaches the wiki's limit on templates.

- Nobody has to maintain it. Organizers keep adding `{{Calendar Event}}` entries to the WikiTree calendar pages as they do now.
- Events come from WikiTree+ (`calendarExp.json`, by Aleš Trtnik): everything running now, everything still to come, and events that ended in the last 45 days.
- Times show in the visitor's own time zone, with Eastern Time and UTC as choices.
- One request to WikiTree+ per visit (AppID `WikiTreeCalendar`), and one more if someone returns to a tab after 30 minutes. No sign-in and no profile data. The only things stored are the visitor's time zone and link style choices, in their own browser.

## Good to know
- Two entries with the same name and time show as one event, since a repeat is usually a correction. The entry with the newer G2G post wins. If neither is clearly newer, the event shows the links from both.
- Two entries with different names but the same time, page, and link also show once, with the longer name.
- The export leaves out the time for sessions at midnight UTC (7 PM ET in winter). The page works it out from the event's length.
- Scoreboard links drop punctuation from the challenge name, because WikiTree+ does.
- "Add to calendar" makes a calendar file (.ics) in the browser for Apple Calendar and Outlook on Windows. Google Calendar and Outlook.com open their own page with the event filled in.
- The Google Calendar linked at the top is the public WikiTree Events calendar. People keep it up by hand, so it can differ from this page.

## Files to upload
`index.html`, `css/app.css`, `js/calendar.js`, `js/app.js`, `img/wikitree-logo.png`, `img/calendar-icon.png`, `img/PFWC-6.png` (YouTube), `img/PFWC-11.png` (Zoom), `img/DBE_Admin-13.png` (G2G), `img/add-to-calendar.svg`

## Tests
`node --test`

The sample events in `tests/` use made-up Zoom meeting numbers.

## Calendar manager
A mockup for adding events, approving requests, and registering is on the `calendar-manager` branch.

## License
The code is under the [MIT License](LICENSE). The pictures in `img/`, including the WikiTree logo, belong to their owners and aren't covered by it.
