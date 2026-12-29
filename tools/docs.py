"""Adds the documents in documents.tsv (type, number, title, date, NRC path, revision or change notice) to the library that nureg.py builds.
Usage: docs.py PDF_DIR DOCS_DIR DATE [TYPE]. With TYPE, only that type is read again and the rest stay as they are. Then run ocr.py DOCS_DIR."""
import sys,json,re,pathlib,shutil,datetime
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from docread import read
# The Enforcement Policy's own bookmarks hold stray body text, so its contents list is written out: level, title, PDF page.
POLICY=[(0,'1.0 Introduction',6),(0,'2.0 NRC Enforcement Process',9),(1,'2.1 Identification of Violations',10),(1,'2.2 Assessment of Violations',10),(1,'2.3 Disposition of Violations',15),(2,'2.3.1 Minor Violation',15),(2,'2.3.2 Noncited Violation',15),(2,'2.3.3 Notice of Violation',17),(2,'2.3.4 Civil Penalty',17),(2,'2.3.5 Orders',25),(2,'2.3.11 Inaccurate and Incomplete Information',28),(2,'2.3.12 Reporting of Defects and Noncompliance',29),(2,'2.3.13 Failure to Control and Loss of NRC-Regulated Material',30),(1,'2.4 Participation in the Enforcement Process',31),(0,'3.0 Use of Enforcement Discretion',33),(0,'4.0 Enforcement Actions Involving Individuals',39),(0,'5.0 Public Availability of Information about Enforcement Actions',43),(0,'6.0 Violation Examples',43),(1,'6.1 Reactor Operations',44),(1,'6.2 Fuel Cycle Operations',46),(1,'6.3 Materials Operations',49),(1,'6.4 Licensed Operators',54),(1,'6.5 Facility Construction',57),(1,'6.6 Emergency Preparedness',59),(1,'6.7 Health Physics',61),(1,'6.8 Transportation',65),(1,'6.9 Inaccurate and Incomplete Information or Failure to Make a Required Report',67),(1,'6.10 Discrimination',71),(1,'6.11 Reactor, Fuel Facility and Special Nuclear Material Security',73),(1,'6.12 Materials Security',75),(1,'6.13 Information Security',78),(1,'6.14 Fitness for Duty',81),(1,'6.15 Export and Import Activities',83),(1,'6.16 Independent Spent Fuel Storage Installations',85),(0,'7.0 Glossary',87),(0,'8.0 Table of Base Civil Penalties',93),(0,'9.0 Interim Enforcement Policies',95),(1,'9.3 Enforcement Discretion for Physical Protection (10 CFR Part 37)',99)]
P,O,date=pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2]),sys.argv[3]
def one(r):
    k,n,t,d,u,x=r; ml=pathlib.Path(u).stem; id=(k+'-'+n).lower().replace('vol. ','v').replace(' ','-')
    if k=='POL': id='enforcement-policy'
    p=d.split('/'); when=datetime.date(2000+int(p[2]),int(p[0]),int(p[1])).strftime('%b %-d, %Y') if len(p)==3 else datetime.date(int(p[1]),int(p[0]),1).strftime('%B %Y')
    sizes,toc,pages=read(P/f'{ml}.pdf'); shutil.copyfile(P/f'{ml}.pdf',O/f'{id}.pdf')
    if k=='POL':
        toc=[list(x) for x in POLICY]
        for _,h,pg in toc: assert re.sub(r'^[\d.]+ ','',h).split(' and Special')[0].split(' (10')[0].split(', Fuel')[0].lower() in pages[pg-1].lower(),(h,pg)
    json.dump(dict(pages=pages),open(O/f'{id}.json','w'),ensure_ascii=False,separators=(',',':'))
    label=dict(NUREG='NUREG-',IP='IP ',IMC='IMC ',RG='Reg Guide ',POL='')[k]+n+(', '+x if x.startswith('Rev.') else '')
    return dict(id=id,type=k,label=label,title=t.replace('Sterotactic','Stereotactic'),date=when,ml=ml,file=f'{id}.pdf',sizes=sizes,toc=toc)
if __name__=='__main__':
    only=sys.argv[4] if len(sys.argv)>4 else None
    rows=[l.rstrip('\n').split('\t') for l in open(pathlib.Path(__file__).parent/'documents.tsv')]; I=json.load(open(O/'index.json'))
    if only: rows=[r for r in rows if r[0]==only]
    old=[]
    for v in I.get('vols') or [d for d in I['docs'] if d['label'].startswith('NUREG-1556') or only and d['type']!=only]:
        if 'vol' in v: v=dict(id=v['id'],type='NUREG',label=f"NUREG-1556 Vol. {v['vol']}"+(f", Rev. {v['rev']}" if v['rev'] else ''),**{k:v[k] for k in('title','date','ml','file','sizes','toc')})
        old.append(v)
    with ProcessPoolExecutor(4) as e: new=list(e.map(one,rows))
    num=lambda d:[int(x) for x in re.findall(r'\d+',d['label'])]+['App' in d['label']]
    docs=old+sorted([d for d in new if d['type']=='NUREG'],key=num)+[d for k in('POL','IP','IMC','RG') for d in sorted([d for d in new if d['type']==k],key=lambda d:d['label'])]
    json.dump(dict(date=date,docs=docs),open(O/'index.json','w'),ensure_ascii=False,separators=(',',':'))
    for d in new: print(d['label'],'|',d['title'][:60],'|',d['date'],len(d['sizes']),'pp, toc',len(d['toc']))
