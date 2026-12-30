"""NRC PDFs + volume pages -> www/data/nureg. Usage: nureg.py HTML_DIR PDF_DIR OUT_DIR DATE"""
import sys,json,re,html,pathlib,shutil,subprocess
from concurrent.futures import ProcessPoolExecutor
from pypdf import PdfReader
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from shrink import shrink
H,P,O,date=map(pathlib.Path,sys.argv[1:5]); O.mkdir(parents=True,exist_ok=True)
clean=lambda s:re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>',' ',s))).strip()
def one(j):
    i,ml,label,date,rev,title=j; supp='Supplement' in label; vid=f'v{i}'+('s1' if supp else ''); src=P/f'{ml}.pdf'
    rd=PdfReader(src); shutil.copy(src,O/f'{vid}.pdf'); shrink(O/f'{vid}.pdf'); sizes=[]
    for p in rd.pages:
        b=p.cropbox; w,h=float(b.width),float(b.height); sizes.append([round(h),round(w)] if (p.rotation or 0)%180 else [round(w),round(h)])
    toc=[]
    def ol(L,d):
        for x in L:
            if isinstance(x,list): ol(x,d+1)
            else:
                try: n=rd.get_destination_page_number(x)
                except Exception: n=None
                if n is not None and n>=0 and x.title and d<3: toc.append([d,re.sub(r'\s+',' ',str(x.title)).strip(),n+1])
    try: ol(rd.outline,0)
    except Exception as e: print(vid,'outline',e)
    T=subprocess.run(['pdftotext','-enc','UTF-8',str(src),'-'],capture_output=True,text=True,check=True).stdout.split('\f')[:len(sizes)]
    pages=[re.sub(r'\s+',' ',re.sub(r'(\w)-\n(\w)',r'\1\2',t)).strip() for t in T]; assert len(pages)==len(sizes)
    json.dump(dict(pages=pages),open(O/f'{vid}.json','w'),ensure_ascii=False,separators=(',',':'))
    first=' '.join(pages[:4]).lower(); m=re.search(r'vol(?:ume|\.)\s*(\d+)',first)
    return dict(id=vid,vol=i,rev=rev,title=title+(' (Supplement 1)' if supp else ''),date='' if supp else date,ml=ml,file=f'{vid}.pdf',sizes=sizes,toc=toc),(m and m[1]),sum(len(t)<20 for t in pages),re.search(r'supplement 1|draft',first) and 1
if __name__=='__main__':
    n=(H/'n.html').read_text(errors='ignore'); jobs=[]
    for i in range(1,23):
        s=(H/f'v{i}.html').read_text(errors='ignore')
        row=[r for r in re.findall(r'<tr.*?</tr>',n,re.S) if re.search(rf'/v{i}"',r)][0]; c=[clean(x) for x in re.findall(r'<t[dh].*?</t[dh]>',row,re.S)]
        rev=re.search(r'Revision (\d)',c[0]); title=re.sub(r'^Program-Specific Guidance [Aa]bout ','',c[1])
        for ml,l in re.findall(r'<a[^>]*href="/docs/ML\d+/(ML\w+)\.pdf"[^>]*>(.*?)</a>',s,re.S):
            if ml!='ML21256A291': jobs.append((i,ml,clean(l),c[2],rev and rev[1],title))
    with ProcessPoolExecutor(4) as ex: R=list(ex.map(one,jobs))
    for v,m,blank,d in R: print(v['id'],'rev',v['rev'],v['date'],len(v['sizes']),'pp toc',len(v['toc']),'cover says vol',m,'near-empty pages',blank,'|',v['title'][:90])
    json.dump(dict(date=str(date),vols=[r[0] for r in R]),open(O/'index.json','w'),ensure_ascii=False,separators=(',',':'))
