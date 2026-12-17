"""Rebuild the orchard kit with blender -b --factory-startup -P art/orchard.py
Add -- --preview to render the kit to the operating system temp folder.

Shapes are authored Y up, with +Z toward the viewer. Geometry and paint are
generated together so the production meshes need no textures or shader hooks.
"""
import bpy
import sys, tempfile
from pathlib import Path
from math import cos, sin, sqrt, pi, tau
from random import Random
from functools import lru_cache
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

PROJECT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.view_settings.view_transform = 'Standard'
X, Y, Z, O = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1)), V((0, 0, 0))
rng = Random(95472)
rand = rng.uniform

def radial(a):
    return X * sin(a) + Z * cos(a)

def blender(p):
    return (p.x, -p.z, p.y)

@lru_cache(None)
def color(hex):
    def linear(channel):
        x = channel / 255
        return x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4
    return V([linear(c) for c in bytes.fromhex(hex)])

def paint(c):
    return color(c) if isinstance(c, str) else c

def blend(a, b, t):
    return paint(a).lerp(paint(b), max(0, min(1, t)))

def basis(direction, right=X):
    n = direction.normalized()
    if abs(n.dot(right)) > .999:
        right = Z if abs(n.z) < .99 else Y
    up = n.cross(right).normalized()
    return up.cross(n), up

mat = bpy.data.materials.new('Orchard enamel')
if not mat.node_tree:
    mat.use_nodes = True
shader = mat.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value = .68
attr = mat.node_tree.nodes.new('ShaderNodeVertexColor')
attr.layer_name = 'Paint'
attr.location = (-400, 200)
mat.node_tree.links.new(attr.outputs['Color'], shader.inputs['Base Color'])

objects = {}

class Mesh:
    def __init__(self):
        self.verts, self.colors, self.faces = [], [], []

    def vertex(self, p, c):
        self.verts.append(blender(p))
        self.colors.append(paint(c))
        return len(self.verts)-1

    def bridge(self, a, b, closed=True):
        for i in range(len(a) - (not closed)):
            j = (i+1) % len(a)
            self.faces.append((a[i], a[j], b[j], b[i]))

    def loft(self, rings, cap=True):
        rows = [[self.vertex(p, c) for p,c in row] for row in rings]
        for a,b in zip(rows, rows[1:]):
            self.bridge(a,b)
        if cap:
            self.faces.extend([rows[0][::-1], rows[-1]])

    def tube(self, path, radii, colors, n=8, right=X, stripe=0):
        """Parallel-transport a hand-shaped cross section along the curve."""
        rings = []
        for i,p in enumerate(path):
            u = path[min(i+1, len(path)-1)] - path[max(i-1, 0)]
            right, up = basis(u, right)
            r = radii[i] if isinstance(radii, list) else radii
            c = paint(colors[i] if isinstance(colors, list) else colors)
            rx, ry = r if isinstance(r, tuple) else (r,r)
            rings.append([(p + right*(rx*cos(a)) + up*(ry*sin(a)),
                           c * (1 + stripe*sin(a*3+1)))
                          for a in (k*tau/n for k in range(n))])
        self.loft(rings)

    def pod(self, p, r, c, n=8, k=5, direction=Y, right=X, shade=.24):
        a = direction.normalized()
        rx,h,rz = r if isinstance(r, tuple) else (r,r,r)
        angles = [pi*(i/k-.5) * .975 for i in range(k+1)]
        self.tube([p+a*(h*sin(t)) for t in angles],[(rx*cos(t),rz*cos(t)) for t in angles],
                  [paint(c)*(1 + sin(t)*shade) for t in angles],n,right)

    def finish(self, name, offset=O):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.update()
        mesh.polygons.foreach_set('use_smooth', [True]*len(mesh.polygons))
        colors = mesh.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='POINT')
        colors.data.foreach_set('color', [v for c in self.colors for v in (*c, 1)])
        mesh.color_attributes.active_color_index = 0
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(name, mesh)
        obj.location = blender(offset)
        scene.collection.objects.link(obj)
        objects[name] = obj
        mesh.calc_loop_triangles()
        print(f'{name} {len(mesh.loop_triangles)} triangles, {len(mesh.vertices)} vertices')

