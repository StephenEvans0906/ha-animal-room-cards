#!/usr/bin/env python3
"""Morning App Store summary for Siphon, Corkbark and Leaflitter, sent to Stephen's phone through Home Assistant.

Run by .github/workflows/siphon-sales.yml. Reads yesterday's (Pacific time) daily SALES report from the App Store
Connect API and posts one short line to the SALES_HOOK webhook (the "Siphon Sales Pings" automation in Home Assistant).
The repository is public, so this script never prints numbers, URLs or keys: only "sent" or an HTTP status.
"""
import gzip, io, json, os, sys, time, urllib.error, urllib.request
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import jwt  # PyJWT[crypto]

API = "https://api.appstoreconnect.apple.com"
FIRST = {"1", "1F", "1T", "F1", "1E", "1EP", "1EU"}
AGAIN = {"3", "3F", "3T", "F3"}
IAP = {"IA1", "IA9", "IAY", "IAC", "FI1"}
PLAN = {"pro_yearly": "Yearly", "pro_monthly": "Monthly", "pro": "Lifetime"}
# One summary per app (Dec 30 2026: Corkbark and Leaflitter added). Download rows carry the app's Apple id; Pro rows
# carry the product SKU, which starts with the app's prefix. Home Assistant files each post under its "app".
APPS = [("siphon", "Siphon", "6851736963", "siphon_"), ("corkbark", "Corkbark", "6853262620", "reptile_"),
        ("leaflitter", "Leaflitter", "6853262657", "isopod_")]


def token():
    now = int(time.time())
    return jwt.encode({"iss": os.environ["ISSUER"], "iat": now, "exp": now + 900, "aud": "appstoreconnect-v1"},
                      os.environ["KEY_P8"], algorithm="ES256", headers={"kid": os.environ["KEY_ID"], "typ": "JWT"})


def call(url):
    req = urllib.request.Request(url, headers={"Authorization": "Bearer " + token(), "Accept": "application/a-gzip, application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def post_hook(app, title, message):
    req = urllib.request.Request(os.environ["SALES_HOOK"], data=json.dumps({"app": app, "title": title, "message": message}).encode(),
                                 headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=30) as r:
        print(app, "sent", r.status)


def fetch(day, final):
    """One day's report rows; None when it isn't ready yet (a morning run)."""
    q = ("filter[frequency]=DAILY&filter[reportType]=SALES&filter[reportSubType]=SUMMARY&filter[version]=1_1"
         f"&filter[vendorNumber]={os.environ['VENDOR']}&filter[reportDate]={day.isoformat()}")
    rows = []
    try:
        raw = gzip.decompress(call(f"{API}/v1/salesReports?{q}")).decode("utf-8")
        lines = raw.strip().split("\n")
        head = lines[0].split("\t")
        rows = [dict(zip(head, l.split("\t"))) for l in lines[1:] if l.strip()]
    except urllib.error.HTTPError as e:
        if e.code == 404 and not final:
            # Apple answers 404 both for "no sales that day" and "not ready yet", and the daily report is often not
            # ready at the morning run: say nothing now and let the afternoon run decide (Dec 28 2026: the morning
            # runs had been sending "0 Downloads" for days that had downloads)
            print("report not ready yet: nothing sent, a later run tries again")
            return None
        if e.code != 404:  # 404 on the last run of the day = Apple has no sales rows for that day
            print("report HTTP", e.code)
            try:
                for er in json.loads(e.read().decode()).get("errors", []):
                    print("apple says:", er.get("code"), "|", er.get("title"), "|", er.get("detail"))
            except Exception:
                pass
            try:
                call(f"{API}/v1/apps?limit=1")
                print("key check: the key works for /v1/apps, so it lacks Sales access")
            except urllib.error.HTTPError as e2:
                print("key check: /v1/apps also fails, HTTP", e2.code)
            sys.exit(1)
    return rows


def summary():
    # DAY=YYYY-MM-DD fetches that day (a catch-up run); otherwise yesterday, Pacific time
    day = (datetime.strptime(os.environ["DAY"], "%Y-%m-%d").date() if os.environ.get("DAY")
           else (datetime.now(ZoneInfo("America/Los_Angeles")) - timedelta(days=1)).date())
    final = os.environ.get("FINAL") == "true" or bool(os.environ.get("DAY"))
    rows = fetch(day, final)
    if rows is None:
        return
    label = f"{day.strftime('%a, %b')} {day.day}"
    for key, name, apple_id, prefix in APPS:
        mine = [r for r in rows if r.get("Apple Identifier", "") == apple_id or r.get("SKU", "").startswith(prefix)]
        post_hook(key, f"📊 {name} · {label}", line(mine, prefix))


def line(rows, prefix):
    first = again = 0
    plans, money = {}, {}
    for r in rows:
        t = r.get("Product Type Identifier", "")
        n = int(float(r.get("Units", "0") or 0))
        if t in FIRST:
            first += n
        elif t in AGAIN:
            again += n
        elif t in IAP:
            sku = r.get("SKU", "")
            name = PLAN.get(sku[len(prefix):] if sku.startswith(prefix) else sku, r.get("Title", "Pro"))
            plans[name] = plans.get(name, 0) + n
            cur = r.get("Currency of Proceeds", "USD")
            money[cur] = money.get(cur, 0.0) + n * float(r.get("Developer Proceeds", "0") or 0)
    parts = [f"{first} Download{'' if first == 1 else 's'}"]
    if again:
        parts.append(f"{again} Re-Download{'' if again == 1 else 's'}")
    if plans:
        parts.append("Pro: " + ", ".join(f"{v} {k}" for k, v in sorted(plans.items())))
    if money:
        parts.append("You Earn " + ", ".join(("$%.2f" % v) if c == "USD" else f"{v:.2f} {c}" for c, v in money.items()))
    elif not plans:
        parts.append("No Purchases")
    codes = sum(int(float(r.get("Units", "0") or 0)) for r in rows
                if r.get("Product Type Identifier", "") in IAP and r.get("Promo Code", "").strip())
    if codes:
        parts.append(f"{codes} Code{'' if codes == 1 else 's'} Used")
    return " · ".join(parts)

def backfill():
    # FROM=YYYY-MM-DD: every day from then to yesterday (Pacific) in one line per app (ONLY=corkbark,leaflitter limits the
    # apps), for an app connected after its launch. Home Assistant adds the totals like a day's (Dec 30 2026).
    start = datetime.strptime(os.environ["FROM"], "%Y-%m-%d").date()
    end = (datetime.now(ZoneInfo("America/Los_Angeles")) - timedelta(days=1)).date()
    rows, d = [], start
    while d <= end:
        rows += fetch(d, True) or []
        d += timedelta(days=1)
    only = [a for a in os.environ.get("ONLY", "").split(",") if a]
    span = f"{start.strftime('%b')} {start.day} To {end.strftime('%b')} {end.day}"
    for key, name, apple_id, prefix in APPS:
        if only and key not in only:
            continue
        mine = [r for r in rows if r.get("Apple Identifier", "") == apple_id or r.get("SKU", "").startswith(prefix)]
        post_hook(key, f"📊 {name} · {span}", line(mine, prefix))


if __name__ == "__main__":
    backfill() if os.environ.get("FROM") else summary()
