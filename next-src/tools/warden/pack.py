# pack.py: show/ (loose frames) -> pub/ (one file per character, so a phone only fetches the one it opens)
import json,glob,base64,shutil,os
P=['warden','halla','miro','tall','small','zeku','dovi','guard','courier']
for p in P:
    d={}
    for f in sorted(glob.glob(f'show/f/{p}_*.webp')):d[os.path.basename(f)[len(p)+1:-5]]='data:image/webp;base64,'+base64.b64encode(open(f,'rb').read()).decode()
    json.dump(d,open(f'pub/turn_{p}.json','w'));shutil.copy(f'show/f/{p}_duty_00.webp',f'pub/front_{p}.webp');print(p,len(d))
for f in glob.glob('show/x_*_?.jpg')+glob.glob('show/mf_*.jpg')+['show/data.js']:shutil.copy(f,'pub/')
