"""Rebuild the four Buttercup Acres toys with Blender in background mode.

blender --factory-startup -b -P art/barnyard.py

The animals face +X in a Y-up authoring frame. Each joint's pivot is at
the origin of its own mesh. Hooves, wings, tails and heads animate in JS.
"""
from pathlib import Path
from math import sin, cos, pi, tau, sqrt
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from orchard import (bpy, Mesh, PROJECT, V, X, Y, Z, O, paint, blend, lathe,
                     mat, shader, objects)

IVORY, MILK, PEARL = 'ffedd2', 'fff8eb', 'ffffff'
INK, BLACK, COCOA, UMBER = '261d37', '322b47', '4c2332', '782c26'
CHESTNUT, SORREL, GINGER, HONEY = 'a53f25', 'd86228', 'ec7d19', 'ffb32a'
ROSE, BLUSH, PEACH, PLUM = 'ef5165', 'ff9a9f', 'ffc3b5', '903449'
RED, SCARLET, GOLD, LEMON = 'cf182f', 'f53d34', 'ffb315', 'fff090'
CURRY, BRONZE, MINT, OCEAN = 'ffa915', 'be5715', '23e5bb', '127ea5'
SIDES = (-1, 1)


def xyz(x, y, z):
    return V((x, y, z))


def points(data, side=1):
    return [xyz(x, y, z * side) for x, y, z in data]


def line(m, data, sizes, tint, n=10, side=1, across=Z):
    m.tube(points(data, side), sizes, tint, n, across)


def bulb(m, center, sizes, tint, n=14, k=8, direction=Y, across=X):
    m.pod(V(center), sizes, tint, n, k, direction, across)


def part(m, name, pivot=O, parent=None):
    m.finish(name, V(pivot))
    if parent:
        objects[name].parent = objects[parent]


def profile(m, stations, surface, n=22):
    """Sweep a tailored series of softened elliptical cross-sections along X."""
    rings = []
    for x, y, h, width in stations:
        ring = []
        for j in range(n):
            angle = tau * j / n
            yd, zd = cos(angle), sin(angle)
            p = xyz(x, y + h * yd, width * zd)
            tint = surface(p, yd) if callable(surface) else surface
            ring.append((p, paint(tint) * (.93 + .14 * yd)))
        rings.append(ring)
    m.loft(rings)


def eye(m, position, direction, radius, iris=INK):
    p, facing = V(position), V(direction).normalized()
    right = Y.cross(facing).normalized()
    up = facing.cross(right)
    def layer(rad, d, h, tint, x=0, y=0, count=15):
        bulb(m, p + radius * (facing * h + right * x + up * y),
             (radius * rad, radius * d, radius * rad * 1.15), tint,
             count, 9, facing, right)
    layer(1.05, .39, 0, IVORY)
    layer(.97, .44, .1, PEARL)
    layer(.72, .29, .41, iris, 0, -.055)
    layer(.51, .18, .57, INK, .01, -.09)
    layer(.226, .097, .76, PEARL, -.17, .17, 9)
    layer(.074, .063, .72, PEARL, .21, -.29, 8)


def sculpt(m, name, tint, voxel, triangles, pivot=O, parent=None):
    """Fuse the maquette in Blender, smooth joins, then paint the resulting hide."""
    part(m, name, pivot, parent)
    model = objects[name]
    bpy.context.view_layer.objects.active = model
    model.select_set(True)
    model.data.remesh_voxel_size = voxel
    bpy.ops.object.voxel_remesh()
    smooth = model.modifiers.new('Hand softened contours', 'SMOOTH')
    smooth.factor = .62
    smooth.iterations = 11
    bpy.ops.object.modifier_apply(modifier=smooth.name)
    model.data.calc_loop_triangles()
    reduce = model.modifiers.new('Silhouette reduction', 'DECIMATE')
    reduce.ratio = min(1, triangles / len(model.data.loop_triangles))
    bpy.ops.object.modifier_apply(modifier=reduce.name)
    data = model.data
    data.polygons.foreach_set('use_smooth', [True] * len(data.polygons))
    for layer in list(data.color_attributes):
        data.color_attributes.remove(layer)
    colors = data.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='POINT')
    def albedo(v):
        x, z, y = v.co
        n = v.normal.z
        c = tint(x, y, -z)
        return (*[min(1, a*(.963 + .094*n)) for a in c], 1)
    colors.data.foreach_set('color', [v for vertex in data.vertices for v in albedo(vertex)])
    data.color_attributes.active_color_index = 0
    model.select_set(False)


