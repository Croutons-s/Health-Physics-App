"""Makes the bundled PDFs smaller without changing what a reader sees. docs.py runs it on every PDF it adds, and build.sh refuses a PDF it has not seen.
Usage: shrink.py DOCS_DIR [ID,ID] (skips PDFs already done), or shrink.py --check DOCS_DIR.
Needs: pip install pikepdf pymupdf pillow numpy fonttools deflate mozjpeg-lossless-optimization

Nothing is lost in most of it: streams are packed tighter, repeated pictures are stored once, and data this app never uses is dropped (tagging, metadata, attachments, unused font tables).
Pictures lose detail only here:
- Photos are kept at 200 dpi, as JPEG.
- Anything else, such as scanned pages, forms and tables, is reduced only when it is over 330 dpi, and then to 300 dpi. Black and white scans get 16 greys so that edges stay smooth.
- A many-coloured picture stored without compression loss may become a high quality JPEG at its own size. It must pass close(), which compares it with the original.
"""
import sys,io,os,math,zlib,hashlib,pathlib,tempfile
from concurrent.futures import ProcessPoolExecutor
MARK=b'\n%HPSHRUNK1\n'   # a comment after the end of the PDF, which viewers ignore. Raise the number if the rules change.
done=lambda p:open(p,'rb').read()[-len(MARK):]==MARK
PHOTO,TEXT,OVER=200,300,330   # dpi

def pack(b,level=12):
    import deflate
    return bytes(deflate.zlib_compress(b,level))

