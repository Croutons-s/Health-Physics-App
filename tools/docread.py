"""Reads page sizes, bookmarks and page text from a PDF."""
import re,subprocess
from pypdf import PdfReader
def read(src):
    rd=PdfReader(src); sizes=[]; toc=[]
    for p in rd.pages:
        b=p.cropbox; w,h=float(b.width),float(b.height); sizes.append([round(h),round(w)] if (p.rotation or 0)%180 else [round(w),round(h)])
    def ol(L,d):
        for x in L:
            if isinstance(x,list): ol(x,d+1)
            else:
                try: n=rd.get_destination_page_number(x)
                except Exception: n=None
                if n is not None and n>=0 and x.title and d<3: toc.append([d,re.sub(r'\s+',' ',str(x.title)).strip(),n+1])
    try: ol(rd.outline,0)
    except Exception as e: print(src,'outline',e)
    T=subprocess.run(['pdftotext','-enc','UTF-8',str(src),'-'],capture_output=True,text=True,check=True).stdout.split('\f')[:len(sizes)]
    pages=[re.sub(r'\s+',' ',re.sub(r'(\w)-\n(\w)',r'\1\2',t)).strip() for t in T]; assert len(pages)==len(sizes)
    return sizes,toc,pages
