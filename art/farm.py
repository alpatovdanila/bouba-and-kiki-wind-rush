"""Rebuild Buttercup Acres with blender -b --factory-startup -P art/farm.py."""
from math import sin, cos, pi, tau, sqrt
from pathlib import Path
from random import Random
import sys
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from orchard import (bpy,Mesh,PROJECT,V,X,Y,Z,O,objects,blender,paint,blend,radial,
                     lathe,bake_light,small_leaf,canopy,GILT,LEMON,CREAM)
from bedroom import board,cord,star

rand=Random(1276)
PEACH='fda768'
WHEAT='ffbd46'
STRAW='ffdf82'
BARK='86422a'
WOOD='b75b34'
PINE='e38443'
MAPLE='e49c61'
ROSE='f45244'
RED='cb2834'
REDWOOD='a32433'
RUST='85333b'
ROOF='1d5e75'
RIM='319999'
CREMA='fff2cb'
IVORY='fff9e2'
TEAL='278f99'
WHITE='fff9ed'
TURQ='18b8b2'
POND='7ad7ed'
BLUE='286189'
INK='3e2844'


def orchard_tree(name,column=False):
    m=Mesh()
    tilt=-.21 if column else .41
    trunk=[Y*j+X*tilt*sin(j*1.35) for j in [-.31,.16,.89,1.98,2.84,3.83,6.1]]
    m.tube(trunk,[.791,.737,.523,.431,.394,.326,.137],
           [BARK,WOOD,PINE,WOOD,BARK,'68382d',BARK],11,stripe=.19)
    for i in range(6):
        d=radial(tau*i/6)
        m.tube([d*1.32-Y*.156,d*.83+Y*.165,d*.381+Y*.743,trunk[3]],
               [.089,.207,.324,.19],[BARK,WOOD,PINE,WOOD],7,stripe=.13)
    if column:
        for i in range(5):
            p=Y*(3.25+1.399*i)+X*rand.uniform(-.26,.24)
            r=1.874-.246*i
            canopy(m,p,(r,1.821,r*.89),'117857','b4d43a',13)
        for i in range(8):
            d=radial(i*2.39)
            p=d*(1.503-.081*i)+Y*(3.42+i*.567)
            canopy(m,p,(.624,1.21,.724),'176956','94d53d',8)
    else:
        for i in range(6):
            d=radial(i*tau/6)
            p=Y*rand.uniform(4.14,4.87)+d*2.113
            m.tube([trunk[3],d*.71+Y*2.62,d*1.61+Y*2.847,p],[.312,.349,.212,.119],
                   [WOOD,BARK,'703731',BARK],7)
            canopy(m,p,(1.812,1.682,1.778),'18744c','93db34',12)
            canopy(m,p+d*1.078-Y*.611,(1.02,1.037,1.184),'17694e','65bd3d',9)
            for j in range(4):
                n=(d+rand.uniform(-.63,.66)*Y.cross(d)).normalized()
                q=p+n*1.78-Y*rand.uniform(.063,1.12)
                m.pod(q,(.233,.257,.219),'ef3c25' if j else 'ff803b',8,6)
                m.pod(q+Y*.067+n*.19,.053,CREMA,6,3)
                cord(m,q+Y*.219,q+Y*.359,.024,WOOD,5)
                small_leaf(m,q+Y*.261,n.cross(Y),.312,.104,'badd2c')
        for i in range(3):
            p=radial(i*2.29)*1.063+Y*(5.546+.351*i)
            canopy(m,p,(2.27,1.74,2.128),'25894b','bcdc36',13)
    m.finish(name)


