import json

R = '/tmp/deploy/'
bx = json.load(open(R + 'bank-extra.json'))
q = json.load(open(R + 'questions.json'))
sj = json.load(open(R + 'sources.json'))
full = json.load(open('/downloads/guide-part1-questions-1c6b5f59.json'))

# 1) drop the 8 chapter sections added from the earlier files
before = len(bx['sections'])
bx['sections'] = [s for s in bx['sections'] if not str(s['id']).startswith('guide-p1-')]
print('removed sections', before - len(bx['sections']))

base_items = [i for s in (q['sections'] if isinstance(q, dict) else q) for i in s['items']] + [i for s in bx['sections'] for i in s['items']]
ids = set(i['id'] for i in base_items)
gn = max(i['global_number'] for i in base_items) + 1

added = 0
for ch in full['chapters']:
    sid = ch['items'][0]['section']
    sec = {'id': sid, 'title': 'الدليل القومي ج١ — ف' + str(ch['chapter_no']) + ': ' + ch['title_ar'],
           'type': '', 'source_ids': [ch['source']], 'items': []}
    for it in ch['items']:
        assert it['id'] not in ids, it['id']
        ids.add(it['id'])
        it = dict(it)
        it['global_number'] = gn
        it['number'] = gn
        it['source'] = ch['source']
        it['source_label'] = 'الدليل القومي المصري لمكافحة العدوى (2020) — الجزء الأول'
        it['chapter'] = ch['chapter_no']
        it['origin'] = 'national guide part one, chapter ' + str(ch['chapter_no']) + ' (pp ' + str(ch.get('pages')) + ')'
        gn += 1
        sec['items'].append(it)
        added += 1
    bx['sections'].append(sec)

# 2) finish relabelling part2 -> facility policy
left = []
for s in (q['sections'] if isinstance(q, dict) else q) + bx['sections']:
    for i in s['items']:
        if i.get('source') == 'ar-ipc-part2':
            left.append((i['id'], (i.get('source_locator') or '').strip()))
print('still part2:', len(left))
for x in left[:30]:
    print('  ', x[0], '|', x[1][:70])

json.dump(bx, open(R + 'bank-extra.json', 'w'), ensure_ascii=False, indent=1)
items = [i for s in (q['sections'] if isinstance(q, dict) else q) for i in s['items']] + [i for s in bx['sections'] for i in s['items']]
print('added', added, 'total', len(items), 'unique', len(set(i['id'] for i in items)))
g = sorted(i['global_number'] for i in items)
print('gn', g[0], g[-1], 'contiguous', g == list(range(g[0], g[-1] + 1)))
print('sections', len((q['sections'] if isinstance(q, dict) else q)) + len(bx['sections']))
