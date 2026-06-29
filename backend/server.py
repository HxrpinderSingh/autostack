from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import logging
import bcrypt
import jwt as pyjwt
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Annotated

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, Query
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, ConfigDict, EmailStr

from emergentintegrations.payments.stripe.checkout import (
    StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest
)

# ----- MongoDB -----
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALG = "HS256"
PREMIUM_PRICE_INR = float(os.environ.get('PREMIUM_PRICE_INR', '99.0'))
STRIPE_API_KEY = os.environ.get('STRIPE_API_KEY', 'sk_test_emergent')

# ----- App -----
app = FastAPI(title="AutoStack API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
log = logging.getLogger("autostack")

# ----- Helpers -----
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()

def verify_password(p: str, h: str) -> bool:
    try:
        return bcrypt.checkpw(p.encode(), h.encode())
    except Exception:
        return False

def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email,
               "exp": datetime.now(timezone.utc) + timedelta(hours=12),
               "type": "access"}
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)

async def get_admin(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(401, "Not authenticated")
    try:
        payload = pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired")
    except pyjwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")
    user = await db.users.find_one({"id": payload.get("sub")}, {"_id": 0, "password_hash": 0})
    if not user or user.get("role") != "admin":
        raise HTTPException(403, "Forbidden")
    return user

# ----- Models -----
class LoginInput(BaseModel):
    email: EmailStr
    password: str

class ScriptIn(BaseModel):
    title: str
    description: str
    category: str  # "Python" | "VBA" | "Google Apps Script"
    tags: List[str] = []
    code: str
    readme: str = ""
    what_it_solves: List[str] = []
    is_premium: bool = False
    price: float = PREMIUM_PRICE_INR
    is_published: bool = True

class ScriptOut(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    title: str
    description: str
    category: str
    tags: List[str]
    code: str
    readme: str
    what_it_solves: List[str]
    is_premium: bool
    price: float
    download_count: int
    is_published: bool
    created_at: str

class RequestIn(BaseModel):
    description: str
    tool_preference: str = "Any"
    email: Optional[str] = None

class UpvoteIn(BaseModel):
    fingerprint: str

class CheckoutIn(BaseModel):
    script_id: str
    fingerprint: str
    origin_url: str

# ----- Auth -----
@api.post("/auth/login")
async def login(body: LoginInput, response: Response):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(401, "Invalid credentials")
    token = create_access_token(user["id"], email)
    response.set_cookie("access_token", token, httponly=True, secure=True, samesite="none", max_age=43200, path="/")
    return {"id": user["id"], "email": email, "role": user.get("role", "admin"), "token": token}

@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}

@api.get("/auth/me")
async def me(admin: dict = Depends(get_admin)):
    return admin

# ----- Public Scripts -----
def _script_doc_to_out(d: dict) -> dict:
    d = {**d}
    d.pop("_id", None)
    return d

@api.get("/scripts", response_model=List[ScriptOut])
async def list_scripts(
    q: Optional[str] = None,
    category: Optional[str] = None,
    premium: Optional[str] = None,
    include_unpublished: bool = False,
):
    query: dict = {}
    if not include_unpublished:
        query["is_published"] = True
    if category and category.lower() != "all":
        query["category"] = category
    if premium == "free":
        query["is_premium"] = False
    elif premium == "premium":
        query["is_premium"] = True
    if q:
        query["$or"] = [
            {"title": {"$regex": q, "$options": "i"}},
            {"description": {"$regex": q, "$options": "i"}},
            {"tags": {"$regex": q, "$options": "i"}},
        ]
    docs = await db.scripts.find(query).sort("created_at", -1).to_list(500)
    return [_script_doc_to_out(d) for d in docs]

@api.get("/scripts/stats")
async def scripts_stats():
    total = await db.scripts.count_documents({"is_published": True})
    cats = await db.scripts.distinct("category", {"is_published": True})
    reqs = await db.requests.count_documents({})
    return {"total_scripts": total, "categories": len(cats), "requests": reqs}

@api.get("/scripts/{sid}", response_model=ScriptOut)
async def get_script(sid: str):
    doc = await db.scripts.find_one({"id": sid})
    if not doc:
        raise HTTPException(404, "Not found")
    return _script_doc_to_out(doc)

@api.post("/scripts/{sid}/download")
async def increment_download(sid: str):
    doc = await db.scripts.find_one({"id": sid})
    if not doc:
        raise HTTPException(404, "Not found")
    if doc.get("is_premium"):
        # downloads for premium only allowed after purchase verified by caller endpoint
        # but we'll still track attempts; gating happens in download-zip endpoint
        pass
    await db.scripts.update_one({"id": sid}, {"$inc": {"download_count": 1}})
    return {"ok": True}

@api.get("/scripts/{sid}/access")
async def check_access(sid: str, fingerprint: str):
    """Check if a fingerprint has purchased access to a premium script."""
    doc = await db.scripts.find_one({"id": sid})
    if not doc:
        raise HTTPException(404, "Not found")
    if not doc.get("is_premium"):
        return {"unlocked": True}
    txn = await db.payment_transactions.find_one({
        "script_id": sid, "fingerprint": fingerprint, "payment_status": "paid"
    })
    return {"unlocked": bool(txn)}

# ----- Requests / Upvotes -----
@api.get("/requests")
async def list_requests():
    docs = await db.requests.find({}).sort("upvotes", -1).to_list(500)
    out = []
    for d in docs:
        d.pop("_id", None)
        out.append(d)
    return out

@api.post("/requests")
async def create_request(body: RequestIn):
    doc = {
        "id": str(uuid.uuid4()),
        "description": body.description.strip(),
        "tool_preference": body.tool_preference,
        "email": body.email,
        "upvotes": 0,
        "created_at": now_iso(),
    }
    if not doc["description"]:
        raise HTTPException(400, "Description required")
    await db.requests.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.post("/requests/{rid}/upvote")
async def upvote(rid: str, body: UpvoteIn):
    req = await db.requests.find_one({"id": rid})
    if not req:
        raise HTTPException(404, "Not found")
    fp = body.fingerprint.strip()
    if not fp:
        raise HTTPException(400, "Fingerprint required")
    existing = await db.upvotes.find_one({"request_id": rid, "fingerprint": fp})
    if existing:
        # toggle off
        await db.upvotes.delete_one({"_id": existing["_id"]})
        await db.requests.update_one({"id": rid}, {"$inc": {"upvotes": -1}})
        return {"upvoted": False}
    await db.upvotes.insert_one({"request_id": rid, "fingerprint": fp, "created_at": now_iso()})
    await db.requests.update_one({"id": rid}, {"$inc": {"upvotes": 1}})
    return {"upvoted": True}

@api.get("/requests/upvoted")
async def upvoted_by(fingerprint: str):
    docs = await db.upvotes.find({"fingerprint": fingerprint}).to_list(1000)
    return {"ids": [d["request_id"] for d in docs]}

# ----- Admin CRUD -----
@api.post("/admin/scripts", response_model=ScriptOut)
async def admin_create(body: ScriptIn, admin: dict = Depends(get_admin)):
    doc = body.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["download_count"] = 0
    doc["created_at"] = now_iso()
    await db.scripts.insert_one(doc)
    return _script_doc_to_out(doc)

@api.put("/admin/scripts/{sid}", response_model=ScriptOut)
async def admin_update(sid: str, body: ScriptIn, admin: dict = Depends(get_admin)):
    existing = await db.scripts.find_one({"id": sid})
    if not existing:
        raise HTTPException(404, "Not found")
    upd = body.model_dump()
    await db.scripts.update_one({"id": sid}, {"$set": upd})
    doc = await db.scripts.find_one({"id": sid})
    return _script_doc_to_out(doc)

@api.delete("/admin/scripts/{sid}")
async def admin_delete(sid: str, admin: dict = Depends(get_admin)):
    res = await db.scripts.delete_one({"id": sid})
    return {"deleted": res.deleted_count}

@api.get("/admin/scripts", response_model=List[ScriptOut])
async def admin_list(admin: dict = Depends(get_admin)):
    docs = await db.scripts.find({}).sort("created_at", -1).to_list(500)
    return [_script_doc_to_out(d) for d in docs]

# ----- Payments (Stripe) -----
@api.post("/payments/checkout")
async def create_checkout(body: CheckoutIn, request: Request):
    script = await db.scripts.find_one({"id": body.script_id})
    if not script:
        raise HTTPException(404, "Script not found")
    if not script.get("is_premium"):
        raise HTTPException(400, "Script is free")

    amount = float(script.get("price") or PREMIUM_PRICE_INR)  # server-side enforced
    currency = "inr"

    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)

    origin = body.origin_url.rstrip("/")
    success_url = f"{origin}/payment/return?session_id={{CHECKOUT_SESSION_ID}}&script_id={body.script_id}"
    cancel_url = f"{origin}/script/{body.script_id}"

    req = CheckoutSessionRequest(
        amount=amount,
        currency=currency,
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "script_id": body.script_id,
            "fingerprint": body.fingerprint,
            "purpose": "premium_unlock",
        },
    )
    session: CheckoutSessionResponse = await stripe.create_checkout_session(req)

    await db.payment_transactions.insert_one({
        "id": str(uuid.uuid4()),
        "session_id": session.session_id,
        "script_id": body.script_id,
        "fingerprint": body.fingerprint,
        "amount": amount,
        "currency": currency,
        "payment_status": "pending",
        "status": "initiated",
        "metadata": {"script_id": body.script_id, "fingerprint": body.fingerprint},
        "created_at": now_iso(),
    })
    return {"url": session.url, "session_id": session.session_id}

