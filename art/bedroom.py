"""Rebuild Wind Rush's nursery with blender -b --factory-startup -P art/bedroom.py.

The toys stand on Y=0, facing +Z. One modelling unit is a decimetre.
The course scales the room to its toy occupants.
"""
import sys
from pathlib import Path
from math import cos, sin, tau, pi, sqrt, copysign
from random import Random
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from orchard import (bpy, Mesh, V, X, Y, Z, O, PROJECT, bake_light, objects, paint, blend,
                     lathe, radial, blender, GILT, LEMON, CREAM, INDIGO)

rand=Random(5413)
INK='322041'
CHERRY='eb2644'
TANGERINE='ff7945'
PINK='ee5987'
MINT='23cba8'
TEAL='078c95'
SKY='4bd1ef'
COBALT='2853af'
PLUM='7644a0'
IVORY='fff1cc'
BUTTER='ffdf82'
HONEY='eaa059'
MAPLE='c66f3e'
OAK='94402f'
CHOC='53283b'
RUST='9e383c'
COLORS=[CHERRY,MINT,LEMON,COBALT,TANGERINE,PINK,PLUM,TEAL]


def board(m,p,w,h,d,c,r=.08,right=X,up=Y):
    """Roundover across all 12 edges of a piece of painted timber."""
    side=right.cross(up)
    r=min(r,h*.47,w*.47,d*.47)
    rings=[]
    for level,shrink,t in [(-h*.5,r*.86,.64),(-h*.5+.28*r,.28*r,.82),
                           (-h*.5+r,0,.91),(h*.5-r,0,.98),
                           (h*.5-.28*r,.28*r,1.05),(h*.5,r*.86,1.08)]:
        ring=[]
        for i in range(4):
            x=1 if i in (0,3) else -1
            z=-1 if i in (0,1) else 1
            for j in range(4):
                a=pi*.5*(i+j/3)
                u=x*(w*.5-r)+cos(a)*(r-shrink)
                v=z*(d*.5-r)-sin(a)*(r-shrink)
                ring.append((p+right*u+side*v+up*level,paint(c)*t))
        rings.append(ring)
    m.loft(rings)


def cord(m,a,b,r,c,n=8):
    m.tube([a,a.lerp(b,.066),a.lerp(b,.934),b],[r*.89,r,r,r*.89],c,n)


def star(m,p,r,n=Z,c=LEMON):
    side=Y.cross(n) if abs(n.y)<.8 else X
    up=n.cross(side)
    rings=[]
    for z,rad,col in [(-.1,.81,MAPLE),(.045,1,GILT),(.118,.94,c),(.214,.682,c),(.274,.27,IVORY)]:
        row=[]
        for i in range(10):
            a=tau*i/10
            d=up*cos(a)-side*sin(a)
            row.append((p+r*(d*(rad*(.59 if i%2 else 1))+n*z),col))
        rings.append(row)
    m.loft(rings)


