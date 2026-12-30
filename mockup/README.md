# Calendar manager mockup

A clickable mockup of how WikiTree's events could be managed in one place: adding and changing events, approving requests, and registering. It isn't connected to WikiTree. Nothing is saved or sent, and reloading the page starts over.

The people, registrations, links, and requests are made up. The names and dates of the marathons, the WikiTree Challenge, and RootsTech come from WikiTree's public calendar.

## Try it
Open `calendar-manager-mockup.html` in a browser. Tick any mix of badges at the top to see what someone with those badges can do.

## Who can do what
- WikiTree Team: everything
- Project Leaders and Project Coordinators: add, change, and cancel challenges, except Team-managed ones. They can let members register for a challenge, and see the names and WikiTree IDs (never email addresses) for the ones they set up.
- Events Committee: ask for livecasts, Zoom meetings, and Discord events, and sign up to host marathon livecasts
- Team captains: confirm for each marathon, and see their own team
- Signed-in members who have signed the Honor Code: register for events that take registration

A Team-managed challenge, such as the marathons, the WikiTree Challenge, Question of the Week, or Connection Checkers, can only be changed by the WikiTree Team.

Once a challenge has started, only the WikiTree Team can change its name or start date, because its scores depend on them. WikiTree+ has to be told so it can keep the scores.

These are only ideas until the real version is built. WikiTree itself would have to check them whenever something is saved.

## Files
- `calendar-manager-mockup.html`: the finished page, in one file
- `source/mockup.src.html`: the page to edit
- `source/build.py`: puts the calendar page and its pictures into the mockup. Run `python3 -I mockup/source/build.py` after editing.