def frond(m, start, angle, reach, rise, arch, width, tint, splits=0, detail=True):
    """Banana / palm frond. The spine twists, with V cuts in the outer edges."""
    out, across = radial(angle), radial(angle+pi/2)
    wind, twist = rand(-.22,.22), rand(-.8,.8)
    rings = []
    def path(t):
        return (start + out*(reach*t) + across*(t*t*reach*wind)
                + Y*(arch*4*t*(1-t) + rise*t))
    samples = [(t, 0, 0) for t in [0,.16,.29,.45,.63,.79,.92,1]]
    for i in range(splits):
        t = [.36,.54,.73,.865][i]
        side, amount = (1 if i%2 else -1), rand(.53,.83)
        samples += [(t-.035, side,0), (t,side,amount), (t+.035,side,0)]
    for t,side,cut in sorted(samples):
        d = (path(t+.01)-path(t-.01)).normalized()
        normal = across.cross(d).normalized()
        if normal.y < 0:
            normal = -normal
        bend = twist*t + .13*sin(8*t)
        u = d.cross(normal).normalized()
        v = normal*cos(bend) + u*sin(bend)
        u = d.cross(v).normalized()
        w = width*(.054 + max(0, sin(pi*max(0,t-.11)/.89))**.61)
        col = blend('146149',tint,t*2.15)
        col = blend(col,'dafa53', t**4*.22)
        center = path(t)
        coords = [(-1,-.28,1.08),(-.42,.09,.96),(-.077,.065,.83),(0,.091,1.18),
                  (.077,.065,.86),(.42,.09,1.03),(1,-.28,1),(.42,.015,.71),(0,-.045,.72),(-.42,.015,.74)]
        if not detail:
            coords = [(-1,-.22,.96),(0,.13,1.2),(1,-.22,1),(0,-.06,.68)]
        row = []
        for x,y,f in coords:
            notch = (x*side>0)
            p = center + u*(x*w*(1-cut if notch else 1)) + v*(y*w)
            if notch:
                p += d*(cut*reach*-.024) + v*(cut*w*.28*abs(x))
            if abs(x)==1:
                p += d*(.08*w) + v*(.11*w*sin(t*24+x))
            # Paint the midrib into the same mesh so the spine remains visible
            # at grazing angles and on the tightest twists.
            tint_at_point = blend(col,'e6f977',.54) if detail and x==0 and y>0 else col*f
            row.append((p,tint_at_point))
        # u = d x v, so moving in +u on the top gives the outward winding.
        rings.append(row)
    m.loft(rings)

def banana(m, p, out, length, size=1):
    path = [p + out*(length*x) + Y*(length*y) for x,y in
            [(0,0),(.09,-.09),(.22,-.21),(.49,-.31),(.74,-.29),(.91,-.16),(.96,-.08)]]
    m.tube(path,[length*size*r for r in [.057,.11,.143,.151,.13,.073,.03]],
           ['b7932c','fbc226','ffce25','ffdc31','ffec52','ffce25','a85021'],7)

def palm():
    m = Mesh()
    def stem(t):
        return V((.58*t - .43*sin(1.45*pi*t), t*5.22, .39*sin(4*t)))
    def width(t):
        return .25+.16*(1-t)+.3*max(0,1-t*6)**2+.1*t**9
    path, radii, cols = [], [], []
    for j in range(13):
        for v,r,c in [(0,.98,'915037'),(.67,1.11,'c07640'),(.84,1.095,'db9958'),(.97,1,'af5b33')]:
            t = (j+v)/13
            path.append(stem(t))
            radii.append(width(t)*r)
            cols.append(paint(c)*(1-.55*t**3))
    m.tube(path,radii,cols,10,stripe=.14)
    for i in range(7):
        d = radial(tau*i/7)
        m.tube([d*rand(.94,1.25)-Y*.17,d*.69+Y*.08,d*.42+Y*.4,stem(.2)],
               [.057,.21,.21,.16],['82372b','a35735','ad6334','a66a42'],6)
    top = stem(1)
    # Three tiers of folded blades, dark and low through to sunlit new growth.
    for j,(count,base,reach,rise,arch,w,tints) in enumerate([
        (6,.2,3.04,-1.12,.93,.62, ['118958','119f57','23b164']),
        (5,.84,3.22,.08,1.04,.64, ['43bd43','77cc36','4ace60']),
        (4,.19,1.89,1.34,.59,.48, ['9cd83d','78cc38','b9dd40'])]):
        for i in range(count):
            a = tau*i/count+base+rand(-.16,.16)
            frond(m,top-Y*.12,a,reach*rand(.88,1.11),rise+rand(-.43,.27),arch,
                  w*rand(.92,1.17),rng.choice(tints),3 if j!=2 else 1)
    d = radial(-.87)
    stalk = top + d*1.05 - Y*.94
    m.tube([top-Y*.01,stalk+Y*.68,stalk,stalk-Y*.7],
           [.12,.12,.1,.047],['62923e','92932a','729128','6d8131'],7)
    for j in range(2):
        for i in range(5-j):
            banana(m,stalk-Y*(.22*j),radial(tau*i/(5-j)+j*.66),.59-j*.083,1.17)
    m.pod(stalk-Y*.65,(.11,.22,.11),'ce2a54',7,4)
    m.finish('Palm')

