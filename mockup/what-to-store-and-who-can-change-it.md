# WikiTree Calendar: what to store and who can change it

Draft for the Tech Team, 29 December 2026, version 2 with Aleš's answers. Field names are only suggestions.

Mockup v0.0.34 and its code: https://github.com/robinson27225/wikitree-calendar/tree/calendar-manager

## 1. What the API needs to do

- Get events between two dates (public, without hidden ones)
- Get hidden events (Team only, plus a marathon's own captains and hosts), and show them automatically on their date
- Add, change, or cancel an event, or a whole series
- Undo a change
- Send a request, and list requests
- Approve or decline a request
- Alert Aleš, such as by email, when a request is waiting for them
- Get the change log
- Mark Conference Keeper or social media as told
- Register, change teams, or withdraw
- Get the number registered and the list of people (public, without email addresses)
- Get a captain's list with email addresses, in the order people registered.
- Save a team's logo link and G2G chat (captains), and a host's own headshot link
- Save a captain's yes or no (a yes also registers them), and list the replies
- Sign up for a livecast spot, give one up, and list who is hosting
- Get and change the host list (Team only)
- Get the StreamYard links (hosts and Team only), and change them (Team only)
- Add, move, or remove someone, set up or split teams, and set divisions (Team only)

### Rules when saving

- If two people change the same event at once, the second should see a warning instead of replacing the first person's change.
- Approving a request should stop with the same warning if the event has changed since the request was made.
- Changing a whole series should change only the details that were edited. If one date was moved to a different time, it should stay moved.
- Once a challenge has started, a change to its name or start is pending until Aleš approves it, whoever asks for it, including the Team. Aleš gets an alert, renames the tracked items in WikiTree+ so the scores are kept, and then approves it. The calendar shows the old name and dates until then. Anything else changed in the same edit is saved right away.
- If two hosts choose main host for the same livecast at once, the first gets it. The second is signed up as a co-host and a backup instead, and told so. If two choose backup, they're both backups.

### Suggested order to build it

1. Events, requests, and the change log
2. Registration
3. Captains and livecast hosts

## 2. Questions

### For Brian

- There's no badge for the WikiTree Team, but Team members have sysop access. Could getUserInfo return whether the signed-in member is a sysop?
- Aleš suggests a few main fields of their own, with the rest kept together as JSON, so new fields can be added later without changing the table. Would that work? See "How to store it" in section 3.
- Aleš has about 2,500 past and current events, and can send them as JSON or fill the table directly without the API. Which do you prefer?
- Aleš can keep providing marathon team members' email addresses for the captains. For the WikiTree Challenge captain, can the API give the addresses, or should WikiTree send the captain's emails so nobody sees them?

### For Aleš

- What does "all" mean as a hint?
- Would saving the challenge code with the event let it keep its scores if the name or start date changes?
- Which other challenges keep their participants on Space pages?
- If someone is added after a marathon starts, would WikiTree+ pick that up from the registrations? Now Azure messages you each time.

### Answered by Aleš

- Past events should move over too, so WikiTree+ has only one table to copy.
- Nobody has to retype the events already in WikiTree+.
- WikiTree+ can read the registrations, instead of someone pressing Import users.
- Changing a challenge's name or start date after it starts loses its scores, unless Aleš renames the tracked items too.

## 3. Events (one record for each date)

### How to store it, if Brian agrees to JSON

- Fields of their own: anything used to find, sort, hide, or protect an event. That's event ID, type, name, start, end, status, shows from, registration opens, Team-managed, series ID, and created by.
- JSON: everything else, such as links, hints, and playlists.
- Tables of their own, never in the event's JSON: registrations, captains, livecast hosts, and StreamYard links.

### All events

- Event ID
- Type: challenge, G2G, YouTube, Zoom, or Discord
- Name
- Start and end, stored in UTC. People enter them in their own time zone, and see what that is in UTC and ET before saving. An all-day event has dates with no times.
- Time zone it was entered in. The Team sees the time as it was entered, with ET and UTC beside it. Repeating events also keep their local time when clocks change.
- WikiTree page
- G2G post number
- Other link and its text, such as a project's challenges page
- Status: on, pending, or cancelled. Pending means a requested change is waiting for the Team or Aleš (see section 4).
- Shows from: the date it appears on the calendar. Blank means right away. For a Team-managed event with registration, it's the date registration opens. Other challenges with registration show right away, and members can register from the opening date.
- Series ID, which links the dates of a repeating event
- Marathon: the event ID of the marathon, for marathon livecasts only. They stay hidden until the marathon shows, and it tells hosts which livecasts to sign up for.
- Created by and when, last changed by and when. Created by also shows a Project Leader or Coordinator the registrations for challenges they set up.

### YouTube, Zoom, and Discord

- YouTube video ID, link text, and playlist
- Zoom link (the full link, since some include a passcode) and link text
- Discord link, and the channel name that shows as its text, such as #current-research-party

WikiTree Days and RootsTech use these too. WikiTree Days has YouTube livecasts, Zoom meetings, and Discord events, with its own Discord server. RootsTech can have several YouTube livecasts, and that week's Saturday Roundup is a RootsTech edition.

### Dates added ahead of time

The dates for the marathons, WikiTree Days, and RootsTech are known well ahead, so the Team can add the whole coming year at once. They stay hidden until registration opens or the "Shows from" date. Until then, only the Team sees them, except that marathon captains can be asked, and hosts can sign up, before registration opens. WikiTree has to leave hidden events out of the public events and the calendar export, not only hide them on the page. If WikiTree+ copies the whole table, it has to leave them out of everything it shows too.

### Challenges

- Team-managed: yes or no. Yes means only the WikiTree Team can change or cancel it. Yes for Question of the Week, Connection Checkers, the WikiTree Challenge, and the marathons. No for the rest, unless the Team changes it. Taking registration doesn't make a challenge Team-managed.
- Tracking: which profiles count. All means all profiles. Blank means the event has no tracker. The calendar now uses All, Unconnected, Unsourced, and WikiTree_Challenge (only for the WikiTree Challenge).
- Hints: the comment buttons members see in the Challenge Tracker when they add a point. Hints that start with + get their own Scoreboard column (Link Builders has columns for Ancestry, FamilySearch, and FindAGrave), and they add up in one comment. Hints without + replace what's already in the comment. Either "all" or a list separated by semicolons. Examples:
  ```text
  all
  +Facebook;+Instagram;+X;+Bluesky;
  New Profile Created; Enslaved Ancestor Profile Created
  ```
  The Link Builders list is more than 200 characters, so it needs a long text field. Save it exactly as typed, including the + signs.
- Challenge code for the tracker. It looks like the name without spaces plus the start date, such as SignalBoostersChallenge20261201. Saving it might let a challenge keep its scores if its name or start date is corrected later (see the question for Aleš in section 2).

## 4. Requests (waiting for the Team or Aleš)

- Request ID
- What it's for: add, change, or cancel
- Event ID, if the event already exists
- The details asked for
- Note from the person asking
- Where it came from: the calendar or Feature Week Sign-up
- Asked by and when
- Who decides: the Team, or Aleš for a new name or start on a challenge that has started
- Status: pending, approved, or declined
- Decided by, when, and their note

## 5. Change log (nothing is ever deleted from it)

- What was changed: an event, registration, captain, livecast host, StreamYard link, or the host list
- Event ID, and request ID if there was one
- What happened: added, changed, cancelled, removed, or undone
- The details before and after. For a StreamYard link, only that it changed, never the link. Never email addresses.
- Who and when
- Told Conference Keeper (events only): yes or no, who, and when
- Told social media (events only): yes or no, who, and when

## 6. Registration, captains, and livecast hosts

The WikiTree Challenge and the marathons (Connect-a-Thon, Clean-a-Thon, and Source-a-Thon) always take registration. Project Leaders and Project Coordinators can also turn it on when they set up a challenge. For the WikiTree Challenge and the marathons, people now register by answering or commenting on a G2G post, and the Team copies them into a Google Sheet, awards the participant badge, and collects the email addresses. The G2G post would still announce the event, with a link to register.

### How they work now

- WikiTree Challenge: no teams. Registration opens about a month before and stays open through the week. One team captain emails everyone.
- Marathons: people choose a team, or ask for help choosing one. Registration opens and closes on set dates. Each team can have more than one captain, and captains email their own team. A team over 50 is split into smaller teams. Once registration closes, teams are grouped into divisions by size, so they compete with teams their own size.
- Other challenges: some keep their participants on Space pages. Those lists could move here.

### Added to an event that takes registration

- Registration: none, individual, or teams. Teams are only for the marathons.
- Opens and closes (date and time)
- Participant badge, if there is one

### Teams (marathons)

- Team ID, name, and type: Country, USA, or Non-Regional
- WikiTree page, short note, and details
- Logo: the link to the picture on WikiTree
- Main way to chat, with its link
- G2G team chat for this marathon
- Division for this marathon

Teams carry over from one marathon to the next. Their G2G chat and division are set again each time, and captains confirm each time (see Captains).

### Registrations (one for each person and event, so nobody can be on two teams)

- Event ID and member
- Registered when, and by whom, if someone else added them
- Team, or "help me choose" with a note about their location or interests
- Status: registered or withdrawn
- First time taking part: worked out from past registrations, so newcomers can be welcomed
- Badge awarded: yes or no, and when

Email addresses should be read from the member's WikiTree account when needed, not copied into this table. The registration form should say who will see them.

### Captains (one for each captain and event)

- Event ID, member, and team (marathons only)
- Reply: waiting, yes, or no, and when

A marathon team can have more than one captain. Each one is asked again for each marathon, and the team is confirmed once one of them says yes. Saying yes also registers them for the marathon on that team, even if registration hasn't opened yet. If they later say no, they stay registered as a team member unless they withdraw. The Team chooses the WikiTree Challenge captain.

The badge shows that someone is a captain, but not which team or challenge, so that has to be stored here.

### Marathon livecast hosts (one for each person and spot)

- Event ID of the livecast, and member
- Spot: main host, co-host, or backup
- Signed up when

Each livecast has one main host, and as many co-hosts and backups as want to join. Someone can be both a co-host and a backup. A Connect-a-Thon has 19 livecasts.

### StreamYard links (one for each marathon livecast)

- Event ID of the livecast, and the link

Only the Events Committee badge and the WikiTree Team can see these. Keep them apart from the event itself, so they never go out with the public events, the change log, the calendar export, or WikiTree+. For anyone else, the API should leave them out, not send them and rely on the page to hide them.

### Host list

- Member, and whether they're an admin host or a co-host
- Headshot: the link to the picture on WikiTree. The pictures will be on https://www.wikitree.com/wiki/Space:WikiTree_Hosts. Hosts add or change their own.

Only admin hosts can be the main host or backup, because they can go live and end the broadcast. The Events Committee badge doesn't show who is an admin host, so this has to be stored. The Events Coordinator manages it.

## 7. Who can do what (checked by WikiTree when saving, not only in the app)

### Badge codes, from getUserInfo (WT-2860)

- Honor Code Signatory: genealogist
- WikiTree Project Leader: supervisor
- Project Coordinator: coordinator
- Events Committee Member: challenges
- Team Captain (marathons): team_captain
- WikiTree Challenge Team Captain: challenge_captain_27 for 2027. It's different each year, so it shouldn't be fixed in the code.
- WikiTree Team: no badge. Check for sysop access instead (see the question for Brian in section 2).

### Permissions

- Anyone, signed in or not: see events, except hidden ones
- WikiTree Team: add, change, cancel, and undo anything, except that a new name or start for a challenge that has started also waits for Aleš. Approve or decline requests. See the whole change log. See hidden events, and choose when they show.
- Project Leaders and Project Coordinators: add, change, and cancel challenges, with no approval needed, except Team-managed ones. Once a challenge has started, a change to its name or start is pending until Aleš approves it. Only the WikiTree Team can change, cancel, or undo changes to a Team-managed challenge, or choose which challenges are Team-managed. Let members register for a challenge, and see the names and WikiTree IDs for the ones they set up, never email addresses. See the change log for challenges, except hidden ones.
- Events Committee badge, Project Leaders, and Project Coordinators: ask for new YouTube, Zoom, and Discord events, and for changes or cancellations. The WikiTree Team approves them, does the final setup, and makes any changes. See their own requests.
- Any signed-in member who has signed the Honor Code: register, change teams, or withdraw, for themselves only, while registration is open.
- Members with a Team Captain badge: say yes or no to captaining their team again for each marathon.
- Captains for the current event: see the names, WikiTree IDs, and email addresses of their own team (or of everyone in their WikiTree Challenge), change their team's logo and G2G chat, and ask for a missing member to be added after registration closes.
- Events Committee badge: sign up to host marathon livecasts, or give up a spot, for themselves only and with no approval needed. Admin hosts can take any open spot. Other hosts can co-host. Add or change the link to their own headshot. See the StreamYard links.
- WikiTree Team: manage the host list (the Events Coordinator looks after this), choose the captain for each WikiTree Challenge, set a captain's reply for them, and add or remove livecast hosts. Add and change the StreamYard links.
- WikiTree Team: manage registration for every event, including adding or moving people, and changes after it closes. The Events Coordinator looks after this for the WikiTree Challenge and the marathons.
- Everyone: see the number registered, and the names, WikiTree IDs, and teams, as on G2G now. Never email addresses.
- Signed-in members using Feature Week Sign-up: request a challenge, Zoom party, Disco(rd) Party, or YouTube livecast. See their own requests.

Someone with more than one badge can do everything any of their badges allows.
