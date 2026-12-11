import * as T from 'three';
import * as C from 'cannon-es';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { camera, renderer } from './render.js';

let asset, seatedAsset;
const scale=1.05/.32053652252050374;
export const tubPigeonGrowth=1.2;
const axes={x:new T.Vector3(1,0,0),y:new T.Vector3(0,1,0),z:new T.Vector3(0,0,1)};
const rotation=(axis,angle)=>new T.Quaternion().setFromAxisAngle(axes[axis],angle);
const detailGeometry=new T.SphereGeometry(1,16,10);
const detailMaterials={
  eye:new T.MeshStandardMaterial({color:0xf9ebd6,roughness:.55}),
  iris:new T.MeshStandardMaterial({color:0xf5b44a,roughness:.40}),
  pupil:new T.MeshStandardMaterial({color:0x140f1b,roughness:.32}),
  shine:new T.MeshBasicMaterial({color:0xffffff}),
  toe:new T.MeshStandardMaterial({color:0xd4a6a1,roughness:.86}),
  claw:new T.MeshStandardMaterial({color:0xf0d7be,roughness:.80})
};
function seatedDetails(rig,bones){
  rig.updateWorldMatrix(true,true);
  function mount(boneName,position){
    const bone=bones.get(boneName), mount=new T.Group();
    mount.position.copy(rig.localToWorld(new T.Vector3(...position)));
    mount.quaternion.copy(rig.getWorldQuaternion(new T.Quaternion()));
    mount.scale.copy(rig.getWorldScale(new T.Vector3()));
    mount.updateMatrixWorld(true);
    bone.attach(mount);
    return mount;
  }
  function ellipse(parent,material,position,scale){
    const mesh=new T.Mesh(detailGeometry,detailMaterials[material]);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    parent.add(mesh);
  }
  const eye=mount('head',[-.033,.621,-.340]);
  eye.rotation.y+=1.19;
  ellipse(eye,'eye',[0,0,0],[.029,.029,.011]);
  ellipse(eye,'iris',[.002,-.001,.010],[.018,.018,.006]);
  ellipse(eye,'pupil',[.005,0,.015],[.009,.010,.003]);
  ellipse(eye,'shine',[.002,.007,.017],[.004,.004,.002]);
  for(const [part,position,angle] of [['foot_R',[-.155,.273,.446],-.17],['foot_L',[.338,.419,.311],.47]]){
    const toe=mount(part,position);
    toe.rotation.y+=angle;
    for(let i=-1;i<=1;i++){
      ellipse(toe,'toe',[i*.020,-Math.abs(i)*.006,.009],[.010,.013,.021]);
      ellipse(toe,'claw',[i*.021,-Math.abs(i)*.006-.005,.026],[.006,.009,.009]);
    }
  }
}
function sharpPigeonMap(original){
  const canvas=document.createElement('canvas');
  const size=768, block=4;
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(original.image,0,0,size,size);
  const frame=ctx.getImageData(0,0,size,size), data=frame.data;
  const source=data.slice(), stride=size*4;
  for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){
    const k=y*stride+x*4;
    const bx=Math.floor(x/block), by=Math.floor(y/block);
    const center=(by*block+2)*stride+(bx*block+2)*4;
    const fleck=(((bx*91)^(by*137)^(bx*by*71))%13-6)*1.4;
    for(let c=0;c<3;c++){
      const at=k+c, sharp=source[at]*1.72-.18*(source[at-4]+source[at+4]+source[at-stride]+source[at+stride]);
      data[at]=Math.round((sharp*.34+source[center+c]*.66+fleck)/16)*16;
    }
  }
  ctx.putImageData(frame,0,0);
  const map=original.clone();
  map.image=canvas;
  map.needsUpdate=true;
  return map;
}
function colorTracksuit(material){
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 costumePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n costumePoint=position;');
    shader.fragmentShader='varying vec3 costumePoint;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 c=diffuseColor.rgb;
      float chroma=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
      float suit=smoothstep(.014,.071,c.b-c.g)*(1.-smoothstep(.18,.42,c.b));
      c=mix(c,c*vec3(1.36,1.12,1.52)+vec3(.018,.011,.036),suit);
      float stripe=(1.-smoothstep(.035,.15,chroma))*smoothstep(.24,.65,c.g);
      c=mix(c,min(vec3(1.),c*1.30+vec3(.034)),stripe);
      float collar=smoothstep(.419,.462,costumePoint.y)*(1.-smoothstep(.533,.569,costumePoint.y));
      collar*=smoothstep(-.467,-.405,costumePoint.z)*(1.-smoothstep(-.222,-.174,costumePoint.z));
      collar*=1.-smoothstep(.096,.145,abs(costumePoint.x+.081));
      vec3 sheen=mix(vec3(.181,.048,.260),vec3(.042,.262,.138),smoothstep(.454,.532,costumePoint.y));
      c=mix(c,c*.78+sheen,collar*.63);
      float bill=smoothstep(-.319,-.260,costumePoint.z)*(1.-smoothstep(-.220,-.174,costumePoint.z));
      bill*=smoothstep(.524,.559,costumePoint.y)*(1.-smoothstep(.600,.626,costumePoint.y));
      bill*=1.-smoothstep(.055,.094,abs(costumePoint.x+.076));
      float edge=smoothstep(.075,.31,max(c.r,max(c.g,c.b)));
      vec3 horn=mix(vec3(.40,.102,.125),vec3(.62,.355,.125),smoothstep(.566,.601,costumePoint.y));
      c=mix(c,c*.53+horn,bill*edge*.59);
      diffuseColor.rgb=c;
    `).replace('#include <opaque_fragment>',`
      float crown=smoothstep(.495,.66,costumePoint.y);
      float face=crown*(1.-smoothstep(.12,.21,abs(costumePoint.x+.065)));
      float wings=smoothstep(.16,.36,abs(costumePoint.x))*smoothstep(.40,.57,costumePoint.y);
      float silhouette=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.1);
      outgoingLight+=vec3(.80,.86,1.)*silhouette*(face*.21+wings*.14);
      outgoingLight+=diffuseColor.rgb*face*.38;
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey=()=> 'seated-tracksuit';
}
const chains=[
  ['body',null,.170,.067,[.103,.105,.073]],['neck','body',.044,.03,[.061,.066,.061]],
  ['head','neck',.048,.02,[.065,.058,.062]],
  ...['L','R'].flatMap(side=>[
    ['wing_'+side,'body',.022,.041,[.068,.084,.019]],
    ['wing_mid_'+side,'wing_'+side,.014,.044,[.056,.089,.013]],
    ['wing_tip_'+side,'wing_mid_'+side,.008,.028,[.041,.056,.009]],
    ['thigh_'+side,'body',.013,.035,[.035,.072,.035]],
    ['shin_'+side,'thigh_'+side,.012,.028,[.022,.060,.022]]
  ])
];
export async function loadPigeon(){
  async function load(encoded,seat=false){
    const bytes=Uint8Array.from(atob(encoded),letter=>letter.charCodeAt(0));
    const model=await new GLTFLoader().parseAsync(bytes.buffer,'');
    model.scene.traverse(node=>{
      if(!node.isSkinnedMesh)return;
      node.frustumCulled=false;
      const map=seat?sharpPigeonMap(node.material.map):node.material.map;
      if(seat)node.material.map=map;
      map.generateMipmaps=true;
      map.minFilter=seat?T.NearestMipmapLinearFilter:T.LinearMipmapLinearFilter;
      map.magFilter=seat?T.NearestFilter:T.LinearFilter;
      map.anisotropy=renderer.capabilities.getMaxAnisotropy();
      map.colorSpace=T.SRGBColorSpace;
      node.material.flatShading=false;
      map.needsUpdate=true;
      if(seat){
        node.material.emissive.setHex(0xa6a8bf);
        node.material.emissiveMap=map;
        node.material.emissiveIntensity=.47;
        colorTracksuit(node.material);
      }
    });
    return model;
  }
  [asset,seatedAsset]=await Promise.all([load(PIGEON_GLB),load(PIGEON_SEAT_GLB,true)]);
}

