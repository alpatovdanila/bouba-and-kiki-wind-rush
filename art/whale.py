"""Rebuild the crowned sky whale with blender -b --factory-startup -P art/whale.py
Add -- --preview for a Cycles render in the system temp folder.
"""
import sys, tempfile
from pathlib import Path
from math import cos, sin, tau, pi, atan2, exp
import bpy

sys.path.insert(0,str(Path(__file__).parent))
sys.dont_write_bytecode = True
from orchard import (Mesh, V, X, Y, Z, O, scene, PROJECT, blender, basis, lathe,
                     blend, paint, LEMON, CREAM, GILT)

SKY = '2abfed'
SURF = '43dfef'
COBALT = '3355cc'
NAVY = '17234b'
CORAL = 'ff8197'
IVORY = 'fff4d6'
m = Mesh()

# Nose to peduncle. The final stations turn up into a broad pair of flukes.
profile = [
    (-6.22,.19,.037,.035),(-6.07,.2,1.1,1.3),(-5.65,.18,2,2),(-4.65,.18,2.77,2.63),
    (-3.1,.15,3.2,2.91),(-1.6,.15,3.27,3),(-.1,.12,3,2.85),(1.6,.08,2.57,2.42),
    (3.1,.02,1.98,1.94),(4.5,-.05,1.39,1.34),(5.8,.01,.88,.95),(6.75,.26,.61,.66),
    (7.36,.76,.55,.49),(7.7,1.63,.43,.49),(7.78,2.22,.39,.45),(7.79,2.46,.17,.19)]

def section(t):
    i = max(0,min(14,int(t)))
    a,b,c,d = [profile[max(0,min(j,15))] for j in (i-1,i,i+1,i+2)]
    u = t-i
    return [b+.5*u*((c-a)+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a))) for a,b,c,d in zip(a,b,c,d)]

def line(t):
    a = 2.01-.26*exp(-((t-2.8)/1.7)**2)
    return pi*.5+(a-pi*.5)*(1-exp(-t*t*.68))

def surface(t,a):
    x,y,h,w = section(t)
    tilt = atan2(section(t+.01)[1]-section(t-.01)[1], section(t+.01)[0]-section(t-.01)[0])
    # Droop the nose to keep the smile curved when seen from the front.
    y -= .972*exp(-t*t*.29)
    return X*x + Y*y + (Y*cos(tilt)-X*sin(tilt))*h*cos(a) + Z*(w*sin(a))

def normal(t,a):
    along = surface(t+.015,a)-surface(t-.015,a)
    around = surface(t,a+.015)-surface(t,a-.015)
    return around.cross(along).normalized()

def body():
    rings = []
    for k in range(61):
        t = k/4
        row = []
        blue = line(t)
        belly = pi-blue
        # A scalloped painted belly and a slightly darker seam along the side.
        upper = [blue*j/16 for j in range(16)] + [blue-.026,blue]
        lower = [blue+.007,blue+.047]+[blue+belly*j/13 for j in range(1,14)]
        for a in upper+lower:
            if a<=blue:
                c = blend(COBALT,SKY,min(1,a*.82+.95*exp(-t*t*.59)))
                c = blend(c,SURF,(a-1.13)*1.01)
                if a==blue:
                    c *= .82
            else:
                c = blend(IVORY,'ffeccd',(a-blue)/belly)
            c = blend(c,'2867d5',max(0,(t-13.25)*.66))
            row.append((surface(t,a),c))
        rings.append(row+[(V((p.x,p.y,-p.z)),c) for p,c in row[1:-1][::-1]])
    m.loft(rings)
    for s in [-1,1]:
        for j in range(4):
            marks = []
            for i in range(33):
                t = .72+i*(8.7-j*.56)/32
                a = s*(line(t)+(pi-line(t))*(j+.85)/4.4)
                marks.append(surface(t,a)+normal(t,a)*.003)
            m.tube(marks,[.003+.018*sin(pi*i/32)**.48 for i in range(33)],
                   'e9b880',5,right=Y)

