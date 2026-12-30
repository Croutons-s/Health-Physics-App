"""Chosen sections of 49 CFR (DOT) -> www/data/cfr49. Usage: cfr49.py XML_DIR WWW_DATA_DIR DATE [GRAPHICS_ZIP]
XML_DIR holds one file per part (107.xml, 171.xml ...) from the eCFR versioner API, title 49. GRAPHICS_ZIP is ECFR-title49-graphics.zip from
govinfo.gov/bulkdata/ECFR/title-49. Only what applies to Class 7 (radioactive) material by road, with the Class 7 sections for air, rail and vessel, is stored.
§§ 172.101 and 172.102 are cut to the Class 7 rows and the special provisions those rows cite, and say so on the page."""
import sys,re,os,zipfile,json,io,xml.etree.ElementTree as ET
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import cfr
nums=lambda p,s:{f'{p}.{x}' for x in s.split()}
WANT={
 '107':nums(107,'601 606 608 612 616 620'),
 '171':nums(171,'1 2 3 6 7 8 9 10 12 15 16 20 21 22 23 24 25 26'),
 '172':nums(172,'1 3 101 102 200 201 202 203 204 205 300 301 302 303 304 308 310 312 315 324 331 332 334 336 338 400 400a 401 402 403 404 405 406 407 436 438 440 441 448 450 '
   '500 502 503 504 505 506 507 508 510 512 514 516 519 527 556 600 602 604 606 700 701 702 704 800 802 804')|{'Appendix B to Part 172'},
 '173':nums(173,'1 2 2a 3 4 4a 4b 6 7 12 21 22 22a 23 24 24a 24b 25 26 27 28 29 30'),   # and all of 173.4xx, below
 '174':nums(174,'700 715 750'),'175':nums(175,'1 3 20 30 31 33 75 78 88 90 700 701 702 703 704 705 706'),'176':nums(176,'48 700 704 708 710 715 720'),
 '177':nums(177,'800 801 802 804 810 816 817 823 834 842 843 848 854 870'),'178':nums(178,'1 2 3 350'),'397':nums(397,'1 2 3 5 7 11 13 15 17 19 61 65 67 101 103')}
sid=lambda e:e.get('N').replace('§','').strip()
text=lambda e:' '.join(''.join(e.itertext()).split())
codes=set(); seen={}
def note(e,t):
    n=ET.Element('EDNOTE'); n.text='App note: '+t; e.insert(1,n)
def rows(e,ok,head='THEAD'):
    """Drops table body rows that ok() refuses. Returns how many stay."""
    n=0
    for body in e.iter('TBODY'):
        for tr in list(body):
            if ok([text(c) for c in tr]): n+=1
            else: body.remove(tr)
    return n
def keep(part,e):
    i=sid(e)
    if part=='173' and re.fullmatch(r'173\.4\d\d[a-z]?',i) and '[Reserved]' not in text(e.find('HEAD')): WANT['173'].add(i)
    if i not in WANT[part]: return False
    seen[i]=1
    if i=='172.101':
        for c in list(e):
            t=text(c)
            if 'Hazardous Materials Table (1)' in t:
                n=rows(c,lambda r:len(r)>3 and (r[2]=='7' or r[3]=='UN3507'))
                for tr in c.iter('TR'):
                    r=[text(x) for x in tr]
                    if len(r)>6 and r[3].startswith('UN'): codes.update(x.strip() for x in r[6].split(',') if x.strip())
                assert n==21,('Class 7 rows',n)
            elif 'Marine Pollutants' in t[:60]: e.remove(c)
        note(e,'the full Hazardous Materials Table lists every hazardous material. Only the Class 7 (radioactive) rows are stored here, and the list of marine pollutants (Appendix B) is left out.')
    if i=='172.102':
        found=set()
        for c in list(e):
            if c.tag=='EXTRACT':
                cur=None
                for x in list(c):
                    m=re.match(r'(\d+|[A-Z]{1,2}\d+)\s',text(x)) if x.tag!='HD2' else None
                    if m: cur=m[1]
                    if x.tag!='HD2' and cur not in codes: c.remove(x)
                    elif m: found.add(cur)
                if all(x.tag=='HD2' for x in c): e.remove(c)
            elif c.tag=='DIV':
                if rows(c,lambda r:r[0] in codes): found|={text(tr[0]) for b in c.iter('TBODY') for tr in b}
                else: e.remove(c)
        assert found==codes,(sorted(codes),sorted(found))
        note(e,'only the special provisions that the Class 7 rows of § 172.101 refer to are stored here: '+', '.join(sorted(codes,key=lambda x:(not x[0].isdigit(),x)))+'.')
    return True
if __name__=='__main__':
    src,data,date=sys.argv[1:4]; cfr.IMG='data/cfr49/img'; cfr.convert(src,data+'/cfr49',date,'images49.txt',keep)
    miss=[x for w in WANT.values() for x in w if x not in seen]
    if miss: sys.exit('not found in the eCFR any more: '+str(miss))
    if len(sys.argv)>4:
        z=zipfile.ZipFile(sys.argv[4]); names={os.path.basename(n).lower():n for n in z.namelist()}; os.makedirs(data+'/cfr49/img',exist_ok=True)
        for n in open(cfr.HERE/'images49.txt').read().split(): open(f'{data}/cfr49/img/{n}','wb').write(z.read(names[n.lower()]))
