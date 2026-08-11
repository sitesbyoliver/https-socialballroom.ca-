# socialballroom.ca — Toronto Dance Spot, Ballroom Dancing

A static single-page site. No framework, no build step, no third-party JavaScript.
Open `index.html` in a browser and it runs; drop the folder on any host and it deploys.

---

## 1. The one thing left to do: connect the schedule

The schedule and events are driven by **`info/TDS-Schedule-socialballroom.xlsx`**.
Whatever Ania and Adam type in that spreadsheet appears on the site — no developer needed.

**Step 1 — put the spreadsheet in Google Sheets**
Upload `TDS-Schedule-socialballroom.xlsx` to Google Drive and open it with Google Sheets.
Keep the tab names exactly as they are: `WeeklyClasses` and `SpecialEvents`.

**Step 2 — share it**
**Share → General access → "Anyone with the link" → Viewer.**
(Viewer, not Editor — the site only ever reads it.)

**Step 3 — paste the link into `app.js`**
Copy the URL straight out of the browser bar and paste it at the top of `app.js`:

```js
var SHEET = {
  url: 'https://docs.google.com/spreadsheets/d/1AbC...XyZ/edit',
  ...
};
```

That's the whole setup — **one link, no publishing step.**

### It updates itself

Once connected, an edit in Google Sheets reaches the site on its own:

- Anyone loading the page gets the current sheet.
- A page already open re-checks every **10 minutes** (`refreshMinutes` in `app.js` —
  set it to `0` to switch live refresh off).
- It also re-checks whenever someone returns to the tab, so a phone left in a pocket
  shows tonight's classes when it comes back out.

Only the parts that actually changed are redrawn, so the page doesn't flicker or replay
its animations at a visitor mid-read.

> **What it can't do:** the site reads the *Google Sheet*, not the `.xlsx` file sitting in
> OneDrive. A web page has no way to watch a file on someone's computer. Edit the Google
> Sheet and the site follows; edit the local Excel file and nothing happens until it is
> re-uploaded. Treat the Google Sheet as the real one from here on.

### If something goes wrong

| What happens | What visitors see |
|---|---|
| Sheet not shared publicly | The phone fallback, and a plain-English reason in the browser console |
| Sheet unreachable on first load | *"Call 647-937-9378 for the current schedule"* |
| Sheet unreachable on a later refresh | The schedule already on screen stays put — a blip never blanks the page |
| Sheet comes back | Picks up again by itself, no reload |
| `url` left blank | The built-in demo schedule, so the site never looks broken before setup |

Already published the tabs the old way? Paste those two `.csv` links into `weeklyCsv`
and `eventsCsv` instead and they take priority.

### Previewing after you connect it

Once `url` is filled in, preview through a local server rather than double-clicking
`index.html` — browsers block a `file://` page from fetching a URL, so the schedule would
show the phone fallback and look broken when it isn't:

```powershell
python -m http.server 8777
```

Then open `http://localhost:8777/`. On the real host it works either way.

### Spreadsheet rules

| Rule | Why |
|---|---|
| Edit or add rows; never rename the tabs or change the header row | The site reads columns by name |
| Dates must be `YYYY-MM-DD` (e.g. `2026-09-11`) | Past events hide themselves automatically |
| To hide a class or event, set `Show` to `no` — don't delete the row | Easy to bring back later |
| Times and prices display exactly as typed (`6:30pm`, `$31 +HST`) | So you control the wording |

Classes are grouped by day and sorted by start time. Events are sorted soonest-first and
anything before today disappears on its own.

**If the sheet is ever unreachable**, the page shows: *"Call 647-937-9378 for the current
schedule"* — it never shows a broken or empty section.

---

## 2. Files

```
index.html                        the page
styles.css                        all styling, design tokens at the top
app.js                            schedule engine + interactions (SHEET config at the top)
favicon.ico
assets/img/                       optimised WebP images the site actually serves
assets/originals/                 full-size masters — never requested by the page
data/*.csv                        a snapshot of the spreadsheet, for reference
info/                             the original brief, style guide and screenshots
TDS-Schedule-socialballroom.xlsx  the file that was uploaded to Google Sheets
```

> The `.xlsx` in this repo is the **starting file**, not the live one. Once the Google
> Sheet is connected (section 1) that Sheet is the source of truth — this copy will go
> stale and the site never reads it. Keep it as a backup; don't edit it expecting changes
> to appear.

**Deploying?** Only `index.html`, `styles.css`, `app.js`, `favicon.ico` and `assets/img/`
are needed. `assets/originals/`, `data/` and `info/` are kept in the repo for whoever picks
this up next — leave them out of the upload if you want a smaller deploy.

