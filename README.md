# Katie & Freddie Wedding Website

A small static wedding website designed for GitHub Pages. The site has three pages:

- `index.html` — Wedding Weekend schedule
- `travel-accommodations.html` — travel and places to stay
- `rsvp.html` — RSVP information and form link
- `supabase-config.js` and `supabase-client.js` — browser-safe Supabase client setup

Edit the relevant HTML page to add your dates, venues, travel details, and RSVP link. Adjust colors and layout in `styles.css`.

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