def face(s):
    # Eyes sit on the rounded cheek, with a large white glint and tiny bounce.
    t,a = 3.42,1.431*s
    n = normal(t,a)
    p = surface(t,a)
    u,v = basis(n)
    m.pod(p,(.384,.119,.443),'186bbb',20,8,n)
    m.pod(p+n*.068,(.345,.191,.396),NAVY,20,8,n)
    m.pod(p-u*.093+Y*.151+n*.23,.094,'ffffff',12,6)
    m.pod(p+u*.125-Y*.13+n*.213,.043,'a3f8ff',9,4)
    # Softly curved eyebrows and rosy oval cheeks on both sides.
    linework = []
    for j in range(9):
        q = j/8
        tt,aa = 3.17+.403*q, s*(1.087-.034*sin(q*pi)+.042*q)
        linework.append(surface(tt,aa)+normal(tt,aa)*.021)
    m.tube(linework,[.019,.051,.056,.06,.061,.057,.05,.046,.017],NAVY,8,Y)
    tt,aa = 4.01,s*1.651
    q,nn = surface(tt,aa),normal(tt,aa)
    m.pod(q,(.51,.067,.265),CORAL,20,6,nn)
    for i in [-1,0,1]:
        spot = q+X*(i*.155)+nn*.068
        m.tube([spot-X*.043-Y*.062,spot,spot+X*.043+Y*.062],
               [.021,.031,.021],'ffcfad',7)

def smile():
    marks, radii = [],[]
    for j in range(-19,20):
        u = abs(j)/19
        t = .056+2.844*u
        a = (1 if j>=0 else -1)*(line(t)-.099*u**5)
        marks.append(surface(t,a)+normal(t,a)*.031)
        radii.append(.057+.036*u)
    m.tube(marks,radii,NAVY,9,Y)
    for p in (marks[0],marks[-1]):
        m.pod(p,.093,NAVY,9,5)

def markings(s):
    # Painted dappled markings follow the body surface.
    for t,a,w,h in [
        (3.6,.61,.11,.066),(4.1,.73,.081,.043),(4.53,.68,.066,.029),
        (5.78,.93,.143,.087),(6.32,.741,.23,.16),(6.53,1.04,.114,.064),
        (6.91,.891,.177,.11),(7.54,.48,.12,.099),(7.45,1.18,.21,.128),
        (7.98,1.35,.105,.093),(8.22,.82,.162,.13),(8.77,1.2,.09,.092),
        (9.22,1.42,.091,.092),(9.81,1.03,.15,.146),(10.25,.78,.083,.087)]:
        p = surface(t,s*a)
        n = normal(t,s*a)
        m.pod(p,(w*1.68,.041,h*2.35),blend(SKY,'adffff',w*3.1),11,4,n)

def flipper(s):
    path = [(x,y,z*s) for x,y,z in [
        (-.93,-.57,2.4),(-.72,-.63,2.93),(-.44,-.7,3.32),
        (.14,-.91,3.93),(.9,-1.34,4.59),(1.62,-1.71,4.97),
        (2.31,-1.89,5.21),(2.81,-1.93,5.28),(3.04,-1.9,5.31)]]
    widths = [.65,.76,.824,.892,.835,.681,.458,.271,.029]
    pad = [.21,.27,.31,.367,.381,.31,.234,.135,.021]
    rows = []
    for i,(p,w,h) in enumerate(zip(path,widths,pad)):
        d = V(path[min(8,i+1)])-V(path[max(0,i-1)])
        up,across = basis(d,Y)
        row = []
        for j in range(20):
            a = tau*j/20
            v = V(p)+across*w*sin(a)+up*(h*cos(a)+.11*sin(a)**2)
            c = blend('2468d5',SURF,i/8)
            if cos(a)<-.3:
                c = blend('187ebc','c5fff9',i/8)
            row.append((v,c))
        rows.append(row)
    m.loft(rows)