export function makePigeon(parent,ghost=false,seated=false){
  const root=new T.Group();
  const source=seated?seatedAsset:asset;
  const rig=clone(source.scene);
  root.add(rig);
  parent.add(root);
  rig.scale.setScalar(seated?1.08:scale);
  rig.traverse(node=>{
    if(!node.isSkinnedMesh)return;
    node.frustumCulled=false;
    node.castShadow=!ghost;
    node.receiveShadow=true;
    if(ghost){
      node.material=node.material.clone();
      node.material.opacity=.48;
      node.material.transparent=true;
      node.userData.disposeMaterial=true;
    }
  });
  const bones=new Map();
  rig.traverse(node=>{if(node.isBone)bones.set(node.name,node);});
  if(seated&&!ghost){
    seatedDetails(rig,bones);
    bones.get('head').scale.multiplyScalar(1.30);
  }
  const base=new Map([...bones].map(([name,bone])=>[name,bone.quaternion.clone()]));
  const neckRest=bones.get('neck').position.clone();
  const mixer=new T.AnimationMixer(rig);
  const waddle=seated?null:mixer.clipAction(source.animations.find(clip=>clip.name==='waddle'));
  const flap=seated?mixer.clipAction(new T.AnimationClip('wing motion',1,source.animations
    .find(clip=>clip.name==='flap').tracks.filter(track=>/^wing.*\.quaternion$/.test(track.name)))):null;
  const lowerFoot=()=>Math.min(...['foot_L','foot_R'].map(name=>bones.get(name).getWorldPosition(new T.Vector3()).y));
  root.updateMatrixWorld(true);
  const footGround=lowerFoot()-root.position.y;
  let phase=0,lastTime=null,blend=0,walkDistance=0,planted=null,moving=false;
  function walk(time,ground,origin,target){
    const yaw=Math.atan2(target.x-origin.x,target.z-origin.z);
    root.rotation.set(0,yaw,0);
    const length=origin.distanceTo(target);
    const stride=.16, cadence=3.1;
    const desired=Math.min(length,time*stride*cadence);
    root.position.copy(origin).lerp(target,length?desired/length:1);
    root.position.y=ground(root.position.x,root.position.z);
    waddle.play().paused=true;
    waddle.time=desired/stride%1;
    mixer.update(0);
    root.updateMatrixWorld(true);
    const side=waddle.time<.5?'L':'R';
    const foot=bones.get('foot_'+side).getWorldPosition(new T.Vector3());
    if(!planted||planted.side!==side||desired<walkDistance)planted={side,x:foot.x,z:foot.z};
    root.position.x+=planted.x-foot.x;
    root.position.z+=planted.z-foot.z;
    root.position.y+=footGround-(lowerFoot()-root.position.y);
    walkDistance=desired;
  }
  let bump=0, riseSpeed=0, settleYaw=0, airborne=false, landing=0;
  const seatOffset=new T.Vector3(), seatSpeed=new T.Vector3(), lastVelocity=new T.Vector3();
  function seat(cart,time,riding=true,air=false,apex=false,shot=null){
    const ride=cart.selection.ride;
    rig.scale.setScalar(1.08*(ride==='tub'?tubPigeonGrowth:1));
    if(!moving){flap.play().paused=true;moving=true;}
    if(airborne&&!air&&riding)landing=1;
    airborne=air;
    const dt=lastTime===null?0:T.MathUtils.clamp(time-lastTime,0,.10);
    lastTime=time;
    landing*=Math.exp(-dt*9);
    const velocity=cart.body?.velocity;
    const hz=air?5.5:T.MathUtils.lerp(1.05,5.1,T.MathUtils.clamp((velocity?.length()??0)/17,0,1));
    phase=(phase+hz*dt)%1;
    flap.time=shot??phase;
    mixer.update(0);
    blend=T.MathUtils.lerp(blend,apex?1:0,1-Math.exp(-15*dt));
    for(const side of ['L','R'])for(const name of ['wing','wing_mid','wing_tip']){
      const bone=bones.get(name+'_'+side);
      bone.quaternion.slerp(base.get(bone.name),riding?blend:.75);
      if(landing>.01){
        const angle={wing:.24,wing_mid:.17,wing_tip:.12}[name]*landing;
        bone.quaternion.premultiply(rotation('z',side==='L'?-angle:angle));
      }
    }
    const vertical=velocity?.y??0;
    const kick=T.MathUtils.clamp((vertical-riseSpeed)*.15,0,.25);
    riseSpeed=vertical;
    bump=Math.max(kick,bump*Math.exp(-dt*10));
    for(const side of ['L','R']){
      const thigh=bones.get('thigh_'+side), sign=side==='L'?1:-1;
      const invParent=thigh.parent.getWorldQuaternion(new T.Quaternion()).invert();
      const rigBasis=rig.getWorldQuaternion(new T.Quaternion());
      const swing=(axis,angle)=>new T.Quaternion().setFromAxisAngle(
        axes[axis].clone().applyQuaternion(rigBasis).applyQuaternion(invParent),angle);
      thigh.quaternion.copy(base.get(thigh.name)).premultiply(swing('y',sign*.25))
        .premultiply(swing('x',side==='R'?.22:.08));
      const shin=bones.get('shin_'+side);
      shin.quaternion.copy(base.get(shin.name)).multiply(rotation('x',bump*(side==='L'?1:.72)));
    }
    const neck=bones.get('neck');
    const forwardLift=new T.Vector3(ride==='tub'?-.018:.003,.047,ride==='tub'?.134:.077).applyQuaternion(rig.getWorldQuaternion(new T.Quaternion()))
      .applyQuaternion(neck.parent.getWorldQuaternion(new T.Quaternion()).invert());
    neck.position.copy(neckRest).add(forwardLift);
    const head=bones.get('head');
    head.quaternion.copy(base.get('head')).multiply(rotation('y',ride==='tub'?-.60:-.54))
      .multiply(rotation('x',T.MathUtils.clamp(vertical*.024,-.12,.12)-bump*.38));
    const anchor={tub:[.074,.55,-.615],trolley:[0,.52,-.10],sofa:[0,.50,-.42]}[ride];
    const orientation=cart.root.getWorldQuaternion(new T.Quaternion());
    if(velocity&&dt>0){
      const acceleration=new T.Vector3().copy(velocity).sub(lastVelocity)
        .applyQuaternion(orientation.clone().invert()).multiplyScalar(-.012/dt);
      acceleration.clamp(new T.Vector3(-.07,-.036,-.08),new T.Vector3(.07,.065,.08));
      const frequency=2/.15, decay=Math.exp(-frequency*dt);
      const displacement=seatOffset.clone().sub(acceleration);
      const speed=seatSpeed.addScaledVector(displacement,frequency);
      seatOffset.copy(acceleration).addScaledVector(displacement,decay).addScaledVector(speed,dt*decay);
      speed.multiplyScalar(1-frequency*dt).addScaledVector(displacement,-frequency).multiplyScalar(decay);
    }
    if(velocity)lastVelocity.copy(velocity);
    root.position.copy(cart.root.localToWorld(new T.Vector3(anchor[0],anchor[1]+bump*.27,anchor[2]).add(seatOffset)));
    const eye=camera.position.clone().sub(root.position).applyQuaternion(orientation.clone().invert());
    const glance=T.MathUtils.clamp(-Math.atan2(eye.x,Math.max(.7,-eye.z)),-.78,.78);
    settleYaw=T.MathUtils.lerp(settleYaw,glance,dt?1-Math.exp(-dt*14):1);
    root.quaternion.copy(orientation).multiply(rotation('y',Math.PI+(shot===null?settleYaw:glance))).multiply(rotation('x',ride==='tub'?-.32:ride==='trolley'?-.32:-.20));
    root.updateMatrixWorld(true);
  }
  function fold(weight){
    for(const side of ['L','R']){
      for(const [part,angle] of [['wing',.94],['wing_mid',.71],['wing_tip',.37]]){
        const bone=bones.get(part+'_'+side);
        bone.quaternion.slerp(base.get(bone.name).clone().premultiply(rotation('z',side==='L'?-angle:angle)),weight);
      }
    }
    root.updateMatrixWorld(true);
  }
  return {root,rig,bones,walk,seat,fold,flap,waddle,seated};
}