def flower(m, p, n, size, tint, petals=5):
    u,v = basis(n)
    for j in range(petals):
        a = tau*j/petals
        o = u*cos(a)+v*sin(a)
        path = [p+size*(o*x+n*y) for x,y in [(0,0),(.43,.11),(.79,.33),(1,.42)]]
        m.tube(path,[(size*w,size*h) for w,h in [(.09,.08),(.39,.17),(.35,.15),(.1,.06)]],
               ['ff9d24',tint,blend(tint,'ffedd7',.18),blend(tint,'ffedd7',.36)],5,o.cross(n).normalized())
    m.pod(p+n*size*.24,size*.31,'ffbf23',7,4)

def bush(tall):
    m = Mesh()
    if tall:
        for i in range(11):
            t = i/10
            frond(m,O,i*2.42,(1.59-t*1.13)*rand(.89,1.1),.18+1.5*t,rand(.24,.51),
                  rand(.19,.35),rng.choice(['219860','65bd39','33b95e','84d842']), i%2,False)
        for i in range(2):
            d = radial(-.3+1.32*i)
            p = d*(.75-i*.18)+Y*(1.12+i*.38)
            m.tube([O,p-Y*.54-d*.21,p],[.049,.034,.026],'5d9529',5)
            for k in range(6):
                out = radial(k*2.4)
                base = p+Y*(.064*k-.17)
                m.tube([base,base+out*.08+Y*.09,base+out*.15+Y*.2,base+out*.19+Y*.3],
                       [.054,.099,.063,.008],['d9103d','ff293d','ff7024','ffe541'],5)
    else:
        for i in range(10):
            t = i/10
            frond(m,O,i*2.42,(.77-t*.47)*rand(.89,1.12),.11+.45*t,.15,
                  rand(.105,.18),rng.choice(['279947','82c82c','40bf48','a0d52a']),0,False)
        for i,tint in enumerate(['ff4a38','ff6681','fff8db','ff6437']):
            d = radial(i*2.4)
            p = d*(.25+i*.06)+Y*[.46,.57,.45,.33][i]
            m.tube([O,p*.5,p],[.024,.019,.011],'51932b',4)
            flower(m,p,(d+Y*1.1).normalized(),[.215,.185,.126,.133][i],tint)
    m.finish('BananaPlant' if tall else 'Flowers')

def small_leaf(m, p, d, length, width, tint):
    """Concave pointed leaves, applied in groups of two or three."""
    end = p+d.normalized()*length
    m.tube([p,p.lerp(end,.48)+Y*(length*.16),end],
           [(.025,.01),(width,width*.56),(.013,.012)],
           [paint(tint)*.62,tint,blend(tint,'e8fc6d',.25)],4,
           right=d.cross(Y).normalized())

def canopy(m, p, size, base, tip, n=11):
    """Large lobes with cool shaded skirts, highlighted little leaflets."""
    dx,dy,dz = size
    phase = rand(0,tau)
    def pos(theta,k):
        x = cos(k)
        puff = 1+.067*sin(4*theta+phase)*x+.044*cos(3*k-3*theta+phase)
        return p+V((sin(theta)*dx*puff*x,dy*(sin(k)+.11*x*cos(3*theta+phase)),cos(theta)*dz*puff*x))
    rings = []
    for k in [-1.52,-.96,-.55,-.19,.25,.68,1.06,1.52]:
        row = []
        for i in range(n):
            theta = tau*i/n
            c = blend(base,tip,(sin(k)+1)*.52)
            shade = (.82+.18*sin(2*theta+phase)+.055*sin(4*theta+phase))
            c *= shade * (.64+.47*max(-.22,sin(k)))
            row.append((pos(theta,k),c))
        rings.append(row)
    m.loft(rings)
    for a in range(6 if n>9 else 4):
        theta = a*tau/6 + phase
        out = radial(theta)
        right = radial(theta+pi/2)
        k = rand(-.46,1.08 if n>9 else .72)
        point = pos(theta,k) - out*.029
        c = blend(base,tip,rand(.55,1.0))
        for s in [-1,1]:
            d = out*(.37+max(k,0)) + right*(s*.63) - Y*rand(.7,1.2)
            small_leaf(m,point,d,rand(.38,.57),rand(.14,.19),c)

