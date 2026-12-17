"""Rebuild the alpine set with blender -b --factory-startup -P art/winter.py."""
import sys
from pathlib import Path
from math import cos, sin, tau, pi, sqrt
from random import Random
import bpy

sys.path.insert(0,str(Path(__file__).parent))
sys.dont_write_bytecode = True
from orchard import (Mesh, V, X, Y, Z, O, PROJECT, bake_light, objects, paint, blend,
                     lathe, radial, blender, GILT, LEMON, CREAM, INDIGO)

SNOW = 'fffafa'
HEM = 'd5eaff'
DRIFT = 'abcff8'
SHADOW = '738dce'
PINE = '095268'
BLUE = '14609a'
INK = '302145'
RUBY = 'eb2347'
LEATHER = '823039'
WOOD = 'ae5838'
CEDAR = '6b2e31'
CLOVE = '4e2431'
HONEY = 'ffb65c'
LIGHT = 'fff3a7'
rand = Random(534).uniform


def conifer(name, height, radius, count, tint, bend):
    """Heavy layers of powder held up by individual drooping branch tips."""
    m = Mesh()
    def centre(t):
        return Y*(height*t) + X*(radius*bend*max(0,t)**2.8) + Z*(radius*.057*sin(8*t))

    m.tube([centre(t) for t in [-.065,.024,.094,.36,.78]],
           [radius*r for r in [.227,.192,.144,.123,.064]],
           [CEDAR,WOOD,'944934',CLOVE,CEDAR],9,stripe=.12)
    for level in range(count):
        t = level/(count-1)
        breadth = radius*(.948-.635*t**1.31)
        floor = .098 + .686*t
        h = (.36-.074*t) if level<count-1 else 1-floor
        fingers = 7-level//2
        segments = 5*fingers
        phase = level*1.78
        # A cool blue underskirt, tufts of needles and a rolled snow hem.
        profile = [(0.23,.13,PINE),(0.14,.24,PINE),(.048,.52,tint),(.026,.87,tint),
                   (0.,.99,blend(tint,'78d6a9',.23)),(.16,.902,tint),
                   (.158,.965,SHADOW),(.22,.978,DRIFT),(.3,.926,HEM),
                   (.44,.79,SNOW),(.74,.417,SNOW),(.93,.163,SNOW),(.996,.036,HEM)]
        rings = []
        for j,(u,r,c) in enumerate(profile):
            row=[]
            for i in range(segments):
                a = tau*i/segments
                branch = cos(fingers*a)
                w = r*(.92+.094*branch+.045*sin(3*a+phase)+.028*cos(5*a))
                droop = ((-.125*branch - .057*sin(3*a+phase) - .036*cos(5*a))*r*r
                         + .064*sin(a*2+phase)*r)
                if j>=6:
                    droop *= .62
                level_h = floor + h*(u+droop)
                p = centre(level_h) + radial(a+phase+.076*u)*(w*breadth)
                row.append((p,paint(c)*(.92+.079*branch*r+.033*sin(2*a))))
            rings.append(row)
        m.loft(rings)
    m.finish(name)


def boulder():
    m = Mesh()
    profile = [(-.42,.84,'625482'),(.06,1,'756b9d'),(.28,.976,'9786a7'),
               (.57,.84,'a494bb'),(.57,.936,SHADOW),(.66,.977,DRIFT),
               (.84,.874,HEM),(.948,.72,SNOW),(1,.39,SNOW),(1.04,.02,SNOW)]
    rings = []
    for k,(h,r,c) in enumerate(profile):
        row=[]
        for j in range(16):
            a=tau*j/16
            x,z = sin(a),cos(a)
            sag = .087*cos(3*a+.57)+.065*sin(6*a)
            p=V((1.27*x*r, h + r*(sag*(1 if k<6 else .24)-.135*x), 1.06*z*r))
            p += radial(a)*(r*.115*cos(5*a))
            row.append((p,paint(c)*(.937+.062*cos(5*a))))
        rings.append(row)
    m.loft(rings)
    m.finish('Boulder')


