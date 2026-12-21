"""Skin the nine Meshy remeshes, keeping their UVs and original PBR channels.
Run python3 tools/creature_rigs.py /path/to/remeshes [species ...].
The paired blender script prepares edit files and the two distance meshes.
"""
import io,json,struct,sys
from pathlib import Path
from math import pi, sin, cos
import numpy as np
from scipy.spatial.transform import Rotation
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components,dijkstra,dijkstra,dijkstra
from scipy.sparse.linalg import spsolve
from PIL import Image

# Number of triangles, yaw correction, origin in corrected source coordinates, metres/unit
profiles={
'owl':(51239,0,(.30,-.87,0),.30),
'twig':(31154,0,(0,-.94,0),.17),
'mer':(30908,0,(0,0,0),1.36),
'weaver':(61568,0,(0,-.415,0),3.76),
'spider':(31379,0,(0,-.39,0),.47),
'griff':(62450,-45,(0,-.95,.025),1.84),
'centaur':(51861,-43,(-.104,-.949,-.27),1.43),
'unicorn':(35976,90,(-.25,-.85,.11),1.39),
'night':(103254,0,(0,-.756,0),1.67)}
def smooth(x,a,b):
    u=np.clip((x-a)/(b-a),0.,1.)
    return u*u*(3.-2.*u)
def source(path):
    with open(path,'rb') as f:
        size=struct.unpack('<5I',f.read(20))[3]
        doc=json.loads(f.read(size))
        f.read(8)
        buf=f.read()
    def view(i):
        v=doc['bufferViews'][i]
        j=v.get('byteOffset',0)
        return buf[j:j+v['byteLength']]
    def read(i):
        a=doc['accessors'][i]
        return np.frombuffer(view(a['bufferView']),{5126:'f4',5125:'u4',5123:'u2'}[a['componentType']]).reshape(a['count'],-1)
    pr=doc['meshes'][0]['primitives'][0]
    return doc,view,read(pr['indices']).reshape(-1,3),[read(pr['attributes'][a]) for a in ['POSITION','NORMAL','TEXCOORD_0']]

