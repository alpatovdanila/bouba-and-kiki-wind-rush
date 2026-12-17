"""Rebuild the stackable Wind Rush props.

blender --factory-startup -b -P art/parcels.py -- --preview

The renderer instances one mesh per toy, with the origin at its centre.
The trail faces are +Z in the Y-up authoring frame, -Y in Blender.
"""
import sys, tempfile
from math import cos, sin, tau, pi
from pathlib import Path
from random import Random

sys.path.insert(0, str(Path(__file__).parent))
sys.dont_write_bytecode = True
from orchard import (Mesh, V, X, Y, Z, O, blend, paint, objects, bpy, scene,
                     shader, mat, bake_light, PROJECT)
from motors import shape

mat.name = 'Orchard freight and Frostpeak wrapping'
shader.inputs['Roughness'].default_value = .51
shader.inputs['Coat Weight'].default_value = .13

CREAM, WHITE, GOLD, HONEY = 'ffefc1', 'fffcf0', 'ffb720', 'ff7a0d'
RED, INK, PINE, LIME = 'dc243c', '462344', '018557', '92d939'
BRASS, LEMON = 'a54a1c', 'ffe345'
SIDES = (-1, 1)


def point(x, y, z):
    return V((x, y, z))


def board(m, p, w, h, d, edge, tint, u=X, v=Y, steps=1):
    """Make the inset face, rolled rim and return of a wooden or paper panel."""
    a, b, t = w/2, h/2, d/2
    r = min(a*.85, b*.85, edge)
    e = min(t*.86, r*.78)
    shape(m, p, u.cross(v), u, v, [
        (-t, a-e, b-e, r-e, paint(tint)*.82),
        (-t+e, a, b, r, paint(tint)*.92),
        (t-e, a, b, r, tint),
        (t, a-e, b-e, r-e, paint(tint)*1.055),
    ], steps)


def plate(m, p, vertices, tint, depth=.005):
    """Die-cut motif on the face. Keep the outline winding consistent."""
    area = sum(x*y2 - y*x2 for (x,y),(x2,y2) in zip(vertices,vertices[1:]+vertices[:1]))
    if area < 0:
        vertices.reverse()
    m.loft([[(p+point(x,y,z),c) for x,y in vertices]
            for z,c in [(0,paint(tint)*.62),(depth,tint)]])


def disk(m, p, radius, depth, tint, count=10):
    m.tube([p,p+Z*depth],[radius,radius*.92],[paint(tint)*.82,tint],count)


def sparkle(m, p, size, tint, rays=4):
    plate(m,p,[(cos(a)*r,sin(a)*r) for i in range(2*rays)
               for a,r in [(pi/2+pi*i/rays,size*(.42 if i%2 else 1))]],tint,.004)


def leaf(m, p, u, v, tint):
    # A shallow central fold catches light from either side of the road.
    mid = m.vertex(p+u*.44+v*.025+Z*.012,blend(tint,LEMON,.25))
    edge = [m.vertex(p+u*a+v*b,tint) for a,b in
            [(0,0),(.3,-.67),(.65,-.48),(1,0),(.57,.76),(.2,.6)]]
    for i,j in zip(edge,edge[1:]+edge[:1]):
        m.faces.append((mid,i,j) if u.cross(v).z>0 else (mid,j,i))


