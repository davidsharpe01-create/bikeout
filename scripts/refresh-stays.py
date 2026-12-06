"""Render the BikeOut accommodation guide and refresh the published camping tariff."""

from datetime import date, datetime, timezone
from decimal import Decimal
from html import escape
from pathlib import Path
import re
import subprocess
from urllib.parse import urlencode
from urllib.request import Request, urlopen


ARRIVAL = "2027-07-23"
DEPARTURE = "2027-07-25"
NIGHTS = 2
BUDGET = Decimal("350")
PAGE = Path(__file__).resolve().parents[1] / "stay/index.html"
CAMPSITE = "https://www.peakdistrict.gov.uk/visiting/things-to-do/camping/camping-northlees"
TARIFF = "https://www.peakdistrict.gov.uk/__data/assets/pdf_file/0019/239122/Campsite_Prices_2027.pdf"
# Official tariff read on 6 December 2026. Keep its original date if a later fetch fails.
PUBLISHED_CAMPING_TARIFF = (Decimal("27.00"), date(2026, 12, 6))
START = "      <!-- listings:start -->\n"
END = "      <!-- listings:end -->"


def booking(slug):
    return f"https://www.booking.com/hotel/gb/{slug}.en-gb.html?" + urlencode({
        "checkin": ARRIVAL, "checkout": DEPARTURE, "group_adults": 1,
        "group_children": 0, "no_rooms": 1, "selected_currency": "GBP",
    })


def travelodge(slug):
    return f"https://www.travelodge.co.uk/hotels/{slug}?" + urlencode({
        "checkIn": "23/07/27", "checkOut": "25/07/27",
        "rooms[0][adults]": 1, "rooms[0][children]": 0,
    })


def premier_inn(slug):
    return f"https://www.premierinn.com/gb/en/hotels/england/{slug}.html"


def ihg(slug):
    return f"https://www.ihg.com/{slug}/hoteldetail?" + urlencode({
        "qCiD": 23, "qCiMy": "072027", "qCoD": 25, "qCoMy": "072027",
        "qAdlt": 1, "qChld": 0, "qRms": 1,
    })


AREAS = [
    ("peak-district", "Hathersage & nearby", [
        ("North Lees Campsite", "Hathersage · Bring your own tent", "Book with North Lees", CAMPSITE),
        ("The Little John Hathersage", "Hathersage · Inn", "View on Booking.com", booking("the-little-john-amp-cottages")),
        ("Base Camp Hathersage", "Hathersage · Hostel", "View on Booking.com", booking("base-camp-hathersage")),
        ("The George", "Hathersage · Hotel", "View on Booking.com", booking("georgehotel")),
        ("Bike & Boot Peak District", "Hope Valley · Hotel", "Book with Bike & Boot",
         "https://booking.eu.guestline.app/BIKEHOPE/availability?" + urlencode({
             "hotel": "BIKEHOPE", "arrival": ARRIVAL, "nights": NIGHTS, "adults": 1, "children": 0,
         })),
        ("Bulls Head", "Castleton · Inn", "View on Booking.com", booking("bulls-head-castleton")),
        ("The Castle by Innkeeper’s Collection", "Castleton · Inn", "View on Booking.com",
         booking("innkeeper-s-lodge-castleton-peak-district")),
    ]),
    ("sheffield", "Sheffield", [
        ("Travelodge Sheffield Central", "City centre · Hotel", "Book with Travelodge",
         travelodge("317/Sheffield-Central-hotel")),
        ("Premier Inn Sheffield City Centre (St Mary’s Gate)", "St Mary’s Gate · Hotel", "Book with Premier Inn",
         premier_inn("south-yorkshire/sheffield/sheffield-city-centre-st-marys-gate")),
        ("ibis Sheffield City", "Castlegate · Hotel", "Book with Accor", "https://all.accor.com/hotel/2891/index.en.shtml"),
        ("ibis budget Sheffield Centre St Mary’s Gate", "St Mary’s Gate · Hotel", "Book with Accor",
         "https://all.accor.com/hotel/B4D2/index.en.shtml"),
        ("Holiday Inn Express Sheffield City Centre", "Victoria Quays area · Hotel", "Book with IHG",
         ihg("holidayinnexpress/hotels/gb/en/sheffield/emass")),
    ]),
    ("chesterfield", "Chesterfield", [
        ("Travelodge Chesterfield Town Centre", "Town centre · Hotel", "Book with Travelodge",
         travelodge("732/Chesterfield-Town-Centre-hotel")),
        ("Travelodge Chesterfield", "Old Whittington · Hotel", "Book with Travelodge",
         travelodge("121/Chesterfield-hotel")),
        ("Premier Inn Chesterfield Town Centre", "Elder Way · Hotel", "Book with Premier Inn",
         premier_inn("derbyshire/chesterfield/chesterfield-town-centre")),
        ("Premier Inn Chesterfield North", "Tapton Lock · Hotel", "Book with Premier Inn",
         premier_inn("derbyshire/chesterfield/chesterfield-north")),
        ("Garner Hotel Chesterfield North", "Barlborough · Hotel", "Book with IHG",
         ihg("garner-hotels/hotels/gb/en/chesterfield/dsacf")),
    ]),
]


