# Збирає персонажів у cast.blend: S=… python cast.py [did baba santa]
from lib import *
import glob,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from bl_ext.user_default.mpfb.services.faceservice import FaceService as F
V=Vector; M=bpy.data.materials
ud=L.get_user_data(); os.makedirs(ud,exist_ok=True)
for d in os.listdir(D):
    if not os.path.exists(ud+'/'+d): os.symlink(D+d,ud+'/'+d)
SP=dict(
 did=dict(m=dict(gender=1.,age=.93,muscle=.42,weight=.66,height=.5,proportions=.4),skin='old_caucasian_male',brow='eyebrow009',hair='short02',grey=(2.6,4.5),iris=((.16,.22,.24),(.07,.09,.08)),
   wear=['rehmanpolanski_moustache_viking','jujube_newsboy_cap','male_casualsuit05','shoes01'],hat='jujube_newsboy_cap',hatcol='tweed'),
 baba=dict(m=dict(gender=0.,age=.95,muscle=.35,weight=.74,height=.36,proportions=.4),skin='old_caucasian_female',brow='eyebrow005',hair='rehmanpolanski_hair_bun_brown',grey=(2.2,3.0),iris=((.20,.30,.36),(.08,.13,.16)),
   wear=['female_elegantsuit01','shoes04','aethelraed_unraed_cloche_hat','kwnet_at_optical_glasses'],hat='aethelraed_unraed_cloche_hat',hatcol=(.16,.02,.035)),
 kasa=dict(m=dict(gender=0.,age=.74,muscle=.4,weight=.86,height=.45,proportions=.45),skin='middleage_caucasian_female',brow='eyebrow007',hair='rehmanpolanski_hair_bun_brown',grey=None,iris=((.10,.16,.07),(.05,.07,.02)),
   wear=['female_elegantsuit01','spamrakuen_tbm_glasses_frames_01'],hat=None,hatcol=None),
 didh=dict(m=dict(gender=1.,age=.93,muscle=.42,weight=.66,height=.5,proportions=.4),skin='old_caucasian_male',brow='eyebrow009',hair='short02',grey=(2.6,4.5),iris=((.16,.22,.24),(.07,.09,.08)),
   wear=['rehmanpolanski_moustache_viking','male_casualsuit05','shoes01','spamrakuen_sagerfrogs_glasses_01'],hat=None,hatcol=None,tint=('male_casualsuit05',(1.25,.42,.30))),
 hlop=dict(m=dict(gender=1.,age=.52,muscle=.5,weight=.5,height=.56,proportions=.55),skin='young_caucasian_male',brow='eyebrow009',hair='short01',grey=None,iris=((.10,.055,.025),(.04,.022,.01)),
   wear=['male_casualsuit02','shoes02'],hat=None,hatcol=None),
 sus=dict(m=dict(gender=0.,age=.90,muscle=.35,weight=.92,height=.42,proportions=.4),skin='old_caucasian_female',brow='eyebrow005',hair='toigo_curled_under_bob',grey=(1.6,3.0),iris=((.16,.10,.05),(.07,.04,.02)),
   wear=['female_elegantsuit01','shoes04','kwnet_at_optical_glasses'],hat=None,hatcol=None,tint=('female_elegantsuit01',(.95,.30,.62))),
 did2=dict(m=dict(gender=1.,age=.96,muscle=.38,weight=.5,height=.54,proportions=.45),skin='old_caucasian_male',brow='eyebrow008',hair='short02',grey=(2.6,4.5),iris=((.12,.17,.22),(.05,.07,.09)),
   wear=['rehmanpolanski_beard_viking','male_elegantsuit01','shoes01','frankyaye_glasses_library_male','fedora01'],hat='fedora01',hatcol=(.10,.065,.04),tint=('male_elegantsuit01',(1.5,1.05,.70))),
 tato=dict(m=dict(gender=1.,age=.76,muscle=.5,weight=.86,height=.55,proportions=.45),skin='middleage_caucasian_male',brow='eyebrow009',hair='short04',grey=None,iris=((.14,.20,.24),(.06,.08,.10)),
   wear=['male_casualsuit05','shoes02','jujube_newsboy_cap'],hat='jujube_newsboy_cap',hatcol=(.02,.03,.055),tint=('male_casualsuit05',(.45,.75,1.7))),
 prod=dict(m=dict(gender=0.,age=.84,muscle=.4,weight=.86,height=.45,proportions=.42),skin='middleage_caucasian_female',brow='eyebrow007',hair='rehmanpolanski_hair_bun_brown',grey=None,iris=((.10,.16,.07),(.05,.07,.02)),
   wear=['male_casualsuit05','shoes02','aethelraed_unraed_cloche_hat'],hat='aethelraed_unraed_cloche_hat',hatcol=(.05,.13,.07),tint=('male_casualsuit05',(2.6,.55,.42))),
 mykola=dict(m=dict(gender=1.,age=.95,muscle=.4,weight=.95,height=.56,proportions=.45),skin='old_caucasian_male',brow='eyebrow008',hair='short02',grey=(2.8,4.6),iris=((.14,.24,.34),(.05,.09,.13)),
   wear=['rehmanpolanski_beard_viking','male_casualsuit05','shoes02','joepal_xmas_cap'],hat='joepal_xmas_cap',hatcol=None,tint=('male_casualsuit05',(2.3,.22,.20))),
 elf=dict(m=dict(gender=1.,age=.46,muscle=.42,weight=.42,height=.44,proportions=.55),skin='young_caucasian_male',brow='eyebrow009',hair='short04',grey=None,iris=((.08,.20,.07),(.03,.07,.02)),
   wear=['male_casualsuit05','shoes02','joepal_xmas_cap'],hat='joepal_xmas_cap',hatcol=None,tint=('male_casualsuit05',(.30,1.35,.34))),
 pol=dict(m=dict(gender=1.,age=.70,muscle=.6,weight=.72,height=.58,proportions=.5),skin='middleage_caucasian_male',brow='eyebrow009',hair='short04',grey=None,iris=((.10,.055,.025),(.04,.022,.01)),
   wear=['male_casualsuit05','shoes02','aethelraed_unraed_cloche_hat'],hat='aethelraed_unraed_cloche_hat',hatcol=(.012,.014,.022),tint=('male_casualsuit05',(1.75,2.35,.16))),
 lik1=dict(m=dict(gender=0.,age=.74,muscle=.4,weight=.86,height=.45,proportions=.45),skin='middleage_caucasian_female',brow='eyebrow007',hair='rehmanpolanski_hair_bun_brown',grey=None,iris=((.10,.16,.07),(.05,.07,.02)),
   wear=['female_elegantsuit01','spamrakuen_tbm_glasses_frames_01'],hat=None,hatcol=None,tint=('female_elegantsuit01',(3.2,3.25,3.3))),
 lik2=dict(m=dict(gender=1.,age=.90,muscle=.4,weight=.8,height=.5,proportions=.45),skin='old_caucasian_male',brow='eyebrow008',hair='short02',grey=(2.2,4.0),iris=((.12,.17,.22),(.05,.07,.09)),
   wear=['rehmanpolanski_moustache_viking','male_elegantsuit01','frankyaye_glasses_library_male'],hat=None,hatcol=None,tint=('male_elegantsuit01',(4.6,4.65,4.7))),
 lik3=dict(m=dict(gender=0.,age=.90,muscle=.35,weight=.92,height=.42,proportions=.4),skin='old_caucasian_female',brow='eyebrow005',hair='rehmanpolanski_hair_bun_brown',grey=(2.2,3.0),iris=((.16,.10,.05),(.07,.04,.02)),
   wear=['female_elegantsuit01','kwnet_at_optical_glasses'],hat=None,hatcol=None,tint=('female_elegantsuit01',(3.2,3.25,3.3))),
 serg=dict(m=dict(gender=1.,age=.82,muscle=.45,weight=.98,height=.50,proportions=.42),skin='middleage_caucasian_male',brow='eyebrow008',hair='short04',grey=None,iris=((.12,.18,.24),(.05,.07,.10)),
   wear=['male_casualsuit05','shoes02','rehmanpolanski_moustache_viking','aethelraed_unraed_cloche_hat'],hat='aethelraed_unraed_cloche_hat',hatcol=(.012,.014,.022),tint=('male_casualsuit05',(1.75,2.35,.16))),
 vod=dict(m=dict(gender=1.,age=.62,muscle=.42,weight=.46,height=.60,proportions=.5),skin='young_caucasian_male2',brow='eyebrow010',hair='cortu_short_messy_hair',grey=None,iris=((.10,.16,.07),(.05,.07,.02)),
   wear=['male_casualsuit05','shoes02'],hat=None,hatcol=None,tint=('male_casualsuit05',(1.55,1.0,.55))),
 santa=dict(m=dict(gender=1.,age=.80,muscle=.45,weight=1.0,height=.56,proportions=.45),skin='middleage_caucasian_male',brow='eyebrow008',hair='short04',grey=None,iris=((.13,.07,.03),(.05,.03,.015)),
   wear=['male_casualsuit01','shoes02','joepal_xmas_cap'],hat='joepal_xmas_cap',hatcol=None))
