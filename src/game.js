import * as T from 'three';
import * as C from 'cannon-es';
import { atmosphere, camera, focusSun, geo, mat, drawCalls, group, piece, readyTextures, render, renderThumb, renderSize, scene, sky } from './render.js';
import { clearCameraFade, protectCrashView } from './crash_camera.js';
import { loadPigeon } from './pigeon.js';
import { Hill, end, rng, stageAt } from './hill.js';
import { dress } from './dressing.js';
import { bindVisualLoad, blowerOutlet, Cart, disposeMesh, part, pilot, wheelRadius } from './cart.js';
import { ui, copy, sound } from './ui.js';

const params=new URLSearchParams(location.search);
const phone=document.querySelector('#phone');
const debug=params.get('debug')==='1'?document.createElement('output'):null;
if(debug){
  debug.className='physicsDebug';
  document.querySelector('#phone').append(debug);
}
const speed=Math.max(.1,Math.min(12,+params.get('fast')||1));
const step=1/60, physicsStep=1/120;
const modes=['streamer','chat','demo'];
const direct=modes.includes(params.get('mode'))?params.get('mode'):null;
let mode=direct||'demo', picking=!direct&&!params.has('shot'), modeIndex=0;
let humanVote=false, botCount=0, botTarget=0, readyInput=false, touchUsed=0;
const giftCooldown=new Map();
const steering=['ArrowLeft','ArrowRight','KeyA','KeyD'];
const driving=[...steering,'Space','KeyR'];
const selectMode=next=>{
  mode=next;picking=false;keys.clear();touch=0;touchUsed=0;giftCooldown.clear();
  ui.mode(mode,false);reset(seed);window.focus();
  if(mode!=='demo')sound.engage();
};
const openPicker=()=>{
  mode='demo';picking=true;keys.clear();touch=0;
  ui.mode(mode,true);reset(seed);ui.focusMode(modeIndex);
};
const humanGift=id=>{
  if(mode!=='chat'||picking||clock<(giftCooldown.get(id)||0))return;
  giftCooldown.set(id,clock+1.5);ui.cooldown(id);
  sendGift(id);
};
const pick=(list,rand)=>list[Math.floor(rand()*list.length)];
const world=new C.World({gravity:new C.Vec3(0,-9.81,0)});
world.solver.iterations=8;
world.allowSleep=true;
world.broadphase=new C.SAPBroadphase(world);
world.defaultContactMaterial.friction=.27;
const cartMaterial=new C.Material({friction:.36,restitution:.16});
const cushionMaterial=new C.Material({friction:.31,restitution:.64});
const sofaMaterial=new C.Material({friction:.34,restitution:.25});
const warm=new T.Color('#b5cddd'), farm=new T.Color('#adb6a4'), blue=new T.Color('#333f85');
const look=new T.Vector3(), target=new T.Vector3();
const cameraVelocity=new T.Vector3(), cameraDisplacement=new T.Vector3();
const detachedCenter=new T.Vector3(), crashView=new T.Vector3();
let cameraAudit=null;
const rideRay=new T.Raycaster(), ridePoint=new T.Vector3(), sightLine=new T.Vector3();
const rideSamples=[[0,.29,.5],[-.65,-.18,.65],[.65,-.18,.65],[0,.34,1.14]];
let cameraRoll=0;
const keys=new Set();
const sample={ride:'tub',wheels:'melons',push:'blower',top:'umbrella',pilot:'sheep'};
const forced={};
let seed=params.has('seed')?Number(params.get('seed'))||7:Date.now()>>>0;
let rand,phase,age,clock=0,round,selected,votes,settled,botAt,chatAt,giftAt,tieRound;
let garage,stageCart,ghost,preview,boardPilot,platform,drop,displayPlinths;
let hill,cart,runTime,charges,boost,moon,checkpoint,stage,s,air,totalAir,flips,crashes,splash,received,camShake,focusCamera;
let physicsBalance=0, batchSimulation=false, contactAudit=null;
let touch=0,finishCount=0,lastBanner='',bannerUntil=0,camUntil=0;
let autoLane=0,slowTime=0,upsidedown=0,airPitch=0,airRoll=0,airFlag=false,scream=false,progressWatch=0,maxProgress=0,impact=0,impactGrace=0;
let impactPoint,impactNormal,impactKind,impactSpeed=0;
let lastCrash=null, giftsReceived=0, resultDistance=0;
const dustRandom=rng(17);
let flightX=0, flightDistance=0, roulette=[],giftQueue=[], tick=-1;
const particles=[], dust=[], grit=[];
const crashSites=[];
const avoidanceLanes=[0,-.7,.7,-1.35,1.35,-2,2,-2.65,2.65];
const boostDuration={blower:.67,extinguisher:1.2,sodas:.45};
const obstacleWidth={cow:.50,car:.84,stall:.72,bin:.33,ramp:1.15,hay:.72,crate:.39};
const dustGeometry=geo('plane').clone();
const dustLimit=208;
const dustAlpha=new T.InstancedBufferAttribute(new Float32Array(dustLimit),1);
dustGeometry.setAttribute('puffAlpha',dustAlpha);
const dustMesh=new T.InstancedMesh(dustGeometry,mat('#fff','',6),dustLimit);
dustMesh.count=0;
dustMesh.frustumCulled=false;
scene.add(dustMesh);
const dustTransform=new T.Object3D();
const dustColors=[new T.Color('#b79a77'),new T.Color('#d9c09a'),new T.Color('#d7a84c'),new T.Color('#d6dde0')];
const gritLimit=192;
const gritMesh=new T.InstancedMesh(geo('box'),mat('#fff'),gritLimit);
gritMesh.count=0;
gritMesh.frustumCulled=false;
scene.add(gritMesh);
const gritColors=['#35291e','#d54b4a','#617826','#a52239'].map(color=>new T.Color(color));
function kickGrit(point,trail,count,color){
  for(let i=0;i<count;i++){
    if(grit.length===gritLimit)grit.shift();
    const size=(color===0?.008:color===3?.017:.034)*(1+dustRandom()*1.25);
    grit.push({x:point.x+(dustRandom()-.5)*.12,y:point.y+.035,z:point.z+(dustRandom()-.5)*.12,
      dx:trail.x*(1+dustRandom()*3)+(dustRandom()-.5)*1.6,dy:.8+dustRandom()*2.3,
      dz:trail.z*(1+dustRandom()*3)+(dustRandom()-.5)*.9,t:color===0?.37+dustRandom()*.27:.65+dustRandom()*.39,
      size,color,turn:dustRandom()*Math.PI});
  }
}
function updateGrit(dt){
  for(let i=grit.length-1;i>=0;i--){
    const p=grit[i];
    p.t-=dt;
    if(p.t<=0){grit.splice(i,1);continue;}
    p.dy-=9.81*dt;
    p.x+=p.dx*dt;p.y+=p.dy*dt;p.z+=p.dz*dt;
    const road=hill?.ground(p.x,-p.z)??-100;
    if(p.y<road){
      if(p.color===3){grit.splice(i,1);continue;}
      p.y=road+p.size*.25;
      p.dy=Math.abs(p.dy)*.42;p.dx*=.68;p.dz*=.68;
    }
    p.turn+=dt*19;
  }
}
function drawGrit(){
  gritMesh.count=grit.length;
  for(const [i,p] of grit.entries()){
    dustTransform.position.set(p.x,p.y,p.z);
    dustTransform.rotation.set(p.turn,p.turn*.7,p.turn*1.3);
    dustTransform.scale.set(p.size,p.size*(p.color===3?1.8:.59),p.size*.81);
    dustTransform.updateMatrix();
    gritMesh.setMatrixAt(i,dustTransform.matrix);
    gritMesh.setColorAt(i,gritColors[p.color]);
  }
  gritMesh.instanceMatrix.needsUpdate=true;
  if(gritMesh.instanceColor)gritMesh.instanceColor.needsUpdate=true;
}
function drawDust(){
  dustMesh.count=dust.length;
  dust.forEach((p,i)=>{
    dustTransform.position.set(p.x,p.y,p.z);
    dustTransform.quaternion.copy(camera.quaternion);
    dustTransform.scale.set(p.size*1.9,p.size*.86,1);
    dustTransform.updateMatrix();
    dustMesh.setMatrixAt(i,dustTransform.matrix);
    dustMesh.setColorAt(i,dustColors[p.color]);
    dustAlpha.setX(i,p.jet?Math.min(1,p.t/.86):Math.min(1,p.t/.36));
  });
  dustMesh.instanceMatrix.needsUpdate=true;
  dustAlpha.needsUpdate=true;
  if(dustMesh.instanceColor)dustMesh.instanceColor.needsUpdate=true;
}
function paintFrame(){
  drawDust();
  drawGrit();
  render();
}
const metrics=[];
function enter(name) {
  phase=name;
  age=0;
  ui.phase(name);
}
function clearParticles() {
  for (const p of particles) p.mesh?.removeFromParent();
  particles.length=0;
  grit.length=0;
  dust.length=0;
}
function reset(newSeed=seed) {
  if(debug)debug.textContent='';
  physicsBalance=0;
  if(cart)cart.dispose();
  if (hill) hill.dispose();
  if (garage) disposeMesh(garage);
  clearParticles();
  cart=hill=ghost=preview=boardPilot=drop=null;
  seed=newSeed;
  rand=rng(seed);
  selected={};
  const pending=phase==='results'||phase==='splash'||phase==='flight'?giftQueue:[];
  giftQueue=pending;
  round=0;
  stage=-1;
  s=runTime=totalAir=flips=crashes=splash=0;
  camShake=focusCamera=0;
  atmosphere.dusk.value=0;
  atmosphere.fanStrike.value.set(-999,-999);
  atmosphere.doorLight.value=0;
  atmosphere.garageLight.value=0;
  atmosphere.tint.value=0;
  atmosphere.fog.value.copy(warm);
  atmosphere.range.value.set(35,122);
  world.gravity.y=-9.81;
  lastCrash=null;crashSites.length=0;
  cameraAudit=params.has('cameraQA')?{frames:0,inside:0,minimum:Infinity,crashes:0}:null;
  clearCameraFade();
  ui.clear();
  garage=group(scene);
  platform=group(garage);
  const startHill={center:()=>0,slope:()=>-.03,ground:()=>-.03};
  piece(garage,'box','#fff','grass',[0,-.27,-15],[114,.45,84]);
  piece(garage,'box','#fff','road_dust',[0,-.13,-19],[10,.23,68]);
  dress(startHill,garage,-10,0,rng(seed));
  dress(startHill,garage,38,0,rng(seed+593));
  piece(platform,'wheel','#a1aab8','',[0,.13,0],[3.7,.26,3.7]);
  piece(platform,'wheel','#39434a','',[0,.28,0],[3.45,.04,3.45]);
  phone.removeAttribute('data-daylight');
  stageCart=group(platform);
  stageCart.position.y=.58;
  tieRound=Math.floor(rand()*5);
  chatAt=clock+.25;
  beginVote();
}
function makeDisplays() {
  if(displayPlinths?.parent===garage) disposeMesh(displayPlinths);
  displayPlinths=group(garage);
  const item=copy.rounds[round];
  item.options.forEach((option,i)=>{
    const pedestal=group(displayPlinths);
    pedestal.position.set((i-1)*1.55,0,-3.02);
    piece(pedestal,'wheel','#818893','',[0,.53,0],[1.28,1.08,1.20]);
    piece(pedestal,'wheel','#c7cdd2','',[0,1.09,0],[1.34,.18,1.23]);
    piece(pedestal,'box','#435461','',[0,.75,.59],[.32,.25,.045]);
    const turntable=group(pedestal);
    turntable.rotation.y=-.35+i*.48;
    const model=part(turntable,item.id,option.id);
    turntable.updateWorldMatrix(true,false);
    const dimensions=new T.Box3().setFromObject(model);
    const size=dimensions.getSize(new T.Vector3());
    const mid=dimensions.getCenter(new T.Vector3());
    turntable.worldToLocal(mid);
    const factor=Math.min(1.18/Math.max(size.x,size.z),.96/size.y);
    model.scale.setScalar(factor);
    model.position.set(-mid.x*factor,1.19+(size.y/2-mid.y)*factor,-mid.z*factor);
  });
}
function beginVote() {
  votes=[0,0,0]; humanVote=false;botCount=0;botTarget=10+Math.floor(rand()*16);
  settled=-1;
  botAt=.21;
  tick=-1;
  enter('vote');
  makeDisplays();
  ui.voteRound(round,index=>vote(index,true));
  ui.pin(mode==='chat');
}
function lead() {
  const highest=Math.max(...votes);
  return votes.flatMap((v,i)=>v===highest?[i]:[]);
}
function vote(index,human=false) {
  if(phase!=='vote'||index<0||index>2) return;
  if(human&&(mode!=='chat'||picking||humanVote))return;
  if(human)humanVote=true;else botCount++;
  votes[index]++;
  const variants=copy.chat_votes.filter((_,i)=>[[0,3,6,9],[1,4,7,10],[2,5,8,11]][index].includes(i));
  const handle=human?copy.live.host:copy.handles[(botCount-1)%copy.handles.length];
  ui.comment(handle,pick(variants,rand),human);
  ui.voteAvatar(index,handle,human);
  ui.bars(votes);
  const id=copy.rounds[round].options[lead()[0]].id;
  if(preview===id) return;
  if(ghost) disposeMesh(ghost);
  preview=id;
  ghost=part(stageCart,copy.rounds[round].id,id,true);
  if(copy.rounds[round].id==='top')bindVisualLoad(stageCart,{top:id,push:selected.push},ghost);
}
function lock(index,random) {
  if(ghost) disposeMesh(ghost);
  ghost=preview=null;
  const item=copy.rounds[round];
  const id=forced[item.id]||item.options[index].id;
  settled=item.options.findIndex(o=>o.id===id);
  selected[item.id]=id;
  drop=part(stageCart,item.id,id);
  if(item.id==='push')bindVisualLoad(stageCart,selected);
  if(item.id==='top')bindVisualLoad(stageCart,{top:id,push:selected.push},drop);
  enter('stamp');
  ui.stamp(settled,random);
  ui.buildSlot(round,id);
  camShake=.19;
  sound.event('stamp');
}
function buildUpdate(dt) {
  platform.rotation.y+=dt*.24;
  if(displayPlinths?.parent===garage) {
    for(const pedestal of displayPlinths.children) pedestal.children.at(-1).rotation.y+=dt*.57;
  }
  if(phase==='vote') {
    if(clock>chatAt) {
      ui.comment(pick(copy.handles,rand),pick(copy.chat_build,rand));
      chatAt=clock+1.3+rand()*1.3;
    }
    if(age>=botAt&&age<4.89) {
      const total=botCount;
      if(total<botTarget) {
        const offset=(seed+round)%3;
        const index=round===tieRound?(offset+total%2)%3:rand()<.58?offset:Math.floor(rand()*3);
        vote(index);
      }
      botAt+=4.65/botTarget;
    }
    const next=Math.max(0,Math.ceil(5-age));
    if(tick!==next){tick=next;ui.countVote(next);sound.event('tick');}
    ui.voteTime(age);
    if(age>=5) {
      if(lead().length===1) lock(lead()[0],false);
      else {
        roulette=lead();
        enter('roulette');
        ui.roulette();
      }
    }
  } else if(phase==='roulette') {
    const i=Math.floor(age*12-age*age*2)%roulette.length;
    ui.highlight(roulette[i]);
    if(age>=1.5) lock(pick(roulette,rand),true);
  } else if(phase==='stamp') {
    drop.position.y=(drop.userData.mountHeight??0)+2.9*Math.max(0,1-age/.43)**2 + Math.max(0,Math.sin((age-.43)*17))*.24*Math.max(0,1-(age-.43)*2)*(age>.43);
    if(age>=.43&&age-dt<.43) sound.event('clank');
    if(age>=1.1) {
      round++;
      if(round<5) beginVote();
      else showName();
    }
  } else if(phase==='name'&&age>=2.5) {
    garageUpdateBoard();
  } else if(phase==='boarding') {
    const progress=Math.min(1,age/1.75);
    if(boardPilot.bones)boardPigeon();
    else {
    boardPilot.root.position.set(-2.9*(1-progress),.22+Math.sin(progress*Math.PI)*(.14+progress*1.2)+Math.max(0,progress-.70)*2.85,.1);
    boardPilot.root.rotation.y=.32*(1-progress);
    boardPilot.limbs.forEach((limb,i)=>{if(i>=2) limb.rotation.x=Math.sin(age*15+i*2)*.45*(1-progress);});
    }
    if(age>=2.9) beginRun(true);
  }
  if(phase==='boarding') {
    const pilotPosition=boardPilot.root.position;
    const pull=T.MathUtils.smoothstep(age,1.32,2.86);
    if(boardPilot.bones){
      camera.position.set(pilotPosition.x+1.60,pilotPosition.y+.65,pilotPosition.z+1.18);
      camera.lookAt(pilotPosition.x,pilotPosition.y+.52,pilotPosition.z);
      camera.fov=45;
      return;
    }
    camera.position.set(pilotPosition.x+.34,1.65+pilotPosition.y,2.28);
    target.set(.58,3.57,4.67);
    camera.position.lerp(target,pull);
    look.set(pilotPosition.x,pilotPosition.y+.88,.10).lerp(target.set(0,1.14,-.50),pull);
    camera.lookAt(look);
    camera.fov=T.MathUtils.lerp(selected.pilot==='pigeon'?55:49,59,pull);
  } else {
    const voting=phase!=='name';
    const orbit=Math.sin(clock*.34)*(voting?.11:.54);
    camera.position.set(voting?orbit:3+orbit,voting?3.8:2.76,voting?4.69:3.55);
    camera.lookAt(0,voting?1.28:1.22,voting?-.94:0);
    camera.fov=voting?62:57;
  }
}
function showName() {
  if(displayPlinths?.parent===garage) disposeMesh(displayPlinths);
  enter('name');
  copy.rounds.forEach(({id},i)=>ui.buildSlot(i,selected[id]));
  ui.name(selected);
}
const birdWalkStart=new T.Vector3(-2.54,0,.42), birdWalkEnd=new T.Vector3(-1.77,0,.39);
function boardPigeon(){
  const staged={root:stageCart,selection:selected,seatHeight:.46};
  if(age>=2.12){
    if(!boardPilot.seated){
      disposeMesh(boardPilot.root);
      boardPilot=pilot(garage,'pigeon',false,true);
    }
    boardPilot.seat(staged,clock,false);
    return;
  }
  if(age<1.56){
    boardPilot.walk(age,()=>.025,birdWalkStart,birdWalkEnd);
    return;
  }
  const hop=T.MathUtils.smoothstep(age,1.56,2.12);
  const start=birdWalkEnd.clone();
  start.y=.025;
  boardPilot.root.position.copy(start).lerp(new T.Vector3(0,.54,.23),hop);
  boardPilot.root.position.y+=Math.sin(Math.PI*hop)*.53;
}
function garageUpdateBoard() {
  enter('boarding');
  disposeMesh(drop);
  boardPilot=pilot(garage,selected.pilot);
  if(boardPilot.bones)boardPigeon();
  else boardPilot.root.position.set(-2.9,.22,.1);
  ui.board(selected.pilot);
  sound.event(selected.pilot==='pigeon'?'coo':'clank');
}
function place(distance,pace=0) {
  const x=hill.center(distance);
  const yaw=-Math.atan2(hill.center(distance+1)-x,1);
  const rise=Math.atan(hill.slope(distance+1)-hill.slope(distance));
  cart.pose(x,hill.slope(distance)+wheelRadius(selected.wheels)+.186-cart.physics.anchors[0].y,-distance,yaw,pace,rise);
  cart.sync();
}
function beginRun(countdown=false,distance=0,straight=false) {
  if(garage) disposeMesh(garage);
  garage=null;
  atmosphere.doorLight.value=0;
  atmosphere.garageLight.value=0;
  selected={...sample,...selected,...forced};
  hill=new Hill(world,seed);
  if(straight){
    hill.center=()=>0;
    hill.slope=distance=>115-distance*.115;
    hill.update=()=>{};
    const ground=new C.Body({mass:0,shape:new C.Plane(),position:new C.Vec3(0,115,0)});
    const normal=new C.Vec3(0,1,-.115);
    normal.normalize();
    ground.quaternion.setFromVectors(new C.Vec3(0,0,1),normal);
    ground.roadSurface=true;
    world.addBody(ground);
    hill.chunks.set(0,{group:group(hill.root),body:ground,extras:[]});
  }else hill.update(distance,clock);
  cart=new Cart(world,selected);
  if(params.has('contactQA'))contactAudit={samples:0,wheelDepth:0,chassisDepth:0,bodyDepth:0};

  place(countdown||distance===0?4:distance,countdown||distance===0||distance===4?0:10);
  impact=0;impactGrace=clock+2;
  cart.body.addEventListener('collide',event=>{
    const {contact,body:other}=event;
    const incoming=Math.abs(contact.getImpactVelocityAlongNormal());
    const inverseMass=other.roadObject?.kind==='gulls'?1/.85:other.invMass;
    const reduced=1/(cart.body.invMass+inverseMass);
    const impulse=incoming*reduced;
    const road=other.roadSurface||other.roadObject?.kind==='ramp';
    if(impulse<=impact||(road&&incoming<4.7)||(!other.roadObject&&clock<impactGrace))return;
    impactSpeed=incoming;
    const first=contact.bi===cart.body;
    impact=impulse;
    impactKind=other.roadSurface?'landing':other.roadObject?.kind;
    impactPoint=cart.body.position.vadd(first?contact.ri:contact.rj);
    impactNormal=contact.ni.scale(first?-1:1);
  });
  s=distance;
  checkpoint=Math.floor(s/240)*240;
  maxProgress=s;
  progressWatch=autoLane=slowTime=0;
  charges={blower:5,extinguisher:6,sodas:1}[selected.push];
  boost=runTime=air=airPitch=airRoll=totalAir=flips=crashes=splash=moon=upsidedown=0;
  airFlag=scream=false;
  chatAt=clock+.2;
  giftAt=clock+8+rand()*9;
  giftsReceived=0;resultDistance=0;
  ui.pin(false);
  ui.clearOverlay();
  readyInput=false;
  enter(countdown?(mode==='streamer'?'ready':'countdown'):'run');
  if(phase==='ready')ui.getReady();
  tick=-1;
  stage=-1;
  setStage(stageAt(distance),!countdown);
  focusCamera=0;
  lastBanner='';
  if(!countdown) giftQueue.splice(0).forEach(id=>sendGift(id,false));
}
function setStage(index,announce=true) {
  stage=index;
  if(announce) bannerText(copy.stages[index].name,2.0,true);
}
function bannerText(text,duration=1.12,stageTitle=false) {
  lastBanner=text;
  bannerUntil=clock+duration;
  ui.banner(text,stageTitle);
}
function moment(id) {
  bannerText(copy.moments[id]);
  const reactions={fence:1,melon_down:6,big_air:7,ejected:8,cow_hit:2,near_miss:11};
  if(reactions[id]!==undefined) ui.comment(pick(copy.handles,rand),copy.chat_race[reactions[id]]);
  if(['big_air','fence','ejected','flip'].includes(id)) {
    ui.cam(id==='ejected'?'shock':'laugh');
    camUntil=clock+1.55;
    ui.hearts(6);
  }
}
function spray(color,x,y,z,count,force,size=.16,puff=null,seed=false) {
  for(let i=0;i<count;i++) {
    const mesh=puff===null?piece(scene,seed?'wheel':'box',color,'',[x,y,z],seed?[size,.002,size*.65]:[size,size,size]):null;
    if(puff!==null)dustCloud({x,y,z},1,size*6,puff);
    const sample=seed?dustRandom:rand;
    particles.push({mesh,dx:(sample()-.5)*force,dy:(.23+sample()*.8)*force,dz:(sample()-.5)*force,t:.42+sample()*.75});
  }
}
function axleSpark(point){
  const mesh=piece(scene,'box','#ffa63b','',[point.x,point.y+.03,point.z],[.018,.011,.065]);
  particles.push({mesh,dx:(dustRandom()-.5)*2,dy:1+dustRandom()*2,dz:1+dustRandom()*3,t:.10+dustRandom()*.12});
}
function dustCloud(position,count,spread,hue=null){
  for(let i=0;i<count&&dust.length<dustLimit;i++){
    dust.push({
      x:position.x+(dustRandom()-.5)*spread,y:position.y+dustRandom()*.2,z:position.z+dustRandom()*.4,
      size:.12+dustRandom()*.19*spread,color:hue??i%2,
      dx:(dustRandom()-.5)*1.7,dy:.9+dustRandom()*1.4,dz:1.5+dustRandom()*2,t:.32+dustRandom()*.26
    });
  }
}
const blowerRandom=rng(43);
function blowerPlume(cart,count,distance=0){
  const mouth=cart.root.localToWorld(blowerOutlet.clone());
  const direction=new T.Vector3(0,-.06,1).applyQuaternion(cart.root.quaternion);
  mouth.addScaledVector(direction,distance);
  const spread=.055+distance*.12;
  for(let i=0;i<count&&dust.length<dustLimit;i++){
    const speed=4.7+blowerRandom()*4.6;
    dust.push({
      x:mouth.x+(blowerRandom()-.5)*spread,y:mouth.y+(blowerRandom()-.48)*spread*.85,
      z:mouth.z+(blowerRandom()-.5)*spread,
      size:.17+distance*.095+blowerRandom()*.11,color:i%4===0?1:0,jet:true,
      dx:direction.x*speed+(blowerRandom()-.5)*.95,dy:direction.y*speed+.64+blowerRandom()*1.2,
      dz:direction.z*speed,t:.82+blowerRandom()*.22-distance*.055
    });
  }
  kickGrit(mouth,direction,2,0);
}
function useBoost() {
  if(phase!=='run'||charges<=0||boost>0) return;
  const physics=cart.physics;
  if(selected.push==='sodas'&&physics.motor.mass===physics.engine.empty)return;
  charges--;
  boost=boostDuration[selected.push];
  if(selected.push==='extinguisher')physics.motor.mass=Math.max(4,physics.motor.mass-5/6);
  if(selected.push==='sodas'){
    physics.motor.mass=physics.engine.empty;
    physics.motor.size=[1.04,.35,.61];
    if(batchSimulation)cart.sync(clock,true);
    hill.scatterCans(cart,clock);
  }
  physics.updateMass();
  sound.event(selected.push);
}
function sendGift(id,human=true) {
  if(!copy.gifts.some(g=>g.id===id)) return;
  if(!hill||['ready','countdown'].includes(phase)||phase==='results'||phase==='splash'||phase==='flight') {
    giftQueue.push(id);
  } else if(phase==='run'||phase==='crash') {
    giftsReceived++;
    const ahead=Math.min(end-5, s+(id==='doughnut'?40:22));
    if(id==='rose') charges++;
    if(id==='galaxy') { moon=5; sound.event('galaxy'); }
    if(id==='doughnut'){
      const side=Math.floor(ahead/24)%2?1:-1;
      hill.obstacle(hill.root,'ramp',hill.center(ahead)+(human?0:side*2.7),ahead);
    }
    if(id==='cow'){
      const laneOffset=human?0:((Math.floor(ahead/24)%2)*2-1)*3.5;
      hill.obstacle(hill.root,'cow',hill.center(ahead)+laneOffset,ahead,true);
    }
    if(id==='gulls') {
      for(let n=0;n<5;n++) hill.bird(hill.root,ahead+n*.7,n*.33,6+n*.2);
      sound.event('gulls');
    }
  }
  ui.gift(id,human?copy.live.host:pick(copy.handles,rand),human);
  if(human){ui.cam(id==='rose'?'laugh':'shock');camUntil=clock+1.55;}
}
function crash(force=false,cause='impact') {
  if(phase!=='run'&&!force) return;
  if(!force&&clock<impactGrace) return;
  lastCrash={cause,impulse:force?150:impact,distance:s,lateral:cart.body.position.x,offset:cart.body.position.x-hill.center(s)};
  if(!force){
    crashSites.push(lastCrash);
    if(crashSites.length>12)crashSites.shift();
  }
  enter('crash');
  if(cameraAudit)cameraAudit.crashes++;
  focusCamera=0;
  if(batchSimulation)cart.sync(clock,true);
  cart.eject(true,force?150:impact,impactNormal);
  dustCloud(cart.body.position,10,1.6);
  moment('ejected');
  sound.impact(force?1:Math.min(1,impact/155),selected.top==='mattress');
  camShake=force?.55:Math.min(.55,impact/190);
  if(force)cart.physics.damage(180,cart.body.position);

}
function recover() {
  cart.recoverTop();
  const stalled=lastCrash?.cause==='stalled';
  const replacementLimit=stalled?.88:.39;
  for(const [i,health] of cart.physics.health.entries()){
    if(health<replacementLimit)cart.physics.setHealth(i,stalled?1:.76);
  }
  place(Math.max(4,checkpoint+.6));
  impact=0;impactGrace=clock+2.5;
  s=Math.max(4,checkpoint+.6);
  runTime+=3;
  crashes++;
  progressWatch=autoLane=slowTime=0;
  maxProgress=s;
  air=airPitch=airRoll=0;
  upsidedown=0;
  enter('run');
  moment('back_in');
  focusCamera=0;
}
function launch() {
  enter('flight');
  const b=cart.body;
  resultDistance=Math.max(0,-b.position.z);
  flightX=b.position.x;
  world.gravity.y=-9.81;
  ui.clearOverlay();
}
function results() {
  enter('results');
  finishCount++;
  thumbAt=-1;
  received={time:runTime,distance:resultDistance,gifts:giftsReceived,airtime:totalAir,flips,crashes,splash};
  ui.results(received,selected,()=>{
    if(mode!=='streamer'){reset(seed+1);return;}
    const keep={...selected};reset(seed+1);selected=keep;beginRun(true);
  },()=>reset(seed+1));
}
function autopilotLane(distance,offset,pace,dt){
  const range=Math.max(16,pace*1.45+8);
  const threats=[];
  for(const ob of hill.obstacles){
    const width=obstacleWidth[ob.kind];
    if(!width||Math.abs(ob.s-distance)>range+8)continue;
    const z=ob.body?.position.z??-ob.s;
    const along=-z-distance;
    if(along< -2.1||along>range)continue;
    const side=(ob.body?.position.x??ob.x)-hill.center(-z);
    if(Math.abs(side)>4.5)continue;
    threats.push({along,side,width});
  }
  let preferred=0;
  for(const [i,crash] of crashSites.entries()){
    const along=crash.distance-distance;
    if(along>=-1&&along<range&&Math.abs(crash.offset)<2.1&&crash.cause!=='roll'){
      threats.push({along,side:crash.offset,width:.64});
    }
    if(along< -4||along>48||i===0||Math.abs(crash.offset)<.4||crash.cause==='roll')continue;
    const repeat=crashSites.slice(0,i).some(prior=>
      Math.abs(prior.distance-crash.distance)<8&&Math.sign(prior.offset)===Math.sign(crash.offset));
    if(!repeat)continue;
    const approach=1-T.MathUtils.smoothstep(along,9,48);
    const persist=T.MathUtils.smoothstep(along,-4,0);
    preferred=-Math.sign(crash.offset)*1.8*approach*persist;
  }
  let best=0,bestCost=Infinity;
  const halfWidth=Math.max(cart.physics.ride.track,Math.abs(cart.physics.anchors[0].x))+.05;
  for(const candidate of avoidanceLanes){
    let cost=(preferred?.33:.24)*Math.abs(candidate-preferred)+.14*Math.abs(candidate-autoLane);
    for(const {along,side,width} of threats){
      const transition=T.MathUtils.clamp((along+4)/9,.5,1);
      const predicted=T.MathUtils.lerp(offset,candidate,transition);
      const clearance=width+halfWidth+.23;
      const overlap=Math.max(0,clearance-Math.abs(predicted-side));
      cost+=12*overlap*overlap*(1-Math.max(0,along)/range*.64);
    }
    if(cost<bestCost){bestCost=cost;best=candidate;}
  }
  autoLane=T.MathUtils.lerp(autoLane,best,1-Math.exp(-dt*8));
  return autoLane;
}
function raceUpdate(dt) {
  const b=cart.body;
  s=-b.position.z;
  if(phase==='ready'){
    updateRaceCamera(b,dt);
    if(readyInput||age>=3){enter('countdown');tick=-1;}
    return;
  }
  if(phase==='countdown') {
    const next=Math.min(3,Math.floor(age));
    if(tick!==next){tick=next;ui.countdown(next);sound.event(next===3?'send':'beep');}
    if(age>=.39&&!cart.seat){
      cart.catchPilot();
      sound.event('clank');
    }
    if(age>=3.55){
      enter('run');
      ui.clearOverlay();
      place(4);
      impact=0;impactGrace=clock+2;
      setStage(0);
      const queued=giftQueue.splice(0);
      queued.forEach(id=>sendGift(id,false));
    }
  }
  if(phase==='run') {
    runTime+=dt;
    const nextStage=stageAt(s);
    if(stage!==nextStage) setStage(nextStage);
    if(s>=checkpoint+240 && s<end-2) {
      checkpoint+=240;
      runTime+=5;
      bannerText(copy.hud.checkpoint+' '+copy.hud.bonus,1.6);
      sound.event('cheer');
      ui.hearts(8);
    }
    if(clock>chatAt) {
      ui.comment(pick(copy.handles,rand),pick(copy.chat_race,rand));
      chatAt=clock+1.35+rand()*1.7;
    }
    if(clock>giftAt&&s<end-48) {
      const crowded=hill.obstacles.some(ob=>ob.s>s&&ob.s<s+41&&['ramp','cow','stall'].includes(ob.kind));
      const gift=pick(copy.gifts,rand).id;
      const lowTraction=selected.wheels==='casters'||selected.top==='umbrella';
      const recovering=crashSites.some(crash=>crash.distance>=s-12&&crash.distance<s+240);
      const plainGift=(crowded||recovering)&&['galaxy','cow','doughnut'].includes(gift)||gift==='galaxy'&&lowTraction;
      sendGift(plainGift?'rose':gift,false);
      giftAt=clock+12+rand()*10;
    }
    const auto=mode!=='streamer';
    const speedNow=-b.velocity.z;
    const offset=b.position.x-hill.center(s);
    const atRoad=hill.slope(s);
    const airborne=!cart.wheels.wheelInfos.some(w=>w.isInContact)&&b.position.y>atRoad+.57;
    const input=touch+(keys.has('ArrowRight')||keys.has('KeyD')?1:0)-(keys.has('ArrowLeft')||keys.has('KeyA')?1:0);
    const topHeavyCaster=selected.wheels==='casters'&&selected.top==='mattress';
    const horizon=Math.max(3,Math.max(0,speedNow)*(auto&&topHeavyCaster?.61:.46));
    const lane=auto?autopilotLane(s,offset,speedNow,dt):0;
    const desired=hill.center(s+horizon)+lane;
    const forward=b.vectorToWorldFrame(new C.Vec3(0,0,-1));
    const turn=Math.atan2(desired-b.position.x,horizon)-Math.atan2(forward.x,-forward.z);
    const angle=Math.atan2(Math.sin(turn),Math.cos(turn));
    const limit=topHeavyCaster?.57:.79;
    const edge=topHeavyCaster?(hill.center(s+horizon+3)-2*hill.center(s+horizon)+hill.center(s+horizon-3))*.75:0;
    const steer=auto?T.MathUtils.clamp(angle*2.6+b.angularVelocity.y*.29+edge,-limit,limit):T.MathUtils.clamp(input,-1,1);
    if(auto&&boost<=0&&charges>0){
      const physics=cart.physics;
      const lightened=b.mass-physics.motor.mass+(physics.engine.empty??physics.motor.mass);
      const burstSpeed=physics.engine.boost*boostDuration[selected.push]/lightened;
      const bend=Math.abs(hill.center(s+13)-2*hill.center(s+7)+hill.center(s+1));
      const repeatAhead=crashSites.some(crash=>crash.distance>s&&crash.distance<s+48);
      const launchWindow=Math.abs(angle)<.12&&bend<.30&&Math.abs(lane)<.75&&!repeatAhead;
      const speedAfter=Math.max(0,speedNow)+burstSpeed;
      if(launchWindow&&speedAfter<(selected.wheels==='casters'?11.2:15.5)&&Math.sin(s*.076)>.985&&s>18)useBoost();
    }
    cart.physics.steer(steer,runTime);
    cart.physics.controls={boost,time:runTime};
    moon=Math.max(0,moon-dt);
    world.gravity.y=moon>0?-1.62:-9.81;
    atmosphere.tint.value=moon>0?.65:0;
    if(!airborne&&speedNow>5&&particles.length<22&&Math.floor(age*(stage===1?18:10))!==Math.floor((age-dt)*(stage===1?18:10))){
      spray(null,b.position.x+(rand()-.5)*1.4,b.position.y-.3,b.position.z+1.18,1,1.8,.15,0);
    }
    if(boost>0&&Math.floor(age*15)!==Math.floor((age-dt)*15)) {
      spray(null,b.position.x,b.position.y+.22,b.position.z+1.25,2,1.9,.17,selected.push==='extinguisher'?3:1);
    }
    boost=Math.max(0,boost-dt);
    if(airborne) {
      air+=dt;totalAir+=dt;
      const spin=b.quaternion.conjugate().vmult(b.angularVelocity);
      airPitch+=spin.x*dt;
      airRoll+=spin.z*dt;
      if(air>1.2&&!airFlag){moment('big_air');airFlag=true;}
      if(air>.6&&selected.pilot==='hotdog'&&!scream){sound.event('scream');scream=true;}
      const turn=Math.PI*2;
      if(Math.abs(airPitch)>=turn||Math.abs(airRoll)>=turn) {
        if(Math.abs(airPitch)>=turn) airPitch-=Math.sign(airPitch)*turn;
        else airRoll-=Math.sign(airRoll)*turn;
        flips++;
        moment('flip');
      }
    } else {
      if(air>.35) sound.event(selected.wheels==='tractor'||selected.top==='mattress'?'boing':'impact');
      air=airPitch=airRoll=0;airFlag=scream=false;
    }
    const orientation=b.quaternion.vmult(new C.Vec3(0,1,0));
    const up=orientation.y;
    if(impact>0){
      if(impactKind==='landing')cart.physics.damage(impact*.12,impactPoint);
      else if(impactKind==='ramp')cart.physics.damage(impact*.28,impactPoint);
      else cart.physics.damage(impact,impactPoint);
      if(impactKind==='cow'&&impact>25)moment('cow_hit');
      if(impactKind==='edgeHay'&&impact>12){
        dustCloud(impactPoint,9,.38,2);
        atmosphere.fanStrike.value.set(impactPoint.z,clock);
      }
      const threshold=Math.max(88,b.mass*1.85)*cart.stats.crash*({sheep:1.32,pigeon:1,hotdog:1.13}[selected.pilot]);
      const cushioned=selected.top==='mattress'||selected.ride==='sofa';
      const severe=impactSpeed>(impactKind==='ramp'||impactKind==='landing'?8.5:5.1);
      if(severe&&impact>threshold*(cushioned?1.36:1))crash(false,impactKind||'impact');
      else if(impact>12){
        camShake=Math.max(camShake,Math.min(.44,impact/210));
        sound.impact(Math.min(1,impact/155),selected.top==='mattress');
      }
      impact=0;
    }
    upsidedown=up<0?upsidedown+dt:0;
    slowTime=speedNow<1.2?slowTime+dt:0;
    if(s>maxProgress+.6){maxProgress=s;progressWatch=0;}else progressWatch+=dt;
    for(const ob of hill.obstacles){
      if(ob.hit||ob.kind!=='boost'||Math.abs(ob.s-s)>1.3||Math.abs(ob.x-b.position.x)>.79)continue;
      ob.hit=true;charges++;sound.event('cheer');
    }
    if(phase==='run'&&s>=end-1.4)launch();
    if(phase==='run'&&(upsidedown>1||progressWatch>9||slowTime>6||Math.abs(offset)>12||b.position.y<atRoad-4)) {
      crash(false,upsidedown>1?'roll':(progressWatch>9||slowTime>6)?'stalled':Math.abs(offset)>12?'off track':'below track');
    }
    ui.hud(runTime,charges,air,crashes,s/end);
    if(touch)touchUsed+=dt;
    ui.hidePads(touchUsed>=5);
    sound.drive(Math.max(0,speedNow),boost,selected.push);
  }
  if(phase==='crash') {
    if(ui.delayedMelon&&age>.85){ui.delayedMelon=false;moment('melon_down');}
    if(age>=2) recover();
  } else if(phase==='flight') {
    totalAir+=dt*.46;
    flightDistance=Math.hypot(Math.max(0,s-end),b.position.x-flightX);
    if((b.position.y<=3.12&&age>.6)||age>6) {
      splash=flightDistance;
      enter('splash');
      spray('#ccf7ff',b.position.x,3.12,b.position.z,46,10,.24);
      spray('#4299ff',b.position.x,3.12,b.position.z,31,8,.26);
      bannerText(copy.finish.sea,2.5);
      sound.event('splash');
      if(selected.pilot==='sheep') sound.event('baa',.39);
    }
  } else if(phase==='splash') {
    if(age>2.35) results();
  } else if(phase==='results'&&mode==='demo'&&age>10) {
    reset(seed+1);
    return;
  }
  const scale=phase==='crash'&&age<1.5?.35:phase==='flight'?.46:1;
  if(phase!=='run')cart.physics.controls=null;
  hill.animateBirds(clock,b.position.x,s);
  cart.body.material=selected.top==='mattress'?cushionMaterial:selected.ride==='sofa'?sofaMaterial:cartMaterial;
  if(phase!=='results'&&phase!=='splash'){
    physicsBalance+=dt*scale;
    for(let i=0;i<4&&physicsBalance+1e-9>=physicsStep;i++){
      world.step(physicsStep);
      physicsBalance-=physicsStep;
    }
  }
  if(contactAudit&&Math.floor(clock*12)!==Math.floor((clock-dt)*12))sampleClearance();
  for(const {i,burst} of cart.physics.pulp.splice(0)){
    const {x,y,z}=cart.wheels.wheelInfos[i].worldTransform.position;
    spray('#dc3653',x,y,z,burst?12:3,burst?5:2,.075);
    spray('#3f2426',x,y,z,burst?6:2,burst?4:1.7,.035,null,true);
    if(burst){spray('#567d2b',x,y,z,6,4,.10);sound.event('splat');moment('melon_down');}
  }
  for(const {i,count} of cart.physics.rindBreaks.splice(0)){
    if(batchSimulation)continue;
    const wheel=cart.wheels.wheelInfos[i];
    const point=wheel.worldTransform.position;
    const trail=b.quaternion.vmult(new C.Vec3(0,0,.80));
    const outlet={x:point.x,y:point.y-.08,z:point.z};
    kickGrit(outlet,trail,count/2,1);
    kickGrit(outlet,trail,count/2,2);
    kickGrit(outlet,trail,count,3);
  }
  if(!batchSimulation)cart.sync(clock,phase==='run'||phase==='flight');
  if(!batchSimulation&&phase==='run'&&stage<2){
    const speed=b.velocity.length();
    const dustTick=Math.floor(clock*16)!==Math.floor((clock-dt)*16);
    if(selected.push==='blower'&&boost>0&&dustTick)blowerPlume(cart,10);
    if(speed>2.5&&dustTick){
      const trailing=b.quaternion.vmult(new C.Vec3(0,0,.38));
      if(selected.push==='blower'&&boost<=0){
        const jet=cart.root.localToWorld(blowerOutlet.clone());
        dustCloud(jet,2,.36,0);
      }
      const thickness=T.MathUtils.smoothstep(speed,3,19);
      for(const [i,wheel] of cart.wheels.wheelInfos.entries()){
        if(!wheel.isInContact)continue;
        const point=wheel.raycastResult.hitPointWorld;
        const skid=T.MathUtils.smoothstep(cart.physics.slide[i],.20,2.5);
        const haze=thickness*.98+skid*1.02;
        dustCloud({x:point.x+trailing.x,y:point.y+.045,z:point.z+trailing.z},
          Math.ceil(1+haze*2),.64+haze*.68);
        if(haze>.17)kickGrit(point,trailing,Math.ceil(haze*1.8),0);
        if(cart.physics.health[i]>.0&&cart.physics.health[i]<.78&&Math.floor(clock*5)!==Math.floor((clock-dt)*5)){
          kickGrit({x:point.x,y:point.y+.16,z:point.z},trailing,2,3);
        }
        if(!cart.physics.health[i])axleSpark(point);
      }
    }
  }
  atmosphere.fanPass.value=b.position.z;
  hill.update(s,clock,!batchSimulation,b.position.x);
  const dusk=T.MathUtils.smoothstep(s,720,925);
  atmosphere.dusk.value=dusk;
  atmosphere.fog.value.copy(stage<1?warm:farm).lerp(blue,dusk);
  atmosphere.range.value.set(82,144);
  if(!batchSimulation){
    phone.toggleAttribute('data-daylight',dusk<.45);
    focusSun(b.position);
    updateDebug();
    updateRaceCamera(b,dt);
  }
}

