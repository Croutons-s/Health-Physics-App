import json,math,sys
import radioactivedecay as rd
d=rd.DEFAULTDATA
NAMES="Hydrogen Helium Lithium Beryllium Boron Carbon Nitrogen Oxygen Fluorine Neon Sodium Magnesium Aluminum Silicon Phosphorus Sulfur Chlorine Argon Potassium Calcium Scandium Titanium Vanadium Chromium Manganese Iron Cobalt Nickel Copper Zinc Gallium Germanium Arsenic Selenium Bromine Krypton Rubidium Strontium Yttrium Zirconium Niobium Molybdenum Technetium Ruthenium Rhodium Palladium Silver Cadmium Indium Tin Antimony Tellurium Iodine Xenon Cesium Barium Lanthanum Cerium Praseodymium Neodymium Promethium Samarium Europium Gadolinium Terbium Dysprosium Holmium Erbium Thulium Ytterbium Lutetium Hafnium Tantalum Tungsten Rhenium Osmium Iridium Platinum Gold Mercury Thallium Lead Bismuth Polonium Astatine Radon Francium Radium Actinium Thorium Protactinium Uranium Neptunium Plutonium Americium Curium Berkelium Californium Einsteinium Fermium".split()
out=[]
for n in d.nuclides:
    x=rd.Nuclide(n); hl=x.half_life('s')
    if math.isinf(hl): continue
    out.append(dict(n=n,z=int(x.Z),e=NAMES[int(x.Z)-1],hl=x.half_life('readable'),s=float(hl),m=float(x.atomic_mass),
      d=[[p,float(b),m] for p,b,m in zip(x.progeny(),x.branching_fractions(),x.decay_modes())]))
json.dump(dict(source="ICRP Publication 107 (2008), Nuclear Decay Data for Dosimetric Calculations, via radioactivedecay "+rd.__version__,nuclides=out),open(sys.argv[1],'w'),ensure_ascii=False,separators=(',',':'))
print(len(out))