def holly():
    m = Mesh()
    for j in range(8):
        d=radial(j*2.39)
        across=Y.cross(d)
        length=rand(.43,.64)
        rings=[]
        for u,w in [(0,.02),(.26,.143),(.39,.085),(.56,.173),(.68,.104),(.82,.124),(1,.004)]:
            p=d*(length*u)+Y*(.3*u+.19*sin(pi*u)+(.26 if j>4 else 0)*u)
            c=blend('08495c','29c194',u)
            row = []
            for dx,dy,k in [(-1,0,1.05),(-.28,.026,.81),(0,.049,1.54),(.28,.026,.91),
                            (1,0,1.05),(0,-.023,.65)]:
                row.append((p-across*(w*dx)+Y*dy,c*k))
            rings.append(row)
        m.loft(rings)
    for i in range(4):
        p=radial(i*2.34)*.154+Y*rand(.36,.58)
        m.pod(p,.126, RUBY if i!=1 else 'ff5132',8,5)
        m.pod(p+Y*.114,.037,INK,5,3)
    m.pod(Y*.34,(.331,.14,.23),SNOW,10,5)
    m.finish('Holly')


def panel(m,p,x,y,z,c):
    """Inset joinery with a pillowed edge and soft bevel in each direction."""
    m.tube([p+Y*y*v for v in [-1,-.925,-.73,.73,.925,1]],
           [(x*s,z*s) for s in [.84,.986,1,1,.986,.84]],
           [paint(c)*s for s in [.56,.73,.92,1,1.08,1.13]],12)


def rail(m,a,b,r,c,segments=7):
    m.tube([a,a.lerp(b,.058),a.lerp(b,.93),b],[r*.89,r,r,r*.91],c,segments)


def lantern(m,p,n,r=1):
    lathe(m,[(-.33,.073,CEDAR),(-.28,.197,INK),(-.17,.216,'ff9427'),(.107,.2,LIGHT),
             (.13,.266,INK),(.31,.09,GILT),(.34,.065,LEMON)],8,p+n*r*.15)


def chalet_window(m,centre,n,r,trim):
    side=Y.cross(n)
    def at(x,y,z):
        return centre+(side*x+Y*y+n*z)*r
    for z,rx,ry,c in [(-.02,.743,.926,INK),(.058,.663,.841,trim),
                     (.105,.534,.72,CLOVE),(.132,.49,.647,'ff9721'),(.137,.407,.55,'ffda64')]:
        m.tube([at(0,0,z-.081),at(0,0,z),at(0,0,z+.014)],
               [(rx*r,ry*r),(rx*r,ry*r),(rx*r*.937,ry*r*.926)],c,12,side)
    for axis,reach in [(Y,.743),(side,.544)]:
        rail(m,at(0,0,.175)-axis*r*reach,at(0,0,.175)+axis*r*reach,.058*r,CLOVE)
    for s in [-1,1]:
        rail(m,at(.707*s,-.68,.083),at(.707*s,.65,.083),.104*r,trim)
        m.pod(at(s*.712,.27,.189),r*.056,GILT,6,3)
    for y,c,s in [(-.78,CEDAR,.12),(-.72,HEM,.11),(-.68,SNOW,.091)]:
        m.pod(at(0,y,.128),(.846*r,s*r,.211*r),c,10,4,Y,side)


def star(m,p,r,n=Z):
    right=Y.cross(n)
    rings=[]
    for k,(depth,w,c) in enumerate([(0,.816,'b74828'),(.047,1,GILT),(.105,.85,LEMON),(.163,.19,LIGHT)]):
        row=[]
        for i in range(10):
            a=tau*i/10
            d=Y*cos(a)-right*sin(a)
            row.append((p+n*depth*r+d*w*r*(.51 if i%2 else 1),c))
        rings.append(row)
    m.loft(rings)


