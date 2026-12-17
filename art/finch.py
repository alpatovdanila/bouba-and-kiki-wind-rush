"""Rebuild the whistling bluebirds with blender -b --factory-startup -P art/finch.py.
The beak points towards +Z. Each wing rotates about its shoulder on the Z axis.
"""
import sys
from pathlib import Path
from math import sin, cos, pi
import bpy

sys.path.insert(0,str(Path(__file__).parent))
sys.dont_write_bytecode=True
from orchard import Mesh,V,X,Y,Z,scene,PROJECT,bake_light,objects,blender

blue,sky,navy='287ce6','56cdff','252476'
ivory,coral,gold='fff3c9','ff7c42','ffc528'
m=Mesh()
# A single curved breast and head, with a mask that sweeps along the cheeks.
rows=[]
for y,w,d,z in [(-.39,.075,.082,-.02),(-.359,.22,.295,-.01),(-.26,.375,.473,-.01),
                (-.124,.467,.58,-.032),(.012,.491,.592,-.024),(.146,.463,.53,.015),
                (.317,.424,.45,.071),(.461,.344,.362,.094),(.567,.21,.23,.09),(.605,.064,.079,.102)]:
    row=[]
    for i in range(24):
        a=i*pi/12
        h=y+(.043*cos(a*3) if y<.15 else 0)
        c=(ivory if h<.052 and cos(a)>-.18 else
           sky if h<.22 and cos(a)>.02 else
           navy if h<.01 else blue if h<.44 else sky)
        row.append((V((w*sin(a),h,z+d*cos(a))),c))
    rows.append(row)
m.loft(rows)
for d in (-1,1):
    p=V((.237*d,.294,.443))
    n=V((.47*d,.08,.91)).normalized()
    m.pod(p,(.142,.049,.153),ivory,14,7,n)
    m.pod(p+n*.042,(.107,.046,.128),'221b43',14,7,n)
    m.pod(p+n*.081+Y*.046-X*.026,.036,'ffffff',9,4)
    m.pod(V((.332*d,.121,.383)),(.089,.035,.057),'ff92a4',10,4,n)
    m.tube([V((.096*d,y,z)) for y,z in [(.481,.115),(.634,.022),(.681,-.118),(.65,-.224)]],
           [(.051,.042),(.091,.059),(.069,.055),(.014,.019)],[blue,sky,blue,navy],8)
    m.tube([V((.137*d,-.261,.084)),V((.151*d,-.453,.098)),V((.17*d,-.487,.198))],
           [.046,.048,.028],coral,6)
for i in [-1,0,1]:
    p=V((.164*i,.012,-.687))
    m.tube([p+V((.045*i*t,.128*t,-.17*t)) for t in [-1,0,1,1.56,1.85]],
           [(.09,.041),(.135,.068),(.119,.058),(.091,.049),(.036,.022)],[navy,blue,navy,sky,ivory],8)
for y,c,w in [(.115,coral,.101),(.175,gold,.152)]:
    m.tube([V((0,y,.48)),V((0,y,.562)),V((0,y-.018,.707)),V((0,y-.032,.733))],
           [(w*.82,.046),(w,.066),(w*.38,.025),(.011,.013)],c,12)
m.finish('Finch')

m=Mesh()
m.tube([V((.03,.024,.05)),V((.206,.087,0)),V((.449,.081,-.073)),V((.63,.045,-.116))],
       [(.187,.042),(.333,.11),(.273,.109),(.107,.055)],[navy,sky,blue,ivory],12,Z)
for i in range(4):
    z=.119-i*.143
    tip=1.11-.13*i
    m.tube([V((.316,.064,z)),V((.558,.059,z-.03)),V((tip*.83,.067,z-.131)),V((tip,.134,z-.263))],
        [(.105,.058),(.128,.072),(.102,.054),(.016,.017)],[blue,sky if i%2 else blue,navy,ivory],8,Z)
m.finish('Flight')
bake_light({'Finch':.36,'Flight':.2})
bpy.ops.export_scene.gltf(filepath=str(PROJECT/'public/finch.glb'),export_format='GLB',
                          export_animations=False, export_yup=True,export_vertex_color='ACTIVE')
wing=objects['Flight']
wing.location=V(blender(V((.359,.108,-.052))))
left=wing.copy()
left.location.x=-.359
left.scale.x=-1
scene.collection.objects.link(left)
bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT/'art/finch.blend'),compress=True)
