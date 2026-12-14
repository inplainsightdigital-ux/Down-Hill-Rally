/* The LIVE Arcade: one scene per gesture, every word from copy.js. */
(() => {
  'use strict';
  const C = window.COPY;
  const V = window.__V || '';
  const M = (p) => 'media/' + p + (V ? '?v=' + V : '');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const isFile = location.protocol === 'file:';
  const small = () => matchMedia('(max-width:760px)').matches;
  const coarse = matchMedia('(pointer:coarse)').matches;

  const GAME = {
    cbt: 'https://demo.thearlab.com/chat-built-this/',
    a51: 'https://demo.thearlab.com/area51-jailbreak/'
  };
  const cbtURL = (mode) => GAME.cbt + '?mode=' + encodeURIComponent(mode);

  const BEATS = [
    { id: 'intro', ch: 'intro', chat: 'global' }, { id: 'lobby', ch: 'intro' },
    { id: 'a51', ch: 'a51' }, { id: 'a51-film', ch: 'a51' }, { id: 'a51-story', ch: 'a51' }, { id: 'a51-how', ch: 'a51' },
    { id: 'a51-cast', ch: 'a51' }, { id: 'a51-towers', ch: 'a51' }, { id: 'a51-shop', ch: 'a51' }, { id: 'a51-play', ch: 'a51' },
    { id: 'cbt', ch: 'cbt' }, { id: 'cbt-how', ch: 'cbt' }, { id: 'cbt-ride', ch: 'cbt' }, { id: 'cbt-gifts', ch: 'cbt' }, { id: 'cbt-play', ch: 'cbt' },
    { id: 'soon', ch: 'soon', chat: 'global' }, { id: 'links', ch: 'end' }, { id: 'close', ch: 'end', chat: 'global' }
  ];
  const IDX = Object.fromEntries(BEATS.map((b, i) => [b.id, i]));

  const AVC = ['#25F4EE', '#FE2C55', '#ffd23f', '#3dffb8', '#b69bff', '#ff9f5a'];
  const av = (h) => `<span class="av" style="background:${AVC[[...h].reduce((a, c) => a + c.charCodeAt(0), 0) % AVC.length]}">${esc(h[0].toUpperCase())}</span>`;
  const img = (name, cls = '', alt = '') => `<img data-src="${M(name)}"${cls ? ` class="${cls}"` : ''} alt="${esc(alt)}" draggable="false">`;
  let si = 0;
  const stk = (name, style, o = {}) => `<div class="st par ${o.cls || ''}" style="${style};--d:${o.d ?? 20}"><div class="pop" style="--i:${o.i ?? (si++ % 6)}"><div class="bob" style="--r:${o.r || 0}deg;--bt:${o.bt || 4.6}s">${img(name)}</div></div></div>`;
  const k = (t, i = 0) => `<span class="k in" style="--i:${i}">${esc(t)}</span>`;
  const twoLines = (t) => { const w = t.split(' '); const h = Math.ceil(w.length / 2); return `<span>${esc(w.slice(0, h).join(' '))}</span> <span>${esc(w.slice(h).join(' '))}</span>`; };

  /* ---------------- scenes ---------------- */
  const S = {};

  S.intro = () => {
    const tiles = Array.from({ length: 18 }, (_, i) => `w${i + 1}.webp`);
    const cols = Array.from({ length: 7 }, (_, c) => {
      const set = Array.from({ length: 6 }, (_, j) => tiles[(c * 5 + j * 3) % 18]);
      const all = set.concat(set).map((t) => `<img src="${M('wall/' + t)}" alt="" draggable="false">`).join('');
      return `<div class="col" style="--t:${58 + c * 9}s">${all}</div>`;
    }).join('');
    return `<div class="bg"><div class="wall">${cols}</div></div><div class="shade"></div>
      ${stk('s-cart.webp', 'left:4%;bottom:13%;width:clamp(120px,15vw,240px)', { d: 34, r: -6, cls: 'hm' })}
      ${stk('s-esc-mothman.webp', 'right:5%;top:15%;width:clamp(110px,13vw,210px)', { d: 26, r: 6 })}
      ${stk('s-esc-saucer.webp', 'left:7%;top:17%;width:clamp(90px,10vw,170px)', { d: 18, r: -8 })}
      ${stk('g-rose.webp', 'right:12%;bottom:17%;width:clamp(70px,7vw,120px)', { d: 40, r: 10, cls: 'hm' })}
      ${stk('g-doughnut.webp', 'left:21%;bottom:6%;width:clamp(60px,5.5vw,96px)', { d: 46, r: -12, cls: 'hm' })}
      ${stk('s-esc-cow.webp', 'right:22%;top:6%;width:clamp(70px,7vw,120px)', { d: 14, r: 8, cls: 'hm' })}
      <div class="wrap intro-c">
        <div class="biglock seq"><img class="arlab" src="${M('arlab-logo-white.png')}" alt="theARlab"><span class="x">${esc(C.ui.x)}</span>
          <span class="tk"><img src="${M('tiktok-note.svg')}" alt=""><b>${esc(C.ui.partner)}</b></span></div>
        <h1 class="intro-title glitch seq">${twoLines(C.intro.title)}</h1>
        <p class="p seq">${esc(C.intro.line)}</p>
      </div>`;
  };

  S.lobby = () => {
    const L = C.lobby;
    const art = { cbt: 'cbt-card.webp', a51: 'a51-comic1.webp' };
    const cards = L.cards.map((c, i) => {
      const chips = `<div class="row">${c.chips.map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div>`;
      if (c.id === 'soon') {
        return `<button class="card soon in" style="--i:${i + 2}" data-go="soon"><div class="noise"></div><div class="scan"></div><div class="q">?</div><div class="lock">🔒</div>
          <span class="tag lab tg">${esc(L.soon_tag)}</span><span class="num">03</span>
          <div class="ct"><h3>${esc(c.title)}</h3><p>${esc(c.line)}</p>${chips}</div></button>`;
      }
      return `<button class="card in" style="--i:${i + 2}" data-go="${c.id}">${img(art[c.id], 'ci')}<div class="cs"></div>
        <span class="tag live tg">${esc(L.playable)}</span><span class="num">0${i + 1}</span>
        <div class="ct"><h3>${esc(c.title)}</h3><p>${esc(c.line)}</p>${chips}</div></button>`;
    }).join('');
    return `<div class="wrap"><div class="lobby-h">${k(L.kicker)}<h2 class="h2 in" style="--i:1">${esc(L.title)}</h2></div><div class="cards">${cards}</div></div>`;
  };

  const MODE_EM = { streamer: '🎮', chat: '💬', demo: '👀' };
  const liveUI = (name) => `<div class="live-ui"><div class="lu-top"><span class="lu-av" style="background-image:url('${M('cam-laugh.webp')}')"></span>
    <span class="lu-name">${esc(name)}<small><span class="watchmini"></span></small></span><span class="lu-live">${esc(C.ui.live)}</span></div></div><div class="chatzone"></div>`;

  S.cbt = () => {
    const B = C.cbt;
    const modes = B.modes.map((m, i) => `<button class="mode in" style="--i:${i + 4}" data-mode="${m.id}"><span class="em">${MODE_EM[m.id]}</span><span><b>${esc(m.name)}</b><small>${esc(m.line)}</small></span><span class="go">→</span></button>`).join('');
    return `<div class="wrap split">
      <div>${k(B.kicker)}<h1 class="h1 glitch in" style="--i:1">${twoLines(B.title)}</h1><p class="p in" style="--i:2">${esc(B.line)}</p>
        <div class="modes"><span class="k in" style="--i:3">${esc(B.sides_title)}</span>${modes}</div></div>
      <div class="phone-wrap in" style="--i:2"><div class="phone"><div class="screen cycle">${img('cbt-run.webp', 'on')}${img('cbt-vote.webp')}${img('cbt-run2.webp')}${img('cbt-vote2.webp')}${liveUI(C.chat.handles[15])}</div></div>
        ${stk('s-cart.webp', 'left:-30%;bottom:4%;width:clamp(150px,15vw,250px);z-index:6', { d: 30, r: -5 })}
        ${stk('g-rose.webp', 'right:-14%;top:9%;width:clamp(70px,7vw,110px)', { d: 22, r: 10 })}
        ${stk('g-cow.webp', 'right:-20%;top:44%;width:clamp(80px,8vw,124px)', { d: 36, r: -8 })}
        ${stk('g-doughnut.webp', 'left:-14%;top:12%;width:clamp(60px,6vw,96px)', { d: 16, r: 12 })}
      </div></div>`;
  };

  S['cbt-how'] = () => {
    const B = C.cbt;
    return `<div class="wrap split">
      <div class="scroll">${k(B.how_kicker)}<h2 class="h2 in" style="--i:1">${esc(B.how_title)}</h2>
        <ol class="steps">${B.how.map((s, i) => `<li class="step in" style="--i:${i + 2}">${esc(s)}</li>`).join('')}</ol>
        <p class="handsoff in" style="--i:6">${esc(B.hands_off)}</p></div>
      <div class="board in" style="--i:2">
        <div class="bd-top"><span class="bd-lbl"></span><span class="bd-part"></span></div>
        <div class="bd-dots">${B.rounds.map(() => '<i></i>').join('')}</div>
        <div class="bd-q"></div>
        ${[0, 1, 2].map(() => '<div class="opt"><span class="bar"></span><span class="em"></span><b></b><span class="pc"></span></div>').join('')}
        <div class="stamp"></div>
        <div class="ride"><span class="lb">${esc(B.board.todays_ride)}</span><span class="rs"></span></div>
      </div></div>`;
  };

  S['cbt-ride'] = () => {
    const B = C.cbt;
    return `<div class="bg par" style="--d:-14">${img('cbt-run2.webp')}</div><div class="shade"></div><div class="moments"></div>
      <div class="wrap"><div style="max-width:560px">${k(B.ride_kicker)}<h2 class="h2 in" style="--i:1">${esc(B.ride_title)}</h2><p class="p in" style="--i:2">${esc(B.ride_line)}</p>
        <div class="stages in" style="--i:3">${B.stages.map((s, i) => `<span class="chip${i ? '' : ' on'}">${esc(s)}</span>`).join('')}</div></div></div>`;
  };

  const GIFT_EM = { rose: '🌹', doughnut: '🍩', galaxy: '🌌', cow: '🐄', gulls: '🐦' };
  S['cbt-gifts'] = () => {
    const B = C.cbt;
    return `<div class="wrap scroll"><div class="gifts-h">${k(B.gifts_kicker)}<h2 class="h2 in" style="--i:1">${esc(B.gifts_title)}</h2><p class="p in" style="--i:2">${esc(B.gifts_line)}</p></div>
      <div class="gifts">${B.gifts.map((g, i) => `<button class="gift pop" style="--i:${i + 3}" data-gift="${g.id}">${img('g-' + g.id + '.webp')}<b>${esc(g.name)}</b><small>${esc(g.does)}</small><span class="send">${esc(C.ui.send)}</span></button>`).join('')}</div></div>`;
  };

  S['cbt-play'] = () => {
    const B = C.cbt;
    return `<div class="wrap playgrid">
      <div class="phone stage-cbt in" style="--i:1"><div class="screen" data-game="cbt">${img('cbt-vote.webp', 'on')}
        <div class="gamebox"><button class="btn" data-load="cbt"><span class="play"></span>${esc(B.load)}</button><small class="modeline"></small></div></div></div>
      <div class="scroll">${k(B.play_kicker)}<h2 class="h2 in" style="--i:1">${esc(B.play_title)}</h2><p class="p in" style="--i:2">${esc(B.play_line)}</p>
        <div class="seg in" style="--i:3">${B.modes.map((m) => `<button data-setmode="${m.id}">${MODE_EM[m.id]} ${esc(m.name)}</button>`).join('')}</div>
        <div class="keys no-touch in" style="--i:4"><h4>${esc(B.controls_title)}</h4>${B.controls.map(([a, b]) => `<div class="key"><kbd>${esc(a)}</kbd><span>${esc(b)}</span></div>`).join('')}</div>
        <p class="note-sm in" style="--i:5">${esc(B.touch_note)}</p>
        <p class="note-sm only-touch">${esc(B.phone_note)}</p>
        ${isFile ? `<p class="note-sm">${esc(B.file_note)}</p>` : ''}
        <div class="playlinks in" style="--i:6"><button class="btn only-touch" data-load="cbt"><span class="play"></span>${esc(B.load)}</button>
          <a class="btn ghost" data-full="cbt" href="${cbtURL('streamer')}" target="_blank" rel="noopener">${esc(B.fullscreen)} ↗</a></div>
      </div></div>`;
  };

  S.a51 = () => {
    const A = C.a51;
    return `<div class="bg par" style="--d:-16">${img('a51-cover.webp')}</div><div class="shade"></div>
      ${stk('s-esc-saucer.webp', 'right:12%;top:12%;width:clamp(90px,9vw,150px)', { d: 30, r: -8 })}
      ${stk('s-esc-mothman.webp', 'right:4%;bottom:16%;width:clamp(110px,12vw,200px)', { d: 42, r: 5, cls: 's2' })}
      ${stk('s-esc-squirrel.webp', 'right:34%;top:20%;width:clamp(80px,8vw,130px)', { d: 20, r: 10, cls: 's3' })}
      ${stk('s-esc-cow.webp', 'right:25%;bottom:30%;width:clamp(70px,7vw,110px)', { d: 52, r: -10, cls: 's4' })}
      <div class="wrap">${k(A.kicker)}<h1 class="h1 glitch in" style="--i:1">${twoLines(A.title)}</h1><p class="p in" style="--i:2">${esc(A.line)}</p>
        <div class="row a51-cta in" style="--i:3"><button class="btn" data-go="a51-play"><span class="play"></span>${esc(A.play_cta)}</button><button class="btn ghost" data-go="a51-film">${esc(A.film_cta)}</button></div></div>`;
  };

  S['a51-film'] = () => {
    const A = C.a51;
    return `<div class="wrap"><div class="filmhead">${k(A.film_kicker)}<h2 class="h2 in" style="--i:1">${esc(A.film_title)}</h2></div>
      <div class="filmbox frame in" style="--i:2"><video playsinline preload="none" data-film="${M('a51-intro.mp4')}"></video>${img('a51-poster.webp', 'poster')}
        <button class="bigplay" aria-label="${esc(A.film_play)}"><span></span></button>
        <div class="filmctl"><button class="pp" aria-label="${esc(A.film_play)}"></button>
          <div class="dial" role="slider" aria-label="${esc(A.film_sound)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0"><svg viewBox="0 0 40 40"><circle class="tr" cx="20" cy="20" r="17.5"/><circle class="lv" cx="20" cy="20" r="17.5"/></svg><span class="ic">🔇</span></div>
          <span class="lbl">${esc(A.film_sound)}</span></div></div>
      <p class="filmnote in" style="--i:3">${esc(A.film_note)}</p></div>`;
  };

  const COMIC = [['-34%', '-9deg'], ['-12%', '-3deg'], ['12%', '3deg'], ['34%', '9deg']];
  S['a51-story'] = () => {
    const A = C.a51;
    return `<div class="wrap split">
      <div class="scroll">${k(A.story_kicker)}<h2 class="h2 in" style="--i:1">${esc(A.story_title)}</h2>
        <div class="story">${A.story.map(([t, d], i) => `<div class="sto in" style="--i:${i + 2}"><em>0${i + 1}</em><div><b>${esc(t)}</b><span>${esc(d)}</span></div></div>`).join('')}</div>
        <div class="winlose in" style="--i:7"><span class="w">${esc(A.win)}</span><span class="l">${esc(A.lose)}</span></div></div>
      <div class="comics in" style="--i:2">${COMIC.map(([x, r], i) => `<button class="comic" style="--x:${x};--r:${r};z-index:${i + 1}" data-comic="${i}" aria-label="${esc(A.comic_names[i])}">${img('a51-comic' + (i + 1) + '.webp')}</button>`).join('')}
        <span class="hint">${esc(A.comic_hint)}</span></div></div>`;
  };

  const SIDE_EM = ['🛡️', '💬', '🎁'];
  S['a51-how'] = () => {
    const A = C.a51;
    return `<div class="wrap scroll"><div class="how-h">${k(A.how_kicker)}<h2 class="h2 in" style="--i:1">${esc(A.how_title)}</h2></div>
      <div class="how-grid"><div class="sides">${A.sides.map((s, i) => `<div class="side in" style="--i:${i + 2}"><span class="em">${SIDE_EM[i]}</span><div><b>${esc(s.who)}<small>${esc(s.what)}</small></b><p>${esc(s.line)}</p></div></div>`).join('')}</div>
        <div class="frame arena in" style="--i:3">${img('a51-play-1.webp')}<div class="spawnlog"></div></div></div>
      <div class="loop in" style="--i:6">${A.loop.map((l, i) => `${i ? '<i>›</i>' : ''}<span>${esc(l)}</span>`).join('')}<small>${esc(A.loop_note)}</small></div>
      <p class="howfoot in" style="--i:7">${esc(A.how_foot)}</p></div>`;
  };

  S['a51-cast'] = () => {
    const A = C.a51;
    const cards = A.cast.map(([id, name], i) => {
      const boss = id === 'mothman';
      return `<div class="esc pop${boss ? ' boss' : ''}" style="--i:${i}"><span class="nt">@${esc(pick(C.chat.handles))}</span><div class="im">${img('s-esc-' + id + '.webp')}</div>
        <div><b>${esc(name)}</b>${boss ? `<div class="bt"><span class="tag">${esc(A.boss)}</span></div>` : ''}</div></div>`;
    }).join('');
    return `<div class="wrap scroll"><div class="cast-h">${k(A.cast_kicker)}<h2 class="h2 in" style="--i:1">${esc(A.cast_title)}</h2><p class="p in" style="--i:2">${esc(A.cast_line)}</p></div><div class="cast">${cards}</div></div>`;
  };

  S['a51-towers'] = () => {
    const A = C.a51;
    return `<div class="wrap scroll"><div class="tw-h">${k(A.towers_kicker)}<h2 class="h2 in" style="--i:1">${esc(A.towers_title)}</h2></div>
      <div class="towers">${A.towers.map((t, r) => `<div class="tower in" style="--i:${r + 2}"><div class="tn"><b>${esc(t.name)}</b><span>${esc(t.line)}</span></div>
        ${t.levels.map((l, j) => `<div class="lvl${j ? '' : ' on'}"><div class="im">${img('s-tw-' + t.id + (j + 1) + '.webp')}</div><div><small>${esc(A.level)} ${j + 1}</small><span>${esc(l)}</span></div></div>`).join('')}</div>`).join('')}</div></div>`;
  };

  S['a51-shop'] = () => {
    const A = C.a51;
    return `<div class="wrap shopgrid">
      <div class="shopbox in" style="--i:1"><div class="shopimg">${[1, 2, 3].map((n) => img('s-shop' + n + '.webp', n === 1 ? 'on' : '')).join('')}</div>
        <div class="hp"><div class="hb"><i></i></div><div class="hl"><b class="hs"></b><span class="hd"></span></div></div>
        <div class="states">${A.states.map(([s], i) => `<button data-state="${i}"${i ? '' : ' class="on"'}>${esc(s)}</button>`).join('')}</div></div>
      <div class="scroll">${k(A.shop_kicker)}<h2 class="h2 in" style="--i:1">${esc(A.shop_title)}</h2>
        <div class="gtitle in" style="--i:2">${esc(A.gifts_title)}</div>
        <div class="glist">${A.gifts.map(([e, n, d], i) => `<div class="gl in${n === 'GG' ? ' bad' : ''}" style="--i:${i + 3}"><span class="em">${e}</span><b>${esc(n)}</b><span>${esc(d)}</span></div>`).join('')}</div></div></div>`;
  };

  S['a51-play'] = () => {
    const A = C.a51;
    const keys = (title, list) => `<h4>${esc(title)}</h4>${list.map(([a, b]) => `<div class="key"><kbd>${esc(a)}</kbd><span>${esc(b)}</span></div>`).join('')}`;
    return `<div class="wrap a51play">
      <div><div class="a51head">${k(A.play_kicker)}<h2 class="h2 in" style="--i:1">${esc(A.play_title)}</h2><p class="p in" style="--i:2">${esc(A.play_line)}</p></div>
        <div class="frame stage-a51 in" style="--i:3"><div class="screen" data-game="a51" style="border-radius:18px">${img('a51-play-2.webp', 'on')}
          <div class="gamebox"><button class="btn" data-load="a51"><span class="play"></span>${esc(A.load)}</button></div></div></div>
        <p class="note-sm only-touch">${esc(A.phone_note)}</p>${isFile ? `<p class="note-sm">${esc(A.file_note)}</p>` : ''}
        <div class="playlinks in" style="--i:4"><button class="btn only-touch" data-load="a51"><span class="play"></span>${esc(A.load)}</button>
          <a class="btn ghost" href="${GAME.a51}" target="_blank" rel="noopener">${esc(A.fullscreen)} ↗</a></div></div>
      <div class="a51side in" style="--i:4"><div class="keys">${keys(A.keys_streamer_title, A.keys_streamer)}${keys(A.keys_chat_title, A.keys_chat)}</div></div></div>`;
  };

  S.soon = () => {
    const O = C.soon;
    const orb = ['🎮', '🔒', '✨', '👾', '💬', '🎁'].map((e, i) => { const a = (i / 6) * Math.PI * 2; return `<span style="left:${50 + 50 * Math.cos(a)}%;top:${50 + 50 * Math.sin(a)}%;margin:-18px 0 0 -18px">${e}</span>`; }).join('');
    return `<div class="wrap"><div class="bigq pop" style="--i:0"><div class="ring"></div><div class="orb">${orb}</div><div class="q">?</div></div>
      ${k(O.kicker, 1)}<h1 class="h1 in" style="--i:2">${esc(O.title)}</h1><p class="p in" style="--i:3">${esc(O.line)}</p><span class="tag lab in" style="--i:4">${esc(O.tag)}</span></div>`;
  };

  S.links = () => {
    const L = C.links;
    const art = { cbt: 'cbt-card.webp', a51: 'a51-comic1.webp' };
    const cards = L.games.map((g, i) => `<div class="lkc in" style="--i:${i + 2}"><div class="th">${img(art[g.id])}</div><div>
        <h3>${esc(g.name)}</h3><div class="fm">${esc(g.format)}</div>
        <div class="url">${esc(g.url)}</div>
        <div class="pw">${esc(C.ui.password)} <b>${esc(L.pass_value)}</b></div>
        <div class="row"><a class="btn" href="${g.id === 'cbt' ? cbtURL('streamer') : GAME.a51}" target="_blank" rel="noopener">${esc(C.ui.open)} ↗</a><button class="btn ghost" data-copy="${esc(g.url)}">${esc(C.ui.copy_link)}</button></div>
        ${g.id === 'cbt' ? `<div class="modes-l">${esc(L.cbt_modes)} ${C.cbt.modes.map((m) => `<a href="${cbtURL(m.id)}" target="_blank" rel="noopener">${MODE_EM[m.id]} ${esc(m.name)}</a>`).join('')}</div>` : ''}
      </div></div>`).join('');
    return `<div class="wrap scroll"><div class="links-h">${k(L.kicker)}<h2 class="h2 in" style="--i:1">${esc(L.title)}</h2><p class="p in" style="--i:1">${esc(L.line)}</p></div><div class="lk">${cards}</div></div>`;
  };

  S.close = () => {
    const E = C.close;
    return `${stk('s-cart.webp', 'left:6%;top:18%;width:clamp(110px,12vw,200px)', { d: 30, r: -8, cls: 'hm' })}
      ${stk('s-esc-mothman.webp', 'right:6%;top:14%;width:clamp(100px,11vw,180px)', { d: 24, r: 6 })}
      ${stk('g-galaxy.webp', 'left:12%;bottom:16%;width:clamp(70px,7vw,120px)', { d: 40, r: 8, cls: 'hm' })}
      ${stk('s-esc-saucer.webp', 'right:13%;bottom:18%;width:clamp(80px,8vw,140px)', { d: 18, r: -10, cls: 'hm' })}
      <div class="wrap"><div class="biglock in" style="--i:0"><img class="arlab" src="${M('arlab-logo-white.png')}" alt="theARlab"><span class="x">${esc(C.ui.x)}</span>
        <span class="tk"><img src="${M('tiktok-note.svg')}" alt=""><b>${esc(C.ui.partner)}</b></span></div>
        <h2 class="h2 glitch in" style="--i:1">${esc(E.title)}</h2><p class="p in" style="--i:2">${esc(E.line)}</p>
        <button class="btn ghost in" style="--i:3" data-go="intro">↑ ${esc(C.ui.back_to_start)}</button>
        <p class="legal in" style="--i:4">${esc(C.ui.legal)}</p></div>`;
  };

  /* ---------------- build ---------------- */
  const feed = $('#feed');
  feed.innerHTML = BEATS.map((b) => `<section class="beat b-${b.id}" data-id="${b.id}" aria-label="${esc(C.beats[b.id])}">${S[b.id]()}</section>`).join('');
  const beats = $$('.beat', feed);
  document.title = C.meta.title;

  // rail and stories segments
  const rail = $('#rail');
  rail.innerHTML = BEATS.map((b, i) => `<button type="button" class="${i && BEATS[i - 1].ch !== b.ch ? 'gap' : ''}" data-i="${i}" aria-label="${esc(C.beats[b.id])}"><i></i><span>${esc(C.beats[b.id])}</span></button>`).join('');
  const segs = $('#segs');

  /* ---------------- lazy media ---------------- */
  const warmBeat = (i) => { const el = beats[i]; if (!el || el.dataset.warm) return; el.dataset.warm = 1; $$('img[data-src]', el).forEach((im) => { im.src = im.dataset.src; im.removeAttribute('data-src'); }); };
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
  const warmAll = () => { let i = 0; const step = () => { if (i >= beats.length) return; warmBeat(i++); idle(step); }; idle(step); };

  /* ---------------- timers per scene ---------------- */
  let T = [];
  const every = (ms, f) => T.push(setInterval(f, ms));
  const later = (ms, f) => T.push(setTimeout(f, ms));
  const clearT = () => { T.forEach((t) => { clearInterval(t); clearTimeout(t); }); T = []; };

  /* ---------------- navigation ---------------- */
  let cur = -1, busy = false;
  const nextBtn = $('#next');
  function go(i, instant) {
    i = Math.max(0, Math.min(beats.length - 1, i));
    if (i === cur || busy) return;
    const prev = cur;
    busy = true; setTimeout(() => { busy = false; }, instant ? 50 : 900);
    if (prev >= 0) { leave(prev); beats[prev].classList.add('is-vis'); setTimeout(() => beats[prev].classList.remove('is-vis'), 950); }
    beats.forEach((el, j) => {
      el.classList.toggle('no-anim', !!instant || (j !== i && j !== prev));
      el.classList.toggle('is-past', j < i);
      el.classList.toggle('is-on', j === i);
    });
    requestAnimationFrame(() => beats.forEach((el) => el.classList.remove('no-anim')));
    cur = i;
    [i, i + 1, i - 1, i + 2].forEach(warmBeat);
    const b = BEATS[i];
    document.body.dataset.ch = b.ch;
    document.body.dataset.beat = b.id;
    $$('button', rail).forEach((x, j) => x.classList.toggle('on', j === i));
    const chBeats = BEATS.map((x, j) => [x, j]).filter(([x]) => x.ch === b.ch);
    segs.innerHTML = `<b>${esc(C.chapters[b.ch])}</b>` + chBeats.map(([, j]) => `<i class="${j < i ? 'done' : j === i ? 'cur' : ''}"></i>`).join('');
    const last = i === beats.length - 1;
    $('.lbl', nextBtn).textContent = last ? '' : C.ui.next;
    $('.nm', nextBtn).textContent = last ? C.ui.back_to_start : C.beats[BEATS[i + 1].id];
    nextBtn.classList.toggle('up', last);
    nextBtn.classList.toggle('hide', b.id === 'intro' && !introDone);
    try { history.replaceState(null, '', '#b=' + b.id); } catch (e) { /* file:// in some browsers */ }
    chatTarget();
    enter(i);
  }
  const step = (d) => go(cur + d);
  nextBtn.addEventListener('click', () => (cur === beats.length - 1 ? go(0) : step(1)));
  rail.addEventListener('click', (e) => { const x = e.target.closest('button'); if (x) go(+x.dataset.i); });
  $('#lockup').addEventListener('click', () => go(0));

  // on a phone held sideways every wrap scrolls inside its beat
  const shortLand = matchMedia('(max-height:520px) and (orientation:landscape)');
  const scrollOf = (el) => el && el.closest && (el.closest('.scroll') || (shortLand.matches ? el.closest('.wrap') : null));
  // can an inner area still scroll this way? then let it.
  const canScroll = (t, dy) => {
    for (let el = t; el && el !== feed; el = el.parentElement) {
      if (el.classList && (el.classList.contains('scroll') || (el.classList.contains('wrap') && shortLand.matches)) && el.scrollHeight > el.clientHeight + 2) {
        if (dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 2) return true;
        if (dy < 0 && el.scrollTop > 2) return true;
      }
    }
    return false;
  };
  let wheelAcc = 0, wheelQuiet = true, wheelT = 0, wheelReset = 0;
  addEventListener('wheel', (e) => {
    if (!$('#lightbox').hidden) return;
    if (canScroll(e.target, e.deltaY)) return;
    e.preventDefault();
    clearTimeout(wheelT); wheelT = setTimeout(() => { wheelQuiet = true; }, 180);
    clearTimeout(wheelReset); wheelReset = setTimeout(() => { wheelAcc = 0; }, 220);
    if (busy || !wheelQuiet) return;
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) > 38) { step(wheelAcc > 0 ? 1 : -1); wheelAcc = 0; wheelQuiet = false; }
  }, { passive: false });

  let t0 = null;
  addEventListener('touchstart', (e) => { const t = e.touches[0]; t0 = { x: t.clientX, y: t.clientY, el: e.target, st: scrollOf(e.target) ? scrollOf(e.target).scrollTop : 0 }; }, { passive: true });
  addEventListener('touchend', (e) => {
    if (!t0 || !$('#lightbox').hidden) return;
    const t = e.changedTouches[0]; const dx = t.clientX - t0.x, dy = t0.y - t.clientY;
    const sc = scrollOf(t0.el);
    const start = t0; t0 = null;
    if (Math.abs(dy) < 50 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
    if (sc && sc.scrollHeight > sc.clientHeight + 2) {
      // the swipe scrolled the inner area, or it is not at its edge yet
      if (Math.abs(sc.scrollTop - start.st) > 2) return;
      if (dy > 0 && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 2) return;
      if (dy < 0 && sc.scrollTop > 2) return;
    }
    step(dy > 0 ? 1 : -1);
  }, { passive: true });

  addEventListener('keydown', (e) => {
    const lb = $('#lightbox');
    if (!lb.hidden) {
      if (e.key === 'Escape') closeLB(); else if (e.key === 'ArrowRight') lbStep(1); else if (e.key === 'ArrowLeft') lbStep(-1);
      return;
    }
    if (e.target.closest && e.target.closest('input,textarea,[role=slider]')) return;
    const onBtn = e.target.closest && e.target.closest('button,a');
    if (['ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && !onBtn)) { e.preventDefault(); step(1); }
    else if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); step(-1); }
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(beats.length - 1);
  });

  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); go(IDX[g.dataset.go]); return; }
    const m = e.target.closest('[data-mode]');
    if (m) { cbtMode = m.dataset.mode; if (small() || isFile) { window.open(cbtURL(cbtMode), '_blank', 'noopener'); return; } autoLoad = true; go(IDX['cbt-play']); return; }
    const sm = e.target.closest('[data-setmode]');
    if (sm) { cbtMode = sm.dataset.setmode; paintMode(); if ($('iframe.game', beats[IDX['cbt-play']])) loadGame('cbt', true); return; }
    const ld = e.target.closest('[data-load]');
    if (ld) { loadGame(ld.dataset.load); return; }
    const gf = e.target.closest('[data-gift]');
    if (gf) { sendGift(gf); return; }
    const cp = e.target.closest('[data-copy]');
    if (cp) { copyText(cp.dataset.copy, cp); return; }
    const cm = e.target.closest('[data-comic]');
    if (cm) { openLB(+cm.dataset.comic); return; }
    const stb = e.target.closest('[data-state]');
    if (stb) { shopState(+stb.dataset.state, true); return; }
  });

  /* ---------------- games ---------------- */
  let cbtMode = 'streamer', autoLoad = false;
  function paintMode() {
    const sc = beats[IDX['cbt-play']];
    $$('[data-setmode]', sc).forEach((b) => b.classList.toggle('on', b.dataset.setmode === cbtMode));
    const m = C.cbt.modes.find((x) => x.id === cbtMode);
    $('.modeline', sc).textContent = m.name + '. ' + m.line;
    $('[data-full="cbt"]', sc).href = cbtURL(cbtMode);
  }
  function loadGame(id, reload) {
    const url = id === 'cbt' ? cbtURL(cbtMode) : GAME[id];
    if (small() || isFile || (coarse && innerWidth < 1000)) { window.open(url, '_blank', 'noopener'); return; }
    const scr = $(`[data-game="${id}"]`);
    let fr = $('iframe.game', scr);
    if (fr && reload) { fr.src = url; return; }
    if (fr) return;
    scr.classList.add('live');
    scr.insertAdjacentHTML('beforeend', `<div class="loading">${esc(C.ui.loading)}</div>`);
    fr = document.createElement('iframe');
    fr.className = 'game'; fr.src = url; fr.title = id === 'cbt' ? C.cbt.title : C.a51.title;
    fr.allow = 'autoplay; fullscreen; gamepad; clipboard-write';
    fr.addEventListener('load', () => { const l = $('.loading', scr); if (l) l.remove(); try { fr.focus(); } catch (e) { /* cross-frame */ } });
    scr.appendChild(fr);
    $('.gamebox', scr).classList.add('gone');
  }
  function unloadGames(el) {
    $$('[data-game]', el).forEach((scr) => { $$('iframe.game,.loading', scr).forEach((n) => n.remove()); scr.classList.remove('live'); const gb = $('.gamebox', scr); if (gb) gb.classList.remove('gone'); });
  }
  paintMode();

  /* ---------------- live layer: chat, gifts, likes, viewers ---------------- */
  const chatlog = $('#chatlog');
  let chatEl = null;
  function chatTarget() {
    const b = BEATS[cur];
    const zone = $('.chatzone', beats[cur]);
    chatEl = zone || (b.chat === 'global' && innerWidth > 900 ? chatlog : null);
    chatlog.classList.toggle('on', chatEl === chatlog);
    if (chatEl === chatlog) chatlog.innerHTML = '';
  }
  function pushChat(html, cls = '') {
    if (!chatEl) return;
    chatEl.insertAdjacentHTML('beforeend', `<div class="cm ${cls}">${html}</div>`);
    while (chatEl.children.length > (chatEl === chatlog ? 6 : 5)) chatEl.firstElementChild.remove();
  }
  const chatLine = () => { const h = pick(C.chat.handles); pushChat(`${av(h)}<span><b>${esc(h)}</b>${esc(pick(C.chat.lines))}</span>`); };
  setInterval(() => { if (!document.hidden) chatLine(); }, 1500);

  const toast = $('#toast');
  let toastT = 0;
  function showToast(h, em, name) {
    toast.innerHTML = `${av(h)}<span><b>${esc(h)}</b> ${esc(C.ui.sent)} ${esc(name)}</span><span class="em">${em}</span>`;
    toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), 2600);
    pushChat(`${av(h)}<span><b>${esc(h)}</b>${esc(C.ui.sent)} ${esc(name)} ${em}</span>`, 'gift');
  }
  setInterval(() => { if (document.hidden || cur < 1) return; const [em, name] = pick(C.chat.gifts); showToast(pick(C.chat.handles), em, name); }, 11000);

  function burst(x, y, em, n = 14) {
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span'); s.className = 'burst'; s.textContent = em;
      const a = rnd(0, Math.PI * 2), r = rnd(80, 220);
      s.style.cssText = `left:${x}px;top:${y}px;--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r - 60}px;--rot:${rnd(-90, 90)}deg;--s:${rnd(22, 40)}px`;
      document.body.appendChild(s); setTimeout(() => s.remove(), 1200);
    }
  }
  function sendGift(btn) {
    const id = btn.dataset.gift; const g = C.cbt.gifts.find((x) => x.id === id);
    const r = btn.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 3, GIFT_EM[id]);
    btn.classList.remove('sent'); void btn.offsetWidth; btn.classList.add('sent');
    showToast(pick(C.chat.handles), GIFT_EM[id], g.name);
  }

  const hearts = $('#hearts'), likeN = $('#likecount');
  let likes = 0;
  const HE = ['❤️', '💖', '💗', '🩷', '💘'];
  function heart(n = 1) {
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span'); s.textContent = pick(HE);
      s.style.cssText = `--dx:${rnd(-60, 30)}px;--rot:${rnd(-30, 30)}deg;--t:${rnd(1.8, 3)}s;--s:${rnd(18, 30)}px;animation-delay:${i * 70}ms`;
      hearts.appendChild(s); setTimeout(() => s.remove(), 3400);
    }
  }
  $('#heartbtn').addEventListener('click', (e) => {
    likes += 1; likeN.textContent = likes; heart(4);
    const b = e.currentTarget; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 300);
  });
  setInterval(() => { if (!document.hidden && Math.random() < 0.6) heart(1); }, 900);

  let watching = 12400 + Math.floor(rnd(0, 800));
  const fmt = (n) => (n >= 1000 ? (n / 1000).toFixed(1) + 'K' : String(n));
  function paintWatch() { $('#watch').textContent = fmt(watching) + ' ' + C.ui.watching; $$('.watchmini').forEach((el) => { el.textContent = fmt(watching) + ' ' + C.ui.watching; }); }
  paintWatch();
  setInterval(() => { watching += Math.floor(rnd(-40, 90)); paintWatch(); }, 2500);

  /* floating emoji field, a set per chapter */
  const FL = { intro: ['🎮', '💬', '🌹', '❤️', '🍩', '✨', '👾', '🔥'], cbt: ['🛁', '🍉', '🐑', '🌭', '🐦', '🧯', '🥤', '🐄', '🌹', '🍩'], a51: ['👽', '🛸', '🍦', '🍬', '🍭', '🧁', '🌹', '🍩', '🐄'], soon: ['❓', '🔒', '✨', '👾', '🎮'], end: ['❤️', '🎮', '✨', '🌹', '👽', '🛁'] };
  const fl = $('#float');
  function floater() {
    if (document.hidden || fl.children.length > 16) return;
    const s = document.createElement('span'); const t = rnd(13, 22);
    s.style.cssText = `left:${rnd(2, 96)}%;--s:${rnd(20, 46)}px;--t:${t}s;--d:${rnd(4, 32)};--o:${rnd(0.28, 0.6)}`;
    s.innerHTML = `<i style="animation-duration:${rnd(2.8, 4.6)}s">${pick(FL[document.body.dataset.ch] || FL.intro)}</i>`;
    fl.appendChild(s); setTimeout(() => s.remove(), t * 1000 + 200);
  }
  setInterval(floater, 1000);
  for (let i = 0; i < 6; i++) setTimeout(floater, i * 180);

  /* pointer parallax; touch screens drift on their own */
  let tx = 0, ty = 0, px = 0, py = 0;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; } }, { passive: true });
  (function loop(t) {
    if (coarse) { tx = Math.sin(t / 2600) * 0.6; ty = Math.cos(t / 3400) * 0.5; }
    px += (tx - px) * 0.06; py += (ty - py) * 0.06;
    document.body.style.setProperty('--px', px.toFixed(3)); document.body.style.setProperty('--py', py.toFixed(3));
    requestAnimationFrame(loop);
  })(0);

  // card tilt in the lineup
  $$('.card').forEach((c) => {
    c.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const r = c.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; c.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 12}deg) translateZ(10px)`; });
    c.addEventListener('pointerleave', () => { c.style.transform = ''; });
  });

  /* ---------------- per-scene motion ---------------- */
  const ENTER = {}, LEAVE = {};
  let introDone = false;

  ENTER.intro = (el) => {
    const wall = $('.wall', el);
    const ims = $$('img', wall).slice(0, 8);
    let n = 0; const ready = () => wall.classList.add('ready');
    ims.forEach((im) => (im.complete ? ++n : im.addEventListener('load', () => { if (++n >= 4) ready(); })));
    if (n >= 4) ready(); setTimeout(ready, 900);
    const seq = $$('.seq', el);
    const gap = introDone ? 160 : 750;
    seq.forEach((s, i) => later(250 + i * gap, () => s.classList.add('show')));
    later(250 + seq.length * gap, () => { introDone = true; if (cur === 0) { nextBtn.classList.remove('hide'); nextBtn.classList.add('glow'); } });
  };
  LEAVE.intro = (el) => { $$('.seq', el).forEach((s) => s.classList.remove('show')); nextBtn.classList.remove('glow'); };

  ENTER.cbt = (el) => {
    const ims = $$('.screen.cycle > img', el); let n = 0;
    every(2800, () => { ims[n].classList.remove('on'); n = (n + 1) % ims.length; ims[n].classList.add('on'); });
  };

  ENTER['cbt-how'] = (el) => {
    const B = C.cbt, R = B.rounds;
    const lbl = $('.bd-lbl', el), part = $('.bd-part', el), q = $('.bd-q', el), dots = $$('.bd-dots i', el), opts = $$('.opt', el), stamp = $('.stamp', el), rs = $('.rs', el);
    const VT = 3400;
    el.style.setProperty('--vt', VT + 'ms');
    let r = 0, parts = [];
    const round = () => {
      if (r === 0) { parts = []; rs.textContent = ''; }
      const R0 = R[r];
      lbl.textContent = R0.label; part.textContent = `${B.board.part} ${r + 1} ${B.board.of} ${R.length}`; q.textContent = R0.q;
      dots.forEach((d, j) => { d.className = j < r ? 'done' : ''; });
      void dots[r].offsetWidth; dots[r].className = 'cur';
      stamp.className = 'stamp';
      const tie = Math.random() < 0.22, fav = Math.floor(Math.random() * 3);
      const v = [0, 0, 0];
      opts.forEach((o, j) => { o.classList.remove('win'); $('.em', o).textContent = R0.options[j][0]; $('b', o).textContent = R0.options[j][1]; $('.bar', o).style.width = '0%'; $('.pc', o).textContent = '0%'; });
      const tick = setInterval(() => {
        for (let j = 0; j < 3; j++) v[j] += Math.floor(rnd(1, 9)) + (!tie && j === fav ? Math.floor(rnd(2, 7)) : 0);
        if (tie) { const m = Math.max(...v); v[0] = v[1] = v[2] = m; v[Math.floor(Math.random() * 3)] -= Math.floor(rnd(0, 2)); }
        const tot = v[0] + v[1] + v[2] || 1;
        opts.forEach((o, j) => { const p = Math.round((v[j] / tot) * 100); $('.bar', o).style.width = p + '%'; $('.pc', o).textContent = p + '%'; });
      }, 220);
      T.push(tick);
      later(VT, () => {
        clearInterval(tick);
        const w = tie ? Math.floor(Math.random() * 3) : v.indexOf(Math.max(...v));
        opts[w].classList.add('win');
        stamp.textContent = tie ? B.board.random : B.board.chat_says;
        stamp.className = 'stamp on' + (tie ? ' rand' : '');
        stamp.style.top = (opts[w].offsetTop + opts[w].offsetHeight / 2 - 22) + 'px';
        const name = R0.options[w][1];
        const nm = r === 0 ? name : name.replace(/^A /, 'a ');
        const joinTxt = r === 0 ? '' : (r === 1 ? ' ' : ', ') + B.ride_join[r - 1] + ' ';
        parts.push(`${esc(joinTxt)}<em>${esc(nm)}</em>`);
        rs.innerHTML = parts.join('') + (r === R.length - 1 ? '.' : '');
        dots[r].className = 'done';
        r = (r + 1) % R.length;
        later(r === 0 ? 3600 : 1500, round);
      });
    };
    round();
  };

  ENTER['cbt-ride'] = (el) => {
    const box = $('.moments', el), chips = $$('.stages .chip', el), B = C.cbt;
    let s = 0;
    every(2600, () => { chips[s].classList.remove('on'); s = (s + 1) % chips.length; chips[s].classList.add('on'); });
    const spawn = () => {
      const m = document.createElement('span'); m.className = 'moment'; m.textContent = pick(B.moments);
      const mob = small();
      m.style.cssText = mob ? `left:${rnd(6, 50)}%;top:${rnd(16, 44)}%;--r:${rnd(-12, 12)}deg` : `left:${rnd(50, 78)}%;top:${rnd(12, 76)}%;--r:${rnd(-12, 12)}deg`;
      box.appendChild(m); setTimeout(() => m.remove(), 2700);
    };
    spawn(); every(1100, spawn);
  };
  LEAVE['cbt-ride'] = (el) => { $('.moments', el).innerHTML = ''; };

  ENTER['cbt-play'] = () => { paintMode(); if (autoLoad) { autoLoad = false; later(700, () => loadGame('cbt')); } };
  LEAVE['cbt-play'] = (el) => unloadGames(el);
  LEAVE['a51-play'] = (el) => unloadGames(el);

  /* the film: poster, play on click, sound off until the dial is turned */
  const film = (() => {
    const el = beats[IDX['a51-film']], box = $('.filmbox', el), v = $('video', el), pp = $('.pp', el), dial = $('.dial', el), lv = $('.lv', dial), ic = $('.ic', dial);
    let level = 0, ctx = null, gain = null;
    const paintDial = () => { lv.style.strokeDasharray = `${82 * level} 110`; ic.textContent = level === 0 ? '🔇' : level < 0.5 ? '🔉' : '🔊'; dial.setAttribute('aria-valuenow', Math.round(level * 100)); };
    const apply = () => {
      if (level > 0 && !ctx && !isFile && (window.AudioContext || window.webkitAudioContext)) {
        try { ctx = new (window.AudioContext || window.webkitAudioContext)(); const src = ctx.createMediaElementSource(v); gain = ctx.createGain(); src.connect(gain).connect(ctx.destination); } catch (e) { ctx = null; }
      }
      if (ctx) { ctx.resume(); gain.gain.value = level; v.volume = 1; } else v.volume = level;
      v.muted = level === 0; paintDial();
    };
    const play = () => { if (!v.src) v.src = v.dataset.film; box.classList.add('playing'); v.play().catch(() => {}); pp.classList.add('on'); };
    const pause = () => { v.pause(); pp.classList.remove('on'); };
    v.muted = true;
    $('.bigplay', el).addEventListener('click', play);
    pp.addEventListener('click', () => (v.paused ? play() : pause()));
    v.addEventListener('click', () => (v.paused ? play() : pause()));
    v.addEventListener('ended', () => { pp.classList.remove('on'); box.classList.remove('playing'); });
    let drag = null;
    dial.addEventListener('pointerdown', (e) => { drag = { y: e.clientY, l: level, moved: false }; dial.setPointerCapture(e.pointerId); });
    dial.addEventListener('pointermove', (e) => { if (!drag) return; const d = (drag.y - e.clientY) / 120; if (Math.abs(d) > 0.03) drag.moved = true; level = Math.max(0, Math.min(1, drag.l + d)); apply(); });
    dial.addEventListener('pointerup', () => { if (drag && !drag.moved) { level = level > 0 ? 0 : 0.8; apply(); } drag = null; });
    dial.addEventListener('keydown', (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowRight') level = Math.min(1, level + 0.1); else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') level = Math.max(0, level - 0.1); else return; e.preventDefault(); e.stopPropagation(); apply(); });
    paintDial();
    return { pause };
  })();
  LEAVE['a51-film'] = () => film.pause();

  ENTER['a51-how'] = (el) => {
    const arena = $('.arena', el), log = $('.spawnlog', el), A = C.a51;
    const ids = A.cast.map(([id]) => id).filter((x) => x !== 'mothman');
    const spawn = () => {
      const h = pick(C.chat.handles), id = pick(ids);
      log.insertAdjacentHTML('beforeend', `<span class="spawn">${av(h)}${esc(h)} <i>${esc(A.spawned)}</i></span>`);
      while (log.children.length > 3) log.firstElementChild.remove();
      const w = document.createElement('div'); w.className = 'walker'; const wt = rnd(7, 11);
      w.style.cssText = `bottom:${rnd(8, 30)}%;--wt:${wt}s`;
      w.innerHTML = `<span class="tagn">@${esc(h)}</span><img src="${M('s-esc-' + id + '.webp')}" alt="">`;
      arena.appendChild(w); setTimeout(() => w.remove(), wt * 1000 + 100);
    };
    spawn(); every(1700, spawn);
    const steps = $$('.loop span', el); let s = 0;
    steps[0].classList.add('on');
    every(1400, () => { steps[s].classList.remove('on'); s = (s + 1) % steps.length; steps[s].classList.add('on'); });
  };
  LEAVE['a51-how'] = (el) => { $$('.walker', el).forEach((w) => w.remove()); $('.spawnlog', el).innerHTML = ''; $$('.loop span', el).forEach((s) => s.classList.remove('on')); };

  ENTER['a51-cast'] = (el) => {
    const tags = $$('.esc .nt', el);
    every(1300, () => { const t = pick(tags); t.style.opacity = 0; setTimeout(() => { t.textContent = '@' + pick(C.chat.handles); t.style.opacity = 1; }, 300); });
  };

  ENTER['a51-towers'] = (el) => {
    const rows = $$('.tower', el); const lv = rows.map(() => 0);
    rows.forEach((row, r) => later(500 + r * 600, () => every(2200, () => {
      const cells = $$('.lvl', row); cells[lv[r]].classList.remove('on'); lv[r] = (lv[r] + 1) % 3;
      const c = cells[lv[r]]; c.classList.add('on'); c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash');
    })));
  };
  LEAVE['a51-towers'] = (el) => { $$('.tower', el).forEach((row) => $$('.lvl', row).forEach((c, j) => { c.classList.toggle('on', j === 0); c.classList.remove('flash'); })); };

  let shopAuto = true;
  function shopState(i, user) {
    const el = beats[IDX['a51-shop']]; const A = C.a51;
    if (user) shopAuto = false;
    $$('.shopimg img', el).forEach((im, j) => im.classList.toggle('on', j === i));
    $$('.states button', el).forEach((b, j) => b.classList.toggle('on', j === i));
    const bar = $('.hb i', el); bar.style.width = ['100%', '58%', '24%'][i]; bar.style.background = ['linear-gradient(90deg,#3dffb8,#25F4EE)', 'linear-gradient(90deg,#ffd23f,#ff9f5a)', 'linear-gradient(90deg,#FE2C55,#ff6a3d)'][i];
    $('.hs', el).textContent = A.states[i][0]; $('.hd', el).textContent = A.states[i][1];
  }
  shopState(0);
  ENTER['a51-shop'] = () => { shopAuto = true; let s = 0; shopState(0); every(2600, () => { if (!shopAuto) return; s = (s + 1) % 3; shopState(s); }); };

  ENTER['a51-play'] = () => {};

  function enter(i) {
    clearT();
    const el = beats[i]; const id = BEATS[i].id;
    if (ENTER[id]) ENTER[id](el);
  }
  function leave(i) { const id = BEATS[i].id; if (LEAVE[id]) LEAVE[id](beats[i]); }

  /* ---------------- lightbox for the comic pages ---------------- */
  const lb = $('#lightbox'); let lbi = 0;
  const lbPaint = () => { $('img', lb).src = M('a51-comic' + (lbi + 1) + '.webp'); $('img', lb).alt = C.a51.comic_names[lbi]; $('.lb-c', lb).textContent = C.a51.comic_names[lbi]; };
  function openLB(i) { lbi = i; lbPaint(); lb.hidden = false; }
  function closeLB() { lb.hidden = true; }
  function lbStep(d) { lbi = (lbi + d + 4) % 4; lbPaint(); }
  $('.lb-x', lb).addEventListener('click', closeLB);
  $('.lb-p', lb).addEventListener('click', () => lbStep(-1));
  $('.lb-n', lb).addEventListener('click', () => lbStep(1));
  lb.addEventListener('click', (e) => { if (e.target === lb) closeLB(); });
  $('.lb-x', lb).setAttribute('aria-label', C.ui.close);

  /* ---------------- copy a link ---------------- */
  function copyText(t, btn) {
    const done = () => { const o = btn.textContent; btn.textContent = C.ui.copied + ' ✓'; setTimeout(() => { btn.textContent = o; }, 1600); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, () => fallback());
    else fallback();
    function fallback() { const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { /* no clipboard */ } ta.remove(); }
  }

  /* ---------------- start ---------------- */
  const want = (location.hash.match(/b=([\w-]+)/) || [])[1];
  const start = want && IDX[want] !== undefined ? IDX[want] : 0;
  if (start !== 0) introDone = true;
  warmBeat(start);
  go(start, true);
  addEventListener('load', () => warmAll());
  addEventListener('resize', () => chatTarget());
  document.addEventListener('visibilitychange', () => { const v = $('video', beats[IDX['a51-film']]); if (document.hidden && v) v.pause(); });
  window.__arcade = { go: (id) => go(IDX[id], true), beats: BEATS.map((b) => b.id), cur: () => BEATS[cur].id };
})();
