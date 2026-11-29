import sys
ep=sys.argv[1]
h=open('lib_head.html').read(); t=open('lib_tail.html').read(); x=open('lib_extra.js').read(); s=open(f'{ep}/scenes.js').read()
open(f'{ep}/video.html','w').write(h+x+s+t)
