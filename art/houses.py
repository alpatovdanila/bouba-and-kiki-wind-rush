"""Rebuild the frost village with blender -b --factory-startup -P art/houses.py."""
import sys
from pathlib import Path
from math import cos, sin, tau, pi
import bpy

sys.path.insert(0, str(Path(__file__).parent))
sys.dont_write_bytecode = True
from orchard import (Mesh, V, X, Y, Z, O, PROJECT, bake_light, objects, paint, blend,
                     lathe, radial, gate, GILT, LEMON, CREAM, INDIGO)

SNOW = 'fffafa'
ICE = 'b7ebff'
PEACH = 'ff9873'
INK = '44204c'


def window(m, theta, base, trim):
    n = radial(theta)
    side = Y.cross(n)
    p = n*2.28 + Y*1.52
    lathe(m, [(-.23,.69,base),(-.035,.74,trim),(.09,.73,trim),(.145,.664,base),
              (.144,.64,SNOW),(.14,.598,CREAM),(.125,.55,INK),(.095,.516,'ff9618'),
              (.09,.42,'ffdc4c'),(.092,.22,'fff7ae')], 22, p, n)
    for d in [side, Y]:
        m.tube([p+n*.144+d*k for k in (-.58,-.34,0,.34,.58)],
               [.071,.054,.041,.054,.071], trim, 6, n)
    # Snow collects on the brow, leaving the painted lintel visible.
    arc = [p+(side*sin(k*.21)+Y*cos(k*.21))*.711+n*.1 for k in range(-5,6)]
    m.tube(arc, [.019,.084,.093,.132,.11,.14,.15,.123,.093,.076,.018], SNOW, 7, n)
    for s in [-1,1]:
        m.pod(p+side*(s*.635)+n*.149, .055, GILT, 7, 4)


def beanie(m, pigment, trim, bend, tall):
    # Tufted sewn ribs follow the curved roof to a finely rolled crown.
    # The eave curves down in a series of uneven scallops.
    profiles = [
        (2.18,1.98,INK), (2.31,2.4,trim), (2.49,2.65,GILT), (2.56,2.76,LEMON),
        (2.64,2.79,INDIGO), (2.74,2.83,pigment), (2.92,2.80,pigment),
        (3.17,2.68,pigment), (3.44,2.53,pigment), (3.67,2.29,pigment),
        (3.81,2.12,pigment), (3.94,1.96,pigment), (4.11,1.7,pigment),
        (4.32,1.38,pigment), (4.59,1.04,pigment), (4.81,.73,pigment),
        (5.0,.41,pigment), (5.14,.28,trim), (5.18,.27,GILT), (5.29,.21,LEMON),
    ]
    def roof_point(y, r, a):
        t = max(0., (y-2.37)/2.92)
        edge = max(0., 1-abs(y-2.64))*.115*cos(8*a)
        pleat = (1-.019*cos(16*a))
        return (Y*(y+edge+t*t*tall) + radial(a+.24*t*t)*(r*pleat) +
                X*(bend*t*t*t))

    rings = []
    for y,r,tint in profiles:
        row = []
        for j in range(96):
            a = tau*j/96
            c = paint(tint)*(.78+.14*(y-2.56)-.11*cos(16*a))
            if y>=3.44 and y<=3.81:
                c = blend(c, CREAM, .8 if y==3.67 and j%6==3 else .11)
            row.append((roof_point(y,r,a), c))
        rings.append(row)
    m.loft(rings)
    # Thick, rounded drift with an irregular, drooping hem.
    rings = []
    for k in range(10):
        row = []
        for j in range(96):
            a = tau*j/96
            sag = (.13+.14*sin(7*a+.41)+.082*cos(11*a)+.035*sin(16*a))
            y,r,tint = [(3.93-sag,1.88+1.1*sag,'9acbfe'),(3.90-sag,2.06+1.17*sag,ICE),
                        (3.95-sag,2.12+1.18*sag,SNOW),(4.06-sag,1.98+1.24*sag,SNOW),
                        (4.18,1.682,SNOW),(4.32,1.47,SNOW),(4.6,1.114,SNOW),
                        (4.84,.789,SNOW),(5.01,.47,SNOW),(5.115,.27,ICE)][k]
            row.append((roof_point(y,r,a),tint))
        rings.append(row)
    m.loft(rings,cap=False)
    cap = X*bend+Y*(5.32+tall)
    m.pod(cap+Y*.212,.335,GILT,14,9)
    m.pod(cap+Y*.389,(.308,.213,.306),SNOW,12,7)