def teddy():
    m=Mesh()
    beads=Mesh()
    fur='cf7141'
    tan='ee8b4a'
    paw='ffc180'
    blush='e66558'
    # Soft crown and plump cheeks with pinched seams around the jaw.
    rings=[]
    for j in range(23):
        a=pi*(j/22-.5)*.995
        h=sin(a)
        row=[]
        for i in range(40):
            q=tau*i/40
            swell=cos(a)**.87*(1-.094*h-.018*abs(sin(q)))
            x=1.478*sin(q)*swell
            z=1.138*cos(q)*swell
            p=V((x,3.54+1.264*h+.043*sin(q)*swell,z+.081))
            c=blend(fur,tan,.45+.37*h+.15*cos(q))
            row.append((p,c))
        rings.append(row)
    m.loft(rings)
    m.pod(Y*1.578,(1.292,1.528,1.063),fur,25,17)
    m.pod(Y*1.487+Z*.692,(.907,1.074,.44),paw,20,13)
    m.pod(Y*3.235+Z*1.056,(.762,.538,.414),paw,24,16)
    m.pod(Y*3.399+Z*1.444,(.305,.199,.166),CHOC,18,11)
    m.pod(Y*3.468+Z*1.582-X*.109,(.064,.037,.021),IVORY,8,5)
    cord(m,V((0,3.186,1.472)),V((0,3.356,1.469)),.031,CHOC)
    for sign in (-1,1):
        ear=V((sign*1.073,4.489+.033*sign,.036))
        m.pod(ear,(.605,.617,.402),fur,20,12)
        m.pod(ear+Z*.273,(.43,.431,.155),paw,18,10)
        m.pod(ear+Z*.315,(.345,.351,.135),'c96745',16,9)
        # Inset bead eyes, little lacquer glints and embroidered smile.
        eye=V((sign*.557,3.69+sign*.01,1.152))
        beads.pod(eye,(.153,.212,.135),INK,20,13)
        beads.pod(eye+V((-.051,.082,.107)),.049,'fffef4',9,5)
        beads.pod(eye+V((.042,-.067,.12)),.019,'f5faff',7,4)
        m.pod(V((sign*.934,3.332,.961)),(.198,.09,.054),blush,14,7)
        m.tube([V((sign*u,3.168-.091*sin(pi*u/.34),1.472-.394*u*u)) for u in (j*.031 for j in range(12))],
               .03,CHOC,7)
        m.tube([V((sign*x,y,z)) for x,y,z in
                [(.76,2.284,.037),(1.05,2.224,.146),(1.476,2.05,.318),(1.646,1.72,.476),
                 (1.732,1.461,.595),(1.748,1.322,.68),(1.734,1.256,.72)]],
               [.309,.442,.442,.453,.38,.237,.061],fur,14)
        foot=V((1.038*sign,.758,.838))
        m.pod(foot,(.776,.793,.755),tan,21,14)
        m.pod(foot+Z*.602,(.597,.631,.193),paw,18,13)
        m.pod(foot+Z*.787-Y*.103,(.342,.261,.049),blush,14,7)
        for j in [-1,0,1]:
            m.pod(foot+Z*(.77-.033*abs(j))+Y*(.293-.042*abs(j))+X*j*.252,(.103,.122,.043),blush,9,6)
        # Pleated ribbon and a cream pinstripe on each wing of the bow.
        axis=V((sign,.119,.086)).normalized()
        p=V((0,2.381,1.009))
        m.tube([p+axis*d for d in [.04,.256,.512,.586,.615,.732,.835,.89]],
               [(r,r*.41) for r in [.127,.219,.345,.359,.363,.39,.357,.26]],
               [RUST,CHERRY,CHERRY,IVORY,IVORY,CHERRY,CHERRY,'b02044'],16,Y)
        m.tube([p+V((.22*sign,-.111,-.037)),p+V((.324*sign,-.39,.062)),
                p+V((.511*sign,-.59,.096)),p+V((.601*sign,-.632,.117))],
               [(.155,.077),(.196,.061),(.219,.041),(.205,.021)],CHERRY,9)
        for j in range(13):
            a=.68+j*.14
            mid=foot+V((.658*cos(a),.689*sin(a),.499))
            cord(m,mid,mid+V((-.046*sin(a),.044*cos(a),0)),.014,IVORY,5)
    m.pod(V((0,2.368,1.086)),(.248,.25,.164),CHERRY,14,9)
    for i in range(3):
        lathe(beads,[(-.036,.084,INK),(0,.111,COBALT),(.025,.099,GILT)],12,V((0,1.16+.299*i,1.128)),Z)
    # Running stitches join the two crown panels. Double rows on the ears
    # and contrasting thread across the bridge of the nose read up close.
    for sign in [-1,1]:
        for i in range(23):
            def stitch(a):
                q=sign*(.95+.059*cos(a*3.1))
                swell=cos(a)**.87*(1-.094*sin(a)-.018*abs(sin(q)))
                return V((1.478*sin(q)*swell,3.54+1.264*sin(a)+.043*sin(q)*swell,1.138*cos(q)*swell+.084))
            a=i*.079-.57
            cord(m,stitch(a),stitch(a+.049),.0135,BUTTER,5)
        ear=V((sign*1.073,4.489+.033*sign,.036))
        for i in range(25):
            a=i*tau/25
            q=ear+V((.407*cos(a),.413*sin(a),.339))
            cord(m,q,q+V((-.061*sin(a),.061*cos(a),0)),.016,IVORY,5)
    for i in range(33):
        a=i*tau/33
        x,y=.65*cos(a),.456*sin(a)
        p=V((x,y+3.235,1.276))
        cord(m,p,p+V((-.072*sin(a),.052*cos(a),-.003)),.0115,MAPLE,5)
    for i in range(10):
        a=(i-4.5)*.043
        z=1.444+.166*sqrt(1-(a/.305)**2)
        m.tube([V((a,3.399+y,z-.091*(y/.199)**2)) for y in (-.123,-.047,.031,.128)],
               .009,'77453b',5)
    m.finish('Teddy')
    beads.finish('Beads')


