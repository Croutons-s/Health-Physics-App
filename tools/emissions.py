"""Builds www/data/emissions.json: photon, beta, positron, alpha and electron emissions for the isotope pages.
Usage: python3 -I emissions.py ENDF_DECAY_DIR nuclides.tsv www/data/nuclides.json OUT.json

Source: ENDF/B-VIII.1 decay sublibrary, file 8 section 457, which NNDC converted from ENSDF. Energies are keV, intensities are per
100 decays. Photons under 1 keV and lines weaker than 0.01 % are left out, then the strongest are kept (KEEP). t gives how many
passed the cut when some were dropped. Electrons are only conversion and Auger electrons above 10 keV and 0.1 %."""
import sys,json,re,csv,glob,os
SRC,TSV,NUC,OUT=sys.argv[1:]
KEEP=dict(g=20,x=8,b=8,p=5,a=8,e=8)
def fl(s):
    s=s.strip(); return float(re.sub(r'(?<=[\d.])([+-])\s*(\d+)$',r'e\1\2',s)) if s else 0.
def read(f):
    R=[[fl(l[i*11:i*11+11]) for i in range(6)] for l in open(f,errors='replace') if l[70:75]==' 8457']
    nsp=int(R[0][5]); i=2-(-int(R[1][4])//6); i+=1+int(R[i][5]); out={}      # skip mean energies and decay modes
    for _ in range(nsp):
        styp,lcon,ner=int(R[i][1]),int(R[i][2]),int(R[i][5]); fd,av=R[i+1][0],R[i+1][2]/1e3; i+=2; L=[]
        for _ in range(ner):
            er,nt=R[i][0]/1e3,int(R[i][4]); a=R[i+1]; i+=1-(-nt//6); L.append((er,a[2]*fd*100,a[4]*fd*100))
        if lcon: sys.exit(f'{f}: continuous spectrum not handled')
        out[styp]=(av,L)
    return out
sig=lambda x,n:float(f'%.{n}g'%x)
paths={os.path.basename(p):p for p in glob.glob(SRC+'/**/*.endf',recursive=True)}
res={}
for r in csv.DictReader(open(TSV),delimiter='\t'):
    S=read(paths[r['endf']]); o={}
    def put(k,L):
        L=[(e,i) for e,i in L if i>=(.1 if k=='e' else .01)]; L.sort(key=lambda x:-x[1])
        if L: o[k]=[[round(e,2 if e<1000 else 1),sig(i,3)] for e,i in L[:KEEP[k]]]; (len(L)>KEEP[k]) and o.setdefault('t',{}).__setitem__(k,len(L))
    ph=[(e,i) for e,i,_ in S.get(0,(0,[]))[1]]; xr=[(e,i) for e,i,_ in S.get(9,(0,[]))[1] if e>=1]
    an=[x for x in xr if abs(x[0]-511)<.01]; xr=[x for x in xr if abs(x[0]-511)>=.01]
    put('g',ph+an); put('x',xr)
    if 1 in S:
        av,L=S[1]; put('b',[(e,i) for e,i,_ in L]); t=sum(i for _,i,_ in L)
        if t and 'b' in o: o['bm']=[sig(av/(t/100),4),sig(max(e for e,i,_ in L if i>=.01),5)]
    if 2 in S:
        av,L=S[2]; put('p',[(e-1021.998,p) for e,_,p in L if e>1022 and p]); t=sum(p for _,_,p in L)
        if t and 'p' in o: o['pm']=[sig(av/(t/100),4),sig(t,4)]
    if 4 in S: put('a',[(e,i) for e,i,_ in S[4][1]])
    if 8 in S: put('e',[(e,i) for e,i,_ in S[8][1] if e>=10])
    res[r['name']]=o
json.dump(dict(source='ENDF/B-VIII.1 decay sublibrary (NNDC, Brookhaven), converted from ENSDF',n=res),open(OUT,'w'),separators=(',',':'))
print(len(res),'nuclides,',sum(not o for o in res.values()),'with no listed emissions')