# Approximate straight-line miles from Hathersage Main Road (S32 1BB),
# calculated from ONS National Statistics Postcode Lookup centroids.
DISTANCES = {
    "North Lees Campsite": 1.00,  # S32 1DY
    "The Little John Hathersage": 0.15,  # S32 1DD
    "Base Camp Hathersage": 0.28,  # S32 1EH
    "The George": 0.16,  # S32 1AD
    "Bike & Boot Peak District": 2.09,  # S33 0AL
    "Bulls Head": 5.10,  # S33 8WH
    "The Castle by Innkeeper’s Collection": 5.12,  # S33 8WG
    "Travelodge Sheffield Central": 8.73,  # S1 2BQ
    "Premier Inn Sheffield City Centre (St Mary’s Gate)": 7.91,  # S1 4UP
    "ibis Sheffield City": 8.68,  # S1 2AR
    "ibis budget Sheffield Centre St Mary’s Gate": 7.84,  # S1 4LR
    "Holiday Inn Express Sheffield City Centre": 8.85,  # S1 2AB
    "Travelodge Chesterfield Town Centre": 11.64,  # S41 7RW
    "Travelodge Chesterfield": 10.88,  # S41 9BE
    "Premier Inn Chesterfield Town Centre": 11.32,  # S40 1UJ
    "Premier Inn Chesterfield North": 11.14,  # S41 7NJ
    "Garner Hotel Chesterfield North": 15.30,  # S43 4WP
}


def parse_camping_tariff(text):
    # Require the published tariff's year and charging model before using its adult rate.
    required = (
        r"North Lees Campsite", r"Fees\s+2027", r"Guests\s*\(per night\)",
        r"over a Bank Holiday Weekend", r"tents over 5m in length",
    )
    if not all(re.search(pattern, text) for pattern in required):
        raise ValueError("Unexpected North Lees tariff format")
    rates = re.findall(r"^\s*Adult \(18 and over\)\s+£(\d+(?:\.\d{2})?)\s*$", text, re.MULTILINE)
    if len(rates) != 1:
        raise ValueError("Could not identify a single adult camping rate")
    # 23–25 July is outside bank holiday weekends. The base case is a small tent without a vehicle.
    return Decimal(rates[0]) * NIGHTS


def fetch_camping_tariff():
    request = Request(TARIFF, headers={
        "User-Agent": "BikeOut accommodation guide (https://www.bikeout.cc/stay/)",
        "Accept": "application/pdf",
    })
    with urlopen(request, timeout=25) as response:
        if response.geturl() != TARIFF:
            raise ValueError("The official tariff URL redirected")
        pdf = response.read(2_000_001)
    if len(pdf) > 2_000_000 or not pdf.startswith(b"%PDF-"):
        raise ValueError("Expected a North Lees tariff PDF under 2 MB")
    result = subprocess.run(
        ["pdftotext", "-layout", "-", "-"], input=pdf, capture_output=True, check=True, timeout=15,
    )
    return parse_camping_tariff(result.stdout.decode())


def check_date(checked):
    label = checked.strftime("%d %B %Y").lstrip("0")
    return f'<time datetime="{checked.isoformat()}">{label}</time>'


def render_listings(camping_total, checked, tariff_verified):
    sections = []
    for section_id, title, listings in AREAS:
        cards = []
        for name, detail, action, url in listings:
            note = ""
            price_attribute = ""
            status = "Check price and availability"
            if url == CAMPSITE and camping_total is not None:
                if camping_total > BUDGET and tariff_verified:
                    continue
                price_attribute = f' data-price="{int(camping_total * 100)}"'
                note = (
                    f'<p class="stay-tariff">Published tariff: <strong>£{camping_total:.2f} total for two nights</strong> '
                    'with a small tent and no vehicle. '
                    f'Tariff checked {check_date(checked)}. '
                    f'<a href="{TARIFF}">Tariff PDF</a></p>'
                )
            distance = DISTANCES[name]
            cards.append(
                f'          <li class="stay-card" data-stay="{escape(name)}" data-distance="{distance}"{price_attribute}>\n'
                '            <div>\n'
                f'              <h3>{escape(name)}</h3>\n'
                f'              <p class="stay-meta">{escape(detail)} · {distance:.1f} mi</p>\n'
                '            </div>\n'
                '            <div>\n'
                f'              <p class="stay-status" data-stay-status="{escape(name)}">{status}</p>\n'
                + (f'              {note}\n' if note else "")
                + '            </div>\n'
                + f'            <a class="stay-book" href="{escape(url)}" '
                f'aria-label="{escape(action + " — " + name)}">Book</a>\n'
                '          </li>'
            )
        sections.append(
            f'      <section class="stay-section" id="{section_id}">\n'
            f'        <h2>{escape(title)}</h2>\n'
            '        <ul class="stay-cards">\n'
            + "\n".join(cards)
            + '\n        </ul>\n      </section>'
        )
    return "\n".join(sections) + "\n"


def main():
    page = PAGE.read_text()
    before, rest = page.split(START, 1)
    previous, after = rest.split(END, 1)

    checked = datetime.now(timezone.utc).date()
    try:
        camping_total = fetch_camping_tariff()
        tariff_verified = True
        print(f"North Lees official tariff checked {checked}: £{camping_total:.2f} for two nights")
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        print(f"::warning::North Lees tariff refresh failed: {error}")
        tariff_verified = False
        camping_total, checked = PUBLISHED_CAMPING_TARIFF
        # Carry the last published tariff and its original check date across outages.
        last_tariff = re.search(
            r'Published tariff: <strong>£(\d+\.\d{2}) total for two nights</strong>.*?'
            r'Tariff checked <time datetime="(\d{4}-\d{2}-\d{2})">',
            previous,
        )
        if last_tariff:
            camping_total = Decimal(last_tariff[1])
            checked = date.fromisoformat(last_tariff[2])

    listings = render_listings(camping_total, checked, tariff_verified)
    PAGE.write_text(before + START + listings + END + after)


if __name__ == "__main__":
    main()
