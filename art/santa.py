"""Rebuild Frostpeak's sleigh with blender -b --factory-startup -P art/santa.py.

The flight axis is +X and the chase camera sees the +Z side. The mitten
and reindeer legs are modelled relative to their animated joints.
"""
import sys
from pathlib import Path
from math import cos, sin, tau, pi, copysign

sys.path.insert(0, str(Path(__file__).resolve().parent))
from orchard import (bpy, Mesh, PROJECT, V, X, Y, Z, O, GILT, LEMON, CREAM, BLUE,
                     TEAL, INDIGO, CEDAR, paint, lathe, mat, shader, objects)

RED, SCARLET, WINE = 'ef2038', 'ff5441', '961b38'
PINE, MINT, CYAN = '007554', '3ae7bc', '43dafa'
GOLD, BRONZE = 'ffca49', 'd9741e'
INK, FUR, ICE = '291e38', 'fff9eb', 'cadff3'
ROSE, PEACH, SKIN = 'ff6f77', 'ffb284', 'ffd198'
COCOA, TAN, TOFFEE, BARK = '773625', 'ffa754', 'c7622d', '55302e'
PIVOT = V((-.99, .66, .64))


def path(points, side=1):
    return [V((x,y,z*side)) for x,y,z in points]


def orbit(a):
    return X*cos(a) + Z*sin(a)


def puff(m, center, radius, tint, count=10):
    m.pod(center, radius, tint, count, 6)


def parcel(m, p, w, h, d, paper, ribbon, tilt=0):
    # A small fillet around each edge, and a raised lid with a darker undercut.
    right, out = orbit(tilt), orbit(tilt + pi/2)
    def square(t):
        return copysign(abs(t)**.32, t)
    rows = []
    for k, size, tint in [(0,.75,paper),(.027,.96,paper),(.08,1,paper),
                          (.7,1,paper),(.71,1,WINE),(.735,1.04,paper),
                          (.77,1.065,paper),(.96,1.065,paper),(1,.96,paper)]:
        ring = []
        for i in range(24):
            a = tau*i/24
            u, v = square(cos(a)), square(sin(a))
            ring.append((p+Y*(k*h)+right*(w*size*u)-out*(d*size*v), tint))
        rows.append(ring)
    m.loft(rows)
    for axis, across, radius in [(right,out,w),(out,right,d)]:
        for sign in (-1,1):
            edge = axis*radius*sign
            m.tube([p+edge*1.01, p+edge*1.065+Y*(h*.77), p+edge*1.06+Y*h,
                    p+edge*.94+Y*(h+.009),p+Y*(h+.01)],(.055,.014),ribbon,8,across)
    knot = p + Y*(h+.045)
    for sign in (-1,1):
        m.tube([knot + right*(a*sign) + Y*b for a,b in
                [(0,0),(.09,.125),(.16,.152),(.207,.1),(.172,.036),(.09,.012),(0,0)]],
               (.045,.021),ribbon,8,out)
    puff(m,knot,.066,ribbon)