def beachball():
    m=Mesh()
    rings=[]
    for j in range(29):
        a=pi*(j/28-.5)*.997
        row=[]
        for i in range(72):
            t=i/12
            q=t*pi/3
            rv=cos(a)*(1-.012*cos(tau*t))
            c=[CHERRY,IVORY,SKY,IVORY,LEMON,IVORY][int(t)]
            row.append((V((rv*sin(q),1+sin(a),rv*cos(q))),paint(c)*(.96+.1*sin(a))))
            if i%12==11:
                q=(t+1/12-.001)*pi/3
                row.append((V((rv*sin(q),1+sin(a),rv*cos(q))),c))
        rings.append(row)
    m.loft(rings)
    for sign in [-1,1]:
        lathe(m,[(.965,.267,COBALT),(.974,.26,SKY),(.999,.055,SKY)],22,Y,sign*Y)
    lathe(m,[(1,.041,INK),(1.012,.052,IVORY),(1.018,.024,HONEY)],12,Y,Y)
    m.finish('BeachBall')


def blocks():
    letters=[
        [[(-.29,-.34),(0,.34),(.29,-.34)],[(-.17,-.135),(.17,-.135)]],
        [[(-.204,-.34),(-.204,.34),(.05,.34),(.182,.295),(.231,.169),(.198,.077),(.062,0),(-.204,0)],
         [(.062,0),(.22,-.049),(.267,-.154),(.214,-.283),(.078,-.34),(-.204,-.34)]],
        [[(.236,.229),(.112,.341),(-.096,.338),(-.238,.207),(-.29,.028),(-.255,-.179),
          (-.117,-.31),(.088,-.346),(.24,-.236)]],
    ]
    for k,color in enumerate((CHERRY,COBALT,MINT)):
        m=Mesh()
        p=Y*.72
        board(m,p,1.44,1.44,1.44,color,.135)
        for j,n in enumerate([Z,X,-Z,-X,Y]):
            side=Y.cross(n) if j<4 else X
            up=n.cross(side)
            board(m,p+n*.722,1.144,.062,1.144,IVORY,.043,side,n)
            if j==4:
                star(m,p+n*.77,.47,n,color)
                continue
            for stroke in letters[(j+k)%3]:
                pts=[p+n*.772+side*x+up*y for x,y in stroke]
                m.tube(pts,.084,color,10,n)
                for v in [pts[0],pts[-1]]:
                    m.pod(v,.084,color,7,5)
        m.finish('Block'+'ABC'[k])


