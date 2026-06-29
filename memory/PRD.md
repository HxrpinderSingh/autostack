# AutoStack — PRD

## Problem Statement (verbatim summary)
A brutalist webapp called **AutoStack** — a curated library of ready-to-use automation scripts (Python, VBA, Google Apps Script) for ops/corporate professionals. Black/white + electric-blue (#00BFFF) accent, thick borders, hard offset shadows, no rounded corners (except pill tags), monospace for code/tags, Chivo display headings.

## Stack
- **Backend**: FastAPI + MongoDB (Motor), JWT auth (custom), bcrypt, emergentintegrations StripeCheckout (₹99 INR).
- **Frontend**: React 19 + React Router + Tailwind + sonner toasts + lucide-react icons.
- **Fonts**: Chivo (display), Outfit (body), Space Mono (code/tags).

## User Personas
- Ops analyst / corporate professional looking for paste-ready automations.
- Small admin team (single admin) publishing & managing scripts.

## Core Requirements
- Browse a library of scripts (filter by Python/VBA/GAS, Free/Premium, tags; search).
- View script details with code preview, README, "what it solves".
- Download free scripts (counter increments). Unlock premium via Stripe.
- Submit a feature request; community upvotes (fingerprint-based, no login).
- Admin login + CRUD for scripts (with file upload helpers for code/readme).

## Implemented (Feb 2026)
- ✅ Brutalist UI (Chivo / Space Mono / Outfit), dark #0D0D0D + #00BFFF accent.
- ✅ Home (hero, 3 stat boxes, featured grid, CTA strip).
- ✅ Library (sidebar filters + search + tag filter + grid + NEW/HOT badges).
- ✅ Script Detail (code block, README, what-it-solves, similar scripts, download, premium unlock).
- ✅ Request page (form + community list + fingerprint upvote toggle).
- ✅ Admin (login, list, create/edit/delete, draft toggle, file upload for code & readme).
- ✅ Stripe checkout (₹99 INR) — sessions created, polling on /payment/return, access-gating via payment_transactions.
- ✅ MongoDB collections: users, scripts, requests, upvotes, payment_transactions.
- ✅ 6 sample scripts auto-seeded on first start.

## P1 Backlog
- Admin: bulk import/export, draft preview, ZIP bundle upload (instead of inline code).
- Public: comments / "did this help?" feedback on each script.
- Better syntax highlighting (Prism/Shiki) instead of plain `<pre>`.
- Email notifications when a requested script is published.

## P2 Backlog
- Subscription tier ("AutoStack Pro" — all premium for ₹499/mo).
- Newsletter capture on the home page.
- Categories drilldown landing pages for SEO.
- Brute-force lockout on admin login (per playbook).

## Next Action Items
- User to verify on preview URL and try the admin flow.
- Consider hooking up a real Stripe webhook secret + production domain when deploying.