def seal(m, p, kind, ring):
    """Painted orchard produce in a gold-edged enamel medallion."""
    m.tube([p+Z*z for z in [0,.013,.024,.026,.031]],
           [.171,.181,.17,.148,.144],[BRASS,LEMON,GOLD,ring,CREAM],20)
    c=p+Z*.034
    # One shared, readable fruit silhouette per packing house.
    if kind == 0:
        for side in SIDES:
            m.pod(c+point(.034*side,-.02,0),(.067,.084,.024),RED,10,5)
        m.tube([c+Y*.037,c+Y*.108+X*.014],.009,BRASS,5)
        leaf(m,c+Y*.06,point(-.078,.041,0),Y*.033,PINE)
    elif kind == 1:
        m.pod(c-Y*.018,(.094,.093,.027),'ff6604',12,6)
        leaf(m,c+Y*.064,point(.071,.047,0),Y*.027,PINE)
    elif kind == 2:
        m.pod(c-Y*.012,(.112,.075,.028),GOLD,12,6,point(-.35,.93,0))
        leaf(m,c+Y*.058,point(-.085,.041,0),Y*.03,PINE)
    elif kind == 3:
        for i in range(3):
            for j in range(3-i):
                m.pod(c+point(.065*(j-1+i/2),.024-.06*i,.002*i),
                      (.042,.042,.022),'6833c5' if j%2 else '9556ef',7,4)
        leaf(m,c+Y*.061,point(.061,.048,0),Y*.031,PINE)
    else:
        m.tube([c+Y*y for y in [-.11,-.095,-.066,-.03,.026,.057,.086]],
               [(r,r*.34) for r in [.031,.072,.089,.092,.057,.048,.02]],
               ['4d9d13','6cb613','81d521','a6e327','afe62d','bde937',LEMON],10)
        leaf(m,c+Y*.074,point(.068,.028,0),Y*.032,PINE)
    m.pod(c+point(-.044,.01,.022),(.012,.019,.005),WHITE,6,3,point(.45,.88,0))


def timber(m, center, width, tint, rng, axis=X, up=Y):
    # Two tapering growth rings, laid into the board along its grain.
    for j in (-1,1):
        x0 = rng.uniform(-.35,-.12)*width
        x1 = rng.uniform(.14,.37)*width
        path=[]
        for i in range(6):
            b=i/5
            p=center+axis*(x0+(x1-x0)*b)+up*(j*.036+.008*sin(b*6.2+j))
            r=.0045*sin(b*pi)+.0001
            c=paint(tint)*(.78 if j>0 else 1.24)
            path.append([m.vertex(p+up*r*k,c) for k in (1,-1)])
        for a,b in zip(path,path[1:]):
            m.bridge(a,b,False)


def crate(i):
    rng=Random(708+i)
    m=Mesh()
    oak,rail,band=[
        ('e59338','ffc461','b54e24'),
        ('e78029','ffb647','047d94'),
        ('ffb750','d46b24','d73036'),
        ('ce7628','ffa847','4a398a'),
        ('f29134','ffce69','007961'),
    ][i]
    board(m,O,.954,.951,.675,.044,'8a401e',steps=2)
    # The slats continue around both side walls. Alternating grain direction
    # on the front keeps adjacent boxes distinct even below icon scale.
    for j in range(4):
        y=(j-1.5)*.198
        color=paint(oak)*rng.uniform(.82,1.08)
        u,v=(Y,-X) if i in (0,3) else (X,Y)
        board(m,v*y+Z*.342,.847,.191,.049,.014,color,u,v)
        timber(m,v*y+Z*.3674,.82,color,rng,u,v)
        for k in SIDES:
            board(m,X*(k*.476)+Y*y,.664,.191,.047,.015,color,-k*Z,Y)
    for j in range(3):
        board(m,Z*((j-1)*.231)+Y*.472,.829,.221,.044,.014,paint(oak)*(1-j*.07),X,-Z)
    for side in SIDES:
        # Chamfered corner rails and recessed dark rivets.
        board(m,Y*(side*.43),1,.14,.744,.025,rail,steps=2)
        board(m,X*(side*.426)+Z*.37,.137,.772,.049,.018,rail)
        board(m,Y*(side*.43)+Z*.369,1,.14,.052,.025,rail)
        board(m,X*(side*.426)-Z*.348,.14,.946,.051,.02,oak)
        for top in SIDES:
            p=point(.428*side,.426*top,.395)
            disk(m,p,.028,.004,BRASS,8)
            disk(m,p+Z*.004,.018,.008,'764130',8)
    if i in (0,1,3):
        for j,k in enumerate(SIDES if i==0 else [1 if i==1 else -1]):
            along=(X+Y*k).normalized()
            board(m,Z*(.379+j*.01),1.02,.113,.029,.012,
                  blend(rail,CREAM,.08),along,Z.cross(along))
            for t in SIDES:
                disk(m,along*(.404*t)+Z*(.393+j*.01),.014,.005,BRASS,6)
    if i:
        for side in SIDES:
            if i in (1,4):
                x=.316*side
                board(m,X*x,.067,1.016,.811,.012,band)
                board(m,point(x,.417,.409),.082,.064,.014,.008,GOLD)
                board(m,point(x,.417,.417),.045,.029,.007,.004,band)
            else:
                y=.293*side
                board(m,Y*y,.998,.069,.817,.012,band)
                for k in SIDES:
                    disk(m,point(.416*k,y,.409),.012,.003,LEMON,6)
    # Slightly different stamp placements echo hand-packed produce.
    px,py=[(0,0),(-.035,-.028),(.018,0),(.024,.012),(0,.021)][i]
    seal(m,point(px,py,.396 if i in (0,1,3) else .367),i,band)
    if i in (2,4):
        u=(X+Y*.204).normalized()
        v=Z.cross(u)
        center=point(-.209,-.17,.374) if i==2 else point(.106,-.257,.374)
        board(m,center,.217,.105,.009,.009,CREAM,u,v)
        for j in range(3):
            board(m,center+v*(j*.022-.021)+Z*.006-u*(j*.011),.149-j*.022,.009,.003,.001,BRASS,u,v)
    m.finish('Crate'+str(i+1))


