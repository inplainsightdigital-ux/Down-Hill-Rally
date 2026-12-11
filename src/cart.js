import * as T from 'three';
import * as C from 'cannon-es';
import { makePigeon, pigeonRagdoll, tubPigeonGrowth } from './pigeon.js';
import { group, mat, painted, piece, scene } from './render.js';

import { VehiclePhysics, tires, pilots } from './vehicle.js';

const white = '#ffffff';
// Share distance-weighted UVs between the apron, rolled rim and inner skin.
const cornerSteps=16, bathSegments=cornerSteps*4;
function bathPoint(n,x,z,r){
  const corner=Math.floor((n%bathSegments)/cornerSteps);
  const angle=corner*Math.PI/2+(n%cornerSteps)*Math.PI/(2*(cornerSteps-1));
  return [Math.sign(Math.cos(corner*Math.PI/2+Math.PI/4))*(x-r)+Math.cos(angle)*r,
    Math.sign(Math.sin(corner*Math.PI/2+Math.PI/4))*(z-r)+Math.sin(angle)*r];
}
const bathU=[0];
for(let n=1;n<=bathSegments;n++){
  const a=bathPoint(n-1,.65,1.15,.33),b=bathPoint(n,.65,1.15,.33);
  bathU.push(bathU.at(-1)+Math.hypot(a[0]-b[0],(a[1]-b[1])*.71));
}
const bathLength=bathU.at(-1);

function bathSurface(profile, cap=false) {
  const positions=[], uv=[], index=[];
  const count=bathSegments;
  const rings=[];
  for(let row=0;row<profile.length-1;row++){
    const a=profile[row],b=profile[row+1];
    for(let i=0;i<5;i++)rings.push(a.map((value,k)=>T.MathUtils.lerp(value,b[k],i/5)));
  }
  rings.push(profile.at(-1));
  rings.forEach(([x,y,z,r],row)=>{
    for(let n=0;n<=count;n++) {
      const [px,pz]=bathPoint(n,x,z,r);
      positions.push(px,y,pz);
      uv.push(bathU[n]/bathLength,row/Math.max(1,rings.length-1));
      if(n&&row) {
        const k=row*(count+1)+n;
        index.push(k-count-2,k-1,k,k-count-2,k,k-count-1);
      }
    }
  });
  if(cap) {
    const end=(rings.length-1)*(count+1);
    const center=positions.length/3;
    positions.push(0,profile.at(-1)[1],0);
    uv.push(.5,.5);
    for(let n=0;n<count;n++) index.push(end+n,end+n+1,center);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const normals=geometry.attributes.normal;
  const first=new T.Vector3(), last=new T.Vector3();
  for(let i=0;i<rings.length;i++){
    const start=i*(count+1), end=start+count;
    first.fromBufferAttribute(normals,start).add(last.fromBufferAttribute(normals,end)).normalize();
    normals.setXYZ(start,...first.toArray());
    normals.setXYZ(end,...first.toArray());
  }
  return painted(geometry);
}
function cableGeometry(points,radius,segments=28,sides=7){
  return painted(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),
    segments,radius,sides));
}
const clawAnkle=cableGeometry([[0,.115,0],[.029,-.048,0],[.018,-.152,0],[.095,-.212,.027]],.040,12,8);
const bathFeet=[[-.45,-.06,-.40],[-.49,-.08,.08],[.49,-.033,-.16],[.45,-.033,.32]];
const lashGeometry=[
  [[-.55,-.03,.64],[-.68,.25,.66],[-.67,.59,.67],[-.18,.90,.82],[.14,.98,.86],[.42,.82,.81],[.69,.58,.68],[.65,.34,.66],[.54,-.05,.63]],
  [[-.55,-.04,.78],[-.66,.25,.75],[-.65,.58,.75],[-.14,.77,.93],[.19,.87,1.15],[.52,.78,1.13],[.70,.54,.78],[.65,.23,.76],[.54,-.04,.74]]
].map(points=>cableGeometry(points,.029));
const blowerHandle=cableGeometry([[-.155,.95,.86],[-.15,1.05,.88],[-.10,1.10,.91],
  [.11,1.10,.91],[.15,1.05,.88],[.155,.95,.86]],.028);