def books():
    # Hardback with a pressed rounded spine, headbands, page groups and
    # gilt tooling. The binding is along X, with the title facing +Z.
    for k,color in enumerate([CHERRY,COBALT,TEAL,TANGERINE,PLUM]):
        m=Mesh()
        for y in [.027,.433]:
            board(m,Y*y,2.88,.054,2.06,color,.023)
        p=Z*.981+Y*.23
        cord(m,p-X*1.436,p+X*1.436,.216,color,15)
        for x in [-1.26,-1.15,.85,1.243]:
            p=V((x,.23,.981))
            lathe(m,[(-.032,.212,MAPLE),(-.012,.224,GILT),(.024,.225,LEMON),(.032,.21,MAPLE)],14,p,X)
        for j in range(5):
            board(m,Y*(.094+j*.068)-Z*.045,2.716+rand.uniform(-.041,.039),.069,
                  1.81+rand.uniform(-.043,.042),blend(BUTTER,IVORY,.5+.18*(j%3)),.023)
        board(m,V((-.1,.228,1.188)),1.18,.246,.035,blend(INK,color,.371),.014)
        for x in [-.541,.333]:
            star(m,V((x,.229,1.215)),.088)
        for y,w in [(.188,.439),(.266,.689)]:
            cord(m,V((-.093-w*.5,y,1.215)),V((-.093+w*.5,y,1.215)),.021,BUTTER,6)
        p=Y*.469+X*.21-Z*.062
        lathe(m,[(0,.611,MAPLE),(.017,.554,LEMON),(.031,.523,IVORY),(.041,.413,COBALT)],30,p,Y)
        star(m,p+Y*.071,.364,Y)
        for side in (-1,1):
            for x in (-1,1):
                star(m,V((x*1.188,.464,side*.764)),.115,Y)
        m.finish('Book'+str(k))


def art_supplies():
    m=Mesh()
    lathe(m,[(-.02,.424,COBALT),(0,.475,TEAL),(.044,.481,TEAL),(.221,.489,MINT),
             (.341,.508,'1ac1df'),(.624,.517,SKY),(.791,.538,IVORY),(.845,.544,LEMON),
             (.93,.55,TANGERINE),(1.084,.571,CHERRY),(1.126,.529,IVORY),(1.114,.503,TEAL),
             (.972,.493,COBALT),(.134,.424,INDIGO)],28)
    for i in range(7):
        direction=radial(i*tau/7)
        p=direction*.486+Y*.476
        star(m,p,.152,direction)
    for i in range(12):
        d=radial(i*2.39)
        tilt=rand.uniform(.169,.422) if i<9 else .089
        axis=(Y+d*tilt).normalized()
        h=rand.uniform(1.7,2.19)
        c=COLORS[i%8]
        lathe(m,[(.42,.09,c),(h-.35,.091,c),(h-.329,.09,LEMON),(h-.302,.091,c),
                 (h,.091,c),(h+.01,.092,HONEY),(h+.198,.043,IVORY),
                 (h+.209,.036,c),(h+.32,.009,c)],6,O,axis)
    m.finish('Pencils')


def rocket():
    m=Mesh()
    lathe(m,[(.19,.404,INK),(.238,.441,GILT),(.284,.44,TANGERINE),(.497,.319,CHOC),
             (.568,.527,COBALT),(.711,.616,SKY),(.832,.654,LEMON),(.924,.697,CREAM),
             (1.373,.794,IVORY),(1.872,.816,IVORY),(2.317,.764,IVORY),(2.664,.614,TEAL),
             (2.782,.551,SKY),(2.83,.544,RUST),(2.861,.53,CHERRY),(3.116,.368,CHERRY),
             (3.327,.216,'ff5548'),(3.451,.111,TANGERINE),(3.497,.036,LEMON)],29)
    for i in range(3):
        d=radial(i*tau/3)
        p=d*.804+Y*1.882
        lathe(m,[(-.141,.406,COBALT),(-.013,.435,TEAL),(.051,.427,SKY),(.091,.361,GILT),
                 (.112,.287,COBALT),(.13,.236,'2a446f'),(.193,.082,SKY)],22,p,d)
        m.pod(p+Y*.092+d*.185,.048,IVORY,7,5)
        d=radial((i+.5)*tau/3)
        path=[d*x+Y*y for x,y in [(.576,1.47),(.766,1.306),(.951,1.073),(1.128,.706),
                                   (1.182,.305),(1.158,.085),(1.145,.014)]]
        m.tube(path,[(a,.135) for a in [.167,.298,.344,.28,.181,.143,.066]],
               [RUST,CHERRY,CHERRY,'f54c3b',TANGERINE,LEMON,GILT],12,d)
    m.finish('Rocket')


