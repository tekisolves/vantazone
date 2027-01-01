# paint turntable frames, cut out, as webp: python3 paint_tt.py stem outdir
import sys,glob,os;os.environ['PK']=os.environ.get('PK','1.05')
sys.argv=[sys.argv[0]]+sys.argv[1:];src_=open('paint_crew.py').read().split("\nif __name__")[0];exec(src_)
from PIL import Image
stem,od=sys.argv[1:3];os.makedirs(od,exist_ok=True)
for f in sorted(glob.glob(stem+'_[0-9][0-9].exr')):
    t='/tmp/_tt%d.jpg'%os.getpid();run(f,t,'sheet',1.02);a=read(f)['Combined'][...,3].astype('f4');a=np.clip((gaussian_filter(a,.5)-.30)/.55,0,1);im=Image.open(t).convert('RGB');im.putalpha(Image.fromarray((a*255).astype('u1')));im.save(od+'/'+os.path.basename(f)[:-4]+'.webp',quality=82,method=5)
