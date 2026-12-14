# Downloads the Spanish CPI (INE, "Nacional. Índice general. Índice", base 2025) and writes ipc-es.json.
# Run monthly by .github/workflows/ipc-es.yml. Only public INE data; nothing personal.
# If INE rebases the index (new base year), the series code changes: look it up in table "Índices nacionales:
# general y de grupos ECOICOP" (https://servicios.ine.es/wstempus/js/ES/TABLAS_OPERACION/IPC) and update SERIES.
import json, sys, urllib.request, datetime
SERIES = "IPC290751"
url = f"https://servicios.ine.es/wstempus/js/ES/DATOS_SERIE/{SERIES}?nult=400"
with urllib.request.urlopen(url, timeout=60) as r:
    js = json.load(r)
data = {f"{x['Anyo']}-{x['FK_Periodo']:02d}": x["Valor"] for x in js["Data"] if x.get("Valor") is not None and 1 <= x["FK_Periodo"] <= 12}
if len(data) < 24:
    sys.exit("INE returned too little data")
keys = sorted(data)
out = {"source": "INE", "series": SERIES, "name": js.get("Nombre", "").strip(), "last": keys[-1],
       "updated": keys[-1], "data": {k: data[k] for k in keys}}
json.dump(out, open("ipc-es.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(f"{len(keys)} months, {keys[0]} – {keys[-1]}")
