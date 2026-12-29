"""Builds www/data/nuclides.json from three public Brookhaven/IAEA downloads.
Usage: python3 -I decaydata.py ENSDF_DIR ENDF_DECAY_DIR mass_1.mas20.txt nuclides.tsv OUT.json ENSDF_DATE

ENSDF gives the half-lives, the share of each decay mode and the daughter splits listed in SPLIT.
ENDF/B-VIII.1 (converted from ENSDF by NNDC) gives the daughters, including which metastable state is fed.
AME2020 gives atomic masses. nuclides.tsv lists the nuclides, the unit each half-life is shown in, and which
ENSDF level and ENDF file each name means, because the sources do not always number isomers the same way.
A state that is not in nuclides.tsv is treated as stable (ground state) or as decaying at once (isomer)."""
import csv,glob,json,math,os,re,sys
from decimal import Decimal as Dec,ROUND_HALF_EVEN
SY="n H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr".split()
NAMES="Hydrogen Helium Lithium Beryllium Boron Carbon Nitrogen Oxygen Fluorine Neon Sodium Magnesium Aluminum Silicon Phosphorus Sulfur Chlorine Argon Potassium Calcium Scandium Titanium Vanadium Chromium Manganese Iron Cobalt Nickel Copper Zinc Gallium Germanium Arsenic Selenium Bromine Krypton Rubidium Strontium Yttrium Zirconium Niobium Molybdenum Technetium Ruthenium Rhodium Palladium Silver Cadmium Indium Tin Antimony Tellurium Iodine Xenon Cesium Barium Lanthanum Cerium Praseodymium Neodymium Promethium Samarium Europium Gadolinium Terbium Dysprosium Holmium Erbium Thulium Ytterbium Lutetium Hafnium Tantalum Tungsten Rhenium Osmium Iridium Platinum Gold Mercury Thallium Lead Bismuth Polonium Astatine Radon Francium Radium Actinium Thorium Protactinium Uranium Neptunium Plutonium Americium Curium Berkelium Californium Einsteinium Fermium".split()
YEAR=Dec('365.2422')*86400
UNIT={'Y':YEAR,'D':Dec(86400),'H':Dec(3600),'M':Dec(60),'S':Dec(1),'MS':Dec('1e-3'),'US':Dec('1e-6'),'NS':Dec('1e-9'),
      'y':YEAR,'d':Dec(86400),'h':Dec(3600),'min':Dec(60),'s':Dec(1),'ms':Dec('1e-3'),'us':Dec('1e-6'),'ns':Dec('1e-9')}
SHOW={'Py':YEAR*10**15,'Ty':YEAR*10**12,'By':YEAR*10**9,'My':YEAR*10**6,'ky':YEAR*1000,'y':YEAR,'d':Dec(86400),'h':Dec(3600),'m':Dec(60),'s':Dec(1),'ms':Dec('1e-3'),'μs':Dec('1e-6')}
LOWER={'Py':'Ty','Ty':'By','By':'My','My':'ky','ms':'μs'}
# Parents whose metastable daughter ENDF/B leaves out. The share comes from the ENSDF decay scheme.
SPLIT={'Bi-204':'Pb-204m','Bi-197':'Pb-197m','Ir-195m':'Pt-195m','Hg-193m':'Au-193m','Hg-193':'Au-193m','Pt-186':'Ir-186m','Os-182':'Re-182m',
 'Re-179':'W-179m','Hf-169':'Lu-169m','Tb-165':'Dy-165m','Dy-151':'Tb-151m','Dy-149':'Tb-149m','Sb-113':'Sn-113m','Sn-109':'In-109m','Cd-105':'Ag-105m',
 'Cd-104':'Ag-104m','Tc-91m':'Mo-91m','Zr-85':'Y-85m','Y-85':'Sr-85m','Kr-77':'Br-77m','Bi-212n':'Po-212m',
 # and those where the ENSDF scheme differs from ENDF/B by more than 0.2
 'Tm-167':'Er-167m','Hg-195m':'Au-195m','Au-193m':'Pt-193m','Zr-93':'Nb-93m','Ir-183':'Os-183m','Pm-137m':'Nd-137m','Pb-195m':'Tl-195m'}
