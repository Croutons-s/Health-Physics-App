// Checks that the quick text used to search 10 CFR (sectionText in match.js) is what a browser reads from every stored section. Run after cfr.py. usage: node test_plain.mjs DATA_DIR
import {createRequire} from 'module';const {chromium}=createRequire('/opt/node-tools/')('playwright');import fs from 'fs';import {sectionText} from '../www/match.js';
const b=await chromium.launch(),p=await b.newPage();let n=0,bad=0;const flat=t=>t.replace(/\s+/g,' ');
for(const D of['cfr','cfr49'].map(x=>`${process.argv[2]}/${x}/`))for(const f of fs.readdirSync(D).filter(f=>/^part-/.test(f))){const S=JSON.parse(fs.readFileSync(D+f)).sections,T=await p.evaluate(L=>L.map(h=>new DOMParser().parseFromString(h.replace(/<(\/p|\/td|\/h\d|br)/g,' <$1'),'text/html').body.textContent),S.map(s=>s.html));
S.forEach((s,i)=>{n++;const a=flat(sectionText(s.html)),c=flat(T[i]);if(a!==c){bad++;let k=0;while(a[k]===c[k])k++;if(bad<6)console.log('DIFFERENT',s.id,JSON.stringify(a.slice(k-20,k+40)),JSON.stringify(c.slice(k-20,k+40)))}})}
await b.close();console.log(`${n} sections, ${bad} different`);process.exit(bad?1:0);
