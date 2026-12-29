"""Adds IAEA LiveChart (ENSDF) ground-state half-lives beside the ICRP-107 values. Usage: ensdf.py CSV nuclides.json DATE"""
import csv,json,sys
J=json.load(open(sys.argv[2])); L={n['n']:n for n in J['nuclides']}; U={'Y':'y','M':'m','H':'h','D':'d'}; k=0
for n in L.values(): n.pop('en',None)
for r in csv.DictReader(open(sys.argv[1])):
    i=f"{r['symbol']}-{int(r['z'])+int(r['n'])}"
    if i not in L or i+'m' in L or i+'n' in L: continue   # isomer pairs can be labelled differently, so skip them
    try: s=float(r['half_life_sec']); v=float(r['half_life'])
    except ValueError: continue
    if r['operator_hl'].strip() not in('','='): continue
    L[i]['en']=[r['half_life']+' '+U.get(r['unit_hl'].strip(),r['unit_hl'].strip()),s]; k+=1
J['ensdf']='IAEA LiveChart of Nuclides (ENSDF), downloaded '+sys.argv[3]
json.dump(J,open(sys.argv[2],'w'),ensure_ascii=False,separators=(',',':')); print(k,'added',{n['en'][0].split()[1] for n in L.values() if 'en' in n},L['Cs-137']['en'],L['Tc-99'].get('en'))