def satin(m, points, widths, tint, edge, notch=False):
    """Sweep folded cloth with a rolled gold selvage and a highlight ridge."""
    rows=[]
    for i,(p,w) in enumerate(zip(points,widths)):
        along=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
        across=Z.cross(along).normalized()
        out=along.cross(across)
        profile=[(-1,0,edge),(-.88,-.003,tint),(0,-.008,paint(tint)*.72),
                 (.88,-.003,tint),(1,0,edge),(.89,.008,edge),(.79,.009,tint),
                 (.25,.023,blend(tint,WHITE,.14)),(0,.019,tint),(-.33,.012,tint),
                 (-.79,.009,tint),(-.89,.008,edge)]
        cut = .061 if notch and i == len(points)-1 else 0
        rows.append([(p+across*(x*w)+out*z+along*(cut*abs(x)),c) for x,z,c in profile])
    m.loft(rows)


def bow(m, p, tint, edge, gem, tilt):
    # The return of each loop dips behind the rising outer edge, revealing
    # the patterned paper through the opening instead of filling the loop.
    u=X*cos(tilt)+Y*sin(tilt)
    v=Y*cos(tilt)-X*sin(tilt)
    for s in SIDES:
        def q(x,y,z):
            return p+u*(s*x)+v*y+Z*z
        path=[q(x,y,z) for x,y,z in [
            (.008,-.011,.023),(.13,.006,.02),(.216,.018,.022),(.255,.039,.026),
            (.277,.072,.032),(.281,.12,.041),(.269,.164,.052),(.249,.187,.066),
            (.219,.2,.08),(.188,.191,.09),(.092,.116,.094),
            (.027,.027,.072)]]
        satin(m,path,[.029,.043,.05,.05,.05,.052,.057,.062,.065,.07,.057,.033],tint,edge)
        tail=[q(.02,-.028,.02),q(.086,-.113,.016),q(.122,-.202,.034),
              q(.19,-.293,.054-.021*s)]
        satin(m,tail,[.039,.061,.061,.072],tint,edge,True)
    m.pod(p+Z*.072,(.103,.091,.069),tint,12,6)
    disk(m,p+Z*.127,.069,.013,edge,12)
    sparkle(m,p+Z*.143,.055,gem,5)


