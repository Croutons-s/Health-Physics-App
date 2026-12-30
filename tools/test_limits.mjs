// usage: node test_limits.mjs   Checks limits.json and emissions.json against known values and against each other.
import fs from 'fs';import {inEquilibrium} from '../www/decay.js';
const J=f=>JSON.parse(fs.readFileSync(new URL('../www/data/'+f,import.meta.url)));const L=J('limits.json'),E=J('emissions.json').n,N=J('nuclides.json').nuclides,M=new Map(N.map(n=>[n.n,n]));
let fail=0;const ok=(n,x,d='')=>{if(!x)fail++;console.log(x?'ok':'FAIL',n,d)};
const v=(k,i=0)=>L.n[k].b[i].v.join(' ');
// read from the 2026 CFR page images
for(const [k,i,w] of [['Co-60',0,'5E+2 2E+2 7E-8 2E-10 3E-6 3E-5'],['Co-60',1,'2E+2 3E+1 1E-8 5E-11  '],['Cs-137',0,'1E+2 2E+2 6E-8 2E-10 1E-6 1E-5'],['I-131',0,'3E+1 5E+1 2E-8 2E-10 1E-6 1E-5'],['H-3',0,'8E+4 8E+4 2E-5 1E-7 1E-3 1E-2'],
 ['Am-241',0,'8E-1 6E-3 3E-12 2E-14 2E-8 2E-7'],['Kr-85',0,'  1E-4 7E-7  '],['F-18',0,'5E+4 7E+4 3E-5 1E-7 7E-4 7E-3'],['S-35',1,'1E+4 2E+4 7E-6 2E-8 1E-4 1E-3'],['Br-75',1,' 5E+4 2E-5 7E-8  '],['In-110m',0,'2E+4 4E+4 2E-5 6E-8 2E-4 2E-3'],['Re-182m',0,'7E+3 1E+4 5E-6 2E-8 9E-5 9E-4'],['Eu-150m',0,'3E+3 8E+3 4E-6 1E-8 4E-5 4E-4'],['Dy-155',0,'9E+3 3E+4 1E-5 4E-8 1E-4 1E-3']])ok(`${k} row ${i+1}`,v(k,i)===w,v(k,i));
// the CFR's older isomer names: the long-lived state must carry the lower limits
for(const [k,w,bn,c] of [['Rh-102m','6E+2 9E+1 4E-8 1E-10 8E-6 8E-5','Rhodium-102','10'],['Rh-102','1E+3 5E+2 2E-7 7E-10 2E-5 2E-4','Rhodium-102m','10'],['Ta-180m','1E+3 4E+2 2E-7 6E-10 2E-5 2E-4','Tantalum-180','100'],['Ta-180','2E+4 7E+4 3E-5 9E-8 3E-4 3E-3','Tantalum-180m','1,000']])ok('older name '+k,v(k)===w&&L.n[k].bn===bn&&L.n[k].c===c&&/older names/.test(L.n[k].n));
ok('I-131 thyroid',JSON.stringify(L.n['I-131'].b[0].o)==='[["Thyroid","9E+1"],["Thyroid","2E+2"]]');
ok('class text spelled out',L.n['Co-60'].b[1].c==='Y, oxides, hydroxides, halides, and nitrates',L.n['Co-60'].b[1].c);
// Appendix C was derived from Appendix B: a tenth of the smallest ALI, to a factor of 10, kept within 0.001 to 1,000. Its footnote exempts very long-lived nuclides.
// Also skipped: Bi-214 (misprint, see limits.py) and Ir-192, where the CFR prints 1 for the 73.8 d state and 10 for Ir-192m, the reverse of what the ALIs give. The app shows the printed values.
const LONG=new Set('K-40 Cd-113 In-115 Te-123 La-138 Sm-146 Sm-147 Gd-152 Lu-176 Ta-180m Ta-180 Rn-222 Th-232 U-238 U-natural Bi-214 Ir-192 Es-250m'.split(' '));let n=0;const bad=[];
for(const [k,x] of Object.entries(L.n)){if(!x.b||!x.c||LONG.has(k))continue;const a=x.b.flatMap(r=>r.v.slice(0,2)).filter(Boolean).map(Number);if(!a.length)continue;n++;const t=Math.log10(Math.min(...a)/10),c=Math.log10(+x.c.replace(/,/g,''));if(![Math.round(t),Math.floor(t+1e-9)].some(e=>Math.min(3,Math.max(-3,e))===Math.round(c)))bad.push(k)}
ok('ALIs agree with Appendix C',n>700&&!bad.length,`${n} nuclides ${bad}`);
ok('exempt',L.n['Cs-137'].q==='10'&&L.n['Co-60'].q==='1'&&L.n['Sr-90'].q==='0.1'&&!L.n['Cs-137'].a&&L.n['Co-60'].a[1]==='5E-4'&&L.n['Eu-152m'].a[1]==='6E-4'&&!L.n['Eu-152'].a);
ok('Part 37',L.n['Ir-192'].s.join()==='80,2,160,0.8,21.6'&&L.n['Cs-137'].s[0]==='100'&&Object.values(L.n).filter(x=>x.s).length===15);
const line=(k,t,e)=>E[k][t].find(x=>Math.abs(x[0]-e)<.6)?.[1];
for(const [k,t,e,y] of [['Ba-137m','g',661.66,89.9],['Co-60','g',1332.5,100],['Tc-99m','g',140.51,89],['Ir-192','g',316.51,82.7],['Am-241','a',5485.6,84.8],['F-18','g',511,193.5],['P-32','b',1710.5,100]])ok(`${k} ${e} keV`,Math.abs(line(k,t,e)-y)<.6,line(k,t,e));
const q=k=>Object.fromEntries(inEquilibrium(M,k).map(x=>[x.n,x.r]));
ok('Cs-137 gives Ba-137m',Math.abs(q('Cs-137')['Ba-137m']-.947)<.002);ok('Mo-99 gives Tc-99m',Math.abs(q('Mo-99')['Tc-99m']-.963)<.02,q('Mo-99')['Tc-99m']);ok('Sr-90 gives Y-90',Math.abs(q('Sr-90')['Y-90']-1)<.002);
const ra=q('Ra-226');ok('Ra-226 stops at Pb-210',ra['Bi-214']>.999&&ra['Po-214']>.99&&!ra['Pb-210'],JSON.stringify(ra));ok('Co-60 has none',!inEquilibrium(M,'Co-60').length);
for(const m of M.keys())for(const x of inEquilibrium(M,m))if(!(x.r>=0&&x.r<=1.12)){ok('ratio in range '+m,0,JSON.stringify(x))}
process.exit(fail?1:0);