def holstein():
    cream, biscuit, coal = 'fff6de', 'ffd7aa', '322638'
    # The ribcage widens behind the shoulder and draws up at the flank.
    m = Mesh()
    profile(m, [
        (-1.53,2.025,.115,.107),(-1.5,2.008,.231,.311),(-1.43,1.97,.45,.501),
        (-1.276,1.969,.615,.619),(-1.117,1.953,.707,.687),(-.877,1.945,.717,.718),
        (-.476,1.925,.738,.789),(-.175,1.889,.758,.817),(.181,1.893,.743,.802),
        (.489,1.939,.717,.731),(.792,1.991,.676,.687),(.972,2.017,.675,.671),
        (1.149,1.965,.639,.653),(1.318,1.93,.538,.525),(1.402,1.967,.403,.35),
        (1.468,2.016,.246,.21)], cream, 40)
    line(m,[(.827,1.871,0),(1.014,2.06,0),(1.213,2.241,0),(1.394,2.315,0)],
         [(.61,.636),(.622,.572),(.53,.542),(.48,.46)],cream,32)
    # The forelegs are straight below the carpus. The hind legs angle
    # forward at the stifle and back into a pair of well-defined hocks.
    for side in SIDES:
        line(m,[(1.038,2.076,.371),(1.075,1.88,.417),(1.11,1.595,.426),
                (1.137,1.421,.431),(1.16,1.13,.436),(1.189,.967,.44),
                (1.2,.869,.448),(1.177,.765,.455),(1.161,.49,.465),
                (1.144,.37,.475),(1.208,.239,.478),(1.226,.146,.48)],
             [(.267,.272),(.28,.306),(.255,.264),(.223,.217),(.173,.166),
              (.173,.173),(.188,.186),(.159,.153),(.133,.134),(.158,.159),
              (.142,.136),(.105,.099)], cream, 21, side)
        line(m,[(-1.053,2.22,.294),(-1.105,1.964,.361),(-1.113,1.728,.406),
                (-1.084,1.468,.435),(-1.093,1.265,.439),(-1.23,1.067,.45),
                (-1.318,.944,.458),(-1.327,.882,.468),(-1.302,.749,.476),
                (-1.264,.579,.482),(-1.254,.41,.485),(-1.213,.236,.485),
                (-1.176,.146,.485)],
             [(.245,.309),(.363,.394),(.331,.369),(.296,.35),(.223,.228),
              (.161,.199),(.157,.162),(.176,.173),(.151,.147),(.131,.129),
              (.145,.151),(.133,.146),(.122,.116)],cream,24,side)
    def pied(x,y,z):
        ripple = .057*sin(10*x + 7*y+z)+.045*sin(11*y - 5*x)+.04*cos(9*z+2*y)
        field = min(((x+1.184+.153*z-.13*y+.299)/.541)**2+((y-1.936)/.771)**2,
                    ((x-.638-.396*(y-2))/ .423)**2+((y-2.505-.289*z)/.65)**2,
                    ((x+.098+.122*z)/.343)**2+((y-1.579)/.327)**2,
                    ((x+.276)/.363)**2+((y-2.684)/.481)**2,
                    ((x+.622)/.446)**2+((y-2.215)/.304)**2+((z+.71)/.487)**2)
        mask = .5-(field-1+2.55*ripple)*5
        pale = blend(cream,biscuit,.07+.136*cos(y*3+x)+.19*max(0,1.2-y))
        return blend(pale,coal,mask)
    sculpt(m,'Cow',pied,.033,60000)

    m=Mesh()
    for x in [-1.189,1.223]:
        for side in SIDES:
            # Rounded, cloven hoof with a thin raised sole and recessed cleft.
            for toe in SIDES:
                rings=[]
                for h,rx,rz,tint in [(.008,.137,.077,INK),(.023,.203,.099,INK),
                                     (.053,.211,.104,COCOA),(.069,.207,.102,INK),
                                     (.126,.183,.098,coal),(.21,.149,.092,'635062'),
                                     (.237,.119,.078,COCOA),(.248,.104,.062,INK)]:
                    row=[]
                    for j in range(20):
                        a=tau*j/20
                        u,v=cos(a),-sin(a)
                        spread=.092 + .023*u + .02*(1-h/.25)
                        p=xyz(x+rx*u+.076-h*.335,h,.48*side+spread*toe+rz*v)
                        row.append((p,tint))
                    rings.append(row)
                m.loft(rings)
            for toe in SIDES:
                bulb(m,(x-.118,.309,.48*side+toe*.063),(.049,.073,.043),coal,11,7,xyz(.51,1,0))
    part(m,'CowHooves',O,'Cow')

    m=Mesh()
    bulb(m,(-.675,1.281,0),(.399,.236,.491),'f8ada6',29,17)
    for a in SIDES:
        for b in SIDES:
            line(m,[(-.659+.128*a,1.133,.158*b),(-.661+.146*a,1.038,.169*b),
                    (-.661+.147*a,.961,.176*b),(-.661+.148*a,.943,.178*b)],
                 [.097,.061,.045,.02],['f8ada6','fda49d','ec7c88','ce6472'],16)
    part(m,'CowUdder',O,'Cow')
    m=Mesh()
    line(m,[(0,0,0),(-.143,-.108,0),(-.227,-.291,.021),(-.25,-.524,.043),
            (-.246,-.77,.144),(-.294,-.933,.226),(-.408,-1.082,.302)],
         [.107,.081,.066,.059,.055,.049,.048],cream,14)
    for i in range(-2,3):
        line(m,[(-.361,-1.021,.285),(-.427,-1.12,.317+.035*i),
                (-.569,-1.229,.351+.041*i),(-.738,-1.318+.04*i,.365+.039*i),
                (-.85+.023*i,-1.256+.05*i,.404+.042*i)],
             [.027,.068,.084,.057,.006],coal if i%2 else '44273c',11)
    part(m,'CowTail',(-1.39,2.32,0),'Cow')

    # A piped red leather collar following the slope of the neck.
    m=Mesh()
    along=xyz(.78,.625,0).normalized()
    down=along.cross(Z)
    origin=xyz(1.175,2.207,0)
    def around(a,t=0,h=0):
        # Tuck the strap behind the cheek on the side the cow looks towards.
        relief=max(0,sin(a))**2
        return origin+along*t+Z*((.626+h)*sin(a)-.115*relief)+down*((.673+h)*cos(a))-X*(.108*relief)
    rings=[]
    for t,h,tint in [(-.139,-.04,COCOA),(-.135,.011,COCOA),(-.126,.025,'f59c3e'),
                     (-.111,.025,SCARLET),(-.093,.012,RED),(.09,.012,RED),
                     (.109,.025,SCARLET),(.121,.026,'f59c3e'),(.131,.009,COCOA),(.131,-.036,COCOA)]:
        rings.append([(around(-i*tau/56,t,h),tint) for i in range(56)])
    m.loft(rings,False)
    for i in range(36):
        a=tau*i/36
        for t in [-.076,.075]:
            m.tube([around(a+j*.046,t,.017) for j in [-1,0,1]],.009,IVORY,6)
    part(m,'CowCollar',O,'Cow')

    m=Mesh()
    for i in range(-5,6):
        bulb(m,around(i*.304,0,.03),.039,GOLD,10,7)
    link=around(0,0,.039)
    m.tube([link+X*(.096*sin(i*tau/23))+Y*(.096*cos(i*tau/23)-.075)
            for i in range(24)],.029,GOLD,10,Z)
    part(m,'CowRivets',O,'Cow')
    m=Mesh()
    lathe(m,[(-.384,.106,BRONZE),(-.379,.203,HONEY),(-.374,.233,GOLD),
             (-.341,.251,LEMON),(-.317,.243,GOLD),(-.301,.21,BRONZE),
             (-.249,.188,GOLD),(-.122,.156,HONEY),(-.074,.136,GOLD),
             (-.053,.119,LEMON),(-.041,.084,HONEY),(-.008,.064,GOLD),(.01,.062,BRONZE)],31)
    for i in range(9):
        a=tau*i/9
        bulb(m,(.168*cos(a),-.19,.168*sin(a)),(.02,.031,.02),LEMON,9,6)
    bulb(m,(0,-.409,0),.067,BRONZE)
    part(m,'CowBell',link-Y*.141,'Cow')

    # A broad brow, tapered bridge and cheeks share a continuous surface.
    m=Mesh()
    profile(m,[(-.493,.114,.146,.231),(-.425,.149,.301,.359),(-.346,.115,.427,.46),
               (-.172,.092,.553,.587),(.061,.067,.608,.671),(.245,.047,.55,.609),
               (.401,-.016,.498,.554),(.535,-.101,.414,.505),
               (.694,-.201,.35,.416),(.787,-.289,.256,.33)],cream,36)
    for side in SIDES:
        bulb(m,(.404,-.09,.348*side),(.246,.27,.25),cream,19,12)
        bulb(m,(.308,.22,.346*side),(.21,.236,.195),cream,18,11)
    def face_paint(x,y,z):
        patch = ((z-.433+.288*y)/.302)**2+((y-.187+.16*x)/.392)**2
        spot = .058*cos(17*x+10*y+13*z)+.127*sin(8*z+8*x-5*y)
        rose = min(1,max(0,1-((y+.092)/.157)**2-((abs(z)-.524)/.142)**2))
        shade = blend(cream,'f99683',rose*.88)
        return blend(shade,coal,(1.06-patch+spot)*6)
    sculpt(m,'CowHead',face_paint,.021,30000,(1.521,2.273,.163),'Cow')

    # The muzzle is two merged lobes, with a heart-shaped dip at the top.
    m=Mesh()
    bulb(m,(.743,-.261,0),(.277,.211,.413),BLUSH,26,17)
    for side in SIDES:
        bulb(m,(.787,-.213,.236*side),(.254,.218,.314),BLUSH,25,16)
    bulb(m,(.711,-.426,0),(.22,.123,.343),BLUSH,24,12)
    def rose_paint(x,y,z):
        mouth = max(0,min(1,-(y+.194)*2.65))
        return blend('ffacc0','ed696b',mouth)
    sculpt(m,'CowMuzzle',rose_paint,.014,10800,O,'CowHead')
    m=Mesh()
    for side in SIDES:
        # Rounded rims roll down into the recessed nose. Liner and wall
        # follow the same lopsided bean-shaped outline.
        n=xyz(1,.26,.123*side).normalized()
        u=Y.cross(n).normalized()
        v=n.cross(u)
        p=xyz(1.015,-.14,.216*side)
        rings=[]
        for r,d,col in [(1.48,-.031,BLUSH),(1.2,.012,PEACH),(.974,.024,'f88689'),
                        (.796,.024,PLUM),(.58,.018,'793242'),(.1,.014,COCOA)]:
            row=[]
            for j in range(20):
                a=tau*j/20
                h=sin(a)
                w=cos(a)*(.97-.149*h) + .335*h*side
                row.append((p+u*(.073*w*r)+v*(.089*h*r)+n*d,col))
            rings.append(row)
        m.loft(rings,False)
        for i in range(3):
            bulb(m,(.998-.019*i,-.247-.029*(i%2),(.371+.036*i)*side),
                 (.011,.017,.016),PEACH,8,6)
    smile=[(.998,-.368,-.206),(.991,-.385,-.17),(.976,-.404,-.108),(.969,-.412,0),
           (.976,-.404,.108),(.991,-.385,.17),(.998,-.368,.206)]
    line(m,smile,[.011,.021,.022,.023,.022,.021,.011],PLUM,10,1,X)
    part(m,'CowNose',O,'CowHead')

    for side, label in [(-1,'Far'),(1,'Near')]:
        m=Mesh()
        eye(m,O,(1,.056,.652*side),.162,'5f2a25')
        part(m,'CowEye'+label,(.467,.154,.4*side),'CowHead')
        m=Mesh()
        # A lifted outer corner and small curved brow give the cow a curious look.
        line(m,[(.461,.349,.292),(.449,.383,.339),(.424,.395,.395),
                (.38,.387,.45),(.341,.349,.504)],[.006,.022,.025,.02,.005],
             '6b3b37' if side<0 else '180e20',10,side)
        line(m,[(.447,.257,.541),(.441,.263,.572),(.426,.303,.604)],
             [.019,.014,.003],INK,9,side)
        part(m,'CowBrow'+label,O,'CowHead')
        m=Mesh()
        # Curled leaf cross-section with a recessed pink lining and a pale lip.
        rings=[]
        for z,y,width in [(0,.0,.061),(.13,.009,.137),(.239,.026,.188),
                          (.357,.047,.192),(.456,.09,.151),(.568,.145,.081),
                          (.606,.194,.015)]:
            ring=[]
            for h,d,tint in [(-1,.03,coal),(-.92,.17,coal),(-.772,.24,'f49f8d'),
                             (-.64,.133,BLUSH),(-.43,-.128,ROSE),(0,-.181,'e66d79'),
                             (.52,.038,BLUSH),(.735,.306,PEACH),(.869,.294,coal),
                             (1,.123,coal),(.85,-.278,coal),(0,-.48,'512b30'),(-.78,-.31,coal)]:
                ring.append((xyz(d*width+.045*sin(z*7),y+h*width,z*side),tint))
            rings.append(ring if side>0 else ring[::-1])
        m.loft(rings)
        part(m,'CowEar'+label,(.03,.168,.469*side),'CowHead')
        m=Mesh()
        line(m,[(-.021,.39,.324),(-.04,.482,.398),(-.084,.551,.476),
                (-.103,.67,.539),(-.074,.789,.564),(-.022,.864,.565)],
             [.14,.132,.113,.083,.045,.009],
             ['ad653f','de9550','ebae5a','ffe19b',LEMON,IVORY],21,side)
        part(m,'CowHorn'+label,O,'CowHead')

    m=Mesh()
    for i in range(-2,3):
        z=.118*i
        drop=.049*abs(i)
        line(m,[(-.137,.601-drop,z),(.009,.684-drop,z-.036),
                (.172,.676-drop,z),(.309,.616-drop,z+.111),
                (.393,.499-drop,z+.131),(.408,.421-drop,z+.083)],
             [.054,.124,.135,.103,.071,.011],[biscuit,cream,MILK,cream,cream,biscuit],14)
    part(m,'CowFringe',O,'CowHead')