def sunflower():
    m=Mesh()
    stalk=[V((.15*sin(i*1.29),i*.484,.071*i)) for i in range(6)]
    m.tube(stalk,[.075,.066,.059,.054,.047,.039],
           ['258944','46ad42','72c12d','9aca29','7ebc2a','428e36'],7)
    for j in range(1,5):
        d=radial(1.63+j*2.48)
        small_leaf(m,stalk[j],d+Y*(.174+.394*sin(j)),.661,.239,'61b43f')
    n=V((.108,.309,.945)).normalized()
    up=n.cross(X).normalized()
    side=up.cross(n)
    p=stalk[-1]+Y*.27
    for j in range(17):
        a=j*tau/17
        d=side*cos(a)+up*sin(a)
        q=p+d*.438
        m.pod(q+n*(.04*(j%2)),(.117,.273,.057),'ffcc16' if j%2 else 'ff9d02',6,4,d,n.cross(d))
    lathe(m,[(-.201,.259,'4f9d38'),(-.056,.393,WHEAT),(.067,.37,'b45c28'),
             (.13,.289,'783826'),(.153,.089,'804325')],17,p,n)
    for j in range(16):
        a=j*2.39
        q=p+(side*cos(a)+up*sin(a))*(.06*sqrt(j))+n*.143
        m.pod(q,.043,'ba6031' if j%3 else 'e67e24',5,3)
    m.finish('Sunflower')


def straw_roll():
    m=Mesh()
    p=Y*1.516
    profile=[(-1.27,1.33,'d07b29'),(-1.26,1.43,WHEAT),(-1.19,1.49,STRAW),
             (-1.11,1.51,WHEAT),(-.713,1.52,'ef9e2d'),(-.646,1.52,WHEAT),(-.593,1.532,BARK),
             (-.518,1.53,BARK),(-.481,1.516,STRAW),(0,1.501,WHEAT)]
    lathe(m,profile+[(-a,r,c) for a,r,c in profile[-2::-1]],24,p,Z)
    for sign in (-1,1):
        path=[]
        for i in range(116):
            a=tau*i/21
            d=Y*cos(a)+X*sin(a)
            path.append(p+Z*sign*1.261+d*(.066+i*.0113))
        m.tube(path,.037,STRAW,5,Z)
    for i in range(26):
        d=radial(i*tau/26)
        axis=X*d.x+Y*d.z
        start=p+axis*1.505
        m.tube([start-Z*.465,start+.022*axis,start+Z*.455],.02,STRAW,4)
    m.finish('Hay')


def pumpkin():
    m=Mesh()
    p=Y*.554
    for i in range(10):
        d=radial(i*tau/10)
        m.pod(p+d*.414,(.264,.561,.387),['ff7d16','ef5b12','ff9c27'][i%3],10,8,Y,Y.cross(d))
    m.tube([p,p+Y*.44,p+Y*.653+X*.099,p+Y*.717+X*.26],[.166,.164,.114,.066],
           ['415934','85a641','87a739','6b8242'],8,stripe=.3)
    small_leaf(m,p+Y*.511,-X+Z*.23,.649,.228,'6fbc36')
    m.finish('Pumpkin')


