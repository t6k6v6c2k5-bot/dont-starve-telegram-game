# Крупно перевірити кисть: TS=t python htest.py out.png nm
import sys; OUT_,WHO_=sys.argv[1:3]; sys.argv=['x','/tmp/',"8","420","420"]
SD_=os.environ.get('SD','R') if (os:=__import__('os')) else 0
#studio
exec(open(os.environ.get('FILM','grechka')+'.py').read().split("if __name__=='__main__':")[0])
C=globals().get('C') or Z.C; cam=globals().get('cam') or Z.cam
sc.render.engine='CYCLES'; c=sc.cycles; c.samples=8; c.use_denoising=True; c.max_bounces=3; sc.render.resolution_x=sc.render.resolution_y=420; sc.view_settings.view_transform='AgX'; sc.render.use_persistent_data=True
t=float(os.environ['TS']); h={x.nm:x for x in ALL}[WHO_]; scene(t); C.dof.use_dof=False
for x in (near+list(tagO.values())) if 'near' in globals() else g_wall+g_glass if 'g_wall' in globals() else []: x.visible_camera=False
for x in h.meshes: x.visible_camera=True
p=h.W(h.P['finger3-1.'+SD_].head)
if 'Z' in globals(): l_=bpy.data.lights.new('t','AREA'); l_.size=.6; l_.energy=5; o_=bpy.data.objects.new('t',l_); sc.collection.objects.link(o_); o_.location=p+V((0,-.8,.6)); o_.rotation_euler=(p-o_.location).to_track_quat('-Z','Y').to_euler()
for i,d in enumerate(((0,-.5,.05),(.5,-.1,.05),(-.5,-.1,.05),(0,.38,.33))):
    cam.location=p+V(d); cam.rotation_euler=(p-cam.location).to_track_quat('-Z','Y').to_euler(); C.lens=50; sc.render.filepath=OUT_+'%d.png'%i; bpy.ops.render.render(write_still=True)
l=None
print('F,U,N',[tuple(round(x,2) for x in v) for v in h.frame('R')],'tw',round(h.tw),'flex',round(h.flex))
for f in(2,3): print(f,[tuple(round(x,3) for x in h.P['finger%d-%d.R'%(f,j)].head-h.P['wrist.R'].head) for j in(1,2,3)])
