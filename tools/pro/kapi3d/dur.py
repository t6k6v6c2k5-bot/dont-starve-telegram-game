import subprocess,numpy as np,glob,sys
d=sys.argv[1];L=open(d+'/lines.txt').read().split('\n')
for p in sorted(glob.glob(d+'/vp/*.mp3')):
    i=int(p[-6:-4]);x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ar','16000','-ac','1','-f','f32le','-'],capture_output=True).stdout,np.float32);a=np.nonzero(abs(x)>.012)[0];print(i,round((a[-1]-a[0])/16000,2),L[i])
