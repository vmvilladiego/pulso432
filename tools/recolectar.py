#!/usr/bin/env python3
"""Trae resultados de fuentes oficiales y los fusiona en resultados.json. Si una fuente falla, no borra nada."""
import html, json, re, sys, urllib.request
from pathlib import Path

MESES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "pulso432-resultados/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")

def baloto(page):
    out = []
    for row in re.findall(r"<tr\b.*?</tr>", page, re.S | re.I):
        text = " ".join(html.unescape(re.sub(r"<[^>]+>", " ", row)).split())
        fecha = re.search(r"(\d{1,2}) de (\w+) de (\d{4})", text, re.I)
        nums = re.search(r"(?<!\d)(\d{1,2}(?:\s*-\s*\d{1,2}){5})(?!\d)", text)
        if not fecha or not nums or fecha[2].lower() not in MESES: continue
        # el juego solo se distingue por el nombre de la imagen de la fila
        imgs = " ".join(re.findall(r"<img[^>]*>", row, re.I)).lower()
        if "revancha" in imgs: juego = "Revancha"
        elif "baloto" in imgs: juego = "Baloto"
        else: continue
        v = [int(x) for x in re.split(r"\s*-\s*", nums[1])]
        if len(set(v[:5])) == 5 and all(1 <= x <= 43 for x in v[:5]) and 1 <= v[5] <= 16:
            out.append({"pais": "CO", "juego": juego, "nums": sorted(v[:5]), "sb": v[5],
                        "fecha": f"{fecha[3]}-{MESES.index(fecha[2].lower()) + 1:02d}-{int(fecha[1]):02d}"})
    return out

def powerball(page):
    out = []
    for r in json.loads(page):
        v = [int(x) for x in r["winning_numbers"].split()]
        if len(v) == 6:
            out.append({"pais": "US", "juego": "Powerball", "fecha": r["draw_date"][:10], "nums": v[:5], "sb": v[5]})
    return out

def megamillions(page):
    return [{"pais": "US", "juego": "Mega Millions", "fecha": r["draw_date"][:10],
             "nums": [int(x) for x in r["winning_numbers"].split()], "sb": int(r["mega_ball"])} for r in json.loads(page)]

NY = "https://data.ny.gov/resource/{}.json?$order=draw_date%20DESC&$limit=20"
FUENTES = [("Baloto", "https://www.baloto.com/resultados", baloto),
           ("Powerball", NY.format("d6yy-54nr"), powerball),
           ("Mega Millions", NY.format("5xaw-6ayf"), megamillions)]

def main(path):
    path = Path(path)
    draws = {(d["pais"], d["juego"], d["fecha"]): d for d in json.loads(path.read_text())}
    failed = []
    for name, url, parse in FUENTES:
        try:
            found = parse(get(url))
            if not found: raise ValueError("sin filas reconocibles")
            draws.update({(d["pais"], d["juego"], d["fecha"]): d for d in found})
            print(f"{name}: {len(found)} sorteos")
        except Exception as e:
            failed.append(name)
            print(f"ERROR {name}: {e}", file=sys.stderr)
    rows = sorted(draws.values(), key=lambda d: (d["fecha"], d["pais"], d["juego"]), reverse=True)[:600]
    path.write_text("[\n" + ",\n".join(" " + json.dumps(d, ensure_ascii=False) for d in rows) + "\n]\n")
    return 1 if failed else 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "resultados.json"))