def bed():
    m=Mesh()
    # Turned corner posts, a scalloped painted headboard and rounded slats.
    for sign in (-1,1):
        x=5.21*sign
        board(m,V((x,2.053,0)),.34,1.48,20.23,TEAL,.134)
        for z,h in [(-9.85,7.24),(9.85,3.588)]:
            p=V((x,0,z))
            lathe(m,[(0,.3,MAPLE),(.12,.349,HONEY),(.23,.303,IVORY),(.47,.273,IVORY),
                     (.85,.34,BUTTER),(1.39,.397,HONEY),(1.51,.403,TEAL),
                     (h-.48,.369,TEAL),(h-.34,.401,SKY),(h-.253,.419,IVORY),
                     (h-.137,.353,LEMON),(h,.23,HONEY)],16,p)
            m.pod(p+Y*h,.419,HONEY,16,10)
            m.pod(p+Y*(h+.164),.376,BUTTER,14,9)
    board(m,Y*2.15,10.22,.68,19.65,HONEY,.16)
    board(m,Y*2.29+Z*9.85,10.634,1.93,.39,TEAL,.19)
    board(m,Y*3.18+Z*9.85,10.486,.31,.454,SKY,.114)
    for j in range(13):
        x=(j-6)*.756
        h=6.49+.824*cos(pi*x/9)**2
        board(m,V((x,(h+1.57)/2,-9.924)),.745,h-1.57,.344,TEAL if j%2 else '249d9a',.106)
    path=[V((x,6.49+.824*cos(pi*x/9)**2,-9.92)) for x in (j*.208 for j in range(-25,26))]
    m.tube(path,(.253,.303),SKY,14,Y)
    m.tube([p+Y*.165 for p in path],(.184,.346),BUTTER,14,Y)
    for i in range(-3,4):
        x=i*1.35
        star(m,V((x,5.51+.65*cos(pi*x/9)**2,-9.696)),.624 if i==0 else .312)
    m.finish('Bed')
    m=Mesh()
    board(m,Y*3.32,10.05,1.804,19.533,'fff3d3',.588)
    for y,c in [(2.69,'f0bd85'),(3.772,'ffe1a3')]:
        for s in (-1,1):
            cord(m,V((s*5.033,y,-9.28)),V((s*5.033,y,9.28)),.049,c)

    m.finish('Mattress')
    m=Mesh()
    # Each quilt tile has its own stuffed crown. A common edge function
    # keeps the patchwork sewn together as it rolls off the mattress.
    palette=[['2fa899','b0ebcf','317cbf','ef736f'],['e74753','ffbb4a','fff1cd','2cbac0'],
             ['ffebba','218eab','55c6cb','ffcf5a'],['4e81c8','74d9b8','e05f59','fff4d6']]
    def cover(u,v):
        x=(u-.5)*12.84
        z=-4.85+v*16.43
        a=max(0,abs(x)-4.42)
        b=max(0,z-9.044)
        dx=.95*a**1.36
        dz=.837*b**1.37
        y=4.469-max(dx,dz)-.19*min(dx,dz)
        y+=.053*cos(1.33*x+.461*z)+.053*sin(2.61*z-1.16*x)
        y+=.148*abs(sin(pi*u*8)*sin(pi*v*10))**.632
        x-=copysign(.48*a**1.36,x)
        x+=.084*sin(4*z+u)*a
        z-=.458*b**1.447
        z+=.061*b*cos(4*x-1.1*b)
        return V((x,y,z))
    for i in range(8):
        for j in range(10):
            c=palette[j%4][i%4]
            rings=[]
            for k in range(9):
                row=[]
                for l in range(9):
                    u,v=(i+l/8)/8,(j+k/8)/10
                    p=cover(u,v)
                    shade=1 if l%8 and k%8 else .633
                    row.append(m.vertex(p,paint(c)*shade))
                rings.append(row)
            for a,b in zip(rings,rings[1:]):
                m.bridge(a[::-1],b[::-1],False)
            if (i+j*3)%5==0 and 1<=i<=6 and j<8:
                pos=cover((i+.5)/8,(j+.5)/10)
                star(m,pos,.37,Y,IVORY if c!='fff1cd' else TANGERINE)
    for y in [0,.084,.257]:
        m.tube([cover(i/80,0)+Y*y for i in range(81)],.104 if y else .29,
               'ffdc9b' if y else IVORY,10,Y)
    for sign in range(2):
        m.tube([cover(sign,i/80) for i in range(81)],.091,IVORY,9,Y)
    m.tube([cover(i/80,1) for i in range(81)],.096,IVORY,9,Y)
    # Bind each seam with a cord following the mattress drape. Offset the
    # contrasting running stitches along the local outward normal.
    def outer(u,v):
        return (cover(u,v+.0002)-cover(u,v-.0002)).cross(
            cover(u+.0002,v)-cover(u-.0002,v)).normalized()
    for direction,n,steps in [(0,8,90),(1,10,72)]:
        for i in range(1,n):
            def seam(t):
                u,v=(i/n,t) if direction==0 else (t,i/n)
                return cover(u,v)+outer(u,v)*.017
            m.tube([seam(k/steps) for k in range(steps+1)],.042,'783c50',5,Y)
            for k in range(0,steps,2):
                t=(k+.39)/steps
                u,v=(i/n,t) if direction==0 else (t,i/n)
                d=outer(u,v)*.04
                cord(m,seam(t)+d,seam(t+.97/steps)+d,.021,'fff4cb',4)
    m.finish('Quilt')


