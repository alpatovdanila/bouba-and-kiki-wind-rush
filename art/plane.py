"""Rebuild the Wind Rush biplane with blender -b --factory-startup -P art/plane.py.

The flight axis is +X, the span is Z, the pilot sits above the origin on Y.
The propeller exports separately so the flyby can spin it around its local X.
"""
import sys
from pathlib import Path
from math import cos, sin, tau

sys.path.insert(0, str(Path(__file__).resolve().parent))
from orchard import (bpy, Mesh, PROJECT, V, X, Y, Z, O, GILT, LEMON, CREAM, BLUE,
                     TEAL, INDIGO, CEDAR, paint, lathe, mat, shader)

CORAL = 'ff3732'
CHERRY = 'd91934'
SCARLET = 'ff623d'
WINE = '92233d'
INK = '36264b'
RUBBER = '312b43'
LEATHER = '734037'
GLASS = '5ae5f9'
SKY = '15afdc'
MINT = '62f4cf'
HUB = V((2.12, .03, 0))


def fuselage(m):
    # Ring profiles in axial order, with a warmer upper surface and a
    # lacquered red belly. The sockets at either end taper into brass bands.
    rings = []
    for x, y, h, w, c in [
        (-3.13,.14,.075,.05,WINE), (-3.06,.14,.15,.13,CHERRY),
        (-2.85,.14,.175,.16,CORAL), (-2.47,.125,.23,.22,CORAL),
        (-2.19,.11,.286,.28,CHERRY), (-2.13,.11,.303,.3,CREAM),
        (-2.04,.105,.326,.322,CREAM), (-1.985,.105,.34,.334,CHERRY),
        (-1.64,.09,.43,.446,CORAL), (-1.17,.063,.563,.569,SCARLET),
        (-.53,.031,.708,.696,CORAL), (.05,.01,.79,.78,CORAL),
        (.61,0,.81,.801,CORAL), (.98,0,.787,.783,SCARLET),
        (1.22,.025,.72,.72,CHERRY), (1.46,.03,.69,.69,WINE),
    ]:
        rows = []
        for i in range(32):
            a = tau*i/32
            rows.append((V((x,y+h*cos(a),w*sin(a))), paint(c)*(.87+.16*cos(a))))
        rings.append(rows)
    m.loft(rings)
    lathe(m,[(1.19,.73,WINE),(1.205,.784,GILT),(1.24,.806,LEMON),
             (1.32,.82,CREAM),(1.36,.826,CHERRY),(1.46,.831,SCARLET),
             (1.62,.819,CORAL),(1.73,.78,CHERRY),(1.815,.716,GILT),
             (1.856,.632,LEMON),(1.861,.558,CREAM),(1.82,.515,WINE),
             (1.789,.476,INK),(1.788,.297,INDIGO),(1.91,.263,BLUE),
             (2.024,.213,GILT),(2.12,.148,LEMON)],36,Y*.03,X)
    for i in range(12):
        a = tau*i/12
        axis = Y*cos(a)+Z*sin(a)
        m.pod(X*1.829 + Y*.03 + axis*.674,.032,CREAM,7,4)
        m.tube([X*1.804+Y*.03+axis*.29,X*1.808+Y*.03+axis*.49],
               [.033,.026],'635575',6)
    for side in (-1,1):
        out = Z*side
        # Swept cream pinstripes, and a raised roundel on each cheek.
        path = [V((x,y,z*side)) for x,y,z in [
            (-2.78,.16,.17),(-2.31,.153,.253),(-1.84,.13,.387),
            (-1.45,.086,.513),(-1.17,.035,.568),(-.83,-.015,.643),(-.69,-.028,.667)]]
        m.tube(path,[(h,.026) for h in [.016,.049,.072,.089,.092,.082,.084]],CREAM,8,Y)
        p = X*(-.42)+Z*(.71*side)
        lathe(m,[(-.09,.33,WINE),(-.034,.353,GILT),(.021,.337,LEMON),
                 (.03,.291,CREAM),(.036,.265,BLUE),(.046,.185,SKY)],22,p,out)
        origin = p + out*.061
        m.tube([origin-X*.079+Y*.148,origin+X*.091,origin-X*.079-Y*.148],
               [.044,.056,.044],CREAM,7,out)
        for i in range(3):
            x = .78 + i*.12
            m.pod(X*x + Y*.20 + out*(.775-i*.013),(.032,.096,.027),WINE,8,4)


