"""Adds OCR text for scanned pages that have none, so search finds them. Usage: ocr.py NUREG_DIR [ID,ID]"""
import pypdfium2 as p,json,sys,subprocess,tempfile,re,os
from concurrent.futures import ProcessPoolExecutor
D=sys.argv[1]+'/'
REDO={'nureg-cr-6345'}   # its own text layer is poor
def f(v):
    os.environ['OMP_THREAD_LIMIT']='1'
    J=json.load(open(D+v['id']+'.json')); d=p.PdfDocument(D+v['file']); n=0; redo=v['id'] in REDO
    for i,t in enumerate(J['pages']):
        if (len(t)<20 or redo) and (d[i].render(scale=.4,grayscale=True).to_numpy()<200).mean()>.004:
            with tempfile.NamedTemporaryFile(suffix='.png') as g:
                d[i].render(scale=3,grayscale=True).to_pil().save(g.name)
                o=re.sub(r'\s+',' ',subprocess.run(['tesseract',g.name,'-'],capture_output=True,text=True).stdout).strip()
            if redo or len(o)>len(t): J['pages'][i]=o; n+=1
    json.dump(J,open(D+v['id']+'.json','w'),ensure_ascii=False,separators=(',',':')); return v['id'],n
if __name__=='__main__':
    with ProcessPoolExecutor(4) as e: print(list(e.map(f,[d for d in json.load(open(D+'index.json'))['docs'] if len(sys.argv)<3 or d['id'] in sys.argv[2].split(',')])))
