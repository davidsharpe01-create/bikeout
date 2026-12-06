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

`/stay/` starts from static HTML and overlays current D1 checks at request time.
The GitHub Actions workflow runs on Mondays at
07:23 UTC and can also be dispatched manually. It downloads the Peak District
National Park's 2027 North Lees tariff PDF, reads the adult nightly rate, and
publishes any changed guide to `main`. On a failed download it retains the
published tariff and original check date. The campsite booking calendar is
the source of pitch availability.

Hotel and hostel inventory needs a manual check. Booking.com Demand API access
requires a managed affiliate account. The direct Guestline, Travelodge, Premier
Inn, Accor and IHG links open consumer booking pages. No public feed was
verified for all-in totals and live inventory for the specified stay.

Visitors can add accommodation or record a check at `/stay/edit/`. The
form writes to the `bikeout-stays` Cloudflare D1 database via the
`STAY_RATES` production binding. The `stays` table stores contributed URLs
and areas alongside availability checks. Checks older than seven days revert
to the booking link and unverified status.

The guide can sort all areas by the two-night total or distance from Hathersage.
Distances for the original listings are approximate straight-line miles from
Main Road (S32 1BB), calculated from postcode centres in the
[ONS National Statistics Postcode Lookup, May 2025](https://geoportal.statistics.gov.uk/datasets/077631e063eb4e1ab43575d01381ec33/about),
via [Postcodes2LatLon](https://github.com/odileeds/Postcodes2LatLon). This data
contains National Statistics data © Crown copyright and database right 2025
and Ordnance Survey data © Crown copyright and database right 2025,
licensed under the Open Government Licence. Visitors can enter an approximate
distance when adding a listing.
