import { batch } from './render.js';

const houseStyles=[
  {brick:'#ead4bf',roof:'#827774',height:3.39,width:8.1,depth:5.1,bays:2},
  {brick:'#f2d1be',roof:'#665b60',height:3.88,width:7.7,depth:5.3,bays:3},
  {brick:'#dfc5b1',roof:'#786969',height:3.27,width:8.35,depth:5.5,bays:2},
  {brick:'#eed6ca',roof:'#605962',height:3.61,width:7.45,depth:4.8,bays:1}
];
const carColors=['#ce352e','#d7d9d3','#547895','#e8b24e'];
const pennantColors=['#fa5340','#ffda66','#63cdd2'];
const rail = '#594332';

export function dress(hill,parent,start,stage,rand,physics=null) {
  const items=new Map(), parkedCars=[];
  function add(kind,color,texture,position,scale,rotation=0,mode=0) {
    const key=[kind,texture,mode].join('/');
    if(!items.has(key)) items.set(key,{kind,texture,mode,instances:[]});
    items.get(key).instances.push([position,scale,rotation,color]);
  }
  function lamp(x,y,s,side,night=false) {
    add('box','#424b4e','',[x,y+1.96,-s],[.12,3.92,.12]);
    add('box','#424b4e','',[x-side*.37,y+3.88,-s],[.82,.09,.10]);
    add('box','#e4cb8a','',[x-side*.76,y+3.83,-s],[.28,.14,.27],0,night?3:0);
  }
  function car(x,y,s,side,tone) {
    parkedCars.push([[x,y+.49,-s],[1.56,.48,3.11]],[[x,y+.86,-s-.20],[1.28,.39,1.52]]);
    add('box',tone,'enamel',[x,y+.49,-s],[1.56,.48,3.11]);
    for(const side of [-1,1])add('plane','#fff','car_side-cut',[x+side*.799,y+.6,-s],[3.22,1.14,1],side*Math.PI/2);
    add('box','#304f62','',[x,y+.86,-s-.20],[1.28,.39,1.52]);
    add('box',tone,'',[x,y+1.05,-s-.20],[1.29,.08,1.38]);
    for(const end of [-1,1]) {
      add('box','#93968b','',[x,y+.32,-s+end*1.59],[1.48,.09,.10]);
      for(const edge of [-1,1]) {
        add('wheel','#302e30','',[x+edge*.77,y+.27,-s+end*.97],[.57,.19,.57],[0,0,Math.PI/2]);
        add('box',end*side===1?'#f9edba':'#a92e35','',[x+edge*.57,y+.53,-s+end*1.556],[.30,.14,.05]);
      }
    }
  }
  function house(s,side,model) {
    const {brick,roof,height,width,depth,bays}=model;
    const center=hill.center(s);
    const x=center+side*(9.12+depth/2);
    const y=hill.ground(x,s);
    add('box',brick,'card_brick',[x,y+height*.5,-s],[depth,height,width]);
    add('gable',roof,'card_tile',[x,y+height,-s],[depth+.52,1.06,width+.42]);
    add('box',brick,'card_brick',[x+side*.46,y+height+1.14,-s+width*.24],[.58,1.92,.74]);
    add('box','#504340','card_tile',[x+side*.46,y+height+2.08,-s+width*.24],[.66,.15,.82]);
    const wall=x-side*depth*.5;
    add('box','#d7cbb2','enamel',[wall-side*.06,y+height-.035,-s],[.12,.115,width+.4]);
    for(const z of [-width*.26,width*.26]){
      const bay=wall-side*.20;
      add('box','#e5dfce','enamel',[bay,y+1.43,-s+z],[.43,1.43,1.78]);
      add('box','#ffffff','card_window',[bay-side*.223,y+1.55,-s+z],[.023,1.11,1.48]);
      for(let j=0;j<bays+1;j++){
        add('box','#ede9df','enamel',[bay-side*.243,y+1.57,-s+z-.74+j*1.48/bays],[.029,1.16,.057]);
      }
      add('box','#ede9df','enamel',[bay-side*.25,y+1.51,-s+z],[.035,.055,1.54]);
      add('box','#d6cabb','card_brick',[bay,y+2.2,-s+z],[.51,.13,1.86]);
      add('box','#e7dfcf','enamel',[wall-side*.02,y+height*.79,-s+z],[.048,.94,1.38]);
      add('box','#ffffff','card_window',[wall-side*.052,y+height*.79,-s+z],[.025,.76,1.18]);
      add('box','#edebdf','enamel',[wall-side*.064,y+height*.79,-s+z],[.02,.79,.052]);
    }
    add('box','#483e35','planks',[wall-side*.026,y+.96,-s],[.085,1.91,.82]);
  }
  for(const side of [-1,1]) {
    if(stage===0) {
      for(let lot=0;lot<5;lot++) {
        const s=start+5+lot*9.6, center=hill.center(s), y=hill.slope(s);
        const styleIndex=Math.floor(rand()*houseStyles.length);
        house(s,side,houseStyles[(styleIndex+lot)%houseStyles.length]);
        const edge=center+side*(lot%2?8.2:7.4);
        if(lot%2===0) car(edge,hill.ground(edge,s+1.2),s+1.2,side,carColors[Math.floor(rand()*carColors.length)]);
        if(lot%2===1) lamp(center+side*5.57,y,s,side);
        const hedgeX=center+side*7.07;
        const hedgeY=hill.ground(hedgeX,s);
        for(let n=0;n<5;n++){
          add('hedge','#adbf72','card_hedge',[hedgeX+Math.sin(n*3)*.15,hedgeY+.58+n%2*.08,-s-3.3+n*1.45],[1.34,1.29,1.68]);
        }
        if(lot%2===1){
          const binX=center+side*6.63;
          if(physics)physics.obstacle(parent,'bin',binX,s+1.3);
        }
        for(let n=0;n<4;n++){
          const at=s+(n-1.5)*1.31;
          const bx=hill.center(at)+side*5.72;
          if(physics&&(n===1||(n===3&&lot%2===0)))physics.obstacle(parent,'hay',bx,at);
        }
        if(lot%2===0){
          const tree=hill.center(s)+side*8.1;
          const ground=hill.ground(tree,s);
          add('wheel','#766044','planks',[tree,ground+1.27,-s],[.3,2.51,.31]);
          for(const [dx,dy,dz,r] of [[0,2.92,0,2.3],[-.92,2.6,.20,1.32],[.90,2.74,.32,1.48],[0,3.61,-.23,1.49],[-.52,3.46,.51,1.30],[.53,3.35,.71,1.34],[.27,2.49,-.67,1.43],[-.74,2.88,-.58,1.23],[.04,2.44,.71,1.20]]){
            add('foliage','#9eb45e','card_tree',[tree+dx,ground+dy,-s+dz],[r,r*.91,r]);
          }
        }
      }
      for(let d=.75;d<48;d+=1.5){
        const s=start+d;
        const x=hill.center(s)+side*5.27;
        const yaw=-Math.atan2(hill.center(s+1)-hill.center(s-1),2);
        if(physics)physics.obstacle(parent,'edgeHay',x,s,false,0,yaw);
        else add('box','#fff','card_straw',[x,hill.ground(x,s)+.39,-s],[.64,.78,1.47],yaw);
      }
      for(let d=2;d<48;d+=3.1){
        const s=start+d, closer=side>0&&Math.floor(d/3.1)%5<3;
        const x=hill.center(s)+side*(closer?5.75:6.1), y=hill.ground(x,s);
        const index=(Math.floor(d/3.1)+Math.floor(start/48)+Number(side>0)+4)%4;
        const scale=closer?1.78:1.12;
        const width=[1.45,1.38,1.43,1.11][index]*scale, height=[1.77,1.51,1.47,1.36][index]*scale;
        add('box','#9b7653','planks',[x+side*.025,y+.61,-s],[.046,1.22,.064]);
        add('plane','#fff','card_fan_'+index+'-cut',[x,y+.45+height*.5,-s],[width,height,1],-side*1.88,4);
      }
    } else if(stage===1) {
      for(let d=4;d<48;d+=8) {
        const s=start+d, x=hill.center(s), y=hill.slope(s);
        const baleX=x+side*(6+rand()*2.8);
        rand();
        physics?.obstacle(parent,'hay',baleX,s);
        if(d%16===4)physics?.obstacle(parent,'hay',baleX,s,false,1.02);
        for(let track=0;track<9;track++) {
          const xx=x+side*(10+track*2.48);
          add('box','#82936d','crops',[xx,hill.ground(xx,s)+.034,-s],[.43,.064,8.3],[.131,0,0]);
        }
      }
      const s=start+(side===1?14:36), x=hill.center(s)+side*15, y=hill.ground(x,s);
      add('box','#a9a79c','barn_wood',[x,y+2.8,-s],[7.6,5.6,7.4]);
      add('gable','#534e50','roof',[x,y+5.55,-s],[8.2,2.35,8.1]);
      add('box','#a9a698','barn_wood',[x-side*3.83,y+1.48,-s],[.12,2.9,3.7]);
      if(side===1) {
        const sx=x+6.7, sy=hill.ground(sx,s+4);
        add('wheel','#b0bfc5','silo_metal',[sx,sy+3.6,-s-4],[2.8,7.2,2.8]);
        add('cone','#7f8f90','silo_metal',[sx,sy+7.86,-s-4],[3.04,1.62,3.04]);
      }
      for(let n=0;n<3;n++) {
        const at=start+9+n*9;
        const xx=hill.center(at)+side*(8+rand()*2.7), yy=hill.ground(xx,at)+.71;
        add('ball','#322b2b','',[xx,yy,-at],[.28,.21,.47],n);
        add('ball','#2b292b','',[xx,yy+.12,-at-.17],[.17,.17,.19]);
      }
    } else {
      for(let d=3;d<48;d+=8) {
        const s=start+d, x=hill.center(s)+side*4.23, y=hill.slope(s);
        lamp(x,y,s,side,true);
        if((d/8|0)%2===0) {
          for(let n=1;n<5;n++) {
            const ss=s+1.52*n, xx=hill.center(ss)+side*4.33;
            add('plane',pennantColors[n%3],'bunting-cut',[xx,y+2.97-.29*Math.sin(Math.PI*n/5),-ss],[.58,.5,.58],Math.PI/2);
          }
        } else {
          const xx=x+side*1.38;
          add('box','#bea27b','planks',[xx,y-.11,-s],[2.7,.25,3.81]);
          physics?.obstacle(parent,'stall',xx,s);
          physics?.obstacle(parent,'crate',xx,s+2.3);
          add('box',rail,'pier_rail',[xx,y-1.95,-s],[.23,3.81,.23]);
        }
      }
    }
  }
  physics?.staticBoxes(parent,parkedCars);
  for(const {kind,texture,mode,instances} of items.values()) {
    batch(parent,kind,'#fff',texture,instances,mode);
  }
}
