from lib import *
from mathutils import Vector,Matrix,Euler
bpy.ops.wm.open_mainfile(filepath=S+'/test/a.blend')
b=[o for o in bpy.data.objects if o.type=='MESH'][0]; r=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
H.set_character_skin(D+'skins/old_caucasian_male/old_caucasian_male.mhmat',b,skin_type='ENHANCED_SSS')
A={}
def add(p,t,mt='MAKESKIN'):
    import glob
    f=glob.glob(D+p+'/*.mhclo')[0]
    try: A[p.split('/')[-1]]=H.add_mhclo_asset(f,b,asset_type=t,subdiv_levels=1,material_type=mt)
    except Exception as e: print('FAIL',p,e)
add('eyes/high-poly','Eyes','PROCEDURAL_EYES'); add('eyebrows/eyebrow009','Eyebrows'); add('eyelashes/eyelashes01','Eyelashes'); add('teeth/teeth_base','Teeth')
add('hair/short02','Hair'); add('clothes/rehmanpolanski_moustache_viking','Clothes'); add('clothes/jujube_newsboy_cap','Clothes'); add('clothes/male_casualsuit05','Clothes')
for k,o in A.items(): print(k,len(o.data.polygons),[m.name for m in o.data.materials],[x.name+':'+x.type for x in o.modifiers],o.dimensions)
for m in b.data.materials: print(m.name,[n.bl_idname+'/'+n.name for n in m.node_tree.nodes])
print([x.name+':'+x.type for x in b.modifiers],[k.name for k in b.data.shape_keys.key_blocks][:14])
bpy.ops.wm.save_as_mainfile(filepath=S+'/test/b.blend')
