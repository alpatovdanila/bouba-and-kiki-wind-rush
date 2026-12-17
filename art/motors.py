"""Rebuild the bedroom's wind-up toys with blender -b --factory-startup -P art/motors.py
Add -- --preview for a studio lineup. +X is the nose, Y is up, Z is the axle.
"""
import sys, tempfile
from pathlib import Path
from math import sin, cos, pi, tau
import bpy

sys.path.insert(0, str(Path(__file__).parent))
sys.dont_write_bytecode = True
from orchard import (Mesh as BaseMesh, V, X, Y, Z, O, blender, scene, objects, PROJECT,
                     bake_light, shader, mat, paint)

mat.name = 'Moulded enamel'
shader.inputs['Roughness'].default_value = .33
shader.inputs['Coat Weight'].default_value = .36
shader.inputs['Coat Roughness'].default_value = .22

RED, SCARLET = 'de123f', 'fc3731'
NAVY, INK, RUBBER = '19337c', '222451', '191630'
GOLD, LEMON, CREAM = 'ffac18', 'ffdf4a', 'fff3cc'
AZURE, SEA, AQUA = '2070e8', '0abdb3', '83f1ff'
PEACH, PLUM = 'ff5b36', '752046'

# Pigment is baked with occlusion for the small bevels. Assign the
# underlying material before the bake, so wear and shading do not
# change brass into rubber. Keep all finishes in one draw per moving part.
finishes = {
    RUBBER:(.83,.0,.0), '342942':(.76,.0,.02),
    GOLD:(.245,.72,.24), LEMON:(.273,.47,.28),
    '526181':(.36,.78,.08), 'd0eadf':(.21,.89,.24),
    INK:(.385,.24,.14), AQUA:(.143,.18,.78),
    AZURE:(.226,.19,.63), NAVY:(.254,.26,.56),
}
specs = {tuple(paint(hex)): data for hex, data in finishes.items()}

class Mesh(BaseMesh):
    def finish(self, name):
        super().finish(name)
        geo=objects[name].data
        surface=geo.attributes.new(name='_surface',type='FLOAT_VECTOR',domain='POINT')
        surface.data.foreach_set('vector', [v for c in self.colors
            for v in specs.get(tuple(c),(.314,.042,.56))])

def band(m, p, axis, stops, n=24):
    m.tube([p + axis*t for t, r, c in stops],
           [r for t, r, c in stops], [c for t, r, c in stops], n)

def shape(m, p, along, u, v, profile, segments=3):
    """Variable rounded rectangular sections with separate radii and centres."""
    rings = []
    for t, a, b, r, c, *offset in profile:
        r = min(a*.99, b*.99, r)
        center = p + along*t + (offset[0] if offset else O)
        row = []
        for i in range(4):
            corner = center + u*((a-r)*(1 if i in (0,3) else -1)) + v*((b-r)*(1 if i in (0,1) else -1))
            for j in range(segments+1):
                angle = pi/2*(i+j/segments)
                row.append((corner+r*(cos(angle)*u+sin(angle)*v), c))
        rings.append(row)
    m.loft(rings)

def cushion(m, center, size, r, color):
    a, h, b = [v*.5 for v in size]
    r = min(a*.96, h*.96, b*.96, r)
    shape(m, V(center),Y,Z,X,[
        (d*(h-r+r*cos(t)), b-r*(1-sin(t)), a-r*(1-sin(t)), r*sin(t), color)
        for d in (-1,1) for t in ((.05,.78,pi/2) if d<0 else (pi/2,.78,.05))
    ],2)

def loop(m, p, radius, thickness, color, count=24, n=8):
    rings = []
    for i in range(count):
        u = X*cos(i*tau/count) + Y*sin(i*tau/count)
        rings.append([m.vertex(p + radius*u + thickness*(u*cos(a)+Z*sin(a)),color)
                      for j in range(n) for a in [tau*j/n]])
    for i,row in enumerate(rings):
        m.bridge(row,rings[i-1])

def decal(m, p, normal, radius):
    """Two-tone enamel star badge, inset on a brass coin."""
    u,v = (X,Y) if normal.z else (Z,-Y)
    if u.cross(v).dot(normal)<0: u=-u
    band(m,p,normal,[(0,radius*.98,GOLD),(.04,radius,LEMON),(.07,radius*.9,CREAM),
                     (.072,radius*.83,INK),(.075,radius*.8,NAVY)])
    points = [radius*(.75 if j%2==0 else .35)*(u*cos(a)+v*sin(a))
              for j in range(10) for a in [tau*j/10+pi/2]]
    m.loft([[(p+q+normal*z,c) for q in points] for z,c in [(.072,PEACH),(.11,LEMON)]])

