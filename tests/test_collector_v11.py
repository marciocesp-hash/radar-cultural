import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'collector'))
from coletar import deduplicar
a=dict(id='a',title='Peça — ato I',startsAt='2027-01-05T19:00:00-03:00',city='São Paulo',venue='Teatro A',source='A')
def b(**kwargs): return dict(a,id='b') | kwargs
assert len(deduplicar([a,b(startsAt='2027-01-05T21:00:00-03:00')]))==2
assert len(deduplicar([a,b(venue='Teatro B')]))==2
assert len(deduplicar([a,b(city='Guarulhos')]))==2
assert len(deduplicar([a,b(title='Peça — ato II')]))==2
assert len(deduplicar([a,b(endsAt='2027-01-06T19:00:00-03:00')]))==2
r=deduplicar([a,b(startsAt='2027-01-05T22:00:00Z',source='B')])
assert len(r)==1 and r[0]['aliasIds']==['b'] and r[0]['sources']==['A','B']
assert len(deduplicar([dict(a,venue=None),b(venue=None)]))==2
assert len(deduplicar([a,dict(a,startsAt='2027-01-06T22:00:00Z')]))==1
print('8 verificações Python aprovadas')
