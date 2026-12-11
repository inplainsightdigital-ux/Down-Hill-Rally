import * as T from 'three';

const clearance=1.2;
const padded=new T.Box3(), ray=new T.Ray(), hit=new T.Vector3(), vector=new T.Vector3();
const intended=new T.Vector3(), candidate=new T.Vector3(), chosen=new T.Vector3();
const yAxis=new T.Vector3(0,1,0);
const boxes=new WeakMap(), faded=new Map();

function bounds(mesh){
  if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
  let box=boxes.get(mesh);
  if(!box){box=new T.Box3();boxes.set(mesh,box);}
  return box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
}

export function clearCameraFade(){
  for(const [mesh,{material,clone}] of faded){mesh.material=material;clone.dispose();}
  faded.clear();
}

function fadeMesh(mesh,alpha){
  if(Array.isArray(mesh.material))return;
  const material=mesh.material, clone=material.clone();
  clone.transparent=true;
  clone.depthWrite=false;
  clone.opacity=alpha;
  if(material.uniforms?.coverage)clone.uniforms={...material.uniforms,
    coverage:{value:material.uniforms.coverage.value*alpha}};
  mesh.material=clone;
  faded.set(mesh,{material,clone});
}

export function protectCrashView(camera,focus,cart,hill,particles,audit){
  clearCameraFade();
  const solids=[], airborne=[];
  const collect=(root,flying=false)=>{
    root.updateWorldMatrix(true,true);
    root.traverseVisible(mesh=>{
      if(!mesh.isMesh||mesh.isSkinnedMesh)return;
      solids.push(bounds(mesh));
      if(flying)airborne.push(mesh);
    });
  };
  collect(cart.root);
  if(cart.detached)collect(cart.parts.top,true);
  for(const body of cart.ragdoll?.segments??cart.bodies){
    if(!body.world)continue;
    const p=vector.copy(body.position);
    // The animated skin is bounded by its moving joint envelopes.
    const envelope=cart.ragdoll?.envelope??.37;
    solids.push(new T.Box3(p.clone().addScalar(-envelope),p.clone().addScalar(envelope)));
  }
  const distance=point=>solids.reduce((closest,box)=>Math.min(closest,box.distanceToPoint(point)),Infinity);
  intended.copy(camera.position).sub(focus);
  let score=Infinity;
  const offset=Math.atan2(intended.x,intended.z), length=Math.max(2.45,intended.length());
  for(const turn of [0,.48,-.48,.95,-.95,1.55,-1.55,Math.PI]){
    const direction=vector.set(0,0,1).applyAxisAngle(yAxis,offset+turn);
    for(const elevation of [intended.y,1.65,2.7]){
      candidate.copy(focus).addScaledVector(direction,length);
      candidate.y=Math.max(focus.y+elevation,hill.ground(candidate.x,-candidate.z)+.67);
      const reach=candidate.distanceTo(focus);
      ray.set(focus,candidate.sub(focus).normalize());
      let limit=reach;
      for(const box of solids){
        padded.copy(box).expandByScalar(clearance+.015);
        if(!padded.containsPoint(focus)&&ray.intersectBox(padded,hit)){
          const approach=hit.distanceTo(focus);
          if(approach<limit)limit=approach-.025;
        }
      }
      if(limit<1.35)continue;
      ray.at(limit,candidate);
      if(candidate.y<hill.ground(candidate.x,-candidate.z)+.55||distance(candidate)<clearance)continue;
      const change=candidate.distanceToSquared(camera.position);
      if(change<score){chosen.copy(candidate);score=change;}
    }
    if(score<.025)break;
  }
  if(!Number.isFinite(score)){
    chosen.copy(focus);
    for(const box of solids)chosen.y=Math.max(chosen.y,box.max.y+clearance+.025);
    chosen.y=Math.max(chosen.y,hill.ground(chosen.x,-chosen.z)+clearance);
    chosen.z-=.08;
  }
  camera.position.copy(chosen);
  camera.lookAt(focus);
  const separation=distance(chosen);
  if(audit){
    audit.frames++;
    audit.minimum=Math.min(audit.minimum,separation);
    if(separation<.001)audit.inside++;
  }
  // Small launched pieces retain a near-lens fade even after the solid-part cast.
  for(const particle of particles){
    if(particle.mesh&&particle.mesh.position.distanceToSquared(chosen)<1)airborne.push(particle.mesh);
  }
  for(const mesh of airborne){
    mesh.updateWorldMatrix(true,false);
    const delta=bounds(mesh).distanceToPoint(chosen);
    if(delta<.5)fadeMesh(mesh,T.MathUtils.smoothstep(delta,0,.5));
  }
}