base=lambda n:re.sub(r'(?<=\d)[mnp]\d*$','',n)
def num(s):
    try: return float(s.strip().strip('()'))
    except ValueError: return None
def seconds(T):
    p=T.split()
    if len(p)!=2 or p[1] not in UNIT: return None
    try: return Dec(p[0])*UNIT[p[1]]
    except ArithmeticError: return None

# ---- ENSDF ----
def datasets(d):
    for f in sorted(glob.glob(d+'/ensdf.*')):
        cur=[]
        for l in open(f,errors='replace'):
            l=l.rstrip('\n').ljust(80)
            if l.strip(): cur.append(l)
            elif cur: yield cur; cur=[]
        if cur: yield cur
def nid(s):
    m=re.match(r'\s*(\d+)([A-Z]{1,2})\s*$',s); return m and m[2].capitalize()+'-'+m[1]
def read_ensdf(d):
    levels,decays={},{}
    for ds in datasets(d):
        n=nid(ds[0][:5]); title=ds[0][9:39].strip()
        if n and title.startswith('ADOPTED LEVELS'):
            L=levels.setdefault(n,[])
            for l in ds[1:]:
                if l[6]!=' ' or l[7]!='L': continue
                if l[5]==' ' and l[8]==' ': L.append(dict(E=l[9:19].strip(),T=l[39:49].strip(),dT=l[49:55].strip(),c=''))
                elif L: L[-1]['c']+='$'+l[9:].strip()
        m=re.match(r'(\d+)([A-Z]+) (?:B-|EC|B\+|EC\+B\+|A) DECAY(?: \(([\d.E+]+ [A-Z]+))?',title)
        if n and m: decays.setdefault(m[2].capitalize()+'-'+m[1],[]).append((n,seconds(m[3]) if m[3] else None,ds))
    return levels,decays
def near(L,E):
    x=[l for l in L if l['E']==E]
    if x: return x[0]
    e=num(E); x=[l for l in L if e is not None and num(l['E']) is not None and abs(num(l['E'])-e)<max(1,e*.002)]
    return min(x,key=lambda l:abs(num(l['E'])-e)) if x else None
def shares(c):
    """Adopted decay-mode shares, only where ENSDF states a plain number."""
    o={}
    for k,v in re.findall(r'%([A-Z+\-%]+)\s*=\s*([\d.]+(?:E[+-]?\d+)?)(?=[\s$]|$)',c):
        g={'B-':'β-','A':'α','IT':'IT','SF':'SF'}.get(k) or ('EC' if k and set(k.replace('%','').split('+'))<={'EC','B',''} else None)
        if g: o[g]=o.get(g,0)+float(v)/100
    return o
def isomer_share(ds,E):
    """Share of decays in one ENSDF decay dataset that pass through the level at E, following the gamma cascade."""
    L=[]
    def key(s): m=re.match(r'([A-Z]?)\+?(\d+\.?\d*)?\+?([A-Z]?)',s.replace(' ','')); return (float(m[2] or 0),m[1] or m[3])
    for l in ds:
        if l[6]!=' ' or (l[5]!=' '): continue
        t=l[7]
        if t=='L': L.append(dict(E=l[9:19].strip(),k=key(l[9:19]),f=0.,g=[]))
        elif not L: continue
        elif t in 'BA': L[-1]['f']+=num(l[21:29]) or 0
        elif t=='E': L[-1]['f']+=num(l[64:74]) or ((num(l[21:29]) or 0)+(num(l[31:39]) or 0))
        elif t=='G':
            I=num(l[64:74]); I=(num(l[21:29]) or 0)*(1+(num(l[55:62]) or 0)) if I is None else I
            if I: L[-1]['g'].append((num(l[9:19]) or 0,I))
    e=num(E); iso=[i for i,x in enumerate(L) if x['E']==E] or sorted((i for i in range(len(L)) if e and not L[i]['k'][1] and abs(L[i]['k'][0]-e)<max(1,e*.004)),key=lambda i:abs(L[i]['k'][0]-e))
    if not iso: return None
    iso=iso[0]; to=[]
    for i,x in enumerate(L):
        w=[]
        for g,I in x['g']:
            c=[j for j in range(len(L)) if L[j]['k'][1]==x['k'][1] and L[j]['k'][0]<x['k'][0]] or [j for j in range(len(L)) if j<i]
            if c:
                j=min(c,key=lambda j:abs(x['k'][0]-L[j]['k'][0]-g))
                if abs(x['k'][0]-L[j]['k'][0]-g)<3: w.append((j,I))
        to.append(w)
    how='feeding'
    if not sum(x['f'] for x in L):      # no feeding given: use gamma intensity out minus in
        how='gamma balance'
        into=[0.]*len(L)
        for w in to:
            for j,I in w: into[j]+=I
        for i,x in enumerate(L):
            if x['k'][0]>0 and i!=iso: x['f']=max(0,sum(I for _,I in to[i])-into[i])
    tot=sum(x['f'] for x in L)
    if not tot: return None
    P=[x['f']/tot for x in L]
    for i in sorted(range(len(L)),key=lambda i:-L[i]['k'][0]):
        s=sum(I for _,I in to[i])
        if i!=iso and s:
            for j,I in to[i]: P[j]+=P[i]*I/s
    return P[iso],how