function sampleClearance(){
  const audit=contactAudit, physics=cart.physics;
  if(!audit||!['run','crash'].includes(phase)||s>=955)return;
  audit.samples++;
  const b=physics.body, origin=b.pointToWorldFrame(new C.Vec3(0,0,0).vsub(physics.center));
  // Track support clearance at the ray contact and whether solid body centres cross the ground.
  for(const wheel of physics.vehicle.wheelInfos){
    if(!wheel.isInContact)continue;
    const ray=wheel.raycastResult;
    audit.wheelDepth=Math.max(audit.wheelDepth,
      wheel.radius+wheel.suspensionLength-ray.distance);
  }
  audit.chassisDepth=Math.max(audit.chassisDepth,hill.ground(origin.x,-origin.z)-origin.y);
  if(!cart.seat){
    for(const part of cart.ragdoll?.segments??cart.bodies){
      if(part.world!==world)continue;
      audit.bodyDepth=Math.max(audit.bodyDepth,hill.ground(part.position.x,-part.position.z)-part.position.y);
    }
  }
}

function updateDebug(){
  if(!debug)return;
  const {mass,center,speed,wheelHealth}=physicsStats();
  debug.textContent=`\u2696 ${mass.toFixed(1)} kg   \u2299 (${center.map(n=>n.toFixed(2)).join(', ')}) m
\u2197 ${speed.toFixed(1)} m/s   \u25c9 ${wheelHealth.map(n=>n.toFixed(2)).join(' / ')}`;
}
function updateRaceCamera(body,dt) {
  const crashShot=phase==='crash';
  const flightShot=['flight','splash','results'].includes(phase);
  const p=crashShot?(cart.ragdoll?.torso||cart.bodies[0]).position:body.position;
  let fov;
  const top=cart.parts.top;
  top.visible=true;
  const riding=phase==='run';
  const pace=Math.abs(body.velocity.z);
  if(!cart.detached) {
    const lowering={umbrella:.24,cone:.28,mattress:.25}[selected.top];
    const sway=riding?T.MathUtils.smoothstep(pace,0,22):0;
    top.position.y=selected.top==='cone'?(top.userData.mountHeight??0):riding?-lowering:0;
    // Mount the canopy over the front half so the rear wheels and engine stay legible.
    if(selected.top!=='cone')top.position.z=riding&&selected.top==='umbrella'?-1.04-sway*.43:0;
    top.rotation.x=selected.top==='cone'?0:sway*.18;
    if(selected.top==='cone'){
      top.userData.detachPitch=sway*.18;
      top.userData.detachHeight=riding?-lowering:0;
    }
  }
  if(crashShot) {
    const tall=selected.top==='umbrella';
    top.localToWorld(detachedCenter.set(tall?.44:0,tall?2.08:1.48,.72));
    crashView.set(Math.max(.9,p.x-detachedCenter.x),0,Math.min(-.85,p.z-detachedCenter.z)).setLength(cart.ragdoll?3.0:5.12);
    target.set(p.x+crashView.x,p.y+(cart.ragdoll?.32:.61),p.z+crashView.z);
    target.y=Math.max(target.y,hill.ground(target.x,-target.z)+(cart.ragdoll?.71:1.87));
    look.set(p.x,p.y+(cart.ragdoll?.04:.18),p.z);
    fov=cart.ragdoll?49:55;
  } else if(flightShot) {
    target.set(p.x+8,Math.max(6.6,p.y+2.8),p.z+2.5);
    look.set(p.x,Math.max(3,p.y+.43),p.z);
    fov=58;
  } else {
    const distance=-p.z;
    if(riding){
      const heading=Math.atan2(hill.center(distance+3)-hill.center(distance-3),6);
      const angle=heading+.57;
      fov=T.MathUtils.lerp(44,29,T.MathUtils.smoothstep(camera.aspect,.48,1.58));
      const visibleWidth=3.69+T.MathUtils.smoothstep(pace,9,23)*.28;
      const reach=Math.max(5.75,visibleWidth/(2*Math.tan(fov*Math.PI/360)*camera.aspect));
      const eyeX=p.x+Math.sin(angle)*reach, eyeZ=p.z-Math.cos(angle)*reach;
      target.set(eyeX,Math.max(p.y+.54,hill.ground(eyeX,-eyeZ)+.69),eyeZ);
      look.set(p.x+.20,p.y+.39,p.z+.12);
    }else{
      const setback=7.8, eyeX=hill.center(distance-setback)+.74;
      const lift=selected.top==='umbrella'?.93:selected.top==='mattress'?.29:0;
      target.set(eyeX,Math.max(p.y+5.06+lift,hill.ground(eyeX,distance-setback)+4.08),p.z+setback);
      const lookDistance=distance+15.8;
      look.set(T.MathUtils.lerp(p.x,hill.center(lookDistance),.43),hill.slope(lookDistance)+1.34,-lookDistance);
      fov=62;
    }
  }
  if(!focusCamera) {
    cameraRoll=0;
    camera.position.copy(target);
    cameraVelocity.set(0,0,0);
    camera.fov=fov;
  } else {
    const frequency=crashShot?10:flightShot?5:8;
    const decay=Math.exp(-frequency*dt);
    cameraDisplacement.copy(camera.position).sub(target);
    cameraVelocity.addScaledVector(cameraDisplacement,frequency);
    camera.position.copy(target).addScaledVector(cameraDisplacement,decay).addScaledVector(cameraVelocity,dt*decay);
    cameraVelocity.multiplyScalar(1-frequency*dt).addScaledVector(cameraDisplacement,-frequency).multiplyScalar(decay);
    camera.fov=T.MathUtils.lerp(camera.fov,fov,1-Math.exp(-dt*5));
  }
  focusCamera=1;
  camera.lookAt(look);
  if(riding){
    const axis=body.quaternion.vmult(new C.Vec3(1,0,0));
    const desired=T.MathUtils.clamp(Math.asin(T.MathUtils.clamp(axis.y,-1,1))*.68,-Math.PI/30,Math.PI/30);
    cameraRoll=T.MathUtils.lerp(cameraRoll,desired,1-Math.exp(-dt*6));
    camera.rotateZ(cameraRoll);
  }
  if(riding) {
    top.updateWorldMatrix(true,true);
    const covered=rideSamples.some(([x,y,z])=>{
      ridePoint.set(x,y,z).applyQuaternion(cart.root.quaternion).add(cart.root.position);
      sightLine.subVectors(ridePoint,camera.position);
      rideRay.far=sightLine.length()-.10;
      rideRay.set(camera.position,sightLine.normalize());
      return rideRay.intersectObject(top,true).length>0;
    });
    cart.topCoverage.value=T.MathUtils.lerp(cart.topCoverage.value,covered?.60:1,1-Math.exp(-dt*12));
  } else cart.topCoverage.value=1;

}

