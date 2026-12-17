"""Rebuild the orchard tractor with blender -b --factory-startup -P art/tractor.py"""
import sys, tempfile
from pathlib import Path
from math import sin, cos, pi, tau
import bpy

sys.path.insert(0,str(Path(__file__).parent))
sys.dont_write_bytecode=True
from motors import (V,X,Y,Z,O,Mesh,scene,PROJECT,objects,blender,bake_light,
                    band,shape,cushion,decal,loop,RED,GOLD,LEMON,CREAM,
                    RUBBER,INK,NAVY,AZURE,AQUA)
from orchard import paint

GRASS,MOSS,LIME='88d91b','138852','b7ed23'
TREAD,STEEL,ALLOY='342942','526181','d0eadf'

def tyres():
    m=Mesh()
    # A single tyre, with a toothed shadow line and cast hub. Runtime
    # scales each wheel, rolling front and rear at different rates.
    band(m,O,Z,[(-.33,.68,RUBBER),(-.32,.82,TREAD),
         (-.26,.89,RUBBER),(-.14,.91,RUBBER),(.16,.91,RUBBER),(.25,.89,TREAD),
         (.31,.81,RUBBER),(.332,.728,TREAD),(.325,.605,RUBBER),(.311,.58,MOSS),
         (.345,.56,LEMON),(.37,.49,GOLD),(.355,.403,LEMON),(.317,.34,GOLD),
         (.31,.24,LEMON),(.345,.2,RED),(.41,.19,RED),(.43,.168,CREAM)],32)
    for j in range(18):
        for d in (-1,1):
            rings=[]
            for h in (0,.032,.27,.325):
                a=tau*(j+.16*d+(.33-h)*1.47)/18
                v=V((cos(a),sin(a),0))
                u=V((-sin(a),cos(a),0))
                row=[]
                for t,r in [(-.096,.85),(.096,.85),(.08,.982),(.062,1),(-.061,1),(-.078,.982)]:
                    c=TREAD if r>.99 else RUBBER
                    row.append((v*(r-.04*(h/.325)**6)+u*t+Z*d*h,c))
                rings.append(row if d<0 else row[::-1])
            m.loft(rings)
    for j in range(6):
        p=V((.28*cos(tau*j/6),.28*sin(tau*j/6),.35))
        band(m,p,Z,[(-.022,.056,STEEL),(.03,.055,ALLOY),(.046,.036,STEEL)],6)
    loop(m,Z*.339,.695,.018,RUBBER,32,6)
    loop(m,Z*.342,.625,.018,TREAD,32,6)
    m.finish('Tyre')

