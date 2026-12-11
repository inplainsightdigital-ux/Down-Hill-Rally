import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from 'three';

export const scene = new T.Scene();
export const camera = new T.PerspectiveCamera(59, 9/16, 0.15, 240);
export const renderer = new T.WebGLRenderer({ alpha: false, antialias: false, powerPreference: 'high-performance' });
document.querySelector('#view').append(renderer.domElement);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const sun=new T.DirectionalLight(0xfff1dc,2.35);
sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.5,far:38});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias=.025;
sun.shadow.bias=-.0003;
sun.shadow.intensity=.72;
scene.add(sun,sun.target,new T.HemisphereLight(0xbfd5ff,0x807259,1.65));
export function focusSun(position){
  sun.target.position.copy(position);
  sun.position.copy(position).add(sunOffset);
}
const sunOffset=new T.Vector3(-9,19,6);
focusSun(new T.Vector3());
export let drawCalls = 0;
let width=0,height=0,pixelRatio=0;
const desktop=matchMedia('(pointer: fine)').matches;
const frameTarget=new T.WebGLRenderTarget(1,1,{samples:4,resolveDepthBuffer:false});
const screen=new T.Scene(), screenCamera=new T.OrthographicCamera(-1,1,1,-1,0,2);
screenCamera.position.z=1;
screen.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({
  map:frameTarget.texture,depthTest:false,depthWrite:false,toneMapped:false
})));
let budget=2, slowFrames=0, lastPaint=0;
function checkPixelBudget(){
  const now=performance.now(), dt=now-lastPaint;
  lastPaint=now;
  if(dt>0&&dt<95)slowFrames=dt>19?slowFrames+1:Math.max(0,slowFrames-2);
  if(slowFrames>=30){budget=Math.max(desktop?1.5:1,budget-.25);slowFrames=0;}
}
function resize(){
  const box=renderer.domElement;
  const dpr=Math.min(Math.max(window.devicePixelRatio||1,desktop?1.5:1),budget);
  if(!box.clientWidth||!box.clientHeight)return;
  if(width===box.clientWidth&&height===box.clientHeight&&pixelRatio===dpr)return;
  width=box.clientWidth;
  height=box.clientHeight;
  pixelRatio=dpr;
  renderer.setPixelRatio(dpr);
  renderer.setSize(width,height,false);
  frameTarget.setSize(Math.floor(width*dpr),Math.floor(height*dpr));
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
}
for(const event of ['resize','fullscreenchange','orientationchange'])addEventListener(event,resize);
const thumbTarget=new T.WebGLRenderTarget(128,96);
const thumbCamera=new T.OrthographicCamera(-1.2,1.2,.9,-.9,.1,15);
thumbCamera.position.set(2.5,1.6,3);
thumbCamera.lookAt(0,0,0);
const thumbPixels=new Uint8Array(128*96*4);
const thumbArt=new ImageData(128,96);
export function renderThumb(subject,canvases){
  renderer.setClearColor(0,0);
  renderer.setRenderTarget(thumbTarget);
  renderer.render(subject,thumbCamera);
  renderer.readRenderTargetPixels(thumbTarget,0,0,128,96,thumbPixels);
  renderer.setRenderTarget(null);
  renderer.setClearColor(0,1);
  for(let y=0;y<96;y++)thumbArt.data.set(thumbPixels.subarray(y*512,(y+1)*512),(95-y)*512);
  for(const canvas of canvases)canvas.getContext('2d').putImageData(thumbArt,0,0);
}
export function renderSize(){
  const box=renderer.domElement;
  return {width:box.width,height:box.height,canvasWidth:box.clientWidth,canvasHeight:box.clientHeight,samples:frameTarget.samples,pixelRatio};
}
export function render() {
  checkPixelBudget();
  resize();
  renderer.setRenderTarget(frameTarget);
  renderer.render(scene,camera);
  drawCalls=renderer.info.render.calls;
  renderer.setRenderTarget(null);
  renderer.render(screen,screenCamera);

}
const loader = new T.TextureLoader();
const textures = new Map();
const textureLoads = [];
export const readyTextures = () => Promise.all(textureLoads);
const tiling = new Set('road road_dust grass lane dirt planks water roof crops pier_rail card_brick card_tile card_hedge card_tree card_straw card_road sea_normal'.split(' '));
function texture(name) {
  if (!TEXTURES[name]) return null;
  if (textures.has(name)) return textures.get(name);
  let map;
  textureLoads.push(new Promise((resolve,reject)=>{
    map=loader.load(TEXTURES[name],resolve,undefined,reject);
  }));
  map.colorSpace = name==='sea_normal'?T.NoColorSpace:T.SRGBColorSpace;
  map.generateMipmaps=true;
  const enamel=name==='card_enamel'||name==='card_rim';
  map.magFilter = enamel?T.NearestFilter:T.LinearFilter;
  map.minFilter = enamel?T.NearestMipmapLinearFilter:T.LinearMipmapLinearFilter;
  map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  map.wrapS = map.wrapT = tiling.has(name)?T.RepeatWrapping:T.ClampToEdgeWrapping;
  textures.set(name, map);
  return map;
}
export const atmosphere = {
  fog: { value: new T.Color('#a4c4a6') }, range: { value: new T.Vector2(21, 92) },
  fanPass: { value: -999 }, fanStrike: { value: new T.Vector2(-999,-999) }, time: { value: 0 }, dusk: { value: 0 }, tint: { value: 0 }, doorLight: { value: 0 }, garageLight: { value: 0 }
};
const materials = new Map();
export function mat(color, name = '', mode = 0, ghost = false) {
  const key = [color, name, mode, ghost].join('/');
  if (materials.has(key)) return materials.get(key);
  const map = mode===2?null:texture(name);
  const result = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    lights: true,
    defines: { HAS_MAP: map ? 1 : 0, ROAD: name==='road_dust'?1:0, GRASS: name==='grass'||name==='hedge'?1:0, BRICK: name==='card_brick'?1:0, MELON: name==='watermelon'?1:0, ENAMEL: name==='card_rim'?2:name==='card_enamel'?1:0, FEATHERS: name==='pigeon_feathers'?1:0, HAY: name==='hay'?1:0, MODE: mode, GHOST: ghost ? 1 : 0 },
    uniforms: {
      seaNormal:{value:mode===2?texture('sea_normal'):null},seaSky:{value:mode===2?texture('card_sky'):null},
      ...T.UniformsUtils.clone(T.UniformsLib.lights), ...atmosphere, base: { value: new T.Color(color) }, map: { value: map },
      detail: {value: name==='road_dust'?texture('card_road'):mode===4?texture('cardboard'):null},
      treadPlane:{value:new T.Vector4(0,1,0,-10000)},coverage: { value: 1 }, cut: { value: name.endsWith('-cut') ? .5 : 0 }
    },
    vertexShader: `#include <common>
      #include <shadowmap_pars_vertex>
      uniform float time,doorLight,garageLight,fanPass;
      uniform vec2 fanStrike;
      uniform vec4 treadPlane;
      varying vec3 affine;varying vec3 light,lampColor,surfacePoint,surfaceNormal;varying float depth;
      #if MODE == 6
      attribute float puffAlpha;
      varying float puffOpacity;
      #endif
      void main(){
        vec3 q=position;
        #if MODE == 6
        puffOpacity=puffAlpha;
        #endif
        #if MODE == 4
        float nearby=1.-smoothstep(1.,10.,abs(fanPass-instanceMatrix[3].z));
        float strike=(1.-smoothstep(.0,4.,abs(fanStrike.x-instanceMatrix[3].z)))*clamp(1.-(time-fanStrike.y)*2.5,0.,1.);
        q.x+=max(0.,position.y+.45)*sin(time*8.+instanceMatrix[3].z)*(.018+nearby*.11+strike*.27);
        #endif
        #if MODE == 2
        q.y+=sin(q.x*.44+time)*.012+cos(q.z*.6-time)*.008;
        #endif
        vec4 local=vec4(q,1.);
        vec3 n=normal;
        #ifdef USE_INSTANCING
        local=instanceMatrix*local;
        n=mat3(instanceMatrix)*n;
        #endif
        vec4 worldPosition=modelMatrix*local;
        #if MELON
        worldPosition.xyz+=treadPlane.xyz*max(0.,treadPlane.w-dot(worldPosition.xyz,treadPlane.xyz));
        #endif
        vec4 mv=viewMatrix*worldPosition;
        vec4 clip=projectionMatrix*mv;
        gl_Position=clip;
        affine=vec3(uv,1.);
        vec3 transformedNormal=normalize(mat3(viewMatrix)*mat3(modelMatrix)*n);
        #include <shadowmap_vertex>
        vec3 worldNormal=normalize(mat3(modelMatrix)*n);
        surfacePoint=worldPosition.xyz;
        surfaceNormal=worldNormal;
        float sun=max(0.,dot(worldNormal,normalize(vec3(-.48,.81,.31))));
        float daylight=doorLight*smoothstep(-4.,4.,(modelMatrix*local).z);
        light=(.86+.16*worldNormal.y+.45*sun+daylight*.7)*color + garageLight*vec3(.62,.49,.31);
        lampColor=vec3(1.);
        #ifdef USE_INSTANCING_COLOR
        lampColor=instanceColor;
        light*=instanceColor;
        #endif
        depth=-mv.z;
      }`,
    fragmentShader: `#include <common>
      #include <packing>
      #include <shadowmap_pars_fragment>
      uniform bool receiveShadow;
      #include <shadowmask_pars_fragment>
      uniform vec3 base,fog;uniform vec2 range;uniform float time,dusk,tint,cut,coverage;
      uniform sampler2D map,detail,seaNormal,seaSky;
      varying vec3 affine;varying vec3 light,lampColor,surfacePoint,surfaceNormal; varying float depth;
      #if MODE == 6
      varying float puffOpacity;
      #endif
      void main(){
        vec2 v=affine.xy;
        vec4 sampleColor=vec4(1.);
        #if HAS_MAP == 1
        #if BRICK
        vec2 brickPoint=vec2(abs(surfaceNormal.x)>.5?surfacePoint.z:surfacePoint.x,surfacePoint.y);
        sampleColor=texture2D(map,brickPoint/vec2(1.76,.60));
        #else
        sampleColor=texture2D(map,v);
        #endif
        #endif
        if(sampleColor.a<cut)discard;
        #if ROAD
        sampleColor.rgb=mix(sampleColor.rgb,texture2D(detail,v*1.45).rgb,.63)+vec3(mix(.043,.017,dusk));
        #endif
        #if GRASS
        sampleColor.rgb*=vec3(.79,.76,.57);
        #endif
        #if HAY
        sampleColor.rgb=mix(vec3(.67,.56,.32),vec3(.79,.70,.47),sampleColor.g);
        #endif
        #if FEATHERS
        sampleColor.rgb=sampleColor.rgb*.68+vec3(.105,.112,.135);
        #endif
        #if MELON
        #endif
        #if MODE == 4
        if(!gl_FrontFacing)sampleColor.rgb=mix(sampleColor.rgb,texture2D(detail,v).rgb,.80);
        #endif
        #if MODE == 1
        vec3 dayColor=sampleColor.rgb;
        #if HAS_MAP == 0
        dayColor=vec3(.25,.52,.81);
        #endif
        vec3 c=mix(dayColor,dayColor*vec3(.53,.63,.86),dusk*.42);
        #elif MODE == 2
        vec2 world=surfacePoint.xz;
        vec2 warp=vec2(sin(world.y*.171+world.x*.058),cos(world.x*.124-world.y*.083));
        vec2 swellUv=world*.091+warp*.32+vec2(.031,-.024)*time;
        vec2 chopUv=mat2(.81,-.586,.586,.81)*world*.219-warp*.47+vec2(-.058,.038)*time;
        vec2 swell=texture2D(seaNormal,swellUv).rg*2.-1.;
        vec2 chop=texture2D(seaNormal,chopUv).rg*2.-1.;
        float haze=smoothstep(46.,138.,depth);
        vec2 gradient=(.33*swell+.22*chop)*(1.-.87*haze);
        vec3 normal=normalize(vec3(gradient.x,1.,gradient.y));
        vec3 viewer=normalize(cameraPosition-surfacePoint);
        vec3 ray=reflect(-viewer,normal);
        vec2 reflectedUv=vec2(fract(atan(ray.z,-ray.x)/6.283185+1.),1.-acos(clamp(ray.y,-1.,1.))/3.141593);
        vec3 reflection=texture2D(seaSky,reflectedUv).rgb;
        float fresnel=.07+.74*pow(1.-max(0.,dot(viewer,normal)),4.);
        vec3 c=mix(vec3(.008,.073,.139),reflection*vec3(.79,.92,1.),fresnel);
        float mirror=max(0.,dot(ray,normalize(vec3(-.48,.81,.31))));
        c+=vec3(.92,.82,.57)*(.14*pow(mirror,15.)+.48*pow(mirror,94.))*(1.-haze);
        vec3 horizon=-viewer;
        vec2 horizonUv=vec2(fract(atan(horizon.z,-horizon.x)/6.283185+1.),1.-acos(clamp(horizon.y,-1.,1.))/3.141593);
        vec3 skyEdge=texture2D(seaSky,horizonUv).rgb;
        skyEdge=mix(skyEdge,skyEdge*vec3(.53,.63,.86),dusk*.42);
        c=mix(c,skyEdge,haze);
        #else
        vec3 shade=sampleColor.rgb*base*light*(1.-dusk*.29)*mix(.58,1.,getShadowMask());
        #if ENAMEL > 0
        vec3 halfDirection=normalize(normalize(cameraPosition-surfacePoint)+normalize(vec3(-.48,.81,.31)));
        float gleam=pow(max(0.,dot(normalize(surfaceNormal),halfDirection)),ENAMEL==2?43.:72.);
        float oxide=smoothstep(.055,.21,sampleColor.r-sampleColor.g);
        shade=shade*.92+vec3(.051)*(1.-oxide)+gleam*vec3(.56,.61,.65)*(1.-.64*dusk)*(1.-.88*oxide);
        #endif
        #if MODE == 3
        shade=mix(shade*.33,base*lampColor*1.75,dusk);
        #endif
        vec3 c=mix(shade,fog,clamp((depth-range.x)/(range.y-range.x),0.,1.));
        #endif
        gl_FragColor=vec4(mix(c,c*vec3(.71,.78,1.4)+vec3(.02,.005,.05),tint),coverage);
        #if GHOST == 1
        gl_FragColor.a*=.48;
        #endif
        #if MODE == 5
        gl_FragColor=vec4(.045,.043,.058,.42*(1.-smoothstep(.21,.50,length(v-.5))));
        #endif
        #if MODE == 6
        vec2 dustUv=v-vec2(.5);
        float grit=sin(v.x*35.+v.y*19.)*cos(v.y*28.-v.x*17.);
        float density=1.-smoothstep(.08,.49,length(dustUv)+grit*.029);
        gl_FragColor=vec4(lampColor,.50*density*density*puffOpacity);
        #endif
        #if MODE == 7
        vec2 d=v-.5;
        float radial=length(d+vec2(sin(time*1.3+d.y*21.),cos(time+d.x*23.))*.036);
        float band=sin(radial*58.-time*4.0);
        float foam=smoothstep(.58,.97,band)*smoothstep(.070,.19,radial)*(1.-smoothstep(.27,.50,radial));
        gl_FragColor=vec4(.69,.85,.92,foam*(1.-smoothstep(23.,70.,depth))*.78);
        #endif
        #include <colorspace_fragment>
      }`
  });
  if(ghost){result.transparent=true;result.depthWrite=false;}
  if(mode===6||mode===7){result.transparent=true;result.depthWrite=false;}
  if(mode===5){
    result.transparent=true;
    result.depthWrite=false;
    result.polygonOffset=true;
    result.polygonOffsetFactor=-1;
  }
  materials.set(key, result);
  return result;
}
export function painted(geometry) {
  if (!geometry.attributes.color) {
    const p = geometry.attributes.position;
    geometry.computeBoundingBox();
    const min = geometry.boundingBox.min.y;
    const span = geometry.boundingBox.max.y - min || 1;
    const colors = [];
    for (let i = 0; i < p.count; i++) {
      const shade = .79 + .21 * (p.getY(i) - min) / span;
      colors.push(shade, shade, shade);
    }
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  }
  return geometry;
}
const geometries = new Map();
function foliage(){
  const leaf=new T.IcosahedronGeometry(.5,1);
  const positions=leaf.attributes.position;
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    const edge=1+.08*Math.cos(x*57+y*39+z*71);
    positions.setXYZ(i,x*edge,y*edge,z*edge);
  }
  leaf.computeVertexNormals();
  return leaf;
}
function clippedHedge(){
  const hedge=new T.BoxGeometry(1,1,1,5,4,6);
  const p=hedge.attributes.position;
  const v=new T.Vector3(), core=new T.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    core.copy(v).clampScalar(-.385,.385);
    v.sub(core).normalize().multiplyScalar(.115).add(core);
    p.setXYZ(i,v.x,v.y,v.z);
  }
  hedge.computeVertexNormals();
  return hedge;
}
function gable() {
  const roof=new T.CylinderGeometry(.57735,.57735,1,3,1,false,Math.PI/3);
  roof.rotateX(Math.PI/2);
  roof.translate(0,.288675,0);
  roof.scale(1,1.1547,1);
  return roof;
}
function flag() {
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([-.5,.5,0,.5,.5,0,0,-.5,0],3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,.5,0],2));
  geometry.computeVertexNormals();
  return geometry;
}
export function geo(kind) {
  if (!geometries.has(kind)) {
    const constructors = {
      gable, flag, foliage, hedge:clippedHedge, box: () => new T.BoxGeometry(), 'blower-shell':()=>new RoundedBoxGeometry(1,1,1,4,.075), melon:()=>new T.SphereGeometry(.5,48,24), 'tube':()=>new T.CylinderGeometry(.5,.5,1,32), plane: () => new T.PlaneGeometry(),
      ball: () => new T.SphereGeometry(.5, 9, 6),
      bird: () => new T.SphereGeometry(.5, 17, 12),
      'ball-flat': () => {
        const smooth=new T.SphereGeometry(.5,10,6);
        const faceted=smooth.toNonIndexed();
        smooth.dispose();
        faceted.computeVertexNormals();
        return faceted;
      },
      wheel: () => new T.CylinderGeometry(.5,.5,1,9),
      cone: () => new T.ConeGeometry(.5,1,8), roof: () => new T.CylinderGeometry(.58,.58,1,3)
    };
    geometries.set(kind, painted(constructors[kind]()));
  }
  return geometries.get(kind);
}
export function piece(parent, kind, color, name, xyz, scale, rotation, ghost, mode) {
  const mesh = new T.Mesh(geo(kind), mat(color,name,mode,ghost));
  mesh.position.set(...xyz);
  mesh.scale.set(...scale);
  if (rotation) mesh.rotation.set(...rotation);
  parent.add(mesh);
  return mesh;
}
export function group(parent) {
  const result = new T.Group();
  parent.add(result);
  return result;
}
export function batch(parent, kind, color, name, items, mode=0) {
  if (!items.length) return;
  const mesh = new T.InstancedMesh(geo(kind), mat(color,name,mode), items.length);
  const transform = new T.Object3D();
  const tint = new T.Color();
  items.forEach(([position, scale, yaw = 0, tintColor], i) => {
    transform.position.set(...position);
    transform.scale.set(...scale);
    if(Array.isArray(yaw)) transform.rotation.set(...yaw);
    else transform.rotation.set(0,yaw,0);
    transform.updateMatrix();
    mesh.setMatrixAt(i, transform.matrix);
    if(tintColor) mesh.setColorAt(i,tint.set(tintColor));
  });
  parent.add(mesh);
}
export const sky = new T.Mesh(painted(new T.SphereGeometry(170,64,32)), mat('#fff','card_sky',1));
sky.material.depthWrite = false;
sky.renderOrder = -10;
scene.add(sky);