def wing(m, x, y, span, chord, thickness, tail=False):
    # Convex leading edge, gentle camber and a thin folded trailing seam.
    profile = [(1,0),(.953,.46),(.805,.809),(.55,1),(.12,.95),
               (-.30,.72),(-.75,.39),(-.98,.17),(-1,0),(-.88,-.2),
               (-.41,-.49),(.13,-.69),(.64,-.74),(.89,-.521)]
    stations = [(0,1,CORAL),(.21,.98,SCARLET),(.46,.953,CORAL),(.64,.927,CORAL),
                (.75,.92,CHERRY),(.758,.918,CREAM),(.795,.915,CREAM),
                (.802,.912,CORAL),(.844,.90,CORAL),(.855,.888,LEMON),
                (.92,.841,LEMON),(.957,.73,GILT),(.985,.50,GILT),
                (.997,.31,LEMON),(1,.08,LEMON)]
    rows = []
    for side, samples in [(-1,stations[:0:-1]),(1,stations)]:
        for t, w, tint in samples:
            p = V((x-.14*t*t,y+(.055 if tail else .135)*t*t,span*t*side))
            row = []
            for u, v in profile:
                c = paint(tint)*(.94+.105*v)
                if u>.95 and t<.755:
                    c = paint(SCARLET)
                row.append((p+X*(chord*w*u)+Y*(thickness*w*v),c))
            rows.append(row)
    m.loft(rows)


def airframe(m):
    wing(m,.37,-.37,3.38,.735,.134)
    wing(m,1.015,1.078,3.71,.772,.141)
    wing(m,-2.445,.164,1.43,.492,.095,True)
    m.tube([V((x,y,0)) for x,y in [(-2.54,.21),(-2.56,.36),(-2.614,.622),
           (-2.654,.74),(-2.67,.8),(-2.69,.872),(-2.715,1.04),(-2.735,1.105)]],
           [(.5,.086),(.46,.078),(.382,.073),(.336,.068),(.32,.058),(.299,.05),
            (.224,.043),(.092,.025)],
           [CHERRY,CORAL,SCARLET,CREAM,CREAM,CORAL,LEMON,GILT],16)
    for side in (-1,1):
        # The two main struts rake forward. Thin diagonal flying wires sit
        # inside each bay, behind the broad lacquered yellow posts.
        for a,b in [(-.03,.54),(.773,1.386)]:
            lo,hi = V((a,-.27,2.52*side)),V((b,1.16,2.76*side))
            m.tube([lo.lerp(hi,u) for u in [0,.064,.109,.89,.953,1]],
                   [.108,.11,.079,.076,.114,.11],[BLUE,TEAL,GILT,LEMON,TEAL,BLUE],9)
        m.tube([V((-.04,-.26,2.53*side)),V((1.36,1.16,2.74*side))],.019,CREAM,6)
        m.tube([V((.28,-.262,2.45*side)),V((1.01,1.06,.75*side))],.016,CREAM,6)
        for dx in (0,.6):
            m.tube([V((.2+dx,.51,.445*side)),V((.584+dx,1.07,.872*side))],
                   [.065,.049],GILT,8)
        # A tiny navigation lamp on each wingtip.
        m.pod(V((.985,1.228,side*3.68)),(.115,.062,.1),MINT if side>0 else CHERRY,10,5)
        wheel = V((.727,-1.052,.759*side))
        for x in (-.11,1.089):
            m.tube([V((x,-.449,.29*side)),wheel],[.075,.064],BLUE,8)
        lathe(m,[(-.127,.096,GILT),(-.128,.223,INK),(-.098,.298,RUBBER),
                 (-.048,.323,INK),(.048,.323,INK),(.098,.298,RUBBER),
                 (.128,.227,INK),(.128,.201,CREAM),(.131,.167,CORAL),
                 (.139,.124,CHERRY),(.153,.096,GILT),(.175,.047,LEMON)],22,wheel,Z*side)
    m.tube([V((-2.48,-.01,0)),V((-2.696,-.269,0)),V((-2.852,-.306,0))],
           [.064,.049,.042],GILT,8)
    m.pod(V((-2.856,-.323,0)),(.133,.125,.075),INK,12,6)


