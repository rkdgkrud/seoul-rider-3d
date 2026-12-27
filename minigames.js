/* ===== minigames.js — 8F 오락실 미니게임 4종 (인형뽑기 · 사격 · 농구 · 아케이드 라이딩) ===== */
(function(){
'use strict';
const SR = window.SR, D = SR.DATA, U = SR.U;
const $ = id => document.getElementById(id);
const W = 360, H = 480, RIDE_H = 150;
const cv = $('mgCanvas'), ctx = cv.getContext('2d');
if(cv){ cv.width = 720; cv.height = 960; if(ctx) ctx.setTransform(2, 0, 0, 2, 0, 0); }

let cur = null, raf = 0, lastT = 0;

function API(){ return SR.GameAPI; }
function won(n){ return U.won(n); }

/* ---------- canvas helpers ---------- */
function rr(c, x, y, w, h, r){
  r = Math.min(r, w/2, h/2);
  c.beginPath(); c.moveTo(x+r, y); c.lineTo(x+w-r, y); c.quadraticCurveTo(x+w, y, x+w, y+r);
  c.lineTo(x+w, y+h-r); c.quadraticCurveTo(x+w, y+h, x+w-r, y+h); c.lineTo(x+r, y+h);
  c.quadraticCurveTo(x, y+h, x, y+h-r); c.lineTo(x, y+r); c.quadraticCurveTo(x, y, x+r, y); c.closePath();
}
function txt(c, s, x, y, o){
  o = o || {};
  c.save();
  c.font = (o.weight || 800) + ' ' + (o.size || 14) + 'px ' + (o.font || 'Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif');
  c.textAlign = o.align || 'center'; c.textBaseline = o.base || 'middle';
  if(o.shadow){ c.shadowColor = o.shadow; c.shadowBlur = o.blur || 8; }
  if(o.stroke){ c.lineWidth = o.sw || 4; c.strokeStyle = o.stroke; c.lineJoin = 'round'; c.strokeText(s, x, y); }
  c.fillStyle = o.color || '#fff'; c.fillText(s, x, y);
  c.restore();
}
function bar(c, x, y, w, h, pct, col, bg){
  rr(c, x, y, w, h, h/2); c.fillStyle = bg || 'rgba(255,255,255,.14)'; c.fill();
  if(pct > 0){ rr(c, x, y, Math.max(h, w*Math.min(1, pct)), h, h/2); c.fillStyle = col; c.fill(); }
}
function star(c, x, y, r, col, n){
  n = n || 5; c.beginPath();
  for(let i=0; i<n*2; i++){ const a = -Math.PI/2 + i*Math.PI/n, rr2 = i%2 ? r*0.45 : r;
    if(i===0) c.moveTo(x + Math.cos(a)*rr2, y + Math.sin(a)*rr2); else c.lineTo(x + Math.cos(a)*rr2, y + Math.sin(a)*rr2); }
  c.closePath(); c.fillStyle = col; c.fill();
}
function centered(c, lines, y, size, color, lh){
  lh = lh || size*1.5;
  for(let i=0;i<lines.length;i++) txt(c, lines[i], W/2, y + i*lh, {size:size, color:color});
}

/* ============================================================
   게임 1 — 🧸 인형뽑기 (₩10,000 · 스킨/가구 랜덤 경품)
   ============================================================ */
function createClaw(){
  const toys = [];
  const pal = ['#ff7eb6','#5ce1e6','#ffd166','#b197fc','#5ee6a8','#ff9f1c','#ff6b9d','#7fb8ff','#ffe066'];
  const xs = [62,112,164,214,268,88,146,204,262], ys = [410,402,414,404,410,382,386,388,384];
  for(let i=0;i<9;i++) toys.push({x:xs[i], y:ys[i], r:i<5?19:16, col:pal[i%pal.length], phase:i*1.3, gone:false});
  const g = {
    id:'claw', name:'인형뽑기', icon:'🧸', cost:10000, prize:'캐릭터 스킨 · 내 집 가구',
    info:'◀ ▶ 로 집게를 옆으로 옮긴 뒤 <b>[집게 내리기]</b>! 정확히 조준할수록 성공 확률이 올라가요 (정중앙 확정 · 살짝 빗나가면 50% · 빗나가면 실패). 성공하면 <b>캐릭터 얼굴 코스메틱(6종)</b> 또는 <b>내 집 가구(6종)</b> 중 하나를 랜덤으로 획득!',
    phase:'ready', t:0,
    st:null, toys:toys,
    reset(){
      this.t = 0;
      for(const toy of toys){ toy.gone = false; toy.x = toy.bx != null ? toy.bx : (toy.bx = toy.x); toy.y = toy.by != null ? toy.by : (toy.by = toy.y); }
      this.st = {x:180, y:64, dir:0, dragX:null, ph:'aim', timer:0, open:1, grabbed:null, success:false, dx:999, reward:null, hint:''};
    },
    buildControls(box){
      const btn = (label, cls, on, off)=>{ const b = document.createElement('button'); b.className = 'btn hold ' + cls; b.textContent = label;
        const down = e=>{ e.preventDefault(); on(); b.classList.add('pressed'); };
        const up = ()=>{ if(off) off(); b.classList.remove('pressed'); };
        b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
        box.appendChild(b); return b; };
      btn('◀ 왼쪽', 'cyan', ()=>{ if(this.st) this.st.dir = -1; }, ()=>{ if(this.st && this.st.dir < 0) this.st.dir = 0; });
      btn('집게 내리기', 'gold', ()=>this.drop(), null);
      btn('오른쪽 ▶', 'cyan', ()=>{ if(this.st) this.st.dir = 1; }, ()=>{ if(this.st && this.st.dir > 0) this.st.dir = 0; });
    },
    drop(){
      const s = this.st; if(!s || s.ph !== 'aim') return;
      s.ph = 'down'; s.dir = 0; s.dragX = null; API().sfx('drop');
    },
    onPointer(x, y, kind){
      const s = this.st; if(!s || s.ph !== 'aim') return;
      if(kind === 'down'){ s.dragX = x; }
      else if(kind === 'up'){ s.dragX = null; }
    },
    update(dt, t){
      const s = this.st; if(!s) return;
      this.t = t;
      if(s.ph === 'aim'){
        if(s.dir) s.x = Math.max(36, Math.min(324, s.x + s.dir * 165 * dt));
        if(s.dragX != null){ const d = s.dragX - s.x; if(Math.abs(d) > 2) s.x = Math.max(36, Math.min(324, s.x + Math.sign(d) * Math.min(Math.abs(d), 230 * dt))); }
        s.open = 1;
      } else if(s.ph === 'down'){
        s.y += 330 * dt;
        if(s.y >= 342){
          s.y = 342; s.ph = 'grab'; s.timer = 0;
          let best = null, bd = 1e9;
          for(const toy of toys){ if(toy.gone) continue; const dd = Math.abs(toy.x - s.x); if(dd < bd){ bd = dd; best = toy; } }
          s.target = best; s.dx = bd;
          let ok = false;
          if(best){ if(bd <= 14) ok = true; else if(bd <= 28) ok = Math.random() < 0.5; }
          s.success = ok;
          API().sfx(ok ? 'ok' : 'tap');
        }
      } else if(s.ph === 'grab'){
        s.timer += dt; s.open = Math.max(0.15, 1 - s.timer / 0.3);
        if(s.timer >= 0.38){
          if(s.success && s.target){ s.target.gone = true; s.grabbed = s.target; s.grabOff = s.y - s.target.y; s.hint = s.dx <= 14 ? '정확한 한 방! 집었다!' : '살짝 빗나갔지만 성공!'; }
          else s.hint = '앗, 미끄러졌어요…';
          s.ph = 'up'; s.timer = 0;
        }
      } else if(s.ph === 'up'){
        s.y -= 270 * dt;
        if(s.grabbed) s.grabbed.y = s.y - (s.grabOff || 0);
        if(s.y <= 64){
          s.y = 64;
          if(s.success){ s.ph = 'move'; API().sfx('coin'); this.pickReward(); }
          else { s.ph = 'end'; this.over = true; }
        }
      } else if(s.ph === 'move'){
        s.x = Math.min(304, s.x + 210 * dt);
        if(s.grabbed) s.grabbed.x = s.x;
        if(s.x >= 304){ s.ph = 'release'; s.timer = 0; }
      } else if(s.ph === 'release'){
        s.timer += dt;
        if(s.grabbed){ s.grabbed.y += 520 * dt; if(s.grabbed.y > 432) s.grabbed.gone = true; }
        if(s.timer > 0.5){ s.ph = 'end'; this.over = true; }
      }
    },
    pickReward(){
      const G = SR.G;
      const pool = [];
      for(const c of D.cosmetics) if(!G.cosmetics.includes(c.id)) pool.push({id:c.id, kind:'cos', name:c.name, icon:c.icon, desc:c.desc});
      for(const f of D.furniture) if(!G.furniture.includes(f.id)) pool.push({id:f.id, kind:'fur', name:f.name, icon:f.icon, desc:f.desc});
      if(!pool.length){ this.st.reward = {cash:50000}; return; }
      const p = pool[Math.floor(Math.random() * pool.length)];
      this.st.reward = p;
    },
    isOver(){ return !!(this.st && this.st.ph === 'end'); },
    getResult(){
      const s = this.st;
      if(s && s.success && s.reward){
        const rw = s.reward;
        if(rw.cash){ API().grant(rw.cash); return {win:true, icon:'💰', title:'전 경품 수집 완성!', sub:'모든 스킨·가구를 이미 모았어요', amount:rw.cash, note:'대신 현금 보너스로 드려요!'}; }
        if(rw.kind === 'cos'){ API().grantCosmetic(rw.id); return {win:true, icon:rw.icon, title:'코스메틱 획득!', sub:rw.name + ' · ' + rw.desc, note:'백화점 의류층 [👕 입어보기]에서 [착용하기]로 바로 꾸밀 수 있어요!'}; }
        API().grantFurniture(rw.id); return {win:true, icon:rw.icon, title:'가구 획득!', sub:rw.name + ' · ' + rw.desc, note:'내 집에 자동으로 배치돼요! 한빛부동산에서 내 집에 들어가 확인해 보세요.'};
      }
      return {win:false, icon:'🧸', title:'아쉽게 놓쳤어요!', sub:'집게가 정확히 물지 못했어요', note:'정중앙에 맞추면 100% 성공! 다시 도전해 보세요.'};
    },
    drawIntro(c, t){
      drawClawBg(c, t);
      this.drawToys(c, t, null);
      drawClawRig(c, 180, 90 + Math.sin(t*2)*10, 1, null);
    },
    draw(c, t, dt){
      drawClawBg(c, t);
      const s = this.st;
      this.drawToys(c, t, s);
      drawClawRig(c, s.x, s.y, s.open, s.grabbed);
      // 조준 가이드
      if(s.ph === 'aim'){ c.save(); c.strokeStyle = 'rgba(255,255,255,.28)'; c.setLineDash([5,6]); c.beginPath(); c.moveTo(s.x, s.y + 26); c.lineTo(s.x, 420); c.stroke(); c.restore(); }
      txt(c, '조준 ' + Math.round(s.x) + '  ·  ' + (s.ph === 'aim' ? (s.dragX != null ? '드래그 이동 중…' : '◀ ▶ / 화면 드래그로 이동 → 집게 내리기') : (s.hint || (s.ph === 'down' ? '집게 내려가는 중…' : s.ph === 'grab' ? '집게가 물었어요!' : s.ph === 'up' ? '끌어올리는 중…' : s.ph === 'move' ? '경품 구멍으로 이동~' : '쏙!'))), W/2, 30, {size:12, color:'#fff', stroke:'rgba(0,0,0,.6)'});
    },
    drawToys(c, t, s){
      for(const toy of toys){
        if(toy.gone) continue;
        if(s && s.grabbed === toy && (s.ph === 'up' || s.ph === 'move' || s.ph === 'release')) continue;
        const bob = Math.sin(t*2.2 + toy.phase) * 1.6;
        drawPlush(c, toy.x, toy.y + bob, toy.r, toy.col);
      }
      if(s && s.grabbed && (s.ph === 'up' || s.ph === 'move' || s.ph === 'release')) drawPlush(c, s.grabbed.x, s.grabbed.y, s.grabbed.r, s.grabbed.col);
    }
  };
  return g;
}
function drawClawBg(c, t){
  const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2a0f3a'); gr.addColorStop(0.55, '#1a1440'); gr.addColorStop(1, '#0c0a22');
  c.fillStyle = gr; c.fillRect(0, 0, W, H);
  // 유리 진열장
  rr(c, 14, 44, 332, 418, 18); c.fillStyle = 'rgba(120,180,255,.07)'; c.fill();
  c.strokeStyle = 'rgba(255,126,182,.75)'; c.lineWidth = 3; c.stroke();
  // 바닥
  rr(c, 22, 396, 316, 60, 12); c.fillStyle = 'rgba(255,255,255,.06)'; c.fill();
  // 경품 구멍
  rr(c, 282, 404, 46, 44, 10); c.fillStyle = '#06060f'; c.fill(); c.strokeStyle = 'rgba(198,255,77,.7)'; c.lineWidth = 2; c.stroke();
  txt(c, 'OUT', 305, 426, {size:10, color:'#c6ff4d'});
  // 천장 레일
  c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(22, 78, 316, 5);
  // 반짝이
  for(let i=0;i<14;i++){ const x = 30 + (i*67)%300, y = 100 + (i*53)%250; star(c, x, y, 3 + (i%3), 'rgba(255,255,255,' + (0.15 + 0.15*Math.sin(t*2+i)) + ')', 4); }
  txt(c, '🧸 인형뽑기', W/2, 22, {size:17, color:'#ffd6ea', shadow:'#ff4d8d'});
}
function drawPlush(c, x, y, r, col){
  c.save();
  // 몸통
  c.beginPath(); c.arc(x, y, r, 0, Math.PI*2); c.fillStyle = col; c.fill();
  // 귀
  for(const s of [-1, 1]){ c.beginPath(); c.arc(x + s*r*0.62, y - r*0.72, r*0.36, 0, Math.PI*2); c.fill(); }
  // 배
  c.beginPath(); c.ellipse(x, y + r*0.22, r*0.55, r*0.46, 0, 0, Math.PI*2); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
  // 눈·코
  for(const s of [-1, 1]){ c.beginPath(); c.arc(x + s*r*0.3, y - r*0.12, r*0.11, 0, Math.PI*2); c.fillStyle = '#1a1420'; c.fill(); }
  c.beginPath(); c.arc(x, y + r*0.12, r*0.09, 0, Math.PI*2); c.fillStyle = 'rgba(30,20,30,.8)'; c.fill();
  // 하이라이트
  c.beginPath(); c.arc(x - r*0.3, y - r*0.4, r*0.18, 0, Math.PI*2); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill();
  c.restore();
}
function drawClawRig(c, x, y, open, grabbed){
  c.save();
  // 줄
  c.strokeStyle = 'rgba(220,230,255,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 80); c.lineTo(x, y); c.stroke();
  // 머리
  rr(c, x-16, y-6, 32, 14, 5); c.fillStyle = '#c8ccd8'; c.fill();
  // 집게 발 2개
  const spread = 10 + open * 14;
  c.strokeStyle = '#e8eefc'; c.lineWidth = 4; c.lineCap = 'round';
  for(const s of [-1, 1]){
    c.beginPath(); c.moveTo(x + s*7, y + 8); c.lineTo(x + s*spread*0.8, y + 22); c.lineTo(x + s*(spread - 2), y + 40); c.stroke();
  }
  c.restore();
}

/* ============================================================
   게임 2 — 🎯 사격 게임 (₩20,000 · 20초 · 10개 표적)
   ============================================================ */
function createShoot(){
  const TYPES = [
    {col:'#ff4d8d', acc:'#ffe066'}, {col:'#5ce1e6', acc:'#ffffff'}, {col:'#ffd166', acc:'#ff4d6d'}, {col:'#b197fc', acc:'#5ce1e6'}, {col:'#5ee6a8', acc:'#ffffff'}
  ];
  const g = {
    id:'shoot', name:'사격 게임', icon:'🎯', cost:20000, prize:'10/10 명중 → ₩1,000,000',
    info:'20초 동안 나타나는 <b>표적 10개</b>를 화면에서 탭/클릭으로 맞히세요! <b>10/10 전부 명중 시 ₩1,000,000</b> · 부분 명중은 개당 <b>₩20,000</b>.',
    phase:'ready', t:0, st:null,
    reset(){ this.t = 0; this.st = {dur:20, targets:[], spawned:0, hits:0, spawnT:0.3, pops:[], ret:null, over:false, ended:false}; },
    buildControls(box){
      const b = document.createElement('button'); b.className = 'btn cyan'; b.textContent = '표적을 화면에서 탭!';
      b.addEventListener('pointerdown', e=>{ e.preventDefault(); }); box.appendChild(b);
    },
    onPointer(x, y, kind){
      if(kind !== 'down') return;
      const s = this.st; if(!s || s.over) return;
      s.ret = {x:x, y:y, t:0};
      for(let i = s.targets.length - 1; i >= 0; i--){
        const tg = s.targets[i]; if(!tg.alive) continue;
        if(Math.hypot(x - tg.x, y - tg.y) <= tg.r + 16){
          tg.alive = false; s.hits++; s.pops.push({x:tg.x, y:tg.y, t:0, txt:'명중 +1!', col:'#ffe066'});
          API().sfx('hit'); return;
        }
      }
      s.pops.push({x:x, y:y, t:0, txt:'빗나감', col:'#ff9aa8'}); API().sfx('tap');
    },
    update(dt, t){
      const s = this.st; this.t = t;
      s.spawnT -= dt;
      if(s.spawned < 10 && s.spawnT <= 0){
        s.spawned++; s.spawnT = 1.25;
        const ty = TYPES[(s.spawned-1) % TYPES.length];
        const dir = Math.random() < 0.5 ? 1 : -1;
        s.targets.push({x: 60 + Math.random()*240, y: 110 + Math.random()*210, vx: dir * (35 + Math.random()*55), vy: (Math.random()-0.5)*40, r: 21, alive: true, life: 2.0, max: 2.0, col: ty.col, acc: ty.acc, wob: Math.random()*6});
      }
      for(const tg of s.targets){
        if(!tg.alive) continue;
        tg.life -= dt; tg.wob += dt*4;
        tg.x += tg.vx * dt; tg.y += tg.vy * dt;
        if(tg.x < 40){ tg.x = 40; tg.vx = Math.abs(tg.vx); } if(tg.x > 320){ tg.x = 320; tg.vx = -Math.abs(tg.vx); }
        if(tg.y < 90){ tg.y = 90; tg.vy = Math.abs(tg.vy); } if(tg.y > 350){ tg.y = 350; tg.vy = -Math.abs(tg.vy); }
        if(tg.life <= 0) tg.alive = false;
      }
      for(const p of s.pops) p.t += dt;
      s.pops = s.pops.filter(p=>p.t < 0.8);
      if(s.ret) s.ret.t += dt;
      if(t >= s.dur || (s.spawned >= 10 && !s.targets.some(x=>x.alive))) s.over = true;
    },
    isOver(){ return !!(this.st && this.st.over); },
    getResult(){
      const s = this.st, n = s.hits, amt = n >= 10 ? 1000000 : n * 20000;
      if(amt > 0) API().grant(amt);
      if(n >= 10) return {win:true, icon:'🎯', title:'퍼펙트! 10/10 명중!', sub:'표적 10개를 전부 맞혔어요', amount:amt, note:'대박 상금 ₩1,000,000 입금 완료!'};
      return {win:n > 0, icon:'🎯', title:n > 0 ? (n + '/10 명중!') : '앗, 한 개도 못 맞혔어요', sub:n > 0 ? '개당 ₩20,000 × ' + n + '개' : '다음엔 꼭 명중시켜 보세요!', amount:amt, note:n > 0 ? '10/10 전부 맞히면 ₩1,000,000!' : '10/10 명중 시 ₩1,000,000'};
    },
    drawIntro(c, t){ drawShootBg(c, t); this.drawTargets(c, t, 0.8);
      txt(c, '🎯 사격 게임', W/2, 22, {size:18, color:'#fff', shadow:'#ff4d6d'}); },
    draw(c, t, dt){
      drawShootBg(c, t);
      const s = this.st;
      this.drawTargets(c, t, 0);
      // 명중/빗나감 팝업
      for(const p of s.pops){ c.save(); c.globalAlpha = Math.max(0, 1 - p.t/0.8); txt(c, p.txt, p.x, p.y - 26 - p.t*30, {size:13, color:p.col, stroke:'rgba(0,0,0,.7)'}); c.restore(); }
      // 조준점
      if(s.ret && s.ret.t < 0.35){ const k = 1 - s.ret.t/0.35; c.save(); c.globalAlpha = k; c.strokeStyle = '#ffe066'; c.lineWidth = 2.5; c.beginPath(); c.arc(s.ret.x, s.ret.y, 8 + (1-k)*20, 0, Math.PI*2); c.stroke();
        for(let i=0;i<4;i++){ const a = i*Math.PI/2; c.beginPath(); c.moveTo(s.ret.x + Math.cos(a)*14, s.ret.y + Math.sin(a)*14); c.lineTo(s.ret.x + Math.cos(a)*24, s.ret.y + Math.sin(a)*24); c.stroke(); } c.restore(); }
      // HUD
      const remain = Math.max(0, s.dur - t);
      bar(c, 16, 44, 328, 10, remain / s.dur, remain < 6 ? '#ff4d6d' : '#5ce1e6');
      txt(c, '⏱ ' + remain.toFixed(1) + '초', 60, 68, {size:12, color:'#fff', align:'left'});
      txt(c, '표적 ' + s.hits + ' / 10', 300, 68, {size:14, color:'#ffe066', align:'right'});
      txt(c, '표적을 탭해서 맞히세요!', W/2, 462, {size:11, color:'rgba(230,238,255,.75)'});
    },
    drawTargets(c, t, alpha){
      const s = this.st;
      if(!s) return;
      for(const tg of s.targets){
        if(!tg.alive) continue;
        c.save(); c.globalAlpha = Math.min(1, tg.life * 3) * (alpha || 1);
        const pop = 1 + Math.sin(tg.wob) * 0.04;
        c.translate(tg.x, tg.y); c.scale(pop, pop); c.rotate(Math.sin(tg.wob*0.6)*0.1);
        // 표적판
        c.beginPath(); c.arc(0, 0, tg.r, 0, Math.PI*2); c.fillStyle = '#fff'; c.fill();
        c.beginPath(); c.arc(0, 0, tg.r*0.82, 0, Math.PI*2); c.fillStyle = tg.col; c.fill();
        c.beginPath(); c.arc(0, 0, tg.r*0.55, 0, Math.PI*2); c.fillStyle = '#fff'; c.fill();
        c.beginPath(); c.arc(0, 0, tg.r*0.3, 0, Math.PI*2); c.fillStyle = tg.acc; c.fill();
        c.beginPath(); c.arc(0, 0, tg.r*0.12, 0, Math.PI*2); c.fillStyle = '#1a1020'; c.fill();
        // 남은 수명 링
        c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, tg.r + 5, -Math.PI/2, -Math.PI/2 + Math.PI*2*(tg.life/tg.max)); c.stroke();
        c.restore();
      }
    }
  };
  return g;
}
function drawShootBg(c, t){
  const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1a0f2e'); gr.addColorStop(0.6, '#141a3a'); gr.addColorStop(1, '#07101c');
  c.fillStyle = gr; c.fillRect(0, 0, W, H);
  // 축제 깃발 줄
  const cols = ['#ff4d8d','#ffd166','#5ce1e6','#5ee6a8','#b197fc','#ff9f1c'];
  for(let j=0;j<2;j++){
    c.strokeStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(0, 84 + j*34); c.quadraticCurveTo(W/2, 104 + j*34, W, 84 + j*34); c.stroke();
    for(let i=0;i<12;i++){ const x = 12 + i*30, y = 88 + j*34 + Math.sin((i/11)*Math.PI)*17; c.save(); c.translate(x, y); c.rotate(Math.sin(t*1.6 + i + j)*0.08); c.fillStyle = cols[(i+j)%cols.length]; c.beginPath(); c.moveTo(-8, 0); c.lineTo(8, 0); c.lineTo(0, 19); c.closePath(); c.fill(); c.restore(); }
  }
  // 사격장 표판 배경
  rr(c, 12, 150, W-24, 256, 16); c.fillStyle = 'rgba(0,0,0,.22)'; c.fill();
  c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 2; c.stroke();
  // 하단 카운터
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 416, W, 64);
  for(let i=0;i<6;i++){ c.fillStyle = cols[i]; c.beginPath(); c.arc(28 + i*60, 428, 5, 0, Math.PI*2); c.fill(); }
}