def pillow():
    m=Mesh()
    rings=[]
    def soft(x):return copysign(abs(x)**.48,x)
    def edge(a):
        x=soft(sin(a))
        z=soft(cos(a))
        t=.93+.081*abs(x*z)
        return V((2.29*x*t,.053*cos(a*7)+.031*sin(a*13),1.481*z*t))
    for j in range(19):
        a=pi*(j/18-.5)*.995
        row=[]
        for k in range(48):
            t=k*tau/48
            width=cos(a)**.813
            dent=.076*sin(t*16+.54*a)*sin(a)*cos(a)**6
            p=edge(t)*width+Y*(.617+.702*sin(a)+dent)
            c=blend('ffc496','fffbed',.52+.58*sin(a))
            row.append((p,c))
        rings.append(row)
    m.loft(rings)
    m.tube([edge(i*tau/64)+Y*.617 for i in range(65)],.052,TANGERINE,8,Y)
    for i in range(57):
        a=i*tau/57
        p=edge(a)
        outward=V((p.x,0,p.z)).normalized()*.047+Y*.64
        cord(m,p+outward,edge(a+.052)+outward,.014,'fff2c4',5)
    m.finish('Pillow')


def drawers(m,p,w,h,d,c):
    board(m,p,w,h,d,c,.116)
    for sign in [-1,1]:
        t=p+X*(sign*w*.26)+Z*(d*.5)
        lathe(m,[(-.028,.168,OAK),(.039,.186,GILT),(.121,.106,MAPLE),
                 (.146,.17,HONEY),(.212,.186,LEMON),(.26,.073,BUTTER)],14,t,Z)


def nightstand():
    m=Mesh()
    for x in [-1.77,1.77]:
        for z in [-1.31,1.31]:
            lathe(m,[(0,.228,MAPLE),(.132,.269,HONEY),(.56,.218,HONEY),(.71,.34,MAPLE)],10,V((x,0,z)))
    board(m,Y*2.37,4.35,3.55,3.62,HONEY,.161)
    for i,c in enumerate([MINT,IVORY,SKY]):
        drawers(m,Y*(1.294+1.116*i)+Z*1.803,3.98,1.056,.26,c)
    board(m,Y*4.206,4.71,.332,3.921,BUTTER,.154)
    m.finish('Nightstand')


