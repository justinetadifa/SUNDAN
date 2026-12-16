"""Optional: rebuild the small ODbL map extract using Python 3 (standard library).
Run from the repo root with a trusted OSM XML export. Assumes the Urbiztondo
coast runs southward, with the sea to its west. Inspect after changing the area.
"""
import collections
import json
import sys
from pathlib import Path
import xml.etree.ElementTree as ET

def tags(item):
    return {v.get('k'):v.get('v') for v in item.findall('tag')}

def stitch(segments):
    lines = [list(line) for line in segments]
    chain = lines.pop()
    while lines:
        for i, line in enumerate(lines):
            if chain[-1] == line[0]:
                chain += line[1:]
            elif chain[-1] == line[-1]:
                chain += line[-2::-1]
            elif chain[0] == line[-1]:
                chain = line[:-1] + chain
            elif chain[0] == line[0]:
                chain = line[:0:-1] + chain
            else:
                continue
            lines.pop(i)
            break
        else:
            raise ValueError("Disconnected boundary. Check the extract.")
    return chain

root = ET.parse(sys.argv[1])
points = {e.get('id'): [float(e.get('lon')),float(e.get('lat'))] for e in root.findall('node')}
ways = {e.get('id'): [points[r.get('ref')] for r in e.findall('nd')] for e in root.findall('way')}
features = []
coast = []
def add(kind,coords,polygon=False,**props):
    if polygon:
        if coords[0] != coords[-1]:
            raise ValueError("Open polygon")
        if sum((b[0]-a[0])*(a[1]+b[1]) for a,b in zip(coords,coords[1:])) > 0:
            coords = coords[::-1]
    features.append({'type':'Feature','properties':{'kind':kind,**props},
                     'geometry':{'type':'Polygon' if polygon else 'LineString',
                                 'coordinates':[coords] if polygon else coords}})

for e in root.findall('way'):
    t = tags(e)
    base = ways[e.get('id')]
    if t.get('natural') == 'coastline':
        coast.append(base)
    if 'building' in t and base[0] == base[-1]:
        # Storey-based placeholder heights, in metres. Never survey data.
        floors = t.get('building:levels','')
        count = int(floors) if floors.isdigit() else {'hotel':3,'apartments':3,'hut':1,'house':1}.get(t['building'],1+int(e.get('id'))%2)
        add('building',base,True,metres=round(3.25*count+0.6,2),levels_source='tag' if floors.isdigit() else 'estimate',
            hotel=t['building']=='hotel' or bool(t.get('tourism')),osm=int(e.get('id')))
    if 'highway' in t:
        mode = 'main' if t['highway']=='primary' else ('walk' if t['highway'] in ['path','footway','steps'] else 'street')
        add(mode,base)
for rel in root.findall('relation'):
    if tags(rel).get('natural')=='beach' and all(v.get('ref') in ways for v in rel.findall('member') if v.get('role')=='outer'):
        add('sand',stitch(ways[v.get('ref')] for v in rel.findall('member') if v.get('role')=='outer'),True)
edge = stitch(coast)
if edge[0][1]<edge[-1][1]:
    edge.reverse()
add('coast',edge)
add('ocean',edge+[[120.30,16.63],[120.28,16.72],edge[0]],True)
output = {'type':'FeatureCollection','attribution':'© OpenStreetMap contributors, ODbL 1.0. Building heights estimated.','features':features}
Path('public/assets/map/urbiztondo.geojson').write_text(json.dumps(output,separators=(',',':')),encoding='utf-8')
print(collections.Counter(f['properties']['kind'] for f in features))