# ---- ENDF/B decay sublibrary, file 8 section 457 ----
def endf_float(s):
    s=s.strip(); return float(re.sub(r'(?<=[\d.])([+-])\s*(\d+)$',r'e\1\2',s)) if s else 0.
def read_endf(d):
    out={}
    STEP={'1':(1,0),'2':(-1,0),'3':(0,0),'4':(-2,-4),'5':(0,-1),'7':(-1,-1)}; MODE={'1':'β-','2':'EC','3':'IT','4':'α'}
    for f in glob.glob(d+'/**/*.endf',recursive=True):
        T=open(f,errors='replace').read(); m=re.search(r'Mean B\+ Energy: *([\dE.+-]+)',T); pos=bool(m and float(m[1])>0)
        R=[[endf_float(l[i*11:i*11+11]) for i in range(6)] for l in T.split('\n') if l[70:75]==' 8457']
        if not R or R[0][4]==1 or R[0][0]>=104000: continue
        z,a=divmod(int(round(R[0][0])),1000); i=2-(-int(R[1][4])//6); ndk=int(R[i][5]); D=[]
        for rt,rfs,q,_,br,_ in R[i+1:i+1+ndk]:
            s=('%.6f'%rt).replace('.','').rstrip('0')
            if br<=0 or not s: continue
            if '6' in s: D.append(('SF',0,br,'SF')); continue
            zz=z+sum(STEP.get(c,(0,0))[0] for c in s); aa=a+sum(STEP.get(c,(0,0))[1] for c in s)
            m=MODE.get(s[0],'?'); D.append((f"{SY[zz] if 0<=zz<len(SY) else '?'}-{aa}",int(rfs),br,'β+ & EC' if m=='EC' and q>(1.022e6 if pos else 2e6) else m))
        out[os.path.basename(f)]=dict(b=f"{SY[z]}-{a}",liso=int(R[0][3]),t=R[1][0],d=D)
    return out

# ---- half-life in the unit and style the app has always used ----
def show(T,dT,unit):
    v,u=T.split(); v=Dec(v); q=v*UNIT[u]/SHOW[unit]
    while unit in LOWER and q<Dec('0.1'): unit=LOWER[unit]; q=v*UNIT[u]/SHOW[unit]
    s=T.split()[0].upper().split('E')[0]; digits=s.replace('.','').lstrip('0')
    if '.' not in s and 'E' not in T.split()[0].upper():      # 5700 with uncertainty 30 means 5.70 thousand
        t=len(digits)-len(digits.rstrip('0'))
        while t and dT.isdigit() and dT.endswith('0'): digits=digits[:-1]; dT=dT[:-1]; t-=1
    q=q.quantize(Dec(1).scaleb(q.adjusted()-len(digits)+1),ROUND_HALF_EVEN) if q else q
    if q.as_tuple().exponent>0: q=q.quantize(Dec(1))
    return f"{q:f} {unit}"

def main(ens,endf,ame,tsv,out,date):
    levels,decays=read_ensdf(ens); F=read_endf(endf); byname={(v['b'],v['liso']):k for k,v in F.items()}
    mass={}
    for l in open(ame):
        try: n,z,a=int(l[4:9]),int(l[9:14]),int(l[14:19]); mass[z,a]=int(l[106:109])+float(l[110:123].replace('#','.'))/1e6
        except ValueError: pass
    rows=list(csv.DictReader(open(tsv),delimiter='\t')); name={r['endf']:r['name'] for r in rows}; hl={}; log=[]
    for r in rows:
        x=near(levels[base(r['name'])],r['level']); s=x and seconds(x['T'])
        if not s: sys.exit('no ENSDF half-life for '+r['name'])
        hl[r['name']]=(x,s)
    def resolve(b,rfs,br,m,seen=()):
        """[(app name or stable nuclide, share, mode)], passing through isomers that the app does not list."""
        f=byname.get((b,rfs))
        if b=='SF' or f in name or not rfs: return [(name.get(f,b),br,m)]
        if f is None: log.append(f'{b} state {rfs} unknown, taken as ground'); return resolve(b,0,br,m)
        return [y for p,s,q,_ in F[f]['d'] for y in resolve(p,s,br*q,m)]
    N=[]
    for r in rows:
        n=r['name']; x,s=hl[n]; G={}
        for b,rfs,br,m in F[r['endf']]['d']:
            for p,q,mm in resolve(b,rfs,br,m): g='EC' if 'EC' in mm else mm; D=G.setdefault(g,{}); D[p]=(D.get(p,(0,))[0]+q,mm if D.get(p,(0,mm))[1]==mm else 'β+ & EC')
        if n in SPLIT:
            iso=SPLIT[n]; c=[]
            for d,t,ds in decays[base(n)]:
                if d==base(iso) and (t is None or abs(math.log(t/s))<.2):
                    y=isomer_share(ds,hl[iso][0]['E']); c+=[(abs(math.log(t/s)) if t else 0,)+y] if y else []
            if not c: sys.exit('no decay scheme for '+n)
            w=min(c)[1:]; log.append(f'{n} -> {iso} {w[0]:.4f} ({w[1]})')
            for g,D in G.items():
                if base(iso) in D and g!='IT':
                    v,m=D[base(iso)]; v+=D.get(iso,(0,))[0]; D[iso]=(v*w[0],m); D[base(iso)]=(v*(1-w[0]),m)
                    if v*(1-w[0])<1e-9: del D[base(iso)]
        a={g:v for g,v in shares(x['c']).items() if v>=1e-6}; z0,a0=SY.index(n.split('-')[0]),int(re.search(r'\d+',n)[0])
        for g in a:                      # a mode ENSDF now lists and the ENDF file does not
            if g not in G and not (g=='IT' and n==base(n)):
                dz,da={'β-':(1,0),'EC':(-1,0),'α':(-2,-4),'IT':(0,0),'SF':(0,0)}[g]; q='SF' if g=='SF' else f"{SY[z0+dz]}-{a0+da}"; G[g]={q:(a[g],g)}; log.append(f'{n}: added {g} {a[g]} to {q}')
        tot={g:sum(v for v,_ in D.values()) for g,D in G.items()}; new={g:a.get(g,t) for g,t in tot.items()}; top=max(new,key=new.get)
        new[top]=1-sum(v for g,v in new.items() if g!=top)
        for g in tot:
            if abs(new[g]-tot[g])>.01: log.append(f'{n}: {g} {tot[g]:.4f} -> {new[g]:.4f}')
        d=[[p,float('%.5g'%(v*new[g]/tot[g])),m] for g,D in G.items() for p,(v,m) in D.items()]; d.sort(key=lambda y:-y[1])
        z=SY.index(n.split('-')[0]); A=int(re.search(r'\d+',n)[0]); e=num(x['E'].split('+')[0]) or 0
        N.append(dict(n=n,z=z,e=NAMES[z-1],hl=show(x['T'],x['dT'],r['unit']),s=float(s),m=round(mass[z,A]+e/931494.10242,9),d=d))
    json.dump(dict(source=f"ENSDF, the Evaluated Nuclear Structure Data File, National Nuclear Data Center, Brookhaven National Laboratory (database as of {date}). Decay products from ENDF/B-VIII.1, atomic masses from AME2020",nuclides=N),open(out,'w'),ensure_ascii=False,separators=(',',':'))
    print('\n'.join(log)); print(len(N),'nuclides')
if __name__=='__main__': main(*sys.argv[1:])