def lamp():
    m=Mesh()
    lathe(m,[(0,.822,TEAL),(.071,.964,MINT),(.157,1.028,TEAL),(.209,1.029,LEMON),
             (.286,.936,IVORY),(.314,.782,COBALT),(.613,.841,TEAL),(.938,.865,TEAL),
             (1.376,.721,MINT),(1.657,.435,'5de0c6'),(1.792,.324,TEAL),
             (1.837,.409,IVORY),(1.969,.459,LEMON),(2.016,.402,GILT),(2.032,.22,OAK),
             (2.766,.164,MAPLE)],28)
    for i in range(8):
        direction=radial(tau*i/8)
        star(m,direction*.846+Y*.921,.183,direction,IVORY)
    cord(m,V((.912,.865,0)),V((.912,2.472,0)),.026,MAPLE,6)
    m.pod(V((.912,.884,0)),.16,GILT,10,7)
    m.finish('Lamp')
    m=Mesh()
    rows=[]
    for h,r,c in [(1.996,1.849,TANGERINE),(2.097,1.85,RUST),(2.164,1.848,LEMON),
                  (2.29,1.791,IVORY),(2.772,1.634,'ffdb7d'),(3.935,1.239,HONEY),
                  (4.064,1.201,TANGERINE),(4.122,1.169,'ff6c38')]:
        rows.append([(radial(tau*i/64)*(r+.04*(-1)**i)+Y*h,paint(c)*(.961+.034*(i%2))) for i in range(64)])
    m.loft(rows,False)
    for h,r in [(2.026,1.826),(4.065,1.178)]:
        m.tube([radial(tau*i/56)*r+Y*h for i in range(57)],.072,CHERRY,9,Y)
    m.pod(Y*2.693,(.428,.677,.428),'fffed1',16,9)
    for j in range(18):
        d=radial(j*tau/18)
        star(m,d*1.637+Y*2.821,.191,d,'fff9ae')
    m.finish('Shade')


def shelf():
    m=Mesh()
    board(m,Y*7.61-Z*1.516,12.34,14.01,.227,TEAL,.11)
    for sign in [-1,1]:
        p=X*(sign*6.138)
        board(m,p+Y*7.551,.339,14.63,3.178,HONEY,.162)
        board(m,p+Y*7.681+Z*1.593,.414,14.047,.246,BUTTER,.117)
        for z in [-1.23,1.23]:
            m.pod(p+Y*.326+Z*z,.331,OAK,9,6)
        for y in (1.517,2.978):
            drawers(m,V((sign*2.983,y,1.462)),5.919,1.383,.38,
                    CHERRY if (sign>0)^(y<2) else SKY)
    for j in range(5):
        y=.594+j*3.481
        board(m,Y*y,12.72,.34,3.391,HONEY,.141)
        board(m,Y*y+Z*1.61,12.61,.376,.201,IVORY,.088)
        if j>1:
            x=(-1)**j*(j-2.21)
            board(m,V((x,y-1.742,.031)),.234,3.256,3.041,HONEY,.112)
    board(m,Y*14.756,13.119,.392,3.637,MAPLE,.19)
    board(m,Y*14.986,13.306,.228,3.731,BUTTER,.112)
    for x in [-5.92,-3.92,-1.92,0,1.92,3.92,5.92]:
        star(m,V((x,14.754,1.824)),.172)
    m.finish('Shelf')


def desk():
    m=Mesh()
    for sign in [-1,1]:
        for z in [-2.814,2.814]:
            p=V((sign*6.096,0,z))
            m.tube([p,p+Y*.19,p+Y*.66,p+Y*3.72-X*sign*.16,p+Y*6.58-X*sign*.44,p+Y*7-X*sign*.47],
                   [.264,.293,.311,.38,.451,.49],[TEAL,LEMON,HONEY,BUTTER,HONEY,MAPLE],14)
        board(m,X*(sign*5.69)+Y*6.36,.346,1.344,6.236,HONEY,.107)
        board(m,X*(sign*5.89)+Y*2.65,.397,.407,5.65,MAPLE,.141)
    board(m,Y*6.276-Z*2.9,11.601,1.398,.308,HONEY,.124)
    for j in [-1,0,1]:
        drawers(m,V((j*3.555,6.299,2.817)),3.491,1.196,.332,[MINT,IVORY,TANGERINE][j+1])
    board(m,Y*7.143,13.886,.42,7.173,MAPLE,.19)
    board(m,Y*7.339,13.964,.193,7.208,BUTTER,.088)
    m.finish('Desk')


