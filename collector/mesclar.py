#!/usr/bin/env python3
"""Mescla respostas brutas da Discovery API (arquivos JSON) na base do Radar.

Uso: python3 collector/mesclar.py data/eventos.json bruto1.json [bruto2.json ...]
Imprime quantos eventos novos entraram (para o alerta de novidades).
"""
import json, sys
from pathlib import Path
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from coletar import converter_tm, deduplicar, municipio_rmsp, normalizar  # noqa: E402

def main():
    base_path, brutos = sys.argv[1], sys.argv[2:]
    with open(base_path, encoding="utf-8") as f:
        base = json.load(f)
    antes = {e["id"] for e in base["events"]}
    coletados = []
    cidades_rmsp = json.loads(Path(__file__).with_name("config.json").read_text(encoding="utf-8"))["cidades_rmsp"]
    for caminho in brutos:
        categoria = "festivais" if "festival" in caminho else "shows"
        if "teatro" in caminho:
            categoria = "teatro"
        if "musical" in caminho:
            categoria = "musicais"
        if "vegan" in normalizar(Path(caminho).name):
            categoria = "veganos"
        with open(caminho, encoding="utf-8") as f:
            dados = json.load(f)
        itens = ((dados.get("_embedded") or {}).get("events")) or []
        coletados += [e for e in (converter_tm(i, categoria) for i in itens)
                      if e and (municipio_rmsp(e.get("city"), cidades_rmsp) if categoria == "veganos" else (e.get("city") or "").lower() in
                      ("são paulo", "sao paulo", "guarulhos", ""))]
    finais = deduplicar(base["events"] + coletados)
    finais.sort(key=lambda e: e["startsAt"])
    novos = [e for e in finais if e["id"] not in antes]
    base["events"] = finais
    with open(base_path, "w", encoding="utf-8") as f:
        json.dump(base, f, ensure_ascii=False, indent=1)
    print(f"coletados={len(coletados)} total={len(finais)} novos={len(novos)}")
    for e in novos:
        print(f"NOVO {e['startsAt'][:10]} {e['title']} — {e.get('venue') or ''} {e.get('city') or ''}")

if __name__ == "__main__":
    main()
