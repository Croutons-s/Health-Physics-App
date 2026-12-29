"""Adds the documents in documents.tsv (type, number, title, date, NRC path, revision or change notice) to the library that nureg.py builds.
Usage: docs.py PDF_DIR DOCS_DIR DATE. Then run ocr.py DOCS_DIR."""
import sys,json,re,pathlib,shutil,datetime
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from docread import read
P,O,date=pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2]),sys.argv[3]
def one(r):
    k,n,t,d,u,x=r; ml=pathlib.Path(u).stem; id=(k+'-'+n).lower().replace('vol. ','v').replace(' ','-')
    p=d.split('/'); when=datetime.date(2000+int(p[2]),int(p[0]),int(p[1])).strftime('%b %-d, %Y') if len(p)==3 else datetime.date(int(p[1]),int(p[0]),1).strftime('%B %Y')
    sizes,toc,pages=read(P/f'{ml}.pdf'); shutil.copy(P/f'{ml}.pdf',O/f'{id}.pdf')
    json.dump(dict(pages=pages),open(O/f'{id}.json','w'),ensure_ascii=False,separators=(',',':'))
    label=dict(NUREG='NUREG-',IP='IP ',IMC='IMC ',RG='Reg Guide ')[k]+n+(', '+x if x.startswith('Rev.') else '')
    return dict(id=id,type=k,label=label,title=t.replace('Sterotactic','Stereotactic'),date=when,ml=ml,file=f'{id}.pdf',sizes=sizes,toc=toc)
if __name__=='__main__':
    rows=[l.rstrip('\n').split('\t') for l in open(pathlib.Path(__file__).parent/'documents.tsv')]; I=json.load(open(O/'index.json'))
    old=[]
    for v in I.get('vols') or [d for d in I['docs'] if d['label'].startswith('NUREG-1556')]:
        if 'vol' in v: v=dict(id=v['id'],type='NUREG',label=f"NUREG-1556 Vol. {v['vol']}"+(f", Rev. {v['rev']}" if v['rev'] else ''),**{k:v[k] for k in('title','date','ml','file','sizes','toc')})
        old.append(v)
    with ProcessPoolExecutor(4) as e: new=list(e.map(one,rows))
    num=lambda d:[int(x) for x in re.findall(r'\d+',d['label'])]+['App' in d['label']]
    docs=old+sorted([d for d in new if d['type']=='NUREG'],key=num)+[d for k in('IP','IMC','RG') for d in sorted([d for d in new if d['type']==k],key=lambda d:d['label'])]
    json.dump(dict(date=date,docs=docs),open(O/'index.json','w'),ensure_ascii=False,separators=(',',':'))
    for d in docs[23:]: print(d['label'],'|',d['title'][:60],'|',d['date'],len(d['sizes']),'pp, toc',len(d['toc']))
