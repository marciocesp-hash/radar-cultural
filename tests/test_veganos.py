import json, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"collector"))
from coletar import evento_vegano, municipio_rmsp, converter_tm, deduplicar
cfg=json.loads((Path(__file__).resolve().parents[1]/"collector/config.json").read_text())
cities=cfg["cidades_rmsp"]
assert len(cities)==len(set(cities))==39
assert all(municipio_rmsp(x,cities) for x in ("São Paulo","Santo André","Salesópolis","Embu","Biritiba-Mirim"))
assert not any(municipio_rmsp(x,cities) for x in ("Santos","Campinas",None))
assert len([x for x in cfg["buscas"] if x.get("regiao")=="rmsp"])==4
assert cfg["cidades"]==["Sao Paulo","Guarulhos"]
item={"id":"v-test","name":"Feira vegana","dates":{"start":{"dateTime":"2027-01-01T10:00:00-03:00"}},"_embedded":{"venues":[{"name":"Local fictício","city":{"name":"Salesópolis"}}]}}
ev=converter_tm(item,"veganos")
assert ev["categoryId"]=="veganos" and ev["city"]=="Salesópolis"
assert not evento_vegano({"name":"Feira vegetariana"})
assert converter_tm(dict(item,name="Feira comum"),"veganos") is None
assert converter_tm(dict(item,_embedded={"venues":[{"name":"Local"}]}),"veganos") is None
assert deduplicar([ev,dict(ev,categoryId="shows")])[0]["categoryId"]=="veganos"
print("Eventos veganos: 10 verificações aprovadas.")