def chimney(m, side):
    p = X*(1.71*side)-Z*.47
    sections = [(3.5,.328,INK),(3.8,.305,PEACH),(4.04,.305,'e1414d'),(4.09,.308,CREAM),
                (4.25,.305,CREAM),(4.28,.302,'e1414d'), (4.48,.287,'e1414d'),(4.52,.305,CREAM),
                (4.69,.325,CREAM),(4.71,.305,INK),(4.76,.41,INK),(4.81,.429,INDIGO),
                (4.96,.417,INDIGO),(4.99,.471,ICE),(5.09,.457,SNOW),(5.14,.26,SNOW),
                (5.10,.195,ICE),(4.94,.18,INK)]
    lathe(m, sections, 16, p)


def home(name, walls, trim, pigment, bend, tall):
    m = Mesh()
    lathe(m, [(-.16,2.42,INDIGO),(.03,2.45,trim),(.165,2.46,trim),
              (.245,2.45,GILT),(.262,2.44,CREAM),(.37,2.37,CREAM),
              (.41,2.33,walls),(.64,2.34,walls),(1.3,2.31,walls),
              (2,2.21,walls),(2.42,2.16,walls),(2.56,2.18,INK)], 40)
    gate(m)
    for i in range(1,7):
        window(m, i*tau/7, pigment, trim)
    # Tiny brass bells and a dusting of snow over the arched door.
    contour = [X*(.72*sin(k*.19))+Y*(1.27+.72*cos(k*.19))+Z*2.35 for k in range(-7,8)]
    m.tube(contour,[.05+.102*cos(k*.21)**2 for k in range(-7,8)],SNOW,8,Z)
    for side in (-1,1):
        p = X*(side*.88)+Z*2.25+Y*1.58
        m.tube([p,p+Z*.22,p+Z*.28-Y*.09],[.04,.056,.031],INK,7)
        lathe(m,[(-.29,.074,trim),(-.255,.122,INK),(-.21,.117,GILT),(-.15,.095,LEMON),
                 (-.088,.094,CREAM),(-.075,.127,INK),(-.03,.024,trim)],10,p+Z*.27)
    beanie(m, pigment, trim, bend, tall)
    chimney(m,-1 if bend>0 else 1)
    m.finish(name)


if __name__ == '__main__':
    home('BerryHouse', 'ffe394', '843055', 'f63259', .81, .12)
    home('MintHouse', 'ffb39e', '074a7e', '17bdc2', -.68, .68)
    home('PlumHouse', '92eae4', '422275', '874fdc', .14, -.18)
    original = bake_light({name:1.55 for name in objects})
    bpy.ops.export_scene.gltf(filepath=str(PROJECT/'public/houses.glb'), export_format='GLB',
                              export_animations=False, export_yup=True,export_vertex_color='ACTIVE')
    for i,(name,obj) in enumerate(objects.items()):
        obj.location.x = (i-1)*6.8
        layers = obj.data.color_attributes
        raw = layers.new(name='Unlit',type='FLOAT_COLOR',domain='POINT')
        raw.data.foreach_set('color',original[name])
        layers.active_color_index = layers.find('Paint')
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.shading.color_type = 'VERTEX'
                space.overlay.show_overlays = False
                region = space.region_3d
                region.view_perspective = 'ORTHO'
                region.view_location = (0,0,2.9)
                region.view_rotation = V((-.13,1,-.19)).to_track_quat('-Z','Y')
                region.view_distance = 15
    bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT/'art/houses.blend'),compress=True)