def chalet(name,plaster,trim,ridge):
    m=Mesh()
    # Front and back gables have carved braces and recessed timbers.
    section=[(-3.21,-.19),(3.21,-.19),(3.41,.4),(3.49,3.8),(3.48,4.27),
             (1.34,ridge-.92),(0,ridge-.05),(-1.34,ridge-.92),(-3.48,4.27),
             (-3.49,3.8),(-3.41,.4)]
    m.loft([[(V((x,y,z)),plaster) for x,y in section] for z in [-2.75,2.75]])
    for j in range(6):
        panel(m,Y*(.25+j*.296),3.49,.175,2.88,blend(WOOD,CEDAR,.17+.39*(j%2)))
    for sign in (-1,1):
        n=Z*sign
        for x in [-3.34,-1.06,1.06,3.34]:
            rail(m,n*2.761+X*x,n*2.761+X*x+Y*(4.4 if abs(x)>2 else ridge-1),.124,CEDAR)
        for h in [1.73,2.95,4.09]:
            rail(m,n*2.761-X*3.5+Y*h,n*2.761+X*3.5+Y*h,.119,CEDAR)
        for x in [-2.17,2.17]:
            chalet_window(m,n*2.803+X*x+Y*1.63,n,1.18,trim)
            chalet_window(m,n*2.803+X*x+Y*3.72,n,.74,trim)
            for d in [-1,1]:
                a=n*2.81+X*(x+1.07*d)+Y*4
                rail(m,a,a+Y*.95-X*(d*.884),.083,WOOD)
        chalet_window(m,n*2.8+Y*4.29,n,1.12,trim)
        star(m,n*2.89+Y*(ridge-1.09),.431)
        # A handcrafted balcony, individually turned posts and snowy rail.
        panel(m,Y*2.88+n*3.21,3.48,.142,.62,CEDAR)
        for j in range(17):
            p=Y*2.95+n*3.741+X*((j-8)*.399)
            m.tube([p+Y*v for v in [0,.16,.28,.47,.54,.67]],[.082,.071,.104,.091,.044,.061],WOOD,6)
            if j%4==0:
                m.pod(p+Y*.771,.132,GILT,7,5)
        rail(m,n*3.741-X*3.35+Y*3.61,n*3.741+X*3.35+Y*3.61,.083,CEDAR)
        m.pod(n*3.741+Y*3.681,(3.45,.117,.156),SNOW,18,4)
        for u,w,c in [(.02,.85,INK),(.091,.792,trim),(.171,.63,WOOD)]:
            p=n*(2.92+u)
            m.tube([p+Y*k for k in [-.12,.35,1.77,2.03,2.24,2.31]],
                   [(w*l,.077) for l in [1,1,1,.92,.72,.44]],c,12)
        star(m,n*3.19+Y*1.69,.29,n)
        m.pod(n*3.21+Y*.91+X*.433,.089,GILT)
        for x in [-1.04,1.04]:
            lantern(m,n*2.991+X*x+Y*2.21,n)
        for i in range(3):
            panel(m,n*(3.25+.334*i)+Y*(.269-.108*i),1.05,.095,.361,WOOD)
        for z in [-1.61,0,1.61]:
            chalet_window(m,X*sign*3.47+Z*z+Y*1.62,X*sign,.88,trim)
    # Snow curls over the cedar eaves. Longitudinal ridges are sculpted
    # into the blanket so it catches the low winter light as the player turns.
    for sign in (-1,1):
        def surface(k,z,dy=0):
            return V((sign*k*4.51,ridge-(ridge-3.98)*k-.417*sin(pi*k)+dy,z))
        for z in [-3.81,-2.61,-.95,.95,2.61,3.81]:
            path=[surface(i/8,z,-.11) for i in range(9)]
            m.tube(path,(.117,.207),CEDAR,8,Z)
        for lower,color in [(True,trim),(False,SNOW)]:
            rows=[]
            for i in range(13):
                k=i/12
                row=[]
                for j in range(16):
                    a=tau*j/16
                    z=(4.08 if not lower else 3.97)*cos(a)
                    t=sin(a)
                    bump=.072*sin(3*z+2*k)+.042*cos(5*z-k)
                    dy=.49*t+.24+bump if not lower else .161*t
                    if not lower and k>.87:
                        dy-=.14*(k-.87)*7*(.8+.46*sin(2*z))
                    c=blend(HEM,color,max(t,0)) if not lower else color
                    row.append((surface(k,z,dy),c))
                rows.append(row[::-1] if sign>0 else row)
            m.loft(rows)
        for z in [-3.91,3.91]:
            m.tube([surface(j/15,z,.14) for j in range(16)],(.225,.318),SNOW,8,Z)
            for j in range(12):
                k=(j+.21)/12
                m.pod(surface(k,z,-.321),.104,[RUBY,LEMON,'26ffe1',LIGHT][j%4],7,4)
        for j in range(12):
            p=surface(.992,(j-5.5)*.615)
            m.pod(p+Y*.133,(.317,rand(.26,.521),.587),SNOW,8,5)
            if j%2==0:
                m.tube([p-Y*rand(.44,.873),p-Y*.27,p+Y*.12],[.012,.076,.139],['9edaf4',HEM,SNOW],6)
    p=X*2.61-Z*1.74
    panel(m,p+Y*(ridge-.673),.495,1.61,.584,CEDAR)
    panel(m,p+Y*(ridge+.71),.61,.163,.711,WOOD)
    panel(m,p+Y*(ridge+.921),.637,.161,.733,SNOW)
    m.finish(name)