def tree():
    m = Mesh()
    # Twisted trunk. Its flutes widen into individual buttress roots.
    rings = []
    for h,r,x,z,c in [
        (-.17,1.26,0,0,'71382c'),(.16,1.03,0,0,'934832'),(.55,.78,.08,.08,'b66034'),
        (1.21,.66,.28,.19,'be6a33'),(1.94,.61,.23,.09,'b45e30'),(2.62,.69,-.19,-.08,'96502c'),
        (3.41,.63,-.43,-.12,'813d30'),(4.14,.55,-.32,-.13,'673327'),(5.47,.37,.11,0,'5a322e')]:
        row = []
        for i in range(16):
            a = tau*i/16 + h*.21
            f = sin(7*a-h)
            v = V((x,h,z))+radial(a)*r*(1+f*(.084+max(0,1-h)*.16))
            row.append((v,paint(c)*(.93+f*.23)))
        rings.append(row)
    m.loft(rings)
    for i in range(7):
        d = radial(tau*i/7+.24)
        m.tube([d*rand(1.8,2.4)-Y*.21,d*1.32+Y*.09,d*.86+Y*.35,d*.56+Y*.97+X*.21,
                Y*1.85+X*.26],[.06,.29,.43,.33,.23],['763327','9e492d','b0562f','b66238','964627'],6,stripe=.19)
    clusters = [
        (-2.28,5.13,.31, 2.01,1.53,1.85, '137957','8fde39'),
        (.14,5.39,-2, 2.4,1.79,1.94, '126854','4dc650'),
        (2.12,4.89,.32, 2.32,1.56,2, '0f8464','a3d92d'),
        (.33,5.17,2, 1.86,1.36,1.72, '0c7d54','75d243'),
        (-1.05,6.42,-.8, 2.54,1.83,2.35, '138944','c6e833'),
        (.84,6.11,.38, 2.48,1.79,2.13, '2e9c32','a9de28')]
    for j,(x,y,z,rx,ry,rz,a,b) in enumerate(clusters):
        p = V((x,y,z))
        if j<4:
            d = V((x,0,z)).normalized()
            branch = [V((-.04,2.17,0)),d*.5+Y*2.83,d*1.38+Y*3.19,p-d*.41-Y*1.38,p]
            m.tube(branch,[.46,.51,.34,.29,.19],
                   ['ab5e32','9b4927','8a4628','803327','552119'],8,stripe=.17)
            m.tube([branch[2],branch[2]+Y*.57-d.cross(Y)*.54,p-d.cross(Y)*.93],[.27,.18,.1],'743d2b',6)
        canopy(m,p,(rx,ry,rz),a,b,14)
        # Tuck smaller cushions around each main mass.
        center = V((x,0,z)).normalized()
        for s in [-1,1]:
            direction = center*.52 + center.cross(Y)*(.81*s)
            place = p + direction*(rx*.78) - Y*(ry*rand(.08,.27))
            canopy(m,place,(rx*.49,ry*.65,rz*.55),a,b,9)
    # Hanging leafy lianas.
    for k in range(4):
        sign = (-1)**k
        p = V((sign*(2+.36*k),4.63,.93-.45*k))
        path = [p + Y*(-.23*j) + X*(.1*cos(j*.72)) for j in range(8-k)]
        m.tube(path,.03,'456323',4)
        for j,q in enumerate(path[1:]):
            small_leaf(m,q,V(((-1)**j,-1.62,.55)),.32,.128,'65ac32' if j%2 else '4e8f39')
    m.finish('Tree')

CREAM = 'fff4cc'
GILT = 'ffb12e'
LEMON = 'ffdf4a'
TERRA = 'cc4a31'
CEDAR = '8d3f26'
JAM = 'ef342d'
TEAL = '18a5aa'
BLUE = '146190'
INDIGO = '243861'

def lathe(m, profile, n=40, origin=O, axis=Y):
    """A turned form defined by height, radius and pigment samples."""
    right, up = basis(axis)
    section = [right*cos(i*tau/n) + up*sin(i*tau/n) for i in range(n)]
    m.loft([[(origin+axis*y+d*r,c) for d in section] for y,r,c in profile])