class Skin:
    def __init__(self,name,points,faces):
        self.name=name
        self.points,self.inv=np.unique(points.round(6),axis=0,return_inverse=True)
        self.inv=self.inv.ravel()
        self.tri=self.inv[faces]
        edges=(self.tri.ravel(),self.tri[:,[1,2,0]].ravel())
        B=coo_matrix((np.ones(self.tri.size),edges),shape=(len(self.points),)*2).tocsr()
        self.B=B+B.T
        self.avg=self.B.multiply(1/np.maximum(1,self.B.sum(axis=1))).tocsr()
        self.straighten()
        self.bones={}
        self.weights={}
        self.joint('Pelvis',None,(0,0,0),1)
        self.design()
    def part(self,gate,seed):
        # Select a connected surface within a cut, even where limbs overlap in projection.
        _,labels=connected_components(self.B[gate][:,gate],directed=False)
        nearest=np.argmin(np.linalg.norm(self.points[gate]-seed,axis=1))
        mask=np.zeros(len(gate),bool)
        mask[gate]=labels==labels[nearest]
        return mask
    def straighten(self):
        # Repose the sculpt before binding. Pin the skull and torso, then fit
        # the neck to the rotated edge vectors, preserving the feather/mane relief.
        x,y,z=self.points.T
        n=self.name
        if n=='owl':
            # The owl has an almost circular ruff. Twist each ring around
            # its own centre to retain its volume under the facial disc.
            self.original=self.points
            axis=np.zeros_like(self.points)
            axis[:,0]=np.clip(.16+.65*y,.324,.444)
            w=smooth(y,.265,.441)
            turn=Rotation.from_euler('y',88.5*w[:,None],degrees=True)
            origin=profiles[n][2]
            q=turn.apply(self.points-axis)+axis
            # The shoulder caps end below the disc. Keep them out of the twist
            # and round the feather collar between the two fixed rings.
            radial=q-axis
            radial[:,1]=0
            radius=np.linalg.norm(radial,axis=1)
            blend=smooth(y,.245,.303)*smooth(y,.431,.386)
            q+=radial*(blend*((.418-.342*y)/np.maximum(radius,.001)-1))[:,None]
            self.collar=q
            self.points=Rotation.from_euler('y',-90,degrees=True).apply(q-origin)+origin
            return
        if n=='griff':
            pivot,turn=(.025,.30,.221),95.5
            skull=self.part(y>.25,(.01,.5,.22))
            w=smooth(y,.07,.44)*np.where(y>.25,skull,smooth(z,.035,.145)*smooth(x,.28,.17))
        elif n=='unicorn':
            pivot,turn=(-.208,.24,.663),-111
            w=smooth(np.maximum(y+.48*(x+.22),1.4*(x+.3)),.13,.598)*smooth(z,.18,.39)
        elif n=='centaur':
            pivot,turn=(-.14,.69,.245),40
            w=smooth(y,.64,.766)*smooth(x,.043,-.045)*smooth(z,.047,.17)
        else:return
        # Remove cut boundaries from the transition zone.
        for _ in range(8):w=.5*(w+self.avg@w)
        w=smooth(w,.025,.975)
        rotation=Rotation.from_euler('y',turn*w[:,None],degrees=True)
        p=self.points
        q=rotation.apply(p-pivot)+pivot
        a,b=self.avg.nonzero()
        edge=p[a]-p[b]
        R=rotation.as_matrix()
        target=np.einsum('ijk,ik->ij',.5*(R[a]+R[b]),edge)
        error=target-(q[a]-q[b])
        rhs=np.zeros_like(p)
        np.add.at(rhs,a,self.avg.data[:,None]*error)
        free=(w>0)&(w<1)
        from scipy.sparse import eye
        q[free]+=spsolve(eye(free.sum(),format='csr')-self.avg[free][:,free],rhs[free])
        self.original=p
        self.points=q
    def ruff_texture(self,img,uv,faces,channel):
        # Reproject feather texels in the narrow turned band. Leaving the
        # original atlas here draws long diagonal streaks across the throat.
        if self.name!='owl' or channel=='roughness':return img
        rgb=np.array(img.convert('RGB'))
        original=self.original[self.inv]
        turned=self.collar[self.inv]
        pixels=uv*np.array(img.size)-.5
        h=original[faces,1]
        patches=[]
        for tri in faces[(h.max(1)>.218)&(h.min(1)<.46)]:
            corners=pixels[tri]
            a,b,c=corners
            basis=np.column_stack((a-c,b-c))
            if abs(np.linalg.det(basis))<1e-6:continue
            lo=np.maximum(0,np.ceil(corners.min(0)-1).astype(int))
            hi=np.minimum(img.size,np.ceil(corners.max(0)+1).astype(int))
            grid=np.mgrid[lo[0]:hi[0],lo[1]:hi[1]].reshape(2,-1).T
            ab=(grid-c)@np.linalg.inv(basis).T
            weights=np.column_stack((ab,1-ab.sum(1)))
            # Extend one texel into the UV gutter for mip filtering.
            pos=np.maximum(weights,0)
            pos/=pos.sum(1,keepdims=True)
            valid=np.linalg.norm(pos@corners-grid,axis=1)<1.05
            patches.append(np.column_stack((grid[valid],pos[valid]@original[tri],pos[valid]@turned[tri])))
        samples=np.vstack(patches)
        src=samples[:,2:5]
        dest=samples[:,5:]
        x,y=samples[:,:2].astype(int).T
        mix=smooth(src[:,1],.25,.294)*smooth(src[:,1],.435,.389)
        if channel=='color':
            donor=src[:,1]<.402
            idx=cKDTree(src[donor]).query(dest)[1]
            paint=rgb[y[donor][idx],x[donor][idx]]
        else:
            # The old tangent frame no longer corresponds to feather direction.
            paint=np.array([128,128,255])
        rgb[y,x]=rgb[y,x]*(1-mix[:,None])+paint*mix[:,None]
        return Image.fromarray(rgb)
    def normals(self,normals):
        if not hasattr(self,'original'):return normals
        def normal(p):
            a,b,c=p[self.tri].transpose(1,0,2)
            v=np.cross(b-a,c-a)
            total=np.zeros_like(p)
            for ids in self.tri.T:np.add.at(total,ids,v)
            return total/np.maximum(1e-10,np.linalg.norm(total,axis=1,keepdims=True))
        # Rotate original split normals with the surface instead of flattening UV seams.
        a,b=normal(self.original),normal(self.points)
        quat=np.column_stack((np.cross(a,b),1+(a*b).sum(1)))
        result=Rotation.from_quat(quat[self.inv]).apply(normals)
        if self.name=='owl':
            # Use the collar's analytic normal on the sheared triangles.
            # Face normals there would turn the smooth surface into ridges.
            x,y,z=self.points[self.inv].T
            front=z-(np.clip(.16+.65*y,.324,.444)-.30)
            upward=.342*np.hypot(x-.30,front)-.65*front
            collar=np.column_stack((x-.30,upward,front))
            collar/=np.maximum(1e-9,np.linalg.norm(collar,axis=1,keepdims=True))
            t=smooth(y,.248,.296)*smooth(y,.43,.386)
            result+=(collar-result)*t[:,None]
            result/=np.maximum(1e-9,np.linalg.norm(result,axis=1,keepdims=True))
        return result
    def joint(self,name,parent,pivot,mask):
        self.bones[name]=(parent,np.array(pivot))
        m=np.clip(np.broadcast_to(mask,(len(self.points),)).astype('f'),0,1)
        for w in self.weights.values():w*=1-m
        self.weights[name]=m
    def design(self):
        x,y,z=self.points.T
        n=self.name
        j=self.joint
        if n=='mer':
            j('Spine','Pelvis',(-.04,.21,.05),smooth(y,.12,.4))
            j('Head','Spine',(-.04,.68,.02),smooth(y,.59,.75))
            parent='Pelvis'
            for i,h in enumerate([.14,-.045,-.214,-.388,-.514,-.66]):
                name='Fin'+str(i)
                j(name,parent,(-.066,h,.054),smooth(y,h+.135,h-.135))
                parent=name
            for i,s in enumerate([-1,1]):
                # Separate the hands from the trailing hip fins and the hair.
                u=(x+.04)*s
                limb=self.part((u>.158)&(y<.535),(s*.26-.04,.14,.08))
                arm=np.where(y<.48,limb,smooth(u,.098,.19)*smooth(y,.64,.49)*smooth(z,-.052,.012))
                j('Arm'+str(i),'Spine',(-.04+s*.148,.556,.025),arm)
                j('Elbow'+str(i),'Arm'+str(i),(-.04+s*.204,.35,.06),arm*smooth(y,.41,.3))
        elif n=='owl':
            u=x-.30
            j('Breast','Pelvis',(.30,-.42,-.10),smooth(y,-.62,-.19))
            j('Tail','Pelvis',(.30,-.39,-.49),smooth(z,-.46,-.71))
            for i,s in enumerate([-1,1]):
                j('Wing'+str(i),'Breast',(.30+.24*s,.12,-.02),smooth(s*u,.135,.34)*smooth(y,.35,.14)*smooth(z,.30,-.02))
            j('Head','Breast',(.30,.36,.12),smooth(y,.255,.46))
            for i,xx in enumerate([.195,.406]):
                j('Eye'+str(i),'Head',(xx,.697,.44),smooth(np.hypot(x-xx,y-.697),.077,.039)*smooth(z,.245,.334))
        elif n=='twig':
            j('Trunk','Pelvis',(.05,.03,0),smooth(y,-.03,.16))
            j('Head','Trunk',(.14,.54,0),smooth(y,.46,.60))
            for i,s in enumerate([-1,1]):
                j('Leaf'+str(i),'Head',(.16+s*.05,.75,.03),smooth((x-.16)*s,.04,.159)*smooth(y,.46,.58))
                if i==0:
                    arm=self.part((y<.34)&((z>.042)|((x<.026)&(y>.007))),(-.142,-.18,.12))
                else:arm=self.part((y<.35)&(x>.146),(.26,.11,.1))
                arm=arm*smooth(y,.35,.267)
                j('Arm'+str(i),'Trunk',([.035,.16][i],.33,-.023),arm)
                j('Elbow'+str(i),'Arm'+str(i),([-.13,.34][i],[.09,.24][i],[.06,-.05][i]),arm*smooth(y,.15+.15*i,.03+.15*i))
                leg=self.part((y<-.084)&((x+.028)*s>.002),([-.28,.13][i],-.36,0))
                leg=leg*smooth(y,-.084,-.18)
                j('Leg'+str(i),'Pelvis',(-.013,-.094,-.05),leg)
                j('Knee'+str(i),'Leg'+str(i),([-.28,.12][i],-.39,-.04),leg*smooth(y,-.32,-.48))
        elif n in ('weaver','spider'):
            j('Abdomen','Pelvis',(0,0,-.13),smooth(z,-.09,-.32))
            # Nearest knee/tip along the skin, not angular sectors through the legs.
            # The two remeshes have quite different leg spacing, even across sides.
            anchors={
              'spider':[(-.39,.34,-.26,-.85,-.46),(-.51,.26,.01,-.92,.05),(-.45,.21,.26,-.72,.62),(-.32,.16,.32,-.29,.32),
                        (.39,.32,-.24,.81,-.45),(.52,.25,.04,.92,.09),(.40,.19,.24,.64,.60),(.30,.16,.33,.24,.32)],
              'weaver':[(-.42,.33,-.15,-.93,-.13),(-.51,.28,.10,-.83,.11),(-.43,.16,.26,-.74,.68),(-.32,.12,.38,-.27,.65),
                        (.45,.3,-.18,.87,-.36),(.58,.33,-.10,.93,.03),(.44,.18,.22,.74,.41),(.33,.09,.36,.48,.68)]}[n]
            a,b=self.B.nonzero()
            graph=coo_matrix((np.linalg.norm(self.points[a]-self.points[b],axis=1),(a,b)),shape=self.B.shape).tocsr()
            seeds=[p for X,Y,Z,U,V in anchors for p in
                   [(X,Y,Z),(.32*X+.68*U,.026,.32*Z+.68*V),(U,-.38,V)]]
            seeds.extend([(0,0,-.43),(0,.22,-.34),(0,0,.2),(0,0,0)])
            ids=[np.linalg.norm(self.points-p,axis=1).argmin() for p in seeds]
            part=dijkstra(graph,indices=ids).argmin(axis=0)//3
            if n=='spider':
                for i,s in enumerate([-1,1]):
                    part[(s*x>.421)&(z>.165)]=4*i+2
            for k,(X,Y,Z,U,V) in enumerate(anchors):
                s=np.sign(X)
                key=str(k)
                root=(s*.153,.025,-.087+.078*(k%4))
                dist=np.hypot(x-root[0],z-root[2])
                m=(part==k)*smooth(dist,.055,.215)*smooth(s*x,.107,.224)
                if k%4==0:m*=smooth(abs(x),.263,.363)
                bend=np.hypot(X-root[0],Z-root[2])
                tibia=smooth(dist+.32*(Y-y),bend-.09,bend+.12)
                j('Coxa'+key,'Pelvis',root,m)
                j('Tibia'+key,'Coxa'+key,(X,Y,Z),m*tibia)
            for i,s in enumerate([-1,1]):
                j('Palp'+str(i),'Pelvis',(s*.11,.024,.21),smooth(z,.226,.34)*smooth(x*s,.21,.114)*smooth(x*s,.01,.08))
        else:
            # Equids stand at slightly different angles and have distinct hock and wing positions.
            cx,front,rear,top,knee,ankle={
              'unicorn':(-.25,.57,-.25,.027,-.398,-.689),
              'griff':(0,.225,-.414,-.21,-.55,-.785),
              'night':(0,.34,-.35,-.036,-.344,-.643),
              'centaur':(-.104,.129,-.71,-.155,-.54,-.788)}[n]
            j('Back','Pelvis',(cx,top,(front+rear)/2),smooth(z,rear,front)*smooth(y,top-.12,top+.17))
            if n=='centaur':
                # The held equipment and quiver travel rigidly with the torso.
                j('Chest','Back',(cx,.132,.19),np.maximum(smooth(y,-.012,.184),smooth(z,.39,.48)))
                j('Head','Chest',(-.145,.703,.26),smooth(y,.647,.755)*smooth(x,.015,-.052)*smooth(z,.076,.176))
            else:
                if n=='griff':
                    base,ear=(.025,.045,.207),(.025,.419,.238)
                    skull=self.part(y>.25,(.04,.5,.30))
                    collar=smooth(z,.019,.15)*smooth(x,.28,.14)
                    neck=smooth(y,-.047,.221)*np.where(y>.25,skull,collar)
                    head=skull*smooth(y,.342,.463)
                else:
                    if n=='night':
                        base,ear=(0,.049,.336),(0,.533,.555)
                        neck=smooth(y+.47*(z-.35),.04,.325)*smooth(z,.243,.392)*smooth(abs(x),.23,.145)
                        head=smooth(z+.48*(y-.5),.412,.621)
                    else:
                        base,ear=(-.25,.054,.505),(-.25,.558,.952)
                        neck=smooth(y+.48*(z-.55),.05,.48)*smooth(z,.275,.526)
                        head=smooth(z+.42*(y-.51),.747,1.022)
                    head*=neck
                j('Neck','Back',base,neck)
                if n=='griff':j('Head','Neck',ear,head)
                else:
                    bridge=np.array(base)*.31+np.array(ear)*.69
                    j('Poll','Neck',bridge,neck*smooth(head,.0,.63))
                    j('Head','Poll',ear,smooth(head,.18,.94))
            # Hip, knee/hock and pastern depths measured on each individual leg.
            depths={
              'night':[(.315,.266,.195),(.365,.38,.40),(-.397,-.54,-.618),(-.344,-.468,-.335)],
              'unicorn':[(.608,.62,.58),(.538,.53,.47),(-.18,-.18,-.128),(-.325,-.38,-.394)],
              'griff':[(.193,.178,.228),(.222,.21,.28),(-.45,-.53,-.539),(-.355,-.41,-.39)],
              'centaur':[(.117,.107,.086),(.148,.142,.14),(-.674,-.70,-.74),(-.70,-.73,-.786)]}[n]
            tail={'unicorn':-.457,'centaur':-.817,'griff':-.55,'night':-.551}[n]
            mask=smooth(z,tail+.052,tail-.075)
            if n=='unicorn':mask=smooth(z,tail+.06+.14*y,tail-.046+.14*y)
            if n=='night':mask*=smooth(abs(x),.17,.114)
            # Where tail hair brushes a hock, trace the surface up from the hoof.
            cut=top-(.27 if n in ("unicorn","centaur") else .175)
            legs=[]
            for k,(hip,bend,toe) in enumerate(depths):
                side=cx+(-.146 if k%2==0 else .146)
                leg=self.part(y<cut,(side,ankle,toe))
                legs.append(leg)
                mask[leg]=0
            j('Tail','Pelvis',(cx,top+.14,tail),mask)
            j('TailTip','Tail',(cx,knee,tail-.12),mask*smooth(y,knee+.22,knee-.16))
            for k,(hip,bend,toe) in enumerate(depths):
                b=str(k)
                s=-1 if k%2==0 else 1
                side=cx+s*.146
                thigh=smooth((x-cx)*s,.005,.076)*smooth(abs(z-hip),.309,.126)
                if n=='night':thigh*=smooth((z-(rear+front)/2)*(1 if k<2 else -1),.02,.21)
                v=np.where(y<cut,legs[k],thigh*(1-mask))*smooth(y,top+.098,top-.153)
                if n=='centaur':v*=smooth(z,.39,.30)
                j('Leg'+b,'Pelvis',(side,top,hip),v)
                j('Knee'+b,'Leg'+b,(side,knee,bend),v*smooth(y,knee+.079,knee-.075))
                j('Hoof'+b,'Knee'+b,(side,ankle,toe),v*smooth(y,ankle+.057,ankle-.039))
            if n in ('night','griff'):
                for i,s in enumerate([-1,1]):
                    u=x*s
                    if n=='night':
                        wing=smooth(u,.105,.207)*smooth(y,-.043,.116)
                        wing=np.maximum(wing,smooth(u,.268,.323))
                        root=(s*.136,.22,.074)
                    else:
                        wing=np.where(y>.25,(~skull)&(u>.12),smooth(u,.109,.269)*smooth(y,-.123,.02))
                        root=(s*.175,.13,.106 if i else .021)
                    j('Wing'+str(i),'Back',root,wing)
                    j('Wrist'+str(i),'Wing'+str(i),(s*.462,.61 if n=='night' else .45,.10 if n=='night' else .21*s),wing*smooth(u,.319,.568))

    def stride(self,r,i,f,trot,drop):
        # Two-link planar IK. The hoof rolls only in swing, and the contact
        # half of the cycle moves backwards at constant ground speed.
        b=str(i)
        hip,knee,foot=[self.bones[key+b][1][1:] for key in ('Leg','Knee','Hoof')]
        upper,lower=knee-hip,foot-knee
        L,M=np.linalg.norm(upper),np.linalg.norm(lower)
        swing=f%(2*pi)/pi
        lift=sin(f)**2 if swing<1 else 0
        travel=-cos(f) if swing<1 else 3-2*swing
        reach=(.39 if trot else .222)/profiles[self.name][3]
        dy,dz=foot-hip
        dy+=drop+(.086 if trot else .056)*lift
        dz+=reach*travel
        bend=np.arccos(np.clip((dy*dy+dz*dz-L*L-M*M)/(2*L*M),-1,1))*(1 if i<2 else -1)
        def angle(y,z):return np.arctan2(-z,-y)
        thigh=angle(dy,dz)-np.arctan2(M*sin(bend),L+M*cos(bend))
        a=thigh-angle(*upper)
        flex=bend-angle(*lower)+angle(*upper)
        r['Leg'+b]=[a,0,0]
        r['Knee'+b]=[flex,0,0]
        r['Hoof'+b]=[-a-flex+(.31 if i<2 else .08)*lift,0,0]

    def skin(self):
        # Diffuse across welded vertices so UV seams cannot open under strain.
        W=np.column_stack(list(self.weights.values()))
        passes={'twig':3,'owl':4,'griff':10,'spider':12,'weaver':14}
        for _ in range(passes.get(self.name,6)):
            W=.48*W+.52*(self.avg@W)
        joints=np.argsort(-W,axis=1)[:,:4]
        weights=np.take_along_axis(W,joints,axis=1)
        weights/=weights.sum(1,keepdims=True)
        return joints[self.inv].astype('u1'),weights[self.inv].astype('f')
    def clips(self):
        clips={'Idle':4}
        clips.update({
          'mer':dict(Swim=1.65,Turn=2.5,Investigate=3.6,Dive=1.1),
          'twig':dict(Climb=1.8,Hide=1.4,Peek=3.3),
          'owl':dict(Preen=3.2,Watch=2.5,Deliver=1.4),
          'weaver':dict(Crawl=1.68,Threat=1.6,Retreat=1.1),
          'spider':dict(Crawl=.77,Climb=.91,Descend=1.65),
          'night':dict(Walk=1.52,Graze=5,Spread=3,Listen=3),
          'unicorn':dict(Walk=1.46,Trot=.78,Graze=5,Listen=3),
          'centaur':dict(Walk=1.58,Trot=.85,Talk=3.4,Listen=3.2),
          'griff':dict(Walk=1.75,Bow=2,Takeoff=1.48,Fly=.99,Glide=2.8,Land=1.5,Preen=4)
        }[self.name])
        return clips
    def sample(self,a,t):
        n=self.name
        r={name:[0,0,0] for name in self.bones}
        h=0
        phase=t*2*pi
        v=sin(phase)
        u=cos(phase)
        pulse=(1-u)*.5
        if n=='owl':
            r['Breast']=[.027*v,0,.017*u]
            r['Head']=[.032*v,.084*v,.04*v]
            if a=='Preen':r['Head']=[.47*pulse,-.88*pulse,-.12*pulse]
            if a=='Watch':r['Head']=[-.115*pulse,.47*v,.16*v]
            if a=='Deliver':r['Head']=[.65*pulse,.05*v,.06*v]
            for i,s in enumerate([-1,1]):
                r['Wing'+str(i)]=[0,0,s*(.035*v+(.21*pulse if a=='Deliver' else 0))]
            r['Tail']=[0,.072*v,.046*u]
        elif n=='mer':
            swim=a in ('Swim','Dive')
            r['Pelvis']=[(1.52 if a=="Dive" else 1.24 if swim else -.07)+.046*v,.11*v,.07*u]
            r['Spine']=[(.105 if swim else .04)*u,.51*pulse if a=='Turn' else .06*v,.08*v]
            r['Head']=[-.68 if swim else .08*u,.38*v if a=='Investigate' else -.12*v,.07*u]
            for i in range(6):
                r['Fin'+str(i)]=[(.205 if swim else .093)*sin(phase-.89*i),.026*v,(.117 if a=='Turn' else .037)*cos(phase-.65*i)]
            for i,s in enumerate([-1,1]):
                r['Arm'+str(i)]=[(.16+.08*v) if swim else -.105*v,0,s*(.11+.11*u)]
                r['Elbow'+str(i)]=[-.16-.12*v,0,.19*s*v]
        elif n=='twig':
            shy=a=='Hide'
            r['Trunk']=[.36*pulse if shy else .06*v,.36*v,(-.44 if shy else .13)*pulse]
            r['Head']=[-.15*v,.43*v,(-.42 if a=='Peek' else .22)*u]
            for i,s in enumerate([-1,1]):
                k=str(i)
                r['Leaf'+k]=[.17*sin(phase*2+s),.27*v,.133*s*u]
                climbing=a=='Climb'
                reach=.98+.39*s*v if climbing else .17+.094*v
                r['Arm'+k]=[-.34+.19*s*u if climbing else -.06+.075*s*v,0,s*reach]
                r['Elbow'+k]=[-.17*pulse,0,s*.19*v]
                if a=='Climb':
                    r['Leg'+k]=[-s*.47*v,0,s*.15*u]
                    r['Knee'+k]=[.62*max(0,s*u),0,0]
        elif n in ('weaver','spider'):
            crawl=a in ('Crawl','Climb','Retreat')
            r['Abdomen']=[.043*v,.021*u,.011*v]
            for i,s in enumerate([-1,1]):
                r['Palp'+str(i)]=[-.13*v-(.49*pulse if a=='Threat' else 0),s*.12*u,0]
                for k in range(4):
                    b=str(i*4+k)
                    step=phase+pi*(k+i)
                    lift=max(0,sin(step))**2*(.143 if crawl else .007)
                    if a=='Threat' and k>1:lift+=.36*pulse
                    stride=(.092 if crawl else .004)*cos(step)*(-1 if a=='Retreat' else 1)
                    r['Coxa'+b]=[-lift*k/3,s*stride,s*lift]
                    r['Tibia'+b]=[.013*v,0,-s*lift*.61]
        else:
            walking=a in ('Walk','Trot')
            trot=a=='Trot'
            flight=a in ('Fly','Glide','Takeoff','Land')
            lean=.03*v
            if a=='Graze':lean=(1.99 if n=='unicorn' else 2.14)+.032*v
            if a=='Bow':lean=1.04*pulse
            if a=='Preen':lean=.37*pulse
            if a=='Listen':lean=-.115*pulse
            r['Back']=[.013*v,.008*v,.009*v]
            if n=='centaur':
                r['Chest']=[.022*v,.13*v if a=='Talk' else .034*v,.012*v]
            else:r['Neck']=[lean,.046*v,.022*v]
            pitch=.037*v+lean*.34+(.11*sin(3*phase) if a=='Talk' else 0)
            if a=='Graze':
                pitch=.73-lean+.052*sin(phase*3)
                r['Poll'][0]=.34*pitch
                pitch*=.66
            look=-.73*pulse if a=='Preen' else (.27 if a=='Listen' else .051)*v
            r['Head']=[pitch,look,.026*v]
            r['Tail']=[.049*u,.155*v,.04*u]
            r['TailTip']=[.034*v,.09*u,.16*sin(phase-.8)]
            for i in range(4):
                b=str(i)
                if walking:
                    f=phase+[0,pi,pi if trot else pi/2,0 if trot else 3*pi/2][i]
                    drop=(.047 if trot else .014)+(.016 if trot else .004)*cos(phase*2)
                    self.stride(r,i,f,trot,drop)
                    h=-drop*profiles[n][3]
                elif flight:
                    fold=1 if a in ('Fly','Glide') else smooth(t,0,1) if a=='Takeoff' else smooth(t,1,0)
                    r['Leg'+b]=[(.83 if i>1 else -.38)*fold,0,0]
                    r['Knee'+b]=[(-.32 if i>1 else 1.12)*fold,0,0]
                    r['Hoof'+b]=[.34*fold,0,0]
            if n in ('night','griff'):
                for i,s in enumerate([-1,1]):
                    if n=='night': flap=.22*pulse if a=='Spread' else .068+.032*v
                    elif flight:flap=-.18+fold*(-.59+(.073 if a=='Glide' else .69)*sin(phase))
                    else:flap=-.18+.052*v
                    r['Wing'+str(i)]=[.06*v,s*(.046*u),s*flap]
                    r['Wrist'+str(i)]=[0,s*.072*v,s*(-.22*u if flight else -.056+.041*u)]
        return r,h