def barn():
    m=Mesh()
    # The road and camera travel down the full central aisle. Side windows
    # remain open between the posts, casting long slashes of light on the boards.
    for sign in [-1,1]:
        for i in range(51):
            z=(i-25)*2.65
            p=X*sign*17.82+Z*z
            col=[RED,ROSE,'d93932','e94a39','ef5940'][i%5]
            board(m,p+Y*.91,.653,6.39,2.632,col,.15)
            board(m,p+Y*19.89,.65,6,2.632,col,.15)
            if i%6>2 or i<4 or i>46:
                board(m,p+Y*10.48,.65,12.95,2.63,col,.15)
        for h in [1.01,4.19,16.9,22.6]:
            board(m,V((sign*17.82,h,0)),1.12,.73,136,CREMA,.182)
        for i in range(9):
            z=(i-4)*16.88
            board(m,V((sign*16.501,10.5,z)),1.421,24.53,1.569,WOOD,.179)
            for height in [2,3.13,18,19.5]:
                board(m,V((sign*16.501,height,z)),1.59,.396,1.73,INK,.117)
            cord(m,V((sign*16.39,12.264,z)),V((sign*9.09,21.871,z)),.562,MAPLE,8)
            if sign==1:
                board(m,V((0,21.322,z)),34.88,1.122,1.366,WOOD,.187)
                cord(m,V((0,21.62,z)),V((0,32.717,z)),.397,MAPLE)
                lathe(m,[(-1.302,.393,LEMON),(-.536,.612,'fff8be'),(-.39,1.196,TEAL),
                         (.27,.581,RIM),(.621,.184,ROOF),(1.556,.082,BARK)],12,V((0,19.62,z)))
        # A gambrel roof with standing seams, pitched fascia and scalloped eaves.
        points=[V((sign*x,y,0)) for x,y in [(19.934,21.274),(12.641,31.493),(0,35.093)]]
        for a,b in zip(points,points[1:]):
            axis=(b-a).normalized()
            up=Z.cross(axis)*(-sign)
            board(m,(a+b)*.5,(b-a).length+.49,.962,141.62,ROOF,.17,axis,up)
            for j in range(-12,13):
                cord(m,a+up*.475+Z*j*5.82,b+up*.475+Z*j*5.82,.149,RIM)
            for side in (-1,1):
                cord(m,a+Z*side*70.78,b+Z*side*70.78,.624,CREMA)
        n=Z*sign
        # Gable planks, double doors slid fully open, and white X braces.
        for j in range(-12,13):
            x=j*1.36
            top=min(34.84-.278*abs(x),48.399-1.42*abs(x))
            board(m,n*67.51+X*x+Y*(20+top)*.5,1.341,top-20,.832,ROSE if j%3 else RED,.113)
        for side in [-1,1]:
            p=n*68.224+X*side*14.79
            board(m,p+Y*9.07,6.83,22.33,.977,RED,.187)
            for h in [1,9.82,19.37]:
                board(m,p+n*.692+Y*h,7.23,.936,.852,CREMA,.111)
            for x in [-3.121,3.121]:
                board(m,p+n*.665+X*x+Y*9.09,.818,22.462,.869,WHITE,.126)
            for h in [1,10]:
                for d in [-1,1]:
                    cord(m,p+n*.768+Y*h+X*d*3.1,p+n*.768+Y*(h+9.32)-X*d*3.1,.327,CREMA)
        board(m,n*68.411+Y*20.01,38.602,1.06,1.483,CREMA,.121)
        p=n*68.33+Y*26.942
        lathe(m,[(-.229,4.26,RUST),(.263,4.239,CREMA),(.391,3.701,IVORY),
                 (.403,3.511,TEAL),(.458,3.114,ROOF)],32,p,n)
        star(m,p+n*.593,2.618,n)
    m.finish('Barn')


def house():
    m=Mesh()
    board(m,Y*1.637,11.67,6.61,8.85,CREMA,.183)
    board(m,Y*.262,11.91,.73,9.081,RUST,.084)
    for sign in [-1,1]:
        for side in [-1,1]:
            board(m,V((sign*5.782,2.528,side*4.391)),.402,5.25,.411,MAPLE)
        p=Z*sign*4.39
        for i in range(-9,10):
            x=i*.611
            height=3.63-.541*abs(x)
            board(m,p+X*x+Y*(4.861+.5*height),.633,height,.213,PEACH if i%2 else WHEAT)
        board(m,p+Y*4.819,12.39,.24,.517,MAPLE)
        lathe(m,[(-.086,.864,MAPLE),(.208,.867,CREMA),(.251,.756,TEAL),(.253,.567,BLUE)],18,p+Y*6.37,Z*sign)
        a=V((6.68*sign,4.479,0))
        b=Y*8.554
        axis=(b-a).normalized()
        up=axis.cross(Z)*sign
        board(m,(a+b)*.5,8.173,.467,10.519,RED,.129,axis,up)
        for j in range(-8,9):
            cord(m,a+up*.218+Z*j*.632,b+up*.218+Z*j*.632,.091,ROSE)
        for side in [-1,1]:
            cord(m,a+Z*side*5.253,b+Z*side*5.253,.187,CREMA)
        # Louvered shutters, mullions and window boxes.
        n=Z*sign
        for d in [1,-1]:
            for center,normal in [(n*4.419+X*d*3.56,n),(X*sign*5.82+Z*d*2.016,X*sign)]:
                right=Y.cross(normal)
                q=center+Y*2.664
                board(m,q,2.092,2.442,.31,WHITE,.082,right)
                board(m,q+normal*.177,1.81,2.157,.101,BLUE,.041,right)
                board(m,q+normal*.202+Y*.42,1.74,1.032,.121,POND,.042,right)
                board(m,q+normal*.243,.113,2.18,.127,WHITE,.033,right)
                board(m,q+normal*.243,1.78,.106,.133,WHITE,.033,right)
                for k in [-1,1]:
                    r=q+right*k*1.399+normal*.101
                    board(m,r,.703,2.351,.201,ROOF,.05,right)
                    for j in [-1,0,1]:
                        board(m,r+normal*.119+Y*j*.693,.604,.652,.092,TURQ,.043,right)
                board(m,q+normal*.309-Y*1.28,2.399,.287,.733,WOOD,.077,right)
                for j in range(-3,4):
                    r=q+normal*.438+right*j*.291-Y*1.063
                    m.pod(r,.228,'6ec437',6,4)
                    m.pod(r+normal*.176+Y*(.082+.101*sin(j)),.151,ROSE if j%2 else LEMON,6,4)
        board(m,p+Y*1.928,2.12,3.54,.401,TEAL)
        board(m,p+Y*1.927+n*.19,1.791,3.429,.236,ROOF)
        m.pod(p+Y*1.833+n*.392+X*.618,.153,GILT,8,6)
        for j in range(3):
            board(m,p+n*(.67+j*.296)+Y*(.227-j*.176),3.49,.327,1.239-j*.286,MAPLE)
        board(m,p+n*.889+Y*3.934,3.454,.224,2.132,TEAL)
        for j in [1,-1]:
            board(m,p+n*1.571+Y*2.011+X*j*1.459,.234,3.846,.239,WHITE)
    cord(m,Y*8.583+Z*5.36,Y*8.583-Z*5.36,.293,ROSE)
    board(m,V((3,7.312,-1.693)),1.214,4.261,1.331,RUST)
    board(m,V((3,9.433,-1.693)),1.454,.414,1.589,ROSE)
    m.finish('House')