def wheel():
    m = Mesh()
    # One wheelset, with a pivot on the axle for live rotation.
    for d in (-1,1):
        ax = Z*d
        band(m,O,ax,[(0,.15,INK),(.92,.15,INK),(.96,.54,NAVY),(1.01,.60,AZURE),
                     (1.06,.60,INK),(1.08,.54,RUBBER),(1.33,.54,RUBBER),(1.39,.50,NAVY),
                     (1.4,.46,GOLD),(1.42,.43,LEMON),(1.44,.38,PEACH),(1.444,.33,RED)])
        for i in range(6):
            a = tau*i/6
            vec = X*cos(a)+Y*sin(a)
            m.tube([ax*1.445+vec*.12,ax*1.445+vec*.34],.047,SCARLET,6)
        band(m,O,ax,[(1.44,.19,PLUM),(1.48,.174,LEMON),(1.51,.13,GOLD),(1.54,.088,CREAM)],14)
        m.pod(ax*1.47+X*.27,.062,CREAM,8,4)
        loop(m,ax*1.397,.481,.019,RUBBER)
    m.finish('Wheelset')

def key():
    m = Mesh()
    band(m,O,Y,[(-.06,.21,GOLD),(.19,.21,LEMON),(.23,.125,GOLD),(.7,.125,LEMON),(.82,.09,GOLD)])
    for d in (-1,1):
        loop(m,X*(d*.395)+Y*.8,.369,.115,GOLD)
    m.finish('Key')

def cabin(m, x, width, n, c):
    # Contrasting frames, brass step plates and reflective curved glass.
    cushion(m,(x,2.03,0),(width,2,2.48),.17,c)
    cushion(m,(x,1.52,0),(width+.035,.12,2.53),.048,LEMON)
    cushion(m,(x,1.32,0),(width+.05,.06,2.54),.026,CREAM)
    for d in (-1,1):
        for j in range(n):
            p = X*(x+(j-(n-1)/2)*(width-.23)/n)+Y*2.35+Z*(d*1.17)
            w = ((width-.31)/n-.08)/2
            shape(m,p,Z*d,X*d,Y,[
                (0,w,.56,.18,INK),(.124,w,.56,.19,GOLD),(.147,w-.016,.54,.18,LEMON),
                (.16,w-.065,.495,.14,CREAM),(.165,w-.089,.465,.13,INK),
                (.17,w-.105,.454,.12,NAVY),(.19,w-.154,.411,.11,AZURE)
            ])
            for k in (0,1):
                a = p + Z*(d*.203) + X*d*(-.16+.144*k)
                m.tube([a-Y*.134,a+X*d*.154+Y*.29], .025 if k else .06, AQUA,5)
        for h in (-1,1):
            p = X*(x+h*(width/2-.23))+Z*(d*1.32)
            m.tube([p+Y*1.16,p+Y*1.84],.04,LEMON,6)
    roof = [(-.09,1.45,width/2+.24,.22,NAVY),
            (.008,1.51,width/2+.28,.22,INK),(.07,1.51,width/2+.28,.22,GOLD),
            (.12,1.47,width/2+.26,.25,NAVY),(.25,1.34,width/2+.16,.32,AZURE),
            (.36,.94,width/2,.34,AZURE),(.4,.55,width/2-.11,.28,AZURE)]
    shape(m,X*x+Y*3.02,Y,Z,X,roof)

