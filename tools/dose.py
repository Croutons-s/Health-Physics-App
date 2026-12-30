"""Builds www/data/dose.json for the nuclear medicine dose calculator from the two tables next to this script.
dose_effective.tsv: effective dose, Andersson et al., corrected Table S1 (CC BY 4.0). Rows with a reason in the last column are left out.
dose_organs.tsv: organ doses transcribed from the scanned NUREG/CR-6345, checked by its two unit columns (rad/mCi = 3.7 x mGy/MBq).
Usage: dose.py OUT.json"""
import sys,json,pathlib,re
H=pathlib.Path(__file__).parent; rows=lambda f:[l.rstrip('\n').split('\t') for l in open(H/f,encoding='utf-8') if l[0]!='#']
A={}
def cond(n,a,c): return A.setdefault((n,a),{}).setdefault(c,{})
for n,a,c,raw,e,m,f,why in rows('dose_effective.tsv'):
    r=cond(n,a,c)
    if why: r['x']=1
    else: r['e']=[float(e),float(m),float(f)]
T={}
for p,n,a,c,name,o,v,_ in rows('dose_organs.tsv'): T.setdefault((n,a),{}).setdefault((c,name,int(p)),{})[o]=float(v)
for k,t in T.items():
    for c,name,p in t:
        if c!='*' and not (c=='' and k in A): cond(*k,c)
out=[]
def order(c): return (0 if re.match(r'normal|25%|resting|no blocking',c.replace('intravenous, ','')) else 1)
for (n,a),C in A.items():
    C={c:r for c,r in C.items() if 'e' in r or any(tc in('*','',c) for tc,_,_ in T.get((n,a),{}))}   # a left-out row stays only if there are organ doses to show
    if not C: continue
    g=dict(n=n,a=a,c=[dict(c=c,**r) for c,r in sorted(C.items(),key=lambda x:order(x[0]))]); t=T.get((n,a),{})
    if t: g['t']=[dict(c=c,n=name,p=p,o={o:v for o,v in d.items() if o!='Effective Dose Equivalent'},ede=d.get('Effective Dose Equivalent')) for (c,name,p),d in sorted(t.items(),key=lambda x:x[0][1]!='MDP')]
    out.append(g)
key=lambda g:(re.sub(r'-.*','',g['n']),int(re.search(r'\d+',g['n'])[0]),g['n'],g['a'].lower())
out.sort(key=key); json.dump(out,open(sys.argv[1],'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print(len(out),'agents;',sum('e' in c for g in out for c in g['c']),'effective doses;',sum(len(g.get('t',[])) for g in out),'organ tables')
