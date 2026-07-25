# Featherline Genetics

Upload these files to GitHub, then Netlify will deploy the website.

Important:
- Billing now uses the Netlify Function at `/.netlify/functions/create-checkout-session`.
- Login now uses Supabase Auth through the Netlify Function at `/.netlify/functions/supabase-config`.
- Bird profiles save online for signed-in users after running `supabase-step-2-bird-profiles.sql` in Supabase SQL Editor.
- Netlify environment variables needed:
  - `SUPABASE_URL`
  - `SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `STRIPE_PRICE_ID`
  - `STRIPE_SECRET_KEY`

Free plan limits:
- 15 genetics calculations
- 5 bird profiles

Paid plan:
- $8.99/month full access
