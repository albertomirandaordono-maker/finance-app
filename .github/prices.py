# Downloads daily prices of public index ETFs (most listed in EUR, a few in SGD) (Yahoo Finance, adjusted close = with dividends)
# and writes prices.json. Used to draw the day-by-day curve of investment accounts and to compare them with
# market benchmarks. Run every weekday by .github/workflows/prices.yml. Only public market data; nothing personal.
import json, sys, time, urllib.request, datetime as dt

# key: (ticker, what it stands for)
SERIES = {
    "acwi": ("IUSQ.DE", "MSCI ACWI (bolsa mundial)"),
    "world": ("EUNL.DE", "MSCI World"),
    "sp500": ("SXR8.DE", "S&P 500"),
    "europe": ("IMEU.AS", "MSCI Europe"),
    "em": ("IS3N.DE", "MSCI Emergentes"),
    "japan": ("SXR5.DE", "MSCI Japón"),
    "pacxj": ("SXR1.DE", "MSCI Pacífico ex-Japón"),
    "wsmall": ("IUSN.DE", "MSCI World Small Cap"),
    "india": ("QDV5.DE", "MSCI India"),
    "gold": ("IS0E.DE", "Mineras de oro"),
    "agg": ("EUNA.DE", "Bonos globales (cubierto a EUR)"),
    "eur13": ("IBCA.DE", "Bonos del Estado euro 1-3 años"),
    "embond": ("IUS7.DE", "Bonos emergentes"),
    "estr": ("XEON.DE", "€STR (monetario euro)"),
    "sgdbond": ("A35.SI", "Bonos de Singapur (ABF, en SGD)"),
    "sgdmm": ("MMS.SI", "Monetario en SGD"),
    "sti": ("ES3.SI", "Bolsa de Singapur (STI, en SGD)"),
    "eursgd": ("EURSGD=X", "Euro en dólares de Singapur (tipo de cambio)"),
}
START = dt.date(2020, 1, 1)

def fetch(ticker):
    p1 = int(dt.datetime(START.year, START.month, START.day).timestamp()); p2 = int(time.time())
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}?period1={p1}&period2={p2}&interval=1d"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    for attempt in range(4):
        try:
            r = json.load(urllib.request.urlopen(req, timeout=60))["chart"]["result"][0]
            break
        except Exception as e:
            if attempt == 3: raise
            time.sleep(5 * (attempt + 1))
    ts = r.get("timestamp") or []
    adj = (r["indicators"].get("adjclose") or [{}])[0].get("adjclose") or r["indicators"]["quote"][0]["close"]
    out = {}
    for t, v in zip(ts, adj):
        if v is None: continue
        out[dt.datetime.fromtimestamp(t, dt.timezone.utc).date().isoformat()] = v
    return r["meta"].get("currency"), out

series = {}
for key, (ticker, name) in SERIES.items():
    cur, data = fetch(ticker)
    if len(data) < 250: sys.exit(f"{ticker}: too little data")
    days = sorted(data)
    d0 = dt.date.fromisoformat(days[0])
    # Compact: day offsets from the first date and prices with 5 significant digits.
    series[key] = {"name": name, "ticker": ticker, "cur": cur, "d0": days[0],
                   "t": [(dt.date.fromisoformat(d) - d0).days for d in days],
                   "p": [float(f"{data[d]:.5g}") for d in days]}
    print(f"{key:7} {ticker:9} {cur} {days[0]} – {days[-1]} ({len(days)} días)")
    time.sleep(0.5)
last = max((dt.date.fromisoformat(s["d0"]) + dt.timedelta(days=s["t"][-1])).isoformat() for s in series.values())
json.dump({"source": "Yahoo Finance (ETFs, cierre ajustado)", "last": last, "series": series},
          open("prices.json", "w"), ensure_ascii=False, separators=(",", ":"))
