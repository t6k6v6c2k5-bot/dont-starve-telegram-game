import glob,sys
from PIL import Image
f=sorted(glob.glob(sys.argv[1]+'/*.png')); n=int(sys.argv[3]); w=int(sys.argv[4]); im=[Image.open(x).convert('RGB') for x in f]; h=w*im[0].height//im[0].width; a=Image.new('RGB',(n*w,-(-len(f)//n)*h))
for i,x in enumerate(im): a.paste(x.resize((w,h)),(i%n*w,i//n*h))
a.save(sys.argv[2])
