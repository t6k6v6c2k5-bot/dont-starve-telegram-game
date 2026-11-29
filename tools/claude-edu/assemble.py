import sys,os
ep=sys.argv[1]
h=open('lib_head.html').read(); t=open('lib_tail.html').read(); x=open('lib_extra.js').read(); s=open(f'{ep}/scenes.js').read()
d=open(f'{ep}/doodles.js').read() if os.path.exists(f'{ep}/doodles.js') else ''
open(f'{ep}/video.html','w').write(h+x+d+s+t)