def flate(raw,row,bpp):
    """Smallest lossless packing of rows of samples: (data, whether PNG row filters are used). Compares the filters at a quick setting, then packs the best one hard."""
    import numpy as np
    a=np.frombuffer(raw,np.uint8).reshape(-1,row)
    if a.size>8e6: return zlib.compress(raw,9),None   # a 600 dpi page: filters do not help, and zlib does better than pack() at a bearable speed
    L=np.zeros_like(a); L[:,bpp:]=a[:,:-bpp]; U=np.zeros_like(a); U[1:]=a[:-1]; C=np.zeros_like(a); C[1:,bpp:]=a[:-1,:-bpp]
    l,u,c=(x.astype(np.int16) for x in(L,U,C)); pa,pb,pc=abs(u-c),abs(l-c),abs(l+u-2*c)
    P=np.where((pa<=pb)&(pa<=pc),L,np.where(pb<=pc,U,C)); F=[a,a-L,a-U,a-((l+u)//2).astype(np.uint8),a-P]
    cost=np.stack([np.minimum(f,(256-f.astype(np.int16))).sum(1) for f in F]); best=cost.argmin(0); S=np.stack(F)
    out=[raw]+[np.concatenate([k[:,None].astype(np.uint8),S[k,np.arange(len(a))]],1).tobytes() for k in[best]+[np.full(len(a),k) for k in(1,2,4)]]
    size=[len(pack(x,6)) for x in out]; i=size.index(min(size)); return pack(out[i]),i>0

def jpeg(a,q,sub):
    from PIL import Image
    import mozjpeg_lossless_optimization as mj
    b=io.BytesIO(); Image.fromarray(a).save(b,'JPEG',quality=q,subsampling=sub); return mj.optimize(b.getvalue())

def close(a,b):
    """True if two pictures of the same size look the same: no visible shift in any small block, and few pixels off by much."""
    import numpy as np
    d=a.astype(np.int16)-b; d=d.mean(2) if d.ndim==3 else d.astype(float)
    h,w=(x//8*8 for x in d.shape)
    if not h or not w: return False
    blocks=np.sqrt((d[:h,:w]**2).reshape(h//8,8,w//8,8).mean((1,3)))
    return np.quantile(abs(d),.999)<=16 and np.quantile(blocks,.999)<=9

def shades(a):
    """The colours of a picture that has 256 or fewer, and which one each pixel is. Otherwise (None, None)."""
    import numpy as np
    if a.shape[2]==1:
        used=np.flatnonzero(np.bincount(a.ravel(),minlength=256)); at=np.zeros(256,np.uint8); at[used]=np.arange(len(used)); return used,at[a[...,0]]
    v=a[...,0]|a[...,1].astype(np.uint32)<<8|a[...,2].astype(np.uint32)<<16
    if len(np.unique(v.ravel()[::97]))>256: return None,None
    pal,ix=np.unique(v,return_inverse=True); return (pal,ix.reshape(v.shape)) if len(pal)<=256 else(None,None)

def image(o,dpi,mask):
    """Repacks one picture in place."""
    import numpy as np, pikepdf
    from pikepdf import Name,Dictionary,Array
    from PIL import Image
    import mozjpeg_lossless_optimization as mj
    f=o.get('/Filter'); f=list(f) if isinstance(f,Array) else [f] if f is not None else []; f=[str(x) for x in f]
    old=o.read_raw_bytes(); w,h=int(o.Width),int(o.Height); bpc=int(o.get('/BitsPerComponent',1))
    if f in(['/FlateDecode'],['/LZWDecode'],[]):
        raw=o.read_bytes(); row=len(raw)//h
        if len(raw)<h or len(raw)!=row*h: return   # odd length: leave it alone
        if bpc!=8:
            z,p=flate(raw,row,1)
            if len(z)<len(old): put(o,z,p,w,h,bpc,row)
            return
        n=row//w
        if n*w!=row or n not in(1,3,4): return
        a=np.frombuffer(raw,np.uint8).reshape(h,w,n); src=None
    elif f==['/DCTDecode']:
        src=mj.optimize(old); im=Image.open(io.BytesIO(old)); n={'L':1,'RGB':3}.get(im.mode); a=np.asarray(im).reshape(h,w,n) if n and im.size==(w,h) else None
        if a is None or '/DecodeParms' in o: return o.write(src,filter=Name.DCTDecode,decode_parms=o.get('/DecodeParms')) if len(src)<len(old) else None
    else: return
    cs=o.get('/ColorSpace'); indexed=isinstance(cs,Array) and cs[0]==Name.Indexed
    strict=mask or indexed or '/Decode' in o or '/Mask' in o and isinstance(o.Mask,Array) or n==4   # sample values that mean something else must not shift
    gray=a.mean(2) if n==3 else a[...,0]; hist=np.bincount(gray.astype(np.uint8).ravel(),minlength=256); peak=np.convolve(hist,np.ones(9),'same').max()/gray.size
    pal,ix=shades(a) if n<4 else(None,None); few=pal is not None and(n==3 or len(pal)<=48)   # few shades: flat drawings and near black and white scans, which stay exact
    photo=not strict and not few and peak<.3 and min(w,h)>64
    best=(len(old),None); offer=lambda size,do:size<best[0] and (size,do) or best
    if src: best=offer(len(src),lambda:o.write(src,filter=Name.DCTDecode))
    else:   # lossless choices
        x=a
        if n==3 and cs==Name.DeviceRGB and (a[...,0]==a[...,1]).all() and (a[...,1]==a[...,2]).all(): x=a[...,:1]
        index=few and not strict and (n==3 or len(pal)<=16)
        if not index or n==1: z,p=flate(x.tobytes(),w*x.shape[2],x.shape[2]); best=offer(len(z),lambda:(put(o,z,p,w,h,8,w*x.shape[2],x.shape[2]),x.shape[2]!=n and o.__setitem__('/ColorSpace',Name.DeviceGray)))
        if index:
            I=ix.astype(np.uint8); bits=1 if len(pal)<=2 else 2 if len(pal)<=4 else 4 if len(pal)<=16 else 8
            if bits<8:
                k=8//bits; I=np.pad(I,((0,0),(0,-w%k))).reshape(h,-1,k); I=sum(I[...,j].astype(np.uint8)<<(8-bits*(j+1)) for j in range(k)).astype(np.uint8)
            table=b''.join(int(c).to_bytes(4,'little')[:n] for c in pal); z2,p2=flate(I.tobytes(),I.shape[1],1)
            best=offer(len(z2)+len(table),lambda:(put(o,z2,p2,w,h,bits,I.shape[1]),o.__setitem__('/ColorSpace',Array([Name.Indexed,cs,len(pal)-1,pikepdf.String(table)]))))
    if not strict:
        goal=(PHOTO if dpi and dpi>PHOTO*1.1 else None) if photo else TEXT if dpi and dpi>OVER else None; s=a.squeeze()
        if goal and not few:
            nw,nh=(max(1,round(x*goal/dpi)) for x in(w,h)); y=np.asarray(Image.fromarray(s).resize((nw,nh),Image.LANCZOS)); q=jpeg(y,85 if photo else 90,2 if photo else 0)
            if len(q)<best[0]*.8: best=(len(q),lambda:(o.write(q,filter=Name.DCTDecode),setattr(o,'Width',nw),setattr(o,'Height',nh)))
        elif not few and not src:
            for lv in((85,2),(90,0),(93,0)) if photo else((90,0),(93,0)):
                q=jpeg(s,*lv)
                if len(q)<best[0]*.8 and (photo or close(s,np.asarray(Image.open(io.BytesIO(q))))): best=(len(q),lambda q=q:o.write(q,filter=Name.DCTDecode)); break
    if best[1]:
        best[1]()
        if o.get('/BitsPerComponent') is None: o.BitsPerComponent=8

def scan(m,x,o,dpi):
    """A black and white or few-shade scan over 330 dpi becomes 300 dpi in 16 greys, packed without loss. Saves little space, but a 600 dpi page takes a phone 90 MB of memory to draw."""
    import numpy as np, pymupdf, pikepdf
    from PIL import Image
    if o.get('/ImageMask') or '/Mask' in o or '/SMask' in o or int(o.Width)*int(o.Height)<2e6: return False
    if int(o.get('/BitsPerComponent',1))>1 and not(isinstance(o.get('/ColorSpace'),pikepdf.Array) and o.ColorSpace[0]=='/Indexed'): return False
    q=pymupdf.Pixmap(m,x); a=np.frombuffer(q.samples,np.uint8).reshape(q.h,q.w,q.n)
    if q.alpha or q.n not in(1,3) or q.n==3 and max(np.ptp(a[i:i+500].astype(np.int16),axis=2).max() for i in range(0,q.h,500))>3: return False
    w,h=(round(v*TEXT/dpi) for v in(q.w,q.h)); g=np.asarray(Image.fromarray(a[...,0]).resize((w,h),Image.LANCZOS)); v=((g.astype(np.uint16)+8)//17).astype(np.uint8)
    v=np.pad(v,((0,0),(0,w%2))); b=(v[:,::2]<<4|v[:,1::2]).astype(np.uint8); z,p=flate(b.tobytes(),b.shape[1],1)
    if len(z)>len(o.read_raw_bytes())*2+1e5: return False
    for k in('/Decode','/Intent'):
        if k in o: del o[k]
    put(o,z,p,w,h,4,b.shape[1]); o.Width=w; o.Height=h; o.ColorSpace=pikepdf.Name.DeviceGray; return True

def put(o,z,pred,w,h,bits,row,comps=1):
    from pikepdf import Name,Dictionary
    if bits<8 or not pred: comps=1
    o.write(z,filter=Name.FlateDecode,decode_parms=Dictionary(Predictor=15,Colors=comps if row==w*comps else 1,BitsPerComponent=8,Columns=w if row==w*comps else row) if pred else None); o.BitsPerComponent=bits

UNUSED='GPOS GSUB GDEF DSIG name hdmx VDMX LTSH TSIV TSI0 TSI1 TSI2 TSI3 TSI5 MATH kern EBDT EBLC EBSC JSTF BASE PCLT meta FFTM Feat Silf Glat Gloc Sill'.split()
def font(raw):
    """Drops TrueType tables that PDF viewers do not read, and the widths of glyphs that are not in the subset (the PDF has its own widths)."""
    from fontTools.ttLib import TTFont
    import struct
    F=TTFont(io.BytesIO(raw),lazy=True,recalcBBoxes=False,recalcTimestamp=False); R=F.reader; T={k:R[k] for k in R.keys() if k not in UNUSED}
    if not{'glyf','loca','hmtx','hhea','maxp','head'}<=T.keys(): return raw
    n=struct.unpack('>H',T['maxp'][4:6])[0]; long=struct.unpack('>h',T['head'][50:52])[0]; m=struct.unpack('>H',T['hhea'][34:36])[0]
    loca=struct.unpack(f'>{n+1}{"I" if long else "H"}',T['loca'][:(n+1)*(4 if long else 2)]); hm=bytearray(T['hmtx'])
    for g in range(4,min(n,len(hm)//4 if n<=m else m)):
        if g<m-1 and loca[g]==loca[g+1]: hm[g*4:g*4+4]=b'\0\0\0\0'
    T['hmtx']=bytes(hm); keys=sorted(T); k=len(keys); e=int(math.log2(k)); out=struct.pack('>4sHHHH',raw[:4],k,16<<e,e,k*16-(16<<e)); off=12+16*k; body=b''
    for t in keys:
        d=T[t]; pad=d+b'\0'*(-len(d)%4); out+=struct.pack('>4sIII',t.encode('latin1').ljust(4),sum(struct.unpack(f'>{len(pad)//4}I',pad))&0xffffffff,off+len(body),len(d)); body+=pad
    return out+body

def share(d,gone):
    """Points repeated streams, such as a logo stored once per page, at one copy. True if there were any."""
    import pikepdf
    first={}; swap={}
    for o in d.objects:
        if isinstance(o,pikepdf.Stream) and o.get('/Type')!='/ObjStm' and o.objgen not in gone:
            k=hashlib.sha256(o.read_raw_bytes()+b'|'+b'|'.join(str(a).encode()+(str(b.objgen) if b.is_indirect else repr(b)).encode() if isinstance(b,pikepdf.Object) else str(a).encode()+repr(b).encode() for a,b in sorted(o.items()))).digest()
            if k in first: swap[o.objgen]=first[k]
            else: first[k]=o
    def fix(x,depth=0):
        for k in(list(x.keys()) if not isinstance(x,pikepdf.Array) else range(len(x))):
            v=x[k]
            if not isinstance(v,(pikepdf.Dictionary,pikepdf.Stream,pikepdf.Array)): continue
            if v.is_indirect:
                if v.objgen in swap: x[k]=swap[v.objgen]
            elif depth<40: fix(v,depth+1)
    if swap:
        for o in d.objects:
            if isinstance(o,(pikepdf.Dictionary,pikepdf.Stream,pikepdf.Array)): fix(o)
    gone.update((k,v.objgen) for k,v in swap.items()); return bool(swap)

def shrink(path):
    import pikepdf, pymupdf
    pikepdf.settings.set_flate_compression_level(9); path=pathlib.Path(path); before=path.stat().st_size
    if done(path): return path.name,before,before
    dpi={}; m=pymupdf.open(path); pages=len(m)
    for p in m:
        for i in p.get_image_info(xrefs=True):
            t=i['transform']; x,y=math.hypot(t[0],t[1]),math.hypot(t[2],t[3])
            if i['xref'] and x>.5 and y>.5: r=min(i['width']/x,i['height']/y)*72; dpi[i['xref']]=min(r,dpi.get(i['xref'],9e9))
    d=pikepdf.open(path); R=d.Root; masks=set()
    for k in('/StructTreeRoot','/Metadata','/MarkInfo'):
        if k in R: del R[k]
    if '/Names' in R and '/EmbeddedFiles' in R.Names: del R.Names['/EmbeddedFiles']
    for o in d.objects:
        if isinstance(o,(pikepdf.Dictionary,pikepdf.Stream)):
            for k in('/PieceInfo','/Metadata','/Thumb','/StructParents','/StructParent'):
                if k in o: del o[k]
            if '/SMask' in o and isinstance(o.SMask,pikepdf.Stream): masks.add(o.SMask.objgen)
            if '/Mask' in o and isinstance(o.Mask,pikepdf.Stream): masks.add(o.Mask.objgen)
    gone={}; share(d,gone)   # first, so that a picture stored on every page is worked on once
    for a,b in gone.items():
        if a[0] in dpi: dpi[b[0]]=min(dpi[a[0]],dpi.get(b[0],9e9))
        if a in masks: masks.add(b)
    # On the original's object numbers, so before anything is renumbered
    for o in list(d.objects):
        if not isinstance(o,pikepdf.Stream) or o.get('/Type') in('/ObjStm','/XRef') or o.objgen in gone: continue
        if o.get('/Subtype')=='/Image':
            try: scanned=(dpi.get(o.objgen[0]) or 0)>OVER and o.objgen not in masks and scan(m,o.objgen[0],o,dpi[o.objgen[0]]); scanned or image(o,dpi.get(o.objgen[0]),o.objgen in masks or bool(o.get('/ImageMask',False)))
            except Exception as e: print(f'{path.name} picture {o.objgen[0]} left as it was: {e!r}')
            continue
        f=o.get('/Filter')
        if f is not None and f!='/FlateDecode' and not(isinstance(f,pikepdf.Array) and len(f)==1 and f[0]=='/FlateDecode'): continue
        try: raw=new=o.read_bytes()
        except pikepdf.PdfError: continue   # damaged in the NRC's own file: leave it as it is
        if '/Length1' in o and '/Length2' not in o and raw[:4] in(b'\0\1\0\0',b'true'):
            new=font(raw); o.Length1=len(new)
        z=pack(new)
        if new is not raw or len(z)<len(o.read_raw_bytes()): o.write(z,filter=pikepdf.Name.FlateDecode)
    m.close()
    while share(d,gone): pass   # again, because two forms can match once their pictures do
    with tempfile.NamedTemporaryFile(dir=path.parent,suffix='.tmp',delete=False) as t: tmp=pathlib.Path(t.name)
    try:
        d.save(tmp,object_stream_mode=pikepdf.ObjectStreamMode.generate,compress_streams=True,stream_decode_level=pikepdf.StreamDecodeLevel.none); d.close()
        if tmp.stat().st_size>=before: tmp.write_bytes(path.read_bytes())
        with open(tmp,'ab') as f: f.write(MARK)
        with pymupdf.open(tmp) as c: assert len(c)==pages,path
        os.chmod(tmp,0o644); os.replace(tmp,path)
    finally: tmp.unlink(missing_ok=True)
    return path.name,before,path.stat().st_size

if __name__=='__main__':
    check=sys.argv[1]=='--check'; D=pathlib.Path(sys.argv[2 if check else 1]); L=sorted(D.glob('*.pdf'),key=lambda p:-p.stat().st_size)
    if check:
        bad=[p.name for p in L if not done(p)]
        sys.exit('Not shrunk yet, run tools/shrink.py: '+', '.join(bad) if bad else 0)
    if len(sys.argv)>2: L=[D/f'{i}.pdf' for i in sys.argv[2].split(',')]
    with ProcessPoolExecutor(4) as e: R=list(e.map(shrink,L))
    for n,a,b in R:
        if a!=b: print(f'{n:34}{a/1e6:8.2f} MB {b/1e6:8.2f} MB')
    print(f'{len(R)} PDFs, {sum(r[1] for r in R)/1e6:.1f} MB to {sum(r[2] for r in R)/1e6:.1f} MB')
