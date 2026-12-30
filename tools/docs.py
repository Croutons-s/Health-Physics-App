"""Adds the documents in documents.tsv (type, number, title, date, NRC path, revision or change notice, and for RIS also a caution and a subject) to the library that nureg.py builds.
Usage: docs.py PDF_DIR DOCS_DIR DATE [ID,ID]. With IDs, only those documents are added or read again and the rest stay as they are. Then run ocr.py DOCS_DIR."""
import sys,json,re,pathlib,shutil,datetime,subprocess
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from docread import read
from shrink import shrink
# The Enforcement Policy's own bookmarks hold stray body text, so its contents list is written out: level, title, PDF page.
POLICY=[(0,'1.0 Introduction',6),(0,'2.0 NRC Enforcement Process',9),(1,'2.1 Identification of Violations',10),(1,'2.2 Assessment of Violations',10),(1,'2.3 Disposition of Violations',15),(2,'2.3.1 Minor Violation',15),(2,'2.3.2 Noncited Violation',15),(2,'2.3.3 Notice of Violation',17),(2,'2.3.4 Civil Penalty',17),(2,'2.3.5 Orders',25),(2,'2.3.11 Inaccurate and Incomplete Information',28),(2,'2.3.12 Reporting of Defects and Noncompliance',29),(2,'2.3.13 Failure to Control and Loss of NRC-Regulated Material',30),(1,'2.4 Participation in the Enforcement Process',31),(0,'3.0 Use of Enforcement Discretion',33),(0,'4.0 Enforcement Actions Involving Individuals',39),(0,'5.0 Public Availability of Information about Enforcement Actions',43),(0,'6.0 Violation Examples',43),(1,'6.1 Reactor Operations',44),(1,'6.2 Fuel Cycle Operations',46),(1,'6.3 Materials Operations',49),(1,'6.4 Licensed Operators',54),(1,'6.5 Facility Construction',57),(1,'6.6 Emergency Preparedness',59),(1,'6.7 Health Physics',61),(1,'6.8 Transportation',65),(1,'6.9 Inaccurate and Incomplete Information or Failure to Make a Required Report',67),(1,'6.10 Discrimination',71),(1,'6.11 Reactor, Fuel Facility and Special Nuclear Material Security',73),(1,'6.12 Materials Security',75),(1,'6.13 Information Security',78),(1,'6.14 Fitness for Duty',81),(1,'6.15 Export and Import Activities',83),(1,'6.16 Independent Spent Fuel Storage Installations',85),(0,'7.0 Glossary',87),(0,'8.0 Table of Base Civil Penalties',93),(0,'9.0 Interim Enforcement Policies',95),(1,'9.3 Enforcement Discretion for Physical Protection (10 CFR Part 37)',99)]
# The Allegation Manual has no bookmarks. Its printed contents list is read instead; printed page 1 is PDF page 14.
def printed_toc(pdf,pages):
    T=subprocess.run(['pdftotext','-layout','-f','2','-l','13',str(pdf),'-'],capture_output=True,text=True,check=True).stdout; out=[]; part=''
    for l in T.split('\n'):
        if m:=re.match(r'\s*(\d+\.\d+(?:\.\w+)*)\s+(\S.*)$',l): part=''; num,rest=m[1],m[2]
        elif part and l.strip() and 'Allegation Manual' not in l: rest=part+' '+l.strip(); part=''
        else: part=''; continue
        if e:=re.match(r'(.*?)[ .]*\.{3,}[ .]*(\d+)\s*$',rest):
            lv=0 if num.endswith('.0') else num.count('.')
            if lv<3: out.append([lv,num+' '+re.sub(r'\s+',' ',e[1]).strip(),int(e[2])+13])
        else: part=rest
    for _,h,p in out: assert h.split()[0] in pages[p-1],(h,p)
    return out
# Bookmarks that Word made from file names, page numbers or whole paragraphs are not a contents list.
def tidy(toc):
    out=[]
    for lv,h,p in toc:
        h=re.sub(r'^MD ([\d.]+)[ _]MOD.*',r'Directive \1',re.sub(r'^DH ([\d.]+)[ _]MOD.*',r'Handbook \1',h))
        if len(h)>170 or re.match(r'Page \d+$|DT-\d|_|NOTE:$|.*LIST OF FIGURES|\W',h) or h[-1] in '.:' and len(h)>60: continue
        out.append([lv,h,p])
    return out