def pilot(m):
    # Leather cockpit coaming surrounds the pilot's seat.
    m.pod(V((-.665,.612,0)),(.72,.124,.515),WINE,24,7)
    m.tube([V((-.665+.679*cos(i*tau/32),.646+.108*cos(i*tau/32),.469*sin(i*tau/32)))
            for i in range(33)],.065,CEDAR,9,Y)
    p = V((-.753,1.392,0))
    m.pod(V((-.705,.859,0)),(.353,.382,.364),'ef8c31',16,9)
    for k in (0,1):
        # Two twisting silk ribbons stream back from a knotted blue scarf.
        ribbon = [V((x,y-.145*k,z+.104*k)) for x,y,z in [
            (-1.026,1.097,-.085),(-1.22,1.137,-.111),(-1.423,1.246,-.147),
            (-1.583,1.357,-.12),(-1.712,1.419,-.091),(-1.827,1.433,-.05),
            (-1.977,1.406,.005),(-2.143,1.355,.041),(-2.304,1.35,.04),
            (-2.41,1.384,.024),(-2.49,1.466,.02),(-2.552,1.56,.022)]]
        if k:
            ribbon = ribbon[:-3]
        widths = [(.085,.044) for _ in ribbon[:-2]]+[(.073,.043),(.022,.016)]
        m.tube(ribbon,widths,SKY if k else TEAL,8,Y)
    m.pod(V((-.725,1.039,0)),(.404,.134,.401),SKY,18,6)
    m.pod(p,(.464,.439,.454),'ffba39',24,15)
    # The helmet curves up at the front to let the goggles sit proud.
    rings = []
    for t, r, tint in [(0,.471,LEATHER),(.035,.501,CEDAR),(.079,.503,'a65032'),
                       (.112,.491,LEATHER),(.265,.498,LEATHER),(.45,.5,LEATHER),
                       (.58,.5,LEATHER),(.73,.499,'864931'),(.87,.499,CEDAR),(1,.499,CEDAR)]:
        ring = []
        for i in range(32):
            a = i*tau/32
            elevation = (-.24+.52*sin(a))*(1-t) + t*1.567
            d = V((sin(a)*cos(elevation),sin(elevation),cos(a)*cos(elevation)))
            ring.append((p + d*r,tint))
        rings.append(ring)
    m.loft(rings,cap=False)
    for side in (-1,1):
        out = Z*side
        lathe(m,[(0,.163,LEATHER),(.061,.173,INK),(.089,.146,GILT),(.112,.101,LEMON)],
              15,p-X*.105-Y*.074+out*.426,out)
        n = (X+out*.655+Y*.155).normalized()
        eye = p + n*.402
        lathe(m,[(-.027,.192,LEATHER),(.018,.213,INK),(.082,.209,GILT),(.11,.194,LEMON),
                 (.119,.169,BLUE),(.123,.153,GLASS),(.142,.116,CREAM)],
              20,eye,n)
        m.pod(eye+n*.149,(.098,.041,.087),INK,13,7,n,Y)
        m.pod(eye+n*.183+Y*.038+out*.018,.032,CREAM,8,4)
        m.pod(p+X*.278+out*.299-Y*.129,(.068,.042,.076),'ff6954',9,5)
    m.tube([p+V((.437,-.116+.068*(i/4)**2,i*.027)) for i in range(-4,5)],
           .021,INK,7,Y)


def rotor(m):
    # Lightly cambered, broad paddles with striped tips.
    for k in range(3):
        a = tau*k/3
        d = Y*cos(a)+Z*sin(a)
        bend = X.cross(d)
        path = [(r,u) for r,u in [(.109,0),(.28,.019),(.53,.047),(.812,.016),(.899,-.01),
                (.92,-.024),(1,-.052),(1.09,-.089),(1.143,-.115),(1.158,-.124)]]
        m.tube([d*r+bend*u for r,u in path],[(w,.054) for w in
                [.097,.089,.135,.173,.166,.16,.149,.121,.073,.018]],
               [GILT,INDIGO,BLUE,INDIGO,INDIGO,LEMON,LEMON,GILT,CREAM,CREAM],12,
               (bend+X*.17).normalized())
    lathe(m,[(-.159,.162,BLUE),(-.102,.282,GILT),(.097,.307,LEMON),
             (.135,.292,CHERRY),(.226,.269,CORAL),(.311,.211,SCARLET),
             (.362,.129,CORAL),(.401,.041,GILT)],24,O,X)


if __name__ == '__main__':
    plane = Mesh()
    fuselage(plane)
    airframe(plane)
    pilot(plane)
    plane.finish('Plane')
    propeller = Mesh()
    rotor(propeller)
    propeller.finish('Propeller', HUB)
    mat.name = 'Wind Rush lacquer'
    shader.inputs['Roughness'].default_value = .38
    shader.inputs['Metallic'].default_value = .06
    bpy.ops.export_scene.gltf(filepath=str(PROJECT/'public/plane.glb'),export_format='GLB',
                              export_animations=False,export_yup=True,export_vertex_color='ACTIVE')
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.shading.color_type = 'VERTEX'
                space.overlay.show_overlays = False
                region = space.region_3d
                region.view_perspective = 'ORTHO'
                region.view_location = (0,0,0)
                region.view_rotation = V((-.74,1,-.34)).to_track_quat('-Z','Y')
                region.view_distance = 7
    bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT/'art/plane.blend'),compress=True)