export const blowerOutlet=new T.Vector3(.23,.405,2.06);
const blowerBase=new T.Vector3(0,.72,1.08), blowerMouth=new T.Vector3(0,blowerOutlet.y,blowerOutlet.z);
const tubeTilt=Math.atan2(blowerMouth.z-blowerBase.z,blowerMouth.y-blowerBase.y);

const blowerTube=(()=>{
  const length=blowerBase.distanceTo(blowerMouth), profile=[];
  const add=(t,r)=>profile.push(new T.Vector2(r,(t-.5)*length));
  add(0,.096);
  for(let i=0;i<13;i++){
    const t=.05+i*.069, radius=.095-i*.0016;
    add(t,radius*.82); add(t+.017,radius); add(t+.037,radius*.98); add(t+.047,radius*.81);
  }
  add(1,.077);
  return painted(new T.LatheGeometry(profile,24));
})();

export function bindVisualLoad(parent,selection,topPart=null){
  if(selection.ride==='tub'&&selection.push==='blower'){
    const lash=group(parent);
    for(const geometry of lashGeometry)lash.add(new T.Mesh(geometry,mat('#c7a46a','rope')));
    const knot=piece(lash,'bird','#bca174','rope',[.664,.55,.756],[.073,.08,.083]);
    knot.rotation.z=.5;
  }
  if(selection.top==='cone'&&topPart){
    const y={blower:.105,extinguisher:-.040,sodas:-.224}[selection.push]??0;
    const mount={blower:[.23,-.09],extinguisher:[0,.14],sodas:[.22,.14]}[selection.push];
    if(mount)topPart.position.set(mount[0],y,mount[1]);
    topPart.userData.mountHeight=topPart.position.y;
  }
}
const bathShell={
  outside:bathSurface([[.45,-.04,.88,.3],[.58,.08,.985,.31],[.64,.39,1.10,.32],[.647,.49,1.15,.33]]),
  rim:bathSurface([[.647,.49,1.15,.33],[.692,.506,1.196,.35],[.722,.544,1.225,.363],[.715,.59,1.218,.363],[.689,.622,1.190,.358],[.604,.626,1.11,.334],[.554,.595,1.066,.316],[.535,.54,1.045,.3]]),
  inside:bathSurface([[.535,.54,1.045,.3],[.50,.31,.945,.30],[.39,.12,.78,.27]],true)
};
const rindSplit=painted(new T.ShapeGeometry(new T.Shape([
  [-.49,-.14],[-.24,-.25],[-.17,-.47],[.03,-.36],[.22,-.47],[.33,-.24],
  [.48,-.12],[.37,.07],[.44,.28],[.21,.31],[.08,.48],[-.08,.31],
  [-.32,.41],[-.29,.19],[-.50,.09]
].map(([x,y])=>new T.Vector2(x,y)))));

