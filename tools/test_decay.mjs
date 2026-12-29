import fs from 'fs'; import * as D from '../www/decay.js';
const L=JSON.parse(fs.readFileSync(new URL('../www/data/nuclides.json',import.meta.url))).nuclides, M=new Map(L.map(n=>[n.n,n]));
let worst=0,c=0,bad=0;
for(const [n,t,r] of JSON.parse(fs.readFileSync('/tmp/ref.json'))) for(const {n:k,a} of D.ingrowth(M,n,1,t)){const e=r[k]??0;if(e<1e-30&&a<1e-30)continue;c++;const x=Math.abs(a-e)/e;if(x>1e-6){bad++;console.log(n,t,k,a,e)}worst=Math.max(worst,x)}
console.log('chain values',c,'worst relative error',worst,'bad',bad);
let miss=0;for(const n of L){const [s,a]=n.n.split('-');for(const q of [n.n,s+a,s+' '+a,n.e+' '+a,n.e+'-'+a,a+s,a+'-'+s])if(D.findNuclides(L,q)[0]?.n!==n.n){miss++;if(miss<20)console.log('search',q,D.findNuclides(L,q)[0]?.n)}}
console.log('search misses',miss);
console.log(D.decayed(100,M.get('Co-60').s,5.2713*D.YEAR_S), D.specificActivity(M.get('Ra-226'))/3.7e10, D.specificActivity(M.get('Co-60'))/3.7e10);
