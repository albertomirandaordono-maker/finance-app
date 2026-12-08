# Downloads the INE house price index for Andalusia (IPV, second-hand homes, quarterly) and writes ipv-and.json
# with one value per month: each quarter's index sits in its middle month and the months in between are
# interpolated (steady growth). Run monthly by .github/workflows/ipv-and.yml. Only public INE data; nothing personal.
# If INE rebases the index, the series code changes: look it up in table 80270 ("Índices por CCAA: general,
# vivienda nueva y de segunda mano. Trimestrales") and update SERIES.
import json, sys, urllib.request
SERIES = "IPV1633"  # Andalucía. Vivienda segunda mano. Índice.
url = f"https://servicios.ine.es/wstempus/js/ES/DATOS_SERIE/{SERIES}?nult=200"
with urllib.request.urlopen(url, timeout=60) as r:
    js = json.load(r)
q = sorted((x["Anyo"], x["FK_Periodo"] - 18, x["Valor"]) for x in js["Data"] if x.get("Valor") is not None and 19 <= x["FK_Periodo"] <= 22)
if len(q) < 20:
    sys.exit("INE returned too little data")
mid = lambda y, k: y * 12 + (k - 1) * 3 + 1  # month number of the quarter's middle month (Feb, May, Aug, Nov)
pts = [(mid(y, k), v) for y, k, v in q]
data = {}
for (m0, v0), (m1, v1) in zip(pts, pts[1:]):
    for m in range(m0, m1):
        data[m] = v0 * (v1 / v0) ** ((m - m0) / (m1 - m0))
data[pts[-1][0]] = pts[-1][1]
data[pts[-1][0] + 1] = pts[-1][1]  # the quarter's last month: same as its middle, nothing beyond
key = lambda m: f"{m // 12}-{m % 12 + 1:02d}"
keys = sorted(data)
y, k, _ = q[-1]
out = {"source": "INE", "series": SERIES, "name": js.get("Nombre", "").strip(), "last": key(keys[-1]),
       "updated": f"{y}T{k}", "data": {key(m): round(data[m], 3) for m in keys}}
json.dump(out, open("ipv-and.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(f"{len(q)} quarters, {key(keys[0])} – {key(keys[-1])} (último trimestre {y}T{k})")