def sled(m):
    # The upper and lower curves of the left and right walls are separate.
    # A changing oval rim sweeps from the high back down into the driver's seat.
    stations = [
        (-3.29,.43,.69,.36),(-3.23,.12,.79,.64),(-3.09,-.18,.88,.78),
        (-2.82,-.43,.88,.86),(-2.51,-.55,.80,.89),(-2.15,-.59,.66,.91),
        (-1.71,-.61,.39,.91),(-1.26,-.59,.18,.89),(-.82,-.54,.20,.84),
        (-.48,-.44,.32,.76),(-.25,-.28,.53,.67),(-.11,-.06,.68,.59),
        (-.08,.22,.71,.56),(-.155,.45,.69,.52)]
    for side in (-1,1):
        rings=[]
        for x,lo,hi,w in stations:
            row=[]
            for h,z,tint in [(0,-.045,WINE),(.06,.018,WINE),(.12,.049,BRONZE),
                             (.19,.069,GOLD),(.24,.083,WINE),(.32,.09,RED),
                             (.68,.096,RED),(.87,.083,SCARLET),(.94,.079,GILT),
                             (.995,.07,LEMON),(1.025,.027,CREAM),(1.02,-.04,LEMON),
                             (.94,-.083,BRONZE),(.8,-.091,WINE),(.08,-.09,WINE)]:
                row.append((V((x,lo+h*(hi-lo),(w+z)*side)),tint))
            rings.append(row[::-1] if side==1 else row)
        m.loft(rings)
        m.tube(path([(x,hi,w+.036) for x,lo,hi,w in stations],side),.073,GOLD,10)
        for i,x in enumerate([-2.63,-2.36,-2.1,-1.84,-1.58,-1.32,-1.06,-.8]):
            y=.052-.023*i
            u=V((x,y,(.995+min(0,.1-.022*i))*side))
            if i in (0,3,6):
                # Four-point gold leaf inlays on each cheek of the sleigh.
                for d in (X,Y):
                    m.pod(u,(.036,.123,.023),LEMON,8,5,d,Z)
            else:
                puff(m,u,.044,GOLD)
        # Forged runners roll back into a pair of brass spirals.
        pts=path([(-3.48,-.87,.67),(-3.31,-.97,.67),(-3.05,-1.02,.67),
                  (-2.6,-1.05,.67),(-1.8,-1.055,.67),(-.8,-1.045,.67),
                  (-.29,-1.02,.67),(.03,-.94,.67),(.264,-.76,.67),
                  (.353,-.544,.67),(.32,-.38,.67),(.2,-.265,.67),
                  (.05,-.255,.67),(-.021,-.343,.67),(.006,-.421,.67)],side)
        m.tube(pts,(.079,.062),GILT,10,Z)
        m.tube([p+Y*.03+Z*(side*.067) for p in pts],.021,LEMON,7,Z)
        for x in (-2.48,-.88):
            m.tube(path([(x-.22,-1.02,.67),(x-.08,-.91,.67),(x,-.74,.67),
                         (x+.09,-.47,.67),(x+.12,-.33,.67)],side),
                   [.057,.079,.084,.093,.069],GOLD,9,Z)
        puff(m,pts[-1],.106,GOLD)
    m.pod(V((-1.76,-.34,0)),(1.42,.27,.87),WINE,26,10)
    m.pod(V((-2.94,.25,0)),(.286,.55,.813),WINE,18,8)
    m.pod(V((-.272,.097,0)),(.226,.532,.686),RED,18,8,V((.24,1,0)))
    # Parcel pile, wrapped with contrasting satin ribbons and individual bows.
    for x,y,z,w,h,d,paper,ribbon,tilt in [
        (-2.4,.15,.328,.429,.884,.374,PINE,GOLD,.10),
        (-2.6,.18,-.378,.45,.99,.31,'3376de',MINT,-.03),
        (-2.64,1.038,.311,.268,.444,.261,'e94391',LEMON,.32),
        (-2.22,1.18,-.38,.30,.532,.25,MINT,RED,-.24),
        (-1.89,.311,.64,.18,.52,.17,'f89b1b',FUR,.17)]:
        parcel(m,V((x,y,z)),w,h,d,paper,ribbon,tilt)


