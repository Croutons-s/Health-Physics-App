// usage: node test_decay.mjs. Checks the data's form, and the chain calculation against an independent 60-digit Bateman solution.
import fs from 'fs'; import * as D from '../www/decay.js';
const L=JSON.parse(fs.readFileSync(new URL('../www/data/nuclides.json',import.meta.url))).nuclides, M=new Map(L.map(n=>[n.n,n])); let bad=0; const ok=(n,x,d='')=>{if(!x)bad++;console.log(x?'ok':'FAIL',n,d)};
// form: value and unit as shown match the seconds used in calculations, fractions add to 1, every isomer daughter is listed
const Y=D.YEAR_S,U={'μs':1e-6,ms:1e-3,s:1,m:60,h:3600,d:86400,y:Y,ky:Y*1e3,My:Y*1e6,By:Y*1e9,Ty:Y*1e12,Py:Y*1e15};
ok('names unique',M.size===L.length,L.length);
ok('half-life text',L.every(n=>{const m=n.hl.match(/^(\d+(?:\.(\d+))?) (\S+)$/);return m&&U[m[3]]&&Math.abs(m[1]*U[m[3]]-n.s)<=U[m[3]]*Math.pow(10,-(m[2]||'').length)*.5001}));
ok('fractions',L.every(n=>Math.abs(n.d.reduce((a,x)=>a+x[1],0)-1)<2e-4&&n.d.every(x=>x[1]>0&&['α','β-','EC','β+ & EC','IT','SF'].includes(x[2]))));
ok('isomer daughters listed',L.every(n=>n.d.every(x=>!/\d[mn]$/.test(x[0])||M.has(x[0]))));
const state=new Map(),cyc=n=>{if(!M.has(n)||state.get(n)===2)return false;if(state.get(n)===1)return true;state.set(n,1);const r=M.get(n).d.some(x=>cyc(x[0]));state.set(n,2);return r};ok('no loops in chains',!L.some(n=>cyc(n.n)));
// Bateman sum over every path, in fixed point with BigInt
const P=10n**90n, big=x=>{const [m,e]=x.toExponential(16).split('e');const k=90+ +e-16;const v=BigInt(m.replace('.',''));return k>=0?v*10n**BigInt(k):v/10n**BigInt(-k)}, mul=(a,b)=>a*b/P, div=(a,b)=>a*P/b, num=x=>Number(x/10n**60n)/1e30;
const LN2=693147180559945309417232121458176568075500134360255254120680009493393621969694715605863326996n*P/(10n**93n);
const expn=x=>{let k=0n,y=x;while(y>P/4n){y/=2n;k++}let t=P,s=P;for(let i=1n;i<60n;i++){t=-mul(t,y)/i;s+=t}while(k--)s=mul(s,s);return s};
function bateman(p,t){const out=new Map();const T=big(t);const walk=(path,w)=>{const lam=path.map(n=>div(LN2,big(M.get(n).s)));let s=0n;
  for(let i=0;i<lam.length;i++){let c=P;for(let j=0;j<lam.length;j++)if(j!==i)c=div(mul(c,lam[j]),lam[j]-lam[i]);c=div(mul(c,lam[i]),lam[0]);const e=mul(lam[i],T);if(e<230n*P)s+=mul(c,expn(e))}
  const n=path[path.length-1];out.set(n,(out.get(n)||0n)+mul(s,w));
  for(const [q,b] of M.get(n).d)if(M.has(q))walk([...path,q],mul(w,big(b)))};walk([p],P);return out}
let worst=0,c=0,where='';
for(const p of 'Mo-99 Sr-90 Cs-137 Ge-68 Cd-109 Zr-97 Ir-192 I-131 Lu-177m W-188 Ac-225 Ra-223 Pu-241 Am-241 Th-228 Ce-144'.split(' '))for(const t of [3600,86400,30*86400,3.2e7,3.2e9]){
  const ref=bateman(p,t),got=D.ingrowth(M,p,1,t);
  for(const {n,a} of got){const e=num(ref.get(n));if(e<1e-20&&a<1e-20)continue;c++;const r=Math.abs(a-e)/e;if(r>worst){worst=r;where=`${p} ${t} s ${n} ${a} ${e}`}}}
ok('chains match Bateman',worst<1e-6,`${c} values, worst ${worst} at ${where}`);
let miss=0;for(const n of L){const [s,a]=n.n.split('-');for(const q of [n.n,s+a,s+' '+a,n.e+' '+a,n.e+'-'+a,a+s,a+'-'+s])if(D.findNuclides(L,q)[0]?.n!==n.n)miss++}
ok('every nuclide found by each way of typing it',!miss,miss);
ok('Co-60 halves',Math.abs(D.decayed(100,M.get('Co-60').s,M.get('Co-60').s)-50)<1e-9); const ra=D.specificActivity(M.get('Ra-226'))/3.7e10; ok('Ra-226 about 1 Ci/g',Math.abs(ra-.989)<.002,ra);
console.log(bad?'FAILURES '+bad:'ALL PASS');process.exit(bad?1:0);