/* ============================================================
   게임 3 — 🏀 농구 게임 (₩15,000 · 30초 · 콤보 2배)
   ============================================================ */
function createBasket(){
  const g = {
    id:'basket', name:'농구 게임', icon:'🏀', cost:15000, prize:'10점 이상 → ₩1,000,000',
    info:'30초 동안 움직이는 골대에 슛! 아래 <b>파워 게이지의 초록 구간</b>에 바늘이 골대 위치와 겹칠 때 <b>[🏀 슛!]</b>을 누르세요. 골 2점 · <b>3연속 골부터 콤보 2배(4점)</b>!<br>🏆 <b>10점 이상 ₩1,000,000</b> · 5점 이상 ₩150,000 · 3점 이상 ₩30,000',
    phase:'ready', t:0, st:null,
    reset(){ this.t = 0; this.st = {dur:30, power:12, pdir:1, hoopX:180, hdir:1, score:0, streak:0, shots:0, makes:0, ball:null, cd:0, pops:[], over:false, flash:0}; },
    buildControls(box){
      const b = document.createElement('button'); b.className = 'btn buy'; b.textContent = '🏀 슛!';
      b.addEventListener('pointerdown', e=>{ e.preventDefault(); this.shoot(); });
      box.appendChild(b);
    },
    onPointer(x, y, kind){ if(kind === 'down') this.shoot(); },
    hoopPct(){ const s = this.st; return ((s.hoopX - 80) / 200) * 100; },
    shoot(){
      const s = this.st; if(!s || s.ball || s.cd > 0 || s.over) return;
      s.shots++;
      const hp = this.hoopPct();
      const diff = Math.abs(s.power - hp);
      const good = diff <= 13;
      const sx = 288, sy = 392;
      const hx = s.hoopX, hy = 168;
      s.ball = {x:sx, y:sy, fromX:sx, fromY:sy, toX: good ? hx : (s.power < hp ? hx - 46 : hx + 46), toY: good ? hy : hy - 8, t:0, dur:0.62, good:good, scored:false};
      s.pendingHoop = hx;
      API().sfx('tap');
    },
    update(dt, t){
      const s = this.st; this.t = t;
      // 파워 게이지 왕복
      s.power += s.pdir * 92 * dt;
      if(s.power >= 100){ s.power = 100; s.pdir = -1; } if(s.power <= 0){ s.power = 0; s.pdir = 1; }
      // 골대 왕복
      s.hoopX += s.hdir * 78 * dt;
      if(s.hoopX >= 280){ s.hoopX = 280; s.hdir = -1; } if(s.hoopX <= 80){ s.hoopX = 80; s.hdir = 1; }
      if(s.cd > 0) s.cd -= dt;
      if(s.flash > 0) s.flash -= dt;
      if(s.ball){
        const b = s.ball; b.t += dt;
        const k = Math.min(1, b.t / b.dur);
        b.x = b.fromX + (b.toX - b.fromX) * k;
        b.y = b.fromY + (b.toY - b.fromY) * k - Math.sin(k * Math.PI) * 150;
        if(k >= 1 && !b.judged){
          b.judged = true;
          if(b.good){
            // 골!
            const pts = s.streak >= 2 ? 4 : 2;
            s.streak++; s.makes++; s.score += pts;
            s.pops.push({x:s.hoopX, y:150, t:0, txt:(s.streak >= 3 ? '🔥 콤보 2배! +' + pts : '+ ' + pts + '점!'), col:s.streak >= 3 ? '#ff9f1c' : '#5ee6a8'});
            s.flash = 0.3; API().sfx('coin');
          } else {
            s.streak = 0;
            s.pops.push({x:b.toX, y:150, t:0, txt:'아쉽다!', col:'#ff9aa8'});
            API().sfx('tap');
          }
        }
        if(s.ball && s.ball.t > s.ball.dur + 0.35){ s.ball = null; s.cd = 0.25; }
      }
      for(const p of s.pops) p.t += dt;
      s.pops = s.pops.filter(p=>p.t < 1.0);
      if(t >= s.dur) s.over = true;
    },
    isOver(){ return !!(this.st && this.st.over); },
    getResult(){
      const s = this.st, sc = s.score;
      let amt = 0; if(sc >= 10) amt = 1000000; else if(sc >= 5) amt = 150000; else if(sc >= 3) amt = 30000;
      if(amt > 0) API().grant(amt);
      if(sc >= 10) return {win:true, icon:'🏀', title:'대박! ' + sc + '점 달성!', sub:'골 ' + s.makes + '개 · 최고 콤보 달성', amount:amt, note:'대박 상금 ₩1,000,000 입금 완료!'};
      return {win:sc >= 3, icon:'🏀', title:'결과 ' + sc + '점', sub:'골 ' + s.makes + ' / 슛 ' + s.shots, amount:amt, note:sc >= 10 ? '' : '10점 이상이면 ₩1,000,000! 3연속 골은 콤보 2배!'};
    },
    drawIntro(c, t){ drawBasketBg(c, t); this.drawHoop(c, t, 180, 0.1); txt(c, '🏀 농구 게임', W/2, 22, {size:18, color:'#fff', shadow:'#ff9f1c'}); },
    draw(c, t, dt){
      drawBasketBg(c, t);
      const s = this.st;
      // 골대 위치 가이드 (상단 화살표)
      c.save(); c.fillStyle = '#5ee6a8'; c.globalAlpha = 0.9; c.beginPath(); c.moveTo(s.hoopX, 102); c.lineTo(s.hoopX - 9, 88); c.lineTo(s.hoopX + 9, 88); c.closePath(); c.fill(); c.restore();
      this.drawHoop(c, t, s.hoopX, 0.1);
      if(s.ball) drawBall(c, s.ball.x, s.ball.y, 15);
      else drawBall(c, 288, 398, 17);
      // 팝업
      for(const p of s.pops){ c.save(); c.globalAlpha = Math.max(0, 1 - p.t/1.0); txt(c, p.txt, p.x, p.y - p.t*34, {size:16, color:p.col, stroke:'rgba(0,0,0,.75)', sw:5}); c.restore(); }
      if(s.flash > 0){ c.save(); c.globalAlpha = s.flash; c.fillStyle = '#fff3b0'; c.fillRect(0, 0, W, H); c.restore(); }
      // HUD
      const remain = Math.max(0, s.dur - t);
      bar(c, 16, 42, 328, 10, remain / s.dur, remain < 7 ? '#ff4d6d' : '#ffd166');
      txt(c, '⏱ ' + remain.toFixed(1) + '초', 54, 66, {size:12, color:'#fff', align:'left'});
      txt(c, '🏀 ' + s.score + '점', W/2, 66, {size:16, color:'#fff3d0', stroke:'rgba(0,0,0,.6)'});
      txt(c, s.streak >= 2 ? '🔥 ' + s.streak + '연속!' : '', 310, 66, {size:13, color:'#ff9f1c', align:'right'});
      // 파워 게이지 + 골대 목표 구간
      const gx = 30, gy = 432, gw = 240, gh = 18;
      rr(c, gx, gy, gw, gh, 9); c.fillStyle = 'rgba(255,255,255,.14)'; c.fill();
      const hp = this.hoopPct();
      const zx = gx + Math.max(0, hp - 13)/100 * gw, zw = Math.min(gw, (Math.min(100, hp + 13) - Math.max(0, hp - 13))/100 * gw);
      rr(c, zx, gy - 2, Math.max(6, zw), gh + 4, 8); c.fillStyle = 'rgba(94,230,168,.75)'; c.fill();
      // 바늘
      const px = gx + s.power/100 * gw;
      c.fillStyle = '#ffe066'; c.fillRect(px - 2, gy - 8, 4, gh + 16);
      c.beginPath(); c.arc(px, gy + gh/2, 7, 0, Math.PI*2); c.fillStyle = '#fff'; c.fill();
      txt(c, '파워', gx - 2, gy + 9, {size:10, color:'#dbe6ff', align:'right'});
      txt(c, '초록 구간에 바늘이 오면 슛!', 292, 462, {size:10, color:'rgba(230,238,255,.75)'});
    },
    drawHoop(c, t, x, dt){
      const y = 168;
      c.save();
      // 백보드
      rr(c, x - 36, y - 62, 72, 46, 6); c.fillStyle = 'rgba(230,240,255,.92)'; c.fill();
      c.strokeStyle = '#ff4d6d'; c.lineWidth = 3; c.stroke();
      rr(c, x - 15, y - 34, 30, 20, 2); c.strokeStyle = '#ff4d6d'; c.lineWidth = 2; c.stroke();
      // 림
      c.strokeStyle = '#ff7a1c'; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 24, y); c.lineTo(x + 24, y); c.stroke();
      // 네트
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.6;
      for(let i=-3;i<=3;i++){ c.beginPath(); c.moveTo(x + i*7, y + 2); c.lineTo(x + i*4.5, y + 30); c.stroke(); }
      for(let j=1;j<=3;j++){ c.beginPath(); c.moveTo(x - 24 + j*1.8, y + j*8); c.lineTo(x + 24 - j*1.8, y + j*8); c.stroke(); }
      c.restore();
    }
  };
  return g;
}
function drawBall(c, x, y, r){
  c.save();
  c.beginPath(); c.arc(x, y, r, 0, Math.PI*2); c.fillStyle = '#ff8a1c'; c.fill();
  c.strokeStyle = '#5a2a08'; c.lineWidth = 2;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI*2); c.stroke();
  c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.stroke();
  c.beginPath(); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke();
  c.beginPath(); c.arc(x - r*1.3, y, r*0.9, -0.9, 0.9); c.stroke();
  c.beginPath(); c.arc(x + r*1.3, y, r*0.9, Math.PI-0.9, Math.PI+0.9); c.stroke();
  c.restore();
}
function drawBasketBg(c, t){
  const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#22123a'); gr.addColorStop(0.55, '#2a1c1c'); gr.addColorStop(1, '#140e08');
  c.fillStyle = gr; c.fillRect(0, 0, W, H);
  // 스탠드 관중
  for(let r=0;r<3;r++) for(let i=0;i<18;i++){
    const x = 10 + i*20 + (r%2)*10, y = 250 + r*34;
    c.fillStyle = ['#3a2a5a','#4a2a3a','#2a3a5a','#4a3a2a'][(i+r)%4];
    c.beginPath(); c.arc(x, y, 8, 0, Math.PI*2); c.fill();
  }
  // 코트
  const cg = c.createLinearGradient(0, 330, 0, H); cg.addColorStop(0, '#c98a3c'); cg.addColorStop(1, '#8a5320');
  c.fillStyle = cg; c.beginPath(); c.moveTo(0, 344); c.lineTo(W, 344); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 344); c.lineTo(W, 344); c.stroke();
  c.beginPath(); c.arc(180, 400, 70, Math.PI*1.08, Math.PI*1.92); c.stroke();
  // 조명
  for(let i=0;i<3;i++){ const x = 70 + i*110; c.save(); c.globalAlpha = 0.16; c.fillStyle = '#fff0c8'; c.beginPath(); c.moveTo(x-10, 0); c.lineTo(x+10, 0); c.lineTo(x+70, 260); c.lineTo(x-70, 260); c.closePath(); c.fill(); c.restore(); }
  txt(c, '🏀 농구 게임', W/2, 22, {size:18, color:'#fff', shadow:'#ff9f1c'});
}