def gondola():
    m=Mesh()
    # Bent glass panels between lacquered waist trim and the white canopy.
    shape=[(-1.122,.856),(-1.328,.716),(-1.398,.437),(-1.398,-.437),(-1.328,-.716),(-1.122,-.856),
           (-.8,-.903),(.8,-.903),(1.122,-.856),(1.328,-.716),(1.398,-.437),(1.398,.437),(1.328,.716),
           (1.122,.856),(.8,.903),(-.8,.903)]
    profile=[(.08,.691,INK),(.147,.79,CEDAR),(.23,.885,RUBY),(.512,.948,'f1422d'),
             (.703,.976,RUBY),(.731,.995,CREAM),(.808,1,LEMON),(.86,1,RUBY),(.937,.999,RUBY),
             (1,.99,INK),(1.07,.962,'12466f'),(1.43,.994,'227697'),(1.83,.993,'4aa7bd'),
             (1.947,.991,'8cdede'),(2.011,.984,'2d89ba'),(2.171,.968,BLUE),
             (2.236,.989,INK),(2.32,1.022,RUBY),(2.373,1.031,RUBY),(2.44,1.034,HEM),
             (2.529,1.02,SNOW),(2.606,.961,SNOW),(2.708,.751,SNOW)]
    m.loft([[(V((x*r,y,z*r)),c) for x,z in shape[::-1]] for y,r,c in profile])
    for x,z in [(0,.9),(0,-.9),(1.396,0),(-1.396,0)]+[(s*1.104,d*.852) for s in [-1,1] for d in [-1,1]]:
        m.tube([V((x*r,y,z*r)) for y,r in [(.88,1),(1.6,1.007),(2.29,.99)]],.066,INK,7)
    for sign in [-1,1]:
        star(m,Z*sign*.862+Y*.476,.194,Z*sign)
        for x in [-1.23,1.23]:
            m.pod(X*x+Z*sign*.681+Y*.623,.112,LEMON,7,4)
    rail(m,Y*2.76-X*.79,Y*2.76+X*.79,.135,INK)
    m.tube([Y*2.69,Y*3.1,-Z*.388+Y*3.43,-Z*.42+Y*4.21,-Z*.33+Y*4.34,Y*4.39],
           [.134,.119,.1,.101,.12,.124],INK,9)
    rail(m,Y*4.39-X*.49,Y*4.39+X*.49,.125,INDIGO)
    for sign in [-1,1]:
        lathe(m,[(-.113,.134,INK),(.12,.144,INK),(.13,.12,GILT)],11,Y*4.39+X*(sign*.32),Z)
    m.finish('Gondola')


def celebrant():
    m=Mesh()
    m.pod(Y*.85,(1.09,1.15,.88),SNOW,20,13)
    m.pod(Y*2.35,(.853,.781,.819),SNOW,19,12)
    for sign in (-1,1):
        eye=Y*2.42+X*sign*.342+Z*.749
        m.pod(eye,(.091,.122,.079),INK,9,6)
        m.pod(eye+Y*.036+Z*.081,.027,SNOW,6,4)
        m.pod(Y*2.26+X*sign*.515+Z*.636,(.121,.067,.039),'ff7888',8,5)
        direction=X*sign+Y*(1.09 if sign>0 else .44)+Z*.25
        base=Y*1.13+X*sign*.75
        m.tube([base,base+direction*.37,base+direction*.59,base+direction*.729],
               [.089,.085,.061,.064],WOOD,8)
        hand=base+direction*.78
        m.pod(hand,(.193,.256,.165),RUBY,10,7,direction)
        m.pod(hand-X*sign*.136+Y*.064,.102,'ff4257',7,5)
        m.pod(base+direction*.633,(.21,.087,.211),CREAM,8,5,direction)
    m.tube([Y*2.28+Z*.77,Y*2.28+Z*.846,Y*2.32+Z*1.11,Y*2.405+Z*1.421],
           [.134,.152,.093,.017],['e24b19','ff6d03','ff9124','ffc637'],10)
    for j in range(7):
        a=(j-3)*.258
        m.pod(Y*(2.175-.172*cos(a*1.68))+X*.527*sin(a)+Z*.734,.037,INK,7,4)
    for h in [.649,1.104,1.45]:
        m.pod(Y*h+Z*(.898-.201*abs(h-.872)),.087,INK,8,5)
    # A two-colour scarf wound round the neck with a knitted trailing end.
    m.tube([Y*h for h in [1.579,1.602,1.744,1.84,1.889,1.977]],
           [(.779,.741),(.889,.763),(.895,.774),(.811,.78),(.802,.718),(.744,.688)],
           [CEDAR,RUBY,'ff3545',LEMON,RUBY,'ff5568'],20)
    scarf=[Y*(1.837-t)+Z*(.731+.169*sin(2*t))+X*(.331+.15*t) for t in (j/18 for j in range(19))]
    m.tube(scarf,(.165,.079),[RUBY if j%6<4 else LEMON for j in range(len(scarf))],9)
    for k in range(5):
        end=scarf[-1]+X*(k-2)*.066
        rail(m,end-Y*.095,end,.027,RUBY,5)
    tilt=V((-.182,1,.077)).normalized()
    p=Y*2.93
    lathe(m,[(-.24,.806,'872150'),(-.172,.832,'ff2240'),(.012,.809,'e51739'),
             (.033,.744,'c11e46'),(.142,.698,'ff3852'),(.216,.672,LEMON),
             (.25,.644,'ff4269'),(.63,.291,'bd284e'),(.66,.062,'c62849')],22,p,tilt)
    m.pod(p+tilt*.716,.243,CREAM,12,8)
    for i in range(18):
        a=tau*i/18
        m.pod(p+radial(a)*.821+Y*(.156*sin(a)-.085),(.077,.125,.061),'ef2449',6,5,tilt)
    m.finish('Snowman')


