"""Replaces the low-resolution Appendix B (Part 20) table images with the ones in the annual CFR PDF.
Usage: appb.py APPB.pdf CFR_DATA_DIR"""
import sys,json,re,subprocess,tempfile,os
import numpy as np, pypdfium2 as p
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
PDF,D=sys.argv[1],sys.argv[2]
EL={n['e']:n['n'].split('-')[0] for n in json.load(open(D+'/../nuclides.json'))['nuclides']}
def page(i):
    os.environ['OMP_THREAD_LIMIT']='1'
    pg=p.PdfDocument(PDF)[i]; t=pg.get_textpage().get_text_range()
    boxes=[o.get_bounds() for o in pg.get_objects(filter=[p.raw.FPDF_PAGEOBJ_IMAGE])]
    H=pg.get_height(); out=[]
    for k,(l,b,r,tp) in enumerate(sorted(boxes,key=lambda x:-x[3])):
        s=5; im=pg.render(scale=s,grayscale=True).to_pil().crop((int(l*s),int((H-tp)*s),int(r*s),int((H-b)*s)))
        a=np.array(im)<140; y=np.where(a.any(1))[0]; x=np.where(a.any(0))[0]
        im=im.crop((max(0,x[0]-12),max(0,y[0]-12),x[-1]+12,y[-1]+12))
        n=f'appb-{i+1:02d}-{k}.png'; im.quantize(8).save(f'{D}/img/{n}',optimize=True)
        with tempfile.NamedTemporaryFile(suffix='.png') as g:
            im.resize((im.width*2,im.height*2),3).save(g.name); o=subprocess.run(['tesseract',g.name,'-','--psm','6'],capture_output=True,text=True).stdout
        out.append((i+1,n,im.size,o,t[:80]))
    return out
if __name__=='__main__':
    N=len(p.PdfDocument(PDF))
    with ProcessPoolExecutor(4) as e: R=[x for r in e.map(page,range(N)) for x in r]
    json.dump(R,open('/tmp/appb.json','w')); print(N,len(R))