function advance(dt) {
  if(!phase) return;
  age+=dt;
  clock+=dt;
  if(!hill) buildUpdate(dt);
  else raceUpdate(dt);
  if(lastBanner&&clock>bannerUntil){lastBanner='';ui.banner('');}
  if(camUntil&&clock>camUntil){camUntil=0;ui.cam('calm');}
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];
    p.t-=dt;
    if(p.t<=0){p.mesh?.removeFromParent();particles.splice(i,1);continue;}
    if(!p.mesh)continue;
    p.dy-=10*dt;
    p.mesh.position.x+=p.dx*dt;p.mesh.position.y+=p.dy*dt;p.mesh.position.z+=p.dz*dt;
    p.mesh.rotation.x+=dt*4;
  }
  if(camShake>0){
    camera.position.x+=Math.sin(clock*97)*camShake*.24;
    camera.position.y+=Math.cos(clock*77)*camShake*.18;
    camShake=Math.max(0,camShake-dt);
  }
  if(grit.length)updateGrit(dt);
  for(let i=dust.length-1;i>=0;i--){
    const p=dust[i];
    p.t-=dt;
    if(p.t<=0){dust.splice(i,1);continue;}
    p.x+=p.dx*dt;p.y+=p.dy*dt;p.z+=p.dz*dt;
    p.size+=(p.jet?.48:.19)*dt;p.dy-=(p.jet?.9:3.3)*dt;
  }
  if(!batchSimulation&&phase==='crash')protectCrashView(camera,look,cart,hill,particles,cameraAudit);
  else if(!batchSimulation)clearCameraFade();
  ui.clock(clock);
  sky.position.copy(camera.position);
  atmosphere.time.value=clock;
  if(!batchSimulation)camera.updateProjectionMatrix();
}
function go(shot) {
  reset(seed);
  if(shot==='pushVote'&&params.has('debug')){
    round=copy.rounds.findIndex(entry=>entry.id==='push');
    beginVote();
    for(let i=0;i<60;i++)advance(step);
    return;
  }
  if(shot==='vote'){for(let i=0;i<160;i++) advance(step);return;}
  if(shot==='stamp'||shot==='roulette'){
    const totals=shot==='stamp'?[4,1,2]:[4,4,2];
    totals.forEach((count,index)=>{for(let n=0;n<count;n++)vote(index);});
    age=4.98;
    for(let i=0;i<23;i++) advance(step);
    return;
  }
  selected={...sample,...forced};
  if(shot==='name'||shot==='boarding') {
    let topPart=null;
    for(const entry of copy.rounds){
      drop=part(stageCart,entry.id,selected[entry.id]);
      if(entry.id==='top')topPart=drop;
    }
    bindVisualLoad(stageCart,selected,topPart);
    showName();
    if(shot==='boarding'){garageUpdateBoard();for(let i=0;i<38;i++)advance(step);}
    else advance(step);
    return;
  }
  if(shot==='results'){
    const playerMode=mode;
    mode='demo';
    beginRun(false,0);
    for(let i=0;i<18000&&phase!=='splash';i++)advance(step);
    mode=playerMode;
    for(let i=0;i<215&&phase!=='results';i++)advance(step);
    return;
  }
  const distance={card:65,suburb:84,farm:584,pier:905,crash:110,splash:959,pigeonAir:957,physics:4,physicsStraight:4}[shot]||0;
  beginRun(shot==='countdown',distance,shot==='physicsStraight'&&params.has('debug'));
  if(shot==='countdown'&&phase==='ready'){enter('countdown');tick=-1;}
  if(shot==='physics'||shot==='physicsStraight'){
    place(4);
    return;
  }
  if(shot==='card'){
    for(let i=0;i<25;i++)advance(step);
    ui.banner('');
    const b=cart.body.position;
    for(let i=0;i<9;i++){
      const tail=cart.body.quaternion.vmult(new C.Vec3(.65-i*.025,-.32+i*.038,1.20+i*.44));
      dustCloud({x:b.x+tail.x,y:b.y+tail.y,z:b.z+tail.z},4,1.05+i*.083);
    }
    if(selected.push==='blower'){
      for(let i=0;i<15;i++)blowerPlume(cart,5,i*.35);
    }
    camera.position.set(b.x+3.24,b.y+.64,b.z-5.12);
    if(cart.model.bones)cart.posePigeon(true,clock);
    camera.lookAt(b.x+.19,b.y+.30,b.z+.12);camera.rotateZ(cameraRoll);camera.fov=44;
    camera.updateProjectionMatrix();sky.position.copy(camera.position);return;
  }
  if(shot==='pigeonAir'){
    launch();
    for(let i=0;i<105&&(i<32||cart.wheels.wheelInfos.some(w=>w.isInContact));i++)advance(step);
    return;
  }
  if(shot==='crash'){crash(true);for(let i=0;i<35;i++)advance(step);return;}
  if(shot==='splash'){
    launch();
    for(let i=0;i<370&&phase==='flight';i++) advance(step);
    for(let i=0;i<11;i++) advance(step);
    return;
  }
  for(let i=0;i<15;i++)advance(step);
}
ui.setup(index=>vote(index,true),humanGift,()=>{
  if(mode==='streamer'){readyInput=true;useBoost();}
},()=>reset(seed+1),selectMode,openPicker);
ui.mode(mode,picking);
addEventListener('load',()=>window.focus());
addEventListener('pointerdown',()=>{window.focus();if(phase==='results')age=0;},{passive:true});
addEventListener('keydown',event=>{
  if(phase==='results')age=0;
  if(event.target instanceof HTMLInputElement) return;
  if(picking){
    if(event.code==='ArrowLeft'||event.code==='ArrowRight'||event.code==='ArrowUp'||event.code==='ArrowDown'){
      event.preventDefault();
      modeIndex=(modeIndex+(['ArrowLeft','ArrowUp'].includes(event.code)?2:1))%3;
      ui.focusMode(modeIndex);
    }
    if(/^Digit[123]$/.test(event.code)){event.preventDefault();selectMode(modes[+event.code.slice(-1)-1]);}
    if(event.code==='Enter'&&!event.target.closest('.modeTile')){event.preventDefault();selectMode(modes[modeIndex]);}
    return;
  }
  if(mode!=='demo')sound.engage();
  if(driving.includes(event.code)||/^Digit[123]$/.test(event.code))event.preventDefault();
  keys.add(event.code);
  if(event.repeat) return;
  if(/^Digit[123]$/.test(event.code)) vote(+event.code.slice(-1)-1,true);
  if(mode!=='streamer'||!driving.includes(event.code))return;
  readyInput=true;
  if(event.code==='Space')useBoost();
  if(event.code==='KeyR'&&(phase==='crash'||phase==='run'))recover();
});
addEventListener('keyup',event=>keys.delete(event.code));
addEventListener('blur',()=>{keys.clear();touch=0;});
const view=document.querySelector('#view');
for(const surface of [view,...document.querySelectorAll('.steerPad')]){
  surface.addEventListener('pointerdown',event=>{
    if(mode!=='streamer'||!['run','ready','countdown'].includes(phase))return;
    touch=Number(surface.dataset.turn)||(event.clientX<view.getBoundingClientRect().left+view.clientWidth/2?-1:1);
    readyInput=true;
    if(event.isTrusted)surface.setPointerCapture(event.pointerId);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(type,()=>{touch=0;});
}
function physicsStats(){
  if(!cart)return null;
  const p=cart.physics;
  const forward=p.body.vectorToWorldFrame(new C.Vec3(0,0,-1));
  return {mass:p.body.mass,center:p.center.toArray(),speed:p.body.velocity.length(),
    heading:Math.atan2(forward.x,-forward.z),yawRate:-p.body.angularVelocity.y,
    wheelHealth:p.health.slice(),wheelSteering:p.vehicle.wheelInfos.map(w=>w.steering),
    wheelLoads:p.vehicle.wheelInfos.map(w=>w.isInContact?w.suspensionForce:0),
    compression:p.vehicle.wheelInfos.map(w=>w.isInContact?Math.max(0,w.suspensionRestLength-w.suspensionLength):0),
    roll:Math.asin(T.MathUtils.clamp(p.body.quaternion.vmult(new C.Vec3(1,0,0)).y,-1,1)),
    pitch:Math.asin(T.MathUtils.clamp(forward.y,-1,1)),firstCrack:p.firstCrack,chunksDropped:p.chunksDropped};
}
let frozen=params.get('hold')==='1';
window.__game={
  get physics(){return physicsStats();},
  get contactAudit(){return contactAudit&&{...contactAudit};},
  get phase(){return phase;},get mode(){return mode;},get autopilot(){return mode!=='streamer';},
  get lateral(){return cart?.body.position.x;},get lane(){return hill?.center(s);},
  get velocity(){return cart?.body.velocity.x;},get pace(){return -(cart?.body.velocity.z||0);},
  get cameraAudit(){return cameraAudit&&{...cameraAudit};},
  get checkpoint(){return checkpoint;},get crashes(){return crashes;},get lastCrash(){return lastCrash;},
  get boosts(){return charges;},get tally(){return votes?.slice();},get renderSize(){return renderSize();},
  guide(distance){return hill?.center(distance);},
  get hazards(){
    return hill?.obstacles.filter(ob=>!ob.hit&&ob.s>s&&ob.s<s+22&&['cow','car','stall','bin','ramp'].includes(ob.kind))
      .map(({s,x,kind})=>({distance:s,lateral:x,kind}))||[];
  },
  get seed(){return seed;},get distance(){return s;},
  get results(){return finishCount;},get selected(){return {...selected};},
  get stats(){return received;},get fps(){return metrics.slice();},get drawCalls(){return drawCalls;},
  async ready(){paintThumbnails(true);await readyTextures();paintThumbnails(true);paintFrame();await new Promise(requestAnimationFrame);},
  jump(name){go(name);paintFrame();},
  force(parts){Object.assign(forced,parts);},
  restart(nextSeed=seed+1){reset(nextSeed);},
  vote, gift:sendGift,
  ...(params.has('debug')?{
    wheelHealth(health){
      cart.physics.setHealth(0,health);
      updateDebug();
      cart.sync(clock,true);
      const wheel=cart.parts.wheels.children[0];
      const point=wheel.getWorldPosition(new T.Vector3());
      camera.position.copy(point).add(new T.Vector3(-1.39,.32,-.28));
      camera.lookAt(point);
      camera.fov=39;
      camera.updateProjectionMatrix();
      sky.position.copy(camera.position);
      if(!health){
        for(let i=0;i<7;i++)axleSpark({x:point.x+i*.04,y:point.y-.05+i*.01,z:point.z+i*.036});
        for(let i=0;i<6;i++)spray(i%2?'#ce3650':'#668d27',point.x,point.y-.03,point.z,1,2,.043);
        for(const [i,p] of particles.entries())p.mesh?.position.add(new T.Vector3(Math.sin(i*7)*.19,i%3*.07,Math.cos(i*7)*.17));
      }
      paintFrame();
    },
    pigeonHeadPixel(){
      const head=cart.model.bones.get('head').getWorldPosition(new T.Vector3());
      camera.updateMatrixWorld();
      head.project(camera);
      const {canvasWidth,canvasHeight}=renderSize();
      return [(.5+head.x*.5)*canvasWidth,(.5-head.y*.5)*canvasHeight];
    },
    pigeonFrame(time){
      ui.banner('');
      cart.posePigeon(false,clock,true,time);
      if(phase==='run')updateRaceCamera(cart.body,step);
      camera.updateProjectionMatrix();
      sky.position.copy(camera.position);
      paintFrame();
    }
  }:{}),
  ...(params.has('attract')?{captureCrash(){crash(true);}}:{}),
  advance(seconds,untilResults=false,draw=true){
    const count=finishCount;
    batchSimulation=untilResults&&!draw;
    try {
      for(let i=0;i<Math.round(seconds/step);i++){
        advance(step);
        if(untilResults&&finishCount!==count)break;
      }
    } finally {
      if(batchSimulation&&cart){
        cart.sync(clock,phase==='run'||phase==='flight');
        focusCamera=0;
        focusSun(cart.body.position);
        updateDebug();
        updateRaceCamera(cart.body,step);
        sky.position.copy(camera.position);
        camera.updateProjectionMatrix();
        hill.update(s,clock,true,cart.body.position.x);
      }
      batchSimulation=false;
    }
    if(draw)paintFrame();
  },
  freeze(value=true){frozen=value;}
};
const thumbnailScene=new T.Scene(), thumbnailModels=new Map();
const thumbnailSun=new T.DirectionalLight();
thumbnailSun.castShadow=true;
thumbnailSun.shadow.mapSize.set(1,1);
thumbnailScene.add(thumbnailSun,thumbnailSun.target,new T.HemisphereLight(0xe4edff,0x8f806d,2));
let thumbAt=0,thumbnailIndex=0;
function paintThumbnails(all=false){
  if(!['vote','stamp','roulette','name','boarding','results'].includes(phase))return;
  const now=performance.now();
  if(!all&&(now<thumbAt||(phase==='results'&&thumbAt!==-1)))return;
  thumbAt=now+60;
  const visible=copy.rounds.flatMap(({id,options})=>options.map(option=>[id,option.id,ui.thumbnailTargets(option.id)]))
    .filter(([, ,targets])=>targets.length);
  if(phase==='results')visible.push(['assembled',JSON.stringify(selected),ui.thumbnailTargets('assembled')]);
  if(!visible.length)return;
  const requested=all||phase==='results'?visible:[visible[thumbnailIndex++%visible.length]];
  for(const [type,id,targets] of requested){
    if(!thumbnailModels.has(id)){
      let model;
      if(type==='assembled'){
        model=group(thumbnailScene);
        let topPart=null;
        for(const {id:kind} of copy.rounds){
          const option=selected[kind];
          const component=part(model,kind,option,false,kind==='pilot'&&option==='pigeon');
          if(kind==='top')topPart=component;
          if(kind==='pilot'){
            if(component.userData.pigeon){
              component.userData.pigeon.seat({root:model,selection:selected,seatHeight:.46},clock,false,false,false,.18);
            }else component.position.set(0,.31,-.31);
          }
        }
        bindVisualLoad(model,selected,topPart);
      }else model=part(thumbnailScene,type,id);
      model.traverse(node=>{
        if(!node.isSkinnedMesh)return;
        node.material=new T.MeshBasicMaterial({map:node.material.map,side:node.material.side});
        node.userData.disposeMaterial=true;
      });
      model.updateMatrixWorld(true);
      const bounds=new T.Box3().setFromObject(model), center=bounds.getCenter(new T.Vector3());
      model.position.sub(center);
      const pivot=group(thumbnailScene);pivot.add(model);
      pivot.scale.setScalar(1.72/bounds.getSize(new T.Vector3()).length());
      pivot.visible=false;
      if(type==='assembled'){
        for(const [key,previous] of thumbnailModels){
          if(key.startsWith('{')){disposeMesh(previous);thumbnailModels.delete(key);}
        }
      }
      thumbnailModels.set(id,pivot);
    }
    const model=thumbnailModels.get(id);
    model.visible=true;
    model.rotation.y=phase==='results'?(type==='pilot'?.1:.79):clock*.66+.45;
    renderThumb(thumbnailScene,targets);
    model.visible=false;
  }
}
let last=performance.now(), balance=0;
let lastCanvasSize='';
function frame(now){
  const frameTime=(now-last)/1000;
  const elapsed=Math.min(.1,frameTime);
  last=now;
  if(frameTime>0) {
    metrics.push(1/frameTime);
    if(metrics.length>3000) metrics.shift();
  }
  if(!frozen) {
    balance+=elapsed*speed;
    while(balance>=step){advance(step);balance-=step;}
  }
  const size=renderSize(), canvasSize=size.canvasWidth+'x'+size.canvasHeight;
  if(!frozen){paintThumbnails();paintFrame();}
  else if(canvasSize!==lastCanvasSize)paintFrame();
  lastCanvasSize=canvasSize;
  requestAnimationFrame(frame);
}
loadPigeon().then(()=>{
  reset();
  if(params.get('shot'))go(params.get('shot'));
  last=performance.now();
  requestAnimationFrame(frame);
  // The boot curtain lifts once every texture the first scene asked for has decoded, so nothing pops in.
  readyTextures().catch(()=>{}).finally(()=>window.CBT_BOOTED?.());
});
