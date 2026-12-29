"""Puts the sharp Appendix B images into part-20.json, captioned by element. Run after cfr.py and appb.py. Usage: appb_apply.py CFR_DATA_DIR
SPAN holds the first and last atomic number on each table page, read by eye from the 2026 annual edition."""
import sys,json,re,os
SPAN={5:(1,6),6:(7,13),7:(14,17),8:(17,22),9:(22,25),10:(26,28),11:(28,31),12:(31,32),13:(33,34),14:(35,36),15:(36,38),16:(38,39),17:(40,41),18:(41,43),19:(43,45),20:(45,46),21:(46,47),22:(47,48),23:(48,50),24:(50,51),25:(51,51),26:(52,52),27:(52,53),28:(53,55),29:(55,57),30:(57,58),31:(58,60),32:(60,61),33:(62,63),34:(63,65),35:(65,68),36:(68,70),37:(71,71),38:(72,72),39:(73,74),40:(74,75),41:(75,77),42:(77,78),43:(78,79),44:(80,81),45:(81,83),46:(83,86),47:(86,89),48:(89,91),49:(91,92),50:(92,93),51:(93,94),52:(94,95),53:(95,97),54:(97,99),55:(99,101)}
D=sys.argv[1]; R=json.load(open('/tmp/appb.json')); P=json.load(open(f'{D}/part-20.json'))
S=[s for s in P['sections'] if s['id'].startswith('Appendix B')][0]
EL={int(z):n for n,s,z in re.findall(r'<td>([A-Z][a-z]+)</td><td>([A-Z][a-z]?)</td><td>(\d+)</td>',re.sub(r'\s*(</?t[dr])[^>]*>\s*',r'\1>',S['html']))}
assert len(EL)==97 and all(any(a<=z<=b for a,b in SPAN.values()) for z in EL)
old=re.findall(r'<img src="data/cfr/img/([^"]+)"[^>]*>',S['html']); assert len(old)==len(R)==54 and old[0].endswith('.gif')
it=iter(R); where={}
def sub(m):
    pg,f,(w,h),_,_=next(it); els=[n for z,n in sorted(EL.items()) if pg in SPAN and SPAN[pg][0]<=z<=SPAN[pg][1]]
    for z in EL:
        if EL[z] in els: where.setdefault(z,[]).append(f)
    return f'<h4 id="{f}">{", ".join(els) or "Notes and mixtures"}</h4><img src="data/cfr/img/{f}" width="{w}" height="{h}" alt="Appendix B table page">'
S['html']='<p class="mute">Table images are from the 2026 annual edition of the CFR (govinfo.gov), which is sharper than the eCFR images. Tap a table to enlarge it.</p>'+re.sub(r'<img [^>]*>',sub,S['html'])
json.dump(P,open(f'{D}/part-20.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(dict(id=S['id'],z=where),open(f'{D}/appb.json','w'))
for o in old: os.path.exists(f'{D}/img/{o}') and os.remove(f'{D}/img/{o}')
print(len(where),'elements mapped; iodine',where[53],'cobalt',where[27])