def santa(m):
    # Turn Santa's face towards the camera while the sled travels to the right.
    look = V((.542, .127, .831)).normalized()
    right = Y.cross(look).normalized()
    up = look.cross(right)
    head = V((-1.27,1.39,.09))
    def face(x,y,z):
        return head+right*x+up*y+look*z
    lathe(m,[(-.33,.57,WINE),(-.25,.693,RED),(.1,.717,RED),
             (.18,.72,INK),(.286,.718,BARK),(.305,.697,WINE),(.41,.675,RED),
             (.77,.596,SCARLET),(.9,.425,RED),(.98,.34,WINE)],26,V((-1.3,0,0)))
    for i in range(15):
        puff(m,V((-1.29,.814,0))+orbit(i*tau/15)*.461,(.18,.151,.17),FUR)
    # Bridle hand and cuff.
    m.tube(path([(-1.01,.703,-.35),(-.813,.59,-.426),(-.613,.53,-.42),
                 (-.484,.583,-.407),(-.376,.69,-.39)]),
           [.242,.218,.193,.181,.193],[RED,RED,SCARLET,FUR,FUR],14,Y)
    m.pod(V((-.295,.777,-.352)),(.161,.221,.161),PINE,13,9,V((.62,.78,.08)))
    puff(m,V((-.24,.84,-.237)),.093,MINT)
    m.tube(path([(-1.20,.69,.42),(-1.142,.651,.538),tuple(PIVOT)]),[.25,.238,.21],RED,16,Y)
    m.pod(head,(.616,.628,.574),SKIN,30,18,up,right)
    for side in (-1,1):
        puff(m,face(.594*side,.019,-.015),(.126,.159,.124),PEACH)
    # An unbroken beard silhouette with curls hugging its lower edge.
    m.pod(face(0,-.37,.153),(.617,.525,.455),ICE,24,13,up,right)
    for i in range(-5,6):
        a=i*pi/10
        x,y=.53*sin(a),-.069-.607*cos(a)
        puff(m,face(x,y,.328-.148*abs(sin(a))),(.132+.046*cos(a),.201,.193),FUR)
    for side in (-1,1):
        p=face(side*.22,.084,.53)
        m.pod(p,(.118,.139,.04),FUR,16,8,up,right)
        m.pod(p+look*.036,(.072,.095,.03),INK,14,9,up,right)
        puff(m,p+look*.061+up*.041-right*.018,.026,'ffffff')
        # Little round spectacles, ears, white brows and flushed cheeks.
        ring=[face(side*.218+.149*cos(a),.045+.135*sin(a),.598)
              for a in [tau*i/20 for i in range(21)]]
        m.tube(ring,.015,GOLD,7,look)
        m.tube([face(side*x,.216+.047*sin(i*pi/4),z) for i,(x,z) in
                enumerate([(.095,.55),(.148,.54),(.206,.524),(.265,.50),(.325,.48)])],
               [.021,.05,.058,.054,.024],FUR,9,look)
        m.pod(face(.40*side,-.061,.406),(.122,.07,.061),ROSE,14,7,up,right)
    m.pod(face(0,-.269,.60),(.139,.134,.069),INK,16,10,up,right)
    m.pod(face(0,-.329,.646),(.098,.047,.03),ROSE,12,8,up,right)
    for side in (-1,1):
        m.tube([face(side*x,y,z) for x,y,z in
                [(.004,-.109,.643),(.079,-.133,.66),(.154,-.148,.658),
                 (.246,-.174,.619),(.334,-.15,.577),(.383,-.115,.526)]],
               [.083,.101,.099,.085,.043,.005],FUR,11,up)
    m.pod(face(0,-.028,.628),(.132,.101,.12),'ff8d65',18,12,up,right)
    # Bent velvet cap, raised white fur hem and a pom-pom swept back by wind.
    crown=[(-1.25,1.677,.063),(-1.28,1.803,.04),(-1.33,1.956,.018),
           (-1.437,2.117,.005),(-1.58,2.257,-.007),(-1.759,2.35,-.014),
           (-1.96,2.363,-.017),(-2.117,2.27,-.036),(-2.179,2.137,-.048)]
    m.tube(path(crown),[.61,.63,.574,.492,.373,.262,.182,.12,.044],
           [WINE,RED,SCARLET,RED,RED,RED,RED,RED,WINE],24,Z)
    for i in range(22):
        puff(m,V((-1.26,1.727,.05))+orbit(i*tau/22)*.593,(.148,.142,.144),FUR)
    end=V(crown[-1])
    m.pod(end,.206,FUR,16,10)
    for i in range(8):
        puff(m,end+orbit(i*tau/8)*.136,.086,FUR,8)


def wave(m):
    m.tube(path([(0,0,0),(.133,.041,.09),(.276,.191,.161),(.351,.35,.182),
                 (.397,.456,.2),(.42,.56,.201)]),
           [.205,.22,.202,.171,.208,.185],[RED,SCARLET,RED,WINE,FUR,FUR],16,Z)
    m.pod(V((.462,.708,.203)),(.185,.24,.14),PINE,17,10,V((.26,1,0)))
    puff(m,V((.322,.712,.291)),(.128,.104,.09),PINE)
    puff(m,V((.476,.72,.339)),(.067,.07,.015),LEMON)


