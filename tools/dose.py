"""Builds www/data/dose.json for the nuclear medicine dose calculator from the two tables next to this script.
dose_effective.tsv: effective dose, Andersson et al., corrected Table S1 (CC BY 4.0). Rows with a reason in the last column are left out.
dose_organs.tsv: organ doses transcribed from the scanned NUREG/CR-6345, checked by its two unit columns (rad/mCi = 3.7 x mGy/MBq).
dose_ages.tsv: doses by age for three agents, Andersson et al. 2025 (CC BY 4.0). dose_labels.tsv: links to FDA labels.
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
K={}
for n,a,c,y,o,m,f,why in rows('dose_ages.tsv'):
    if why: continue
    r=K.setdefault((n,a,c),{}).setdefault(y,dict(y=y,o={}))
    if o=='Effective dose': r['e']=[float(x) for x in m.split()]
    else: r['o'][o]=[float(x) if x else None for x in (m,f)]
for (n,a,c),v in K.items(): r=cond(n,a,c); r.pop('x',0); r['k']=list(v.values())
B={(r[0],r[1]):r for r in rows('dose_labels.tsv')}
for k in B: A.setdefault(k,{})
out=[]
def order(c): return (0 if re.match(r'normal|25%|resting|no blocking',c.replace('intravenous, ','')) else 1)
for (n,a),C in A.items():
    C={c:r for c,r in C.items() if 'e' in r or 'k' in r or any(tc in('*','',c) for tc,_,_ in T.get((n,a),{}))}   # a left-out row stays only if there are organ doses to show
    if not C and (n,a) not in B: continue
    g=dict(n=n,a=a,c=[dict(c=c,**r) for c,r in sorted(C.items(),key=lambda x:order(x[0]))]); t=T.get((n,a),{})
    if t: g['t']=[dict(c=c,n=name,p=p,o={o:v for o,v in d.items() if o!='Effective Dose Equivalent'},ede=d.get('Effective Dose Equivalent')) for (c,name,p),d in sorted(t.items(),key=lambda x:x[0][1]!='MDP')]
    if (n,a) in B: _,_,s,i,name,has=B[n,a]; g['l']=dict(i=i,n=name,h=has,**(dict(s=s) if s else {}))
    out.append(g)
key=lambda g:(re.sub(r'-.*','',g['n']),int(re.search(r'\d+',g['n'])[0]),g['n'],g['a'].lower())
out.sort(key=key); json.dump(out,open(sys.argv[1],'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print(len(out),'agents;',sum(not g['c'] for g in out),'link only;',sum('k' in c for g in out for c in g['c']),'by age;',sum('e' in c for g in out for c in g['c']),'effective doses;',sum(len(g.get('t',[])) for g in out),'organ tables')