@api.get("/payments/status/{session_id}")
async def payment_status(session_id: str, request: Request):
    txn = await db.payment_transactions.find_one({"session_id": session_id})
    if not txn:
        raise HTTPException(404, "Transaction not found")

    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    try:
        status: CheckoutStatusResponse = await stripe.get_checkout_status(session_id)
    except Exception as e:
        log.error(f"stripe status err: {e}")
        return {"payment_status": txn.get("payment_status", "pending"), "status": txn.get("status", "initiated")}

    # only update once if changed (idempotent)
    if txn.get("payment_status") != status.payment_status or txn.get("status") != status.status:
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"payment_status": status.payment_status, "status": status.status, "updated_at": now_iso()}}
        )
    return {"payment_status": status.payment_status, "status": status.status,
            "amount_total": status.amount_total, "currency": status.currency,
            "script_id": txn.get("script_id"), "fingerprint": txn.get("fingerprint")}

@api.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    body = await request.body()
    sig = request.headers.get("Stripe-Signature", "")
    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    try:
        evt = await stripe.handle_webhook(body, sig)
        if evt.session_id:
            await db.payment_transactions.update_one(
                {"session_id": evt.session_id},
                {"$set": {"payment_status": evt.payment_status, "updated_at": now_iso()}}
            )
    except Exception as e:
        log.error(f"webhook err: {e}")
    return {"ok": True}