def runner_legs(base, pivot, length, horse):
    """The two links can be posed from the exact hoof or paw contact point."""
    for sign in SIDES:
        for side in SIDES:
            name = base + ('Fore' if sign > 0 else 'Hind') + ('Near' if side > 0 else 'Far')
            m = Mesh()
            l = length
            r = .144 if horse else .102
            h = sign * (.034 if horse else .016)
            line(m,[(0,.23*l,0),(-h,0,0),(-h,-.18*l,0),
                     (h,-.5*l,0),(0,-.912*l,0),(0,-1.08*l,0)],
                 [.74*r,1.34*r,1.43*r,1.05*r,.62*r,.48*r],
                 [SORREL,CHESTNUT,SORREL,SORREL,SORREL,CHESTNUT] if horse else GINGER, 12)
            part(m, name, (sign*pivot[0], pivot[1], side*pivot[2]), base)
            m = Mesh()
            line(m,[(0,.08*l,0),(0,-.02*l,0),(0,-.427*l,0),
                    (-.022,-.648*l,0),(.016,-.921*l,0),(0,-l,0)],
                 [.474*r,.65*r,.444*r,.534*r,.53*r,.34*r],
                 [SORREL,CHESTNUT,SORREL,IVORY,MILK,IVORY] if horse else
                 [GINGER,GINGER,HONEY,IVORY,IVORY,MILK], 12)
            if horse:
                lathe(m,[(-.07,.098,INK),(-.052,.124,INK),(.013,.109,COCOA),(.069,.08,COCOA)],
                      13, xyz(.03,-l,0))
            else:
                bulb(m,(.028,-l+.02,0),(.136,.082,.107),IVORY,12)
                for j in range(3):
                    bulb(m,(.132,-l-.006,(j-1)*.056),(.045,.054,.041),MILK,8,5)
            part(m, name+'Foot', (0,-l,0), name)