def pixels(o,fn):
    for m in o.data.materials:
        for q in m.node_tree.nodes:
            if q.bl_idname=='ShaderNodeTexImage' and q.image and 'diffuse' in q.name:
                im=q.image=q.image.copy(); a=np.empty(len(im.pixels),'f'); im.pixels.foreach_get(a); a=a.reshape(-1,4); fn(a); im.pixels.foreach_set(a.ravel()); im.update(); im.pack()
def grey(gain):
    def f(a):
        l=np.clip((a[:,:3]@np.array((.3,.6,.1),'f'))*gain+.06,0,.93)
        for i,t in enumerate((1,.98,.95)): a[:,i]=l*t
    return f
def cloth(name,col):
    m=M.new(name); m.use_nodes=True; t=m.node_tree; N=t.nodes; p=N['Principled BSDF']; tx=N.new('ShaderNodeTexCoord'); ns=N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=900; t.links.new(tx.outputs['Object'],ns.inputs['Vector'])
    cr=N.new('ShaderNodeValToRGB'); e=cr.color_ramp.elements
    if col=='tweed':
        ck=N.new('ShaderNodeTexWave'); ck.inputs['Scale'].default_value=60; ck.inputs['Distortion'].default_value=3; ck.inputs['Detail Scale'].default_value=20; t.links.new(tx.outputs['Object'],ck.inputs['Vector']); mx=N.new('ShaderNodeMath'); mx.operation='MULTIPLY'; t.links.new(ns.outputs[0],mx.inputs[0]); t.links.new(ck.outputs[1],mx.inputs[1]); t.links.new(mx.outputs[0],cr.inputs[0]); e[0].color=(.018,.017,.017,1); e[1].color=(.13,.115,.10,1); e[1].position=.6
    else: t.links.new(ns.outputs[0],cr.inputs[0]); e[0].color=tuple(c*.55 for c in col)+(1,); e[1].color=tuple(c*1.3 for c in col)+(1,)
    t.links.new(cr.outputs[0],p.inputs['Base Color']); p.inputs['Roughness'].default_value=.95; p.inputs['Sheen Weight'].default_value=.35; bu=N.new('ShaderNodeBump'); bu.inputs['Distance'].default_value=.0006; t.links.new(ns.outputs[0],bu.inputs['Height']); t.links.new(bu.outputs[0],p.inputs['Normal']); return m
