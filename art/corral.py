"""Rebuild Buttercup Acres' poultry yard with Blender in background mode.

blender --factory-startup -b -P art/corral.py
The kit stands on the XZ plane and faces +Z, the approaching camera.
"""
import sys
from pathlib import Path
from math import sin, cos, pi, tau
from random import Random
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from orchard import (Mesh, V, X, Y, Z, O, paint, objects, bpy, bake_light,
                     PROJECT, blender, lathe)
from parcels import board, plate, point
from bedroom import star

HONEY, GOLD, OCHRE = 'f7a932', 'ffd62e', 'bd682d'
CREAM, IVORY, WOOD = 'ffe4ad', 'fff8db', '9c4527'
MINT, TEAL, INK = '58dbbd', '188c95', '442137'
CHERRY, RED, CORAL = 'c41f39', 'f83e44', 'ff6551'
rand = Random(4581)


def egg(m, p, k, tilt, shell):
    a = (Y+X*tilt).normalized()
    lathe(m, [(y*k, r*k, c) for y, r, c in [
        (-.14, .153, HONEY), (.047, .34, CREAM), (.19, .373, shell),
        (.397, .31, shell), (.627, .175, shell), (.695, .04, IVORY)]], 9, p, a)


def nest(m, p, scale):
    for i, d in enumerate([-.46, .49, .04]):
        egg(m, p+scale*(X*d+Z*(.1 if i<2 else -.237)), scale, d*.54,
            [IVORY,'ffde95','fff7ec'][i])
    for i in range(19):
        a = i*tau/19
        d = X*cos(a)+Z*sin(a)
        q = p+scale*(.86*d+Y*rand.uniform(-.061,.12))
        m.tube([q-Z*.19, q+.34*scale*d+Y*.11, q+.5*scale*d+Y*.035],
               [.089,.085,.018],[OCHRE,HONEY,'ffdb6c'],4)


def crest(m,p,k):
    # A glossy enamel beak, rosy cheeks, three lobes on the comb.
    m.pod(p,(k,k*.92,.66*k),IVORY,18,10)
    m.pod(p+k*(Z*.45-Y*.36),(.146*k,.29*k,.15*k),CHERRY,8,4)
    m.tube([p+k*(Z*z-Y*y) for z,y in [(.52,.086),(.72,.152),(.98,.224)]],
           [(.26*k,.124*k),(.206*k,.145*k),(.03*k,.06*k)],[HONEY,GOLD,'f68f2c'],9)
    for d in (-1,1):
        m.pod(p+k*(X*d*.405+Z*.588+Y*.132),(.092*k,.143*k,.073*k),INK,9,5)
        m.pod(p+k*(X*(d*.405-.03)+Z*.659+Y*.19),.036*k,'ffffff',6,3)
        m.pod(p+k*(X*d*.566+Z*.536-Y*.143),(.147*k,.068*k,.045*k),'ff9986',8,4)
    for d in (-1,0,1):
        m.pod(p+k*(X*d*.263+Y*(.992-abs(d)*.113)),
              (.187*k,.332*k,.19*k),RED if not d else CHERRY,9,5,Y+X*d*.577)


def arch():
    m = Mesh()
    for d in (-1,1):
        x=d*7.26
        board(m,point(x,3.71,0),.67,11.44,.78,.15,RED)
        board(m,point(x,.363,0),1.01,2.77,1.04,.18,TEAL)
        board(m,point(x,1.74,0),1.042,.245,1.086,.1,IVORY)
        for y in [2.28,5.02,7.88,9.43]:
            board(m,point(x,y,0),.79,.366,.89,.169,HONEY)
        egg(m,point(x,9.76,0),1.7,-d*.13,IVORY)
        m.tube([point(x,6.51,-.14),point(x,7.01,-.14),
                point(d*6.92,8.03,-.14),point(d*5.31,9.07,-.14)],
               [.164,.21,.23,.17],[WOOD,OCHRE,HONEY,WOOD],7)
        for j in range(4):
            star(m,point(d*(2.315+j*1.11),9.44,.425),.355,Z,IVORY if j%2 else GOLD)
    board(m,point(0,9.44,0),14.7,.92,.78,.17,TEAL)
    board(m,point(0,9.975,0),15.08,.24,.98,.11,IVORY)
    board(m,point(0,8.895,0),14.94,.18,.86,.084,HONEY)
    lathe(m,[(-.29,1.77,CHERRY),(.34,2,RED),(.49,1.958,GOLD),(.58,1.78,'ffe99c'),
             (.6,1.67,HONEY),(.46,1.613,TEAL)],30,Y*9.63,Z)
    crest(m,point(0,9.546,.61),1.49)
    m.finish('HenArch')