def medallion(m,p,n,r,shade=BLUE):
    """Layered enamel porthole trim, recessed turquoise glass and gold pins."""
    side = Y.cross(n)
    lathe(m,[(-.16*r,r,CEDAR),(.012*r,r,shade),(.08*r,.95*r,shade),
             (.095*r,.77*r,shade),(.084*r,.74*r,CREAM),(.096*r,.7*r,CREAM),
             (.094*r,.65*r,GILT),(.03*r,.61*r,CEDAR),(.03*r,.57*r,INDIGO),
             (.055*r,.54*r,BLUE),(.08*r,.3*r,'2aafc9')],24,p,n)
    for a in range(4):
        d = side*cos(a*pi/2)+Y*sin(a*pi/2)
        m.tube([p+n*.074*r,p+n*.074*r+d*.64*r],.053*r,CREAM,6)
        m.pod(p+n*.098*r+d*.83*r,r*.055,GILT,6,3)

def gate(m):
    """Front entrance with inset panels, a brass knob and a round fanlight."""
    p = V((0,0,2.39))
    for depth,r,c in [(-.082,.77,CEDAR),(.001,.681,CREAM),(.032,.59,BLUE)]:
        # Width contracts near the crown. The back is sunk into the tower.
        ys = [-.02,.08,1.25] + [1.25+r*sin(i*pi/16) for i in range(1,8)]
        ws = [r,r,r] + [r*cos(i*pi/16) for i in range(1,8)]
        m.tube([p+Y*y+Z*(depth-y*.142) for y in ys],[(w,.164) for w in ws],c,20)
    for i in range(7):
        x = (i-3)*.153
        h = 1.28+sqrt(.55**2-x*x)
        pos = p+X*x+Z*(.205-.07*x*x)
        m.tube([pos,pos+Y*.1,pos+Y*(h-.08)-Z*(h*.142),pos+Y*h-Z*(h*.142)],
               [(.069,.034),(.076,.056),(.076,.056),(.07,.04)],
               ['176884',TEAL,'32c9b2',TEAL],8)
    medallion(m,p+Y*1.26+Z*.136,Z,.328,'ef8d36')
    m.pod(p+Y*.66+X*.36+Z*.24,.092,GILT)
    for i in range(3):
        y = .2-i*.081
        lathe(m,[(0,.87,CEDAR),(y-.018,.87,'d49062'),(y,.84,'ffe1a0')],24,p+Z*(i*.21))

def balcony(m):
    lathe(m,[(2.42,2.06,CEDAR),(2.47,2.37,BLUE),(2.58,2.62,TEAL),
             (2.64,2.65,BLUE),(2.69,2.66,CREAM),(2.74,2.62,'fdb75b')],48)
    for i in range(28):
        d = radial(tau*i/28)
        p = d*2.52 + Y*2.68
        m.tube([p,p+Y*.063,p+Y*.16,p+Y*.48,p+Y*.55,p+Y*.67],
               [.057,.086,.036,.034,.068,.071],CREAM,7)
        if i%2==0:
            m.pod(p+Y*.69,.102,GILT,7,4)
            m.tube([d*2.02+Y*2.02,d*2.31+Y*2.33,d*2.53+Y*2.59],[.076,.105,.148],CEDAR,7)
    hoop = [radial(tau*i/56)*2.52+Y*3.3 for i in range(57)]
    m.tube(hoop,.062,'dc5931',7,right=Y)

def garden(m,center,n):
    """Oval planting basket, cascading camellias and loose leaves."""
    across = Y.cross(n)
    m.tube([center+Y*y for y in [-.24,-.16,-.08,-.062,0,.026]],
           [(.5,.19),(.64,.26),(.64,.26),(.72,.32),(.72,.32),(.67,.29)],
           [BLUE,TEAL,TEAL,CREAM,CREAM,'76412c'],14,right=across)
    for i in range(5):
        pos = center+across*(i-2)*.247
        m.pod(pos,(.247,.15,.22),'6fa83a',6,4)
        small_leaf(m,pos+n*.16,n+across*rand(-.86,.86)-Y*.47,rand(.24,.36),.106,'99c837')
        flower(m,pos+n*.132+Y*rand(.12,.21),(n+Y*.41).normalized(),rand(.08,.14),
               rng.choice([JAM,'ff8932',CREAM,'ff7071']))