def fins():
    # Small dorsal wave.
    m.tube([V(p) for p in [(1.6,2.27,0),(1.74,2.59,0),(1.97,2.87,0),
                           (2.29,3.1,0),(2.61,3.2,0),(2.68,3.24,0)]],
           [(.93,.38),(.77,.325),(.55,.29),(.34,.19),(.17,.13),(.042,.041)],
           [COBALT,'3062ba','2b8ccf',SKY,SURF,'83eeff'],16)
    for s in [-1,1]:
        d = (X*.73+Z*.67).normalized()*s
        path = [X*7.77 + d*r + Y*y for r,y in [
            (-.08,2.28),(.27,2.37),(.68,2.63),(1.12,2.99),(1.56,3.35),
            (2.02,3.68),(2.39,3.89),(2.71,4.01),(2.89,4.02)]]
        widths = [.32,.589,.759,.869,.78,.654,.519,.277,.047]
        m.tube(path,[(w,w*.45) for w in widths],
               ['2f8bdc','2462bc','2867d5','207fdb','1b9edc',SKY,SURF,'85f3fa','bcfffb'],18,
               d.cross(Y).normalized())

def crown():
    # A jaunty five-pointed coronet, beaded at the tips.
    p = V((-3.05,3.14,.36))
    d = V((-.21,1,.16)).normalized()
    u,v = basis(d)
    rust, brass, honey = 'b54e24','f48419','ffcd14'
    lathe(m,[(-.16,.84,rust),(.09,.892,brass),(.181,.93,honey),
             (.24,.911,LEMON),(.26,.845,honey),(.36,.844,GILT),(.4,.806,GILT)],40,p,d)
    rows = []
    for f,r,c in [(.21,.81,rust),(.24,.854,brass),(.36,.88,LEMON),(.86,1.05,honey),
                  (1,1.08,'ffed66'),(.98,1.017,GILT),(.88,.97,brass),(.26,.739,'d06128')]:
        row = []
        for j in range(60):
            a = j*tau/60
            tip = (.5+.5*cos(a*5))**2.5
            height = .669+.59*tip
            q = p+d*(.13+f*height)+(u*cos(a)+v*sin(a))*r
            row.append((q,c))
        rows.append(row)
    m.loft(rows+[rows[0]],False)
    for j in range(5):
        a = tau*j/5
        n = u*cos(a)+v*sin(a)
        m.pod(p+n*1.078+d*1.387,.153,'ffd829',11,6)
        m.pod(p+n*.94+d*.68,(.208,.091,.235),brass,11,6,n,d)
        m.pod(p+n*.98+d*.68,(.176,.126,.184),'f8375d',11,6,n,d)
        m.pod(p+n*1.087+d*.742-u*.034,.04,'ffe3b5',8,4)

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
    scene.render.resolution_x = 1400
    scene.render.resolution_y = 840
    scene.world = bpy.data.worlds.new('Preview light')
    if not scene.world.node_tree:
        scene.world.use_nodes=True
    scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value = (.58,.76,.92,1)
    bpy.ops.object.light_add(type='SUN', location=(-5,-6,9))
    sun = bpy.context.object
    sun.rotation_euler = (-sun.location).to_track_quat('-Z','Y').to_euler()
    sun.data.energy = 2.6
    sun.data.color = (1,.84,.59)
    sun.data.angle = .22
    bpy.ops.object.camera_add(location=(-5,-30,3))
    cam = bpy.context.object
    cam.rotation_euler = (V((1.3,0,.7))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 18.6
    scene.camera = cam
    scene.render.filepath = str(Path(tempfile.gettempdir())/'whale-preview.png')
    bpy.ops.render.render(write_still=True)

body()
for side in [-1,1]:
    face(side)
    markings(side)
    flipper(side)
smile()
fins()
crown()
m.finish('Whale')
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.shading.color_type = 'VERTEX'
            space.overlay.show_overlays = False
            region = space.region_3d
            region.view_perspective = 'ORTHO'
            region.view_location = (1.3,0,.7)
            region.view_rotation = V((.18,1,-.11)).to_track_quat('-Z','Y')
            region.view_distance = 13
bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT/'art/whale.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(PROJECT/'public/whale.glb'),export_format='GLB',
                          export_animations=False, export_yup=True,export_vertex_color='ACTIVE')
if '--preview' in sys.argv:
    preview()