def build(folder,name):
    doc,view,faces,(positions,normals,uv)=source(folder/(name+'.glb'))
    count,yaw,origin,scale=profiles[name]
    assert len(faces)==count,'Unexpected Meshy version'
    rot=Rotation.from_euler('y',yaw,degrees=True)
    points=rot.apply(positions)
    skin=Skin(name,points,faces)
    source_faces=faces
    joints,weights=skin.skin()
    bind=(skin.points[skin.inv]-origin)*scale
    normal=skin.normals(rot.apply(normals))
    # Deduplicate after skinning without losing the boundaries of texture islands.
    _,idx,rev=np.unique(np.hstack([positions,normals,uv]),axis=0,return_index=True,return_inverse=True)
    faces=rev[faces].astype('u2' if len(idx)<65536 else 'u4')
    data=bytearray()
    g={k:doc[k] for k in ['materials','textures','images']}
    if 'samplers' in doc:g['samplers']=doc['samplers']
    g.update(asset={'version':'2.0','generator':'Highlands creature workshop'},buffers=[],bufferViews=[],accessors=[],nodes=[],scenes=[{'nodes':[0,1]}],scene=0,animations=[])
    def push(b):
        g['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=len(b)))
        data.extend(b)
        data.extend(bytes(-len(data)%4))
        return len(g['bufferViews'])-1
    def attr(arr,kind,span=False):
        a=np.asarray(arr)
        acc=dict(bufferView=push(a.tobytes()),count=len(a),componentType={'f':5126,'I':5125,'H':5123,'B':5121}[a.dtype.char],type=kind)
        if span: acc.update(min=a.reshape(len(a),-1).min(0).tolist(),max=a.reshape(len(a),-1).max(0).tolist())
        g['accessors'].append(acc)
        return len(g['accessors'])-1
    def key(a,k):return attr(np.asarray(a,dtype='f'),k,k=='SCALAR')
    attrs=dict(POSITION=attr(bind[idx].astype('f'),'VEC3',True),NORMAL=key(normal[idx],'VEC3'),TEXCOORD_0=key(uv[idx],'VEC2'),JOINTS_0=attr(joints[idx],'VEC4'),WEIGHTS_0=key(weights[idx],'VEC4'))
    g['meshes']=[dict(name=name,primitives=[dict(attributes=attrs,indices=attr(faces.ravel(),'SCALAR'),material=0)])]
    nodes=g['nodes']
    nodes.append(dict(name=name,mesh=0,skin=0))
    names=list(skin.bones)
    ibm=[]
    for b,(parent,pivot) in skin.bones.items():
        base=origin
        if parent:
            base=skin.bones[parent][1]
            nodes[names.index(parent)+1].setdefault('children',[]).append(len(nodes))
        nodes.append(dict(name=b,translation=((pivot-base)*scale).tolist()))
        mat=np.eye(4)
        mat[3,:3]=(origin-pivot)*scale
        ibm.append(mat)
    g['skins']=[dict(joints=list(range(1,len(nodes))),inverseBindMatrices=key(ibm,'MAT4'),skeleton=1)]
    for a,length in skin.clips().items():
        tracks=dict(name=a,channels=[],samplers=[])
        g['animations'].append(tracks)
        ts=np.linspace(0,1,max(24,int(length*18))+1)
        frames=[skin.sample(a,t) for t in ts]
        timeline=key(ts*length,'SCALAR')
        def add(b,path,values):
            tracks['channels'].append(dict(sampler=len(tracks['samplers']),target=dict(node=names.index(b)+1,path=path)))
            tracks['samplers'].append(dict(input=timeline,output=key(values,'VEC4' if path=='rotation' else 'VEC3')))
        for b in names:
            angles=np.array([r[b] for r,h in frames])
            if np.any(angles):
                add(b,'rotation',Rotation.from_euler('xyz',angles).as_quat())
            if b.startswith('Eye'):
                add(b,'scale',[[1,1-.9*max(0,1-abs(t-.67)*19),1] for t in ts])
        if any(h for _,h in frames):
            add('Pelvis','translation',[np.array(nodes[1]['translation'])+[0,h,0] for r,h in frames])
    color=g['textures'][g['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
    normal_map=g['textures'][g['materials'][0]['normalTexture']['index']]['source']
    for i,im in enumerate(g['images']):
        img=Image.open(io.BytesIO(view(im['bufferView'])))
        dim=1536 if i==color else 1024
        img.thumbnail((dim,dim),Image.Resampling.LANCZOS)
        img=skin.ruff_texture(img,uv,source_faces,'color' if i==color else 'normal' if i==normal_map else 'roughness')
        out=io.BytesIO()
        img.convert('RGB').save(out,format='JPEG',quality=91,subsampling=0)
        im.update(bufferView=push(out.getvalue()),mimeType='image/jpeg')
    g['buffers']=[dict(byteLength=len(data))]
    meta=json.dumps(g,separators=(',',':')).encode()
    meta+=b' '*(-len(meta)%4)
    dest=Path('rigs')/(name+'.glb')
    dest.write_bytes(struct.pack('<4s4I',b'glTF',2,len(meta)+len(data)+28,len(meta),0x4E4F534A)+meta+struct.pack('<2I',len(data),0x004E4942)+data)
    print(name,len(idx),len(names),list(skin.clips()),len(data),flush=True)
if __name__=='__main__':
    for species in sys.argv[2:] or profiles:
        build(Path(sys.argv[1]),species)