# ----- Startup -----
SAMPLE_SCRIPTS = [
    {
        "title": "Excel Sheet Splitter",
        "description": "Split a massive Excel workbook into separate files by a column value.",
        "category": "Python",
        "tags": ["excel", "pandas", "automation"],
        "code": "import pandas as pd\nimport os\n\nfile = 'data.xlsx'\nsplit_col = 'Region'\nout_dir = 'output'\nos.makedirs(out_dir, exist_ok=True)\n\ndf = pd.read_excel(file)\nfor val, group in df.groupby(split_col):\n    safe = str(val).replace('/', '_')\n    group.to_excel(f'{out_dir}/{safe}.xlsx', index=False)\nprint('Done.')\n",
        "readme": "## How to use\n1. Install: `pip install pandas openpyxl`\n2. Place your `data.xlsx` next to the script.\n3. Change `split_col` to the column you want to split by.\n4. Run: `python split.py`\n",
        "what_it_solves": [
            "Splits one huge spreadsheet into per-team / per-region files in seconds.",
            "Removes the manual filter + copy-paste-save loop your team hates.",
            "Works with any column — region, owner, status, anything."
        ],
        "is_premium": False,
        "price": 0.0,
    },
    {
        "title": "Gmail Auto-Labeler",
        "description": "Automatically label and archive Gmail messages matching a query.",
        "category": "Google Apps Script",
        "tags": ["gmail", "gas", "email"],
        "code": "function autoLabel() {\n  const query = 'from:billing@vendor.com newer_than:7d';\n  const label = GmailApp.getUserLabelByName('Invoices') || GmailApp.createLabel('Invoices');\n  const threads = GmailApp.search(query);\n  threads.forEach(t => { t.addLabel(label); t.moveToArchive(); });\n}\n",
        "readme": "## Setup\n1. Open https://script.google.com → New project\n2. Paste this code, save.\n3. Triggers → Add Trigger → `autoLabel` → Time-driven → Every hour.\n",
        "what_it_solves": [
            "Keeps your inbox clean without ever clicking 'archive' again.",
            "Routes vendor / billing / receipts mail to their own labels automatically.",
            "Set up once. Runs forever."
        ],
        "is_premium": False,
        "price": 0.0,
    },
    {
        "title": "VBA Pivot Refresh-All",
        "description": "Refresh every PivotTable and connection in a workbook with one shortcut.",
        "category": "VBA",
        "tags": ["excel", "vba", "pivot"],
        "code": "Sub RefreshEverything()\n    Dim ws As Worksheet, pt As PivotTable\n    For Each ws In ThisWorkbook.Worksheets\n        For Each pt In ws.PivotTables\n            pt.RefreshTable\n        Next pt\n    Next ws\n    ThisWorkbook.RefreshAll\n    MsgBox \"All pivots refreshed.\", vbInformation\nEnd Sub\n",
        "readme": "## Install\n1. ALT+F11 to open VBA editor.\n2. Insert → Module, paste the code.\n3. Assign to a button or a shortcut: Developer → Macros → Options.\n",
        "what_it_solves": [
            "Refreshes every pivot + external connection in one click.",
            "No more manually clicking each pivot tab.",
            "Pairs perfectly with the morning-coffee monthly report routine."
        ],
        "is_premium": False,
        "price": 0.0,
    },
    {
        "title": "PDF Invoice Extractor (Premium)",
        "description": "Bulk extract line items from PDF invoices into a clean Excel sheet.",
        "category": "Python",
        "tags": ["pdf", "invoice", "ocr", "premium"],
        "code": "# Premium: full source unlocked after purchase.\nimport pdfplumber, pandas as pd, re, glob\n\nROWS = []\nfor path in glob.glob('invoices/*.pdf'):\n    with pdfplumber.open(path) as pdf:\n        text = '\\n'.join(p.extract_text() or '' for p in pdf.pages)\n        # ... advanced parsing logic (regex + table heuristics) ...\n        ROWS.append({'file': path, 'total': 0})\n\npd.DataFrame(ROWS).to_excel('invoices.xlsx', index=False)\n",
        "readme": "## Premium Script\nUnlock for ₹99 to download the full source + sample data + parsing rules.\n",
        "what_it_solves": [
            "Turns a folder of PDF invoices into one clean Excel sheet.",
            "Handles GST, line items, vendor names, totals.",
            "Saves your AP team an entire afternoon every week."
        ],
        "is_premium": True,
        "price": 99.0,
    },
    {
        "title": "Slack Daily Standup Bot",
        "description": "Post a daily standup prompt and collect responses in a Google Sheet.",
        "category": "Google Apps Script",
        "tags": ["slack", "standup", "gas"],
        "code": "function postStandup() {\n  const url = PropertiesService.getScriptProperties().getProperty('SLACK_WEBHOOK');\n  const payload = { text: ':wave: Daily standup — drop your update in the thread.' };\n  UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', payload: JSON.stringify(payload) });\n}\n",
        "readme": "## Setup\n1. Create an Incoming Webhook in Slack.\n2. Project Settings → Script Properties → `SLACK_WEBHOOK` = your URL.\n3. Trigger: every weekday 09:30.\n",
        "what_it_solves": [
            "Never forget to kick off standup again.",
            "Threaded updates = an archive your manager can scroll.",
            "Replaces that one person who always has to ping the channel."
        ],
        "is_premium": False,
        "price": 0.0,
    },
    {
        "title": "CSV Deduper + Cleaner",
        "description": "Deduplicate, trim, lowercase emails, fix phone formats — one command.",
        "category": "Python",
        "tags": ["csv", "data-cleaning", "etl"],
        "code": "import pandas as pd, re, sys\n\nf = sys.argv[1]\ndf = pd.read_csv(f, dtype=str).fillna('')\ndf.columns = [c.strip().lower().replace(' ', '_') for c in df.columns]\nif 'email' in df: df['email'] = df['email'].str.lower().str.strip()\nif 'phone' in df: df['phone'] = df['phone'].apply(lambda x: re.sub(r'\\D','', x))\ndf = df.drop_duplicates()\ndf.to_csv(f.replace('.csv', '_clean.csv'), index=False)\nprint('Saved:', f.replace('.csv','_clean.csv'))\n",
        "readme": "`python clean.py leads.csv` — outputs `leads_clean.csv`.",
        "what_it_solves": [
            "Kills duplicates that sneak into your CRM exports.",
            "Normalises emails + phones so dedup actually works.",
            "Run before any mail-merge to look professional."
        ],
        "is_premium": False,
        "price": 0.0,
    },
]

