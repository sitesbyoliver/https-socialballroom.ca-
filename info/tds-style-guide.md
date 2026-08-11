# TDS Style Guide — socialballroom.ca rebuild
Target look: torontodancespot.com (2024 redesign by 77WEBZ, Oxygen builder on WordPress).
Source: site `<head>` CSS tokens + full-page screenshots of both sites. Use together with `tds-client-info.md`.

## 1. Color tokens (exact, from site CSS)
| Token | Hex | Observed use |
|---|---|---|
| base | #f9f9f9 | Page background (warm off-white) |
| base-2 | #ffffff | Cards / pure white |
| contrast | #111111 | Body text, dark hero + dark section backgrounds, footer |
| contrast-2 | #636363 | Secondary text, button hover |
| contrast-3 | #A4A4A4 | Muted text, ghost/watermark tints |
| accent | #cfcabe | Stone — light feature bands |
| accent-2 | #c2a990 | Tan/camel — "We will teach you dancing" band, primary pill button (verify vs accent-3 on live) |
| accent-3 | #d8613c | Terracotta — warm accent / highlights |
| accent-4 | #b1c5a4 | Sage green (rarely used) |
| accent-5 | #b5bdbc | Gray-green (rarely used) |

Section transitions: soft vertical gradients from an accent into #F9F9F9, e.g.
`linear-gradient(to bottom, #C2A990 0%, #F9F9F9 100%)` and 50/50 hard-split versions. Use sparingly, exactly like the hub.

## 2. Typography
Load: `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Unbounded:wght@300;400;500;600;700&family=Fahkwang:wght@300;400;500;600&family=Inter:wght@300;400;500;600;700&family=Cardo:ital,wght@0,400;0,700;1,400&display=swap">`

| Role | Font | Treatment |
|---|---|---|
| Display / page titles / "DANCE" watermark | Unbounded | ALL CAPS, weight 400–600, line-height 1.15, can add slight letterspacing |
| Overlines / eyebrows | Fahkwang | ALL CAPS, small (0.8–0.9rem), letter-spacing ~0.25em, weight 400–500 |
| Body | Inter | 1.05rem, line-height 1.55, weight 400; #111 on light, #f9f9f9 on dark |
| Secondary headings / editorial serif | Cardo | Weight 400, only where the hub uses serif; verify by eye |

Type scale (from tokens): small 0.9rem · body 1.05rem · h3 clamp(1.39–1.85rem) · h2 clamp(1.85–2.5rem) · h1 clamp(2.5–3.27rem). Headings line-height 1.2 (hero 1.15).

