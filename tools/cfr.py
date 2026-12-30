"""eCFR part XML -> www/data/cfr. Usage: cfr.py XML_DIR OUT_DIR DATE
convert() is also used by cfr49.py, which stores chosen sections of 49 CFR."""
import sys,json,re,html,os,pathlib
import xml.etree.ElementTree as ET
MAP={'P':'p','FP':'p','FP-1':'p','FP-2':'p','FP-DASH':'p','LI':'li','I':'i','SU':'sup','sup':'sup','sub':'sub','strong':'strong','br':'br','TABLE':'table','THEAD':'thead','TBODY':'tbody','TFOOT':'tfoot','TR':'tr','TD':'td','TH':'th','CAPTION':'caption','HD1':'h3','HD2':'h3','HD3':'h4','HED':'h4','HEAD':'h3','PSPACE':'p','CITA':'p class="cita"','SECAUTH':'p class="cita"','FTREF':None,'FTNT':'div','EDNOTE':'div class="cita"','NOTE':'div','EXTRACT':'blockquote','SOURCE':'div class="cita"','AUTH':'div class="cita"','DIV':'div','XREF':'span','SCOL2':'div','MATH':'div','FR':'span','EFTNT':'div','EFFDNOT':'div class="cita"','APPRO':'p class="cita"','FP1-2':'p','TCAP':'caption','UL':'ul','OL':'ol'}
E_={'01':'b','02':'b','03':'i','04':'b','05':'i','51':'sup','52':'sub','54':'sub','7462':'i','7452':'i'}
IMG='data/cfr/img'; unknown=set(); imgs=set()
def conv(e):
    t=e.tag
    if t=='img':
        n=e.get('src').split('/')[-1]; imgs.add(n); return f'<img src="{IMG}/{html.escape(n)}" alt="Figure from the regulation">'+html.escape(e.tail or '')
    inner=html.escape(e.text or '',quote=False)+''.join(conv(c) for c in e)
    tag=E_.get(e.get('T'),'i') if t=='E' else MAP.get(t,'?')
    if tag=='?': unknown.add(t); tag=None
    a=''.join(f' {k}="{int(e.get(k))}"' for k in('colspan','rowspan') if (e.get(k) or '').isdigit())
    r='<br>' if tag=='br' else inner if tag is None else f'<{tag}{a}>{inner}</{tag.split()[0]}>'
    if t=='TABLE': r=f'<div class="tw">{r}</div>'
    return r+html.escape(e.tail or '',quote=False)
def txt(e): return re.sub(r'\s+',' ',''.join(e.itertext())).strip()
HERE=pathlib.Path(__file__).resolve().parent
def convert(src,out,date,images,keep=None):
    """keep(part, section element), if given, says which sections to store and may shorten them first."""
    src,out=pathlib.Path(src),pathlib.Path(out); out.mkdir(parents=True,exist_ok=True); index=[]; nsec=0
    for f in sorted(src.glob('*.xml'),key=lambda p:int(p.stem)):
        root=ET.parse(f).getroot(); part=root if root.tag=='DIV5' else root.find('.//DIV5')
        title=re.sub(r'^PART \d+\s*[—-]\s*','',txt(part.find('HEAD'))); secs=[]
        def walk(e,sub):
            pre=[]
            for c in e:
                if c.tag in('DIV6','DIV7'):
                    h=txt(c.find('HEAD')); walk(c,h if c.tag=='DIV6' or not sub else sub+' / '+h)
                elif c.tag in('DIV8','DIV9'):
                    if keep and not keep(f.stem,c): continue
                    H=c.find('HEAD'); [H.remove(x) for x in list(H) if x.tag=='FTREF' or (x.tag in('SU','sup') and not (x.tail or '').strip())]; h=txt(H); n=c.get('N'); body=''.join(conv(x) for x in c if x.tag!='HEAD')
                    secs.append(dict(id=n.replace('§','').strip(),head=h,sub=sub,html=body))
                elif c.tag!='HEAD': pre.append(conv(c))
            if pre and e.tag=='DIV5': secs.insert(0,dict(id='Authority',head='Authority and source',sub='',html=''.join(pre)))
        walk(part,'')
        ids=[s['id'] for s in secs]; assert len(set(ids))==len(ids),(f,[i for i in ids if ids.count(i)>1])
        have=set(ids)
        # completeness: every character of source text must survive
        want=re.sub(r'\s','',''.join(''.join(c.itertext()) for d in part.iter() if d.tag in('DIV8','DIV9') and not(keep and d.get('N').replace('§','').strip() not in have) for c in d if c.tag!='HEAD'))
        got=re.sub(r'\s','',html.unescape(re.sub(r'<[^>]+>','',''.join(s['html'] for s in secs if s['id']!='Authority'))))
        assert want==got,(f,len(want),len(got))
        nsec+=len(secs); index.append(dict(n=f.stem,title=title))
        json.dump(dict(title=title,sections=secs),open(out/f'part-{f.stem}.json','w'),ensure_ascii=False,separators=(',',':'))
    json.dump(dict(date=date,parts=index),open(out/'index.json','w'),ensure_ascii=False)
    open(HERE/images,'w').write('\n'.join(sorted(imgs)))
    print(len(index),'parts',nsec,'sections; unknown tags',unknown,'images',len(imgs))
    for p in index: print(p['n'],p['title'])
if __name__=='__main__': convert(sys.argv[1],sys.argv[2],sys.argv[3],'images.txt')