export function part(parent, type, id, ghost=false, seated=false) {
  const g = group(parent);
  const p = (kind,color,tex,xyz,size,r) => piece(g,kind,color,tex,xyz,size,r,ghost);
  if (type === 'ride') {
    if (id === 'tub') {
      g.scale.z=.71;
      for (const [name, geometry] of Object.entries(bathShell)) {
        const color={outside:'#ffffff',rim:'#ffffff',inside:'#f1f1f4'}[name];
        const skin=new T.Mesh(geometry,mat(color,name==='inside'?'enamel':name==='rim'?'card_rim':'card_enamel',0,ghost));
        g.add(skin);
        if(name==='inside')g.userData.seatSurface=skin.geometry.boundingBox.min.y;
      }
      for(const [x,y,z] of bathFeet){
        const foot=group(g);
        const side=Math.sign(x);
        foot.position.set(x,y,z);
        foot.rotation.y=side*(z<0?-.32:.29);
        foot.scale.x=side;
        foot.scale.y=1.16;
        foot.add(new T.Mesh(clawAnkle,mat('#e8cb98','card_iron',0,ghost)));
        for(const pad of [-1,0,1]){
          piece(foot,'bird','#e9cc98','card_iron',[.093+(.017-Math.abs(pad)*.014),-.205,.025+pad*.047],
            [.098,.055,.066],[0,-pad*.37,0],ghost);
        }
      }
      p('wheel','#4b5051','',[0,.13,-.49],[.18,.023,.18]);
      for(let link=0;link<7;link++) {
        p('ball','#aa9470','',[Math.sin(link*.62)*.043,.18+link*.055,-.54-link*.039],[.045,.075,.04]);
      }
    } else if (id === 'trolley') {
      const floor=p('box','#818c96','',[0,.06,0],[1.04,.08,2.04]);
      g.userData.seatSurface=new T.Box3().setFromObject(floor).max.y-g.getWorldPosition(new T.Vector3()).y;
      for (const side of [-1,1]) {
        p('plane','#fff','chrome_mesh-cut',[side*.55,.32,0],[2.16,.56,1],[0,Math.PI/2,0]);
        p('plane','#fff','chrome_mesh-cut',[0,.32,side*1.04],[1.15,.56,1]);
        p('box','#adb8c1','',[side*.55,.56,0],[.045,.05,2.13]);
        p('box','#a9b5bf','',[0,.56,side*1.03],[1.14,.043,.043]);
      }
      p('box','#d0333d','',[0,.33,.74],[.76,.13,.38]);
      p('box','#d0333d','',[0,.72,.98],[1.35,.12,.11]);
    } else {
      p('box',white,'sofa_velvet',[0,.1,0],[1.86,.38,1.77]);
      p('box',white,'sofa_velvet',[0,.61,.67],[1.77,.74,.39],[-.12,0,0]);
      for (const side of [-1,1]) {
        p('box','#f2d3b1','sofa_velvet',[side*.86,.41,-.07],[.26,.49,1.58]);
        p('wheel','#e8ba92','sofa_velvet',[side*.86,.63,-.065],[.24,1.58,.24],[Math.PI/2,0,0]);
        for(const z of [-.62,.61]) p('box','#744133','',[side*.68,-.16,z],[.18,.17,.17]);
      }
      for (let i=-1;i<=1;i++) {
        const cushion=p('box','#fff0ce','sofa_velvet',[i*.52,.35,-.17],[.47,.16,1.13]);
        p('box','#eee0bb','',[i*.52,.363,-.741],[.46,.025,.021]);
        p('box','#eee0bb','',[i*.52,.71,.403],[.42,.019,.018]);
        if(!i)g.userData.seatSurface=new T.Box3().setFromObject(cushion).max.y-g.getWorldPosition(new T.Vector3()).y;
        p('box','#f7debf','sofa_velvet',[i*.52,.64,.468],[.48,.60,.11],[-.12,0,0]);
      }
    }
  } else if (type === 'wheels') {
    const radius=wheelRadius(id);
    for (const side of [-1,1]) for (const z of [-.72,.72]) {
      const wheel=group(g);
      wheel.position.set(side*(id==='tractor'?.92:.72),id==='melons'?-.07:-.35,z);
      const w=(kind,c,tex,xyz,size,r) => piece(wheel,kind,c,tex,xyz,size,r,ghost);
      if (id === 'melons') {
        const shell=w('melon',white,'watermelon',[0,0,0],[.275,radius*2,radius*2]);
        const plane=wheel.userData.treadPlane=new T.Vector4(0,1,0,-10000);
        shell.onBeforeRender=(_renderer,_scene,_camera,_geo,material)=>{
          if(!material.uniforms?.treadPlane)return;
          material.uniforms.treadPlane.value.copy(plane);
          material.uniformsNeedUpdate=true;
        };
        const cut=group(wheel);
        cut.position.set(side*.125,.073,-.024);
        cut.scale.setScalar(2.3);
        for(const [color,offset,scale] of [['#2e491b',.014,.20],['#9ab855',.016,.179],['#e45165',.018,.153]]){
          const split=new T.Mesh(rindSplit,mat(color,'',0,ghost));
          split.position.x=side*offset;
          split.rotation.y=side*Math.PI/2;
          split.scale.setScalar(scale);
          cut.add(split);
        }
        for(const [y,z] of [[-.032,.022],[.027,-.033],[.04,.029],[-.007,-.027]]){
          piece(cut,'wheel','#38252a','',[side*.030,y,z],[.008,.0015,.015],[0,0,Math.PI/2],ghost);
        }
        for(const [y,z,angle] of [[.087,.013,.47],[.061,-.068,-.62],[-.066,-.05,.72]]){
          piece(cut,'box','#304521','',[side*.016,y,z],[.011,.005,.051],[angle,0,0],ghost);
        }
        cut.visible=false;
        wheel.userData.pulp=cut;
        w('wheel','#b0825e','card_iron',[side*.134,0,0],[.135,.029,.135],[0,0,Math.PI/2]);
        w('wheel','#d0b496','card_iron',[side*.156,0,0],[.076,.018,.076],[0,0,Math.PI/2]);
      }
      else {
        w('wheel','#aaa7a3',id==='tractor'?'tyre':'',[0,0,0],[radius*2,id==='tractor'?.43:.075,radius*2],[0,0,Math.PI/2]);
        if(id==='casters')w('plane',white,'caster-cut',[side*.042,0,0],[.082,.082,1],[0,Math.PI/2,0]);
        w('wheel',id==='tractor'?'#d9b249':'#8a9baa','',[side*(id==='tractor'?.221:.042),0,0],[radius*1.1,.022,radius*1.1],[0,0,Math.PI/2]);
      }
    }
  } else if (type === 'push') {
    if (id === 'blower') {
      g.position.x=.23;
      p('blower-shell','#fff','blower',[0,.73,.92],[.50,.50,.43],[-.18,0,0]);
      const center=blowerBase.clone().lerp(blowerMouth,.5);
      const pipe=new T.Mesh(blowerTube,mat('#303135','',0,ghost));
      pipe.position.copy(center);
      pipe.rotation.x=tubeTilt;
      g.add(pipe);
      p('tube','#14181b','',blowerMouth.toArray(),[.155,.045,.155],[tubeTilt,0,0]);
      g.add(new T.Mesh(blowerHandle,mat('#222528','',0,ghost)));
    } else if (id === 'extinguisher') {
      p('wheel','#fff','extinguisher',[0,.46,1.05],[.34,.77,.34],[.12,0,.17]);
      p('box','#fff4cf','',[0,.42,1.229],[.21,.27,.018]);
      p('box','#2d3030','',[0,.88,1.08],[.33,.12,.18]);
    } else {
      g.position.set(.22,0,-.33);
      p('box','#6a766c','',[0,.22,1.05],[1.04,.35,.61]);
      for (let x=-2;x<=2;x++) for (const z of [.91,1.16]) {
        p('wheel','#fff','can_teal',[x*.18,.51,z],[.14,.42,.14]);
        p('wheel','#e3e8db','',[x*.18,.74,z],[.085,.05,.085]);
      }
    }
  } else if (type === 'top') {
    if (id === 'umbrella') {
      p('wheel','#ad9880','',[.44,1.04,.72],[.055,2.15,.055]);
      const top=group(g);
      top.position.set(.44,2.08,.72);
      top.rotation.z=.11;
      const canopy=new T.ConeGeometry(1.26,.47,8);
      const colors=['#fff','#c8e9ef'];
      const facets=canopy.toNonIndexed();
      const pos=facets.attributes.position;
      for (let i=0;i<24;i+=3) {
        const points=Array.from({length:3},(_,j)=>[pos.getX(i+j),pos.getY(i+j),pos.getZ(i+j)]);
        const geometry=new T.BufferGeometry().setFromPoints(points.map(a=>new T.Vector3(...a)));
        geometry.computeVertexNormals();
        geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1],2));
        const sample=piece(top,'cone',colors[(i/3)%2],'umbrella_canvas',[0,0,0],[1,1,1],null,ghost);
        geometry.setAttribute('color',new T.Float32BufferAttribute(new Array(9).fill(1),3));
        sample.geometry=geometry;
        sample.userData.owned=true;
      }
      canopy.dispose();
      facets.dispose();
    } else if (id === 'cone') {
      p('box','#333332','card_iron',[0,.99,.965],[.26,.045,.23]);
      p('cone','#fff','cone',[0,1.16,.965],[.24,.30,.24]);
      p('wheel','#fff1d5','',[0,1.148,.965],[.133,.045,.133]);
    } else {
      p('box','#736955','',[0,1.05,.79],[1.27,.11,.12]);
      p('box',white,'mattress',[0,1.72,.8],[1.55,.27,1.48],[.18,0,0]);
      for (const x of [-.46,.46]) p('box','#48394d','',[x,1.86,.8],[.073,.025,1.52],[.18,0,0]);
    }
  } else {
    const model = pilot(g,id,ghost,seated);
    model.root.position.y=id==='pigeon'?.24:.41;
    if(model.bones)g.userData.pigeon=model;
  }
  return g;
}
export function disposeMesh(root) {
  root.traverse(node=>{
    if(node.userData.owned)node.geometry.dispose();
    if(node.userData.disposeMaterial)node.material.dispose();
    if(node.isSkinnedMesh)node.skeleton.dispose();
  });
  root.removeFromParent();
}
export function wheelRadius(id) {
  return tires[id].radius;
}