def engine():
    m = Mesh()
    cushion(m,(0,.89,0),(6.1,.38,2.62),.135,NAVY)
    cushion(m,(0,1.04,0),(6.14,.13,2.67),.06,GOLD)
    cabin(m,-1.89,2.09,1,SEA)
    center=Y*1.96
    band(m,center,X,[(-1,.74,PLUM),(-.78,.93,RED),(-.6,.982,SCARLET),
         (1.86,.982,SCARLET),(2,.96,RED),(2.14,.91,PLUM),(2.21,.85,NAVY),
         (2.31,.84,INK),(2.35,.76,AZURE),(2.42,.52,NAVY),(2.44,.32,NAVY)],28)
    for x in (-.59,.66,1.95):
        band(m,center+X*x,X,[(-.086,.976,PLUM),(-.083,1.006,GOLD),
             (.033,1.014,LEMON),(.072,.996,GOLD),(.078,.97,PLUM)],28)
    decal(m,center+X*2.39,X,.6)
    for d in (-1,1):
        ax=Z*d
        band(m,Y*1.23+X*1.57,ax,[(.72,.34,PLUM),(1.24,.34,SCARLET),
             (1.33,.31,RED),(1.34,.22,GOLD),(1.36,.18,LEMON)],16)
        # A long return pipe, valved on either side of the stack.
        m.tube([X*x+Y*y+ax*z for x,y,z in [(-1.03,1.55,1.14),(-.34,1.57,1.18),
            (1,1.59,1.18),(1.3,1.51,1.19),(1.5,1.36,1.17)]],.076,LEMON)
        for x in (-.03,1.27):
            decal(m,X*x+center+ax*.945,ax,.275)
        lamp=Y*1.26+X*2.19+Z*(d*.88)
        band(m,lamp,X,[(0,.228,PLUM),(.22,.22,GOLD),(.32,.204,LEMON),(.38,.154,CREAM)],16)
        m.pod(lamp+X*.375,.148,'ffffee',10,5)
    band(m,X*1.35,Y,[(2.74,.47,NAVY),(2.99,.456,INK),(3.04,.385,GOLD),
            (3.4,.29,NAVY),(3.91,.54,AZURE),(4.03,.582,NAVY),(4.05,.63,GOLD),
            (4.22,.63,LEMON),(4.27,.55,GOLD),(4.27,.43,INK),(4.08,.38,INK)],24)
    band(m,X*.04,Y,[(2.72,.42,PLUM),(2.99,.43,GOLD),(3.03,.4,LEMON),
            (3.1,.36,SEA),(3.34,.34,SEA),(3.39,.22,GOLD),(3.44,.2,LEMON)],16)
    for j in range(16):
        a=tau*(j+.5)/16
        m.pod(center+X*2.365+(Y*cos(a)+Z*sin(a))*.693,.039,LEMON,6,3,shade=0)
    # Scalloped cowcatcher with bright hazard slats.
    shape(m,X*2.72,Y,Z,X,[(-.01,1.27,.35,.15,RED),(.12,1.35,.45,.2,SCARLET),
          (.29,1.35,.45,.2,RED),(.81,1.18,.215,.12,PLUM,-X*.13)],2)
    for j in range(-4,5):
        a = X*3.17 + Y*.23 + Z*(j*.26)
        m.tube([a, a + Y*.57 - X*.37],[.073,.053],LEMON,7)
    m.finish('Comet')
    m=Mesh()
    cushion(m,(0,.89,0),(5.15,.42,2.55),.14,NAVY)
    cabin(m,0,4.76,4,SCARLET)
    for d in (-1,1):
        for x in (-1.68,-.58,.58,1.68):
            m.pod(X*x+Y*1.27+Z*d*1.295,.087,LEMON,8,4)
        # End doors and magnetic coupling pin.
        cushion(m,(2.38*d,2.02,0),(.09,1.66,1.14),.045,GOLD)
        cushion(m,(2.43*d,2.34,0),(.09,.83,.83),.045,INK)
        band(m,Y*.92,X*d,[(2.53,.125,INK),(2.94,.125,RUBBER),(2.99,.136,INK)],10)
    m.finish('Coach')

