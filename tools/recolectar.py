#!/usr/bin/env python3
"""Trae resultados de fuentes oficiales y los fusiona en resultados.json. Si una fuente falla, no borra nada."""
import html, json, re, sys, time, urllib.request
from datetime import date, timedelta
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

# Chances y loterías de Colombia, desde loteriasdehoy.com (fuente no oficial: verificar antes de cobrar)
SITIO = "https://www.loteriasdehoy.com/"
CHANCES = """sinuano caribena cafeterito-noche cafeterito-tarde cash-dia cash-noche chontico-dia chontico-noche culona
cuyabrito dorado-dia dorado-noche dorado-tarde bolita paisita1 paisita2 pijao play-four-dia play-four-noche saman fantastica""".split()
LOTERIAS = """loteria-de-bogota loteria-boyaca loteria-cauca loteria-cruz-roja loteria-manizales loteria-risaralda loteria-santander
loteria-meta loteria-quindio loteria-valle loteria-de-cundinamarca loteria-de-medellin loteria-del-huila loteria-tolima""".split()

def fila(juego, fecha, numero):
    f = re.fullmatch(r"\s*(\d{1,2}) (?:de )?(\w+) (?:de )?(\d{4})\s*", fecha)
    if not f or f[2].lower() not in MESES: return None
    return {"pais": "CO", "juego": html.unescape(juego).strip(), "numero": numero,
            "fecha": f"{f[3]}-{MESES.index(f[2].lower()) + 1:02d}-{int(f[1]):02d}"}

def chance(page):
    rows = re.findall(r'ldh-result__title">([^<]+)</span>\s*<span[^>]*ldh-result__date">([^<]+)</span>\s*'
                      r'<div[^>]*ldh-result__num">\s*(\d{4})(?!\d)', page)
    return [x for x in (fila(*r) for r in rows) if x]

def loteria(page):
    m = re.search(r'<div class="juego"><h3>([^<]+)</h3>.*?fecha-resultado">([^<]+)<.*?class="cuatro-cifras">(.*?)class="(?:serie|sorteo)"', page, re.S)
    if not m: return []
    n = "".join(re.findall(r'class="num">(\d)<', m[3]))
    x = fila(m[1], m[2], n) if len(n) == 4 else None
    return [x] if x else []

def chances(path):
    path = Path(path)
    draws = {(d["juego"], d["fecha"]): d for d in (json.loads(path.read_text()) if path.exists() else [])}
    failed = []
    for slug, parse in [(s, chance) for s in CHANCES] + [(s, loteria) for s in LOTERIAS]:
        try:
            found = parse(get(SITIO + slug))
            if not found: raise ValueError("sin filas reconocibles")
            draws.update({(d["juego"], d["fecha"]): d for d in found})
        except Exception as e:
            failed.append(slug)
            print(f"ERROR {slug}: {e}", file=sys.stderr)
        time.sleep(1)
    corte = (date.today() - timedelta(days=45)).isoformat()
    rows = sorted((d for d in draws.values() if d["fecha"] >= corte), key=lambda d: (d["fecha"], d["juego"]), reverse=True)
    path.write_text("[\n" + ",\n".join(" " + json.dumps(d, ensure_ascii=False) for d in rows) + "\n]\n")
    print(f"Chances y loterías: {len(rows)} sorteos; {len(failed)} páginas con error")
    return failed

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
    otros = chances(path.with_name("chances.json"))
    return 1 if failed or len(otros) > 8 else 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "resultados.json"))