def reindeer(m):
    m.pod(O,(.617,.385,.335),TOFFEE,22,12)
    for i in range(3):
        for side in (-1,1):
            puff(m,V((-.37+i*.136,.13+.09*(i%2),side*(.244+.022*i))),.052,CREAM)
    m.tube(path([(-.48,.05,0),(-.659,.12,0),(-.742,.236,0),(-.792,.315,0)]),
           [.089,.107,.079,.013],CREAM,10,Y)
    m.tube(path([(.226,.035,0),(.335,.192,0),(.418,.323,0),(.459,.483,0)]),
           [.317,.306,.242,.199],[TAN,TOFFEE,TOFFEE,TOFFEE],18,Z)
    lathe(m,[(-.087,.28,WINE),(-.06,.299,RED),(.025,.284,RED),
             (.046,.274,GOLD)],18,V((.388,.294,0)),V((.446,1,0)))
    head=V((.538,.65,0))
    m.pod(head,(.381,.366,.382),TAN,22,14)
    for sign in (-1,1):
        side=Z*sign
        puff(m,V((.414,.255,.273*sign)),.085,GOLD)
        ear=V((-.432,.674,.874*sign))
        m.pod(head+side*.344+Y*.17-X*.104,(.087,.224,.128),TOFFEE,13,8,ear,X)
        m.pod(head+side*.353+Y*.175-X*.025,(.029,.154,.075),'ff9e7c',12,7,ear,X)
        # Rounded antler forks, tapering tines and a cream tip on the leader.
        branch=path([(.478,.875,.133),(.414,1.028,.164),(.356,1.186,.218),
                     (.219,1.313,.254),(.117,1.378,.262)],sign)
        m.tube(branch,[.057,.069,.061,.055,.041],BARK,9,Z)
        puff(m,branch[-1],.042,BARK)
        for start,end in [(1,(.533,1.235,.185)),(2,(.357,1.459,.234)),(3,(.198,1.479,.225))]:
            p=path([end],sign)[0]
            m.tube([branch[start],branch[start].lerp(p,.5)-X*.026,p],[.055,.048,.036],BARK,8,Z)
            puff(m,p,.036,BARK)
        normal=(X*.59+side*.81).normalized()
        eye=head+normal*.36+Y*.043
        m.pod(eye,(.106,.054,.13),FUR,14,8,normal,X)
        m.pod(eye+normal*.041,(.071,.041,.097),INK,14,8,normal,X)
        puff(m,eye+normal*.081+Y*.035,.024,'ffffff')
        puff(m,head+side*.343-Y*.076+X*.104,(.067,.046,.023),'ff7a56')
    m.pod(head+X*.286-Y*.087,(.208,.179,.256),CREAM,18,10)
    m.pod(head+X*.459-Y*.01,(.095,.079,.109),BARK,14,9)
    puff(m,head+X*.514+Y*.031+Z*.046,.021,CREAM)


def leg(m,front):
    d=1 if front else -1
    m.tube([V((d*x,y,0)) for x,y in
            [(0,0),(.007,-.131),(.159,-.328),(.105,-.426),(.058,-.549),(.043,-.66)]],
           [.139,.145,.096,.071,.071,.075],[TOFFEE,TOFFEE,TAN,TAN,FUR,FUR],10,Z)
    m.pod(V((.068*d,-.693,0)),(.114,.1,.091),BARK,11,7)


def tack(m):
    # Double traces hang with a little slack between the two brass rings.
    for side in (-1,1):
        anchors=path([(-.279,.793,-.379),(.04,.588,.54),(.419,.386,.52),
                      (.911,.319,.501),(1.43,.361,.498),(1.76,.445,.501),
                      (2.20,.456,.414),(2.82,.572,.359),(3.36,.681,.329),
                      (3.973,.901,.293)],side)
        anchors[0] = V((-.279,.793,-.379))
        for p in anchors[2:6]:
            p.z+=.262
        m.tube(anchors,.024,GILT,8,Y)
        m.tube([p-Y*.042 for p in anchors],.017,RED,7,Y)


if __name__ == '__main__':
    for name, make, offset in [('Sleigh',sled,O),('Driver',santa,O),('Mitten',wave,PIVOT),('Traces',tack,O)]:
        m=Mesh()
        make(m)
        m.finish(name,offset)
    for i,pos in enumerate([V((1.38,.126,.26)),V((3.57,.553,-.01))]):
        base='Deer'+str(i)
        m=Mesh()
        reindeer(m)
        m.finish(base,pos)
        for d in (-1,1):
            for side in (-1,1):
                m=Mesh()
                leg(m,d>0)
                name=base+('Fore' if d>0 else 'Hind')+('Near' if side>0 else 'Far')
                m.finish(name,V((.316*d,-.132,.16*side)))
                objects[name].parent=objects[base]
    mat.name='Frostpeak sleigh enamel'
    shader.inputs['Roughness'].default_value=.5
    shader.inputs['Metallic'].default_value=.025
    bpy.ops.export_scene.gltf(filepath=str(PROJECT/'public/santa.glb'),export_format='GLB',
                              export_animations=False,export_yup=True,export_vertex_color='ACTIVE')
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space=area.spaces.active
                space.shading.color_type='VERTEX'
                space.overlay.show_overlays=False
                region=space.region_3d
                region.view_perspective='ORTHO'
                region.view_location=(.25,0,.49)
                region.view_rotation=V((-.26,1,-.28)).to_track_quat('-Z','Y')
                region.view_distance=8.7
    bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT/'art/santa.blend'),compress=True)
