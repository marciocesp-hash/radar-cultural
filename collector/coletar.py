#!/usr/bin/env python3
"""Coletor do Radar Cultural — roda em nuvem gratuita (ex.: GitHub Actions).

Fonte integrada: Ticketmaster Discovery API (gratuita, com chave própria do
usuário em TICKETMASTER_API_KEY; 5.000 chamadas/dia). Nenhuma outra fonte é
coletada automaticamente: Eventim, Sesc, Fever etc. não oferecem API pública
gratuita para descoberta, e raspar páginas violaria os termos delas — esses
eventos entram por curadoria/importação manual no app.

Uso:
  TICKETMASTER_API_KEY=... python3 collector/coletar.py \
      --config collector/config.json --saida data/eventos.json
  python3 collector/coletar.py --fixture tests/fixture-ticketmaster.json \
      --saida /tmp/eventos.json   # teste offline, sem rede e sem chave
"""
import argparse, json, os, sys, unicodedata, urllib.parse, urllib.request
from datetime import date, timedelta

API = "https://app.ticketmaster.com/discovery/v2/events.json"

def normalizar(texto):
    texto = unicodedata.normalize("NFD", str(texto or ""))
    texto = "".join(c for c in texto if unicodedata.category(c) != "Mn")
    return " ".join("".join(c if c.isalnum() else " " for c in texto.lower()).split())

def chave_dedupe(ev):
    nucleo = str(ev.get("title") or "").replace("|", "\u2014").split("\u2014")[0]
    titulo = normalizar(nucleo)
    for termo in ("pre venda", "venda geral", "ingressos", "show"):
        titulo = titulo.replace(termo, " ")
    return f"{' '.join(titulo.split())}|{str(ev.get('startsAt',''))[:10]}"

def deduplicar(eventos):
    vistos, saida = {}, []
    for ev in eventos:
        k = chave_dedupe(ev)
        if k in vistos:
            manter = vistos[k]
            manter.setdefault("sources", [manter.get("source")])
            if ev.get("source") not in manter["sources"]:
                manter["sources"].append(ev.get("source"))
            for campo in ("priceMin", "priceMax", "venue", "address", "url", "description"):
                if manter.get(campo) in (None, "") and ev.get(campo) not in (None, ""):
                    manter[campo] = ev[campo]
            continue
        copia = dict(ev)
        copia["sources"] = ev.get("sources") or [ev.get("source")]
        vistos[k] = copia
        saida.append(copia)
    return saida

def _cidade_por_coordenadas(local):
    """A Discovery API omite a cidade em venues brasileiros; deriva da
    coordenada (cidade conhecida mais próxima), sem inventar endereço."""
    loc = local.get("location") or {}
    if not loc.get("latitude"):
        return None
    lat, lon = float(loc["latitude"]), float(loc["longitude"])
    cidades = {"Guarulhos": (-23.4538, -46.5333), "São Paulo": (-23.5505, -46.6333)}
    nome, (clat, clon) = min(cidades.items(),
                             key=lambda kv: (kv[1][0] - lat) ** 2 + (kv[1][1] - lon) ** 2)
    return nome if abs(clat - lat) < 0.6 and abs(clon - lon) < 0.6 else None