def coop(name,base,shade,rim,tile):
    m = Mesh()
    for x in [-2.27,2.27]:
        for z in [-1.77,1.77]:
            board(m,point(x,.37,z),.39,3.56,.41,.068,WOOD)
            board(m,point(x,1.11,z),.47,.286,.48,.082,HONEY)
    board(m,Y*1.49,5.83,.314,4.52,.118,CREAM)
    board(m,Y*3.018,5.136,2.89,3.87,.24,base,steps=2)
    plate(m,point(0,4.3,-1.936),[(-2.51,-.04),(2.51,-.04),(0,1.714)],shade,3.875)
    for d in [-1,1]:
        for j in range(3):
            board(m,point(d*(1.15+j*.56),2.981,1.95),.54,2.65,.147,.049,
                  shade if j%2 else base)
        board(m,point(d*2.503,3.02,1.938),.253,2.778,.27,.078,CREAM)
        # Side windows in gold-framed recessed blue glass.
        n= X*d
        lathe(m,[(0,.87,WOOD),(.167,.886,HONEY),(.249,.817,IVORY),
                 (.25,.676,CREAM),(.198,.667,INK),(.168,.64,'3e6e81')],
              16,point(d*2.55,3.074,0),n)
        for axis in (Y,Z):
            p=point(d*2.784,3.074,0)
            m.tube([p-axis*.751,p+axis*.751],.067,CREAM,6)
        e = point(d*3.217,4.001,0)
        t = point(0,6.17,0)
        u = (t-e).normalized()
        v = (Y+X*d*.674).normalized()
        board(m,e.lerp(t,.5),3.994,.23,5.044,.088,rim,u,v)
        # Curled eaves and staggered rows of scalloped shingles.
        for j in range(3):
            for h in range(6):
                p=e.lerp(t,(j+.51)/3)+Z*(h-2.5)*.84+v*(.157+j*.039)
                board(m,p,1.46,.178,.821,.083,paint(tile)*rand.uniform(.846,1.135),u,v)
                if j==0:
                    m.pod(p-u*.72,(.359,.16,.192),tile,8,4,v,Z)
        board(m,e.lerp(t,.5)+Z*2.498,4.223,.43,.288,.114,IVORY,u,v)
    m.tube([point(0,6.328,z) for z in [-2.68,-2.61,2.56,2.68]],
           [.219,.283,.283,.218],rim,10)
    # Deep round doorway, ladder, perching bar and full egg baskets.
    def doorway(radius,z,c):
        plate(m,point(0,2.778,z),[(-radius,-1.14),(radius,-1.14)] +
              [(radius*cos(j*pi/12),radius*sin(j*pi/12)) for j in range(13)],c,.055)
    doorway(.994,2.023,IVORY)
    doorway(.834,2.098,WOOD)
    doorway(.761,2.166,INK)
    board(m,point(0,1.6,2.363),2.016,.134,.72,.066,HONEY)
    u=(Y*.655-Z).normalized()
    for d in (-1,1):
        m.tube([point(d*.661,0,5.142),point(d*.661,1.64,2.622)],.101,WOOD,7)
        p=point(d*1.822,1.883,2.434)
        board(m,p,1.568,.493,1.077,.14,rim)
        nest(m,p+Y*.28,.632)
    for j in range(7):
        board(m,point(0,.098+.234*j,5.127-.359*j),1.698,.121,.339,.056,
              HONEY if j%2 else CREAM,X,u.cross(X))
    crest(m,point(0,4.607,2.113),.833)
    for d in (-1,1):
        star(m,point(d*1.37,3.82,2.079),.29,Z,GOLD)
    m.finish(name)


def fence():
    m=Mesh()
    for y in (.465,1.095):
        board(m,Y*y,6.011,.218,.193,.067,'ffedc5')
    for d in (-1,1):
        u=point(6,.86*d,0).normalized()
        board(m,point(0,.766,-.16*d),6.039,.137,.106,.045,CREAM,u,Z.cross(u))
    board(m,point(-3,.049,0),.363,3.32,.366,.09,IVORY)
    board(m,point(-3,1.665,0),.511,.288,.53,.116,CHERRY)
    m.pod(point(-3,1.952,0),.198,GOLD,8,4)
    m.finish('HenPen')


def basket():
    m=Mesh()
    lathe(m,[(-.356,.768,WOOD),(.06,.859,WOOD),(.6,1.126,OCHRE),
             (.69,1.086,WOOD),(.708,.921,WOOD)],16)
    for i in range(18):
        a=tau*i/18
        v=X*cos(a)+Z*sin(a)
        m.tube([v*.81-Y*.129,v*1.134+Y*.675],[.112,.144],HONEY if i%2 else OCHRE,5)
    for y,r in [(.23,.992),(.538,1.131)]:
        lathe(m,[(y-.072,r,WOOD),(y,r+.049,HONEY),(y+.072,r,WOOD)],16)
    nest(m,Y*.726,1.17)
    m.finish('EggBasket')


if __name__=='__main__':
    arch()
    coop('Coop',RED,CHERRY,TEAL,MINT)
    coop('CoopGold',HONEY,'ed842a',CHERRY,CORAL)
    fence()
    basket()
    raw=bake_light({k:.81 for k in objects})
    bpy.ops.export_scene.gltf(filepath=str(PROJECT/'public/corral.glb'), export_format='GLB',
                              export_animations=False, export_yup=True,export_vertex_color='ACTIVE')
    for i,(name,obj) in enumerate(objects.items()):
        obj.location = blender(point([0,-6,6,-3,4][i],0,[0,8,8,15,15][i]))
        layers=obj.data.color_attributes
        unlit=layers.new(name='Unlit',type='FLOAT_COLOR',domain='POINT')
        unlit.data.foreach_set('color',raw[name])
        layers.active_color_index=layers.find('Paint')
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.shading.color_type='VERTEX'
                space.overlay.show_overlays=False
                view=space.region_3d
                view.view_location=(0,-6,4)
                view.view_rotation=V((-.14,1,-.28)).to_track_quat('-Z','Y')
                view.view_distance=32
    bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT/'art/corral.blend'),compress=True)