def clock():
    m=Mesh()
    p=Y*1.156
    lathe(m,[(-.513,.846,RUST),(-.471,.994,CHERRY),(-.38,1.046,TANGERINE),
             (.308,1.045,CHERRY),(.411,1.02,'ff5548'),(.471,.961,LEMON),
             (.49,.903,HONEY),(.477,.872,IVORY),(.409,.819,CREAM)],34,p,Z)
    for i in range(12):
        a=i*tau/12
        d=X*sin(a)+Y*cos(a)
        pt=p+Z*.46
        cord(m,pt+d*(.568 if i%3==0 else .662),pt+d*.773,.044,INDIGO,6)
    for direction,size in [(Y*.63-X*.806,.44),(Y*.857+X*.516,.61)]:
        cord(m,p+Z*.515,p+Z*.515+direction*size,.062,INK)
    lathe(m,[(.489,.117,TEAL),(.61,.092,CHERRY)],12,p,Z)
    for sign in [-1,1]:
        axis=Y*.813+X*(.581*sign)
        lathe(m,[(.84,.086,OAK),(1.138,.102,OAK),(1.137,.451,MAPLE),
                 (1.172,.477,GILT),(1.372,.41,LEMON),(1.475,.281,BUTTER),
                 (1.516,.08,GILT),(1.606,.061,OAK)],19,p,axis)
        d=V((.552*sign,-.834,0))
        lathe(m,[(.831,.098,RUST),(1.166,.118,CHERRY),(1.292,.181,CHOC)],13,p,d)
    cord(m,Y*1.91,Y*2.45,.048,GILT)
    m.pod(Y*2.45,(.218,.091,.103),MAPLE)
    m.finish('Clock')


def save():
    sizes={'Teddy':1.037,'BeachBall':.321,'Pencils':.412,'Rocket':.582,'Bed':1.93,
           'Desk':1.551,'Shelf':1.419,'Nightstand':.821,'Lamp':.781,'Pillow':.512}
    sizes.update({'Quilt':.714,'Shade':.496})
    original=bake_light({name:sizes.get(name,.247) for name in objects})
    # Keep a consistent cloth and wood grain scale in local model space.
    # Adjacent edges share coordinates until a plane turns a corner.
    for obj in objects.values():
        mesh=obj.data
        uv=mesh.uv_layers.new(name='Surface')
        for polygon in mesh.polygons:
            normal=polygon.normal
            side=max(range(3),key=lambda i:abs(normal[i]))
            for k in polygon.loop_indices:
                v=mesh.vertices[mesh.loops[k].vertex_index].co
                uv.data[k].uv=(v.y if side==0 else v.x, v.y if side==2 else v.z)
    bpy.ops.export_scene.gltf(filepath=str(PROJECT/'public/bedroom.glb'), export_format='GLB',
                              export_animations=False, export_yup=True,export_vertex_color='ACTIVE')
    for i,(name,obj) in enumerate(objects.items()):
        obj.location = blender(V((((i%5)-2)*18,0,(i//5)*23)))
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
                region.view_location = (0,-30,4)
                region.view_rotation = V((-.25,1,-.28)).to_track_quat('-Z','Y')
                region.view_distance = 73
    bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT/'art/bedroom.blend'),compress=True)


if __name__ == '__main__':
    teddy()
    beachball()
    blocks()
    books()
    art_supplies()
    rocket()
    bed()
    pillow()
    nightstand()
    lamp()
    shelf()
    desk()
    clock()
    save()
