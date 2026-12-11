import * as C from 'cannon-es';

export const rides = {
  tub: { mass: 110, size: [.8,.6,1.7], center: [0,.12,0], track: .76, drag: .61, grip: .74, crash: 1 },
  trolley: { mass: 14, size: [1.06,.57,2.04], center: [-.12,.34,0], track: .59, drag: .49, grip: .92, crash: .92 },
  sofa: { mass: 55, size: [2,.60,1.77], center: [.14,.31,0], track: .98, drag: 1.2, grip: 1, crash: 1.32 }
};
export const tires = {
  melons: { mass: 7, radius: .38, width: .27, grip: 1.1, roll: .03, spring: 54, drag: .025 },
  casters: { mass: .3, radius: .04, width: .075, grip: .64, roll: .023, spring: 49, drag: .008 },
  tractor: { mass: 28, radius: .45, width: .43, grip: 1.3, roll: .039, spring: 29, drag: .065 }
};
export const engines = {
  blower: { mass: 4.5, size: [.5,.5,.6], center: [.23,.73,.90], thrust: 34, boost: 100, drag: .06 },
  extinguisher: { mass: 9, empty: 4, size: [.34,.77,.34], center: [.07,.47,1.05], thrust: 0, boost: 275, drag: .04 },
  sodas: { mass: 80, empty: 2, size: [1.04,.56,.61], center: [.22,.34,.72], thrust: 0, boost: 850, drag: .09 }
};
export const tops = {
  umbrella: { mass: 3, size: [2.3,.18,2.3], center: [.44,2.05,.56], drag: .36, lift: .53 },
  cone: { mass: 1.5, size: [.35,.54,.35], center: [0,1.46,.89], drag: .04, lift: -.36 },
  mattress: { mass: 20, size: [1.55,.27,1.48], center: [0,1.47,.8], drag: .24, lift: 0 }
};
export const pilots = {
  pigeon: { mass: .4, size: [.69,.75,.95], drag: .06 },
  sheep: { mass: 45, size: [.73,.83,.68], drag: .13 },
  hotdog: { mass: 80, size: [.88,1.12,.68], drag: .18 }
};

const box = size => new C.Box(new C.Vec3(...size.map(value => value/2)));
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
const down = new C.Vec3(0,-1,0);
const localForward = new C.Vec3(0,0,-1);
const worldUp = new C.Vec3(0,1,0);

