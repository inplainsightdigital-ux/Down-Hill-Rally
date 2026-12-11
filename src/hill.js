import * as T from 'three';
import * as C from 'cannon-es';
import { batch, geo, group, mat, painted, piece, scene } from './render.js';
import { dress } from './dressing.js';

export function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export const end = 960;
export const stageAt = s => s < 432 ? 0 : s < 720 ? 1 : 2;
const chunkSize = 48;
export class Hill {
  constructor(world, seed) {
    this.world = world;
    this.seed = seed;
    this.root = group(scene);
    this.chunks = new Map();
    this.obstacles = [];
    this.gulls = [];
    this.sprinklers = [];
    this.debris=[];
    this.canBursts=[];
    this.instanceTransform=new T.Object3D();
  }
  center(s) {
    const phase = this.seed % 100 * .063;
    return (8.5 - 5.5 * T.MathUtils.smoothstep(s,696,747)) * Math.sin(s / 39 + phase) + 3 * Math.sin(s / 15.5);
  }
  slope(s) {
    const wave=.34*Math.sin(s/19+this.seed%19*.17)+.055*Math.sin(s/9);
    const lip=.185*Math.max(0,s-955);
    return 115-s*.115+wave+lip;
  }
  ground(x, s) {
    const off = Math.abs(x - this.center(s));
    return this.slope(s) + (s < 720 ? Math.max(0, off - 5) * (.035 + .045 * Math.sin(s / 28 + x / 8)) : 0);
  }
  update(s, time, visual=true, cartX=this.center(s)) {
    const index = Math.min(19, Math.max(0, Math.floor(s / chunkSize)));
    for (let i = Math.max(0, index - 1); i <= Math.min(19, index + 2); i++) {
      if (!this.chunks.has(i)) this.spawn(i);
    }
    for (const [i, chunk] of this.chunks) {
      if (i >= index - 1 && i <= index + 2) continue;
      this.drop(i, chunk);
    }
    for (const ob of this.obstacles) {
      if(ob.kind==='edgeHay'){
        const nearby=Math.abs(ob.body.position.x-cartX)<2.8&&Math.abs(ob.body.position.z+s)<17;
        if(nearby&&!ob.active){
          this.world.addBody(ob.body);
          ob.active=true;
        }else if(!nearby&&ob.active&&ob.body.sleepState===C.Body.SLEEPING){
          this.world.removeBody(ob.body);
          ob.active=false;
        }
        if(!ob.active)continue;
      }
      if(ob.splitVelocity){this.breakStall(ob,ob.splitVelocity);ob.splitVelocity=null;}
      if (!visual||!ob.body||ob.body.mass===0) continue;
      ob.mesh.position.copy(ob.body.position);
      ob.mesh.quaternion.copy(ob.body.quaternion);
      if(ob.instances&&ob.body.sleepState!==C.Body.SLEEPING)this.updateInstances(ob);
    }
    for (const {mesh,x,y,s,side} of this.sprinklers) {
      const t=(time*.75)%1;
      mesh.position.set(x+side*t*1.55,y+Math.sin(t*Math.PI)*.48,-s+t*.2);
    }
    for(const burst of this.canBursts){
      if(time>=burst.until){
        this.clearBurst(burst);
        continue;
      }
      if(!visual)continue;
      for(const [i,body] of burst.bodies.entries()){
        this.instanceTransform.position.copy(body.position);
        this.instanceTransform.quaternion.copy(body.quaternion);
        this.instanceTransform.scale.set(.115,.21,.115);
        this.instanceTransform.updateMatrix();
        burst.mesh.setMatrixAt(i,this.instanceTransform.matrix);
      }
      burst.mesh.instanceMatrix.needsUpdate=true;
    }
    this.canBursts=this.canBursts.filter(burst=>time<burst.until);
    if(!visual)return;
    for(const item of this.debris){
      item.mesh.position.copy(item.body.position);
      item.mesh.quaternion.copy(item.body.quaternion);
    }
  }
  animateBirds(time,x,s){
    for(const bird of this.gulls){
      if(bird.hit){
        bird.mesh.position.copy(bird.body.position);
        continue;
      }
      const flee=Math.abs(bird.s-s)<7?Math.sign(bird.body.position.x-x)*1.6:0;
      const target=bird.x+Math.sin(time*1.4+bird.s)*bird.travel+flee;
      bird.body.velocity.set((target-bird.body.position.x)*4,
        (bird.y+Math.sin(time*2+bird.s)*.45+Math.abs(flee)*.4-bird.body.position.y)*4,0);
      bird.mesh.position.copy(bird.body.position);
      bird.mesh.scale.y=Math.sin(time*13+bird.s)>.0?.76:.53;
    }
  }
  batchObstacles(parent){
    const bins=new Map();
    for(const ob of this.obstacles){
      if(ob.mesh.parent!==parent||!['hay','edgeHay','bin','cone','crate'].includes(ob.kind))continue;
      ob.instances=[];
      for(const node of [...ob.mesh.children]){
        const key=node.geometry.id+'/'+node.material.id;
        if(!bins.has(key))bins.set(key,[]);
        bins.get(key).push({ob,node});
      }
    }
    for(const entries of bins.values()){
      const {geometry,material}=entries[0].node;
      const instances=new T.InstancedMesh(geometry,material,entries.length);
      instances.instanceMatrix.setUsage(T.DynamicDrawUsage);
      instances.frustumCulled=false;
      parent.add(instances);
      entries.forEach(({ob,node},i)=>{
        node.updateMatrix();
        ob.instances.push({instances,i,local:node.matrix.clone()});
        node.removeFromParent();
      });
    }
    for(const ob of this.obstacles){
      if(ob.mesh.parent!==parent||!ob.instances)continue;
      ob.mesh.position.copy(ob.body.position);
      this.updateInstances(ob);
    }
  }
  updateInstances(ob){
    ob.mesh.updateMatrix();
    for(const {instances,i,local} of ob.instances){
      instances.setMatrixAt(i,this.instanceTransform.matrix.multiplyMatrices(ob.mesh.matrix,local));
      instances.instanceMatrix.needsUpdate=true;
    }
  }
  staticBoxes(g,items){
    if(!items.length)return;
    const body=new C.Body({mass:0});
    const s=g.userData.chunk*chunkSize+chunkSize/2;
    body.position.set(this.center(s),this.slope(s),-s);
    for(const [position,size,rotation] of items){
      const q=new C.Quaternion();
      q.setFromEuler(...(Array.isArray(rotation)?rotation:[0,rotation||0,0]));
      body.addShape(new C.Box(new C.Vec3(...size.map(n=>n/2))),new C.Vec3(...position).vsub(body.position),q);
    }
    if(body.shapes.length){this.world.addBody(body);this.chunks.get(g.userData.chunk).extras.push(body);}
  }
  drop(i, chunk) {
    this.world.removeBody(chunk.body);
    this.obstacles = this.obstacles.filter(ob => {
      if (ob.mesh.parent !== chunk.group) return true;
      if (ob.body) this.world.removeBody(ob.body);
      return false;
    });
    this.gulls = this.gulls.filter(bird=>{
      if(bird.mesh.parent!==chunk.group)return true;
      this.world.removeBody(bird.body);
      return false;
    });
    for(const body of chunk.extras)this.world.removeBody(body);
    this.debris=this.debris.filter(item=>{
      if(item.mesh.parent!==chunk.group)return true;
      this.world.removeBody(item.body);
      return false;
    });
    this.sprinklers = this.sprinklers.filter(drop => drop.mesh.parent !== chunk.group);
    chunk.group.traverse(node => {
      if (node.userData.ribbon) node.geometry.dispose();
      if (node.isInstancedMesh) node.dispose();
    });
    this.root.remove(chunk.group);
    this.chunks.delete(i);
  }
  dispose() {
    for (const [i, chunk] of this.chunks) this.drop(i, chunk);
    for (const child of this.obstacles) if (child.body) this.world.removeBody(child.body);
    for(const bird of this.gulls)this.world.removeBody(bird.body);
    for(const item of this.debris)this.world.removeBody(item.body);
    for(const burst of this.canBursts)this.clearBurst(burst);
    scene.remove(this.root);
  }
  ribbon(parent, s0, name, left, right, offset, mode = 0) {
    const positions = [], uv = [], indices = [];
    const cols = right - left > 30 ? 16 : 4;
    for (let row = 0; row <= 24; row++) {
      const s = s0 + row * 2;
      for (let col = 0; col <= cols; col++) {
        const raw = left + (right - left) * col / cols;
        const lateral = name==='road_dust' ? raw * (1 + .67*Math.max(0,1-Math.abs(s-142)/12)**.7) : raw;
        const x = this.center(s) + lateral;
        positions.push(x, (mode ? 2.8 : this.ground(x, s)) + offset, -s);
        uv.push(lateral / (mode ? 13 : 6), s / (mode ? 13 : 6));
        if (col && row) {
          const k = row * (cols + 1) + col;
          indices.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1);
        }
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(painted(geometry), mat(name === 'grass' && s0 >= 432 ? '#839361' : '#fff', name, mode));
    mesh.userData.ribbon = true;
    mesh.receiveShadow=mode===0;
    parent.add(mesh);
  }
  spawn(i) {
    const s0 = i * chunkSize;
    const stage = stageAt(s0);
    const rand = rng(this.seed + i * 317);
    const g = group(this.root);
    const data = Array.from({ length: 37 }, (_, col) =>
      Array.from({ length: 25 }, (_, row) => this.ground(-36 + col * 2, s0 + row * 2)));
    const ground = new C.Body({ mass: 0, shape: new C.Heightfield(data, { elementSize: 2 }) });
    ground.roadSurface=true;
    ground.position.set(-36, 0, -s0);
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(ground);
    g.userData.chunk=i;
    this.chunks.set(i, { group: g, body: ground, extras:[] });
    this.ribbon(g, s0, ['grass', 'grass', 'water'][stage], stage === 2 ? -110 : -58, stage === 2 ? 110 : 58, -.035, stage === 2 ? 2 : 0);
    if(i===19) for(let n=1;n<=3;n++) this.ribbon(g,s0+n*48,'water',-110,110,-.035,2);
    this.ribbon(g, s0, ['road_dust', 'lane', 'planks'][stage], -4.7, 4.7, .035);
    const rails = [], posts = [], kerbs = [], foam=[];
    for (const side of [-1, 1]) {
      for (let d = 2; d < 48; d += 4) {
        const s = s0 + d, x = this.center(s), y = this.slope(s);
        const yaw = Math.atan2(-(this.center(s + 1) - x), 1);
        if (stage === 0) {
          kerbs.push([[x + side * 4.85, y + .045,-s],[.28,.17,4.2], yaw]);
          if(d%12===2)rand();
        } else {
          rails.push([[x+side*4.55,y+.82,-s],[.11,.13,4.2],yaw]);
          posts.push([[x+side*4.55,y+.43,-s],[.18,1.04,.18]]);
          if (stage === 2 && d % 12 === 2) {
            posts.push([[x+side*4.4,y-2.5,-s],[.35,5,.35]]);
            if(y-5<=2.765&&y>=2.765)foam.push([[x+side*4.4,2.791,-s],[1.8,1.8,1],[-Math.PI/2,0,0]]);
          }
        }
      }
      if (stage === 0) {
        for(let plot=0;plot<4;plot++) rand(); // Keep the original bin placement sequence.
        const s = s0+27+rand()*8;
        this.obstacle(g,'bin',this.center(s)+side*(3.1+rand()*.8),s);
      }
    }
    batch(g,'box','#fff','kerb',kerbs);
    this.staticBoxes(g,kerbs);
    this.staticBoxes(g,rails);
    batch(g,'box',stage === 2 ? '#c8bac1' : '#867a6d',stage===2?'pier_rail':'',rails);
    batch(g,'box','#a69e9e',stage===2?'pier_rail':'',posts);
    batch(g,'plane','#fff','',foam,7);
    if (stage === 1) {
      const s = s0 + 25;
      const x = this.center(s);
      this.obstacle(g,'cow',x + (i % 2 ? -3.28 : 3.5),s);
      this.obstacle(g,'hay',x-4.1,s+9);
      this.obstacle(g,'hay',x+5.65,s+5);
      if(i===12) this.obstacle(g,'ramp',this.center(611)+2.69,611);
    }
    dress(this,g,s0,stage,rng(this.seed+i*593+104),this);
    if (stage === 2) for (let n = 0; n < 3; n++) this.bird(g,s0+12+n*13,n*2-3,6);
    if (i > 0 && i % 5 === 0) this.arch(g,s0);
    const left=i%2?1:-1;
    const pad=s0+39;
    this.obstacle(g,'boost',this.center(pad)+left*1.75,pad);
    if(stage===0){
      const marker=s0+17;
      this.obstacle(g,'cone',this.center(marker)+left*1.85,marker);
      if(i%2===0)this.obstacle(g,'car',this.center(marker+6)-left*3.74,marker+6);
      if(i%3===1)this.obstacle(g,'ramp',this.center(s0+34)+left*2.7,s0+34);
    }else if(stage===1){
      this.bird(g,s0+32,left*2.5,2.6,true);
    }else{
      this.obstacle(g,'stall',this.center(s0+19)+left*4.03,s0+19);
    }
    this.batchObstacles(g);
  }
  arch(g,s) {
    const x = this.center(s), y = this.slope(s);
    for (const side of [-1,1]) {
      for (let n=0;n<3;n++) this.obstacle(g,'hay',x+side*4.15,s,false,n*1.02);
      piece(g,'plane','#fff','crowd-cut',[x+side*7,y+1.18,-s+4],[4.9,2.4,1],[0,-side*.51,0]);
    }
    piece(g,'box','#fff','hay',[x,y+3.91,-s],[9.6,.55,.85]);
  }
  bird(g,s,off,travel,crow=false) {
    const x=this.center(s)+off, y=this.slope(s)+2.45;
    const mesh=group(g);
    mesh.position.set(x,y,-s);
    if(crow){
      piece(mesh,'ball','#272a37','',[0,0,0],[.22,.19,.48]);
      for(const side of [-1,1])piece(mesh,'flag','#3a3d49','',[side*.29,.04,0],[.54,.33,.38],[Math.PI/2,0,side*.35]);
    }else{
      piece(mesh,'plane','#fff','seagull-cut',[0,0,0],[1.32,.75,1],[0,.24,0]);
    }
    const body=new C.Body({type:C.Body.KINEMATIC,shape:new C.Box(new C.Vec3(.29,.13,.22))});
    body.position.copy(mesh.position);
    this.world.addBody(body);
    const bird={mesh,body,x,y,s,travel,kind:'gulls'};
    body.roadObject=bird;
    body.addEventListener('collide',event=>{
      if(event.body.collisionFilterGroup!==2||bird.hit)return;
      bird.hit=true;
      body.type=C.Body.DYNAMIC;
      body.mass=.85;
      body.updateMassProperties();
      body.velocity.set(Math.sign(body.position.x-event.body.position.x)*3,2,event.body.velocity.z*.65);
    });
    this.gulls.push(bird);
    return mesh;
  }
  obstacle(g,kind,x,s,drop=false,stack=0,yaw=0) {
    const y = this.ground(x,s);
    const mesh = group(g);
    mesh.position.set(x,y,-s);
    if (kind === 'cow') {
      piece(mesh,'box','#fff','cow_hide',[0,.93,0],[.9,.94,1.8]);
      piece(mesh,'box','#fff','cow_hide',[0,1.08,.92],[.64,.66,.58]);
      piece(mesh,'plane','#fff','cow_face-cut',[0,1.11,1.219],[.84,.8,1]);
      for (const side of [-1,1]) for (const z of [-.64,.64]) {
        piece(mesh,'box','#3a302f','',[side*.32,.31,z],[.16,.64,.17]);
      }
    } else if (kind === 'ramp') {
      mesh.rotation.y=-Math.atan2(this.center(s+1)-this.center(s-1),2);
      piece(mesh,'box','#fff','ramp_plywood',[0,.40,0],[2.26,.09,5.3],[.28,0,0]);
      piece(mesh,'box','#fff','ramp_support',[0,.22,-1.42],[2.0,.46,.46]);
      mesh.children.at(-1).userData.support=true;
    } else if(kind==='edgeHay'){
      mesh.rotation.y=yaw;
      piece(mesh,'box','#fff','card_straw',[0,.39,0],[.64,.78,1.47]);
    } else if (kind === 'hay') {
      piece(mesh,'box','#fff',s<432?'card_straw':'hay',[0,.51,0],[1.35,1.02,1.05]);
    } else if(kind==='boost'){
      const mat=group(mesh);
      mat.position.y=.061;
      mat.rotation.x=.118;
      const rubber=piece(mat,'blower-shell','#403b30','',[0,0,0],[1.43,.099,2.4]);
      rubber.castShadow=rubber.receiveShadow=true;
      const top=piece(mat,'plane','#fff','card_boost',[0,.050,0],[1.36,2.31,1],[-Math.PI/2,0,0]);
      top.receiveShadow=true;
    } else if(kind==='cone'){
      piece(mesh,'cone','#fff','cone',[0,.39,0],[.42,.77,.42]);
      piece(mesh,'box','#333438','',[0,.045,0],[.47,.09,.47]);
    } else if(kind==='car'){
      piece(mesh,'box','#596e89','',[0,.46,0],[1.51,.46,2.85]);
      piece(mesh,'box','#263848','',[0,.86,-.2],[1.3,.4,1.42]);
      for(const side of [-1,1])piece(mesh,'plane','#fff','car_side-cut',[side*.77,.61,0],[3.07,1.15,1],[0,side*Math.PI/2,0]);
      for(const side of [-1,1])for(const z of [-.92,.92])piece(mesh,'wheel','#232630','',[side*.72,.27,z],[.53,.17,.53],[0,0,Math.PI/2]);
    } else if(kind==='stall'){
      for(const x of [-.44,.44])for(const z of [-.49,.49])piece(mesh,'box','#c6a47d','planks',[x,.63,z],[.11,1.26,.11]);
      piece(mesh,'box','#b19373','planks',[0,.66,0],[1.04,.14,1.16]);
      piece(mesh,'gable','#fff','stall_canvas',[0,1.25,0],[1.35,.41,1.5]);
    } else if(kind==='crate'){
      piece(mesh,'box','#b68b5d','planks',[0,.31,0],[.71,.62,.63]);
    } else {
      piece(mesh,'box','#fff','bin',[0,.5,0],[.56,.96,.56]);
      piece(mesh,'box','#26392a','',[0,1,0],[.65,.12,.65]);
    }
    const ob = { mesh, kind, s, x, hit: false, near: false };
    this.obstacles.push(ob);
    if(kind==='boost')return ob;
    const mass={cow:600,bin:15,cone:3,hay:25,edgeHay:25,car:0,ramp:0,stall:24,crate:8}[kind];
    const body=new C.Body({mass,linearDamping:.16,angularDamping:.19,allowSleep:true,sleepTimeLimit:.45});
    body.material=new C.Material({restitution:kind==='hay'||kind==='edgeHay'?.24:.12,friction:.54});
    body.roadObject=ob;
    for(const node of mesh.children){
      if(node.geometry.type==='PlaneGeometry'||node.userData.support)continue;
      const {x,y,z}=node.scale;
      const shape=kind==='cone'&&node.position.y>.1?new C.Cylinder(.015,.21,.77,8):new C.Box(new C.Vec3(x/2,y/2,z/2));
      const q=new C.Quaternion().copy(node.quaternion);
      body.addShape(shape,new C.Vec3().copy(node.position),q);
    }
    body.position.copy(mesh.position);
    body.quaternion.copy(mesh.quaternion);
    body.position.y+=drop?10:stack;
    if(drop)body.angularVelocity.set(.12,0,.07);
    if(kind!=='edgeHay')this.world.addBody(body);
    if(mass&&!drop)body.sleep();
    ob.body=body;
    body.addEventListener('collide',event=>{
      if(event.body.collisionFilterGroup!==2)return;
      ob.hit=true;
      if(kind==='stall'&&Math.abs(event.contact.getImpactVelocityAlongNormal())>2&&!ob.split){
        ob.split=true;
        ob.splitVelocity=event.body.velocity.clone();
      }
    });
    return ob;
  }
  breakStall(ob,velocity){
    const {body,mesh}=ob;
    const parent=mesh.parent;
    const planks=[...mesh.children];
    for(const node of planks){
      const position=body.pointToWorldFrame(new C.Vec3().copy(node.position));
      const size=node.scale.toArray();
      mesh.remove(node);
      parent.add(node);
      node.position.copy(position);
      node.quaternion.premultiply(new T.Quaternion().copy(body.quaternion));
      const fragment=this.addDebris(node,parent,3,size);
      fragment.velocity.copy(body.velocity);
      fragment.velocity.addScaledVector(.32,velocity,fragment.velocity);
      fragment.angularVelocity.set(2.1,1.2,1.3);
    }
    body.collisionResponse=false;
    body.collisionFilterMask=0;
  }
  addDebris(mesh,parent,mass,size){
    const body=new C.Body({mass,shape:new C.Box(new C.Vec3(...size.map(n=>n/2))),
      allowSleep:true,linearDamping:.16});
    body.position.copy(mesh.position);
    body.quaternion.copy(mesh.quaternion);
    this.world.addBody(body);
    this.debris.push({mesh,body});
    return body;
  }
  clearBurst(burst){
    for(const body of burst.bodies)this.world.removeBody(body);
    burst.mesh.removeFromParent();
    burst.mesh.dispose();
  }
  scatterCans(cart,time){
    const model=cart.parts.push;
    model.updateWorldMatrix(true,true);
    const origin=model.localToWorld(new T.Vector3(0,.55,1.1));
    const mesh=new T.InstancedMesh(geo('wheel'),mat('#fff','can_teal'),200);
    mesh.frustumCulled=false;
    this.root.add(mesh);
    const bodies=[];
    const random=rng(this.seed+Math.round(time*120));
    for(let i=0;i<200;i++){
      const body=new C.Body({mass:.39,shape:new C.Sphere(.077),allowSleep:true,linearDamping:.2});
      body.collisionFilterGroup=8;
      body.collisionFilterMask=1;
      body.position.set(origin.x+(random()-.5)*.91,origin.y+random()*.35,origin.z+random()*.46);
      body.velocity.copy(cart.body.velocity);
      body.velocity.x+=(random()-.5)*9;
      body.velocity.y+=1.5+random()*4;
      body.velocity.z+=1+random()*6;
      body.angularVelocity.set(5*random(),4*random(),6*random());
      this.world.addBody(body);
      bodies.push(body);
    }
    this.canBursts.push({mesh,bodies,until:time+3});
    for(const node of [...model.children])if(node.position.y>.3)model.remove(node);
  }
}