def build(nm):
    s=SP[nm]; mi=T.get_default_macro_info_dict(); mi.update(s['m']); mi['race']={'asian':0,'african':0,'caucasian':1}
    before=set(bpy.data.objects); b=H.create_human(macro_detail_dict=mi); b.name=nm+'.body'; r=H.add_builtin_rig(b,'default'); r.name=nm
    fd=D+'targets/faceunits/'
    for f in sorted(os.listdir(fd)): T.load_target(b,fd+f,weight=0,name=f[:-7])
    H.set_character_skin(D+'skins/%s/%s.mhmat'%(s['skin'],s['skin']),b,skin_type='ENHANCED_SSS')
    A={}
    def add(p,t,mt='MAKESKIN'): A[p.split('/')[-1]]=o=H.add_mhclo_asset(glob.glob(D+p+'/*.mhclo')[0],b,asset_type=t,subdiv_levels=1,material_type=mt); o.name=nm+'.'+p.split('/')[-1]; return o
    e=add('eyes/high-poly','Eyes','PROCEDURAL_EYES'); br=add('eyebrows/'+s['brow'],'Eyebrows'); add('eyelashes/eyelashes01','Eyelashes'); te=add('teeth/teeth_base','Teeth'); add(glob.glob(D+'tongue/*')[0][len(D):],'Tongue'); ha=add('hair/'+s['hair'],'Hair')
    for w in s['wear']: add('clothes/'+w,'Clothes')
    g=[m for m in b.data.materials][0].node_tree.nodes
    g=[n for n in g if n.bl_idname=='ShaderNodeGroup'][0].inputs
    for k,v in {'Pore strength':.45,'Pore scale':1500,'Roughness':.5,'SSS strength':.07,'Contrast':.12,'Brightness':-.04,'colorMixIn':(.62,.50,.44,1),'colorMixInStrength':.22}.items():
        for m in b.data.materials:
            for n in m.node_tree.nodes:
                if n.bl_idname=='ShaderNodeGroup' and k in n.inputs: n.inputs[k].default_value=v
    for v in te.data.vertices: v.co.y+=.0045 if nm=='kasa' else 0
    for m in te.data.materials:
        for q in list(m.node_tree.nodes):
            if q.bl_idname=='ShaderNodeBsdfPrincipled':
                l=q.inputs['Base Color'].links
                if l: m.node_tree.links.new(l[0].from_socket,q.inputs['Emission Color']); q.inputs['Emission Strength'].default_value=.28
    y=e.data.materials[0].node_tree.nodes['EnhancedEye'].inputs; a,c=s['iris']
    y['IrisMajorColor'].default_value=a+(1,); y['IrisMinorColor'].default_value=c+(1,); y['IrisSection4Color'].default_value=(.02,.025,.03,1); y['EyeWhiteColor'].default_value=(.80,.74,.70,1); y['PupilSize'].default_value=.36
    if s['grey']:
        pixels(ha,grey(s['grey'][0])); pixels(br,grey(s['grey'][1]))
        if nm in('did2','mykola'): pixels(A['rehmanpolanski_beard_viking'],grey(1.7))
        if nm in('did','didh','lik2'): pixels(A['rehmanpolanski_moustache_viking'],grey(1.7))
    if s.get('tint'):
        def tn(a,m=s['tint'][1]):
            g=a[:,:3].mean(1); k=(a[:,2]<a[:,0]*1.12) if 'suit05' in s['tint'][0] else (g<.30) if 'male_elegant' in s['tint'][0] and nm=='did2' else np.ones(len(a),bool)
            if nm=='did2': n_=len(a); g=g.copy(); g[:int(n_*.53)]*=.72   # штани темніші за піджак, сорочка біла   # джинси лишити синіми
            if nm[:3]=='lik': g=.20+g*.12 if nm!='lik2' else np.clip(.19+g*.10,0,.29)   # білий халат
            for i in range(3): a[k,i]=np.clip(g[k]*m[i]*1.15,0,1)
        pixels(A[s['tint'][0]],tn)
    if nm=='hlop':   # футболка без емблеми
        def nl(a): q=a.reshape(2048,2048,4); y0,y1,x0,x1=2048-int(163/700*2048),2048-int(74/700*2048),int(349/700*2048),int(437/700*2048); d=y1-y0; q[y0:y1,x0:x1]=q[y0-d:y1-d,x0:x1].copy()
        pixels(A['male_casualsuit02'],nl)
    if nm=='kasa':
        def pl(a): g=a[:,:3].mean(1); a[:,0]=.10+g*.12; a[:,1]=.34+g*.30; a[:,2]=.37+g*.30
        pixels(A['female_elegantsuit01'],pl)
    if nm=='baba':
        def sw(a): r=a[:,0].copy(); a[:,0]=a[:,1]*.9+.02; a[:,1]=r*.55+a[:,1]*.4; a[:,2]=r*.9+.05
        pixels(A['female_elegantsuit01'],sw)
    n=0
    if s['hat']:
        cap=A[s['hat']]
        if s['hatcol']: cap.data.materials.clear(); cap.data.materials.append(cloth(nm+'.hat',s['hatcol']))
        # волосся підтиснути під шапку
        bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); ce=cap.evaluated_get(dg); cv=[ce.matrix_world@v.co for v in ce.data.vertices]; bv=BVHTree.FromPolygons(cv,[tuple(q.vertices) for q in ce.data.polygons]); zc=min(v.z for v in cv); cc=sum(cv,V())/len(cv); hp=r.data.bones['head'].tail_local
        o0=V((0,cc.y,(max(v.z for v in cv)+zc)/2-.07)) if s['hat']!='jujube_newsboy_cap' else V((0,cc.y,zc-.05)); iw=ha.matrix_world.inverted(); n=0
        for v in ha.data.vertices:
            q=ha.matrix_world@v.co; d=q-o0; ln=d.length; d.normalize(); hit=bv.ray_cast(o0,d)
            if hit[0] and ln>hit[3]-.004: v.co=iw@(o0+d*(hit[3]-.004-.25*min(.02,max(0,ln-hit[3])))); n+=1
    F.interpolate_targets(b)
    for o in [r]+[o for o in bpy.data.objects if o not in before]:
        for x in getattr(o,'modifiers',[]):
            if x.type=='SUBSURF': x.levels=0; x.render_levels=2
    sb=b.modifiers.new('sub','SUBSURF'); sb.levels=0; sb.render_levels=1
    print('CAST',nm,'hair tucked',n,'keys',{o.name:len(o.data.shape_keys.key_blocks) for o in A.values() if o.data.shape_keys})
if __name__=='__main__':
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for i,nm in enumerate(sys.argv[1:] or ('did','baba','santa')): build(nm); bpy.data.objects[nm].location.x=i*.75
    bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=S+'/test/%s.blend'%os.environ.get('OUT','cast'))