def roof(m):
    # Gently flaring curled eaves. Real overlapping tiles, radiused lower lip.
    lathe(m,[(5.72,1.64,CEDAR),(5.83,2.32,CEDAR),(5.96,2.53,TERRA),
             (6.02,2.61,GILT),(6.1,2.62,LEMON),(6.16,2.57,'9a3724'),
             (6.62,2.28,TERRA),(7.13,1.91,TERRA),(7.6,1.46,TERRA),(8.2,.39,JAM)])
    for k in range(18):
        d = radial(k*tau/18)
        m.tube([d*1.52+Y*5.25,d*1.76+Y*5.57,d*2.36+Y*5.94],
               [.065,.129,.19],'f1b35c',6)
    levels = [(6.16,2.63,23),(6.61,2.34,21),(7,2.09,19),(7.37,1.77,17),
              (7.72,1.36,14),(7.99,.89,11),(8.17,.54,8),(8.32,.19,1)]
    for j,(y,r,count) in enumerate(levels[:-1]):
        y2,r2,_ = levels[j+1]
        for i in range(count):
            theta = (i+j*.5)*tau/count
            c = blend('ee3d23','ff9b23',j*.085+rand(.0,.47))
            curves = []
            for f,lip,width,shade in [(-.31,-.025,.62,.56),(-.27,.048,.8,.9),(-.13,.052,.99,1.06),
                                      (.37,.033,1,1),(.72,.021,1,.97),(1.24,-.08,1,.47)]:
                row = []
                # Positive angular order at the outward side of a rising tile.
                for x,h in [(-1,0),(-.82,.047),(0,.068),(.82,.047),(1,0),(.96,-.082),(-.96,-.082)]:
                    d = radial(theta+x*width*pi/count)
                    pos = Y*(y+f*(y2-y)) + d*(r+f*(r2-r)+h+lip)
                    row.append((pos,c*(shade*(.6 if h<0 else 1))))
                curves.append(row)
            m.loft(curves)
    lathe(m,[(8.22,.33,CEDAR),(8.27,.37,GILT),(8.38,.35,LEMON),
             (8.47,.24,GILT),(8.47,.04,BLUE),(8.87,.04,TEAL)],18)
    # A winged crystal on a brass spindle. Paint the facets into the mesh so
    # the light and dark planes survive at the scale of a distant island.
    center = Y*9.18
    rings = []
    for h,r,tint in [(-.55,.04,BLUE),(-.48,.13,'196aac'),(.06,.48,'07bafa'),
                     (.15,.48,'26f4fe'),(.37,.32,'71ffff'),(.43,.23,'ddffff')]:
        rings.append([(center + Y*h + radial(tau*i/8)*r,paint(tint)*(.56 if i%2 else 1))
                      for i in range(8)])
    m.loft(rings)
    ring = [center + (X*cos(a*tau/32)+Y*sin(a*tau/32))*.60 for a in range(33)]
    m.tube(ring,.077,GILT,8,Z)
    for side in (-1,1):
        for k in (0,1):
            root = center + X*(side*.55) - Y*(k*.22)
            path = [root+X*(side*x*(1-k*.19))+Y*y for x,y in
                    [(0,.02),(.12,.06),(.37,.11),(.59,.2),(.76,.38)]]
            m.tube(path,[(.09,.075),(.17,.11),(.16,.105),(.115,.08),(.022,.016)],
                   [GILT,LEMON,CREAM,CREAM,LEMON],8,Y)

def windmill():
    m = Mesh()
    lathe(m,[(-.21,2.51,'b45f3d'),(.14,2.54,'e48a51'),(.19,2.52,CREAM),(.24,2.41,CREAM),
             (.36,2.395,'efad52'),(.49,2.39,'ffcd77'),(.51,2.37,'ffdf97'),
             (.57,2.36,'fff0bc'),(1.33,2.22,CREAM),(2.43,2.025,'ffc881'),
             (2.85,1.94,'ffdc8a'),(4.21,1.74,CREAM),(5.17,1.65,'ffebb5'),
             (5.82,1.62,'c9724e'),(6.08,1.77,'ad533a')],48)
    gate(m)
    for i in range(7):
        n = radial(tau*i/7)
        if i:
            medallion(m,n*2.24 + Y*1.43,n,.54)
            garden(m,n*2.41+Y*.92,n)
        if i:
            medallion(m,n*1.79 + Y*4.25,n,.469)
    balcony(m)
    roof(m)
    lathe(m,[(1.46,.57,CEDAR),(1.69,.55,TERRA),(1.85,.49,GILT),(1.92,.34,CREAM),
             (2.02,.26,CEDAR),(2.89,.23,BLUE)],20,Y*5.45,Z)
    m.finish('Windmill')

