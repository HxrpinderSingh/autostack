"""AutoStack backend integration tests."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://automation-hub-375.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN_EMAIL = "admin@autostack.dev"
ADMIN_PASSWORD = "autostack2026"


@pytest.fixture(scope="session")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def admin_token(client):
    r = client.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, f"login failed: {r.status_code} {r.text}"
    data = r.json()
    assert "token" in data and data["token"]
    # cookie should be set
    assert any(c.name == "access_token" for c in client.cookies), "access_token cookie not set"
    return data["token"]


@pytest.fixture(scope="session")
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}


# ---------- Health ----------
class TestHealth:
    def test_root(self, client):
        r = client.get(f"{API}/")
        assert r.status_code == 200
        assert r.json().get("ok") is True


# ---------- Scripts (public) ----------
class TestScripts:
    def test_list_scripts_seeded(self, client):
        r = client.get(f"{API}/scripts")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) >= 6, f"expected >=6 seeded, got {len(data)}"
        # validate shape
        s = data[0]
        for k in ["id", "title", "category", "is_premium", "download_count", "is_published"]:
            assert k in s

    def test_stats(self, client):
        r = client.get(f"{API}/scripts/stats")
        assert r.status_code == 200
        d = r.json()
        assert d["total_scripts"] >= 6
        assert d["categories"] >= 3
        assert "requests" in d

    def test_get_single_script(self, client):
        items = client.get(f"{API}/scripts").json()
        sid = items[0]["id"]
        r = client.get(f"{API}/scripts/{sid}")
        assert r.status_code == 200
        assert r.json()["id"] == sid

    def test_get_unknown_script(self, client):
        r = client.get(f"{API}/scripts/nonexistent-id-xyz")
        assert r.status_code == 404

    def test_download_increments(self, client):
        items = client.get(f"{API}/scripts").json()
        free = next(s for s in items if not s["is_premium"])
        sid, before = free["id"], free["download_count"]
        r = client.post(f"{API}/scripts/{sid}/download")
        assert r.status_code == 200
        after = client.get(f"{API}/scripts/{sid}").json()["download_count"]
        assert after == before + 1

    def test_access_premium_locked(self, client):
        items = client.get(f"{API}/scripts").json()
        premium = next((s for s in items if s["is_premium"]), None)
        assert premium is not None, "no premium script seeded"
        r = client.get(f"{API}/scripts/{premium['id']}/access", params={"fingerprint": "test-fp-locked"})
        assert r.status_code == 200
        assert r.json()["unlocked"] is False

    def test_filter_category(self, client):
        r = client.get(f"{API}/scripts", params={"category": "Python"})
        assert r.status_code == 200
        for s in r.json():
            assert s["category"] == "Python"

    def test_filter_premium(self, client):
        r = client.get(f"{API}/scripts", params={"premium": "free"})
        assert r.status_code == 200
        for s in r.json():
            assert s["is_premium"] is False

    def test_search_query(self, client):
        r = client.get(f"{API}/scripts", params={"q": "excel"})
        assert r.status_code == 200
        assert len(r.json()) >= 1


# ---------- Auth ----------
class TestAuth:
    def test_login_success(self, client):
        r = client.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert r.status_code == 200
        assert r.json()["role"] == "admin"

    def test_login_invalid(self, client):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_me_with_bearer(self, admin_token):
        r = requests.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        assert r.json()["email"] == ADMIN_EMAIL

    def test_me_unauth(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401


# ---------- Admin CRUD ----------
class TestAdminCRUD:
    def test_admin_create_unauth(self):
        r = requests.post(f"{API}/admin/scripts", json={
            "title": "x", "description": "x", "category": "Python", "code": "x"
        })
        assert r.status_code == 401

    def test_admin_full_crud(self, auth_headers):
        # CREATE
        payload = {
            "title": "TEST_Script_X", "description": "test desc",
            "category": "Python", "tags": ["test"], "code": "print(1)",
            "readme": "rm", "what_it_solves": ["x"], "is_premium": False,
            "price": 0.0, "is_published": True
        }
        r = requests.post(f"{API}/admin/scripts", json=payload, headers=auth_headers)
        assert r.status_code == 200, r.text
        created = r.json()
        sid = created["id"]
        assert created["title"] == "TEST_Script_X"

        # GET to verify
        r2 = requests.get(f"{API}/scripts/{sid}")
        assert r2.status_code == 200
        assert r2.json()["title"] == "TEST_Script_X"

        # UPDATE
        payload["title"] = "TEST_Script_X_Updated"
        r3 = requests.put(f"{API}/admin/scripts/{sid}", json=payload, headers=auth_headers)
        assert r3.status_code == 200
        assert r3.json()["title"] == "TEST_Script_X_Updated"

        # DELETE
        r4 = requests.delete(f"{API}/admin/scripts/{sid}", headers=auth_headers)
        assert r4.status_code == 200
        assert r4.json()["deleted"] == 1

        # verify gone
        r5 = requests.get(f"{API}/scripts/{sid}")
        assert r5.status_code == 404


# ---------- Requests + Upvotes ----------
class TestRequests:
    created_id = None
    fp = f"test-fp-{uuid.uuid4().hex[:8]}"

    def test_create_request(self):
        r = requests.post(f"{API}/requests", json={
            "description": "TEST_ Need an automation for x", "tool_preference": "Python"
        })
        assert r.status_code == 200
        d = r.json()
        assert d["upvotes"] == 0
        assert d["description"].startswith("TEST_")
        TestRequests.created_id = d["id"]

    def test_list_requests(self):
        r = requests.get(f"{API}/requests")
        assert r.status_code == 200
        ids = [x["id"] for x in r.json()]
        assert TestRequests.created_id in ids

    def test_upvote_toggle(self):
        rid = TestRequests.created_id
        # upvote ON
        r = requests.post(f"{API}/requests/{rid}/upvote", json={"fingerprint": TestRequests.fp})
        assert r.status_code == 200
        assert r.json()["upvoted"] is True

        # verify counter
        item = next(x for x in requests.get(f"{API}/requests").json() if x["id"] == rid)
        assert item["upvotes"] == 1

        # verify upvoted-by
        r2 = requests.get(f"{API}/requests/upvoted", params={"fingerprint": TestRequests.fp})
        assert rid in r2.json()["ids"]

        # toggle OFF
        r3 = requests.post(f"{API}/requests/{rid}/upvote", json={"fingerprint": TestRequests.fp})
        assert r3.status_code == 200
        assert r3.json()["upvoted"] is False
        item = next(x for x in requests.get(f"{API}/requests").json() if x["id"] == rid)
        assert item["upvotes"] == 0

    def test_create_request_empty(self):
        r = requests.post(f"{API}/requests", json={"description": "   "})
        assert r.status_code == 400


# ---------- Payments ----------
class TestPayments:
    def test_checkout_premium(self, client):
        items = client.get(f"{API}/scripts").json()
        premium = next(s for s in items if s["is_premium"])
        r = requests.post(f"{API}/payments/checkout", json={
            "script_id": premium["id"],
            "fingerprint": "test-fp-checkout",
            "origin_url": BASE_URL,
        })
        assert r.status_code == 200, r.text
        d = r.json()
        assert "url" in d and d["url"].startswith("http")
        assert "session_id" in d
        # status endpoint
        r2 = requests.get(f"{API}/payments/status/{d['session_id']}")
        assert r2.status_code == 200
        assert "payment_status" in r2.json()

    def test_checkout_free_rejects(self, client):
        items = client.get(f"{API}/scripts").json()
        free = next(s for s in items if not s["is_premium"])
        r = requests.post(f"{API}/payments/checkout", json={
            "script_id": free["id"], "fingerprint": "x", "origin_url": BASE_URL
        })
        assert r.status_code == 400

    def test_checkout_unknown_script(self):
        r = requests.post(f"{API}/payments/checkout", json={
            "script_id": "no-such", "fingerprint": "x", "origin_url": BASE_URL
        })
        assert r.status_code == 404
