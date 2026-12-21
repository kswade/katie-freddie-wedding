# Katie & Freddie Wedding Website

A small static wedding website designed for GitHub Pages. The site has five pages, following the wedding website content plan:

- `index.html`: Welcome (thank-you note and home-movie clip)
- `wedding-day.html`: Wedding Details (Saturday's schedule in Chicago and Michigan time)
- `travel-accommodations.html`: Travel & Stay (the drive, parking, bus, hotel, Airbnb and Vrbo)
- `good-to-know.html`: Good to Know (weather, what to wear, rides, food and gifts)
- `gifts.html`: forwards old links to Good to Know
- `help-us-plan.html`: Help Us Plan survey (goes out with the save-the-dates), with `plan.js` handling the lookup and answers
- `rsvp.html`: RSVP form, with `rsvp.js` handling the lookup and replies
- `supabase-config.js` and `supabase-client.js`: browser-safe Supabase client setup

## Editing the copy

Each page's text sits between `<main>` and `</main>`, marked with a `COPY` comment. Change the words and leave the tags around them. Placeholders still to fill in are in square brackets, such as `[DATE]` on the RSVP page and the drive and parking notes on Travel & Stay.

- The messages the RSVP form shows (searching, "we couldn't find you", the confirmation) are in `RSVP_COPY` at the top of `rsvp.js`.
- The Help Us Plan questions, their choices and messages are at the top of `plan.js` (`QUESTIONS` and `PLAN_COPY`).
- On `rsvp.html` and `help-us-plan.html`, keep the `id="..."` attributes as they are: the form needs them.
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

## Supabase Help Us Plan survey

Run `supabase/setup-plan-survey.sql` once in the Supabase SQL Editor. It adds a `public.plan_survey` table (one row per invitation: a household, or a guest invited on their own) and two functions: `lookup_plan_survey` (same exact-name lookup as the RSVP, plus any answers already given) and `submit_plan_survey` (saves or updates that invitation's answers, and only if the name typed belongs to it). The table is closed to the browser; it doesn't touch the RSVP tables. A query for reading the answers is at the bottom of the file.

To hide the survey later, remove its line from `PAGES` in the build script (or delete its `<li>` from each page's menu).

The `assets/water-lilies-monet.jpg` background is Monet's *Water Lilies* (1906), Art Institute of Chicago object 1933.1157 (artwork ID 16568). Image source and rights details are in `assets/ATTRIBUTION.md`.

## Still to do

- Welcome: signature images for the note and footer (and the handwritten letter image, if wanted).
- Header: pick a style to replace the cream strip.
- Wedding Details: possibly an illustrated map of the day in place of the list.
- Travel & Stay: fill in placeholders once the survey answers come in and plans are set; possibly a map.
- Good to Know: final wording, including the gifts note.
- RSVP: the reply-by date.
- Help Us Plan: fill in [MONTH] for when invitations go out; run `supabase/setup-plan-survey.sql`.
- Before launch: clear test replies with `delete from public.rsvp;` and test survey answers with `delete from public.plan_survey;` (leave `guests` alone).