def roadster(sport):
    m=Mesh()
    base, trim, stripe = (RED,SCARLET,CREAM) if sport else (GOLD,LEMON,SEA)
    # Side elevation lofted through the fenders and dipped nose.
    shape(m,Y*.85,X,Y,Z,[
        (-2.44,.155,.73,.11,NAVY),(-2.39,.31,1.09,.24,base),
        (-2.21,.5,1.27,.34,trim),(-1.57,.58,1.38,.38,trim),
        (-1.14,.52,1.32,.37,trim),(-.23,.46,1.26,.34,base),
        (.76,.43,1.25,.34,trim),(1.42,.52,1.36,.39,trim),
        (1.97,.41,1.28,.34,trim,-Y*.03),(2.33,.31,1.07,.23,base,-Y*.09),
        (2.44,.16,.76,.14,base,-Y*.13)
    ],4)
    shift=-.34 if sport else -.17
    roof = .87 if sport else 1.13
    shape(m,X*shift+Y*1.24,Y,Z,X,[
        (-.22,1.11,1.64,.52,NAVY),(.02,1.14,1.57,.51,base),
        (.093,1.09,1.55,.52,INK),(.207,1.04,1.48,.56,NAVY),
        (roof*.71,.92,1.11,.63,AZURE,-X*.1),
        (roof*.8,.88,.95,.58,AQUA,-X*.11),
        (roof*.83,.895,.97,.56,trim,-X*.11),
        (roof*.93,.78,.85,.59,trim,-X*.11),
        (roof,.53,.73,.46,trim,-X*.11),
    ],5)
    for d in (-1,1):
        ax=Z*d
        m.tube([X*(shift+.07)+ax*1.12+Y*1.26, X*(shift-.1)+ax*.88+Y*(1.24+.88*roof)],.066,base,7)
        m.pod(X*.64+Y*1.48+ax*1.12,(.155,.109,.203),stripe,10,5)
        decal(m,Y*.868+ax*1.23,ax,.35)
        m.pod(X*2.09+ax*.80+Y*1.09,(.17,.102,.244),CREAM,14,7,(Y+.72*X).normalized(),Z)
        m.pod(-X*2.36+ax*.82+Y*.98,(.14,.09,.19),RED,10,5,-X,Z)
        m.tube([V((x,y,d*.217)) for x,y in [(1.08,1.314),(1.43,1.374),
                (1.97,1.229),(2.332,1.069),(2.443,.87)]],(.074,.015),stripe,7,Z)
        if sport:
            cushion(m,(-1.94,1.51,d*.81),(.21,.57,.11),.06,NAVY)
    if sport:
        cushion(m,(-1.95,1.78,0),(.56,.173,2.8),.079,SCARLET)
        for d in (-1,1): cushion(m,(-1.95,1.85,d*1.38),(.62,.27,.112),.047,CREAM)
    cushion(m,(2.39,.69,0),(.18,.28,1.58),.08,NAVY)
    cushion(m,(2.493,.71,0),(.045,.054,1.31),.019,LEMON)
    cushion(m,(2.30,.469,0),(.32,.117,2.01),.05,INK)
    cushion(m,(-2.39,.67,0),(.197,.205,1.98),.081,INK)
    for x in (-1.53,1.48):
        for d in (-1,1):
            band(m,X*x+Y*.544,Z*d,[(.96,.513,INK),(1.01,.542,RUBBER),
                    (1.34,.542,RUBBER),(1.412,.5,INK),(1.424,.425,INK),
                    (1.433,.375,CREAM),(1.445,.332,GOLD),(1.45,.286,NAVY),
                    (1.458,.148,INK),(1.47,.14,CREAM),(1.49,.12,base)],24)
            for z in (1.083,1.204,1.314):
                loop(m,X*x+Y*.544+Z*d*z,.536,.017,RUBBER,24,5)
            for j in range(5):
                ray = X*cos(tau*j/5)+Y*sin(tau*j/5)
                center=X*x+Y*.544+Z*d*1.46
                m.tube([center+ray*.122,center+ray*.301],[.04,.063],GOLD,5)
    m.finish('Sprint' if sport else 'Bumble')

def assemble():
    offsets={'Comet':(3.,0,0),'Coach':(-3.,0,0),'Sprint':(2.84,0,4.15),
             'Bumble':(-2.84,0,4.15),'Key':(1.11,3.39,0)}
    for name,p in offsets.items():
        objects[name].location=V(blender(V(p)))
    wheel=objects['Wheelset']
    for i,x in enumerate([-3-1.6,-3+1.6,3-1.96,3-.16,3+1.64]):
        o=wheel
        if i:
            o=wheel.copy()
            scene.collection.objects.link(o)
        o.location=V(blender(V((x,.54,0))))
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.shading.color_type = 'VERTEX'
                space.overlay.show_overlays = False
                region = space.region_3d
                region.view_perspective = 'ORTHO'
                region.view_location = (0,-1.2,1.8)
                region.view_rotation = V((-.5,1,-.38)).to_track_quat('-Z','Y')
                region.view_distance = 11

def preview():
    scene.render.engine='CYCLES'
    scene.cycles.samples=6
    scene.render.resolution_x=1400
    scene.render.resolution_y=920
    scene.world=bpy.data.worlds.new('Studio sky')
    if not scene.world.node_tree: scene.world.use_nodes = True
    scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.51,.68,.84,1)
    bpy.ops.object.light_add(type='SUN', location=(5,-5,9))
    sun=bpy.context.object
    sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
    sun.data.energy=2.7
    sun.data.color=(1,.84,.59)
    sun.data.angle=.22
    bpy.ops.object.camera_add(location=(13,-30,12))
    cam=bpy.context.object
    cam.rotation_euler=(V((0,-1.55,1.72))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO'
    cam.data.ortho_scale=15.45
    scene.camera=cam
    scene.render.filepath=str(Path(tempfile.gettempdir())/'motors-preview.png')
    bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
    engine()
    wheel()
    key()
    roadster(True)
    roadster(False)
    if '--quick' not in sys.argv:
        bake_light({'Comet':.92,'Coach':.92,'Sprint':.61,'Bumble':.61})
    bpy.ops.export_scene.gltf(filepath=str(PROJECT/'public/motors.glb'),export_format='GLB',
                              export_animations=False, export_yup=True, export_attributes=True,
                              export_vertex_color='ACTIVE')
    assemble()
    bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT/'art/motors.blend'),compress=True)
    if '--preview' in sys.argv: preview()
