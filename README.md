# Katie & Freddie Wedding Website

A small static wedding website designed for GitHub Pages. The site has five pages, following the wedding website content plan:

- `index.html`: Welcome (thank-you note and home-movie clip)
- `wedding-day.html`: Schedule (Saturday's schedule in Eastern and Central time)
- `travel-accommodations.html`: Travel & Stay (the drive, parking, bus, hotel, Airbnb and Vrbo)
- `good-to-know.html`: Good to Know (weather, what to wear, rides, food and gifts)
- `gifts.html`: forwards old links to Good to Know
- `rsvp.html`: RSVP form, with `rsvp.js` handling the lookup and replies
- `supabase-config.js` and `supabase-client.js`: browser-safe Supabase client setup

## Editing the copy

Each page's text sits between `<main>` and `</main>`, marked with a `COPY` comment. Change the words and leave the tags around them. Placeholders still to fill in are in square brackets, such as `[DATE]` on the RSVP page and the drive and parking notes on Travel & Stay.

- The messages the RSVP form shows (searching, "we couldn't find you", the confirmation) are in `RSVP_COPY` at the top of `rsvp.js`.
- On `rsvp.html`, keep the `id="..."` attributes as they are: the form needs them.
- The home-movie clip, hotel booking link and a honeymoon fund line each have a commented-out snippet ready to switch on where they go.

Colors and layout live in `styles.css`.

## Publish with GitHub Pages

1. Push these files to the repository's default branch.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then select the default branch and `/ (root)`.
4. Save and open the published URL shown on the Pages settings screen.

You can add a custom domain later from the same Pages settings screen.

## Supabase RSVP

The browser client uses the project's publishable key in `supabase-config.js`. Publishable keys are public by design; never add a Supabase secret or `service_role` key to this site.

Run `supabase/setup-rsvp.sql` in the Supabase SQL Editor after changes to the RSVP database functions. It enables RLS, keeps direct table access closed to browser roles, and adds two public functions: one exact-name household lookup and one household RSVP submission. The lookup returns existing RSVP values for a read-only summary. Guests with an existing RSVP are asked to contact Katie & Freddie to request a change. It expects `guests.rehearsal_invite` to be a boolean, and the form shows a rehearsal response only for guests where it is true. New submissions insert one RSVP row per guest; existing rows are not overwritten.

The `assets/water-lilies-monet.jpg` background is Monet's *Water Lilies* (1906), Art Institute of Chicago object 1933.1157 (artwork ID 16568). Image source and rights details are in `assets/ATTRIBUTION.md`.

## Still to do

- Header: pick a style to replace the cream strip (optional).
- Schedule: possibly an illustrated map of the day in place of the list.
- Travel & Stay: possibly a map.

## Before the save-the-dates

1. **Arch sketch**: replace the placeholder `assets/grand_beach_arch_transparent.png` (the header) with the final sketch. The favicons (`assets/favicon-32.png`, `assets/icon-512.png`, `assets/apple-touch-icon.png`, `favicon.ico`) are made from it, so redo those too.
2. **Welcome letter**: replace the placeholder `assets/welcome-letter.png` with the final scan (both signatures and the P.S.), and update the hidden transcript under it in `index.html` to match. Check the spelling of "Lockies'".
3. **Accommodations and shuttle**
   - Hear back from 4411 Inn & Suites (reply drafted in Gmail) and the Fairfield (call for a group-sales email; inquiry drafted in Gmail).
   - Choose the shuttle hotel, and get shuttle times.
   - Get the booking links: The Neighborhood Hotel block, and whichever other hotel has a block.
4. **Guest list and addresses**: finalize every guest and household. Names must match the invitations exactly (the RSVP lookup is exact-name). Mailing addresses can go in the `households` table: the RSVP lookup returns only the columns it names, so new columns aren't shown to guests.
5. **Domain**: buy it before the save-the-dates are printed, if the card will show the site's address (steps under Cutover checklist).
6. **Supabase**
   - If `setup-plan-survey.sql` was ever run, drop the survey's leftovers:
     ```sql
     drop function if exists public.submit_plan_survey(text, text, bigint, bigint, text, text, text, text);
     drop function if exists public.lookup_plan_survey(text, text);
     drop table if exists public.plan_survey;
     ```
   - Test the RSVP end to end on the live site once (look up a real household and submit), then clear it at cutover.
7. **Optional**: header style, a map, the "Find us" button wording.

## Cutover checklist

Do these together on cutover day, before the save-the-dates reach mailboxes (the site link will be on the card).

1. **Database**
   - Finalize `guests` and `households` (names exactly as they'll appear on the invitations, `rehearsal_invite` set, household nicknames filled in).
   - Clear test replies in the Supabase SQL Editor with `delete from public.rsvp;`. Leave `guests` and `households` alone.
2. **Domain**
   - Buy it on Namecheap (a one-year registration bought now lasts past the wedding) and turn off Auto-Renew. Skip the add-ons at checkout; keep the free domain privacy on.
   - In Namecheap under Domain List → Manage → Advanced DNS, remove any default parking records and add:
     - A `@` → 185.199.108.153
     - A `@` → 185.199.109.153
     - A `@` → 185.199.110.153
     - A `@` → 185.199.111.153
     - CNAME `www` → `kswade.github.io`
   - Add a `CNAME` file to the repo containing just the domain (or set it in the repo's Settings → Pages → Custom domain, which commits that file).
   - In Settings → Pages, tick **Enforce HTTPS** once GitHub finishes checking the DNS.
   - In the GitHub account's Settings → Pages, add and verify the domain (one TXT record at Namecheap).
3. **RSVP**: hide it until invitations go out. Remove the RSVP tab from the menu, point the Good to Know next button somewhere else, reword the Food line ("when you RSVP"), and replace the RSVP page with an "RSVPs open with your invitation" note. Nothing in Supabase changes, so bringing it back is just undoing this.
4. **Placeholders**
   - Travel & Stay: The Neighborhood Hotel booking link (the `BOOKING LINK` comment in `travel-accommodations.html`).
   - Travel & Stay: the shuttle hotel (currently 4411 Inn & Suites; if it's the Fairfield, swap the shuttle box and both hotel notes) and the Fairfield's own link (currently a map search). If the shuttle hotel is 4411, it's in Michigan City, Indiana, on Central time, so give shuttle times with a time zone.
   - RSVP: the reply-by date ("Kindly reply by [DATE]"), if it's known by then.
