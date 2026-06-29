# AutoStack Test Credentials

## Admin Account
- Email: `admin@autostack.dev`
- Password: `autostack2026`
- Role: `admin`

## Auth Endpoints
- POST `/api/auth/login` — login (returns JWT, sets httpOnly cookie)
- POST `/api/auth/logout` — clears cookie
- GET `/api/auth/me` — current admin

## Admin-only Endpoints (require Authorization: Bearer or cookie)
- POST `/api/admin/scripts` — create
- PUT `/api/admin/scripts/{id}` — update
- DELETE `/api/admin/scripts/{id}` — delete
- POST `/api/admin/scripts/{id}/publish` — toggle publish

## Public Endpoints
- GET `/api/scripts` — list published scripts (supports ?q=&category=&premium=)
- GET `/api/scripts/{id}` — get script detail
- POST `/api/scripts/{id}/download` — increment download counter
- GET `/api/requests` — list community requests
- POST `/api/requests` — create new request
- POST `/api/requests/{id}/upvote` — upvote (fingerprint via body)
- POST `/api/payments/checkout` — create Stripe session for premium script
- GET `/api/payments/status/{session_id}` — poll payment status
- POST `/api/webhook/stripe` — Stripe webhook

## Stripe Test
- Test card: 4242 4242 4242 4242, any future exp, any CVC
- Amount: ₹99 INR (configurable via PREMIUM_PRICE_INR env)