def sails():
    m = Mesh()
    for i in range(4):
        a = i*tau/4+.72
        d = X*sin(a)+Y*cos(a)
        right = d.cross(Z)
        # A curving spar with a brass tip and a softly inflated sail.
        def spar(t):
            return d*t+right*(.054*t*t-.114*t)
        path = [spar(t) for t in (0,.51,.73,1.4,2.2,3,3.8,4.24,4.38,4.46)]
        m.tube(path,[.152,.147,.137,.111,.1,.09,.08,.08,.115,.045],
               [CEDAR,TERRA,CEDAR,TERRA,'b34925',TERRA,TERRA,TERRA,GILT,GILT],9,right=right)
        rows = []
        samples = [(.67,.18,'ffc142'),(.75,.35,CREAM),(.94,.48,CREAM),
                   (1.3,.57,CREAM),(1.34,.58,LEMON),(1.73,.69,LEMON),
                   (1.77,.7,CREAM),(2.15,.82,CREAM),(2.19,.83,LEMON),
                   (2.61,.94,LEMON),(2.65,.96,CREAM),(3.16,1.053,CREAM),
                   (3.2,1.065,LEMON),(3.51,1.121,LEMON),(3.55,1.13,CREAM),
                   (3.77,1.158,CREAM),(3.82,1.16,JAM),(4.13,1.16,JAM),
                   (4.28,1.09,'f73429'),(4.35,.93,'ff5931')]
        for t,w,c in samples:
            row = []
            for x,h in [(0,0),(.2,.099),(.53,.129),(.91,.068),(1,.024),(.997,-.02),
                        (.91,-.033),(.53,.052),(.2,.038),(0,-.063)]:
                pos = spar(t)-right*(x*w) + Z*(h-x*.17) - d*(.17*x)
                row.append((pos,paint(c)*(.78 if x>.95 else 1)))
            rows.append(row[::-1])
        m.loft(rows)
    # The mill's smiling sun hub turns with the paddles.
    lathe(m,[(-.16,.52,BLUE),(-.08,.61,TEAL),(.08,.67,BLUE),(.19,.62,TEAL),(.22,.54,CREAM),
             (.25,.49,CREAM),(.23,.45,TERRA),(.27,.44,GILT),(.37,.33,LEMON),(.41,.19,LEMON)],28,O,Z)
    for s in [-1,1]:
        eye = X*(s*.148)+Y*.065+Z*.415
        m.pod(eye,(.056,.08,.025),INDIGO,8)
        m.pod(eye-X*.021+Y*.037+Z*.023,.016,CREAM,6,3)
        m.pod(eye+X*.102*s-Y*.111-Z*.04,(.073,.046,.023),'ff6747',7,4)
    m.tube([X*x-Y*y+Z*.416 for x,y in [(-.122,.079),(-.062,.137),(0,.151),(.062,.137),(.122,.079)]],
           .02,INDIGO,7,Z)
    m.finish('Sails',Y*5.45+Z*2.86)

def bake_light(radii=None):
    """Gather short-range visibility and one diffuse bounce in linear light.

    Every prop is measured alone in its local frame, before the library is
    arranged for editing. Blender Z is world up. Spin around that axis leaves
    the sky integral unchanged. Direct sunlight and world shadows stay live.
    """
    count = 192
    directions = []
    for i in range(count):
        z = (2*i+1)/count - 1
        r = sqrt(1-z*z)
        a = i*pi*(3-sqrt(5))
        directions.append(V((r*cos(a),r*sin(a),z)))
    # Each radius is in Blender metres. Thin leaves need much shorter probes
    # than a canopy or the deep recesses beneath the mill roof.
    radii = radii or {'Palm':3.4, 'Tree':3.8, 'Flowers':.52, 'BananaPlant':1.26,
                      'Windmill':1.95, 'Sails':.87}
    unlit = {}
    for name, radius in radii.items():
        mesh = objects[name].data
        source = [V(v.color[:3]) for v in mesh.color_attributes['Paint'].data]
        unlit[name] = [v for c in source for v in (*c,1)]
        points = [v.co.copy() for v in mesh.vertices]
        faces = [tuple(f.vertices) for f in mesh.loop_triangles]
        tree = BVHTree.FromPolygons(points,faces,all_triangles=True)
        visibility, exposure, transfer = [], [], []
        spinning = name == 'Sails'
        for v in mesh.vertices:
            normal = v.normal.normalized()
            origin = v.co + normal*(.0018*radius)
            total, blocked, sky = 0., 0., 0.
            contacts = {}
            for ray in directions:
                w = normal.dot(ray)
                if w <= 0:
                    continue
                total += w
                # The ground beneath a trunk blocks diffuse light while
                # returning a little of the illuminated grass colour.
                floor = radius
                if not spinning and ray.z < -.0001:
                    floor = min(radius, max(0.,origin.z)/-ray.z)
                _, _, face, distance = tree.ray_cast(origin,ray,floor)
                if face is None:
                    face, distance = -1, floor
                weight = w * (1-distance/radius)**2
                if weight > 0:
                    contacts[face] = contacts.get(face,0.) + weight
                    blocked += weight
                sky += (w-weight) * (.38 if spinning else max(0.,ray.z))
            total = max(total,1.e-6)
            visibility.append(1-blocked/total)
            exposure.append(sky/total)
            transfer.append([(face,w/total) for face,w in contacts.items()])

        # Transfer the visible sky energy of each struck face to its
        # neighbours. No directional lighting is frozen into the textures.
        reflected = [c*e for c,e in zip(source,exposure)]
        radiance = [(reflected[a]+reflected[b]+reflected[c])/3 for a,b,c in faces]
        radiance.append(V((.21,.38,.102)))  # virtual turf, face -1
        baked = []
        for albedo, visible, sky, hits in zip(source,visibility,exposure,transfer):
            bounce = V((0.,0.,0.))
            for face, weight in hits:
                bounce += radiance[face]*weight
            # Warm channels recede more in a sheltered patch, preserving
            # a cool penumbra even when the bright key light hits its edge.
            gain = (V((1.,1.,1.)) - V((.69,.58,.43))*(1-visible)
                    + V((.041,.097,.157))*sky + bounce*.34)
            baked.extend([max(0.,min(1.,a*b)) for a,b in zip(albedo,gain)])
            baked.append(1.)
        # Blender's color API takes scene-linear RGB and encodes BYTE_COLOR
        # storage internally. The glTF exporter decodes it to linear COLOR_0.
        mesh.color_attributes['Paint'].data.foreach_set('color',baked)
        mesh.color_attributes.active_color_index = mesh.color_attributes.find('Paint')
        print(f'{name} mean visibility {sum(visibility)/len(visibility):.3f}, '
              f'sky {sum(exposure)/len(exposure):.3f}',flush=True)
    return unlit

