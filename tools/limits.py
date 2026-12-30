"""Builds www/data/limits.json: the regulatory limits shown on each isotope page.
Usage: python3 -I limits.py WWW_DATA_DIR     Run after any 10 CFR refresh. It stops if a table no longer reads the way it did.

Appendix B to Part 20 exists only as page images in the CFR, so its values are typed in appb_limits.tsv. They came from the NRC's
own web copy of the table (2009) and every row was then compared with the 2026 annual CFR scans; where the two differ the scan won.
NOTE lists the few places where the CFR itself looks misprinted. The other tables are read from the bundled regulation text."""
import sys,json,re,html,csv,math,os
from collections import defaultdict
D=sys.argv[1]; HERE=os.path.dirname(os.path.abspath(__file__))
N=json.load(open(D+'/nuclides.json'))['nuclides']; APP={n['n']:n for n in N}; SYM={n['e']:n['n'].split('-')[0] for n in N}; SYM.update(Sulphur='S',Mendelevium='Md')
# CFR names that mean a differently named state in this app, told apart by half-life
# Rh-102 and Ta-180: the CFR uses the older names, the reverse of ENSDF. The specific activity printed for Rh-102 in 10 CFR 71 Table A-1 (45 TBq/g) is that of the 3.7-year state,
# and the limits for "Ta-180" are far too low for the 8-hour state.
ALIAS={'Rh-102':'Rh-102m','Rh-102m':'Rh-102','Ta-180':'Ta-180m','Ta-180m':'Ta-180','Nb-98':'Nb-98m','Ta-178':'Ta-178m','Np-236 (22.5h)':'Np-236m','Np-236 (1.15 × 105 y)':'Np-236','Nb-89m (66 min)':'Nb-89m','Nb-89 (122 min)':'Nb-89','In-110 (69.1min.)':'In-110m','In-110 (4.9h)':'In-110',
'Sb-120 (16min.)':'Sb-120','Sb-120 (5.76d)':'Sb-120m','Sb-128 (10.4min.)':'Sb-128m','Sb-128 (9.01h)':'Sb-128','Eu-150 (12.62h)':'Eu-150m','Eu-150 (34.2y)':'Eu-150','Tb-156m (5.0h)':'Tb-156n','Tb-156m (24.4h)':'Tb-156m',
'Re-182 (12.7h)':'Re-182m','Re-182 (64.0h)':'Re-182','Ir-192 (73.8d)':'Ir-192','Ir-192m (1.4min.)':'Ir-192m','Eu-152 9.2 h':'Eu-152m','Eu-152 13 yr':'Eu-152'}
NOTE={'Rh-102':'The CFR uses older names. This 207-day state is called Rh-102m there, and the CFR\'s "Rhodium-102" is the 3.7-year state, now Rh-102m.',
'Rh-102m':'The CFR uses older names. This 3.7-year state is called Rh-102 there, and the CFR\'s "Rhodium-102m" is the 207-day state, now Rh-102.',
'Ta-180':'The CFR uses older names. The app takes this 8-hour state to be the CFR\'s "Tantalum-180m". The limits for the CFR\'s "Tantalum-180" are far too low for an 8-hour isotope, and are shown under Ta-180m.',
'Ta-180m':'The CFR uses older names. The app takes this very long-lived natural state to be the CFR\'s "Tantalum-180", because those limits are far too low for the 8-hour state, now Ta-180.',
'Ta-178m':'The CFR calls this 2.4-hour state Ta-178.','Nb-98m':'The CFR calls this 51-minute state Nb-98.',
'N-13':'The CFR prints these two values one column to the left, under inhalation ALI and DAC. The NRC\'s own web table has them as DAC and air effluent, as shown here.',
'Bi-214':'The CFR prints 9E-2 for the class W inhalation ALI. It looks like a misprint for 9E+2, which is what the DAC and the Appendix C quantity both work out to.',
'Au-200m':'The class Y inhalation ALI and DAC printed in the CFR do not match each other. Check with your regulator before relying on either.',
'F-18':'The CFR prints the sewer value as "7E3". It is shown here as 7E-3, as in the NRC\'s own web table.',
'Ir-192n':'The CFR calls this state Ir-192m. The app takes its Appendix B limits to be for the 241-year state, because they are far lower than a 1.45-minute isotope would need and the CFR does not mark it as short-lived. Appendix C labels it "1.4 min".',
'Ir-192m':'Appendix B lists limits for "Iridium-192m". The app shows them under Ir-192n, the 241-year state, because they do not fit a 1.45-minute isotope.',
'Es-250':'The CFR lists only "Einsteinium-250" and does not say whether it means the 8.6-hour or the 2.22-hour state.'}
NOTE['O-15']=NOTE['N-13']
DUP={'Es-250m':'Es-250'}        # the CFR entry could mean either state, so show it on both
txt=lambda s:re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',s))).strip()
def table(part,sec):
    s=[x for x in json.load(open(f'{D}/cfr/part-{part}.json'))['sections'] if x['id']==sec][0]['html']
    return [[txt(c) for c in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>',r,re.S)] for r in re.findall(r'<tr.*?</tr>',s,re.S)]
def name(s):
    m=re.match(r'([A-Z][a-z]+)[- ](\d+m?)(?:-natural)?(.*)$',s)
    if not m: return {'Uranium-natural':'U-natural','Thorium-natural':'Th-natural'}.get(s)
    k=f'{SYM.get(m[1]) or sys.exit("unknown element "+s)}-{m[2]}'; tail=m[3].strip(); return ALIAS.get(f'{k} {tail}' if tail and not tail.startswith('(') or f'{k} {tail}' in ALIAS else k,k)
num=lambda s:float(s.replace(',',''))
L=defaultdict(dict)
def put(k,f,v):
    if f in L[k]: sys.exit(f'{k} listed twice in {f}')
    L[k][f]=v

# Appendix B
rows=list(csv.DictReader(open(HERE+'/appb_limits.tsv'),delimiter='\t',quoting=csv.QUOTE_NONE)); C=defaultdict(dict)
sup=str.maketrans('⁰¹²³⁴⁵⁶⁷⁸⁹⁺ᵐ','0123456789+m')
for r in rows:
    if ', see ' not in r['class'] and r['class'][:3] in('D, ','W, ','Y, '): C[r['cfr_name']][r['class'][0]]=r['class'][3:]
E={v:k for k,v in SYM.items() if k!='Sulphur'}
for r in rows:
    c=r['class']; m=re.match(r'([DWY]), see ([⁰-⁹¹²³ᵐ]+)([A-Z][a-z]?)$',c)
    if m:                                   # spell out "see 55Co" with the words the table gives there
        full=C[f'{E[m[3]]}-{m[2].translate(sup)}'].get(m[1]) or sys.exit('no class text for '+c+' '+r['cfr_name']); c=f'{m[1]}, {full}'
    elif ', see ' in c: sys.exit('unread class '+c)
    v=[r[x] for x in('ali_oral','ali_inhal','dac','air','water','sewer')]
    if not all(re.fullmatch(r'|\dE[+-]\d+',x) for x in v): sys.exit('bad value '+str(r))
    if v[4] and abs(float(v[5])/float(v[4])-10)>1e-6: sys.exit('sewer is not 10 x water: '+r['cfr_name'])
    x=dict(c=c,v=v); o=[[r['oral_organ'],r['oral_organ_ali']],[r['inhal_organ'],r['inhal_organ_ali']]]
    if o[0][0] or o[1][0]: x['o']=[y if y[0] else 0 for y in o]
    if r['nuclide']=='Rn-220' and 'present' in c: x['wl']=['12 working level months','1.0 working level']
    if r['nuclide']=='Rn-222' and 'present' in c: x['wl']=['4 working level months','0.33 working level']
    L[r['nuclide']].setdefault('b',[]).append(x); L[r['nuclide']]['bn']=r['cfr_name']

# Appendix C to Part 20: quantities requiring labelling, microcuries
T=table(20,'Appendix C to Part 20')[1:]; held=''; cdef={}
for r in T:
    if len(r)<2: continue
    if not r[1]: held=r[0]; continue
    if r[0].startswith('('): r[0]=held+' '+r[0]
    if r[0].startswith('Any alpha'): cdef['alpha']=r[1]
    elif r[0].startswith('Any radionuclide'): cdef['other']=r[1]
    else: put(name(r[0]) or sys.exit('unread '+str(r)),'c',r[1])
# 30.71 Schedule B exempt quantities, microcuries
qdef=''
for r in table(30,'30.71')[1:]:
    if r[0].startswith('Any byproduct'): qdef=r[1]
    elif len(r)==2: put(name(r[0].split(' (')[0]) or sys.exit('unread '+str(r)),'q',r[1])
# 30.70 Schedule A exempt concentrations, microcuries per ml (gas; liquid and solid)
e10=lambda s:s and '%sE%d'%(s.split(' × 10')[0],int(s.split(' × 10')[1].replace('−','-'))); adef=''; last=None
for r in table(30,'30.70')[2:]:
    if len(r)!=4: continue
    if r[0].startswith('Beta and/or'): adef=[e10(r[2]),e10(r[3])]; continue
    if 'T/2' in r[1]:
        if last!='Eu-152' or '9.2' not in r[1]: sys.exit('unread '+str(r))
        L['Eu-152m']['a']=L['Eu-152'].pop('a'); continue
    last=re.sub(r'^A ','Ar ',r[1]).replace(' ','-'); put(last,'a',[e10(r[2]),e10(r[3])])
# Appendix A to Part 37: category 1 and 2 thresholds. TBq is the legal value.
for r in table(37,'Appendix A to Part 37')[1:]:
    if len(r)!=5: sys.exit('unread '+str(r))
    if r[0].endswith('241/Be'):
        if L['Am-241']['s'][:4]!=r[1:]: sys.exit('Am-241/Be now differs from Am-241')
        continue
    put(name(r[0].replace('/Be','')),'s',r[1:]+(['Pu-239/Be'] if '/Be' in r[0] else []))
    if not .98<num(r[1])*27.027/num(r[2])<1.02 or not .98<num(r[3])*27.027/num(r[4])<1.02: sys.exit('TBq and Ci disagree '+str(r))
for a,b in DUP.items(): L[a]=dict(L[b])
for k,v in {**NOTE,**{a:NOTE[b] for a,b in DUP.items()}}.items(): L[k]['n']=v
unl=[['Submersion, not alpha or spontaneous fission, half-life under 2 hours',['','2E+2','1E-7','1E-9','','']],['Not alpha or spontaneous fission, half-life over 2 hours',['','2E-1','1E-10','1E-12','1E-8','1E-7']],
['Alpha or spontaneous fission, or a mixture with an unknown radionuclide or concentration',['','4E-4','2E-13','1E-15','2E-9','2E-8']]]
order={n['n']:i for i,n in enumerate(N)}; extra=sorted(k for k in L if k not in APP)
if extra!=sorted(['Md-257','Md-258','Re-177','Ta-180m','Te-123','Th-natural','U-natural','W-176']): sys.exit('names without an isotope page changed: '+str(extra))
if not(cdef.keys()=={'alpha','other'} and qdef and adef): sys.exit('a rule for unlisted radionuclides is missing')
json.dump(dict(unlisted=unl,cdef=cdef,qdef=qdef,adef=adef,extra=extra,n={k:L[k] for k in sorted(L,key=lambda k:order.get(k,9999))}),open(D+'/limits.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(L),'nuclides;',*(f'{f}: {sum(f in v for v in L.values())}' for f in 'bcqas'))