const offsets = [[0,.50,0],[0,1.02,-.075],[-.4,.53,.03],[.4,.53,.03],[-.20,.14,-.23],[.20,.14,-.23]];
export function pilot(parent,id,ghost=false,seated=false) {
  if(id==='pigeon')return makePigeon(parent,ghost,seated);
  const root=group(parent);
  const limbs=offsets.map(xyz => {
    const joint=group(root);
    joint.position.set(...xyz);
    return joint;
  });
  const [torso,head] = limbs;
  const p=(g,kind,c,tex,xyz,size,r) => piece(g,kind,c,tex,xyz,size,r,ghost);
  const sheep=id==='sheep';
  p(torso,sheep?'box':'ball','#fff',sheep?'wool':'hotdog_suit',[0,0,0],[.73,.63,.66]);
  if(!sheep){
    p(torso,'ball','#fff','sausage',[0,-.12,0],[.62,.73,.56]);
    for(const side of [-1,1])p(torso,'ball','#fff','bun',[side*.29,.19,.06],[.37,1.19,.63],[0,0,side*.04]);
  }
  p(head,'ball',sheep?'#827680':'#e5a579','',[0,0,0],[.72,.65,.55]);
  if(sheep){
    p(head,'ball','#f4e3ca','wool',[0,.24,-.055],[.78,.34,.64]);
    for(const side of [-1,1]){
      p(head,'ball','#75666f','',[side*.37,.055,0],[.34,.15,.23],[0,0,side*.19]);
      p(head,'ball','#d59a83','',[side*.45,.045,.082],[.18,.102,.08]);
    }
  }else{
    p(head,'ball','#e1a75f','bun',[0,.21,-.07],[.79,.51,.64]);
    p(head,'box','#f3d269','',[0,.43,-.08],[.075,.06,.36],[0,0,.19]);
  }
  for(const side of [-1,1]){
    p(head,'ball','#f9eedf','',[side*.15,.063,.251],[.12,.14,.072]);
    p(head,'ball','#292435','',[side*.155,.062,.287],[.059,.085,.042]);
  }
  p(head,'ball',sheep?'#b88991':'#914d4c','',[0,-.118,.268],[.23,.12,.14]);
  if(!sheep)p(head,'ball','#f5c5b0','',[0,-.091,.319],[.125,.04,.044]);
  for(let i=2;i<6;i++){
    const arm=i<4, sign=i%2===0?-1:1;
    p(limbs[i],arm?'ball':'box',sheep?'#d8c5ad':'#b9503f','',[0,-.08,0],[.22,arm?.48:.34,.23],[0,0,sign*.18]);
    if(arm)p(limbs[i],'ball',sheep?'#77656b':'#eeb386','',[0,-.31,0],[.23,.16,.23]);
    else p(limbs[i],'box',sheep?'#77656b':'#6d4d52','',[0,-.22,-.052],[.22,.12,.31]);
  }
  return { root, limbs };
}

