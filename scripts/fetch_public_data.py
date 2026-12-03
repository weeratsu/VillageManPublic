# -*- coding: utf-8 -*-
"""Fetch the latest public (view-only) VillageMan data from the Apps Script and
write villageman_data.js into this repo, so the web page shows the newest bills
instantly on load. Replaces pressing 'Export for web' in the app.
Only the whitelisted public fields are fetched (action=public, no token).
Never overwrites the file with empty/broken data."""
import json, os, sys, urllib.request

URL = ("https://script.google.com/macros/s/AKfycbyvisOSzAf_9VZJFhdKgqo0rKuazq0T33XhDb0x3HJSEoB2uE8z07irgxsUB_DeRMYN/exec"
       "?action=public")
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "villageman_data.js")

def main():
    try:
        with urllib.request.urlopen(URL, timeout=60) as r:
            res = json.loads(r.read().decode("utf-8"))
    except Exception as e:
        print("  [skip] could not reach the Sheet:", e)
        return 0
    data = (res or {}).get("data") if isinstance(res, dict) else None
    if not (res.get("ok") and isinstance(data, dict) and data.get("utility_bills")):
        print("  [skip] Sheet returned no bills - file NOT changed")
        return 0
    js = "window.VILLAGEMAN_DATA = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n"
    old = ""
    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8") as f:
            old = f.read()
    def body(s):  # ignore generated_at when comparing
        try:
            d = json.loads(s[s.index("=") + 1:].rstrip().rstrip(";"))
            d.pop("generated_at", None)
            return json.dumps(d, sort_keys=True)
        except Exception:
            return s
    if old and body(old) == body(js):
        print("  [up-to-date] villageman_data.js (%d bills)" % len(data["utility_bills"]))
        return 0
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(js)
    print("  [updated] villageman_data.js (%d bills)" % len(data["utility_bills"]))
    return 0

if __name__ == "__main__":
    sys.exit(main())