def gift(i):
    m=Mesh()
    base,lid,pattern,tie,trim,decoration,offset,tilt=[
        ('da1642','fa3654','ff9b93','ffca23','fff190',0,0,.085),
        ('067b8c','10b991','aceb9f','e4224a','ff9388',1,-.078,-.14),
        ('324fc5','427bf7','6ec6ff','65e2ff','ffffff',2,0,-.075),
        ('8e29ba','c358eb','fda5ff','ff9928','ffef85',0,.068,.14),
        ('ffb320','ffdb3a','fff4a8','d71650','ff9575',2,-.048,-.13),
        ('0289bd','07c7df','c5f8ff','fcf5e1','fff4a7',1,.065,.09),
    ][i]
    board(m,-Y*.051,.959,.891,.689,.048,base,steps=3)
    board(m,Y*.339,.972,.036,.699,.014,paint(base)*.54)
    board(m,Y*.416,.986,.158,.715,.04,lid,steps=3)
    board(m,Y*.355,.989,.023,.72,.01,pattern)
    # Raised printed motifs on the inset paper are inexpensive at race speed.
    for x in [-.373,-.211,.211,.373]:
        for y in [-.386,-.222,.213]:
            p=point(x,y,.345)
            if decoration==0:
                sparkle(m,p,.052,pattern,5)
            elif decoration==1:
                disk(m,p,.034,.002,pattern,8)
            else:
                plate(m,p,[(0,.056),(.038,0),(0,-.056),(-.038,0)],pattern,.002)
    for s in SIDES:
        for y in [-.366,-.201,.196]:
            for z in [-.229,.229]:
                m.tube([point(s*x,y,z) for x in [.479,.482]],.037,pattern,8)
    y=.016+.045*(i%3)
    board(m,Y*y,1,.141,.741,.026,tie,steps=2)
    board(m,X*offset,.148,1,.756,.025,tie,steps=2)
    for s in SIDES:
        board(m,Y*(y+s*.052),.999,.014,.747,.006,trim)
        board(m,X*(offset+s*.055),.014,.998,.76,.006,trim)
    bow(m,point(offset,y,.38),tie,trim,base,tilt)
    m.finish('Gift'+str(i+1))


def export():
    # Normalize the library after modelling. Move the floor to zero for
    # occlusion, then restore centre pivots for the instanced fragments.
    for obj in objects.values():
        mesh=obj.data
        for i,extent in enumerate([1,.84,1]):
            lo=min(v.co[i] for v in mesh.vertices)
            hi=max(v.co[i] for v in mesh.vertices)
            for v in mesh.vertices:
                v.co[i]=extent*((v.co[i]-lo)/(hi-lo)-(.5 if i!=2 else 0))
        mesh.update()
        mesh.calc_loop_triangles()
    original=bake_light({name:.186 for name in objects})
    for obj in objects.values():
        for v in obj.data.vertices:
            v.co.z-=.5
        obj.data.update()
    bpy.ops.export_scene.gltf(filepath=str(PROJECT/'public/parcels.glb'),
                              export_format='GLB', export_yup=True,
                              export_animations=False, export_vertex_color='ACTIVE')
    for name,obj in objects.items():
        present=name.startswith('Gift')
        obj.location.x=(int(name[-1])-(3.5 if present else 3))*1.16
        obj.location.z=.5 if present else 1.7
        layers=obj.data.color_attributes
        layer=layers.new(name='Unlit',type='FLOAT_COLOR',domain='POINT')
        layer.data.foreach_set('color',original[name])
        layers.active_color_index=layers.find('Paint')
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.shading.color_type='VERTEX'
                space.overlay.show_overlays=False
                view=space.region_3d
                view.view_perspective='ORTHO'
                view.view_location=(0,0,1.1)
                view.view_rotation=V((-.18,1,-.27)).to_track_quat('-Z','Y')
                view.view_distance=8.5
    bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT/'art/parcels.blend'),compress=True)


def preview():
    scene.render.engine='CYCLES'
    scene.cycles.samples=6
    scene.render.resolution_x=1440
    scene.render.resolution_y=550
    scene.world=bpy.data.worlds.new('Studio sky')
    if not scene.world.node_tree:
        scene.world.use_nodes=True
    scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.51,.68,.84,1)
    bpy.ops.object.light_add(type='SUN',location=(4,-5,9))
    sun=bpy.context.object
    sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
    sun.data.energy=2.3
    sun.data.color=(1,.84,.64)
    sun.data.angle=.36
    bpy.ops.object.camera_add(location=(4,-20,5))
    camera=bpy.context.object
    camera.rotation_euler=(V((0,0,1.1))-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.type='ORTHO'
    camera.data.ortho_scale=7.43
    scene.camera=camera
    scene.render.filepath=str(Path(tempfile.gettempdir())/'parcels-preview.png')
    bpy.ops.render.render(write_still=True)


if __name__=='__main__':
    for index in range(5):
        crate(index)
    for index in range(6):
        gift(index)
    export()
    if '--preview' in sys.argv:
        preview()