async def seed_admin():
    email = os.environ["ADMIN_EMAIL"].lower()
    pwd = os.environ["ADMIN_PASSWORD"]
    existing = await db.users.find_one({"email": email})
    if not existing:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": email,
            "password_hash": hash_password(pwd),
            "role": "admin",
            "created_at": now_iso(),
        })
        log.info("Admin seeded")
    elif not verify_password(pwd, existing["password_hash"]):
        await db.users.update_one({"email": email}, {"$set": {"password_hash": hash_password(pwd)}})
        log.info("Admin password updated")

async def seed_scripts():
    count = await db.scripts.count_documents({})
    if count > 0:
        return
    for s in SAMPLE_SCRIPTS:
        doc = {**s}
        doc["id"] = str(uuid.uuid4())
        doc["download_count"] = 0
        doc["is_published"] = True
        doc["created_at"] = now_iso()
        doc.setdefault("readme", "")
        doc.setdefault("what_it_solves", [])
        await db.scripts.insert_one(doc)
    log.info(f"Seeded {len(SAMPLE_SCRIPTS)} scripts")

@app.on_event("startup")
async def on_start():
    await db.users.create_index("email", unique=True)
    await db.scripts.create_index("id", unique=True)
    await db.requests.create_index("id", unique=True)
    await db.upvotes.create_index([("request_id", 1), ("fingerprint", 1)], unique=True)
    await db.payment_transactions.create_index("session_id", unique=True)
    await seed_admin()
    await seed_scripts()

@app.on_event("shutdown")
async def on_stop():
    client.close()

# ----- Health -----
@api.get("/")
async def root():
    return {"name": "AutoStack API", "ok": True}

app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)