def export(unlit):
    # Export pivots at ground level, with only the rotor offset from the origin.
    bpy.ops.export_scene.gltf(filepath=str(PROJECT/'public/orchard.glb'),export_format='GLB',
                              export_animations=False, export_yup=True,export_vertex_color='ACTIVE')
    # The editable library opens in a separated lineup with paint visible.
    layout = {'Palm':(-7,0,0),'Tree':(1.5,0,0),'Windmill':(10.6,0,0),'Sails':(10.6,0,0),
              'BananaPlant':(-4,0,4),'Flowers':(-1,0,4)}
    for name,obj in objects.items():
        obj.location += V(blender(V(layout[name])))
        # Preserve the unlit paint only in the editable library. A single
        # export layer keeps glTF COLOR_0 unambiguous in every Blender build.
        layers = obj.data.color_attributes
        original = layers.new(name='Unlit',type='FLOAT_COLOR',domain='POINT')
        original.data.foreach_set('color',unlit[name])
        layers.active_color_index = layers.find('Paint')
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.shading.color_type = 'VERTEX'
                space.overlay.show_overlays = False
                region = space.region_3d
                region.view_perspective = 'ORTHO'
                region.view_location = (2,0,4.4)
                region.view_rotation = V((-.06,1,-.15)).to_track_quat('-Z','Y')
                region.view_distance = 17
    bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT/'art/orchard.blend'),compress=True)

def preview():
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    if prefs.get_devices_for_type('OPTIX'):
        prefs.compute_device_type = 'OPTIX'
        prefs.refresh_devices()
        for device in prefs.devices:
            device.use = device.type=='OPTIX'
        scene.cycles.device = 'GPU'
    scene.cycles.samples = 10
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 910
    scene.world = bpy.data.worlds.new('Preview light')
    if not scene.world.node_tree:
        scene.world.use_nodes = True
    scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value = (.48,.69,.88,1)
    bpy.ops.object.light_add(type='SUN', location=(-6,-5,9))
    sun = bpy.context.object
    sun.rotation_euler = (-sun.location).to_track_quat('-Z','Y').to_euler()
    sun.data.energy = 2.7
    sun.data.color = (1,.84,.59)
    sun.data.angle = .22
    bpy.ops.object.camera_add(location=(4,-30,9))
    cam = bpy.context.object
    cam.rotation_euler = (V((2,0,4.4))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 26
    scene.camera = cam
    scene.render.filepath = str(Path(tempfile.gettempdir())/'orchard-preview.png')
    print(scene.render.filepath)
    bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
    palm()
    bush(True)
    bush(False)
    tree()
    windmill()
    sails()
    export(bake_light())
    if '--preview' in sys.argv:
        preview()