def festive():
    """Carved evergreen with copper-wire garlands and five sizes of bough."""
    m=Mesh()
    lathe(m,[(-1,1.16,CLOVE),(1.72,.89,WOOD),(7,.48,CEDAR)],14)
    for level in range(6):
        phase = .79*level
        radius=6.9-.948*level
        fingers=13-level
        floor=2.16+level*3.23
        height=6.9-level*.36
        def branch(a,t,r):
            wave=cos(fingers*a+phase)
            w=radius*r*(.96+.057*wave+.024*sin(3*a+phase))
            y=floor+height*t-.66*r*r*wave+.112*sin(5*a+phase)
            return Y*y+radial(a)*w
        rows=[]
        for t,r,c in [(.14,.08,'063249'),(.021,.67,'004d49'),(0,1,'087963'),
                      (.069,.94,'11965f'),(.122,.896,'13a56b'),(.193,.845,'0c745d'),
                      (.247,.835,'04685d'),(.264,.867,SHADOW),(.286,.866,DRIFT),(.374,.792,SNOW),
                      (.424,.721,SNOW),(.423,.654,'069879'),(.583,.513,'00725f'),
                      (.71,.423,'308372'),(.843,.286,'0c6d62'),(1,.018,'155d62')]:
            row=[]
            for j in range(fingers*5):
                a=tau*j/(fingers*5)
                row.append((branch(a,t,r),paint(c)*(.92+.08*cos(fingers*a+phase))))
            rows.append(row)
        m.loft(rows)
        def wire(a):
            return branch(a,.135,.985)-Y*.228
        m.tube([wire(tau*j/(fingers*8)) for j in range(fingers*8+1)],.057,GILT,6,Y)
        for j in range(fingers*3):
            a=tau*j/(3*fingers)
            p=wire(a)
            m.pod(p,.126,LIGHT,6,4)
        for j in range(fingers):
            a=(tau*j+.11-phase)/fingers
            c=['fb2258','ff9c12','33eafd','ff3549','f889dc','ffb132'][(j+level)%6]
            p=branch(a,.008,1.019)-Y*.29
            k=rand(.235,.472)
            m.pod(p,k,c,10,7)
            m.pod(p+Y*k,(.12,.13,.13),GILT,7,4)
            m.pod(p+radial(a)*k*.8+Y*k*.59,k*.165,SNOW,6,4)
    p=Y*24.46
    for n in (Z,-Z):
        star(m,p,2.52,n)
    m.finish('Festival')


def save():
    sizes = {'Fir':1.72,'Spruce':1.42,'Sapling':.43,'Holly':.24,'Boulder':.54}
    original = bake_light({name:sizes.get(name,1.42) for name in objects})
    bpy.ops.export_scene.gltf(filepath=str(PROJECT/'public/winter.glb'), export_format='GLB',
                              export_animations=False, export_yup=True,export_vertex_color='ACTIVE')
    for i,(name,obj) in enumerate(objects.items()):
        obj.location = blender(V((((i%5)-2)*8,0,(i//5)*12)))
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
                region.view_location = (0,-5,4)
                region.view_rotation = V((-.25,1,-.28)).to_track_quat('-Z','Y')
                region.view_distance = 31
    bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT/'art/winter.blend'),compress=True)


if __name__ == '__main__':
    conifer('Fir',8.4,2.1,5,'127468',.091)
    conifer('Spruce',10.2,1.65,7,'086068',-.099)
    conifer('Sapling',2.5,.87,3,'188267',.168)
    boulder()
    holly()
    chalet('Chalet','fff1cd',RUBY,7.23)
    chalet('Lodge','ffdd9e','087f94',7.94)
    gondola()
    celebrant()
    festive()
    save()