## 3. Buttons
- Primary: pill (border-radius 9999px), background #c2a990, text #111, weight 500, padding ~0.7rem 1.6rem, label always "REGISTER TODAY!" — links to https://torontodancespot.com/dance-class-registration/
- Secondary: outlined pill, transparent bg, 1px border (#f9f9f9 on dark / #111 on light), used for the phone: "📞 647.937.9378" → tel:6479379378 (use an icon, not emoji, in build)
- Hover: darken toward #636363 / fill on outline. Verify exact primary hue against screenshots (could be a muted terracotta) before shipping.

## 4. Layout system
- Content width 620px (text), wide sections 1280px, centered; generous vertical padding (min(6.5rem, 8vw) between sections)
- Section rhythm (copy the hub): dark hero → light intro → light/tan feature band → dark CTA band → light content → dark footer
- Radius: cards subtle (~0.33rem–12px), buttons full pill
- Shadows available: `6px 6px 9px rgba(0,0,0,0.2)` (natural) — hub uses them lightly; default to flat

## 5. Signature components (from screenshots — reproduce these)
1. **Hero (dark):** full-bleed dance photo, dark overlay; Fahkwang overline ("WE'LL TEACH YOU DANCING!" style); huge Unbounded ALL-CAPS title ("BALLROOM DANCE CLASSES TORONTO"); 1–2 sentence Inter subtext; primary pill + phone pill side by side.
2. **Overline + heading pattern:** every section opens with a small letterspaced eyebrow ("JOIN OUR", "WE'VE GOT", "ANIA & ADAM") above the big heading.
3. **Class cards:** white card, black-and-white/duotone photo, rotated vertical label along the photo edge (e.g. "– BALLROOM DANCING –"), short blurb, small outlined "LEARN MORE" button.
4. **Ghost watermark:** giant Unbounded "DANCE" in very low-contrast gray (#eee-ish on light, #1a1a1a on dark) behind CTA bands.
5. **Instructor block:** photo left, overline "ANIA & ADAM", heading, two text columns, pull-quote with oversized quotation mark.
6. **Tan CTA band:** #c2a990 background, ghost "DANCE" behind, heading "We will teach you dancing", primary + phone buttons.
7. **Testimonial:** big quote glyph, italic-free Inter quote, "— Name" attribution, simple prev/next arrows (static is fine).
8. **Footer (dark #111):** logo + one-liner + phone/email/socials, then columns: Locations (3 venues) · Dance classes (links to hub pages) · Quick links (Registration, Schedule, Pricing, Gift certificates, Contact, Terms). © 2026 Toronto Dance Spot.

## 6. Page blueprint — new socialballroom.ca (single page)
1. Hero (Ballroom) — dark, per component 1
2. Intro — "HAVE FUN AND.." / "Learn Ballroom Dancing with us!" (reuse hub ballroom-page copy from tds-client-info.md)
3. **Schedule — Google Sheet driven** (the core feature): weekly classes as cards (Day · Time · Level · Prices); special events section below, sorted by date, past dates auto-hidden; fallback text "Call 647-937-9378 for the current schedule" if fetch fails
4. Pricing strip — 60min group: drop-in $31/person · $58/couple; 5-week $115/person · $230/couple; "Couples don't pay HST"; link to hub pricing page for full table
5. Location — St. Olave's Anglican Church, 360 Windermere Ave; photo + embedded map + "Contact us before your first visit" note
6. Why us — 6 small cards (professional instructors / levels / pricing / atmosphere / privates / venues) from hub copy
7. Videos — the 3 YouTube embeds (Waltz, Slow Foxtrot, Viennese Waltz)
8. Special offers — couple's HST special + gift certificates (hub links)
9. CTA band (tan) + footer

## 7. Data: Google Sheet contract
- Tab "WeeklyClasses": Day | StartTime | EndTime | ClassName | Level | DropInPrice | FiveWeekPrice | Notes | Show
- Tab "SpecialEvents": Date (YYYY-MM-DD) | Title | StartTime | EndTime | Price | Notes | Show
- Published to web as CSV per tab; fetched client-side, parsed with PapaParse (CDN); rows with Show ≠ "yes" skipped; SpecialEvents filtered to Date ≥ today, sorted ascending.

## 8. Tech & SEO notes
- Static: one index.html + styles.css + app.js, no framework/build step; deploy to Vercel/Cloudflare Pages preview, then point socialballroom.ca at it after client approval (keep old WP untouched until DNS swap)
- lang="en-CA"; title pattern: "Ballroom Dance Classes Toronto | Toronto Dance Spot"; meta description ~150 chars; LocalBusiness/DanceSchool schema markup with St. Olave's address + phone
- Favicon: reuse https://torontodancespot.com/wp-content/uploads/2024/07/Favicon-300x300.jpg (download into the repo, don't hotlink)
- Hub runs GA (G-51RGY6G3TP) + Google Ads tag — ask the client whether to add the same tags before launch; don't add by default
- Images: download the hub's ballroom/venue photos into /assets rather than hotlinking (list in tds-client-info.md); apply grayscale/duotone via CSS to match card style

## 9. Claude Code prompt (paste this)
"Read tds-client-info.md and tds-style-guide.md in this folder, plus the two screenshots. Rebuild socialballroom.ca as a static single-page site (index.html + styles.css + app.js, no framework) that visually matches torontodancespot.com using ONLY the tokens, fonts, components, and page blueprint in the style guide — do not invent a different aesthetic. Implement the Google Sheet schedule exactly per section 7 with a SHEET_URL config constant at the top of app.js and the phone-number fallback. All Register buttons link to the hub registration page. Fully responsive (test 375px), semantic HTML, LocalBusiness schema, no console errors. When done, tell me exactly where to paste the two published-CSV URLs."