export class Cart {
  constructor(world, selection) {
    this.world=world;
    this.selection=selection;
    
    this.root=group(scene);
    this.parts={};
    this.axles=[];
    this.melonStubs=selection.wheels==='melons'&&selection.ride==='tub';
    for (const type of ['ride','wheels','push','top']) this.parts[type]=part(this.root,type,selection[type]);
    bindVisualLoad(this.root,selection,this.parts.top);
    if(this.melonStubs){
      for(let i=0;i<4;i++)this.axles.push(piece(this.root,'box','#bb896b','card_iron',[0,0,0],[1,.084,.098]));
    }else for(const z of [-.72,.72])this.axles.push(piece(this.root,'box','#665447','',[0,-.4,z],[1.36,.052,.071]));
    this.topCoverage={value:1};
    this.topMaterials=new Map();
    this.parts.top.traverse(node=>{
      if(!node.isMesh)return;
      const original=node.material;
      if(!this.topMaterials.has(original)) {
        const material=original.clone();
        material.uniforms={...original.uniforms,coverage:this.topCoverage};
        material.transparent=true;
        this.topMaterials.set(original,material);
      }
      node.material=this.topMaterials.get(original);
    });
    this.model=pilot(scene,selection.pilot,false,true);
    for(const model of [this.root,this.model.root])model.traverse(node=>{
      if(!node.isMesh)return;
      node.castShadow=true;
      node.receiveShadow=true;
    });
    const torso=this.model.limbs?.[0];
    // Preserve the tuned seated mass distribution independently of the pilot mesh.
    const torsoBottom=this.model.bones?-.3509953462371842:
      new T.Box3().setFromObject(torso).min.y-torso.getWorldPosition(new T.Vector3()).y;
    this.seatHeight=this.parts.ride.userData.seatSurface-torsoBottom+.045;
    this.physics=new VehiclePhysics(world,selection,this.seatHeight,this.parts.wheels.children);
    this.stats=this.physics.ride;
    this.body=this.physics.body;
    this.wheels=this.physics.vehicle;
    this.bodies=[];
    this.joints=[];
    this.detached=null;
    this.seat=null;
    const mass=pilots[selection.pilot].mass;
    if(this.model.bones)this.ragdoll=pigeonRagdoll(world,this.model,selection.ride==='tub'?tubPigeonGrowth:1);
    else offsets.forEach((offset,i)=>{
      const shape=i===1?new C.Sphere(.24):new C.Box(new C.Vec3(i===0?.29:.075,i===0?.27:.16,.12));
      const b=new C.Body({mass:(i===0?5:i===1?2:1)*mass/11,linearDamping:.13,angularDamping:.25});
      b.addShape(shape);
      b.collisionFilterGroup=4;
      b.collisionFilterMask=1;
      b.collisionResponse=false;
      this.bodies.push(b);
      if(i) {
        const pivotA=new C.Vec3(offset[0]*.66,(offset[1]-.5)*.48,offset[2]*.55);
        const pivotB=new C.Vec3(-offset[0]*.34,-(offset[1]-.5)*.52,-offset[2]*.45);
        const joint=new C.ConeTwistConstraint(this.bodies[0],b,{
          pivotA,pivotB,axisA:new C.Vec3(0,1,0),axisB:new C.Vec3(0,1,0),
          angle:i===1?.47:1.1,twistAngle:.55,maxForce:105,collideConnected:false
        });

        this.joints.push(joint);
      }
    });
    this.body.collisionFilterGroup=2;
    this.body.collisionFilterMask=1;
  }
  pose(x,y,z,yaw,pace=0,pitch=0) {
    this.body.quaternion.setFromEuler(pitch,yaw,0,'YXZ');
    this.body.position.set(x,y,z).vadd(this.body.vectorToWorldFrame(this.physics.center),this.body.position);
    this.body.previousPosition.copy(this.body.position);
    this.body.velocity.set(-Math.sin(yaw)*pace,0,-Math.cos(yaw)*pace);
    this.body.angularVelocity.setZero();
    this.resetPilot();
  }
  resetPilot() {
    this.ragdoll?.clear();
    this.bodies.forEach((body,i)=>{
      this.world.removeBody(body);
      const [x,y,z]=offsets[i];
      this.body.quaternion.vmult(new C.Vec3(x,y+this.seatHeight-offsets[0][1],z).vsub(this.physics.center),body.position);
      body.position.vadd(this.body.position,body.position);
      body.quaternion.copy(this.body.quaternion);
      body.velocity.copy(this.body.velocity);
      body.angularVelocity.setZero();
    });
    this.catchPilot();
  }
  catchPilot() {
    for(const joint of this.joints)this.world.removeConstraint(joint);
    this.seat=true;
    if(this.physics.rider.mass===0){
      this.physics.rider.mass=this.physics.pilot.mass;
      this.physics.updateMass();
    }
  }
  eject(detach=true,impulse=105,normal=null) {
    this.topCoverage.value=1;
    this.seat=false;
    this.physics.rider.mass=0;
    this.physics.updateMass();
    const force=Math.min(12,Math.sqrt(impulse/pilots[this.selection.pilot].mass)*1.65);
    const direction=normal||new C.Vec3(.55,0,-.83);
    this.ragdoll?.eject(this.body,force,direction);
    this.model.limbs?.forEach((node,i)=>{
      const body=this.bodies[i];
      body.position.copy(node.position);
      body.quaternion.copy(node.quaternion);
      body.collisionResponse=true;
      this.world.addBody(body);
      body.velocity.copy(this.body.velocity);
      body.velocity.x+=direction.x*force;
      body.velocity.y+=2.5+force*.37;
      body.velocity.z+=direction.z*force;
      body.angularVelocity.set(2,1,3);
    });
    this.joints.forEach((joint,i)=>{
      const torso=this.bodies[0], limb=this.bodies[i+1];
      const midpoint=new C.Vec3();
      torso.position.lerp(limb.position,.59,midpoint);
      torso.pointToLocalFrame(midpoint,joint.pivotA);
      limb.pointToLocalFrame(midpoint,joint.pivotB);
      if(impulse<215+i*17)this.world.addConstraint(joint);
    });
    if (!detach || this.detached) return;
    const top=this.parts.top;
    this.root.updateMatrixWorld(true);
    scene.attach(top);
    const topSpec=this.physics.top;
    this.detachedOffset=new C.Vec3(...topSpec.center);
    const shape=new C.Box(new C.Vec3(...topSpec.size.map(n=>n/2)));
    const b=new C.Body({mass:topSpec.mass,shape,linearDamping:.16});
    if(this.selection.top==='cone'){
      const pitch=top.userData.detachPitch??0, height=top.userData.detachHeight??0;
      const rotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),pitch);
      const center=new T.Vector3(...topSpec.center).applyQuaternion(rotation);
      center.y+=height;
      b.quaternion.copy(this.root.getWorldQuaternion(new T.Quaternion()).multiply(rotation));
      b.position.copy(this.root.localToWorld(center));
      this.detachedOffset=b.pointToLocalFrame(new C.Vec3(top.position.x,top.position.y,top.position.z));
      this.detachedOffset.negate(this.detachedOffset);
    }else{
      b.quaternion.copy(top.quaternion);
      b.position.copy(top.localToWorld(new T.Vector3(...topSpec.center)));
    }
    b.collisionFilterGroup=4;
    b.collisionFilterMask=1;
    this.physics.accessory.mass=0;
    this.physics.updateMass();
    b.velocity.copy(this.body.velocity);
    b.velocity.y+=3.5;
    b.angularVelocity.set(3,1,2);
    this.world.addBody(b);
    this.detached=b;
  }
  recoverTop() {
    if (!this.detached) return;
    this.world.removeBody(this.detached);
    const top=this.parts.top;
    this.root.add(top);
    top.position.set(0,0,0);
    top.quaternion.identity();
    this.detached=null;
    this.physics.accessory.mass=this.physics.top.mass;
    this.physics.updateMass();
  }
  sync(visualTime=0, riding=false) {
    const b=this.body;
    this.root.position.copy(b.position).sub(b.vectorToWorldFrame(this.physics.center));
    this.root.quaternion.copy(b.quaternion);
    const inverseChassis=this.root.quaternion.clone().invert();
    this.parts.wheels.children.forEach((node,i)=>{
      const contact=this.wheels.wheelInfos[i].isInContact;
      this.wheels.updateWheelTransform(i);
      this.wheels.wheelInfos[i].isInContact=contact;
      const wheel=this.wheels.wheelInfos[i].worldTransform;
      node.position.copy(wheel.position).sub(this.root.position).applyQuaternion(inverseChassis);
      node.quaternion.copy(wheel.quaternion).premultiply(inverseChassis);
    });
    if(this.melonStubs){
      this.axles.forEach((stub,i)=>{
        const wheel=this.parts.wheels.children[i].position;
        const sign=i<2?-1:1;
        const bracket=new T.Vector3(sign*.37,-.035,i%2===0?-.59:.59);
        stub.position.copy(bracket).lerp(wheel,.5);
        stub.scale.x=bracket.distanceTo(wheel);
        stub.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),wheel.clone().sub(bracket).normalize());
      });
    }else for(let n=0;n<2;n++){
      const left=this.parts.wheels.children[n].position,right=this.parts.wheels.children[n+2].position;
      this.axles[n].position.copy(left).lerp(right,.5);
      this.axles[n].scale.x=right.distanceTo(left);
      this.axles[n].rotation.z=Math.atan2(right.y-left.y,right.x-left.x);
    }
    const health=this.physics.health;
    this.parts.wheels.children.forEach((node,i)=>{
      if(this.selection.wheels!=='melons')return;
      node.visible=health[i]>0;
      const plane=node.userData.treadPlane;
      const wheel=this.wheels.wheelInfos[i];
      if(wheel.isInContact&&health[i]<.78){
        const {hitPointWorld,hitNormalWorld}=wheel.raycastResult;
        plane.set(hitNormalWorld.x,hitNormalWorld.y,hitNormalWorld.z,hitNormalWorld.dot(hitPointWorld)+.022);
      }else plane.set(0,1,0,-10000);
      const squash=.70+.30*health[i];
      node.scale.set(1+(1-squash)*.5,squash,squash);
      node.userData.pulp.visible=health[i]<.78;
      node.userData.pulp.scale.setScalar(2.3*(.48+(1-health[i])*.8));
    });
    if(this.seat){
      if(this.model.bones)this.posePigeon(false,visualTime,riding);
      else this.poseSeated();
    } else if(this.ragdoll)this.ragdoll.sync();
    else {
      this.model.limbs.forEach((node,i)=>{
        node.position.copy(this.bodies[i].position);
        node.quaternion.copy(this.bodies[i].quaternion);
      });
    }
    if (this.detached) {
      this.parts.top.position.copy(this.detached.position).sub(this.detached.vectorToWorldFrame(this.detachedOffset));
      this.parts.top.quaternion.copy(this.detached.quaternion);
    }
  }
  setPilotPose(pose){
    this.root.updateMatrixWorld();
    pose.forEach(([position,rotation],i)=>{
      const limb=this.model.limbs[i];
      limb.position.copy(this.root.localToWorld(new T.Vector3(...position)));
      limb.quaternion.copy(this.root.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(...rotation,'YXZ')));
    });
  }
  poseSeated(){
    const y=this.seatHeight;
    this.setPilotPose([
      [[0,y,.01],[.17,Math.PI,0]],
      [[0,y+.48,-.09],[.05,Math.PI,0]],
      [[-.28,y+.12,-.13],[-.69,Math.PI,-.23]],
      [[.28,y+.12,-.13],[-.69,Math.PI,.23]],
      [[-.18,y-.03,-.36],[-1.21,Math.PI,0]],
      [[.18,y-.03,-.36],[-1.21,Math.PI,0]]
    ]);
  }
  posePigeon(photo,time=0,riding=true,shot=null){
    const airborne=!this.wheels.wheelInfos.some(wheel=>wheel.isInContact);
    this.model.seat(this,time,riding,airborne,airborne&&Math.abs(this.body.velocity.y)<1.5,photo?.73:shot);
  }
  dispose() {
    this.recoverTop();
    this.physics.dispose();
    this.ragdoll?.clear();
    this.joints.forEach(j=>this.world.removeConstraint(j));
    this.bodies.forEach(b=>this.world.removeBody(b));
    for(const material of this.topMaterials.values())material.dispose();
    disposeMesh(this.root);
    disposeMesh(this.model.root);
  }
}
