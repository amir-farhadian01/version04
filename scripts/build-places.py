"""Writes lib/today/places/richmond-hill.json from the open map data of Overture Maps.

Run it now and then, because places open and close:
    pip install pyarrow
    python3 scripts/build-places.py 2026-12-16.0        # release, see https://docs.overturemaps.org
"""
import json
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor

import pyarrow.compute as pc
import pyarrow.fs as fs
import pyarrow.parquet as pq

WEST, EAST, SOUTH, NORTH = -79.52, -79.36, 43.83, 43.98
CITY = 'Richmond Hill'
# How sure Overture is that a place exists. Lower values hold many closed places.
SURE = 0.9
OUT = os.path.join(os.path.dirname(__file__), '..', 'lib', 'today', 'places', 'richmond-hill.json')
COLUMNS = ['id', 'names', 'basic_category', 'taxonomy', 'confidence', 'operating_status', 'addresses', 'bbox']


def kind_of(category, primary):
    if primary in ('grocery_store', 'supermarket') or 'grocery' in (primary or ''):
        return 'groceries'
    if category in ('coffee_shop', 'cafe'):
        return 'coffee'
    if category in ('restaurant', 'fast_food_restaurant') or primary in ('bakery', 'diner', 'sandwich_shop', 'delicatessen'):
        return 'food'
    return None


def read(store, path):
    file = pq.ParquetFile(store.open_input_file(path))
    meta = file.metadata
    index = {meta.schema.column(i).path: i for i in range(meta.num_columns)}
    rows = []
    for group in range(meta.num_row_groups):
        part = meta.row_group(group)
        x = part.column(index['bbox.xmin']).statistics
        y = part.column(index['bbox.ymin']).statistics
        if x and y and (x.max < WEST or x.min > EAST or y.max < SOUTH or y.min > NORTH):
            continue
        table = file.read_row_group(group, columns=COLUMNS)
        box = table['bbox'].combine_chunks()
        lng, lat = box.field('xmin'), box.field('ymin')
        inside = pc.and_(pc.and_(pc.greater(lng, WEST), pc.less(lng, EAST)), pc.and_(pc.greater(lat, SOUTH), pc.less(lat, NORTH)))
        rows += table.filter(inside).to_pylist()
    return rows


def main(release):
    store = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY') or None)
    folder = f'overturemaps-us-west-2/release/{release}/theme=places/type=place'
    files = [f.path for f in store.get_file_info(fs.FileSelector(folder)) if f.path.endswith('.parquet')]
    with ThreadPoolExecutor(8) as pool:
        rows = [row for part in pool.map(lambda path: read(store, path), files) for row in part]
    places, seen = [], set()
    for row in sorted(rows, key=lambda r: -(r['confidence'] or 0)):
        address = (row['addresses'] or [{}])[0]
        name = (row['names'] or {}).get('primary')
        kind = kind_of(row['basic_category'], (row['taxonomy'] or {}).get('primary'))
        if not kind or not name or not address.get('freeform') or address.get('locality') != CITY:
            continue
        if (row['confidence'] or 0) < SURE or row['operating_status'] == 'permanently_closed':
            continue
        # The same shop often comes from two sources with another spelling of its street.
        key = (re.sub(r'\W', '', name.lower())[:8], (re.match(r'\d+', address['freeform']) or [address['freeform']])[0])
        if key in seen:
            continue
        seen.add(key)
        places.append({'id': row['id'], 'kind': kind, 'name': name, 'address': address['freeform'].strip(' .'),
                       'lat': round(row['bbox']['ymin'], 5), 'lng': round(row['bbox']['xmin'], 5)})
    places.sort(key=lambda p: (p['kind'], p['name'], p['id']))
    with open(OUT, 'w', encoding='utf-8') as out:
        out.write(f'{{"release": {json.dumps(release)}, "places": [\n')
        out.write(',\n'.join(json.dumps(p, ensure_ascii=False) for p in places))
        out.write('\n]}\n')
    print({kind: sum(p['kind'] == kind for p in places) for kind in ('food', 'coffee', 'groceries')})


if __name__ == '__main__':
    main(sys.argv[1])
