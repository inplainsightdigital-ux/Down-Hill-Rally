export const copy=window.COPY.cbt;
const chrome=window.COPY.chrome;
const byId=id=>document.getElementById(id);
const overlay=byId('overlay');
const phone=byId('phone');
const feed=byId('comments');
const tray=byId('tray');
const eventBox=byId('event');
const hud=byId('hud');
const alertBox=byId('giftAlert');
const cam=byId('cam');
const palette=['#eb6c82','#d79939','#65a77b','#9c7de5','#53abbd'];
const pixelColors={rose:'#fe5879',doughnut:'#e8a263',galaxy:'#8673ee',cow:'#faf4df',gulls:'#badfec'};
const camFiles={calm:'cam_calm.png',shock:'cam_shock.png',laugh:'cam_laugh.png'};
let voteCards=[], voteChips=[], countdown, pinned, viewer, phase, giftEnd=0, currentClock=0;
let hudLast='', progressDot;
let picker, modeTiles, tag, chatTag, giftToggle, giftTray, mode='demo', picking=false;
const giftButtons=new Map(), cooldownUntil=new Map();
const thumbs=new Map();
const iconPaths={
  left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7', play:'M8 5l12 7-12 7z',
  time:'M12 8v5l3 2 M9 2h6 M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  boost:'M13 2L5 14h6l-1 8 9-12h-6z',crashes:'M5 9l4-4a4 4 0 0 1 6 0l4 4a4 4 0 0 1 0 6l-4 4a4 4 0 0 1-6 0l-4-4a4 4 0 0 1 0-6z M9 9l6 6m0-6l-6 6',
  airtime:'M12 19C10 10 5 6 2 5c0 7 3 12 10 14 7-2 10-7 10-14-3 1-8 5-10 14z',
  flips:'M19 9a8 8 0 1 0 1 7 M19 3v6h-6',splash:'M12 2C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-13z',
  distance:'M3 19h18 M5 15v4m5-7v7m5-11v11m5-15v15',
  gifts:'M3 9h18v5H3zm2 5v7h14v-7 M12 9v12m0-12C2 10 5 0 12 9c7-9 10 1 0 0',
  keyboard:'M2 6h20v13H2z M5 10h2m3 0h2m3 0h2m2 0h1M5 14h2m3 0h8',
  thumb:'M8 12V5a2 2 0 0 1 4 0v6l2-1 4 2 2 3-3 6H8l-4-6a2 2 0 0 1 3-2l1 1',
  phone:'M6 2h12v20H6z M9 5h6m-4 14h2',
  full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5'
};
function icon(parent,id){
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(ns,'path');path.setAttribute('d',iconPaths[id]);
  svg.append(path);parent.append(svg);
}
async function fullscreen(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await phone.requestFullscreen();
  }catch{}
}
function thumb(parent,id){
  const canvas=element('canvas','partThumb',undefined,parent);
  canvas.width=128;canvas.height=96;
  if(!thumbs.has(id))thumbs.set(id,new Set());
  thumbs.get(id).add(canvas);
  return canvas;
}
function pickAvatar(handle){
  const slug=handle.replace(/^@/,'').split(/[_.]/)[0].replace('k4reem','kareem').replace(/\d+$/,'');
  const names=['nouf','kareem','lolo','saeed','mimi','hamoodi','yasmeen','dad','fatma','ghost','rami','dana'];
  const fallback=names[[...handle].reduce((sum,c)=>sum+c.charCodeAt(0),0)%names.length];
  return TEXTURES['av_'+(names.includes(slug)?slug:fallback)+'-cut'];
}
function element(tag,cls,text,parent) {
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!==undefined)node.textContent=text;
  if(parent)parent.append(node);
  return node;
}
function button(text,cls,parent,action,label) {
  const node=element('button',cls,text,parent);
  node.type='button';
  if(label)node.setAttribute('aria-label',label);
  node.addEventListener('click',action);
  return node;
}
// Every media address carries the build key, so a redeploy never serves a stale picture from the edge cache.
const media=name=>'media/'+name+(window.CBT_BUILD?'?v='+window.CBT_BUILD:'');
function avatar(parent,handle) {
  const color=palette[[...handle].reduce((a,b)=>a+b.charCodeAt(0),0)%palette.length];
  const node=element('i','avatar',undefined,parent);
  node.style.background=color;
  const source=pickAvatar(handle);
  if(source){const image=element('img','',undefined,node);image.alt='';image.src=source;}
  return node;
}
function giftIcon(parent,id) {
  const image=element('img','giftIcon',undefined,parent);
  image.alt='';
  const name='g_'+id+'-cut.png';
  if(CARD_MEDIA.includes(name)) {
    image.src=media(name);
    image.onerror=()=>{image.onerror=null;image.src=pixelGift(id);};
  } else image.src=pixelGift(id);
}
function pixelGift(id) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=16;
  const ctx=canvas.getContext('2d');
  const icons={
    rose:['..xx.xx..','.xxxxxxx.','.xxxxxxx.','..xxxxx..','...xxx...','....x....','....xxx..','....x....'],
    doughnut:['...xxxx..','..xxxxxx.','.xxx..xxx','.xx....xx','.xxx..xxx','..xxxxxx.','...xxxx..'],
    galaxy:['......xx.','....xxx..','..xx.x...','.xx.xxx..','..xxx.xx.','...x.xx..','..xxx....','.xx......'],
    cow:['xx.....xx','.xxxxxxx.','.x.x.x.x.','.xxxxxxx.','..xxxxx..','..x.x.x..'],
    gulls:['x.......x','xx.....xx','.xx...xx.','..xxxxx..','...xxx...','....x....']
  };
  ctx.fillStyle=pixelColors[id];
  icons[id].forEach((row,y)=>[...row].forEach((c,x)=>{if(c==='x')ctx.fillRect(x+3,y+4,1,1);}));
  return canvas.toDataURL();
}
function gifts(parent,onGift) {
  for(const {id,name,does} of copy.gifts) {
    const card=button(undefined,'giftCard',parent,()=>onGift(id));
    giftIcon(card,id);
    const text=element('span','giftCopy',undefined,card);
    element('strong','',name,text);
    element('small','',does,text);
  }
}
function clearOverlay(){overlay.replaceChildren();}
export const ui={
  delayedMelon:false,
  setup(onVote,onGift,boost,restart,choose,switchMode) {
    document.title=copy.title;
    document.addEventListener('pointerdown',e=>{if(e.target!==toggle&&mode!=='demo'&&!picking)sound.engage();},{passive:true});
    const nav=byId('nav');
    const brand=element('div','brand',undefined,nav);
    const mark=element('img','',undefined,brand);
    mark.src=media('arlab-logo-white.png');mark.alt=chrome.brand;
    element('span','',chrome.tag,brand);
    element('p','legal',chrome.legal,document.body);
    const right=element('div','navActions',undefined,nav);
    const toggle=button(chrome.sound_off,'toggle',right,()=>{
      sound.toggle();
      toggle.textContent=sound.enabled?chrome.sound_on:chrome.sound_off;
    });
    sound.onChange=()=>{toggle.textContent=sound.enabled?chrome.sound_on:chrome.sound_off;};
    button(chrome.fullscreen,'toggle',right,fullscreen);
    const header=byId('header');
    element('h1','',copy.title,header);
    element('p','',copy.line,header);
    const how=byId('how');
    element('h2','',copy.how_title,how);
    const list=element('ul','',undefined,how);
    copy.how.forEach(line=>element('li','',line,list));
    element('p','hands',copy.hands_off,how);
    const controls=byId('controls');
    element('h2','',copy.controls_title,controls);
    const keys=element('dl','keys',undefined,controls);
    copy.controls_keys.forEach(([key,action])=>{
      element('dt','',key,keys);
      element('dd','',action,keys);
    });
    element('h2','chatTitle',copy.as_chat_title,controls);
    element('p','',copy.as_chat_line,controls);
    const desktop=element('div','chips',undefined,controls);
    const mobile=byId('mobileVotes');
    for(let i=0;i<3;i++) {
      voteChips.push(button(copy.chat_votes[i],'chip',desktop,()=>onVote(i)));
      voteChips.push(button(copy.chat_votes[i],'chip',mobile,()=>onVote(i)));
    }
    element('h2','giftTitle',copy.gifts_title,controls);
    controls.querySelectorAll('.chatTitle,.chatTitle~*').forEach(node=>node.hidden=true);
    const host=byId('host');
    const hostAvatar=avatar(host,copy.live.host);
    hostAvatar.replaceChildren();
    const avatarImage=element('img','',undefined,hostAvatar);
    avatarImage.alt='';
    avatarImage.onerror=()=>avatarImage.remove();
    if(CARD_MEDIA.includes(camFiles.calm))avatarImage.src=media(camFiles.calm);
    else avatarImage.remove();
    const identity=element('div','identity',undefined,host);
    element('strong','',copy.live.host_name,identity);
    element('small','',copy.live.host,identity);
    const follow=button(copy.live.follow,'follow',host,()=>{follow.classList.toggle('following');});
    const live=byId('live');
    element('strong','badge',copy.live.live,live);
    viewer=element('span','viewer','128',live);
    element('span','close','×',live).setAttribute('aria-hidden','true');
    const side=element('div','sideActions',undefined,phone);
    button(copy.modes.switch,'switchMode',side,switchMode);
    icon(button(undefined,'icon',side,fullscreen,chrome.fullscreen),'full');
    tag=element('span','modeTag',undefined,phone);
    chatTag=element('span','chatTag',undefined,phone);
    avatar(chatTag,copy.live.host);
    element('strong','',copy.modes.you_tag,chatTag);
    picker=element('div','modePicker',undefined,phone);
    const modeCard=element('section','modeCard',undefined,picker);
    element('h2','',copy.modes.title,modeCard);
    const tiles=element('div','modeTiles',undefined,modeCard);
    modeTiles=['streamer','chat','demo'].map(id=>{
      const tile=button(undefined,'modeTile',tiles,()=>choose(id));
      tile.dataset.mode=id;
      const art=element('span','modeArt',undefined,tile);
      if(id==='streamer'){
        const image=element('img','modeCam',undefined,art);image.src=media(camFiles.calm);image.alt='';
        const controls=element('span','modeControls',undefined,art);
        icon(controls,'keyboard');icon(controls,'thumb');
      }else if(id==='chat'){
        const faces=element('span','modeFaces',undefined,art);
        copy.handles.slice(0,9).forEach(handle=>avatar(faces,handle));
        icon(art,'phone');
      }else{
        const image=element('img','modePoster',undefined,art);image.src=media('attract.jpg');image.alt='';
        icon(art,'play');
      }
      element('strong','',copy.modes[id].name,tile);
      element('span','',copy.modes[id].line,tile);
      return tile;
    });
    const bar=byId('bar');
    const form=element('form','commentForm',undefined,bar);
    const input=element('input','commentInput',undefined,form);
    input.placeholder=copy.live.comment_hint;
    input.maxLength=100;
    input.setAttribute('aria-label',copy.live.comment_hint);
    form.addEventListener('submit',e=>{
      e.preventDefault();
      const text=input.value.trim();
      if(/^[123]$/.test(text)&&phase==='vote')onVote(Number(text)-1);
      else if(text&&mode==='chat')this.comment(copy.live.host,text,true);
      input.value='';
      input.blur();
    });
    giftToggle=button('▣','icon giftToggle',bar,()=>{tray.hidden=!tray.hidden;},copy.gifts_send);
    button('↗','icon',bar,async()=>{
      try {
        if(navigator.share)await navigator.share({title:copy.title,url:location.href});
        else if(navigator.clipboard)await navigator.clipboard.writeText(location.href);
      }catch{}
    },'Share');
    for(const emoji of ['😂','😱','🔥','♥'])button(emoji,'icon reaction',bar,()=>this.hearts(3,emoji));
    icon(button(undefined,'touchBoost',phone,boost,copy.controls_touch[1][0]),'boost');
    for(const [direction,turn] of [['left',-1],['right',1]]){
      const pad=button(undefined,'steerPad '+direction,phone,()=>{},copy.controls_touch[0][0]);
      pad.dataset.turn=turn;icon(pad,direction);
    }
    element('div','buildSlots',undefined,phone).id='buildSlots';
    const trayHeading=element('div','trayHeading',undefined,tray);
    element('strong','',copy.gifts_title,trayHeading);
    button('×','icon',trayHeading,()=>{tray.hidden=true;},chrome.close);
    giftTray=element('div','giftGrid',undefined,tray);
    for(const {id,name} of copy.gifts){
      const item=button(undefined,'giftCard',giftTray,()=>onGift(id),name);
      item.title=name;giftIcon(item,id);giftButtons.set(id,item);
    }
    this.restart=restart;
    this.cam('calm');
  },
  mode(next,open){
    mode=next;picking=open;
    sound.sceneMute(next==='demo');
    phone.dataset.mode=next;
    picker.hidden=!open;
    tag.textContent=next==='demo'?copy.modes.demo_tag:copy.modes.you_tag;
    tag.hidden=next==='chat';
    chatTag.hidden=next!=='chat';
    giftToggle.hidden=next!=='chat';
    byId('bar').hidden=next!=='chat';
    tray.hidden=true;
    cooldownUntil.clear();
    giftButtons.forEach(item=>{item.disabled=false;});
    this.hidePads(false);
  },
  focusMode(i){modeTiles[i].focus();},
  getReady(){
    clearOverlay();
    const card=element('div','readyCard',undefined,overlay);
    const touch=matchMedia('(pointer:coarse)').matches||innerWidth<=600;
    element('strong','',touch?copy.play.get_ready_touch:copy.play.get_ready,card);
    const keys=element('div','readyKeys',undefined,card);
    for(const id of ['left','right','boost','flips'])icon(element('kbd','',undefined,keys),id);
  },
  hidePads(hide){
    const state=String(hide);
    if(phone.dataset.pads!==state)phone.dataset.pads=state;
  },
  cooldown(id){cooldownUntil.set(id,currentClock+1.5);giftButtons.get(id).disabled=true;},
  voteTime(age){countdown?.style.setProperty('--remaining',Math.max(0,1-age/5)+'turn');},
  voteAvatar(i,handle,human){
    const row=voteCards[i]?.avatars;
    if(!row)return;
    const node=avatar(row,handle);
    if(human){
      node.dataset.you='true';
      node.title=copy.play.your_vote;
      element('b','youVote',copy.modes.you_tag,node);
    }
    if(row.children.length>4)[...row.children].find(child=>!child.dataset.you)?.remove();
    node.animate([{transform:'translateY(16px) scale(.6)',opacity:0},{transform:'none',opacity:1}],220);
  },
  buildSlot(i,id){
    const slot=byId('buildSlots').children[i];
    slot.replaceChildren();thumb(slot,id);
  },
  thumbnailTargets(id){
    const nodes=thumbs.get(id);
    if(!nodes)return [];
    for(const node of nodes)if(!node.isConnected)nodes.delete(node);
    return [...nodes];
  },
  clear(){
    clearOverlay();
    thumbs.clear();
    byId('buildSlots').replaceChildren(...copy.rounds.map(()=>element('i','buildSlot')));
    this.banner('');
    this.cam('calm');
    feed.replaceChildren();
    pinned=null;
    giftEnd=0;
    alertBox.replaceChildren();
    hud.replaceChildren();
    hudLast='';
    this.delayedMelon=false;
  },
  phase(name){
    phase=name;
    phone.dataset.phase=name;
    voteChips.forEach(chip=>{chip.disabled=name!=='vote'||mode!=='chat';});
    byId('mobileVotes').hidden=true;
    if(!['run','crash'].includes(name)){
      hud.replaceChildren();hudLast='';
      sound.drive(0,0,'');
    }
  },
  pin(show){
    if(show&&!pinned)pinned=element('div','pinned',copy.live.pinned,feed);
    if(!show&&pinned){pinned.remove();pinned=null;}
  },
  voteRound(i,onVote){
    clearOverlay();
    const round=copy.rounds[i];
    const top=element('div','voteTop',undefined,overlay);
    element('span','roundLabel',round.label,top);
    countdown=element('strong','voteTime','5',top);
    const panel=element('div','votePanel',undefined,overlay);
    if(i===0&&mode==='chat')element('span','tapVote',copy.play.tap_vote,top);
    voteCards=round.options.map((o,j)=>{
      const node=button(undefined,'option',panel,()=>onVote(j));
      element('span','optionNumber',copy.chat_votes[j],node);
      thumb(node,o.id);
      element('strong','optionWords',o.short,node);
      const avatars=element('span','voteAvatars',undefined,node);
      const count=element('span','voteCount','0',node);
      const fill=element('i','fill',undefined,node);
      node.disabled=mode!=='chat';
      return {node,fill,count,avatars};
    });
  },
  countVote(n){if(countdown)countdown.textContent=n;},
  bars(votes){
    const total=votes.reduce((a,b)=>a+b,0)||1;
    voteCards.forEach(({fill,node,count},i)=>{
      count.textContent=votes[i];
      fill.style.width=100*votes[i]/total+'%';
      node.classList.toggle('leading',votes[i]>0&&votes[i]===Math.max(...votes));
    });
  },
  highlight(i){voteCards.forEach(({node},j)=>node.classList.toggle('selecting',i===j));},
  roulette(){
    const panel=overlay.querySelector('.voteTop');
    panel.replaceChildren();
    element('div','roulette',copy.build.no_winner,panel);
    element('small','roundLabel',copy.build.the_game_picks,panel);
  },
  stamp(i,random){
    this.highlight(i);
    for(const {node} of voteCards)node.disabled=true;
    if(voteCards[i])element('b','stamp',random?copy.build.stamp_random:copy.build.stamp_chat,voteCards[i].node);
  },
  name(selected){
    clearOverlay();
    const selectedName=id=>copy.rounds.find(r=>r.id===id).options.find(o=>o.id===selected[id]).name;
    const name=element('div','nameCard',undefined,overlay);
    const parts=element('div','nameParts',undefined,name);
    for(const round of copy.rounds)thumb(parts,selected[round.id]);
    element('div','roundLabel',copy.build.todays_ride,name);
    const title=element('h2','',selectedName('ride'),name);
    const [on,pushed,driven]=copy.build.ride_join;
    element('span','',on+' '+selectedName('wheels')+',',title);
    element('span','',pushed+' '+selectedName('push')+',',title);
    element('span','',driven+' '+selectedName('pilot'),title);
    element('small','',selectedName('top'),name);
  },
  board(id){
    clearOverlay();
    const text=element('div','boarding',undefined,overlay);
    const pilot=copy.rounds[4].options.find(o=>o.id===id).name;
    element('strong','',copy.boarding.lines[id],text);
    element('small','',pilot+' '+copy.boarding.getting_in,text);
  },
  countdown(i){
    clearOverlay();
    const count=element('div','countdown',copy.countdown[i],overlay);
    count.dataset.beat=String(i);
  },
  clearOverlay,
  banner(text,stageTitle=false){
    eventBox.classList.toggle("stageTitle",stageTitle);
    eventBox.textContent=text;
    eventBox.hidden=!text;
    if(text)eventBox.animate([{transform:'scale(1.3)',opacity:.55},{transform:'scale(1)',opacity:1}],{duration:230});
  },
  hud(time,boost,air,crashes,progress){
    const rows=[['time',Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0')],
      ['boost',boost],['crashes',crashes]];
    if(air>.15) rows.push(['airtime',air.toFixed(1)+'s']);
    const state=JSON.stringify(rows);
    if(state!==hudLast){
      hudLast=state;
      hud.replaceChildren();
      const strip=element('div','hudStrip',undefined,hud);
      for(const [label,value] of rows){
        const cell=element('div','hudCell',undefined,strip);
        icon(cell,label);
        element('strong','',value,cell);
        if(label==='boost'){
          const pips=element('span','boostPips',undefined,cell);
          for(let n=0;n<Math.min(5,value);n++)element('i','',undefined,pips);
        }
      }
      const rail=element('div','hillProgress',undefined,hud);
      for(const point of [.25,.45,.5,.75]){
        const tick=element('i',point===.45||point===.75?'stageTick':'checkpointTick',undefined,rail);
        tick.style.left=point*100+'%';
      }
      progressDot=element('b','progressDot',undefined,rail);
    }
    progressDot.style.left=Math.max(0,Math.min(100,progress*100))+'%';
  },
  cam(key){
    if(!CARD_MEDIA.includes(camFiles[key])){
      if(key==='calm'){cam.hidden=true;return;}
      this.cam('calm');
      return;
    }
    cam.onerror=()=>{
      if(key==='calm'){cam.hidden=true;return;}
      this.cam('calm');
    };
    cam.hidden=false;
    cam.src=media(camFiles[key]);
  },
  comment(handle,text,human=false){
    const row=element('div','comment');
    avatar(row,handle);
    if(human)element('strong','',copy.modes.you_tag,row);
    const words=element('span','',undefined,row);
    element('b','',handle+' ',words);
    element('span','',text,words);
    feed.insertBefore(row,pinned);
    const rows=feed.querySelectorAll('.comment');
    if(rows.length>6)rows[0].remove();
    [...feed.querySelectorAll('.comment')].forEach((node,i,all)=>{node.style.opacity=String(.49+.51*(i+1)/all.length);});
  },
  gift(id,handle,human=false){
    const gift=copy.gifts.find(item=>item.id===id);
    alertBox.replaceChildren();
    const row=element('div','incoming',undefined,alertBox);
    avatar(row,handle);
    const sender=human?copy.modes.you_tag:handle.startsWith('@')?handle:'@'+handle;
    element('span','',sender+' '+copy.gift_sent+' '+gift.name,row);
    giftIcon(row,id);
    giftEnd=currentClock+2.35;
  },
  hearts(count,emoji='♥'){
    for(let i=0;i<count;i++){
      const heart=element('span','floatHeart',emoji,byId('hearts'));
      heart.style.setProperty('--drift',((i*17)%32-16)+'px');
      heart.style.setProperty('--delay',(i*.085)+'s');
      heart.style.color=palette[i%palette.length];
      heart.addEventListener('animationend',()=>heart.remove(),{once:true});
    }
  },
  results(stats,selection,again,rebuild){
    clearOverlay();
    this.banner('');
    const card=element('div','results visualResults',undefined,overlay);
    element('small','roundLabel',copy.title,card);
    element('h2','',stats.splash>0?copy.finish.sea:copy.finish.title,card);
    const figures=element('div','resultFigures',undefined,card);
    thumb(figures,'assembled');
    thumb(figures,selection.pilot);
    const table=element('div','resultStats',undefined,card);
    for(const [id,suffix] of [['time','s'],['distance','m'],['gifts',''],['crashes','']]){
      const metric=element('div','resultMetric',undefined,table);
      icon(metric,id);
      element('strong','',Math.round(stats[id])+suffix,metric);
    }
    const verdict=stats.crashes>=3?2:stats.airtime>3.5||stats.flips?0:stats.time>115?1:3;
    const faces=element('div','verdictFaces',undefined,card);
    for(const [i,handle] of copy.handles.slice(0,5).entries()){
      const face=avatar(faces,handle);
      if(i<[5,3,2,4][verdict])face.classList.add('lit');
    }
    element('p','resultVerdict',copy.finish.verdicts[verdict],card);
    button(mode==='streamer'?copy.play.again:copy.finish.again,'again',card,again);
    if(mode==='streamer')button(copy.play.rebuild,'again secondary',card,rebuild);
    for(const emoji of ['😂','😱','🔥','♥'])this.hearts(4,emoji);
  },
  clock(clock){
    currentClock=clock;
    for(const [id,until] of cooldownUntil)if(clock>=until){giftButtons.get(id).disabled=false;cooldownUntil.delete(id);}
    const spectators=String(128+Math.floor(clock/2.3));
    if(viewer.textContent!==spectators)viewer.textContent=spectators;
    if(giftEnd&&clock>giftEnd){giftEnd=0;alertBox.replaceChildren();}

  }
};

let context,mix,engineTone,rumble,engineVolume,rumbleVolume,unlocked=false,enabled=false,muted=false,noise;
let lastMusic=0, pendingUnlock=false;
const pitches=[55,65.4,73.4,82.4,55,49,65.4,73.4];
function tone(freq,to,duration,volume,type='triangle',delay=0){
  if(!enabled)return;
  const now=context.currentTime+delay;
  const o=context.createOscillator(),g=context.createGain();
  o.type=type;
  o.frequency.setValueAtTime(freq,now);
  o.frequency.exponentialRampToValueAtTime(Math.max(1,to),now+duration);
  g.gain.setValueAtTime(.0001,now);
  g.gain.linearRampToValueAtTime(volume,now+.012);
  g.gain.exponentialRampToValueAtTime(.0001,now+duration);
  o.connect(g).connect(mix);
  o.start(now);o.stop(now+duration+.02);
}
function hiss(freq,to,duration,volume,delay=0){
  if(!enabled)return;
  const now=context.currentTime+delay;
  const n=context.createBufferSource(),filter=context.createBiquadFilter(),g=context.createGain();
  n.buffer=noise;filter.type='lowpass';
  filter.frequency.setValueAtTime(freq,now);
  filter.frequency.exponentialRampToValueAtTime(to,now+duration);
  g.gain.setValueAtTime(volume,now);
  g.gain.exponentialRampToValueAtTime(.0001,now+duration);
  n.connect(filter).connect(g).connect(mix);
  n.start(now);n.stop(now+duration);
}
const effects={
  tick:()=>tone(420,315,.09,.09,'square'),
  stamp:()=>{tone(115,40,.25,.4);hiss(840,80,.2,.26);},
  clank:()=>{tone(450,128,.22,.15,'triangle');tone(713,440,.11,.12);},
  beep:()=>tone(315,315,.24,.16,'square'),
  send:()=>tone(660,880,.35,.18,'square'),
  blower:()=>tone(175,315,.55,.1,'sawtooth'),
  extinguisher:()=>hiss(3800,490,1.2,.3),
  sodas:()=>{hiss(6000,2400,.73,.23);tone(145,52,.23,.24);},
  impact:()=>{tone(95,34,.42,.39);hiss(790,150,.43,.28);},
  boing:()=>tone(180,53,.38,.2,'sine'),
  splat:()=>{hiss(780,200,.28,.29);tone(96,63,.24,.14);},
  cheer:()=>{hiss(1600,750,.95,.16);for(let i=0;i<5;i++)tone(410+i*71,460+i*41,.3,.036,'triangle',i*.06);},
  gulls:()=>{tone(840,500,.24,.10,'sine');tone(990,510,.27,.09,'sine',.19);},
  splash:()=>{tone(122,35,.5,.24);hiss(5200,440,1.2,.42);},
  coo:()=>{tone(244,179,.2,.12,'sine');tone(218,192,.14,.09,'sine',.19);},
  scream:()=>{tone(450,880,.21,.09,'triangle');tone(820,315,.43,.09,'triangle',.18);tone(560,203,.41,.06,'sine',.19);},
  baa:()=>{for(let i=0;i<5;i++)tone(197-i*8,170-i*8,.13,.08,'triangle',i*.085);},
  galaxy:()=>{for(let i=0;i<5;i++)tone(330*1.24**i,330*1.24**i,.45,.08,'sine',i*.09);}
};
export const sound={
  get enabled(){return enabled;},
  engage(){
    if(unlocked||pendingUnlock)return;
    pendingUnlock=true;
    // Give the next steering update a frame before opening the audio device.
    setTimeout(()=>{
      pendingUnlock=false;
      if(mode!=='demo'&&!picking)this.unlock();
    },64);
  },
  unlock(){
    if(unlocked)return;
    unlocked=true;
    context=new AudioContext();
    mix=context.createGain();mix.gain.value=.42;mix.connect(context.destination);
    engineVolume=context.createGain();engineVolume.gain.value=0;engineVolume.connect(mix);
    engineTone=context.createOscillator();engineTone.type='triangle';engineTone.connect(engineVolume);engineTone.start();
    rumbleVolume=context.createGain();rumbleVolume.gain.value=0;rumbleVolume.connect(mix);
    rumble=context.createOscillator();rumble.type='triangle';rumble.connect(rumbleVolume);rumble.start();
    noise=context.createBuffer(1,context.sampleRate*2,context.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    enabled=!muted;
    this.drive(0,0,'');
    context.resume().catch(()=>{});
    this.onChange?.();
  },
  sceneMute(silent){if(mix)mix.gain.value=silent||!enabled?0:.42;},
  toggle(){
    if(!unlocked){this.unlock();return;}
    muted=enabled;
    enabled=!enabled;
    mix.gain.value=enabled?.42:0;
    if(enabled)context.resume().catch(()=>{});
    this.onChange?.();
  },
  impact(strength,cushioned){
    if(!enabled)return;
    if(cushioned)tone(180,53,.38,.2*strength,'sine');
    else {
      tone(95,34,.42,.39*strength);
      hiss(790,150,.43,.28*strength);
    }
  },
  event(name,delay=0){
    if(!enabled||!effects[name])return;
    if(delay)setTimeout(()=>effects[name](),delay*1000);
    else effects[name]();
  },
  drive(speed,boost,push){
    if(!enabled)return;
    const t=context.currentTime;
    engineTone.frequency.setTargetAtTime(speed?push==='blower'?125+speed*4:45+speed*4:61,t,.08);
    engineVolume.gain.setTargetAtTime(speed?push==='blower'?.065+boost*.05:.022:.022,t,.08);
    rumble.frequency.setTargetAtTime(33+speed*3,t,.05);
    rumbleVolume.gain.setTargetAtTime(speed?Math.min(.12,speed*.006):0,t,.06);
    if(speed&&t-lastMusic>.38){
      lastMusic=t;
      const f=pitches[Math.floor(t/.38)%pitches.length];
      tone(f,f,.20,.072,'square');
    }
  }
};
