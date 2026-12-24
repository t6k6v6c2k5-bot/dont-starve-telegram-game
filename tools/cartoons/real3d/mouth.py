# Перерахувати тільки рот касирки: MODE=hide|shift TS=… python mouth.py <тека>
import os,sys; O_=sys.argv[1]; sys.argv=['x',O_,'16','720','1280']
exec(open('dovidka.py').read().split("if __name__=='__main__':")[0])
from bpy_extras.object_utils import world_to_camera_view as w2c
render_setup(); te=[o for o in kas.meshes if 'teeth' in o.name][0]; tn=[o for o in kas.meshes if 'tongue' in o.name]; md=os.environ.get('MODE','hide')
if md=='hide': te.hide_render=True
r=sc.render; r.use_border=True; r.use_crop_to_border=True
for t in [float(x) for x in os.environ['TS'].split(',')]:
    scene(t)
    if md=='hide': te.hide_render=True
    c=w2c(sc,cam,kas.W((kas.P['oris05'].head+kas.P['oris01'].head)/2)); w=.13; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=c.x-w,c.x+w,c.y-w*.5,c.y+w*.42
    r.filepath=O_+'%04d.png'%round(t*24); q=time.time(); bpy.ops.render.render(write_still=True)
    print('M',round(t*24),round(r.border_min_x*720),round((1-r.border_max_y)*1280),round(time.time()-q,1),flush=True)