/* ============================================================
   게임 4 — 🏍 아케이드 라이딩 (₩15,000 · 20초 · 3레인)
   ============================================================ */
function createRide(){
  const RIDE_H = 150;
  const g = {
    id:'ride', name:'아케이드 라이딩', icon:'🏍', cost:15000, prize:'무충돌 완주 → ₩1,000,000',
    info:'20초 동안 3레인 도로를 질주! <b>◀ ▶ 버튼(또는 화면 왼/오른쪽 탭)</b>으로 차선을 바꿔 장애물을 피하고 코인을 모으세요. <b>[⚡ 부스터]</b>를 누르면 잠깐 가속!<br>🏆 <b>무충돌 완주 ₩1,000,000</b> · 1~2회 충돌 완주 ₩100,000 · 3회 충돌 시 실패!',
    phase:'ready', t:0, st:null,
    reset(){ this.t = 0; this.st = {dur:20, lane:1, px:180, objs:[], spawnT:0.2, coinT:0.5, dist:0, collisions:0, score:0, coins:0, boost:0.5, boosting:false, crash:false, over:false, flash:0, pops:[], inv:0}; },
    buildControls(box){
      const mk = (label, cls, down, up)=>{ const b = document.createElement('button'); b.className = 'btn hold ' + cls; b.textContent = label;
        b.addEventListener('pointerdown', e=>{ e.preventDefault(); down(); b.classList.add('pressed'); });
        const off = ()=>{ if(up) up(); b.classList.remove('pressed'); };
        b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
        box.appendChild(b); return b; };
      mk('◀', 'cyan', ()=>this.steer(-1));
      mk('⚡ 부스터', 'gold', ()=>{ if(this.st) this.st.boosting = true; }, ()=>{ if(this.st) this.st.boosting = false; });
      mk('▶', 'cyan', ()=>this.steer(1));
    },
    steer(d){ const s = this.st; if(!s || s.over) return; const nl = Math.max(0, Math.min(2, s.lane + d)); if(nl !== s.lane){ s.lane = nl; API().sfx('tap'); } },
    onPointer(x, y, kind){ if(kind === 'down'){ this.steer(x < W/2 ? -1 : 1); } },
    update(dt, t){
      const s = this.st; this.t = t;
      if(s.crash){ s.crashT = (s.crashT || 0) + dt; if(s.crashT > 1.0) s.over = true; return; }
      const boosting = s.boosting && s.boost > 0;
      if(boosting){ s.boost = Math.max(0, s.boost - 0.34 * dt); } else { s.boost = Math.min(1, s.boost + 0.055 * dt); }
      const spd = (boosting ? 0.62 : 0.36) * (1 + Math.min(0.25, t * 0.012));
      s.dist += spd * dt;
      s.px += (this.laneX(s.lane) - s.px) * Math.min(1, 14 * dt);
      if(s.flash > 0) s.flash -= dt; if(s.inv > 0) s.inv -= dt;
      // 장애물 생성
      s.spawnT -= dt;
      if(s.spawnT <= 0){
        // 장애물이 몰려서 3레인을 동시에 막지 않도록: 충돌 구간(z<0.9)에 이미 2레인이 막혀 있으면 잠시 후 다시 시도
        const nearObs = s.objs.filter(o=>o.kind !== 'coin' && o.z < 0.9);
        const busyLanes = new Set(nearObs.map(o=>o.lane));
        const lanesOpen = [0, 1, 2].filter(l=>!busyLanes.has(l));
        let free = lanesOpen;
        if(busyLanes.size >= 2 || !free.length){ s.spawnT = 0.15; }
        else {
          s.spawnT = boosting ? 0.9 : 0.64;
          const lane = free[Math.floor(Math.random() * free.length)];
          const kind = Math.random() < 0.4 ? 'car' : (Math.random() < 0.5 ? 'cone' : 'barrier');
          s.objs.push({kind:kind, lane:lane, z:0, col:['#ff4d6d','#5ce1e6','#ffd166','#b197fc','#5ee6a8'][Math.floor(Math.random()*5)]});
        }
      }
      // 코인 생성
      s.coinT -= dt;
      if(s.coinT <= 0){
        s.coinT = 0.55 + Math.random() * 0.4;
        const lane = Math.floor(Math.random() * 3);
        if(!s.objs.some(o=>o.lane === lane && o.z < 0.12)) s.objs.push({kind:'coin', lane:lane, z:0});
      }
      // 이동 & 충돌
      for(const o of s.objs){
        o.z += spd * dt * (boosting ? 1.15 : 1);
        if(o.hit) continue;
        if(o.z >= 0.88 && o.z <= 1.02 && o.lane === s.lane){
          if(o.kind === 'coin'){ o.hit = true; s.coins++; s.score += 100; s.boost = Math.min(1, s.boost + 0.22); s.pops.push({x:this.laneX(o.lane), y:390, t:0, txt:'+100 · 부스터↑', col:'#ffe066'}); API().sfx('coin'); }
          else if(s.inv <= 0){
            o.hit = true; s.collisions++; s.inv = 0.9; s.flash = 0.35;
            s.pops.push({x:this.laneX(o.lane), y:380, t:0, txt:'💥 충돌 ' + s.collisions + '/3', col:'#ff9aa8'});
            API().sfx('buzz');
            if(s.collisions >= 3){ s.crash = true; s.crashT = 0; }
          }
        }
        if(o.z > 1.08) o.dead = true;
      }
      s.objs = s.objs.filter(o=>!o.dead && !o.hit);
      for(const p of s.pops) p.t += dt; s.pops = s.pops.filter(p=>p.t < 0.9);
      if(t >= s.dur) s.over = true;
    },
    laneX(l){ return 180 + (l - 1) * 92; },
    isOver(){ return !!(this.st && (this.st.over || this.st.crash)); },
    getResult(){
      const s = this.st;
      if(s.crash) return {win:false, icon:'🏍', title:'💥 크래시!', sub:'장애물에 3번 부딪혔어요 (코인 ' + s.coins + '개 · ' + s.score + '점)', note:'무충돌로 완주하면 ₩1,000,000!'};
      const amt = s.collisions === 0 ? 1000000 : 100000;
      API().grant(amt);
      if(s.collisions === 0) return {win:true, icon:'🏍', title:'퍼펙트 무충돌 완주!', sub:'20초 풀주행 · 코인 ' + s.coins + '개 · 점수 ' + s.score, amount:amt, note:'완주 상금 ₩1,000,000 입금 완료!'};
      return {win:true, icon:'🏍', title:'완주! (충돌 ' + s.collisions + '회)', sub:'코인 ' + s.coins + '개 · 점수 ' + s.score, amount:amt, note:'무충돌이었다면 ₩1,000,000!'};
    },
    drawIntro(c, t){ drawRideBg(c, t); this.drawRoad(c, t, {z:0}); txt(c, '🏍 아케이드 라이딩', W/2, 22, {size:18, color:'#fff', shadow:'#5ce1e6'}); },
    draw(c, t, dt){
      const s = this.st;
      drawRideBg(c, t, s);
      this.drawRoad(c, t, s);
      // 장애물 (먼 것부터)
      const sorted = s.objs.slice().sort((a,b)=>a.z - b.z);
      for(const o of sorted) this.drawObj(c, o, t);
      // 플레이어
      if(!s.crash) drawBikeSprite(c, s.px, 408, 1 + (s.boosting && s.boost > 0 ? 0.06 : 0), this.laneX(s.lane) - s.px, s.inv > 0 && Math.sin(t*40) > 0);
      else drawBikeSprite(c, s.px, 410, 1, 0, true);
      for(const p of s.pops){ c.save(); c.globalAlpha = Math.max(0, 1 - p.t/0.9); txt(c, p.txt, p.x, p.y - 20 - p.t*30, {size:14, color:p.col, stroke:'rgba(0,0,0,.75)', sw:5}); c.restore(); }
      if(s.flash > 0){ c.save(); c.globalAlpha = s.flash * 1.4; c.fillStyle = '#ff4d6d'; c.fillRect(0, 0, W, H); c.restore(); }
      // HUD
      const remain = Math.max(0, s.dur - t);
      bar(c, 16, 42, 328, 10, remain / s.dur, remain < 6 ? '#ff4d6d' : '#5ce1e6');
      txt(c, '⏱ ' + remain.toFixed(1) + '초', 52, 66, {size:12, color:'#fff', align:'left'});
      txt(c, '💥 ' + s.collisions + '/3', W/2, 66, {size:14, color:s.collisions ? '#ff9aa8' : '#fff3d0', stroke:'rgba(0,0,0,.6)'});
      txt(c, '🪙 ' + s.score, 312, 66, {size:13, color:'#ffe066', align:'right'});
      // 부스터 게이지
      txt(c, '⚡', 22, 456, {size:14, color:'#ffe066'});
      bar(c, 40, 448, 120, 12, s.boost, s.boosting && s.boost > 0 ? '#ff9f1c' : '#ffd166');
      txt(c, '◀ ▶ 차선변경 · ⚡부스터', 326, 456, {size:10, color:'rgba(230,238,255,.72)', align:'right'});
    },
    drawRoad(c, t, s){
      // 도로 (먼 폭 74 → 가까운 폭 320)
      c.save();
      const gd = c.createLinearGradient(0, RIDE_H, 0, H); gd.addColorStop(0, '#141a30'); gd.addColorStop(1, '#232b48');
      c.beginPath(); c.moveTo(180 - 40, RIDE_H); c.lineTo(180 + 40, RIDE_H); c.lineTo(180 + 172, H); c.lineTo(180 - 172, H); c.closePath(); c.fillStyle = gd; c.fill();
      // 차선 (흐르는 점선)
      const flow = s ? (s.dist * 14) % 1 : (t * 0.8) % 1;
      c.strokeStyle = 'rgba(255,230,150,.8)'; c.lineWidth = 3;
      for(const lane of [-0.5, 0.5]){
        for(let k=0;k<9;k++){
          let z0 = ((k + flow) / 9); let z1 = Math.min(1, z0 + 0.055);
          if(z0 >= 1) continue;
          const y0 = RIDE_H + Math.pow(z0, 1.7) * (H - RIDE_H), y1 = RIDE_H + Math.pow(z1, 1.7) * (H - RIDE_H);
          const x0 = 180 + lane * (60 + z0 * 240), x1 = 180 + lane * (60 + z1 * 240);
          c.lineWidth = 1.5 + z0 * 4; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
        }
      }
      // 도로 가장자리 네온
      c.strokeStyle = '#c6ff4d'; c.lineWidth = 3; c.beginPath(); c.moveTo(140, RIDE_H); c.lineTo(8, H); c.stroke(); c.beginPath(); c.moveTo(220, RIDE_H); c.lineTo(352, H); c.stroke();
      c.restore();
    },
    drawObj(c, o, t){
      const z = Math.max(0, Math.min(1, o.z));
      const y = RIDE_H + Math.pow(z, 1.7) * (H - RIDE_H) * 0.92 + 30;
      const scale = 0.25 + z * 1.05;
      const x = this.laneX(o.lane) * (0.22 + 0.78 * z) + 180 * (1 - (0.22 + 0.78 * z));
      c.save(); c.translate(x, y); c.scale(scale, scale);
      if(o.kind === 'coin'){
        c.beginPath(); c.arc(0, 0, 17, 0, Math.PI*2); c.fillStyle = '#ffd166'; c.fill();
        c.strokeStyle = '#b8860b'; c.lineWidth = 3; c.stroke();
        txt(c, '₩', 0, 1, {size:17, color:'#7a5200'});
      } else if(o.kind === 'cone'){
        c.fillStyle = '#ff7a1c'; c.beginPath(); c.moveTo(0, -30); c.lineTo(20, 22); c.lineTo(-20, 22); c.closePath(); c.fill();
        c.fillStyle = '#fff'; c.fillRect(-13, -4, 26, 8);
        c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(0, 26, 24, 7, 0, 0, Math.PI*2); c.fill();
      } else if(o.kind === 'barrier'){
        rr(c, -34, -18, 68, 34, 6); c.fillStyle = '#ffd166'; c.fill();
        for(let i=0;i<4;i++){ c.fillStyle = i%2 ? '#1a1c26' : '#ff9f1c'; c.fillRect(-34 + i*17, -18, 17, 34); }
        c.strokeStyle = '#1a1c26'; c.lineWidth = 3; rr(c, -34, -18, 68, 34, 6); c.stroke();
      } else {
        // 뒤에서 본 자동차
        rr(c, -28, -34, 56, 60, 12); c.fillStyle = o.col; c.fill();
        rr(c, -22, -24, 44, 22, 7); c.fillStyle = 'rgba(12,18,34,.85)'; c.fill();
        c.fillStyle = '#ff2d4a'; c.fillRect(-24, 8, 16, 7); c.fillRect(8, 8, 16, 7);
        c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(-25, 22, 12, 12); c.fillRect(13, 22, 12, 12);
      }
      c.restore();
    }
  };
  return g;
}
function drawRideBg(c, t, s){
  const gr = c.createLinearGradient(0, 0, 0, RIDE_H + 30); gr.addColorStop(0, '#070b1e'); gr.addColorStop(0.7, '#1a1240'); gr.addColorStop(1, '#3a1c54');
  c.fillStyle = gr; c.fillRect(0, 0, W, H);
  // 스카이라인
  for(let i=0;i<16;i++){
    const bw = 18 + (i*13)%20, bh = 24 + (i*29)%70, x = (i*24 + (s ? -s.dist*6 % 24 : 0)) % (W + 30) - 15;
    c.fillStyle = i%2 ? '#0d1330' : '#0a0e24'; c.fillRect(x, RIDE_H - bh, bw, bh);
    for(let wy = RIDE_H - bh + 6; wy < RIDE_H - 4; wy += 9) for(let wx = x + 4; wx < x + bw - 4; wx += 7){ c.fillStyle = ((wx + wy) % 3) ? 'rgba(255,220,150,.65)' : 'rgba(120,180,255,.55)'; c.fillRect(wx, wy, 3, 4); }
  }
  // 가로등 불빛
  c.fillStyle = 'rgba(255,190,120,.18)'; c.fillRect(0, RIDE_H - 6, W, 12);
  // 반짝이는 속도감 효과 (부스트 중)
  if(s && s.boosting && s.boost > 0){ for(let i=0;i<12;i++){ const x = (i*37 + 11) % W, y = RIDE_H + ((i*53 + t*900) % (H - RIDE_H)); c.strokeStyle = 'rgba(255,240,200,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 26); c.stroke(); } }
}
function drawBikeSprite(c, x, y, sc, leanX, blink){
  c.save(); c.translate(x, y); c.scale(sc, sc); c.rotate((leanX || 0) * 0.004);
  if(blink) c.globalAlpha = 0.55;
  // 그림자
  c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(0, 30, 26, 10, 0, 0, Math.PI*2); c.fill();
  // 뒷바퀴
  rr(c, -7, 8, 14, 30, 6); c.fillStyle = '#0b0c12'; c.fill();
  // 차체 (빨간 바이크)
  rr(c, -16, -6, 32, 32, 10); c.fillStyle = '#e63946'; c.fill();
  rr(c, -12, 10, 24, 16, 6); c.fillStyle = '#b3202c'; c.fill();
  // 라이더 자켓
  c.beginPath(); c.ellipse(0, -18, 17, 14, 0, 0, Math.PI*2); c.fillStyle = '#20232e'; c.fill();
  // 헬멧
  c.beginPath(); c.arc(0, -34, 12, 0, Math.PI*2); c.fillStyle = '#f0f2f7'; c.fill();
  c.beginPath(); c.arc(0, -34, 12, Math.PI, Math.PI*2); c.fillStyle = '#c8ccd8'; c.fill();
  // 미러
  for(const s of [-1, 1]){ c.fillStyle = '#1a1c26'; c.fillRect(s*17 - 2, -24, 4, 10); c.fillStyle = '#5ce1e6'; c.fillRect(s*17 - 4, -27, 8, 4); }
  // 테일 램프
  rr(c, -8, 22, 16, 5, 2); c.fillStyle = '#ff2d4a'; c.fill();
  // 배기 불꽃
  c.fillStyle = 'rgba(255,170,60,.85)'; c.beginPath(); c.moveTo(-5, 26); c.lineTo(0, 38 + Math.sin(performance.now()*0.03)*4); c.lineTo(5, 26); c.closePath(); c.fill();
  c.restore();
}

/* ============================================================
   셸 — 열기 · 시작 · 종료 · 결과 · 현금 표시
   ============================================================ */
const FACTORY = {claw:createClaw, shoot:createShoot, basket:createBasket, ride:createRide};

function syncCash(){
  const G = SR.G; if(!G) return;
  const el = $('mgCash'); if(el) el.textContent = U.won(G.cash);
}
function clearControls(){
  const box = $('mgControls'); box.innerHTML = '';
  box.style.display = '';
}
function stop(){ if(raf){ cancelAnimationFrame(raf); raf = 0; } }

function buildReadyControls(){
  const box = $('mgControls'); box.innerHTML = '';
  const G = SR.G;
  const start = document.createElement('button');
  start.id = 'mgStart'; start.className = 'btn buy';
  const can = G && G.cash >= cur.cost;
  start.textContent = can ? ('▶ 시작하기 · ' + won(cur.cost)) : ('잔액 부족 (필요 ' + won(cur.cost) + ')');
  if(!can) start.disabled = true;
  start.addEventListener('click', ()=>{ startPlay(); });
  box.appendChild(start);
  const closeB = document.createElement('button'); closeB.className = 'btn ghost'; closeB.textContent = '닫기';
  closeB.addEventListener('click', close);
  box.appendChild(closeB);
  const info = $('mgInfo');
  info.innerHTML = cur.info + (can ? '' : '<br><b style="color:#ff9aa8">현금이 부족해요 — 배달을 뛰거나 포인트를 모아 오세요!</b>');
}

function startPlay(){
  const G = SR.G;
  if(!G || G.cash < cur.cost){ API().toast('💸 현금이 부족해요! (' + won(cur.cost) + ' 필요)', 'warn'); API().sfx('err'); return; }
  if(!API().charge(cur.cost)) return;
  syncCash();
  cur.reset(); cur.phase = 'play'; cur.t = 0; cur.over = false;
  $('mgResult').classList.add('hidden'); $('mgResult').innerHTML = '';
  clearControls();
  cur.buildControls($('mgControls'));
  API().sfx('coin');
  lastT = performance.now() / 1000;
}

function finishGame(){
  if(cur.phase !== 'play') return;
  cur.phase = 'end';
  let r = {win:false, icon:cur.icon, title:'게임 종료', sub:'', note:''};
  try{ r = cur.getResult() || r; }catch(e){ r.sub = '결과 처리 오류: ' + e.message; }
  syncCash();
  API().sfx(r.win ? 'win' : 'lose');
  const box = $('mgResult');
  let h = '<div class="mr-ico">' + (r.icon || cur.icon) + '</div>'
    + '<div class="mr-title">' + (r.title || '') + '</div>'
    + (r.sub ? '<div class="mr-sub">' + r.sub + '</div>' : '')
    + (r.amount ? '<div class="mr-amount">+' + won(r.amount) + '</div>' : '')
    + (r.note ? '<div class="mr-note">' + r.note + '</div>' : '');
  box.innerHTML = h;
  box.classList.remove('hidden');
  // 다시 하기 / 닫기 버튼
  const cbox = $('mgControls'); cbox.innerHTML = '';
  const again = document.createElement('button'); again.id = 'mgAgain'; again.className = 'btn buy';
  const G = SR.G; const can = G && G.cash >= cur.cost;
  again.textContent = can ? ('🔁 한 번 더 · ' + won(cur.cost)) : '잔액 부족';
  again.disabled = !can;
  again.addEventListener('click', ()=>{ box.classList.add('hidden'); box.innerHTML = ''; startPlay(); });
  cbox.appendChild(again);
  const closeB = document.createElement('button'); closeB.className = 'btn ghost'; closeB.textContent = '나가기';
  closeB.addEventListener('click', close);
  cbox.appendChild(closeB);
}

function loop(ms){
  raf = requestAnimationFrame(loop);
  if(!cur) return;
  const t = ms / 1000; let dt = Math.min(0.05, Math.max(0.001, t - lastT)); lastT = t;
  if(cur.phase === 'play'){
    cur.t += dt;
    cur.update(dt, cur.t);
  }
  if(ctx){
    ctx.clearRect(0, 0, W, H);
    if(cur.phase === 'ready') cur.drawIntro(ctx, t);
    else cur.draw(ctx, cur.t, dt);
  }
  if(cur.phase === 'play' && cur.isOver()) finishGame();
}

function open(id){
  const f = FACTORY[id]; if(!f || !SR.GameAPI) return;
  stop();
  cur = f();
  cur.phase = 'ready'; cur.t = 0; cur.over = false;
  cur.reset();
  $('mgTitle').textContent = cur.icon + ' ' + cur.name;
  $('mgSub').textContent = '1회 ' + won(cur.cost) + ' · ' + cur.prize;
  $('mgResult').classList.add('hidden'); $('mgResult').innerHTML = '';
  syncCash();
  $('mgWrap').classList.remove('hidden'); $('mgWrap').setAttribute('aria-hidden', 'false');
  buildReadyControls();
  lastT = performance.now() / 1000;
  raf = requestAnimationFrame(loop);
}
function close(){
  stop();
  if(cur && cur.phase === 'play'){ /* 진행 중 닫기 = 포기(환불 없음) */ }
  cur = null;
  const w = $('mgWrap'); if(w){ w.classList.add('hidden'); w.setAttribute('aria-hidden', 'true'); }
  if(SR.GameAPI) SR.GameAPI.save();
  if(window.SR && SR.GameAPI) SR.GameAPI.toast('🎮 오락실 게임을 나왔어요', null, 1500);
}

/* 이벤트 연결 */
if(cv){
  const toXY = e=>{ const r = cv.getBoundingClientRect(); return {x:(e.clientX - r.left) / r.width * W, y:(e.clientY - r.top) / r.height * H}; };
  cv.addEventListener('pointerdown', e=>{ if(!cur || cur.phase !== 'play') return; e.preventDefault(); const p = toXY(e); if(cur.onPointer) cur.onPointer(p.x, p.y, 'down'); });
  cv.addEventListener('pointermove', e=>{ if(!cur || cur.phase !== 'play' || !cur.onPointer) return; const p = toXY(e); cur.onPointer(p.x, p.y, 'move'); });
  cv.addEventListener('pointerup', e=>{ if(!cur || cur.phase !== 'play' || !cur.onPointer) return; const p = toXY(e); cur.onPointer(p.x, p.y, 'up'); });
  cv.addEventListener('pointercancel', e=>{ if(!cur || cur.phase !== 'play' || !cur.onPointer) return; const p = toXY(e); cur.onPointer(p.x, p.y, 'up'); });
}
const closeBtn = $('mgClose'); if(closeBtn) closeBtn.addEventListener('click', close);
const bgBtn = $('mgBg'); if(bgBtn) bgBtn.addEventListener('click', close);

SR.MG = {
  open: open, close: close,
  isOpen(){ const w = $('mgWrap'); return !!(cur && w && !w.classList.contains('hidden')); },
  cur: ()=>cur,
  pause(on){ if(!cur) return; if(on && cur.phase === 'play') cur.phase = 'paused'; else if(!on && cur.phase === 'paused'){ cur.phase = 'play'; lastT = performance.now() / 1000; } },
  games: { claw:{cost:10000}, shoot:{cost:20000}, basket:{cost:15000}, ride:{cost:15000} },
  _startPlay: startPlay,
  _finish: finishGame
};
})();