P,O,date=pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2]),sys.argv[3]
def ident(r): return re.sub(r'^nrc-','',re.sub(r'[ /]+','-',r[1].lower())) if r[0]=='OTH' or r[1].startswith('NUREG/') else (r[0]+'-'+r[1]).lower().replace('vol. ','v').replace(' ','-')
def one(r):
    k,n,t,d,u,x,st,grp=(r+['',''])[:8]; ml=pathlib.Path(u).stem; id=ident(r)
    p=d.split('/'); when=datetime.date(2000+int(p[2]),int(p[0]),int(p[1])).strftime('%b %-d, %Y') if len(p)==3 else '' if not d else datetime.date(int(p[1]),int(p[0]),1).strftime('%B %Y')
    sizes,toc,pages=read(P/f'{ml}.pdf'); shutil.copyfile(P/f'{ml}.pdf',O/f'{id}.pdf'); shrink(O/f'{id}.pdf')
    if k in('MD','OTH','RIS','EGM') or n in('40002','93100') or '/' in n: toc=[] if n in('Enforcement Manual Appendix E','NUREG/BR-0313') else tidy(toc)
    if id=='allegation-manual': toc=printed_toc(P/f'{ml}.pdf',pages)
    if id=='nureg-cr-6345':   # a scan without bookmarks: list the dose tables, which dose_organs.tsv gives by PDF page
        seen={}
        for l in open(pathlib.Path(__file__).parent/'dose_organs.tsv',encoding='utf-8'):
            if l[0]!='#': c=l.split('\t'); seen.setdefault(int(c[0]),', '.join(x for x in(f'{c[1]} {c[2]}',c[4] or ('' if c[0]=='51' or c[3]=='*' else c[3])) if x))
        toc=[[0,h,pg] for pg,h in seen.items()]
    if id=='enforcement-policy':
        toc=[list(x) for x in POLICY]
        for _,h,pg in toc: assert re.sub(r'^[\d.]+ ','',h).split(' and Special')[0].split(' (10')[0].split(', Fuel')[0].lower() in pages[pg-1].lower(),(h,pg)
    json.dump(dict(pages=pages),open(O/f'{id}.json','w'),ensure_ascii=False,separators=(',',':'))
    label=dict(NUREG='NUREG-',IP='IP ',IMC='IMC ',RG='Reg Guide ',MD='MD ',RIS='RIS ',EGM='EGM ',OTH='')[k]*('/' not in n)+n+(', '+x if x.startswith('Rev.') else '')
    return dict(id=id,type=k,label=label,title=t.replace('Sterotactic','Stereotactic'),date=when,ml=ml,file=f'{id}.pdf',sizes=sizes,toc=toc,**({'st':st} if st else {}),**({'grp':grp} if grp else {}))
if __name__=='__main__':
    only=sys.argv[4] if len(sys.argv)>4 else None
    rows=[l.rstrip('\n').split('\t') for l in open(pathlib.Path(__file__).parent/'documents.tsv')]; I=json.load(open(O/'index.json'))
    order=[ident(r) for r in rows]
    if only: only=only.split(','); rows=[r for r in rows if ident(r) in only]; assert len(rows)==len(only)
    old=[]
    for v in I.get('vols') or [d for d in I['docs'] if d['label'].startswith('NUREG-1556') or only and d['id'] not in only]:
        if 'vol' in v: v=dict(id=v['id'],type='NUREG',label=f"NUREG-1556 Vol. {v['vol']}"+(f", Rev. {v['rev']}" if v['rev'] else ''),**{k:v[k] for k in('title','date','ml','file','sizes','toc')})
        old.append(v)
    with ProcessPoolExecutor(4) as e: new=list(e.map(one,rows))
    num=lambda d:['/' in d['label']]+[int(x) for x in re.findall(r'\d+',d['label'])]+['App' in d['label']]
    base=[d for d in old if d['label'].startswith('NUREG-1556')]; rest=[d for d in old if d not in base]+new
    docs=base+sorted([d for d in rest if d['type']=='NUREG'],key=num)+[d for k in('IP','IMC','MD','RG','RIS','EGM','OTH') for d in sorted([d for d in rest if d['type']==k],key=lambda d:order.index(d['id']) if k in('MD','RIS','EGM','OTH') else d['label'])]
    json.dump(dict(date=date,docs=docs),open(O/'index.json','w'),ensure_ascii=False,separators=(',',':'))
    for d in new: print(d['label'],'|',d['title'][:60],'|',d['date'],len(d['sizes']),'pp, toc',len(d['toc']))
