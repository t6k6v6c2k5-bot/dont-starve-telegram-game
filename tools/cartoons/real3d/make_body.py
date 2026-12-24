from lib import *
print('data',L.get_user_data()); 
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
mi=T.get_default_macro_info_dict(); print(mi)
mi.update(gender=1.0,age=.93,muscle=.42,weight=.66,height=.5,proportions=.4); mi['race']={'asian':0,'african':0,'caucasian':1}
b=H.create_human(macro_detail_dict=mi)
r=H.add_builtin_rig(b,'default')
print('bones',len(r.data.bones),[x.name for x in r.data.bones][:200])
for f in sorted(os.listdir(D+'targets/faceunits')): T.load_target(b,D+'targets/faceunits/'+f,weight=0,name=f[:-7])
print(b.dimensions,len(b.data.vertices))
bpy.ops.wm.save_as_mainfile(filepath=S+'/test/a.blend')
