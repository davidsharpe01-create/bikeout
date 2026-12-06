# BikeOut

Recreation of https://bikeout.cc in the public GitHub repository
`davidsharpe01-create/bikeout`.

## Publishing

Work directly on `main`. Pushes to `main` automatically deploy to the separate
Cloudflare Pages project `bikeout`, at `bikeout.pages.dev`.
Branch preview deployments are disabled.

Cloudflare account: `4216a52a7c968beaccdb6a8e57569e2d`.
The project currently uses static files at the repository root, with no build command.
The homepage and `/policies/` are static recreations of the owner-supplied saved pages.
Images, styles and Poppins fonts are hosted locally; FAQs use a small local script.
The Hathersage section uses an owner-supplied cycling photograph. The hero uses BikeOut-Gathering.jpg, selected by the owner.

The existing bikeout.cc hosting and DNS remain unchanged. Do not attach the
custom domain or switch DNS until the recreation is ready.

BikeOut work belongs in this checkout, not in the separate Out Velo repository.

## Accommodation guide

`/stay/` is static HTML. The GitHub Actions workflow runs on Mondays at
07:23 UTC and can also be dispatched manually. It downloads the Peak District
National Park's 2027 North Lees tariff PDF, reads the adult nightly rate, and
publishes any changed guide to `main`. On a failed download it retains the
published tariff and original check date. The campsite booking calendar is
the source of pitch availability.

Hotel and hostel inventory needs a manual check. Booking.com Demand API access
requires a managed affiliate account. The direct Guestline, Travelodge, Premier
Inn, Accor and IHG links open consumer booking pages. No public feed was
verified for all-in totals and live inventory for the specified stay.

To record a manual check, use the exact listing title as a key in
`scripts/stay-checks.json`. For an available stay, use
`{"status":"available","total_gbp":"125.00","checked":"YYYY-MM-DD"}`.
For confirmed sell-outs, use `{"status":"sold_out","checked":"YYYY-MM-DD"}`.
Only record results for 23–25 July 2027, one adult, with all mandatory charges
included in the GBP total. The generator uses results for up to seven days.
Missing or expired results return visitors to the provider's booking page.