---

## 3. Design

Everything comes from the live torontodancespot.com stylesheet, verified against it during
the build — not invented.

**Colour** `#f9f9f9` page · `#111111` ink and dark bands · `#c2a990` tan CTA
· `#d8613c` terracotta accent · `#cfcabe` stone

**Type** Unbounded (headings, all-caps) · Fahkwang (letterspaced eyebrows) · Inter (body)
· Cardo (the pull-quote). Only the weights actually used are loaded — 8 font files, not 17.

**Rhythm** dark hero → light intro → schedule → pricing → dark instructors → light why-us
→ location → dark videos → styles → testimonials → offers → tan CTA → dark footer.

To change a colour or spacing, edit the tokens in the `:root` block at the top of
`styles.css`. Every rule below references them.

---

## 4. Animation

Scroll reveals, hero entrance, header condense, parallax and hover states are all CSS
transitions on `transform`/`opacity` only — the two properties the GPU handles without
repainting. There is no animation library.

- Reveals are driven from a single `requestAnimationFrame` batch shared with the scroll
  progress bar, parallax and scrollspy — one scroll listener for the whole page.
- Anything still hidden after 8 seconds is shown regardless, so a stalled font or a
  backgrounded tab can never leave copy invisible.
- `prefers-reduced-motion: reduce` disables the lot: no reveals, no parallax, no smooth
  scroll. Verified.

---

## 5. Performance

| | |
|---|---|
| First paint | ~200 ms |
| Initial load | 358 KB across 12 requests |
| Whole page, every image loaded | 846 KB across 26 requests |
| Third-party JS before interaction | none |

Images are WebP with `srcset` at two or three widths and JPEG/PNG fallbacks; every one
carries `width`/`height` so nothing shifts as the page loads. The hero is preloaded.

**YouTube and Google Maps load only when clicked.** The map embed alone pulls ~1.6 MB of
Google script — deferring it behind a "Show map" button cut the full page from 2.8 MB to
846 KB. "Get directions" is a plain link and works without loading anything.

---

## 6. Accessibility

Skip link · visible focus rings throughout · mobile menu traps focus and closes on
`Escape` · 44 px minimum tap targets · alt text on every meaningful image, empty alt on
decoration · one `h1` and a clean heading order · `aria-current` on the nav as you scroll ·
carousel usable by keyboard.

**Contrast is measured, not assumed.** Every text node's real computed ratio was checked
against its composited background (83 elements, 0 failures, tightest 5.01:1 against a 4.5
requirement). Hero text sits on a photograph, where a computed ratio is meaningless, so
those were checked by sampling the actual rendered pixels behind each glyph at 375, 1440
and 1920 px — all pass.

Five genuine AA failures were found and fixed this way: muted text on the stone
background (3.67:1), the CTA-band eyebrow on tan (3.62:1), white on the terracotta "Best
value" flag (3.69:1), and the tan hero eyebrow over the brighter part of the photo
(3.17:1, fixed with a scrim shaped to the copy block rather than by dimming the image).

## 6b. On the phone specifically

Mobile is not the desktop layout squeezed:

- A **thumb bar** appears once the hero scrolls away, holding the only two actions that
  matter on a handset — call and register. Bookings here happen by phone.
- The hero uses a **different scrim strategy** on narrow screens: a vertical wash rather
  than the desktop's off-centre radial, because the copy fills the full width.
- Navigation becomes a focus-trapped drawer with display-face links, not a squashed row.
- The schedule's day header stacks below 430 px instead of colliding with the venue name.
- Back-to-top is suppressed on phones — the thumb bar owns that corner.

---

## 7. Notes for the client

Three things worth a decision before launch:

1. **The Slow Foxtrot video on the current site is dead** — YouTube returns "Not Found" for
   it. It has been replaced with Toronto Dance Spot's own promo video. To swap in a real
   foxtrot clip, change the `data-video` id on that card in `index.html`.
2. **Analytics are not installed.** The hub runs GA `G-51RGY6G3TP` and a Google Ads tag.
   Say the word and they go in.
3. **Two conflicts in the old content** are worth confirming: Wednesday shows three classes
   on socialballroom.ca but one on the hub, and the pricing page puts Tuesday/Thursday at
   Swansea while the schedule page says St. Olave's. The spreadsheet is the single source
   of truth now — whatever it says is what the site shows.

Also worth adding when you have it: the postal code for St. Olave's, for the
LocalBusiness schema in `index.html`.

---

## 8. Deploying

Drag the folder onto Netlify, Vercel or Cloudflare Pages — there is nothing to build.
Point socialballroom.ca at it once the client approves; the old WordPress site stays
untouched until the DNS swap.
