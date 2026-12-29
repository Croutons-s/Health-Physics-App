import json,sys,radioactivedecay as rd
out=[]
for n in ['Mo-99','Ra-226','U-238','Th-232','Sr-90','Cs-137','Ge-68','Ac-225','Am-241','Pu-241','Ir-192','Lu-177m','Th-228','Cf-252','I-131','Es-254']:
  for t in [1,3600,86400,30*86400,3.2e7,3.2e9,3e12]:
    inv=rd.InventoryHP({n:1.0},'Bq').decay(t,'s').activities('Bq')
    out.append([n,t,{k:float(v) for k,v in inv.items()}])
json.dump(out,open(sys.argv[1],'w'))
