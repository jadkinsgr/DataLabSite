# Data Lab - Website (draft)

Static site for The Data Lab (MIDataLab), built as a single `index.html` (no build step). Loads GSAP + ScrollTrigger + Lenis from CDN for scroll animation and smooth scrolling; the page degrades gracefully to a plain fade-in if those CDNs are unreachable.

**Live preview:** https://jadkinsgr.github.io/DataLabSite/
**Production domain:** https://midatalab.net/ (Namecheap DNS pointed at GitHub Pages via the `CNAME` file; `www.midatalab.net` redirects to the apex)

## Status: draft

This is being iterated on via GitHub Pages, now pointed at the `midatalab.net` production domain (previously served by Wix). Once the design/content is approved, the remaining step is to:

1. Downgrade/cancel the Wix Premium plan once the cutover is confirmed working.

## Contents

- `index.html` - the entire site (inline CSS/JS, inline SVG favicon)
- `CNAME` - custom domain for GitHub Pages (`midatalab.net`)
- `pricing.pdf` - downloadable rate sheet, linked from the nav ("Pricing") and the contact section. Generated from `pricing.json`: edit the JSON, then run `node scripts/build-pricing.mjs` (needs Node 18+ and Chrome or Edge)

Brand assets (logos, intro/outro videos, music) and design files (brand tokens, slide/social/email templates) are not needed by the site and live in the `assets/` and `design/` folders of the `TheDataLab` repo.

## Local preview

Just open `index.html` in a browser - no build tooling required.