export class VehiclePhysics {
  constructor(world, selection, seatHeight, nodes) {
    this.selection=selection;
    this.ride=rides[selection.ride];
    this.tire=tires[selection.wheels];
    this.melons=selection.wheels==='melons';
    this.engine=engines[selection.push];
    this.top=tops[selection.top];
    this.pilot=pilots[selection.pilot];
    this.drag=this.ride.drag+this.tire.drag*4+this.engine.drag+this.top.drag+this.pilot.drag;
    this.health=[1,1,1,1];
    this.firstCrack=null;
    this.slide=[0,0,0,0];
    this.pulp=[];
    this.rindBreaks=[];
    this.chunksDropped=0;
    this.massParts=[
      {...this.ride, collider:true},
      this.motor={...this.engine, collider:true},
      this.accessory={...this.top, collider:true},
      this.rider={...this.pilot, center:[0,seatHeight+.11,-.18], collider:false}
    ];
    const axleWidth=selection.wheels==='casters'?.72:.62;
    const mount=Math.max(axleWidth,this.ride.track)+(selection.wheels==='tractor'?.13:0);
    const melon=selection.wheels==='melons';
    const tubMelon=melon&&selection.ride==='tub';
    this.anchors=nodes.map((node,i)=>new C.Vec3((i<2?-1:1)*(tubMelon?.565:mount),
      melon?.16:-.07,tubMelon?(i%2===0?-.59:.59):node.position.z+(i%2===1?.14:0)));
    for(const [i,anchor] of this.anchors.entries()) {
      // Keep the original wheel mass distribution while changing the contact geometry.
      const r=melon?.15:this.tire.radius;
      this.massParts.push({mass:this.tire.mass,size:[this.tire.width,2*r,2*r],
        center:melon?[(i<2?-1:1)*mount,-.30,nodes[i].position.z+(i%2===1?.14:0)]:[anchor.x,anchor.y-.23,anchor.z]});
    }
    this.center=new C.Vec3();
    this.body=new C.Body({type:C.Body.DYNAMIC,linearDamping:0,angularDamping:.06,allowSleep:false});
    this.body.collisionFilterGroup=2;
    this.body.collisionFilterMask=1;
    world.addBody(this.body);
    this.vehicle=new C.RaycastVehicle({chassisBody:this.body,indexForwardAxis:2,indexRightAxis:0,indexUpAxis:1});
    for(const anchor of this.anchors) this.vehicle.addWheel({
      radius:this.tire.radius, directionLocal:down, axleLocal:new C.Vec3(-1,0,0),
      chassisConnectionPointLocal:anchor.clone(), suspensionRestLength:.23,
      suspensionStiffness:this.tire.spring,dampingRelaxation:selection.wheels==='tractor'?2.8:4.4,
      dampingCompression:selection.wheels==='tractor'?3.3:5.6,
      maxSuspensionForce:5500,maxSuspensionTravel:.20,rollInfluence:1
    });
    const castRay=this.vehicle.castRay.bind(this.vehicle);
    this.vehicle.castRay=wheel=>{
      const depth=castRay(wheel);
      if(wheel.isInContact&&wheel.raycastResult.hitNormalWorld.y<.44){
        wheel.isInContact=false;
        wheel.raycastResult.reset();
        wheel.suspensionLength=wheel.suspensionRestLength;
      }else if(this.melons&&wheel.isInContact&&depth>=0){
        // At full compression the stock ray model puts the tread below its
        // contact plane. Let the bump stop carry this extra travel instead.
        wheel.suspensionLength=Math.min(wheel.suspensionLength,depth-wheel.radius);
      }
      return depth;
    };
    this.vehicle.updateFriction=dt=>this.applyTires(dt);
    this.updateMass();
    this.world=world;
    this.vehicle.world=world;
    this.controls=null;
    this.onStep=()=>{
      this.vehicle.updateVehicle(world.dt);
      if(!this.melons)for(const wheel of this.vehicle.wheelInfos){
        // Move the visible tread to the contact plane when the rigid fork bottoms out.
        if(wheel.isInContact&&wheel.raycastResult.distance>=0)
          wheel.suspensionLength=Math.min(wheel.suspensionLength,wheel.raycastResult.distance-wheel.radius);
      }
      if(this.controls)this.applyAerodynamics(world.dt);
    };
    world.addEventListener('preStep',this.onStep);
  }
  updateMass() {
    const b=this.body, original=this.center.clone();
    const total=this.massParts.reduce((sum,part)=>sum+part.mass,0);
    this.center.setZero();
    for(const {mass,center} of this.massParts) {
      this.center.addScaledVector(mass/total,new C.Vec3(...center),this.center);
    }
    const shift=b.quaternion.vmult(this.center.vsub(original));
    b.position.vadd(shift,b.position);
    b.previousPosition.vadd(shift,b.previousPosition);
    const velocityShift=b.angularVelocity.cross(shift);
    b.velocity.vadd(velocityShift,b.velocity);
    while(b.shapes.length)b.removeShape(b.shapes.at(-1));
    b.mass=total;
    // Cannon multiplies each spring's coefficient by chassis mass. Compensate
    // for payload so the same physical springs compress when a heavier pilot boards.
    const referenceMass=total-this.rider.mass+.4;
    for(const wheel of this.vehicle.wheelInfos){
      // Preserve the firm caster fork and the tractor's tuned long-travel suspension.
      wheel.suspensionStiffness=this.melons?this.tire.spring*.94*referenceMass/total:this.tire.spring;
    }
    const inertia=new C.Vec3();
    for(const {mass,size,center,collider} of this.massParts) {
      if(!mass)continue;
      const offset=new C.Vec3(...center).vsub(this.center);
      const shape=box(size);
      if(collider)b.addShape(shape,offset);
      const moment=shape.calculateLocalInertia(mass,new C.Vec3());
      inertia.x+=moment.x+mass*(offset.y**2+offset.z**2);
      inertia.y+=moment.y+mass*(offset.x**2+offset.z**2);
      inertia.z+=moment.z+mass*(offset.x**2+offset.y**2);
    }
    b.updateMassProperties();
    b.inertia.copy(inertia);
    b.invInertia.set(1/inertia.x,1/inertia.y,1/inertia.z);
    b.updateInertiaWorld(true);
    this.anchors.forEach((anchor,i)=>anchor.vsub(this.center,this.vehicle.wheelInfos[i].chassisConnectionPointLocal));
  }
  setHealth(i,health) {
    const last=this.health[i];
    this.health[i]=clamp(health,0,1);
    const wheel=this.vehicle.wheelInfos[i], before=wheel.radius;
    wheel.radius=this.tire.radius*(.70+.30*this.health[i]);
    wheel.suspensionRestLength=.23;
    if(!this.health[i]){
      wheel.radius=this.tire.radius-.318;
      wheel.suspensionRestLength=.41;
    }
    if(wheel.isInContact)wheel.suspensionLength+=before-wheel.radius;
    const cracked=last>=.78&&this.health[i]<.78;
    const burst=last>0&&!this.health[i];
    if(cracked&&this.firstCrack===null&&this.controls)this.firstCrack=-this.body.position.z;
    if(cracked||burst||(this.health[i]<.78&&Math.floor(last*8)>Math.floor(this.health[i]*8))){
      const count=burst?12:6;
      this.rindBreaks.push({i,count});
      this.chunksDropped+=count;
    }
    if(last>0&&!this.health[i])this.pulp.push({i,burst:true});
    else if(Math.floor(last*8)>Math.floor(this.health[i]*8))this.pulp.push({i,burst:false});
  }
  damage(impulse,point) {
    if(this.selection.wheels!=='melons')return;
    const local=this.body.pointToLocalFrame(point).vadd(this.center);
    const index=(local.x>0?2:0)+(local.z>0?1:0);
    this.setHealth(index,this.health[index]-Math.max(0,impulse-9)/142);
  }
  steer(input, time) {
    const speed=this.body.velocity.length();
    const lock=.35/(1+speed*.095);
    for(const [i,wheel] of this.vehicle.wheelInfos.entries()) {
      const toe=this.selection.ride==='trolley'&&i===0?.072:0;
      const casterShimmy=this.selection.wheels==='casters'
        ? Math.min(.115,Math.max(0,speed-7)*.010)*Math.sin(time*29+i*1.7):0;
      const wear=1-this.health[i];
      const rindShimmy=this.selection.wheels==='melons'
        ? .039*wear*wear*Math.min(1,speed/8)*Math.sin(time*20+i*1.7):0;
      const compliance=i%2===0&&this.melons?-.32*this.center.x:0;
      wheel.steering=(i%2===0?-input*lock:0)+toe+casterShimmy+rindShimmy+compliance;
    }
  }
  applyTires(dt) {
    const b=this.body;
    for(const [i,wheel] of this.vehicle.wheelInfos.entries()) {
      if(!wheel.isInContact)continue;
      const point=wheel.raycastResult.hitPointWorld;
      const normal=wheel.raycastResult.hitNormalWorld;
      const offset=point.vsub(b.position);
      const velocity=new C.Vec3();
      b.getVelocityAtWorldPoint(point,velocity);
      const surface=wheel.raycastResult.body;
      if(surface?.mass>=3){
        const moving=new C.Vec3();
        surface.getVelocityAtWorldPoint(point,moving);
        velocity.vsub(moving,velocity);
      }
      const forward=b.vectorToWorldFrame(new C.Vec3(-Math.sin(wheel.steering),0,-Math.cos(wheel.steering)));
      forward.addScaledVector(-forward.dot(normal),normal,forward);
      forward.normalize();
      const right=forward.cross(normal);
      const longitudinal=velocity.dot(forward), lateral=velocity.dot(right);
      const load=Math.min(wheel.suspensionForce,wheel.maxSuspensionForce), health=this.health[i];
      const casterScrub=this.selection.wheels==='casters'
        ? .0044*Math.min(5,Math.max(0,Math.abs(longitudinal)-7))**2:0;
      const resistance=health===0?.29:this.tire.roll+(1-health)*.22+casterScrub;
      const grip=this.tire.grip*this.ride.grip*(.44+.56*health);
      const sliding=this.selection.ride==='tub'&&Math.abs(lateral)>1.4?.77:1;
      const slip=i%2===0?2.8:3.65;
      const roll=-Math.sign(longitudinal)*Math.min(load*resistance,Math.abs(longitudinal)*b.mass/(4*dt));
      const camber=this.melons?b.vectorToWorldFrame(worldUp).dot(right):0;
      const side=clamp(-lateral*b.mass*slip+camber*load*.10,-load*grip*sliding,load*grip*sliding);
      const force=forward.scale(roll);
      force.addScaledVector(side,right,force);
      b.applyImpulse(force.scale(dt),offset);
      if(surface?.mass>=3){
        const reaction=force.scale(-dt);
        reaction.addScaledVector(-load*dt,normal,reaction);
        surface.applyImpulse(reaction,point.vsub(surface.position));
      }
      this.slide[i]=Math.abs(lateral);
      if(this.controls&&this.selection.wheels==='melons'&&health) {
        this.setHealth(i,health-dt*Math.abs(longitudinal)*((i===0?.00051:.000067)+.000024*this.slide[i]));
      }
    }
  }
  applyAerodynamics() {
    const {boost,time}=this.controls;
    const b=this.body;
    const speed=b.velocity.length();
    b.force.addScaledVector(-.6*this.drag*speed,b.velocity,b.force);
    const forward=b.vectorToWorldFrame(localForward);
    const along=b.velocity.dot(forward);
    const aero=worldUp.clone();
    if(speed>.2)aero.addScaledVector(-b.velocity.y/(speed*speed),b.velocity,aero);
    aero.scale(.6*this.top.lift*Math.max(0,along)**2,aero);
    if(this.top===tops.umbrella)aero.x+=.047*(5+Math.max(0,along)**2)*Math.sin(time*1.9);
    b.applyForce(aero,b.vectorToWorldFrame(new C.Vec3(...this.top.center).vsub(this.center)));
    const powered=this.engine.thrust+(boost>0?this.engine.boost:0);
    if(powered) {
      const direction=forward.scale(powered);
      if(boost>0&&this.engine===engines.extinguisher)direction.x+=powered*.19*Math.sin(time*19);
      b.applyForce(direction,b.vectorToWorldFrame(new C.Vec3(...this.engine.center).vsub(this.center)));
    }
    b.torque.y-=b.inertia.y*b.angularVelocity.y*.85;
  }
  dispose() {
    this.world.removeEventListener('preStep',this.onStep);
    this.world.removeBody(this.body);
  }
}
