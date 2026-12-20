"""Extract unused groundnut examples and chilli view augmentation. Reuse the December partitions."""
from refine_features import CACHE, SOURCES, DATA, verify, encode, np, pq, Image, ImageOps, io

def extra_groundnut():
    file=CACHE/"Groundnutmore.npz"
    if file.exists():return
    old=np.load(CACHE/"Groundnutbase.npz")["rows"]
    existing={(f,int(i)) for f,i,*_ in old}
    pics=[]
    rows=[]
    for name in ("nuts0","nuts1"):
        path=DATA/(name+".parquet")
        verify(path,SOURCES[name]["sha256"])
        start=0
        for batch in pq.ParquetFile(path).iter_batches(24,columns=["image","label"]):
            for i,arr in enumerate(batch.column(0)):
                if (name,start+i) in existing:continue
                im=ImageOps.exif_transpose(Image.open(io.BytesIO(arr.as_py()["bytes"]))).convert("RGB")
                im.thumbnail((1600,1600))
                pics.append(np.asarray(im.resize((224,224))))
                rows.append((name,start+i,batch.column(1)[i].as_py(),"more"))
            start+=len(batch)
        print(name,len(rows),flush=True)
    np.savez(file,pics=np.stack(pics),rows=np.array(rows))

def views():
    for part in ("base","extra"):
        name="Chilli"+part
        pics=np.load(CACHE/(name+".npz"))["pics"]
        dest=name+"mirror"
        np.savez(CACHE/(dest+".npz"),pics=pics[:,:,::-1,:])
        for net in ("mobile","dino"):
            encode(dest,net)

if __name__=="__main__":
    import sys
    if sys.argv[1]=="views":
        views()
    else:
        extra_groundnut()
        for net in ("mobile","dino"):encode("Groundnutmore",net)