export function pigeonRagdoll(world,model,growth=1){
  const bodies=new Map();
  const joints=[];
  const snapshots=new Map();
  let impactTime=0;
  for(const [name,,mass,offset,dimensions] of chains){
    const body=new C.Body({mass,linearDamping:.18,angularDamping:.33,collisionFilterGroup:4,collisionFilterMask:1});
    body.addShape(new C.Box(new C.Vec3(...dimensions.map(n=>n*growth/2))),new C.Vec3(0,offset*growth,0));
    bodies.set(name,body);
  }
  function clear(){
    for(const joint of joints)world.removeConstraint(joint);
    joints.length=0;
    for(const body of bodies.values())world.removeBody(body);
  }
  const torso=bodies.get('body');
  function eject(chassis,force,direction){
    clear();
    impactTime=world.time;
    model.root.updateMatrixWorld(true);
    for(const [name,parent] of chains){
      const bone=model.bones.get(name), body=bodies.get(name);
      body.position.copy(bone.getWorldPosition(new T.Vector3()));
      body.quaternion.copy(bone.getWorldQuaternion(new T.Quaternion()));
      body.velocity.copy(chassis.velocity);
      body.velocity.x+=direction.x*force;
      body.velocity.y+=1.2+force*.11;
      body.velocity.z+=direction.z*force;
      body.angularVelocity.set(7.4,.5,name.startsWith('wing')?(name.endsWith('_L')?4:-4):.65);
      world.addBody(body);
      if(parent){
        const anchor=bodies.get(parent);
        const joint=new C.ConeTwistConstraint(anchor,body,{
          pivotA:anchor.pointToLocalFrame(body.position),pivotB:new C.Vec3(),
          axisA:anchor.vectorToLocalFrame(body.vectorToWorldFrame(new C.Vec3(0,1,0))),
          axisB:new C.Vec3(0,1,0),angle:name.startsWith('wing')?.85:.56,twistAngle:.38,
          maxForce:name.startsWith('wing')?1.8:4.2,collideConnected:false
        });
        world.addConstraint(joint);
        joints.push(joint);
      }
    }
    snapshots.set('quaternion',model.root.getWorldQuaternion(new T.Quaternion()));
    const pose=new T.Quaternion().copy(torso.quaternion);
    snapshots.set('basis',pose.clone().invert().multiply(snapshots.get('quaternion')));
    snapshots.set('offset',model.root.position.clone().sub(torso.position).applyQuaternion(pose.invert()));
  }
  function sync(){
    if(!snapshots.has('basis'))return;
    const worldRotation=new T.Quaternion().copy(torso.quaternion);
    model.root.quaternion.copy(worldRotation).multiply(snapshots.get('basis'));
    model.root.position.copy(snapshots.get('offset')).applyQuaternion(worldRotation).add(torso.position);
    model.root.updateMatrixWorld(true);
    for(const [name,parent] of chains){
      if(!parent)continue;
      const bone=model.bones.get(name);
      bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert())
        .multiply(new T.Quaternion().copy(bodies.get(name).quaternion));
      bone.updateMatrixWorld(true);
    }
    const elapsed=world.time-impactTime;
    if(elapsed<.54){
      const gather=T.MathUtils.smoothstep(elapsed,0,.11);
      const release=1-T.MathUtils.smoothstep(elapsed,.29,.54);
      model.fold(gather*release*.89);
    }
  }
  return {torso,segments:[...bodies.values()],envelope:.37*growth,eject,sync,clear};
}