def pony():
    m = Mesh()
    profile(m,[(-1.102,1.539,.12,.17),(-1.042,1.501,.284,.319),
               (-.89,1.482,.41,.396),(-.61,1.481,.52,.426),
               (-.35,1.446,.488,.435),(-.1,1.412,.451,.439),
               (.24,1.415,.466,.437),(.54,1.465,.48,.452),
               (.777,1.475,.415,.391),(.937,1.48,.29,.26),(.98,1.535,.156,.132)],SORREL,24)
    # The crest follows the poll to the withers with a fan of overlapping curls.
    line(m,[(.461,1.427,0),(.506,1.704,0),(.674,1.898,0),(.805,2.117,0),
            (.987,2.257,0),(1.171,2.292,0)],[(.414,.45),(.414,.403),(.374,.362),
            (.303,.315),(.29,.284),(.213,.184)],SORREL,21)
    for i in range(8):
        t=i/7
        p=xyz(.148+.807*t,1.831+.77*t,0)
        q=p-X*(.312+.04*sin(i)) - Y*(.08-.174*t)
        m.tube([p,p.lerp(q,.41)+Y*.037,q,q-X*.125-Y*.061],
               [(.086,.126),(.157,.173),(.08,.108),(.006,.009)],
               [COCOA,COCOA,UMBER,COCOA],11,Z)
    part(m,'Pony')
    runner_legs('Pony',(.637,1.339,.265),.68,True)

    m=Mesh()
    for i in [-1,0,1]:
        line(m,[(0,0,0),(-.184,.073,i*.042),(-.392,.018,i*.093),
                (-.623,-.143,i*.116),(-.873,-.202+i*.112,i*.128),
                (-.992-i*.049,-.158+i*.136,i*.106)],
             [.121,.158,.15,.142,.08,.008],[COCOA,UMBER,COCOA,COCOA,UMBER,UMBER],13)
    part(m,'PonyTail',(-.948,1.739,0),'Pony')

    m=Mesh()
    profile(m,[(-.286,.063,.151,.208),(-.194,.086,.284,.288),
               (.003,.077,.338,.343),(.14,.059,.322,.357),
               (.26,.017,.302,.326),(.446,-.096,.239,.277),
               (.567,-.144,.202,.24),(.611,-.161,.161,.218)],SORREL)
    # Ivory blaze over a soft muzzle and a lifted forelock.
    line(m,[(.12,.364,0),(.222,.328,0),(.314,.244,0),(.49,.082,0),
            (.596,.042,0)],[(.11,.056),(.113,.06),(.075,.054),(.059,.061),(.107,.084)],IVORY,12)
    bulb(m,(.589,-.14,0),(.22,.216,.304),IVORY,23,14)
    for side in SIDES:
        line(m,[(-.063,.255,.17),(-.073,.416,.209),(-.081,.535,.244),(-.083,.637,.289)],
             [.091,.116,.089,.009],CHESTNUT,14,side)
        bulb(m,(.002,.457,.232*side),(.041,.139,.068),ROSE,14,8,xyz(-.14,1,.31*side))
        eye(m,(.258,.08,.286*side),(.526,.04,side),.103,COCOA)
        bulb(m,(.731,-.055,.187*side),(.013,.045,.054),COCOA,13,9,xyz(.46,1,.25*side),xyz(.84,0,.54*side))
        line(m,[(.697,-.235,.202),(.667,-.238,.243),(.606,-.221,.275),
                (.565,-.178,.299)],[.006,.014,.015,.006],UMBER,9,side)
    for i in (-1,0,1):
        line(m,[(-.124,.358,.085*i),(.047,.446,.14*i),(.175,.407,.124*i),
                (.24,.314,.175*i),(.242,.263,.204*i)],
             [.113,.115,.084,.063,.01],COCOA,12)
    part(m,'PonyHead',(.984,2.24,0),'Pony')