def tractor():
    m=Mesh()
    # Twin running boards and a tapering, rounded green bonnet.
    cushion(m,(-.05,.914,0),(4.33,.56,1.44),.21,INK)
    cushion(m,(.13,1.14,0),(4.24,.295,1.54),.101,MOSS)
    shape(m,V((.5,1.654,0)),X,Y,Z,[
      (-1,.66,.68,.2,MOSS),(-.95,.681,.83,.21,GRASS),(-.83,.68,.851,.21,LIME),
      (.05,.674,.806,.235,GRASS),(1.24,.562,.79,.196,GRASS,-Y*.04),
      (1.494,.53,.74,.19,MOSS,-Y*.051),(1.57,.412,.608,.118,MOSS,-Y*.07)])
    shape(m,V((2.02,1.59,0)),X,Y,Z,[
      (-.06,.486,.64,.19,LEMON),(.055,.465,.615,.15,GOLD),
      (.075,.385,.562,.126,INK),(.079,.332,.505,.108,RUBBER)])
    for j in range(-4,5):cushion(m,(2.111,1.58,j*.106),(.052,.576,.043),.02,STEEL)
    cushion(m,(2.104,1,0),(.46,.305,2.1),.101,STEEL)
    cushion(m,(2.262,.992,0),(.216,.24,1.34),.091,ALLOY)
    for z in (-.484,-.256,0,.256,.484):
        m.tube([V((2.36,.891,z)),V((2.36,1.072,z+.089))],.036,RED)
    for d in (-1,1):
        ax=Z*d
        # Rear wheel arch, rolled edge and two compact running lights.
        path=[]
        for j in range(16):
            a=pi*(.087+j*.83/15)
            center=V((-1.15,.975,0))+ax*1.151
            vec=X*cos(a)+Y*sin(a)
            row=[]
            for w,h,c in [(-.53,1.044,MOSS),(.452,1.044,MOSS),(.51,1.081,GOLD),
                          (.485,1.191,LEMON),(.436,1.206,LIME),(-.418,1.206,GRASS),
                          (-.527,1.189,MOSS)]:
                row.append((center+ax*w+vec*h,c))
            path.append(row if d>0 else row[::-1])
        m.loft(path)
        p=X*1.762+Y*1.958+ax*.683
        band(m,p,X,[(0,.162,MOSS),(.144,.168,GOLD),(.22,.151,LEMON),(.25,.132,CREAM)],16)
        m.pod(p+X*.248,.121,'ffffed',10,5)
        p=X*1.88+Y*1.119+ax*.92
        m.pod(p,.094,RED,10,5)
        for j in range(5):
            x=.967+j*.122
            m.tube([X*x+ax*.789+Y*1.671,X*(x+.097)+ax*.776+Y*1.964],.033,MOSS,6)
        decal(m,X*.416+Y*1.73+ax*.803,ax,.31)
        m.tube([X*x+ax*.842+Y*(1.34-.028*x) for x in (-.17,.23,1.515)],.042,LEMON,6)
        cushion(m,(.246,.797,d*1.011),(.662,.112,.724),.049,STEEL)
        for x in (-.018,.144,.309,.47):cushion(m,(x,.863,d*1.185),(.055,.043,.249),.02,ALLOY)
        # Arched cab suspension, door trim and grip.
        for x in (-1.9,-.382):
            m.tube([X*x+ax*.75+Y*1.68,X*(x+.01)+ax*.804+Y*3.476],.093,MOSS)
        m.tube([V((x,y,d*.834)) for x,y in [(-.58,2.256),(-.53,2.291),(-.53,2.56),(-.58,2.595)]],.039,LEMON)
        m.tube([V((-.347,3.126,d*.72)),V((-.162,3.116,d*1.077)),V((-.148,2.944,d*1.122))],.038,INK)
        cushion(m,(-.188,2.834,d*1.123),(.138,.368,.249),.067,INK)
        cushion(m,(-.268,2.834,d*1.123),(.067,.267,.172),.031,AQUA)
        for j in range(2):
            x=-1.477+j*.26
            m.tube([X*x+Y*2.503+ax*.812,X*(x+.287)+Y*2.984+ax*.832],.048 if j else .088,AQUA,6)
    shape(m,-X*1.122,Y,Z,X,[
        (1.49,.784,.737,.245,MOSS),(1.721,.898,.877,.192,LIME),(1.942,.9,.888,.153,GRASS),
        (2.12,.877,.854,.133,MOSS),(2.151,.872,.845,.138,LEMON),
        (2.204,.832,.821,.159,INK),(2.32,.815,.812,.15,NAVY),
        (2.995,.825,.81,.128,AZURE),(3.25,.84,.826,.138,AQUA),(3.3,.86,.852,.13,INK)])
    shape(m,-X*1.103,Y,Z,X,[
        (3.219,.93,.944,.233,INK),(3.312,1.036,1.018,.268,MOSS),
        (3.419,1.05,1.066,.274,GRASS),(3.476,1.011,1.047,.263,LIME),
        (3.567,.796,.824,.349,GRASS),(3.593,.411,.652,.369,LIME)])
    band(m,-X*1.535+Z*.46,Y,[(3.48,.152,STEEL),(3.642,.186,INK),
        (3.657,.141,RED),(3.767,.142,GOLD),(3.807,.128,LEMON),(3.837,.075,GOLD)],16)
    # Enamel warning lights and rear linkage visible from the chase view.
    for d in (-1,1):
        p=-X*2.027+Y*1.76+Z*1.205*d
        cushion(m,p,(.203,.251,.51),.066,STEEL)
        cushion(m,p-X*.104+Z*.048*d,(.085,.17,.296),.038,RED)
        cushion(m,p-X*.104-Z*.164*d,(.086,.171,.098),.039,LEMON)
        m.tube([-X*2.184+Y*.935+Z*d*.51,-X*2.481+Y*.827+Z*d*.173],.079,STEEL,8)
    band(m,-X*2.471,Y,[(.685,.13,INK),(.879,.155,ALLOY),(.931,.122,STEEL),(.975,.104,GOLD)],12)
    m.tube([V((-1.978,2.411,-.633)),V((-1.978,2.95,-.31))],.059,AQUA,6)
    m.tube([V((-1.978,2.439,-.436)),V((-1.978,2.904,-.156))],.023,AQUA,6)
    band(m,X*.865-Z*.487,Y,[(2,.125,INK),(2.43,.134,STEEL),
        (2.515,.19,INK),(2.878,.19,STEEL),(2.965,.127,INK),(3.144,.12,STEEL)],14)
    m.tube([V((.865,3.069,-.487)),V((.865,3.231,-.487)),V((.798,3.314,-.487)),
            V((.69,3.35,-.487))],.114,INK,10)
    m.finish('OrchardTractor')

if __name__=='__main__':
    tractor()
    tyres()
    bake_light({'OrchardTractor':.694})
    bpy.ops.export_scene.gltf(filepath=str(PROJECT/'public/tractor.glb'),export_format='GLB',
                              export_animations=False, export_yup=True, export_attributes=True,
                              export_vertex_color='ACTIVE')
    tyre=objects['Tyre']
    for j,(x,r,z) in enumerate([(-1.15,1,1.255),(1.435,.637,1.13)]):
        for d in (-1,1):
            o=tyre
            if j or d>0:
                o=tyre.copy()
                scene.collection.objects.link(o)
            o.scale=V((r,r,r))
            o.location=V(blender(V((x,r,d*z))))
            o.rotation_euler.z=pi if d<0 else 0
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space=area.spaces.active
                space.shading.color_type='VERTEX'
                space.overlay.show_overlays=False
                region=space.region_3d
                region.view_perspective='ORTHO'
                region.view_location=(0,0,1.8)
                region.view_rotation=V((-.57,1,-.38)).to_track_quat('-Z','Y')
                region.view_distance=6.9
    bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT/'art/tractor.blend'),compress=True)
    if '--preview' in sys.argv:
        scene.render.engine='CYCLES'
        scene.cycles.samples=6
        scene.render.resolution_x=1024
        scene.render.resolution_y=755
        scene.world=bpy.data.worlds.new('Studio sky')
        if not scene.world.node_tree: scene.world.use_nodes=True
        scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.51,.68,.84,1)
        bpy.ops.object.light_add(type='SUN',location=(5,-5,9))
        sun=bpy.context.object
        sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
        sun.data.energy=2.7
        sun.data.color=(1,.84,.59)
        sun.data.angle=.22
        bpy.ops.object.camera_add(location=(13,-22,9))
        cam=bpy.context.object
        cam.rotation_euler=(V((0,0,1.77))-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.type='ORTHO'
        cam.data.ortho_scale=6.9
        scene.camera=cam
        scene.render.filepath=str(Path(tempfile.gettempdir())/'tractor-preview.png')
        bpy.ops.render.render(write_still=True)