def converter_tm(item, categoria="shows"):
    """Converte um evento da Discovery API para o esquema do Radar Cultural.
    Campos ausentes na API viram None — nunca são estimados."""
    datas = item.get("dates", {})
    inicio = datas.get("start", {})
    quando = inicio.get("dateTime") or (
        f"{inicio['localDate']}T{inicio.get('localTime','20:00:00')}-03:00"
        if inicio.get("localDate") else None)
    if not quando:
        return None
    locais = (item.get("_embedded") or {}).get("venues") or [{}]
    local = locais[0]
    precos = item.get("priceRanges") or []
    status = (datas.get("status") or {}).get("code", "")
    mapa_status = {"onsale": "a-venda", "offsale": "esgotado",
                   "cancelled": "esgotado", "postponed": "nao-informado",
                   "rescheduled": "nao-informado"}
    atracoes = (item.get("_embedded") or {}).get("attractions") or []
    return {
        "id": f"tm-{item.get('id')}",
        "title": item.get("name"),
        "categoryId": categoria,
        "artist": ", ".join(a.get("name", "") for a in atracoes) or None,
        "description": item.get("info") or item.get("pleaseNote"),
        "startsAt": quando,
        "venue": local.get("name"),
        "address": (local.get("address") or {}).get("line1"),
        "city": (local.get("city") or {}).get("name") or _cidade_por_coordenadas(local),
        "lat": float(local["location"]["latitude"]) if (local.get("location") or {}).get("latitude") else None,
        "lon": float(local["location"]["longitude"]) if (local.get("location") or {}).get("longitude") else None,
        "priceMin": precos[0].get("min") if precos else None,
        "priceMax": precos[0].get("max") if precos else None,
        "ticketStatus": mapa_status.get(status, "nao-informado"),
        "status": {"cancelled": "cancelado", "postponed": "adiado"}.get(status, "confirmado"),
        "online": False,
        "url": item.get("url"),
        "source": "Ticketmaster (Discovery API)",
        "verifiedAt": date.today().isoformat(),
        "tags": [],
    }

def buscar_tm(chave, palavra, cidade, dias=365):
    params = {
        "apikey": chave, "keyword": palavra, "countryCode": "BR",
        "city": cidade, "size": 50, "sort": "date,asc",
        "startDateTime": date.today().strftime("%Y-%m-%dT00:00:00Z"),
        "endDateTime": (date.today() + timedelta(days=dias)).strftime("%Y-%m-%dT00:00:00Z"),
    }
    url = API + "?" + urllib.parse.urlencode(params)
    with urllib.request.urlopen(url, timeout=30) as resp:  # noqa: S310 (URL fixa da API)
        dados = json.load(resp)
    return ((dados.get("_embedded") or {}).get("events")) or []

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--config", default="collector/config.json")
    ap.add_argument("--saida", default="data/eventos.json")
    ap.add_argument("--fixture", help="JSON salvo da Discovery API p/ teste offline")
    args = ap.parse_args()

    coletados = []
    if args.fixture:
        with open(args.fixture, encoding="utf-8") as f:
            dados = json.load(f)
        itens = ((dados.get("_embedded") or {}).get("events")) or dados.get("events") or []
        coletados = [e for e in (converter_tm(i) for i in itens) if e]
    else:
        chave = os.environ.get("TICKETMASTER_API_KEY")
        if not chave:
            sys.exit("Defina TICKETMASTER_API_KEY (chave gratuita em developer.ticketmaster.com).")
        with open(args.config, encoding="utf-8") as f:
            config = json.load(f)
        for busca in config["buscas"]:
            for cidade in config["cidades"]:
                itens = buscar_tm(chave, busca["palavra"], cidade)
                coletados += [e for e in (converter_tm(i, busca.get("categoria", "shows"))
                                           for i in itens) if e]

    # Preserva a curadoria manual existente e funde com o coletado (deduplicando).
    existentes = []
    if os.path.exists(args.saida):
        with open(args.saida, encoding="utf-8") as f:
            existentes = json.load(f).get("events", [])
    finais = deduplicar(existentes + coletados)
    finais.sort(key=lambda e: e["startsAt"])
    with open(args.saida, "w", encoding="utf-8") as f:
        json.dump({"generatedAt": date.today().isoformat(),
                   "note": "Gerado pelo coletor; confira o link oficial antes de comprar.",
                   "events": finais}, f, ensure_ascii=False, indent=1)
    print(f"{len(coletados)} coletados, {len(finais)} eventos finais em {args.saida}")

if __name__ == "__main__":
    main()