def corgi():
    m=Mesh()
    def coat(p, yd):
        if p.x > .25 or yd < -.51:
            return IVORY
        return CHESTNUT if yd > .5 and p.x < .1 else GINGER
    profile(m,[(-.692,.606,.127,.123),(-.601,.62,.249,.242),(-.49,.62,.301,.288),
               (-.26,.621,.28,.291),(-.09,.626,.26,.26),(.15,.64,.256,.256),
               (.262,.65,.297,.292),(.37,.658,.326,.33),(.554,.662,.301,.276),
               (.649,.68,.193,.191)],coat)
    # The collar and brass tag are mounted on the same axis as the ruff.
    line(m,[(.417,.675,0),(.466,.73,0),(.548,.82,0),(.568,.827,0)],
         [.3,.328,.333,.315],[OCEAN,OCEAN,MINT,OCEAN],22)
    bulb(m,(.709,.539,0),(.031,.091,.081),GOLD)
    for i in range(5):
        bulb(m,(.555,.631-.067*(i%2),.127*(i-2)),(.113,.182,.105),MILK,
             12,7,xyz(-.62,1,.18*(i-2)))
    part(m,'Dog')
    runner_legs('Dog',(.394,.514,.181),.26,False)
    m=Mesh()
    line(m,[(0,0,0),(-.139,.048,0),(-.278,.16,0),(-.33,.292,0),
            (-.315,.438,0),(-.18,.512,0),(-.066,.458,0)],
         [.103,.131,.109,.126,.119,.078,.018],
         [GINGER,GINGER,GINGER,HONEY,IVORY,MILK,MILK],14)
    part(m,'DogTail',(-.578,.697,0),'Dog')
    m=Mesh()
    bulb(m,(.013,.071,0),(.364,.358,.422),GINGER,26,17)
    for side in SIDES:
        ear=[(-.061,.144,.233),(-.051,.275,.312),(-.058,.465,.39),
             (-.093,.611,.445),(-.123,.677,.457)]
        line(m,ear,[(.164,.106),(.172,.121),(.133,.086),(.068,.056),(.015,.017)],
             [GINGER,UMBER,CHESTNUT,CHESTNUT,CHESTNUT],17,side)
        line(m,[(.04,.292,.301),(.033,.368,.34),(.004,.474,.388),(-.067,.593,.426)],
             [(.071,.027),(.107,.034),(.08,.035),(.024,.012)],BLUSH,12,side)
        bulb(m,(.096,-.059,.219*side),(.225,.179,.168),MILK,17,10)
        eye(m,(.29,.109,.208*side),(1,.006,.56*side),.096)
        bulb(m,(.236,.25,.225*side),(.037,.045,.086),HONEY,11,7,Y,xyz(.81,.125,.54*side))
    line(m,[(.406,-.025,0),(.378,.084,0),(.357,.187,0),(.276,.292,0),(.162,.382,0)],
         [(.094,.034),(.068,.033),(.061,.035),(.059,.034),(.029,.033)],IVORY,12)
    bulb(m,(.345,-.138,0),(.108,.113,.132),COCOA)
    bulb(m,(.419,-.194,0),(.053,.108,.088),ROSE,14,10,xyz(-.772,1,0))
    for side in SIDES:
        bulb(m,(.321,-.044,.088*side),(.153,.111,.144),MILK,18,11)
        for i in range(3):
            bulb(m,(.448-i*.012,-.038-.028*(i%2),(.119+.024*i)*side),.009,BRONZE,7,5)
    bulb(m,(.461,.023,0),(.086,.079,.128),INK,18,12)
    bulb(m,(.531,.069,.026),(.017,.015,.049),PEARL,10,6)
    part(m,'DogHead',(.53,.937,0),'Dog')

