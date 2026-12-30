"""Builds www/data/transport.json: A1/A2, exempt values, reportable quantities and shipping names for the shipment check and the isotope pages.
Usage: python3 -I transport.py WWW_DATA_DIR 40CFR302.xml DATE     Run after cfr49.py. 40CFR302.xml is title 40, part 302 from the eCFR versioner API.
Values are read from the stored 49 CFR text, never typed, and compared with Table A-1 and A-2 of 10 CFR 71 Appendix A. It stops at any difference."""
import sys,json,re,html,math,xml.etree.ElementTree as ET
D,EPA,DATE=sys.argv[1:4]
load=lambda f:json.load(open(D+'/'+f)); NUC={n['n']:n for n in load('nuclides.json')['nuclides']}
def table(f,sec):
    s=[x for x in load(f)['sections'] if x['id']==sec][0]['html']
    cell=lambda c:re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',re.sub(r'<sup>(.*?)</sup>',r'^\1',c)))).strip()
    return [[cell(c) for c in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>',r,re.S)] for r in re.findall(r'<tr.*?</tr>',s,re.S)]
def val(s):                                          # '6.0 × 10^−1' -> 0.6, 'Unlimited' -> None
    if s=='Unlimited': return None
    t=re.sub(r'\s+','',s).replace('−','-').replace('-^','^-').replace('°','^0').lstrip('^c'); m=re.fullmatch(r'([\d.]+)(?:×10\^?(-?\d+))?',t)
    if not m: sys.exit('unread value '+repr(s))
    return float(m[1]+'e'+(m[2] or '0'))
strip=lambda s:re.sub(r'(\s*[,^]?\s*\([a-i]\)|\s*\^[a-i])+$','',s).replace('Th (nat)','Th(nat)').strip()
def read(rows,n):
    out={}
    for r in rows:
        if len(r)!=n or r[0].startswith('Symbol'): continue
        k=strip(r[0]); 
        if k in out: sys.exit('listed twice: '+k)
        out[k]=r
    return out
A=read(table('cfr49/part-173.json','173.435'),8); B=read(table('cfr49/part-173.json','173.436'),6); T71=table('cfr/part-71.json','Appendix A to Part 71'); A71=read(T71,8)
B71=read([r for r in T71[len(A71)+2:]],6)
if not(A.keys()==B.keys()==A71.keys()) or len(A)!=383: sys.exit(f'the tables list different radionuclides: {len(A)} {len(B)} {len(A71)} {A.keys()^B.keys()} {A.keys()^A71.keys()}')
if B71.keys()!=B.keys(): sys.exit('10 CFR 71 Table A-2 lists different radionuclides: '+str(B71.keys()^B.keys()))
near=lambda a,b,f:a is None and b is None or .93<b/(a*f)<1.07
for k in A:
    x=[val(c) for c in A[k][2:6]]; y=[val(c) for c in A71[k][2:6]]; u=[val(c) for c in B[k][2:]]; w=[val(c) for c in B71[k][2:]]
    if x!=y or u!=w: sys.exit(f'49 CFR 173 and 10 CFR 71 differ for {k}: {x} {y} {u} {w}')
    if not(near(x[0],x[1],27.027) and near(x[2],x[3],27.027) and near(u[0],u[1],2.7027e-11) and near(u[2],u[3],2.7027e-11)): sys.exit(f'becquerels and curies disagree for {k}')

# Which radionuclide page in this app each entry belongs to. Rh-102 is told apart by the specific activity printed in the table: DOT's Rh-102 is the 3.7-year state, which ENSDF calls Rh-102m.
APP={'T(H-3)':'H-3','Eu-150 (short lived)':'Eu-150m','Eu-150 (long lived)':'Eu-150','Np-236 (short-lived)':'Np-236m','Np-236 (long-lived)':'Np-236','Ta-178 (long-lived)':'Ta-178m','Rh-102':'Rh-102m','Rh-102m':'Rh-102'}
OLD={'Ag-108m','Fe-60','Pb-202','Se-79','Si-32','Sn-126','Tb-157','Tc-97','Eu-150','Np-236','Np-236m','Ta-178m'}     # half-life revised since the table was made, or the figure printed belongs to the other state
def page(k):
    n=APP.get(k,k.split(' (')[0]); m=NUC.get(n)
    if not m:
        if 'nat' in k or k.startswith('U ('): return None
        sys.exit('no isotope page for '+k)
    sa=val(A[k][7]) if A[k][7][0].isdigit() else None
    if sa and n not in OLD and not .75<sa/(math.log(2)/m['s']*6.02214076e23/m['m']/3.7e10)<1.33: sys.exit(f'{k}: specific activity does not fit {n}, half-life {m["hl"]}')
    return n

# 40 CFR 302.4 Appendix B: reportable quantities in curies
EL={n['e']:n['n'].split('-')[0] for n in NUC.values()}; EL.update(Sulphur='S',Mendelevium='Md')
RQN={'Europium-150 (12.6 hr)':'Eu-150 (short lived)','Europium-150 (34.2 yr)':'Eu-150 (long lived)','Neptunium-236 (22.5 hr)':'Np-236 (short-lived)','Neptunium-236 (1.2 E 5 yr)':'Np-236 (long-lived)','Tantalum-178':'Ta-178 (long-lived)','Hydrogen-3':'T(H-3)'}
RQ={}; other=None
for tr in ET.parse(EPA).getroot().iter('TR'):
    r=[' '.join(''.join(c.itertext()).split()) for c in tr]
    if len(r)!=3: continue
    m=re.fullmatch(r'([\d.]+)&? ?\(([\d.]+)E ?([\d]+)\)',r[2])
    if not m: continue
    if not .98<float(m[2]+'e'+m[3])/(float(m[1])*3.7e10)<1.02: sys.exit('curies and becquerels disagree '+str(r))
    if r[0].startswith('Radionuclides'): other=float(m[1]); continue
    n=re.sub(r'[φΦ]','',r[0]); k=RQN.get(n)
    if not k:
        e=re.fullmatch(r'([A-Z][a-z]+)-(\d+m?)(?: \(.*\))?',n)
        if not e or e[1] not in EL: sys.exit('unread name in 40 CFR 302.4: '+n)
        k=f'{EL[e[1]]}-{e[2]}'
    RQ.setdefault(k,[]).append(float(m[1]))
if len(RQ)<740 or not other: sys.exit(f'40 CFR 302.4 read badly: {len(RQ)} {other}')
FISSILE=re.compile(r'(U-233|U-235|Pu-239|Pu-241)\b|U \(enriched'); L=[]; unlisted=[]
for k in A:
    a=[val(c) for c in A[k][2:6]]; b=[val(c) for c in B[k][2:]]; base=k if k in RQ else k.split(' (')[0]
    if 'nat' in k or k.startswith('U ('): q=.1 if k=='U (nat)' else None                # mixtures; 40 CFR 302.4 gives natural uranium itself, 0.1 Ci
    elif base in RQ: q=RQ[base]; q=q[0] if len(set(q))==1 else sys.exit('two RQs for '+k)
    else: q=other; unlisted.append(k)
    x=dict(k='H-3 (tritium)' if k=='T(H-3)' else k,a1=a[0] and [a[0],a[1]],a2=a[2] and [a[2],a[3]],ec=b[0],eb=b[2],rq=q); n=page(k)
    if n: x['n']=n
    if FISSILE.match(k): x['f']=1
    L.append(x)
# 173.433 Tables 7 and 8, for radionuclides that are not listed
G=table('cfr49/part-173.json','173.433'); g7=[r for r in G if len(r)==5 and r[0][:2] in('1.','2.','3.')]; NAMES=['Unlisted, beta or gamma only','Unlisted, alpha','Unlisted, neutron or no data']
if len(g7)!=6 or [r[0].split('^')[0][3:].strip()[:8] for r in g7]!=['Only bet','Alpha em','Neutron ']*2: sys.exit('Tables 7 and 8 changed '+str(g7))
for i,nm in enumerate(NAMES):
    a=[val(c) for c in g7[i][1:]]; b=[val(c) for c in g7[i+3][1:]]; L.append(dict(k=nm,a1=a[:2],a2=a[2:],ec=b[0],eb=b[2],rq=other,g=1))
# the Class 7 rows of the Hazardous Materials Table. Words in italics are not part of the proper shipping name (172.101(c)(2)).
s=[x for x in load('cfr49/part-172.json')['sections'] if x['id']=='172.101'][0]['html']; UN={}
for r in re.findall(r'<tr.*?</tr>',s,re.S):
    c=re.findall(r'<td[^>]*>(.*?)</td>',r,re.S)
    if len(c)>12 and c[3].startswith('UN'):
        t=lambda h:re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',h))).strip()
        UN[c[3]]=dict(n=re.sub(r'[ ,]+$','',t(re.sub(r'<i>(?!or<).*?</i>','',c[1]))),i=t(c[1]),l=t(c[5]),p=[t(c[7]),t(c[8]),t(c[9])])
if len(UN)!=21: sys.exit('Class 7 rows '+str(len(UN)))
json.dump(dict(date=load('cfr49/index.json')['date'],epa=DATE,n=L,un=UN),open(D+'/transport.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(L),'entries;',len(RQ),'reportable quantities; not listed in 40 CFR 302.4, so 1 Ci:',unlisted)
