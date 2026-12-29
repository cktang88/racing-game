from statistics import median, mean
from pathlib import Path
import json
rows=[json.loads(x) for f in ['data.jsonl','solo.jsonl'] for x in Path(f).read_text().splitlines()]
levels=['tour','sport','pro','legend',None]
versions=['before','after']
def group(mode,version,level=None):
  return [r['result'] for r in rows if r['mode']==mode and r['version']==version and (not level or r['level']==level)]
def entry(row,name):
  return next(c for c in row if c['id']==name)
def place(row,name):
  return entry(row,name)['rank']
def win(row,name):
  return place(row,name)==1 and entry(row,name)['finish']!=None
def wins(group,name):
  return sum(win(r,name) for r in group)
def finish(row):
  return [c['finish'] for c in row if c['finish']]
def pair(mode,level,func):
  groups=[group(mode,v,level) for v in versions]
  if any(len(g)!=(6 if level else 24) for g in groups):return 'in progress'
  def fmt(x): return f'{x:.2f}' if isinstance(x,float) else str(x)
  return ' → '.join(fmt(func(g)) for g in groups)
print('## Paired fields')
print()
print('All values show the baseline followed by the shared catch-up rule. Each tier covers the six circuits once per field and version. The last row pools all 24 races per field and version.')
print()
print('| Tier | All bots, median first-to-last gap (s) | All bots, median winning time (s) | Mixed, expert beats novice | Mixed, expert wins | Mixed, novice wins | Expert alone vs seven bots, wins | Novice alone vs seven bots, wins |')
print('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |')
for level in levels:
  values=[(level or 'all').title(),pair('bots',level,lambda g: median(max(finish(r))-min(finish(r)) for r in g)),pair('bots',level,lambda g: median(min(finish(r)) for r in g)),pair('mixed',level,lambda g: sum(place(r,'hunter') < place(r,'novice') for r in g)),pair('mixed',level,lambda g:wins(g,'hunter')),pair('mixed',level,lambda g:wins(g,'novice')),pair('hunter',level,lambda g:wins(g,'hunter')),pair('novice',level,lambda g:wins(g,'novice'))]
  print('|',' | '.join(values),'|')
print()
print('Mean player place against seven bots was',pair('hunter',None,lambda g:mean(place(r,'hunter') for r in g)),'for the expert and',pair('novice',None,lambda g: mean(place(r,'novice') for r in g)),'for the novice. Median total recorded passes per all-bot race were',pair('bots',None,lambda g: median(sum(c['passes'] for c in r) for r in g))+'.')
for v in versions:
  g=[r['result'] for r in rows if r['version']==v]
  print('Finished',v,sum(len(finish(r)) for r in g),'of',8*len(g),'entries.')