def hen():
    m = Mesh()
    profile(m,[(-.523,.632,.058,.081),(-.443,.556,.217,.196),(-.304,.512,.286,.289),
               (-.121,.47,.312,.33),(.106,.481,.299,.331),(.266,.529,.247,.257),
               (.364,.558,.196,.183),(.402,.608,.067,.083)],IVORY,17)
    for i in [-1,0,1]:
        line(m,[(-.366,.541,0),(-.468,.667,i*.087),(-.552,.824-.074*i*i,i*.121),
                (-.605,.913-.099*i*i,i*.145),(-.678,.96-.11*i*i,i*.169)],
             [.126,.119,.099,.063,.006], ['dd702d',GINGER,HONEY,CURRY,LEMON],10)
    part(m,'Hen')
    m=Mesh()
    bulb(m,(.002,.048,0),(.277,.282,.266),MILK,18,12)
    for side in SIDES:
        eye(m,(.193,.104,.161*side),(.632,.066,.813*side),.093)
        bulb(m,(.129,-.006,.215*side),(.018,.048,.077),BLUSH,10,7,Y,xyz(.619,0,.785*side))
        bulb(m,(.19,-.173,.056*side),(.076,.124,.066),SCARLET,12,8)
    for i in range(3):
        bulb(m,(-.169+.123*i,.312+.052*i,0),(.084,.111+.031*i,.059),
             SCARLET,12,7,xyz(-.44,1,0))
    line(m,[(.19,-.035,0),(.277,-.051,0),(.361,-.053,0),(.395,-.047,0)],
         [(.094,.038),(.108,.058),(.056,.026),(.03,.017)],GINGER)
    line(m,[(.209,.009,0),(.28,.023,0),(.382,.006,0),(.43,-.014,0)],
         [(.095,.062),(.113,.06),(.075,.034),(.007,.005)],HONEY,13)
    part(m,'HenHead',(.202,.755,0),'Hen')
    for side in SIDES:
        label='Near' if side>0 else 'Far'
        m=Mesh()
        bulb(m,(-.109,-.101,.047*side),(.261,.166,.094),MILK,14,9,xyz(.164,1,0))
        for i in range(3):
            bulb(m,(-.171+.127*i,-.202-.012*i,.113*side),(.078,.173,.046),
                 IVORY,11,7,xyz(.823-.36*i,1,.085*side))
        part(m,'HenWing'+label,(.072,.581,.231*side),'Hen')
        m=Mesh()
        line(m,[(0,0,0),(-.018,-.142,0),(.016,-.242,0)],[.044,.034,.028],GINGER)
        for i in [-1,0,1]:
            line(m,[(.003,-.215,0),(.036,-.236,.031*i),
                    (.142-.035*i*i,-.25,.078*i)],[.024,.037,.011],HONEY,7)
        part(m,'HenLeg'+label,(-.038,.269,.121*side),'Hen')


if __name__ == '__main__':
    holstein()
    pony()
    corgi()
    hen()
    mat.name = 'Buttercup Acres • hand-painted enamel'
    shader.inputs['Roughness'].default_value = .54
    shader.inputs['Metallic'].default_value = .014
    # Leave space for inspecting the individual toys in Blender. In-game the
    # root placement comes from the current road sample and its local frame.
    for name, x in [('Cow', -3.1), ('Pony', 1.36), ('Dog', 4.1), ('Hen', 5.86)]:
        objects[name].location.x = x
    bpy.ops.export_scene.gltf(filepath=str(PROJECT/'public/barnyard.glb'), export_format='GLB',
                              export_animations=False, export_yup=True, export_vertex_color='ACTIVE')
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.shading.color_type = 'VERTEX'
                space.overlay.show_overlays = False
                region = space.region_3d
                region.view_perspective = 'ORTHO'
                region.view_location = (.55, 0, 1.35)
                region.view_rotation = V((-.43,1,-.28)).to_track_quat('-Z','Y')
                region.view_distance = 11.6
    bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT/'art/barnyard.blend'),compress=True)