def silo():
    m=Mesh()
    profile=[(-1.248,3.054,REDWOOD),(.297,3.093,REDWOOD),(.379,3.102,CREMA)]
    for i in range(12):
        y=i*.736+.421
        c=ROSE if i in (0,1,7,8,9) else CREMA
        profile.extend([(y,3.048,c),(y+.588,3.031,c),(y+.641,3.081,MAPLE),(y+.716,3.071,IVORY)])
    profile.extend([(9.283,3.373,ROOF),(9.508,3.39,BLUE),(9.577,3.171,TEAL),
                    (10.289,2.758,RIM),(10.863,2.067,TEAL),(11.152,1.054,ROOF),
                    (11.185,.79,IVORY),(11.914,.764,CREMA),(11.934,.96,ROOF),(12.48,.194,TEAL)])
    lathe(m,profile,32)
    for i in range(16):
        d=radial(i*tau/16)
        m.tube([d*3.143+Y*9.567,d*2.732+Y*10.267,d*2.049+Y*10.849,d*1.04+Y*11.156],.065,ROOF,5)
    for i in [-1,1]:
        cord(m,X*i*.419+Z*3.236,X*i*.419+Z*3.236+Y*9.749,.072,ROOF)
    for j in range(21):
        p=Z*3.236+Y*(.334+j*.452)
        cord(m,p-X*.441,p+X*.441,.049,ROOF,6)
    m.finish('Silo')


def save():
    sizes={'Barn':4.29,'Silo':1.76,'House':1.38,'Apple':2.8,'Poplar':1.67,
           'Sunflower':.24,'Hay':.641,'Pumpkin':.421}
    original=bake_light({name:sizes.get(name,.42) for name in objects})
    bpy.ops.export_scene.gltf(filepath=str(PROJECT/'public/farm.glb'), export_format='GLB',
                              export_animations=False, export_yup=True,export_vertex_color='ACTIVE')
    for i,(name,obj) in enumerate(objects.items()):
        obj.location = blender(V((0,0,0)) if name=='Barn' else V((33+(i%3)*16,0,(i//3)*19)))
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
                region.view_location = (23,-10,8)
                region.view_rotation = V((-.48,1,-.28)).to_track_quat('-Z','Y')
                region.view_distance = 117
    bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT/'art/farm.blend'),compress=True)


if __name__ == '__main__':
    orchard_tree('Apple')
    orchard_tree('Poplar',True)
    sunflower()
    straw_roll()
    pumpkin()
    barn()
    house()
    silo()
    save()
