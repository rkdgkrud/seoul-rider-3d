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
const CLAW_TOP_Y = 98, CLAW_DROP_Y = 322, CLAW_PERFECT = 6, CLAW_EDGE = 14, CLAW_EDGE_P = 0.32;
function clampN(v, a, b){ return Math.max(a, Math.min(b, v)); }
/* ⌨️ v153 — 미니게임 4종 키보드 조작 헬퍼(minigames.js 단일 소스 · 사전 프로브 실측: buildControls 버튼이 pointerdown 뿐이라 Enter/Space 무반응)
   · kbHold: 홀드 버튼(인형뽑기 ◀ ▶ · 라이딩 ⚡ 부스터) — Enter/Space keydown=누름(반복 무시) · keyup/blur=뗌
   · kbTap: 탭 버튼(집게 내리기 · 🏀 슛!) — Enter/Space keydown=1회 실행(반복 무시) · keyup 기본 click 차단
   · 키 이벤트는 버튼에서 stopPropagation → main.js window keydown 의 Enter(실내 스팟)·Space/Arrow 가로채기와 겹침 0 · 새 노드/버튼/저장 키 0 */
const MG_KB_KEYS = ['Enter', ' ', 'Spacebar'];
function mgKbKey(e){ return MG_KB_KEYS.indexOf(e.key) >= 0; }
function kbHold(b, on, off){
  b.addEventListener('keydown', e=>{ if(!mgKbKey(e)) return; e.preventDefault(); e.stopPropagation(); if(e.repeat) return; on(); b.classList.add('pressed'); });
  const rel = e=>{ if(e.type === 'keyup'){ if(!mgKbKey(e)) return; e.preventDefault(); e.stopPropagation(); } if(off) off(); b.classList.remove('pressed'); };
  b.addEventListener('keyup', rel); b.addEventListener('blur', rel);
}
function kbTap(b, on){
  b.addEventListener('keydown', e=>{ if(!mgKbKey(e)) return; e.preventDefault(); e.stopPropagation(); if(!e.repeat) on(); });
  b.addEventListener('keyup', e=>{ if(!mgKbKey(e)) return; e.preventDefault(); e.stopPropagation(); });
}
function hexToRgb(hex){
  const h = hex.replace('#',''); const n = parseInt(h.length === 3 ? h.split('').map(c=>c+c).join('') : h, 16);
  return { r:(n>>16)&255, g:(n>>8)&255, b:n&255 };
}
function shadeCol(hex, amt){
  const c = hexToRgb(hex); let r = c.r, g = c.g, b = c.b;
  if(amt >= 0){ r += (255-r)*amt; g += (255-g)*amt; b += (255-b)*amt; }
  else { const k = 1 + amt; r *= k; g *= k; b *= k; }
  return 'rgb(' + Math.round(Math.max(0,Math.min(255,r))) + ',' + Math.round(Math.max(0,Math.min(255,g))) + ',' + Math.round(Math.max(0,Math.min(255,b))) + ')';
}
function createClaw(){
  const toys = [];
  const defs = [
    {x:84,  y:330, r:17.0, type:'shiba',  col:'#e8a55c', back:true},
    {x:136, y:326, r:16.5, type:'panda',  col:'#f1f4ff', back:true},
    {x:188, y:332, r:17.0, type:'bear',   col:'#c98a5a', back:true},
    {x:240, y:328, r:16.5, type:'cat',    col:'#b8a8ff', back:true},
    {x:56,  y:360, r:18.5, type:'cat',    col:'#ff8fc7', back:false},
    {x:104, y:357, r:18.5, type:'rabbit', col:'#f7f1e8', back:false},
    {x:152, y:363, r:19.0, type:'bear',   col:'#d99b63', back:false},
    {x:200, y:359, r:18.5, type:'shiba',  col:'#f2b866', back:false},
    {x:248, y:365, r:17.5, type:'star',   col:'#ffe066', back:false}
  ];
  defs.forEach((d, i)=>toys.push(Object.assign({bx:d.x, by:d.y, phase:i*1.37, gone:false}, d)));
  const g = {
    id:'claw', name:'인형뽑기', icon:'🧸', cost:10000, prize:'캐릭터 스킨 · 내 집 가구',
    info:'<b>◀ ▶ 버튼을 누르고 있으면</b> 집게가 움직여요 — <b>[집게 내리기]</b>로 낚기! 집게가 살짝 흔들려요 — 정중앙(±6px)은 100% 확정, 살짝 빗나가면(±14px) 32% 확률! 성공하면 <b>캐릭터 얼굴 코스메틱(6종)</b> 또는 <b>내 집 가구(6종)</b>을 랜덤 획득! (전 경품 수집 시 ₩50,000)<span class="mg-kbhint">⌨️ 키보드: ◀ ▶ 버튼에 포커스 후 Enter 누르고 있기 · [집게 내리기] Enter</span>',
    phase:'ready', t:0,
    st:null, toys:toys,
    reset(){
      this.t = 0;
      for(const toy of toys){ toy.gone = false; toy.x = toy.bx; toy.y = toy.by; }
      this.st = {x:180, y:CLAW_TOP_Y, dir:0, dragX:null, ph:'aim', timer:0, open:1, grabbed:null, slip:false, success:false, dx:999, reward:null, hint:'', swayOff:0, falling:[], grabOff:0, grabTime:0, target:null};
    },
    buildControls(box){
      const btn = (label, cls, on, off)=>{ const b = document.createElement('button'); b.className = 'btn hold ' + cls; b.textContent = label;
        const down = e=>{ e.preventDefault(); on(); b.classList.add('pressed'); };
        const up = ()=>{ if(off) off(); b.classList.remove('pressed'); };
        b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
        if(off) kbHold(b, on, off); else kbTap(b, on);   // ⌨️ v153 — 버튼 포커스 후 Enter/Space
        box.appendChild(b); return b; };
      btn('◀ 왼쪽', 'cyan', ()=>{ if(this.st) this.st.dir = -1; API().sfx('motor'); }, ()=>{ if(this.st && this.st.dir < 0) this.st.dir = 0; });
      btn('집게 내리기', 'gold', ()=>this.drop(), null);
      btn('오른쪽 ▶', 'cyan', ()=>{ if(this.st) this.st.dir = 1; API().sfx('motor'); }, ()=>{ if(this.st && this.st.dir > 0) this.st.dir = 0; });
    },
    drop(){
      const s = this.st; if(!s || s.ph !== 'aim') return;
      // 흔들리는 순간의 실제 위치를 고정해 낙하 시작 (화면상 점프 없음)
      s.x = clampN(s.x + (s.swayOff || 0), 40, 316); s.swayOff = 0;
      s.ph = 'down'; s.dir = 0; s.dragX = null; s.target = null; s.dx = 999;
      API().sfx('claw_down');
    },
    onPointer(x, y, kind){
      const s = this.st; if(!s || s.ph !== 'aim') return;
      if(kind === 'down'){ s.dragX = x; }
      else if(kind === 'up'){ s.dragX = null; }
    },
    update(dt, t){
      const s = this.st; if(!s) return;
      this.t = t;
      // 집다가 놓친 인형 물리 낙하
      for(const f of s.falling){
        f.vy += 920 * dt; f.y += f.vy * dt;
        if(f.y >= f.homeY){
          f.y = f.homeY;
          if(f.bounce > 0 && Math.abs(f.vy) > 130){ f.vy = -f.vy * 0.3; f.bounce--; }
          else { f.done = true; f.toy.y = f.homeY; }
        }
        f.toy.y = f.y;
      }
      s.falling = s.falling.filter(f=>!f.done);
      if(s.ph === 'aim'){
        if(s.dir) s.x = clampN(s.x + s.dir * 165 * dt, 40, 316);
        if(s.dragX != null){ const d = s.dragX - s.x; if(Math.abs(d) > 2) s.x = clampN(s.x + Math.sign(d) * Math.min(Math.abs(d), 230 * dt), 40, 316); }
        s.swayOff = Math.sin(t*3.15)*2.2 + Math.sin(t*5.2 + 0.7)*0.8; // ±3px 미세 스웨이
        s.open = 1;
      } else if(s.ph === 'down'){
        s.swayOff = 0;
        s.y += 330 * dt;
        if(s.y >= CLAW_DROP_Y){
          s.y = CLAW_DROP_Y; s.ph = 'grab'; s.timer = 0;
          let best = null, bd = 1e9;
          for(const toy of toys){ if(toy.gone) continue; const dd = Math.abs(toy.x - s.x); if(dd < bd){ bd = dd; best = toy; } }
          s.target = best; s.dx = bd;
          let ok = false;
          if(best){
            if(bd <= CLAW_PERFECT) ok = true;
            else if(bd <= CLAW_EDGE) ok = Math.random() < CLAW_EDGE_P;
          }
          s.success = ok;
          API().sfx('claw_bite');
          API().sfx(ok ? 'ok' : 'tap');
        }
      } else if(s.ph === 'grab'){
        s.timer += dt; s.open = Math.max(0.14, 1 - s.timer / 0.26);
        if(s.timer >= 0.36){
          if(s.success && s.target){
            s.grabbed = s.target; s.grabOff = s.y - s.target.y; s.slip = false; s.grabTime = 0;
            s.hint = s.dx <= CLAW_PERFECT ? '정중앙! 완벽하게 집었다!' : '아슬아슬! 살짝 빗나갔지만 성공!';
          } else if(s.target && s.dx <= 24){
            s.grabbed = s.target; s.grabOff = s.y - s.target.y; s.slip = true; s.grabTime = 0;
            s.hint = '살짝 걸렸는데… 흔들흔들!';
          } else {
            s.hint = s.dx <= CLAW_EDGE ? '앗, 손끝에서 미끄러졌어요…' : '앗, 미끄러졌어요…';
          }
          s.ph = 'up'; s.timer = 0;
          API().sfx('claw_up');
        }
      } else if(s.ph === 'up'){
        s.y -= 270 * dt;
        if(s.grabbed){
          s.grabbed.y = s.y - (s.grabOff || 0); s.grabbed.x = s.x; s.grabTime += dt;
          if(s.slip && (s.y <= 214 || Math.random() < dt * 2.0)){
            const tg = s.grabbed;
            s.falling.push({toy:tg, y:tg.y, vy:50, homeY:tg.by, bounce:2});
            s.grabbed = null; s.slip = false; s.hint = '앗! 집게에서 떨어졌어요…';
            API().sfx('fall'); API().sfx('buzz');
          }
        }
        if(s.y <= CLAW_TOP_Y){
          s.y = CLAW_TOP_Y;
          if(s.success){ s.ph = 'move'; API().sfx('fanfare'); API().sfx('coin'); this.pickReward(); }
          else { s.ph = 'end'; this.over = true; API().sfx('fall'); }
        }
      } else if(s.ph === 'move'){
        s.x = Math.min(302, s.x + 210 * dt);
        if(s.grabbed){ s.grabbed.x = s.x; s.grabbed.y = s.y - s.grabOff; s.grabTime += dt; }
        if(s.x >= 302){ s.ph = 'release'; s.timer = 0; }
      } else if(s.ph === 'release'){
        s.timer += dt;
        if(s.grabbed){
          const tg = s.grabbed; tg.x = s.x;
          s.grabOff += 540 * dt; tg.y = s.y - s.grabOff;
          if(tg.y > 398) tg.gone = true;
        }
        if(s.timer > 0.62){ s.ph = 'end'; this.over = true; }
      }
    },
    pickReward(){
      const G = SR.G;
      const pool = [];
      for(const c of D.cosmetics) if(!G.cosmetics.includes(c.id)) pool.push({id:c.id, kind:'cos', name:c.name, icon:c.icon, desc:c.desc});
      for(const f of D.furniture) if(!G.furniture.includes(f.id)) pool.push({id:f.id, kind:'fur', name:f.name, icon:f.icon, desc:f.desc});
      if(!pool.length){ this.st.reward = {cash:50000}; return; }
      this.st.reward = pool[Math.floor(Math.random() * pool.length)];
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
      return {win:false, icon:'🧸', title:'아쉽게 놓쳤어요!', sub:'집게가 정확히 물지 못했어요', note:'정중앙(±6px)에 맞추면 100% 성공! 다시 도전해 보세요.'};
    },
    drawIntro(c, t){
      drawClawBg(c, t);
      this.drawToys(c, t, null);
      drawClawRig(c, 180, 108 + Math.sin(t*2)*8, 1, null, null);
      drawClawFront(c, t);
    },
    draw(c, t, dt){
      drawClawBg(c, t);
      const s = this.st;
      this.drawToys(c, t, s);
      const ax = s.x + (s.ph === 'aim' ? (s.swayOff || 0) : 0);
      // 바닥 투영 그림자 (깊이감)
      const hK = clampN((CLAW_DROP_Y - s.y) / (CLAW_DROP_Y - CLAW_TOP_Y), 0, 1);
      c.save(); c.globalAlpha = 0.16 + (1 - hK) * 0.24; c.fillStyle = '#04020c';
      c.beginPath(); c.ellipse(ax, 384, 20 - (1 - hK) * 7, 5.5 - (1 - hK) * 2, 0, 0, Math.PI * 2); c.fill(); c.restore();
      // 조준 가이드
      if(s.ph === 'aim'){
        c.save(); c.strokeStyle = 'rgba(255,224,102,.42)'; c.setLineDash([5,6]); c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(ax, s.y + 30); c.lineTo(ax, 382); c.stroke(); c.restore();
        // 조준점 링
        c.save(); c.strokeStyle = 'rgba(255,224,102,.55)'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(ax, 382, 5, 0, Math.PI*2); c.stroke(); c.restore();
      }
      drawClawRig(c, ax, s.y, s.open, s.grabbed, s);
      drawClawFront(c, t);
      drawClawStatus(c, s);
    },
    drawToys(c, t, s){
      for(const toy of toys){
        if(toy.gone) continue;
        if(s && s.grabbed === toy && (s.ph === 'up' || s.ph === 'move' || s.ph === 'release')) continue;
        const moving = s && s.ph === 'aim';
        const bob = moving ? Math.sin(t*1.8 + toy.phase)*0.8 : Math.sin(t*2.0 + toy.phase)*1.5;
        const ty = toy.y + bob;
        c.save(); c.globalAlpha = toy.back ? 0.25 : 0.36; c.fillStyle = '#05030e';
        c.beginPath(); c.ellipse(toy.x, ty + toy.r*0.94 + 3, toy.r*0.98, toy.r*0.3, 0, 0, Math.PI*2); c.fill(); c.restore();
        drawPlush(c, toy.x, ty, toy.r, toy.col, toy.type, {back: toy.back, rot: Math.sin(t*1.5 + toy.phase)*0.03});
      }
      if(s && s.grabbed && (s.ph === 'up' || s.ph === 'move' || s.ph === 'release')){
        const g = s.grabbed;
        const amt = s.slip ? 0.34 : 0.16;
        drawPlush(c, g.x, g.y, g.r, g.col, g.type, {grabbed: true, rot: Math.sin((s.grabTime || 0) * 15) * amt});
      }
    }
  };
  return g;
}
function drawClawBg(c, t){
  // 배경 벽
  const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#180a2e'); bg.addColorStop(0.5, '#1b1238'); bg.addColorStop(1, '#0a0718');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  for(let i=0;i<3;i++){ const gx = 40 + i*140, gy = 30 + (i%2)*35; const gg = c.createRadialGradient(gx, gy, 2, gx, gy, 110); gg.addColorStop(0, i%2?'rgba(92,225,230,.13)':'rgba(255,126,182,.15)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gg; c.fillRect(gx-110, gy-110, 220, 220); }

  // 상단 마퀴 간판 (상태 문구와 완전히 분리)
  const sg = c.createLinearGradient(0, 4, 0, 40); sg.addColorStop(0, '#ff9ccf'); sg.addColorStop(.45, '#c05cff'); sg.addColorStop(1, '#5a2398');
  rr(c, 22, 4, 316, 36, 11); c.fillStyle = sg; c.fill();
  c.strokeStyle = '#ffe0a8'; c.lineWidth = 2; c.stroke();
  rr(c, 27, 8, 306, 28, 8); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.stroke();
  // 마퀴 전구
  for(let i=0;i<15;i++){
    const x = 32 + i*21.2, on = 0.35 + 0.65 * (0.5 + 0.5*Math.sin(t*4 + i*0.8));
    c.save(); c.globalAlpha = on; c.fillStyle = i%2 ? '#ffe9a8' : '#ffd0ec'; c.shadowColor = '#ffd166'; c.shadowBlur = 8;
    c.beginPath(); c.arc(x, 9, 2, 0, Math.PI*2); c.fill(); c.beginPath(); c.arc(x, 35, 2, 0, Math.PI*2); c.fill(); c.restore();
  }
  txt(c, '🧸 인형뽑기', W/2, 22, {size:17, color:'#fff7fd', shadow:'#ff3d8d', blur:12, stroke:'rgba(60,10,70,.35)', sw:3});

  // 글로시 메탈 캐비닛 프레임
  const fr = c.createLinearGradient(12, 66, 348, 478);
  fr.addColorStop(0, '#ffc2e0'); fr.addColorStop(.18, '#d46cd6'); fr.addColorStop(.45, '#7a35b8'); fr.addColorStop(.7, '#b45fd6'); fr.addColorStop(1, '#4a1d7c');
  rr(c, 12, 66, 336, 412, 22); c.fillStyle = fr; c.fill();
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 2; c.stroke();
  // 프레임 하이라이트 / 그림자 베벨
  rr(c, 17, 71, 326, 402, 18); c.strokeStyle = 'rgba(40,10,70,.5)'; c.lineWidth = 2; c.stroke();
  c.save(); c.globalAlpha = .35; rr(c, 14, 68, 332, 8, 4); c.fillStyle = '#fff'; c.fill(); c.restore();

  // 유리 진열장 내부
  rr(c, 24, 78, 312, 322, 14); c.fillStyle = '#100b26'; c.fill();
  const ig = c.createLinearGradient(0, 78, 0, 400); ig.addColorStop(0, '#2c1954'); ig.addColorStop(.48, '#1a1238'); ig.addColorStop(1, '#0e0a24');
  rr(c, 26, 80, 308, 318, 12); c.fillStyle = ig; c.fill();
  // 내부 백패널 네온 라인
  c.save(); c.strokeStyle = 'rgba(255,126,182,.18)'; c.lineWidth = 2;
  rr(c, 34, 104, 292, 236, 10); c.stroke();
  for(let i=0;i<8;i++){ const x = 46 + i*38; c.strokeStyle = 'rgba(255,255,255,.035)'; c.beginPath(); c.moveTo(x, 108); c.lineTo(x, 338); c.stroke(); }
  // 별 반짝이
  for(let i=0;i<12;i++){ const x = 42 + (i*67)%268, y = 112 + (i*53)%200; star(c, x, y, 2 + (i%3)*0.8, 'rgba(255,255,255,' + (0.10 + 0.12*Math.sin(t*2+i)) + ')', 4); }
  c.restore();

  // 진열장 바닥면
  c.save();
  const fl = c.createLinearGradient(0, 336, 0, 400); fl.addColorStop(0, 'rgba(92,72,160,.42)'); fl.addColorStop(.5, 'rgba(56,38,110,.55)'); fl.addColorStop(1, 'rgba(22,14,48,.85)');
  c.beginPath(); c.moveTo(32, 334); c.lineTo(324, 334); c.lineTo(332, 398); c.lineTo(28, 398); c.closePath(); c.fillStyle = fl; c.fill();
  c.strokeStyle = 'rgba(200,180,255,.22)'; c.lineWidth = 1; c.beginPath(); c.moveTo(32, 334); c.lineTo(324, 334); c.stroke();
  // 바닥 원근 격자
  c.strokeStyle = 'rgba(255,255,255,.045)';
  for(let i=1;i<6;i++){ c.beginPath(); c.moveTo(32 + 292*(i/6), 334); c.lineTo(28 + 304*(i/6), 398); c.stroke(); }
  c.beginPath(); c.moveTo(31, 356); c.lineTo(325, 356); c.stroke();
  c.restore();

  // 상단 도르래 레일 (금속)
  const rl = c.createLinearGradient(0, 86, 0, 96); rl.addColorStop(0, '#f2f6ff'); rl.addColorStop(.35, '#9aa5bd'); rl.addColorStop(.7, '#4a546e'); rl.addColorStop(1, '#252c40');
  rr(c, 34, 87, 292, 8, 4); c.fillStyle = rl; c.fill();
  c.strokeStyle = 'rgba(8,10,22,.75)'; c.lineWidth = 1; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.65)'; c.fillRect(38, 88.5, 284, 1.2);
  for(const bx of [38, 322]){ c.fillStyle = '#1a2032'; c.beginPath(); c.arc(bx, 91, 2.4, 0, Math.PI*2); c.fill(); }

  // 경품 출구 슈트 (진열장 안쪽 어둠)
  rr(c, 279, 347, 48, 46, 8); c.fillStyle = '#05040b'; c.fill();
  c.strokeStyle = '#b9c4da'; c.lineWidth = 2.5; c.stroke();
  rr(c, 283, 351, 40, 38, 5); c.fillStyle = '#020208'; c.fill();
  const chg = c.createLinearGradient(0, 347, 0, 365); chg.addColorStop(0, 'rgba(198,255,77,.22)'); chg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = chg; c.fillRect(281, 349, 44, 18);
}

function drawClawFront(c, t){
  // 좌우 네온 LED 스트립 (빛나는 점등)
  for(const sx of [21, 339]){
    const col = sx < 180 ? '#ff5fa2' : '#5ce1e6';
    c.save(); c.shadowColor = col; c.shadowBlur = 12; c.fillStyle = col;
    c.globalAlpha = 0.65 + 0.3 * Math.sin(t*3 + (sx<180?0:1.5));
    rr(c, sx-1.5, 86, 3, 306, 1.5); c.fill();
    c.globalAlpha = 0.9;
    for(let i=0;i<13;i++){ const y = 96 + i*23; c.beginPath(); c.arc(sx, y, 2.1, 0, Math.PI*2); c.fill(); }
    c.restore();
  }
  // 유리창 대각선 반사광
  c.save(); rr(c, 24, 78, 312, 322, 14); c.clip();
  c.fillStyle = 'rgba(255,255,255,.075)';
  c.beginPath(); c.moveTo(36, 78); c.lineTo(102, 78); c.lineTo(226, 400); c.lineTo(160, 400); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.045)';
  c.beginPath(); c.moveTo(122, 78); c.lineTo(148, 78); c.lineTo(272, 400); c.lineTo(246, 400); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.035)';
  c.beginPath(); c.moveTo(274, 78); c.lineTo(318, 78); c.lineTo(336, 170); c.lineTo(336, 230); c.closePath(); c.fill();
  const gl = c.createLinearGradient(0, 78, 0, 180); gl.addColorStop(0, 'rgba(255,255,255,.14)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gl; c.fillRect(24, 78, 312, 100);
  c.restore();
  // 유리 테두리 하이라이트
  rr(c, 24, 78, 312, 322, 14); c.strokeStyle = 'rgba(190,230,255,.42)'; c.lineWidth = 2; c.stroke();
  rr(c, 28, 82, 304, 314, 11); c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 1; c.stroke();

  // 하단 조작 데크 (금속)
  const dk = c.createLinearGradient(0, 402, 0, 478); dk.addColorStop(0, '#45206c'); dk.addColorStop(.4, '#2c154e'); dk.addColorStop(1, '#150b2a');
  rr(c, 17, 402, 326, 72, 14); c.fillStyle = dk; c.fill();
  c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1.5; c.stroke();
  const trim = c.createLinearGradient(0, 400, 0, 408); trim.addColorStop(0, '#f0f5ff'); trim.addColorStop(.5, '#8f9bb6'); trim.addColorStop(1, '#3a4260');
  c.fillStyle = trim; c.fillRect(22, 400, 316, 6);
  // 슈트 앞턱 (PRIZE)
  const lip = c.createLinearGradient(0, 392, 0, 401); lip.addColorStop(0, '#dfe7f7'); lip.addColorStop(.5, '#8590ab'); lip.addColorStop(1, '#394159');
  rr(c, 276, 391, 54, 9, 4); c.fillStyle = lip; c.fill(); c.strokeStyle = 'rgba(8,10,20,.65)'; c.lineWidth = 1; c.stroke();

  // 조이스틱 (왼쪽)
  c.save();
  c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(64, 459, 25, 9, 0, 0, Math.PI*2); c.fill();
  const jb = c.createLinearGradient(0, 448, 0, 466); jb.addColorStop(0, '#cfd8ea'); jb.addColorStop(.5, '#69748e'); jb.addColorStop(1, '#252c40');
  c.beginPath(); c.ellipse(64, 454, 20, 7.5, 0, 0, Math.PI*2); c.fillStyle = jb; c.fill(); c.strokeStyle = 'rgba(8,10,20,.7)'; c.lineWidth = 1; c.stroke();
  const stg = c.createLinearGradient(62, 428, 72, 450); stg.addColorStop(0, '#f4f7ff'); stg.addColorStop(.45, '#8c98b4'); stg.addColorStop(1, '#343c55');
  c.strokeStyle = stg; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(64, 452); c.lineTo(69, 431); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(63, 450); c.lineTo(67.5, 432); c.stroke();
  const ball = c.createRadialGradient(65, 423, 2, 69, 428, 12); ball.addColorStop(0, '#ffd0dc'); ball.addColorStop(.35, '#ff5d8f'); ball.addColorStop(1, '#8e164d');
  c.beginPath(); c.arc(69, 428, 10.5, 0, Math.PI*2); c.fillStyle = ball; c.fill(); c.strokeStyle = 'rgba(60,8,35,.75)'; c.lineWidth = 1.2; c.stroke();
  c.restore();

  // 푸시 버튼 (가운데)
  c.save();
  c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(164, 459, 26, 9, 0, 0, Math.PI*2); c.fill();
  const bb = c.createLinearGradient(0, 448, 0, 466); bb.addColorStop(0, '#dfe7f7'); bb.addColorStop(.5, '#737e99'); bb.addColorStop(1, '#2a3148');
  c.beginPath(); c.ellipse(164, 454, 21, 8, 0, 0, Math.PI*2); c.fillStyle = bb; c.fill(); c.strokeStyle = 'rgba(8,10,20,.7)'; c.lineWidth = 1; c.stroke();
  const bgr = c.createRadialGradient(159, 440, 2, 164, 447, 15); bgr.addColorStop(0, '#fff3c4'); bgr.addColorStop(.3, '#ffb14d'); bgr.addColorStop(.7, '#ff5a36'); bgr.addColorStop(1, '#8f1a22');
  c.beginPath(); c.ellipse(164, 446, 13, 9.5, 0, 0, Math.PI*2); c.fillStyle = bgr; c.fill(); c.strokeStyle = 'rgba(70,10,18,.8)'; c.lineWidth = 1.2; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(160, 443, 4.5, 2, -0.4, 0, Math.PI*2); c.fill();
  txt(c, 'PUSH', 164, 469, {size:8, color:'rgba(255,235,200,.75)', weight:800});
  c.restore();

  // PRIZE 금속 명판
  const pp = c.createLinearGradient(0, 415, 0, 447); pp.addColorStop(0, '#eef3ff'); pp.addColorStop(.45, '#9aa6bf'); pp.addColorStop(1, '#4a536d');
  rr(c, 268, 415, 68, 32, 7); c.fillStyle = pp; c.fill(); c.strokeStyle = 'rgba(8,10,20,.7)'; c.lineWidth = 1.5; c.stroke();
  rr(c, 272, 419, 60, 24, 4); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; c.stroke();
  txt(c, 'PRIZE', 302, 431, {size:11, color:'#2a1248', weight:900});
  // 작은 코인 슬롯
  rr(c, 226, 436, 26, 19, 4); c.fillStyle = '#221537'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.stroke();
  c.fillStyle = '#05030a'; c.fillRect(237, 441, 4, 10); c.fillStyle = 'rgba(255,224,102,.75)'; c.fillRect(236, 439, 6, 2);
  // 코너 장식 볼트
  for(const p of [[23,411],[337,411],[23,468],[337,468]]){ c.fillStyle = '#c8d2e8'; c.beginPath(); c.arc(p[0], p[1], 2.4, 0, Math.PI*2); c.fill(); c.fillStyle = 'rgba(10,12,24,.8)'; c.beginPath(); c.arc(p[0], p[1], 1, 0, Math.PI*2); c.fill(); }
}

function drawClawStatus(c, s){
  rr(c, 26, 42, 308, 20, 10); c.fillStyle = 'rgba(7,5,20,.78)'; c.fill();
  c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 1; c.stroke();
  const act = s.ph === 'aim' ? (s.dragX != null ? '드래그 이동 중…' : '◀ ▶ / 드래그 조준 → 집게 내리기')
    : s.ph === 'down' ? '집게 내려가는 중…'
    : s.ph === 'grab' ? '집게가 물었어요!'
    : s.ph === 'up' ? '끌어올리는 중…'
    : s.ph === 'move' ? '경품 구멍으로 이동~'
    : (s.hint || '쏙!');
  const ax = Math.round(s.x + (s.ph === 'aim' ? (s.swayOff || 0) : 0));
  txt(c, '조준 ' + ax + ' · ' + act, W/2, 52.5, {size:10.5, color:'#fff', stroke:'rgba(0,0,0,.65)', sw:3});
}

/* ---------- 입체 봉제인형 렌더러 ---------- */
function drawPlush(c, x, y, r, col, type, opt){
  opt = opt || {};
  const base = opt.back ? shadeCol(col, -0.14) : col;
  const dark = shadeCol(base, -0.46), light = shadeCol(base, 0.58), mid = shadeCol(base, 0.14);
  c.save(); c.translate(x, y); c.rotate(opt.rot || 0); c.scale(opt.back ? 0.94 : 1, opt.back ? 0.94 : 1);
  const line = 'rgba(30,16,46,.55)';

  // 팔·다리 (뒤쪽)
  c.fillStyle = shadeCol(base, -0.26);
  for(const s of [-1, 1]){
    c.beginPath(); c.ellipse(s*r*0.47, r*0.85, r*0.34, r*0.22, s*0.28, 0, Math.PI*2); c.fill();
    c.beginPath(); c.ellipse(s*r*0.90, r*0.14, r*0.27, r*0.19, s*0.55, 0, Math.PI*2); c.fill();
  }
  // 귀
  if(type === 'rabbit'){
    for(const s of [-1, 1]){
      c.save(); c.translate(s*r*0.32, -r*0.96); c.rotate(s*0.16);
      const eg = c.createLinearGradient(0, -r*0.55, 0, r*0.5); eg.addColorStop(0, light); eg.addColorStop(1, shadeCol(base, -0.18));
      c.beginPath(); c.ellipse(0, 0, r*0.2, r*0.55, 0, 0, Math.PI*2); c.fillStyle = eg; c.fill(); c.strokeStyle = line; c.lineWidth = 1; c.stroke();
      c.beginPath(); c.ellipse(0, 0.02*r, r*0.09, r*0.38, 0, 0, Math.PI*2); c.fillStyle = 'rgba(255,170,205,.8)'; c.fill();
      c.restore();
    }
  } else if(type === 'cat'){
    for(const s of [-1, 1]){
      c.beginPath(); c.moveTo(s*r*0.18, -r*0.8); c.lineTo(s*r*0.7, -r*1.3); c.lineTo(s*r*0.9, -r*0.52); c.closePath(); c.fillStyle = mid; c.fill(); c.strokeStyle = line; c.lineWidth = 1; c.stroke();
      c.beginPath(); c.moveTo(s*r*0.34, -r*0.78); c.lineTo(s*r*0.66, -r*1.1); c.lineTo(s*r*0.78, -r*0.6); c.closePath(); c.fillStyle = 'rgba(255,170,205,.8)'; c.fill();
    }
  } else if(type === 'shiba'){
    for(const s of [-1, 1]){
      c.beginPath(); c.moveTo(s*r*0.14, -r*0.74); c.lineTo(s*r*0.58, -r*1.28); c.lineTo(s*r*0.9, -r*0.5); c.closePath(); c.fillStyle = mid; c.fill(); c.strokeStyle = line; c.lineWidth = 1; c.stroke();
      c.beginPath(); c.moveTo(s*r*0.3, -r*0.78); c.lineTo(s*r*0.56, -r*1.08); c.lineTo(s*r*0.74, -r*0.62); c.closePath(); c.fillStyle = '#fff0d2'; c.fill();
    }
  } else if(type === 'panda'){
    for(const s of [-1, 1]){
      const eg = c.createRadialGradient(s*r*0.56, -r*0.86, 1, s*r*0.64, -r*0.76, r*0.36);
      eg.addColorStop(0, '#555a6e'); eg.addColorStop(1, '#151722');
      c.beginPath(); c.arc(s*r*0.64, -r*0.76, r*0.33, 0, Math.PI*2); c.fillStyle = eg; c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1; c.stroke();
    }
  } else if(type === 'bear'){
    for(const s of [-1, 1]){
      const eg = c.createRadialGradient(s*r*0.56, -r*0.86, 1, s*r*0.64, -r*0.76, r*0.34);
      eg.addColorStop(0, light); eg.addColorStop(1, dark);
      c.beginPath(); c.arc(s*r*0.64, -r*0.75, r*0.32, 0, Math.PI*2); c.fillStyle = eg; c.fill(); c.strokeStyle = line; c.lineWidth = 1; c.stroke();
      c.beginPath(); c.arc(s*r*0.64, -r*0.75, r*0.16, 0, Math.PI*2); c.fillStyle = shadeCol(base, -0.16); c.fill();
    }
  }

  // 몸통/머리
  if(type === 'star'){
    const sg = c.createRadialGradient(-r*0.35, -r*0.42, r*0.1, 0, 0, r*1.2);
    sg.addColorStop(0, '#fffbe0'); sg.addColorStop(.42, light); sg.addColorStop(.8, base); sg.addColorStop(1, dark);
    c.beginPath();
    for(let i=0;i<10;i++){ const a = -Math.PI/2 + i*Math.PI/5, rad = i%2 ? r*0.62 : r*1.05; const px = Math.cos(a)*rad, py = Math.sin(a)*rad; if(i===0) c.moveTo(px,py); else c.lineTo(px,py); }
    c.closePath(); c.fillStyle = sg; c.fill(); c.lineJoin = 'round'; c.strokeStyle = 'rgba(140,90,10,.55)'; c.lineWidth = 1.4; c.stroke();
    c.beginPath(); c.arc(0, r*0.1, r*0.5, 0, Math.PI*2); c.fillStyle = 'rgba(255,255,255,.3)'; c.fill();
  } else {
    const gr = c.createRadialGradient(-r*0.38, -r*0.46, r*0.12, 0, 0, r*1.18);
    gr.addColorStop(0, light); gr.addColorStop(.42, mid); gr.addColorStop(.78, base); gr.addColorStop(1, dark);
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI*2); c.fillStyle = gr; c.fill(); c.strokeStyle = line; c.lineWidth = 1.2; c.stroke();
    // 배/얼굴 밝은 털
    const bg = c.createLinearGradient(0, r*0.05, 0, r*0.8); bg.addColorStop(0, 'rgba(255,255,255,.62)'); bg.addColorStop(1, 'rgba(255,255,255,.26)');
    c.beginPath(); c.ellipse(0, r*0.34, r*0.56, r*0.43, 0, 0, Math.PI*2); c.fillStyle = bg; c.fill();
  }

  // 종별 얼굴 디테일
  if(type === 'panda'){
    for(const s of [-1, 1]){
      c.save(); c.translate(s*r*0.33, -r*0.11); c.rotate(s*0.35);
      c.beginPath(); c.ellipse(0, 0, r*0.19, r*0.25, 0, 0, Math.PI*2); c.fillStyle = '#1b1c28'; c.fill();
      c.beginPath(); c.arc(-s*r*0.02, -r*0.02, r*0.055, 0, Math.PI*2); c.fillStyle = 'rgba(255,255,255,.9)'; c.fill();
      c.restore();
    }
  } else if(type === 'shiba'){
    c.fillStyle = '#fff5df';
    c.beginPath(); c.ellipse(0, r*0.2, r*0.44, r*0.31, 0, 0, Math.PI*2); c.fill();
    for(const s of [-1, 1]){ c.beginPath(); c.arc(s*r*0.5, r*0.08, r*0.22, 0, Math.PI*2); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.85)';
    for(const s of [-1, 1]){ c.beginPath(); c.ellipse(s*r*0.23, -r*0.44, r*0.075, r*0.05, s*0.2, 0, Math.PI*2); c.fill(); }
    for(const s of [-1, 1]){ c.beginPath(); c.arc(s*r*0.32, -r*0.14, r*0.125, 0, Math.PI*2); c.fillStyle = '#1c1526'; c.fill(); c.beginPath(); c.arc(s*r*0.32 - r*0.04, -r*0.18, r*0.04, 0, Math.PI*2); c.fillStyle = '#fff'; c.fill(); }
  } else if(type !== 'panda'){
    for(const s of [-1, 1]){
      c.beginPath(); c.arc(s*r*0.32, -r*0.13, r*0.13, 0, Math.PI*2); c.fillStyle = '#1c1526'; c.fill();
      c.beginPath(); c.arc(s*r*0.32 - r*0.04, -r*0.17, r*0.045, 0, Math.PI*2); c.fillStyle = 'rgba(255,255,255,.92)'; c.fill();
    }
  }
  if(type === 'bear'){ c.beginPath(); c.ellipse(0, r*0.22, r*0.36, r*0.26, 0, 0, Math.PI*2); c.fillStyle = 'rgba(255,240,215,.85)'; c.fill(); }
  if(type === 'cat' || type === 'rabbit'){ c.beginPath(); c.ellipse(0, r*0.22, r*0.25, r*0.17, 0, 0, Math.PI*2); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(); }
  // 볼터치
  for(const s of [-1, 1]){ c.beginPath(); c.ellipse(s*r*0.58, r*0.12, r*0.16, r*0.1, 0, 0, Math.PI*2); c.fillStyle = 'rgba(255,120,165,.38)'; c.fill(); }
  // 코·입
  c.beginPath(); c.ellipse(0, r*0.1, r*0.09, r*0.065, 0, 0, Math.PI*2); c.fillStyle = '#3a2433'; c.fill();
  c.strokeStyle = '#3a2433'; c.lineWidth = 1.1; c.lineCap = 'round';
  c.beginPath(); c.arc(0, r*0.2, r*0.11, 0.2, Math.PI - 0.2); c.stroke();
  // 바느질 실
  c.save(); c.setLineDash([r*0.12, r*0.1]); c.strokeStyle = 'rgba(255,255,255,.48)'; c.lineWidth = 1;
  c.beginPath(); c.arc(0, 0, r*0.82, -2.5, -1.35); c.stroke(); c.restore();
  // 하이라이트
  c.save(); c.globalAlpha = 0.46; c.fillStyle = '#fff';
  c.beginPath(); c.ellipse(-r*0.38, -r*0.5, r*0.26, r*0.12, -0.68, 0, Math.PI*2); c.fill(); c.restore();
  c.restore();
}

/* ---------- 3발 메카닉 집게 ---------- */
function drawClawRig(c, x, y, open, grabbed, s){
  const railY = 92;
  c.save();
  // 레일 위 도르래 캐리지
  const cg = c.createLinearGradient(0, 78, 0, 94); cg.addColorStop(0, '#f4f8ff'); cg.addColorStop(.4, '#a4afc8'); cg.addColorStop(.75, '#56617d'); cg.addColorStop(1, '#252c40');
  rr(c, x-16, 79, 32, 15, 5); c.fillStyle = cg; c.fill(); c.strokeStyle = 'rgba(8,10,22,.8)'; c.lineWidth = 1.2; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x-11, 81, 22, 1.5);
  for(const wx of [x-9, x+9]){
    c.beginPath(); c.arc(wx, 89, 4, 0, Math.PI*2); c.fillStyle = '#1b2236'; c.fill(); c.strokeStyle = '#d4ddf0'; c.lineWidth = 1.4; c.stroke();
    c.beginPath(); c.arc(wx, 89, 1.2, 0, Math.PI*2); c.fillStyle = '#8491ad'; c.fill();
  }
  // 강철 케이블 (2겹 하이라이트)
  const topY = 94, endY = Math.max(96, y - 6);
  c.strokeStyle = 'rgba(10,14,28,.75)'; c.lineWidth = 3.2; c.beginPath(); c.moveTo(x, topY); c.lineTo(x, endY); c.stroke();
  const cbl = c.createLinearGradient(x-1.5, 0, x+1.5, 0); cbl.addColorStop(0, '#8e9ab5'); cbl.addColorStop(.5, '#ffffff'); cbl.addColorStop(1, '#6c7794');
  c.strokeStyle = cbl; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, topY); c.lineTo(x, endY); c.stroke();

  // 집게 머리 박스
  const hg = c.createLinearGradient(x-18, y-8, x+18, y+12); hg.addColorStop(0, '#eef3ff'); hg.addColorStop(.35, '#a4afc8'); hg.addColorStop(.7, '#57627e'); hg.addColorStop(1, '#2c344d');
  rr(c, x-18, y-8, 36, 17, 6); c.fillStyle = hg; c.fill(); c.strokeStyle = 'rgba(8,10,22,.85)'; c.lineWidth = 1.4; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.6)'; rr(c, x-13, y-6, 26, 2.5, 1.2); c.fill();
  // 옆 볼트
  for(const bx of [x-12, x+12]){ c.beginPath(); c.arc(bx, y+1, 2.2, 0, Math.PI*2); c.fillStyle = '#2a3148'; c.fill(); c.beginPath(); c.arc(bx-0.6, y+0.4, 0.8, 0, Math.PI*2); c.fillStyle = '#dfe7f7'; c.fill(); }
  // LED 표시등
  c.save(); c.shadowColor = '#5ce1e6'; c.shadowBlur = 6; c.fillStyle = '#7ceaf2'; c.beginPath(); c.arc(x+13, y-3.5, 1.5, 0, Math.PI*2); c.fill(); c.restore();

  // 3발 집게 (뒤쪽 2발 + 앞쪽 1발)
  const spread = 8 + open * 18;
  const jawLen = 36;
  const jaw = (sx, colA, colB, front)=>{
    const bx = x + sx * 6.5, ty = y + 8;
    const tipX = x + sx * spread, tipY = y + jawLen + (front ? 2 : 0);
    const midX = x + sx * (6.5 + spread * 0.38), midY = y + 23;
    c.save();
    // 그림자 외곽
    c.strokeStyle = 'rgba(6,8,18,.8)'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(bx, ty); c.lineTo(midX, midY); c.lineTo(tipX, tipY); c.lineTo(tipX - sx*6, tipY + 1.5); c.stroke();
    // 메탈 본체
    const jg = c.createLinearGradient(bx, ty, tipX, tipY);
    jg.addColorStop(0, colA); jg.addColorStop(.55, colB); jg.addColorStop(1, front ? '#e9f0ff' : '#59647e');
    c.strokeStyle = jg; c.lineWidth = 4.6; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(bx, ty); c.lineTo(midX, midY); c.lineTo(tipX, tipY); c.lineTo(tipX - sx*5.2, tipY + 1); c.stroke();
    // 하이라이트
    c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(bx - sx*0.8, ty+0.6); c.lineTo(midX - sx*0.8, midY-0.4); c.lineTo(tipX - sx*1.4, tipY-1.2); c.stroke();
    // 관절
    c.beginPath(); c.arc(bx, ty, 3.4, 0, Math.PI*2); c.fillStyle = '#3a435d'; c.fill(); c.strokeStyle = '#dfe7f7'; c.lineWidth = 1.2; c.stroke();
    c.beginPath(); c.arc(bx-0.6, ty-0.5, 1.1, 0, Math.PI*2); c.fillStyle = '#fff'; c.fill();
    c.restore();
  };
  jaw(-1, '#d9e2f4', '#7e8aa7', false);
  jaw(1, '#d9e2f4', '#7e8aa7', false);
  jaw(1, '#f2f6ff', '#a4b0cb', true); // 앞쪽 중앙 발 (살짝 겹쳐 3발 느낌)
  // 중앙 관절 커버
  c.beginPath(); c.arc(x, y+9, 4.5, 0, Math.PI*2); c.fillStyle = '#c8d2e6'; c.fill(); c.strokeStyle = '#2a3148'; c.lineWidth = 1.2; c.stroke();
  c.beginPath(); c.arc(x-1, y+8, 1.4, 0, Math.PI*2); c.fillStyle = '#fff'; c.fill();
  c.restore();
}

/* ============================================================
   게임 2 — 🎯 사격 게임 (₩20,000 · 14초 · 12표적 · 폭탄 주의)
   ============================================================ */
function createShoot(){
  const TYPES = [
    {col:'#ff4d8d', acc:'#ffe066'}, {col:'#5ce1e6', acc:'#ffffff'}, {col:'#ffd166', acc:'#ff4d6d'}, {col:'#b197fc', acc:'#5ce1e6'}, {col:'#5ee6a8', acc:'#ffffff'}
  ];
  const SHAPES = ['disc','duck','disc','silhouette','duck','disc','silhouette','duck'];
  const g = {
    id:'shoot', name:'사격 게임', icon:'🎯', cost:20000, prize:'12/12 무감점 → ₩1,000,000',
    info:'14초 동안 <b>표적 12개</b>가 빠르고 불규칙하게 움직여요. 탭해서 맞히면 <b>+1점</b>, <b>💣 폭탄</b>을 맞히면 <b>-1점 · 시간 -1.5초</b>!<br>🏆 <b>12/12 무감점 ₩1,000,000</b> · 10~11개 ₩80,000 · 7~9개 ₩25,000 · 6개 이하 꽝!<span class="mg-kbhint">⌨️ 키보드: 버튼에 포커스 후 방향키 조준 · Enter 발사</span>',
    phase:'ready', t:0, st:null,
    reset(){
      this.t = 0;
      this.st = {
        dur:14, targets:[], spawned:0, hits:0, bombsHit:0, timeLoss:0,
        spawnT:0.25, bombAt:[2.2, 6.0, 9.6], bombsSpawned:0,
        pops:[], parts:[], shells:[], tracers:[],
        aim:{x:180, y:178}, ret:null, over:false, ended:false,
        kick:0, flashT:0, fireCd:0, crossKick:0, shake:0, muzzle:{x:180, y:340}
      };
    },
    spawnTarget(s, isBomb){
      const rr0 = isBomb ? 17 : 15;
      const xMin = 36 + (rr0 - 15), xMax = 324 - (rr0 - 15), yMin = 134, yMax = 330;
      let x = xMin + Math.random()*(xMax - xMin), y = yMin + Math.random()*(yMax - yMin);
      for(let tr=0; tr<10; tr++){
        if(!s.targets.some(o=>o.alive && Math.hypot(o.x-x, o.y-y) < 44)) break;
        x = xMin + Math.random()*(xMax - xMin); y = yMin + Math.random()*(yMax - yMin);
      }
      const sp = isBomb ? 68 + Math.random()*62 : 84 + Math.random()*82;
      const a = Math.random() * Math.PI * 2;
      const ty = TYPES[(s.spawned + (isBomb ? 3 : 0)) % TYPES.length];
      const life = isBomb ? 2.5 : 2.3;
      s.targets.push({
        kind:isBomb ? 'bomb' : 'target',
        shape:isBomb ? 'bomb' : SHAPES[(s.spawned + (isBomb ? 2 : 0)) % SHAPES.length],
        x:x, y:y, r:rr0, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp*0.72,
        turnT:0.22 + Math.random()*0.32, life:life, max:life,
        alive:true, wob:Math.random()*6, col:ty.col, acc:ty.acc
      });
    },
    buildControls(box){
      const b = document.createElement('button'); b.className = 'btn cyan';
      b.textContent = (window.matchMedia && window.matchMedia('(hover: hover)').matches) ? '표적을 화면에서 탭! · 방향키 조준 + Enter 발사' : '표적을 화면에서 탭!';   // 🎮 v158 — 터치 기기(hover:none)에서는 키보드 문구 제외(v155 ready 키보드 힌트 span 과 동일 기준)
      b.addEventListener('pointerdown', e=>{ e.preventDefault(); }); box.appendChild(b);
      // ⌨️ v153 — 방향키로 십자선 조준 이동(16px · 반복 허용 · onPointer 와 같은 경계) · Enter/Space 로 발사(연사 쿨다운 fireCd 유지)
      b.addEventListener('keydown', e=>{
        const s = this.st; if(!s || s.over) return;
        const K = e.key; let dx = 0, dy = 0;
        if(K === 'ArrowLeft') dx = -1; else if(K === 'ArrowRight') dx = 1; else if(K === 'ArrowUp') dy = -1; else if(K === 'ArrowDown') dy = 1;
        if(dx || dy){ e.preventDefault(); e.stopPropagation(); s.aim.x = clampN(s.aim.x + dx * 16, 16, 344); s.aim.y = clampN(s.aim.y + dy * 16, 82, 392); return; }
        if(mgKbKey(e)){ e.preventDefault(); e.stopPropagation(); if(!e.repeat) this.onPointer(s.aim.x, s.aim.y, 'down'); }
      });
      b.addEventListener('keyup', e=>{ if(mgKbKey(e) || e.key.indexOf('Arrow') === 0){ e.preventDefault(); e.stopPropagation(); } });
    },
    onPointer(x, y, kind){
      const s = this.st; if(!s || s.over) return;
      const ax = clampN(x, 16, 344), ay = clampN(y, 82, 392);
      if(kind === 'down'){
        s.aim.x = ax; s.aim.y = ay;
        if(s.fireCd > 0) return;
        s.fireCd = 0.055;
        this.shoot(ax, ay);
      } else if(kind === 'move'){
        s.aim.x = ax; s.aim.y = ay;
      }
    },
    gunPose(s, t){ return shootGunPose(s, t); },
    burst(s, tg, bomb){
      const cols = bomb ? ['#ff4d6d','#ff9f1c','#ffd166','#4a4f66'] : ['#fff7d6', tg.col, '#ffffff', '#ffd166'];
      const n = bomb ? 18 : 12;
      for(let i=0;i<n;i++){
        const a = Math.random()*Math.PI*2, sp = 55 + Math.random()*220;
        s.parts.push({x:tg.x, y:tg.y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp - 70, r:1.6 + Math.random()*3.4, col:cols[i%cols.length], rot:Math.random()*6, spin:(Math.random()-0.5)*16, life:0.4 + Math.random()*0.38, max:0.78, sq:Math.random()<0.45});
      }
      s.pops.push({ring:true, x:tg.x, y:tg.y, t:0, col:bomb ? '#ff4d6d' : '#ffe066', max:0.34});
    },
    shoot(ax, ay){
      const s = this.st;
      s.kick = 1; s.flashT = 0.095; s.crossKick = 1; s.shake = 0.18;
      API().sfx('gun');
      setTimeout(()=>{ try{ API().sfx('shell'); }catch(e){} }, 420);
      s.ret = {x:ax, y:ay, t:0};
      const pose = this.gunPose(s, this.t);
      s.muzzle.x = pose.mx; s.muzzle.y = pose.my;
      s.tracers.push({x1:pose.mx, y1:pose.my, x2:ax, y2:ay, t:0});
      // 탄피 배출
      s.shells.push({x:pose.tx + 10, y:pose.ty - 56, vx:60 + Math.random()*70, vy:-120 - Math.random()*45, rot:Math.random()*6, vr:7 + Math.random()*7, t:0});
      for(let i = s.targets.length - 1; i >= 0; i--){
        const tg = s.targets[i]; if(!tg.alive) continue;
        if(Math.hypot(ax - tg.x, ay - tg.y) <= tg.r + 7){
          tg.alive = false;
          if(tg.kind === 'bomb'){
            s.hits = Math.max(0, s.hits - 1); s.bombsHit++; s.timeLoss += 1.5; s.shake = 0.4;
            s.pops.push({x:tg.x, y:tg.y, t:0, txt:'-1점 · -1.5초', col:'#ff5d6c', size:15});
            this.burst(s, tg, true); API().sfx('boom');
            if(this.t + s.timeLoss >= s.dur) s.over = true;
          } else {
            s.hits++;
            s.pops.push({x:tg.x, y:tg.y, t:0, txt:(s.hits % 2 ? '+1!' : 'BOOM!'), col:s.hits % 2 ? '#ffe066' : '#ff9f1c', size:19});
            this.burst(s, tg, false); s.shake = 0.13; API().sfx('ricochet');
          }
          return;
        }
      }
      s.pops.push({x:ax, y:ay - 10, t:0, txt:'MISS', col:'#9fb0d0', size:10});
      API().sfx('tap');
    },
    update(dt, t){
      const s = this.st; this.t = t;
      s.fireCd = Math.max(0, s.fireCd - dt);
      s.kick = Math.max(0, s.kick - dt * 6.5);
      s.flashT = Math.max(0, s.flashT - dt);
      s.crossKick = Math.max(0, s.crossKick - dt * 5.2);
      s.shake = Math.max(0, s.shake - dt * 2.4);
      if(s.ret) s.ret.t += dt;
      // 표적 스폰
      s.spawnT -= dt;
      if(s.spawned < 12 && s.spawnT <= 0){
        s.spawned++; s.spawnT = 0.95;
        this.spawnTarget(s, false);
      }
      while(s.bombsSpawned < s.bombAt.length && t >= s.bombAt[s.bombsSpawned]){
        s.bombsSpawned++;
        this.spawnTarget(s, true);
      }
      // 표적 이동 (불규칙한 방향 전환)
      for(const tg of s.targets){
        if(!tg.alive) continue;
        tg.life -= dt; tg.wob += dt * 4;
        tg.turnT -= dt;
        if(tg.turnT <= 0){
          tg.turnT = 0.22 + Math.random() * 0.32;
          const sp = tg.kind === 'bomb' ? 68 + Math.random()*62 : 84 + Math.random()*84;
          const a = Math.random() * Math.PI * 2;
          tg.vx = Math.cos(a) * sp; tg.vy = Math.sin(a) * sp * 0.72;
        }
        tg.x += tg.vx * dt; tg.y += tg.vy * dt;
        const xMin = 36 + (tg.r - 15), xMax = 324 - (tg.r - 15);
        if(tg.x < xMin){ tg.x = xMin; tg.vx = Math.abs(tg.vx); }
        if(tg.x > xMax){ tg.x = xMax; tg.vx = -Math.abs(tg.vx); }
        if(tg.y < 134){ tg.y = 134; tg.vy = Math.abs(tg.vy); }
        if(tg.y > 330){ tg.y = 330; tg.vy = -Math.abs(tg.vy); }
        if(tg.life <= 0) tg.alive = false;
      }
      // 파티클
      for(const p of s.parts){ p.vy += 560 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt; p.life -= dt; }
      s.parts = s.parts.filter(p=>p.life > 0);
      // 탄피
      for(const sh of s.shells){ sh.t += dt; sh.vy += 760 * dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.rot += sh.vr * dt; }
      s.shells = s.shells.filter(sh=>sh.t < 1.0 && sh.y < 476);
      // 예광탄
      for(const tr of s.tracers) tr.t += dt;
      s.tracers = s.tracers.filter(tr=>tr.t < 0.1);
      for(const p of s.pops) p.t += dt;
      s.pops = s.pops.filter(p=>p.t < (p.max || 0.85));
      if(t + s.timeLoss >= s.dur || (s.spawned >= 12 && s.bombsSpawned >= s.bombAt.length && !s.targets.some(x=>x.alive))) s.over = true;
    },
    isOver(){ return !!(this.st && this.st.over); },
    getResult(){
      const s = this.st, n = Math.max(0, s.hits);
      let amt = 0;
      if(n >= 12 && s.bombsHit === 0) amt = 1000000;
      else if(n >= 10) amt = 80000;
      else if(n >= 7) amt = 25000;
      if(amt > 0) API().grant(amt);
      if(n >= 12 && s.bombsHit === 0) return {win:true, icon:'🎯', title:'퍼펙트! 12/12 무감점!', sub:'표적 12개를 전부 맞히고 폭탄 0개!', amount:amt, note:'대박 상금 ₩1,000,000 입금 완료!'};
      if(n >= 10) return {win:true, icon:'🎯', title:n + '/12 명중' + (s.bombsHit ? ' (폭탄 ' + s.bombsHit + '회)' : ''), sub:'10~11개 보상 ₩80,000', amount:amt, note:'폭탄 없이 12/12 전부 맞히면 ₩1,000,000!'};
      if(n >= 7) return {win:true, icon:'🎯', title:n + '/12 명중' + (s.bombsHit ? ' (폭탄 ' + s.bombsHit + '회)' : ''), sub:'7~9개 보상 ₩25,000', amount:amt, note:'10개 이상 ₩80,000 · 무감점 12/12 ₩1,000,000!'};
      return {win:false, icon:'🎯', title:n > 0 ? (n + '/12 명중') : '앗, 꽝이에요!', sub:(s.bombsHit ? '💣 폭탄 ' + s.bombsHit + '회(-' + (s.bombsHit*1.5).toFixed(1) + '초)' : '6개 이하는 보상이 없어요'), amount:0, note:'7개 이상 ₩25,000 · 12/12 무감점 ₩1,000,000!'};
    },
    drawIntro(c, t){
      drawShootBg(c, t, null);
      txt(c, '🎯 사격 게임', W/2, 22, {size:18, color:'#fff', shadow:'#ff4d6d'});
      // 데모 표적
      c.save(); c.translate(112, 200); drawDiscTarget(c, {r:17, col:'#ff4d8d', acc:'#ffe066'}); c.restore();
      c.save(); c.translate(244, 214); drawDuckTarget(c, {r:17, col:'#5ce1e6'}); c.restore();
      const s = this.st;
      if(s){ s.aim.x = 180; s.aim.y = 178; s.kick = 0; s.flashT = 0; drawShootGun(c, s, t); drawCrosshair(c, s, 180, 176, t); }
    },
    draw(c, t, dt){
      const s = this.st;
      drawShootBg(c, t, s);
      c.save();
      const sh = s.shake > 0 ? s.shake * 7 : 0;
      if(sh) c.translate(Math.sin(t*137)*sh, Math.cos(t*89)*sh*0.6);
      this.drawTargets(c, t, 0);
      drawShootFx(c, s, t);
      c.restore();
      drawShootHud(c, t, s);
      drawShootGun(c, s, t);
      drawMuzzleFlash(c, s, t);
      drawCrosshair(c, s, s.aim.x, s.aim.y, t);
    },
    drawTargets(c, t, alpha){
      const s = this.st;
      if(!s) return;
      for(const tg of s.targets){
        if(!tg.alive) continue;
        const a = Math.min(1, tg.life * 3) * (alpha || 1);
        // 벽면 그림자
        c.save(); c.globalAlpha = 0.28 * a; c.fillStyle = '#02030a';
        c.beginPath(); c.ellipse(tg.x + 3, tg.y + tg.r + 7, tg.r * 0.95, tg.r * 0.34, 0, 0, Math.PI * 2); c.fill(); c.restore();
        c.save(); c.globalAlpha = a;
        const pop = 1 + Math.sin(tg.wob) * 0.035;
        c.translate(tg.x, tg.y); c.scale(pop, pop); c.rotate(Math.sin(tg.wob * 0.6) * 0.09);
        if(tg.kind === 'bomb') drawBombTarget(c, tg, t);
        else if(tg.shape === 'duck') drawDuckTarget(c, tg);
        else if(tg.shape === 'silhouette') drawSilhouetteTarget(c, tg);
        else drawDiscTarget(c, tg);
        // 수명 링
        c.strokeStyle = tg.kind === 'bomb' ? 'rgba(255,90,110,.9)' : 'rgba(255,255,255,.85)';
        c.lineWidth = 2.4;
        c.beginPath(); c.arc(0, 0, tg.r + 5.5, -Math.PI/2, -Math.PI/2 + Math.PI * 2 * (tg.life / tg.max)); c.stroke();
        c.restore();
      }
    }
  };
  return g;
}

/* ---------- 사격장 배경 (원근감 있는 야간 네온 부스) ---------- */
function drawShootBg(c, t, s){
  const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#060514'); bg.addColorStop(.42, '#170d2e'); bg.addColorStop(.72, '#24122e'); bg.addColorStop(1, '#090612');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  // 천장 트러스
  c.save();
  c.fillStyle = '#070511'; c.beginPath(); c.moveTo(0,0); c.lineTo(W,0); c.lineTo(292,92); c.lineTo(68,92); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(120,140,220,.22)'; c.lineWidth = 2;
  for(let i=0;i<5;i++){ c.beginPath(); c.moveTo(18+i*80,0); c.lineTo(104+i*40,90); c.stroke(); }
  c.beginPath(); c.moveTo(0,42); c.lineTo(W,42); c.stroke();
  c.shadowColor = '#ff4d8d'; c.shadowBlur = 14; c.strokeStyle = '#ff7eb6'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(78,64); c.lineTo(282,64); c.stroke();
  c.shadowColor = '#5ce1e6'; c.strokeStyle = '#7ceaf2'; c.beginPath(); c.moveTo(96,82); c.lineTo(264,82); c.stroke();
  c.restore();

  // 뒷벽 (원근 사다리꼴)
  const wall = c.createLinearGradient(0, 90, 0, 350); wall.addColorStop(0, '#241242'); wall.addColorStop(.55, '#1a1234'); wall.addColorStop(1, '#120c24');
  c.fillStyle = wall; c.beginPath(); c.moveTo(68,92); c.lineTo(292,92); c.lineTo(334,342); c.lineTo(26,342); c.closePath(); c.fill();
  c.save(); c.strokeStyle = 'rgba(255,255,255,.055)'; c.lineWidth = 1;
  for(let i=1;i<6;i++){ c.beginPath(); c.moveTo(68+224*(i/6), 92); c.lineTo(26+308*(i/6), 342); c.stroke(); }
  for(const yy of [158, 226, 294]){ c.beginPath(); c.moveTo(60, yy); c.lineTo(300, yy); c.strokeStyle = 'rgba(255,255,255,.045)'; c.stroke(); }
  c.restore();

  // 좌우 옆벽 + 네온 스트립
  c.fillStyle = '#0e0a20'; c.beginPath(); c.moveTo(0,40); c.lineTo(68,92); c.lineTo(26,342); c.lineTo(0,400); c.closePath(); c.fill();
  c.fillStyle = '#0b081a'; c.beginPath(); c.moveTo(360,40); c.lineTo(292,92); c.lineTo(334,342); c.lineTo(360,400); c.closePath(); c.fill();
  c.save();
  c.shadowColor = '#ff4d8d'; c.shadowBlur = 14; c.strokeStyle = '#ff5fa2'; c.lineWidth = 3; c.beginPath(); c.moveTo(26,118); c.lineTo(9,336); c.stroke();
  c.shadowColor = '#5ce1e6'; c.strokeStyle = '#66e7f0'; c.beginPath(); c.moveTo(334,118); c.lineTo(351,336); c.stroke();
  c.restore();

  // 스포트라이트 콘 + 램프
  for(let i=0;i<3;i++){
    const x = 112 + i*68;
    c.save(); c.globalCompositeOperation = 'lighter';
    const lg = c.createLinearGradient(x, 58, x, 342); lg.addColorStop(0, 'rgba(255,225,170,.25)'); lg.addColorStop(.5, 'rgba(255,200,130,.075)'); lg.addColorStop(1, 'rgba(255,200,130,0)');
    c.fillStyle = lg; c.beginPath(); c.moveTo(x-8,58); c.lineTo(x+8,58); c.lineTo(x+64,342); c.lineTo(x-64,342); c.closePath(); c.fill(); c.restore();
    c.save(); const lamp = c.createLinearGradient(0,53,0,64); lamp.addColorStop(0,'#eef3ff'); lamp.addColorStop(1,'#69748e');
    rr(c, x-9, 53, 18, 8, 3); c.fillStyle = lamp; c.fill(); c.fillStyle = '#fff3c4'; c.shadowColor = '#ffd166'; c.shadowBlur = 8; c.beginPath(); c.arc(x, 62, 3.5, 0, Math.PI*2); c.fill(); c.restore();
  }

  // 네온 간판
  c.save(); rr(c, 122, 92, 116, 20, 6); c.fillStyle = 'rgba(8,6,22,.88)'; c.fill();
  c.strokeStyle = '#ff7eb6'; c.lineWidth = 1.5; c.shadowColor = '#ff4d8d'; c.shadowBlur = 10; c.stroke(); c.restore();
  txt(c, 'ARCADE SHOOTING', 180, 102.5, {size:9.5, color:'#ffd6ea', shadow:'#ff4d8d', blur:8});

  // 3줄 철제 레일 (멀리서 가까이)
  const rails = [{y:158, x0:102, x1:258}, {y:226, x0:80, x1:280}, {y:294, x0:56, x1:304}];
  for(let i=0;i<rails.length;i++){
    const rl = rails[i];
    c.save();
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(rl.x0+8, rl.y+5, rl.x1-rl.x0-16, 6);
    // 지지 브래킷
    c.fillStyle = 'rgba(130,145,175,.35)'; c.fillRect(rl.x0-4, rl.y-2, 7, 12); c.fillRect(rl.x1-3, rl.y-2, 7, 12);
    const mg = c.createLinearGradient(0, rl.y-4, 0, rl.y+4); mg.addColorStop(0, '#c7d1e6'); mg.addColorStop(.45, '#6d7993'); mg.addColorStop(1, '#222a3e');
    rr(c, rl.x0, rl.y-4, rl.x1-rl.x0, 8, 4); c.fillStyle = mg; c.fill(); c.strokeStyle = 'rgba(4,6,14,.6)'; c.lineWidth = 1; c.stroke();
    c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = i%2 ? 'rgba(92,225,230,.55)' : 'rgba(255,126,182,.55)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(rl.x0+5, rl.y); c.lineTo(rl.x1-5, rl.y); c.stroke(); c.restore();
    for(const bx of [rl.x0+8, rl.x1-8]){ c.fillStyle = '#0a0d18'; c.beginPath(); c.arc(bx, rl.y, 2, 0, Math.PI*2); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(bx-0.5, rl.y-0.6, 0.7, 0, Math.PI*2); c.fill(); }
    c.restore();
  }

  // 바닥 (원근 목재)
  const fl = c.createLinearGradient(0, 342, 0, 402); fl.addColorStop(0, '#281927'); fl.addColorStop(.5, '#412934'); fl.addColorStop(1, '#61413c');
  c.fillStyle = fl; c.beginPath(); c.moveTo(26,342); c.lineTo(334,342); c.lineTo(360,400); c.lineTo(0,400); c.closePath(); c.fill();
  c.save(); c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1;
  for(let i=0;i<9;i++){ c.beginPath(); c.moveTo(26+308*(i/8), 342); c.lineTo(360*(i/8), 400); c.stroke(); }
  c.strokeStyle = 'rgba(255,220,180,.10)'; for(const yy of [362,380]){ c.beginPath(); c.moveTo(12,yy); c.lineTo(348,yy); c.stroke(); }
  c.restore();
  // 바닥 조명 반사
  c.save(); c.globalCompositeOperation = 'lighter'; const pg = c.createRadialGradient(180, 360, 8, 180, 360, 155); pg.addColorStop(0, 'rgba(255,175,105,.20)'); pg.addColorStop(1, 'rgba(255,175,105,0)');
  c.fillStyle = pg; c.beginPath(); c.ellipse(180, 362, 155, 36, 0, 0, Math.PI*2); c.fill(); c.restore();
  // 스포트라이트 풀 위 그림자 느낌
  for(const tx of [112,246]){
    c.save(); c.globalAlpha = .12; c.fillStyle = '#04020a'; c.beginPath(); c.ellipse(tx, 352, 52, 9, 0, 0, Math.PI*2); c.fill(); c.restore();
  }

  // 금속 카운터 앞판
  const km = c.createLinearGradient(0, 394, 0, 410); km.addColorStop(0, '#dce4f6'); km.addColorStop(.22, '#828da7'); km.addColorStop(.6, '#333c52'); km.addColorStop(1, '#121624');
  c.fillStyle = km; c.fillRect(0, 394, 360, 16);
  c.fillStyle = 'rgba(255,255,255,.38)'; c.fillRect(0, 396, 360, 1.5);
  for(let i=0;i<10;i++){ c.fillStyle = 'rgba(8,10,20,.65)'; c.beginPath(); c.arc(20+i*36, 402.5, 2, 0, Math.PI*2); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(19.4+i*36, 401.9, 0.7, 0, Math.PI*2); c.fill(); }
  // 카운터 앞 유리 반사 / 어두운 전경
  c.fillStyle = '#07050f'; c.fillRect(0, 410, 360, 70);
  // 비네트
  c.save(); const vg = c.createRadialGradient(180, 210, 110, 180, 240, 270); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.52)'); c.fillStyle = vg; c.fillRect(0, 0, W, H); c.restore();
}

/* ---------- 3D 풍 과녁 / 철제 오리 / 실루엣 / 폭탄 ---------- */
function drawDiscTarget(c, tg){
  const r = tg.r;
  c.save();
  c.beginPath(); c.arc(0, 1.5, r+1.2, 0, Math.PI*2); c.fillStyle = 'rgba(0,0,0,.42)'; c.fill();
  const og = c.createRadialGradient(-r*0.4, -r*0.45, r*0.1, 0, 0, r*1.1); og.addColorStop(0, '#ffffff'); og.addColorStop(.6, '#e9edf7'); og.addColorStop(1, '#aab4c9');
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI*2); c.fillStyle = og; c.fill(); c.strokeStyle = 'rgba(20,24,42,.75)'; c.lineWidth = 1.3; c.stroke();
  const cg = c.createRadialGradient(-r*0.35, -r*0.38, r*0.08, 0, 0, r*0.82); cg.addColorStop(0, shadeCol(tg.col, 0.5)); cg.addColorStop(.55, tg.col); cg.addColorStop(1, shadeCol(tg.col, -0.4));
  c.beginPath(); c.arc(0, 0, r*0.8, 0, Math.PI*2); c.fillStyle = cg; c.fill();
  c.beginPath(); c.arc(0, 0, r*0.62, 0, Math.PI*2); c.fillStyle = '#f8faff'; c.fill();
  c.beginPath(); c.arc(0, 0, r*0.47, 0, Math.PI*2); c.fillStyle = tg.acc; c.fill();
  c.beginPath(); c.arc(0, 0, r*0.33, 0, Math.PI*2); c.fillStyle = '#f8faff'; c.fill();
  c.beginPath(); c.arc(0, 0, r*0.2, 0, Math.PI*2); c.fillStyle = tg.col; c.fill();
  c.beginPath(); c.arc(0, 0, r*0.08, 0, Math.PI*2); c.fillStyle = '#161426'; c.fill();
  // 입체 하이라이트
  c.save(); c.globalAlpha = .55; c.strokeStyle = '#fff'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r*0.88, -2.55, -1.55); c.stroke(); c.restore();
  // 네 귀퉁이 볼트
  for(let i=0;i<4;i++){ const a = Math.PI/4 + i*Math.PI/2; c.fillStyle = 'rgba(30,36,58,.55)'; c.beginPath(); c.arc(Math.cos(a)*r*0.9, Math.sin(a)*r*0.9, r*0.07, 0, Math.PI*2); c.fill(); }
  c.restore();
}
function drawDuckTarget(c, tg){
  const r = tg.r;
  c.save();
  // 채점용 외곽 링
  c.strokeStyle = tg.col; c.globalAlpha = .95; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, r+1.5, 0, Math.PI*2); c.stroke();
  c.globalAlpha = .35; c.fillStyle = shadeCol(tg.col, -0.4); c.beginPath(); c.arc(0, 0, r, 0, Math.PI*2); c.fill(); c.globalAlpha = 1;
  // 몸통 (철판 메탈 그라디언트)
  const bg = c.createLinearGradient(-r*0.8, -r*0.7, r*0.8, r*0.7); bg.addColorStop(0, '#ffffff'); bg.addColorStop(.35, '#b9c4da'); bg.addColorStop(.7, '#6f7b96'); bg.addColorStop(1, '#2f3750');
  c.beginPath(); c.ellipse(-r*0.1, r*0.16, r*0.78, r*0.48, -0.06, 0, Math.PI*2); c.fillStyle = bg; c.fill(); c.strokeStyle = 'rgba(10,14,28,.75)'; c.lineWidth = 1.2; c.stroke();
  // 날개
  c.beginPath(); c.ellipse(-r*0.18, r*0.14, r*0.42, r*0.24, -0.25, 0, Math.PI*2); c.fillStyle = 'rgba(40,50,80,.42)'; c.fill();
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; c.beginPath(); c.arc(-r*0.18, r*0.14, r*0.34, -2.5, -0.6); c.stroke();
  // 목·머리
  const hg = c.createRadialGradient(r*0.36, -r*0.66, 1, r*0.46, -r*0.5, r*0.46); hg.addColorStop(0, '#ffffff'); hg.addColorStop(.45, '#c1cce0'); hg.addColorStop(1, '#4b566f');
  c.beginPath(); c.arc(r*0.44, -r*0.5, r*0.38, 0, Math.PI*2); c.fillStyle = hg; c.fill(); c.strokeStyle = 'rgba(10,14,28,.75)'; c.lineWidth = 1.2; c.stroke();
  // 부리
  c.beginPath(); c.moveTo(r*0.74, -r*0.54); c.lineTo(r*1.12, -r*0.42); c.lineTo(r*0.74, -r*0.32); c.closePath(); c.fillStyle = '#ff9f1c'; c.fill(); c.strokeStyle = 'rgba(95,40,0,.75)'; c.lineWidth = 1; c.stroke();
  // 눈
  c.beginPath(); c.arc(r*0.54, -r*0.58, r*0.09, 0, Math.PI*2); c.fillStyle = '#141725'; c.fill();
  c.beginPath(); c.arc(r*0.51, -r*0.61, r*0.032, 0, Math.PI*2); c.fillStyle = '#fff'; c.fill();
  // 꼬리
  c.beginPath(); c.moveTo(-r*0.8, r*0.06); c.lineTo(-r*1.1, -r*0.12); c.lineTo(-r*0.76, r*0.36); c.closePath(); c.fillStyle = '#7d89a5'; c.fill();
  // 금속 하이라이트
  c.save(); c.globalAlpha = .5; c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r*0.93, -2.8, -2.0); c.stroke(); c.restore();
  c.restore();
}
function drawSilhouetteTarget(c, tg){
  const r = tg.r;
  c.save();
  // 둥근 금속 실루엣 판
  const sg = c.createLinearGradient(-r, -r, r, r); sg.addColorStop(0, '#dfe7f7'); sg.addColorStop(.35, '#8c98b4'); sg.addColorStop(.7, '#4a556f'); sg.addColorStop(1, '#1d2438');
  // 머리 + 어깨 실루엣
  c.beginPath(); c.arc(0, -r*0.42, r*0.34, 0, Math.PI*2); c.fillStyle = sg; c.fill(); c.strokeStyle = 'rgba(8,10,20,.8)'; c.lineWidth = 1.2; c.stroke();
  rr(c, -r*0.74, r*0.02, r*1.48, r*0.72, r*0.24); c.fillStyle = sg; c.fill(); c.strokeStyle = 'rgba(8,10,20,.8)'; c.lineWidth = 1.2; c.stroke();
  // 가슴 과녁
  const cg = c.createRadialGradient(-r*0.16, r*0.22, 1, 0, r*0.38, r*0.52); cg.addColorStop(0, '#fff'); cg.addColorStop(.35, tg.col); cg.addColorStop(.72, '#f8faff'); cg.addColorStop(1, '#1c2236');
  c.beginPath(); c.arc(0, r*0.38, r*0.42, 0, Math.PI*2); c.fillStyle = cg; c.fill(); c.strokeStyle = 'rgba(8,10,20,.75)'; c.lineWidth = 1.2; c.stroke();
  // 하이라이트
  c.save(); c.globalAlpha = .6; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.arc(-r*0.05, -r*0.42, r*0.25, -2.7, -1.9); c.stroke(); c.restore();
  c.restore();
}
function drawBombTarget(c, tg, t){
  const r = tg.r, pulse = 0.5 + 0.5 * Math.sin(t * 9 + tg.wob);
  c.save();
  // 붉은 경고 펄스 링
  c.strokeStyle = 'rgba(255,64,96,' + (0.3 + 0.45 * pulse) + ')'; c.lineWidth = 3;
  c.beginPath(); c.arc(0, 0, r + 6 + pulse * 2, 0, Math.PI*2); c.stroke();
  // 상단 캡
  const capg = c.createLinearGradient(-r*0.3, -r*1.15, r*0.3, -r*0.85); capg.addColorStop(0, '#f2f6ff'); capg.addColorStop(.5, '#8894b0'); capg.addColorStop(1, '#2c344c');
  rr(c, -r*0.28, -r*1.14, r*0.56, r*0.26, 3); c.fillStyle = capg; c.fill(); c.strokeStyle = '#090b14'; c.lineWidth = 1.2; c.stroke();
  // 심지
  c.strokeStyle = '#c9a35a'; c.lineWidth = 2.2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, -r*1.1); c.quadraticCurveTo(r*0.28, -r*1.45, r*0.48, -r*1.28); c.stroke();
  // 불꽃
  c.save(); c.shadowColor = '#ff9f1c'; c.shadowBlur = 10; c.fillStyle = pulse > 0.4 ? '#ffe066' : '#ff9f1c';
  star(c, r*0.5, -r*1.26, 4 + pulse * 2.2, '#ffd166', 6); c.restore();
  // 철제 폭탄 몸체
  const bg = c.createRadialGradient(-r*0.36, -r*0.42, r*0.08, 0, 0, r*1.15);
  bg.addColorStop(0, '#aeb8cf'); bg.addColorStop(.35, '#4a5269'); bg.addColorStop(.75, '#1a1e2e'); bg.addColorStop(1, '#07080f');
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI*2); c.fillStyle = bg; c.fill(); c.strokeStyle = '#04050b'; c.lineWidth = 2; c.stroke();
  // 붉은 X 경고 마크
  c.strokeStyle = '#ff2f50'; c.lineWidth = r*0.3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-r*0.42, -r*0.42); c.lineTo(r*0.42, r*0.42); c.moveTo(r*0.42, -r*0.42); c.lineTo(-r*0.42, r*0.42); c.stroke();
  c.strokeStyle = 'rgba(255,220,220,.55)'; c.lineWidth = r*0.08;
  c.beginPath(); c.moveTo(-r*0.42, -r*0.42); c.lineTo(-r*0.16, -r*0.16); c.stroke();
  // 하이라이트
  c.save(); c.globalAlpha = .45; c.strokeStyle = '#fff'; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r*0.76, -2.65, -1.85); c.stroke(); c.restore();
  // LED
  c.save(); c.shadowColor = '#ff3d5a'; c.shadowBlur = 8; c.fillStyle = pulse > 0.5 ? '#ff6b7d' : '#7d1828'; c.beginPath(); c.arc(0, -r*0.76, 2, 0, Math.PI*2); c.fill(); c.restore();
  c.restore();
}

/* ---------- 사격 FX (예광탄 · 파편 · 점수 팝업 · 탄피) ---------- */
function drawShootFx(c, s, t){
  // 예광탄
  for(const tr of s.tracers){
    const a = Math.max(0, 1 - tr.t / 0.1);
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a;
    c.strokeStyle = 'rgba(255,224,102,.9)'; c.lineWidth = 2.4; c.shadowColor = '#ffd166'; c.shadowBlur = 10;
    c.beginPath(); c.moveTo(tr.x1, tr.y1); c.lineTo(tr.x2, tr.y2); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(tr.x1, tr.y1); c.lineTo(tr.x2, tr.y2); c.stroke();
    c.restore();
  }
  // 파편
  for(const p of s.parts){
    const a = Math.max(0, Math.min(1, p.life / p.max));
    c.save(); c.globalAlpha = a; c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col;
    if(p.sq) c.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
    else { c.beginPath(); c.arc(0, 0, p.r, 0, Math.PI * 2); c.fill(); }
    c.restore();
  }
  // 탄피
  for(const sh of s.shells){
    c.save(); c.translate(sh.x, sh.y); c.rotate(sh.rot);
    const sg = c.createLinearGradient(0, -2, 0, 2); sg.addColorStop(0, '#fff3b0'); sg.addColorStop(.45, '#ffd166'); sg.addColorStop(1, '#9b6a12');
    rr(c, -4.5, -1.6, 9, 3.2, 1.1); c.fillStyle = sg; c.fill(); c.strokeStyle = 'rgba(70,42,0,.8)'; c.lineWidth = 0.8; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(-3, -0.7, 4.6, 0.8);
    c.restore();
  }
  // 팝업 / 충격 링
  for(const p of s.pops){
    const max = p.max || 0.85;
    if(p.ring){
      const k = p.t / max; c.save(); c.globalAlpha = Math.max(0, 1 - k); c.strokeStyle = p.col; c.lineWidth = 3 * (1 - k) + 0.6;
      c.beginPath(); c.arc(p.x, p.y, 8 + k * 30, 0, Math.PI * 2); c.stroke(); c.restore();
      continue;
    }
    const k = Math.min(1, p.t / max);
    c.save(); c.globalAlpha = Math.max(0, 1 - k * k);
    txt(c, p.txt, p.x, p.y - 22 - p.t * 34, {size:p.size || 15, color:p.col, stroke:'rgba(0,0,0,.8)', sw:5, shadow:p.col, blur:8});
    c.restore();
  }
}

function drawShootHud(c, t, s){
  const remain = Math.max(0, s.dur - t - (s.timeLoss || 0));
  const low = remain < 5;
  rr(c, 12, 38, 336, 44, 12); c.fillStyle = 'rgba(5,6,18,.64)'; c.fill();
  c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = 1; c.stroke();
  bar(c, 24, 47, 312, 9, remain / s.dur, low ? '#ff4d6d' : '#5ce1e6');
  txt(c, '⏱ ' + remain.toFixed(1) + '초', 24, 67, {size:11.5, color:low ? '#ff9aa8' : '#fff', align:'left'});
  txt(c, '🎯 ' + s.hits + ' / 12', 180, 67, {size:14, color:'#ffe066'});
  txt(c, s.bombsHit ? ('💣 -' + s.bombsHit) : '💣 0', 336, 67, {size:11.5, color:s.bombsHit ? '#ff7b88' : 'rgba(230,238,255,.65)', align:'right'});
}

/* ---------- 1인칭 메탈릭 총 모델 ---------- */
function shootGunPose(s, t){
  const kick = s.kick || 0;
  const tilt = (s.aim.x - 180) / 180 * 0.46 + Math.sin(t*1.9)*0.008;
  const tx = 180 + (s.aim.x - 180) * 0.22;
  const ty = 474 + (s.aim.y - 190) * 0.055 + kick * 14;
  const ang = tilt + kick * 0.035;
  const mx = tx + Math.sin(ang) * 126;
  const my = ty - Math.cos(ang) * 126;
  return {tx:tx, ty:ty, ang:ang, mx:mx, my:my};
}
function drawShootGun(c, s, t){
  const pose = shootGunPose(s, t);
  c.save();
  c.translate(pose.tx, pose.ty); c.rotate(pose.ang);
  // 총 아래 손/장갑 실루엣
  c.fillStyle = '#151a2b';
  c.beginPath(); c.ellipse(-3, 12, 25, 22, -0.15, 0, Math.PI*2); c.fill();
  c.fillStyle = '#1f2740'; c.beginPath(); c.ellipse(-10, 6, 12, 19, 0.25, 0, Math.PI*2); c.fill();

  // 그립
  const gr = c.createLinearGradient(-18, 0, 18, 0); gr.addColorStop(0, '#4a5269'); gr.addColorStop(.25, '#2a3046'); gr.addColorStop(.7, '#131827'); gr.addColorStop(1, '#080a12');
  c.beginPath(); c.moveTo(-16, -25); c.lineTo(13, -25); c.lineTo(19, 15); c.lineTo(-5, 20); c.closePath(); c.fillStyle = gr; c.fill();
  c.strokeStyle = '#05060c'; c.lineWidth = 2; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.15)'; c.lineWidth = 1;
  for(let i=0;i<4;i++){ c.beginPath(); c.moveTo(-10+i*5, -18); c.lineTo(-6+i*5, 12); c.stroke(); }

  // 방아쇠 가드
  c.strokeStyle = '#2b334c'; c.lineWidth = 3.2; c.beginPath(); c.arc(-4, -23, 15, 0.1, Math.PI * 1.15); c.stroke();
  c.strokeStyle = '#aeb8cf'; c.lineWidth = 1.1; c.beginPath(); c.arc(-4, -23, 15, 0.15, Math.PI * 1.05); c.stroke();

  // 슬라이드 (상부 프레임)
  const sl = c.createLinearGradient(-20, 0, 20, 0); sl.addColorStop(0, '#f4f8ff'); sl.addColorStop(.2, '#c2cce2'); sl.addColorStop(.48, '#737e9a'); sl.addColorStop(.75, '#39425c'); sl.addColorStop(1, '#1c2236');
  rr(c, -19, -82, 38, 58, 7); c.fillStyle = sl; c.fill(); c.strokeStyle = '#070911'; c.lineWidth = 2; c.stroke();
  // 슬라이드 상단 하이라이트
  c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-16, -80, 32, 2);
  // 배출구
  rr(c, 4, -75, 14, 12, 2.5); c.fillStyle = '#0c0f1a'; c.fill(); c.strokeStyle = '#9da9c4'; c.lineWidth = 1; c.stroke();
  // 노리쇠 홈
  for(let i=0;i<4;i++){ c.strokeStyle = 'rgba(8,10,20,.65)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-16, -62 + i*5); c.lineTo(-8, -63 + i*5); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.moveTo(-16, -61 + i*5); c.lineTo(-8, -62 + i*5); c.stroke(); }
  // 슬라이드 네온 액센트
  c.save(); c.shadowColor = '#5ce1e6'; c.shadowBlur = 7; c.fillStyle = 'rgba(124,234,242,.85)'; c.fillRect(-15, -45, 12, 2); c.restore();

  // 배럴
  const br = c.createLinearGradient(-11, 0, 11, 0); br.addColorStop(0, '#dfe7f7'); br.addColorStop(.28, '#9ba7c2'); br.addColorStop(.55, '#4e5872'); br.addColorStop(.8, '#2a3148'); br.addColorStop(1, '#171c2c');
  rr(c, -10, -129, 20, 50, 4); c.fillStyle = br; c.fill(); c.strokeStyle = '#070911'; c.lineWidth = 1.8; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-5, -126, 2.2, 42);
  // 언더배럴 레이저 모듈
  rr(c, -12, -102, 24, 12, 4); c.fillStyle = '#22283c'; c.fill(); c.strokeStyle = '#070911'; c.lineWidth = 1.2; c.stroke();
  c.save(); c.shadowColor = '#ff4d6d'; c.shadowBlur = 6; c.fillStyle = '#ff6b80'; c.beginPath(); c.arc(0, -96, 1.8, 0, Math.PI*2); c.fill(); c.restore();

  // 총구 링
  const mz = c.createRadialGradient(-2, -131, 1, 0, -129, 8); mz.addColorStop(0, '#dce6fa'); mz.addColorStop(.65, '#697590'); mz.addColorStop(1, '#1b2134');
  c.beginPath(); c.ellipse(0, -129, 8.5, 5, 0, 0, Math.PI*2); c.fillStyle = mz; c.fill(); c.strokeStyle = '#05070e'; c.lineWidth = 1.3; c.stroke();
  c.beginPath(); c.ellipse(0, -129, 4.4, 2.6, 0, 0, Math.PI*2); c.fillStyle = '#03040a'; c.fill();

  // 가늠쇠 (앞)
  c.beginPath(); c.moveTo(-4, -128); c.lineTo(0, -140); c.lineTo(4, -128); c.closePath(); c.fillStyle = '#dbe4f7'; c.fill(); c.strokeStyle = '#0b0f1c'; c.lineWidth = 1; c.stroke();
  // 가늠자 (뒤)
  for(const sx of [-13, 8]){
    const sg2 = c.createLinearGradient(sx, -90, sx+5, -80); sg2.addColorStop(0, '#f2f6ff'); sg2.addColorStop(1, '#4a536d');
    rr(c, sx, -90, 5, 9, 1.5); c.fillStyle = sg2; c.fill(); c.strokeStyle = '#070911'; c.lineWidth = 1; c.stroke();
  }
  // 총열 상단 하이라이트
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-8, -122, 16, 1.2);
  c.restore();
}

function drawMuzzleFlash(c, s, t){
  if(!s.flashT || s.flashT <= 0) return;
  const k = Math.max(0, Math.min(1, s.flashT / 0.095));
  const pose = shootGunPose(s, t);
  c.save(); c.translate(pose.mx, pose.my); c.rotate(pose.ang);
  c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(0, -4, 1, 0, -4, 44 * k + 8);
  g.addColorStop(0, 'rgba(255,255,220,' + (0.95 * k) + ')'); g.addColorStop(.35, 'rgba(255,200,80,' + (0.6 * k) + ')'); g.addColorStop(1, 'rgba(255,120,30,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, -4, 44 * k + 8, 0, Math.PI*2); c.fill();
  // 별 모양 화염
  for(let i=0;i<8;i++){
    const a = -Math.PI/2 + (i - 3.5) * 0.34 + Math.sin(t*90 + i)*0.06;
    const len = (i%2 ? 18 : 32) * k + 7;
    c.save(); c.rotate(a);
    c.fillStyle = i%2 ? 'rgba(255,240,170,.95)' : 'rgba(255,170,55,.9)';
    c.beginPath(); c.moveTo(0, -3.2); c.lineTo(len, 0); c.lineTo(0, 3.2); c.closePath(); c.fill();
    c.restore();
  }
  c.fillStyle = 'rgba(255,255,255,' + (0.95*k) + ')'; c.beginPath(); c.arc(0, -2, 6 + 4*k, 0, Math.PI*2); c.fill();
  c.restore();
}

function drawCrosshair(c, s, x, y, t){
  const spread = 12 + (s.crossKick || 0) * 11;
  const nearBomb = s.targets && s.targets.some(tg=>tg.alive && tg.kind === 'bomb' && Math.hypot(tg.x - x, tg.y - y) < tg.r + 14);
  const col = nearBomb ? '#ff4d6d' : '#ffe066';
  c.save(); c.translate(x, y);
  // 바깥 어두운 테두리
  c.strokeStyle = 'rgba(0,0,0,.62)'; c.lineWidth = 4.5; c.lineCap = 'round';
  drawCrosshairShape(c, spread);
  c.strokeStyle = col; c.lineWidth = 1.8; c.shadowColor = col; c.shadowBlur = 6;
  drawCrosshairShape(c, spread);
  // 중앙 점
  c.fillStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.arc(0, 0, 2.6, 0, Math.PI*2); c.fill();
  c.fillStyle = col; c.beginPath(); c.arc(0, 0, 1.5, 0, Math.PI*2); c.fill();
  // 조준 회전 틱
  c.shadowBlur = 4; c.strokeStyle = col; c.lineWidth = 1.2;
  for(let i=0;i<4;i++){ const a = Math.PI/4 + i*Math.PI/2; c.beginPath(); c.moveTo(Math.cos(a)*(spread+5), Math.sin(a)*(spread+5)); c.lineTo(Math.cos(a)*(spread+10), Math.sin(a)*(spread+10)); c.stroke(); }
  c.restore();
  function drawCrosshairShape(c2, sp){
    c2.beginPath();
    c2.moveTo(-sp-8, 0); c2.lineTo(-sp, 0);
    c2.moveTo(sp, 0); c2.lineTo(sp+8, 0);
    c2.moveTo(0, -sp-8); c2.lineTo(0, -sp);
    c2.moveTo(0, sp); c2.lineTo(0, sp+8);
    c2.stroke();
    c2.beginPath(); c2.arc(0, 0, sp * 0.68, 0, Math.PI*2); c2.globalAlpha = 0.75; c2.stroke(); c2.globalAlpha = 1;
  }
}

/* ============================================================
   게임 3 — 🏀 농구 게임 (₩15,000 · 20초 · 슛 쿨다운 · 콤보 2배)
   ============================================================ */
const BSK_GOOD_HALF = 13 / 3; // 기존 13 → 약 4.33 (3배 좁아진 초록 명중 구간)
function createBasket(){
  const g = {
    id:'basket', name:'농구 게임', icon:'🏀', cost:15000, prize:'30점↑ → ₩1,000,000',
    info:'20초 동안 움직이는 골대에 슛! 아래 <b>파워 게이지의 좁아진 초록 구간</b>에 바늘이 겹칠 때 <b>[🏀 슛!]</b>을 누르세요. 공이 돌아와야 다음 슛이 가능해요(연타 불가)! 골 2점 · <b>3연속 골부터 콤보 2배(4점)</b>, 점수가 오를수록 골대가 빨라져요!<br>🏆 <b>30점↑ ₩1,000,000</b> · 20점↑ ₩200,000 · 12점↑ ₩50,000 · 11점 이하 꽝!<span class="mg-kbhint">⌨️ 키보드: [🏀 슛!] 버튼에 포커스 후 Enter</span>',
    phase:'ready', t:0, st:null,
    reset(){
      this.t = 0;
      this.st = {dur:20, power:Math.random()*100, pdir:Math.random()<0.5?1:-1, hoopX:180, hdir:Math.random()<0.5?1:-1, score:0, streak:0, shots:0, makes:0, ball:null, cd:0, pops:[], over:false, flash:0};
    },
    buildControls(box){
      const b = document.createElement('button'); b.className = 'btn buy'; b.textContent = '🏀 슛!';
      b.addEventListener('pointerdown', e=>{ e.preventDefault(); this.shoot(); });
      kbTap(b, ()=>this.shoot());   // ⌨️ v153 — 버튼 포커스 후 Enter/Space 슛
      box.appendChild(b);
    },
    onPointer(x, y, kind){ if(kind === 'down') this.shoot(); },
    hoopPct(){ const s = this.st; return ((s.hoopX - 80) / 200) * 100; },
    shoot(){
      const s = this.st; if(!s || s.ball || s.cd > 0 || s.over) return;
      s.shots++;
      const hp = this.hoopPct();
      const diff = Math.abs(s.power - hp);
      const good = diff <= BSK_GOOD_HALF;
      const sx = 288, sy = 392;
      const hx = s.hoopX, hy = 168;
      s.ball = {x:sx, y:sy, fromX:sx, fromY:sy, toX: good ? hx : (s.power < hp ? hx - 46 : hx + 46), toY: good ? hy : hy - 8, t:0, dur:0.54, good:good, scored:false};
      s.pendingHoop = hx;
      API().sfx('whoosh');
    },
    update(dt, t){
      const s = this.st; this.t = t;
      // 파워 게이지 왕복 (속도 증가: 92 → 108)
      s.power += s.pdir * 108 * dt;
      if(s.power >= 100){ s.power = 100; s.pdir = -1; } if(s.power <= 0){ s.power = 0; s.pdir = 1; }
      // 골대 왕복: 기본 78 → 98, 점수가 오를수록 빨라져 최대 205px/s
      const hsp = Math.min(205, 98 + s.score * 2.9);
      s.hoopX += s.hdir * hsp * dt;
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
            s.flash = 0.3; API().sfx('swish'); if(s.streak >= 3) API().sfx('combo');
          } else {
            s.streak = 0;
            s.pops.push({x:b.toX, y:150, t:0, txt:'아쉽다!', col:'#ff9aa8'});
            API().sfx('rim');
          }
        }
        // 공이 내려온 뒤 쿨다운 → 다음 슛 가능 (연타 불가)
        if(s.ball && s.ball.t > s.ball.dur + 0.26){ s.ball = null; s.cd = 0.18; }
      }
      for(const p of s.pops) p.t += dt;
      s.pops = s.pops.filter(p=>p.t < 1.0);
      if(t >= s.dur) s.over = true;
    },
    isOver(){ return !!(this.st && this.st.over); },
    getResult(){
      const s = this.st, sc = s.score;
      let amt = 0; if(sc >= 30) amt = 1000000; else if(sc >= 20) amt = 200000; else if(sc >= 12) amt = 50000;
      if(amt > 0) API().grant(amt);
      if(sc >= 30) return {win:true, icon:'🏀', title:'대박! ' + sc + '점 달성!', sub:'골 ' + s.makes + '개 · 최고 콤보 달성', amount:amt, note:'대박 상금 ₩1,000,000 입금 완료!'};
      if(sc >= 20) return {win:true, icon:'🏀', title:'결과 ' + sc + '점', sub:'골 ' + s.makes + ' / 슛 ' + s.shots, amount:amt, note:'20점↑ ₩200,000! 30점↑면 ₩1,000,000!'};
      if(sc >= 12) return {win:true, icon:'🏀', title:'결과 ' + sc + '점', sub:'골 ' + s.makes + ' / 슛 ' + s.shots, amount:amt, note:'12점↑ ₩50,000! 20점↑ ₩200,000 · 30점↑ ₩1,000,000'};
      return {win:false, icon:'🏀', title:'결과 ' + sc + '점', sub:'골 ' + s.makes + ' / 슛 ' + s.shots, amount:0, note:'11점 이하 꽝! 12점↑ ₩50,000 · 20점↑ ₩200,000 · 30점↑ ₩1,000,000'};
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
      bar(c, 16, 42, 328, 10, remain / s.dur, remain < 6 ? '#ff4d6d' : '#ffd166');
      txt(c, '⏱ ' + remain.toFixed(1) + '초', 54, 66, {size:12, color:'#fff', align:'left'});
      txt(c, '🏀 ' + s.score + '점', W/2, 66, {size:16, color:'#fff3d0', stroke:'rgba(0,0,0,.6)'});
      txt(c, s.streak >= 2 ? '🔥 ' + s.streak + '연속!' : '', 310, 66, {size:13, color:'#ff9f1c', align:'right'});
      // 파워 게이지 + 골대 목표 구간 (3배 좁아진 초록 구간)
      const gx = 30, gy = 432, gw = 240, gh = 18;
      rr(c, gx, gy, gw, gh, 9); c.fillStyle = 'rgba(255,255,255,.14)'; c.fill();
      const hp = this.hoopPct();
      const lo = Math.max(0, hp - BSK_GOOD_HALF), hi = Math.min(100, hp + BSK_GOOD_HALF);
      const zx = gx + lo/100 * gw, zw = Math.max(4, (hi - lo)/100 * gw);
      rr(c, zx, gy - 3, zw, gh + 6, 6); c.fillStyle = 'rgba(94,230,168,.9)'; c.fill();
      c.strokeStyle = 'rgba(255,255,255,.78)'; c.lineWidth = 1; rr(c, zx, gy - 3, zw, gh + 6, 6); c.stroke();
      // 바늘
      const px = gx + s.power/100 * gw;
      c.fillStyle = '#ffe066'; c.fillRect(px - 2, gy - 8, 4, gh + 16);
      c.beginPath(); c.arc(px, gy + gh/2, 7, 0, Math.PI*2); c.fillStyle = '#fff'; c.fill();
      txt(c, '파워', gx - 2, gy + 9, {size:10, color:'#dbe6ff', align:'right'});
      txt(c, s.ball ? '공이 돌아오면 다음 슛!' : '좁은 초록 구간에 바늘이 오면 슛!', 192, 464, {size:10, color:s.ball ? '#ffd166' : 'rgba(230,238,255,.78)'});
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
   게임 4 — 🏍 아케이드 라이딩 (₩15,000 · 30초 · 3레인)
   ============================================================ */
function createRide(){
  const RIDE_DUR = 30;
  const g = {
    id:'ride', name:'아케이드 라이딩', icon:'🏍', cost:15000, prize:'무충돌 완주 → ₩1,000,000',
    info:'30초 동안 3레인 도로를 질주! <b>◀ ▶ 버튼(또는 화면 왼/오른쪽 탭)</b>으로 차선을 바꿔 장애물을 피하세요. 시간이 갈수록 빨라지고 <b>2레인을 막는 바늘구멍</b>과 <b>차선 변경 차량</b>이 늘어나요! <b>[⚡ 부스터]</b>는 잠깐 가속!<br>🏆 <b>무충돌 완주 ₩1,000,000</b> · 1회 충돌 완주 ₩80,000 · 2회 충돌 완주 ₩20,000 · 3회 충돌 크래시 ₩0<span class="mg-kbhint">⌨️ 키보드: ◀ ▶ 버튼에 포커스 후 Enter(1레인) · ⚡ 부스터는 누르고 있기</span>',
    phase:'ready', t:0, st:null,
    reset(){
      this.t = 0;
      this.st = {dur:RIDE_DUR, lane:1, px:180, objs:[], spawnT:0.55, coinT:0.6, dist:0, collisions:0, score:0, coins:0, boost:0.5, boosting:false, crash:false, over:false, flash:0, pops:[], inv:0, waves:0, walls:0, movers:0, spdNow:0.4};
    },
    buildControls(box){
      const mk = (label, cls, down, up)=>{ const b = document.createElement('button'); b.className = 'btn hold ' + cls; b.textContent = label;
        b.addEventListener('pointerdown', e=>{ e.preventDefault(); down(); b.classList.add('pressed'); });
        const off = ()=>{ if(up) up(); b.classList.remove('pressed'); };
        b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
        if(up) kbHold(b, down, up); else kbTap(b, down);   // ⌨️ v153 — ◀ ▶ 는 탭(1레인) · ⚡ 부스터는 홀드
        box.appendChild(b); return b; };
      mk('◀', 'cyan', ()=>this.steer(-1));
      mk('⚡ 부스터', 'gold', ()=>{ if(this.st){ this.st.boosting = true; if(this.st.boost > 0.05) API().sfx('boost'); } }, ()=>{ if(this.st) this.st.boosting = false; });
      mk('▶', 'cyan', ()=>this.steer(1));
    },
    steer(d){ const s = this.st; if(!s || s.over) return; const nl = Math.max(0, Math.min(2, s.lane + d)); if(nl !== s.lane){ s.lane = nl; API().sfx('warn'); } },
    onPointer(x, y, kind){ if(kind === 'down'){ this.steer(x < W/2 ? -1 : 1); } },
    spawnWave(s, t){
      const p = Math.min(1, t / s.dur);
      const all = [0, 1, 2];
      const recent = new Set(s.objs.filter(o=>o.kind !== 'coin' && o.z < 0.18).map(o=>o.lane));
      const colPool = ['#ff4d6d','#5ce1e6','#ffd166','#b197fc','#5ee6a8'];
      const wallChance = 0.18 + 0.42 * p; // 2레인 차단 확률 18% → 60%
      if(Math.random() < wallChance){
        let openCands = all.filter(l=>!recent.has(l)); if(!openCands.length) openCands = all;
        const open = openCands[Math.floor(Math.random() * openCands.length)];
        for(const lane of all){
          if(lane === open) continue;
          const kind = Math.random() < 0.45 ? 'barrier' : (Math.random() < 0.5 ? 'cone' : 'car');
          s.objs.push({kind:kind, lane:lane, visLane:lane, z:0, col:colPool[Math.floor(Math.random()*colPool.length)], wall:true});
        }
        s.walls++;
        return;
      }
      let cands = all.filter(l=>!recent.has(l)); if(!cands.length) cands = all;
      const lane = cands[Math.floor(Math.random() * cands.length)];
      const moverChance = p < 0.12 ? 0.14 : (0.24 + 0.14 * p);
      if(Math.random() < moverChance){
        const tos = [lane-1, lane+1].filter(l=>l >= 0 && l <= 2 && !recent.has(l));
        if(tos.length){
          const to = tos[Math.floor(Math.random() * tos.length)];
          s.objs.push({kind:'car', lane:lane, visLane:lane, z:0, col:'#ffd166', mover:true, move:{from:lane, to:to, at:0.56 + Math.random()*0.1}, switched:false});
          s.movers++;
          return;
        }
      }
      const kind = Math.random() < 0.42 ? 'car' : (Math.random() < 0.5 ? 'cone' : 'barrier');
      s.objs.push({kind:kind, lane:lane, visLane:lane, z:0, col:colPool[Math.floor(Math.random()*colPool.length)]});
    },
    update(dt, t){
      const s = this.st; this.t = t;
      if(s.crash){ s.crashT = (s.crashT || 0) + dt; if(s.crashT > 1.0) s.over = true; return; }
      const boosting = s.boosting && s.boost > 0;
      if(boosting){ s.boost = Math.max(0, s.boost - 0.34 * dt); } else { s.boost = Math.min(1, s.boost + 0.055 * dt); }
      const progress = Math.min(1, t / s.dur);
      const baseSpd = 0.40 + 0.36 * progress; // 0.40 → 0.76 (시간이 갈수록 가속)
      const spd = boosting ? baseSpd * 1.55 : baseSpd;
      s.spdNow = spd;
      s.dist += spd * dt;
      s.px += (this.laneX(s.lane) - s.px) * Math.min(1, 16 * dt);
      if(s.flash > 0) s.flash -= dt; if(s.inv > 0) s.inv -= dt;
      // 웨이브 스폰 (간격 0.72s → 0.46s로 점점 촘촘)
      s.spawnT -= dt;
      if(s.spawnT <= 0){
        s.spawnT = 0.72 - 0.26 * progress;
        this.spawnWave(s, t);
        s.waves++;
      }
      // 코인 생성 (안전 차선 위주)
      s.coinT -= dt;
      if(s.coinT <= 0){
        s.coinT = 0.62 + Math.random() * 0.5;
        const free = [0,1,2].filter(l=>!s.objs.some(o=>o.kind !== 'coin' && ((o.lane === l) || (o.move && o.move.to === l && !o.switched)) && o.z < 0.5));
        const lane = free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * 3);
        if(!s.objs.some(o=>o.lane === lane && o.z < 0.12)) s.objs.push({kind:'coin', lane:lane, visLane:lane, z:0});
      }
      // 이동 · 차선 변경 · 충돌
      for(const o of s.objs){
        o.z += spd * dt;
        if(o.visLane == null) o.visLane = o.lane;
        if(o.move && !o.switched && o.z >= o.move.at){
          o.lane = o.move.to; o.switched = true;
          s.pops.push({x:this.laneX(o.lane), y:318, t:0, txt:'↔ 차선 변경!', col:'#ffd166'});
          API().sfx('warn');
        }
        o.visLane += (o.lane - o.visLane) * Math.min(1, 11 * dt);
        if(o.hit) continue;
        if(o.z >= 0.88 && o.z <= 1.02 && o.lane === s.lane){
          if(o.kind === 'coin'){ o.hit = true; s.coins++; s.score += 100; s.boost = Math.min(1, s.boost + 0.22); s.pops.push({x:this.laneX(o.lane), y:390, t:0, txt:'+100 · 부스터↑', col:'#ffe066'}); API().sfx('coin'); }
          else if(s.inv <= 0){
            o.hit = true; s.collisions++; s.inv = 0.9; s.flash = 0.35;
            s.pops.push({x:this.laneX(o.lane), y:380, t:0, txt:'💥 충돌 ' + s.collisions + '/3', col:'#ff9aa8'});
            API().sfx('crash');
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
      if(s.crash) return {win:false, icon:'🏍', title:'💥 크래시!', sub:'장애물에 3번 부딪혔어요 (코인 ' + s.coins + '개 · ' + s.score + '점)', note:'무충돌 완주 시 ₩1,000,000 · 1회 충돌 ₩80,000 · 2회 충돌 ₩20,000'};
      const amt = s.collisions === 0 ? 1000000 : (s.collisions === 1 ? 80000 : 20000);
      API().grant(amt);
      if(s.collisions === 0) return {win:true, icon:'🏍', title:'퍼펙트 무충돌 완주!', sub:'30초 풀주행 · 코인 ' + s.coins + '개 · 점수 ' + s.score, amount:amt, note:'완주 상금 ₩1,000,000 입금 완료!'};
      return {win:true, icon:'🏍', title:'완주! (충돌 ' + s.collisions + '회)', sub:'30초 주행 · 코인 ' + s.coins + '개 · 점수 ' + s.score, amount:amt, note:s.collisions === 1 ? '1회 충돌 보상 ₩80,000! 무충돌이었다면 ₩1,000,000!' : '2회 충돌 보상 ₩20,000! 무충돌이었다면 ₩1,000,000!'};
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
      txt(c, '×' + (s.spdNow / 0.40).toFixed(1) + ' 속도 · ◀ ▶ · ⚡', 326, 456, {size:10, color:'rgba(230,238,255,.78)', align:'right'});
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
      const useLane = o.visLane == null ? o.lane : o.visLane;
      const x = this.laneX(useLane) * (0.22 + 0.78 * z) + 180 * (1 - (0.22 + 0.78 * z));
      // 차선 변경 예고 (움직이는 장애물)
      if(o.mover && !o.switched){
        const to = o.move.to, from = o.lane;
        const tx = this.laneX(to) * (0.22 + 0.78 * z) + 180 * (1 - (0.22 + 0.78 * z));
        const blink = Math.sin(t * 18) > 0;
        c.save(); c.globalAlpha = blink ? 1 : 0.52;
        txt(c, to > from ? '▶' : '◀', tx, y - 18 * scale, {size: 12 + scale * 7, color:'#ffd166', stroke:'rgba(0,0,0,.82)', sw:4});
        const bw = 78, bh = 18, byy = y - 54 * scale - 20;
        rr(c, x - bw/2, byy, bw, bh, 9); c.fillStyle = 'rgba(18,10,4,.9)'; c.fill(); c.strokeStyle = '#ffd166'; c.lineWidth = 1.2; c.stroke();
        txt(c, '⚠ 차선변경!', x, byy + bh/2 + 0.7, {size:10.5, color:'#ffd166', weight:900});
        c.restore();
      }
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
        if(o.mover){
          rr(c, -18, -43, 36, 8, 3); c.fillStyle = '#20263a'; c.fill();
          const dirSign = o.move.to > o.move.from ? 1 : -1;
          if(!o.switched && Math.sin(t*18) > 0){ c.fillStyle = '#ffd166'; c.beginPath(); c.arc(dirSign * 26, 12, 5, 0, Math.PI*2); c.fill(); }
          txt(c, '⚠', 0, -51, {size:14, color:'#ffd166', stroke:'rgba(0,0,0,.8)', sw:3});
        }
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
let retryUntil = 0, retryTimer = 0;
function clearRetryLock(){
  if(retryTimer){ clearInterval(retryTimer); retryTimer = 0; }
  retryUntil = 0;
}

function syncCash(){
  const G = SR.G; if(!G) return;
  const el = $('mgCash'); if(el) el.textContent = U.won(G.cash);
}
function clearControls(){
  const box = $('mgControls'); box.innerHTML = '';
  box.style.display = '';
}
function stop(){ if(raf){ cancelAnimationFrame(raf); raf = 0; } }
/* 🎮 v154 — #mgInfo 를 진행 상태줄로 전환(사전 프로브 실측: ready 지시문이 play·결과 화면에도 그대로 65~97px · 남은 시간/점수 DOM 텍스트 0)
   · ready = 기존 cur.info 그대로 · play = 1줄 상태줄(남은 초·점수 등 · 값이 바뀔 때만 DOM 쓰기) · end = 비움
   · 새 노드/버튼/CSS/저장 키 0 · 캔버스 HUD·게임 규칙·보상 무수정 · 인형뽑기 조준줄은 고정 문구라 v151 T3 infoTxt 동일성 유지 */
let mgInfoShown = null;
function mgStatusText(c, t){
  const s = (c && c.st) || {};
  if(c.id === 'shoot'){
    const remain = Math.max(0, (s.dur || 14) - t - (s.timeLoss || 0));
    return '⏱ ' + Math.ceil(remain) + '초 남음 · 🎯 ' + (s.hits || 0) + '/12' + (s.bombsHit ? ' · 💣 -' + s.bombsHit : '');
  }
  if(c.id === 'basket'){
    const remain = Math.max(0, (s.dur || 20) - t);
    return '⏱ ' + Math.ceil(remain) + '초 남음 · 🏀 ' + (s.score || 0) + '점 · 슛 ' + (s.shots || 0);
  }
  if(c.id === 'ride'){
    const remain = Math.max(0, (s.dur || 30) - t);
    return '⏱ ' + Math.ceil(remain) + '초 남음 · 🛣 ' + ((s.lane || 0) + 1) + '/3 레인 · 충돌 ' + (s.collisions || 0);
  }
  if(c.id === 'claw'){
    if(s.ph === 'aim') return '◀ ▶ 이동 · [집게 내리기]로 낚기 · 중앙 ±6px 확정!';
    if(s.hint) return s.hint;
    return ({down:'⬇️ 집게 내리는 중…', grab:'✊ 집는 중…', up:'⬆️ 끌어올리는 중…', move:'🏆 경품 이동 중…', release:'🎁 경품 받는 중…'})[s.ph] || '⏳ 진행 중…';
  }
  return '';
}
function syncMgInfo(c, t){
  const el = $('mgInfo'); if(!el) return;
  const txt = (c && c.phase === 'play') ? mgStatusText(c, t) : '';
  if(txt === mgInfoShown) return;
  mgInfoShown = txt;
  if(el.children.length){ el.textContent = txt; return; }   // ready 지시문(<b> 포함) → 상태줄 텍스트 1노드로 교체
  for(const n of el.childNodes){ if(n.nodeType === 3){ n.nodeValue = txt; return; } }   // 이후에는 같은 텍스트 노드 인플레이스
  el.textContent = txt;
}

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
  mgInfoShown = null;   // 🎮 v154 — ready 지시문은 기존 그대로(다음 play 시작 시 상태줄로 교체)
}

let mgInputGuardAt = 0;   // 🎮 v159 — play 시작 직후 0.3초 터치 가드(탭스루 방지: 시작 버튼 자리가 play 진입 즉시 캔버스/조작 버튼으로 바뀌어 두 번째 탭이 농구 즉시 슛·라이딩 즉시 차선 변경을 발동하던 문제 · 사전 프로브 실측)
function startPlay(free){
  if(!free && performance.now() < retryUntil){ API().toast('⏳ 잠깐, 게임 준비 중이에요!', null, 1200); return; }
  clearRetryLock();
  const G = SR.G;
  if(!free){
    if(!G || G.cash < cur.cost){ API().toast('💸 현금이 부족해요! (' + won(cur.cost) + ' 필요)', 'warn'); API().sfx('err'); return; }
    if(!API().charge(cur.cost)) return;
  }
  syncCash();
  cur.reset(); cur.phase = 'play'; cur.t = 0; cur.over = false;
  mgInputGuardAt = performance.now() + 300;   // 🎮 v159 — 시작 직후 0.3초 터치 가드(두 번째 접촉 차단 · 키보드 Enter 조작 무변)
  $('mgResult').classList.add('hidden'); $('mgResult').innerHTML = '';
  clearControls();
  cur.buildControls($('mgControls'));
  mgFocusPanel();   // ♿ v150 — 컨트롤 재생성(포커스 원 노드 제거) 뒤 #mgPanel 로 포커스 회수
  syncMgInfo(cur, 0);   // 🎮 v154 — play 진입 즉시 #mgInfo 를 상태줄로 전환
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
  // 📺 보상형 광고 ③: 실패/종료 시 [광고 보고 무료 재도전] (참가비 ₩0)
  const adBtn = document.createElement('button'); adBtn.id = 'mgAdRetry'; adBtn.className = 'btn ad';
  adBtn.textContent = '📺 광고 보고 무료 재도전';
  adBtn.addEventListener('click', ()=>{
    if(adBtn.disabled || !cur) return;
    if(!(window.SR && SR.Ads && SR.Ads.showRewarded)){ API().toast('광고 모듈을 불러올 수 없어요', 'warn'); return; }
    adBtn.disabled = true; adBtn.textContent = '📺 광고 준비 중…';
    SR.Ads.showRewarded({title:'오락실 무료 재도전', body:'광고를 끝까지 보면 ' + cur.name + ' 무료 재도전 기회를 드려요!', icon:cur.icon}).then(ok=>{
      if(!cur) return;
      if(!ok){ adBtn.disabled = false; adBtn.textContent = '📺 광고 보고 무료 재도전'; API().toast('📺 광고를 끝까지 봐야 무료 재도전이 돼요', null, 2200); return; }
      box.classList.add('hidden'); box.innerHTML = '';
      clearRetryLock();
      startPlay(true);
      API().toast('📺 광고 보상! <b>무료 재도전</b> (참가비 ₩0)', 'gold', 2400);
    });
  });
  cbox.appendChild(adBtn);
  const again = document.createElement('button'); again.id = 'mgAgain'; again.className = 'btn buy';
  const G = SR.G; const can = G && G.cash >= cur.cost;
  again.textContent = can ? ('🔁 한 번 더 · ' + won(cur.cost)) : '잔액 부족';
  again.disabled = true; // 1회 참가 후 쿨타임(연타 방지)
  again.addEventListener('click', ()=>{ if(performance.now() < retryUntil) return; box.classList.add('hidden'); box.innerHTML = ''; startPlay(); });
  cbox.appendChild(again);
  clearRetryLock();
  retryUntil = performance.now() + 1000;
  const tickRetry = ()=>{
    const left = Math.max(0, retryUntil - performance.now());
    if(left > 0){ again.disabled = true; again.textContent = '⏳ 준비 중… ' + (left / 1000).toFixed(1) + '초'; }
    else { clearRetryLock(); again.disabled = !can; again.textContent = can ? ('🔁 한 번 더 · ' + won(cur.cost)) : '잔액 부족'; }
  };
  tickRetry(); retryTimer = setInterval(tickRetry, 80);
  const closeB = document.createElement('button'); closeB.className = 'btn ghost'; closeB.textContent = '나가기';
  closeB.addEventListener('click', close);
  cbox.appendChild(closeB);
  mgFocusPanel();   // ♿ v150 — 결과 화면 컨트롤 재생성 뒤 #mgPanel 로 포커스 회수
  syncMgInfo(cur, cur.t);   // 🎮 v154 — 결과 화면에서는 상태줄을 비운다(ready 지시문 잔존 0)
}

function loop(ms){
  raf = requestAnimationFrame(loop);
  if(!cur) return;
  const t = ms / 1000; let dt = Math.min(0.05, Math.max(0.001, t - lastT)); lastT = t;
  if(cur.phase === 'play'){
    cur.t += dt;
    cur.update(dt, cur.t);
    syncMgInfo(cur, cur.t);   // 🎮 v154 — play 중 1줄 상태줄(남은 시간·점수 · 변경 시에만 DOM 쓰기)
  }
  if(ctx){
    ctx.clearRect(0, 0, W, H);
    if(cur.phase === 'ready') cur.drawIntro(ctx, t);
    else cur.draw(ctx, cur.t, dt);
  }
  if(cur.phase === 'play' && cur.isOver()) finishGame();
}

/* ♿ v150 — 오락실 미니게임 모달(#mgPanel role=dialog tabindex="-1") 포커스 관리(minigames.js 단일 소스)
   · 열림: 다이얼로그(#mgPanel)로 포커스 진입(첫 열림만 opener 기억 — .dcard 등) · startPlay/finishGame 컨트롤 재생성 뒤에도 #mgPanel 로 회수
   · Tab/Shift+Tab: 패널 안 보이는 활성 컨트롤만 순환(끝→처음 · 처음→끝) · 바깥 포커스는 패널로 회수(문서 keydown capture)
   · Esc 정책: ready·결과(end) 화면 = 닫기 · 진행 중(play) = 무시(참가비 포기·환불 없음 우발 방지 — ✕/나가기 버튼으로만)
   · 닫힘: 직전 컨트롤 복원(사라졌으면 같은 게임 .dcard → #bExit → 없음) · 새 노드 0 · 새 저장 키 0 · style.css 무수정 */
let mgReturnFocus = null, mgLastId = null;
function mgWrapVisible(){ const w = $('mgWrap'); return !!(w && !w.classList.contains('hidden')); }
function mgFocusables(){
  const p = $('mgPanel'); if(!p) return [];
  return Array.from(p.querySelectorAll('button, [href], input, select, textarea, [tabindex], [role="button"]')).filter(el => {
    if(el.disabled === true) return false;
    const ti = el.getAttribute('tabindex');
    if(ti !== null && Number(ti) < 0) return false;
    if(el.closest('[hidden]')) return false;
    const cs = getComputedStyle(el); if(cs.display === 'none' || cs.visibility === 'hidden') return false;
    return el.getClientRects().length > 0;
  });
}
function mgFocusPanel(){
  const p = $('mgPanel'); if(!p || !mgWrapVisible()) return false;
  try { p.focus({preventScroll:true}); } catch(e){ try { p.focus(); } catch(e2){} }
  return document.activeElement === p;
}
function mgFocusIn(){
  const p = $('mgPanel'); if(!p) return false;
  const a = document.activeElement;
  mgReturnFocus = (a && a !== document.body && a !== document.documentElement && typeof a.focus === 'function' && !p.contains(a)) ? a : null;
  return mgFocusPanel();
}
function mgFocusTrap(e){
  const p = $('mgPanel'); if(!p) return;
  const list = mgFocusables(); if(!list.length) return;
  const first = list[0], last = list[list.length - 1], a = document.activeElement;
  if(!p.contains(a)){ e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
  if(e.shiftKey && (a === first || a === p)){ e.preventDefault(); last.focus(); return; }
  if(!e.shiftKey && a === last){ e.preventDefault(); first.focus(); return; }
}
function mgFocusRestore(){
  const r = mgReturnFocus; mgReturnFocus = null;
  const vis = el => { if(!el || !document.contains(el)) return false; const cs = getComputedStyle(el); if(cs.display === 'none' || cs.visibility === 'hidden') return false; return el.getClientRects().length > 0; };
  let target = vis(r) ? r : null;
  if(!target && mgLastId){ try { const c = document.querySelector('#dockList .dcard.arc[data-id="' + mgLastId + '"]'); if(vis(c)) target = c; } catch(e){} }
  if(!target){ const be = $('bExit'); if(vis(be)) target = be; }
  if(target){ try { target.focus({preventScroll:true}); } catch(e){ try { target.focus(); } catch(e2){} } }
}
/* ♿ v151 — 오락실 진행 중(play) 이탈 안전 안내(사전 프로브 실측: Esc 무반응 · 토스트 z-index 62 < #mgWrap 66 로 가려짐 · ✕ 1탭 즉시 참가비 몰수)
   · body.mg-open(#mgWrap 열림) 동안 #toasts z-index 68(style.css +2줄: 주석·규칙 각 1) → play 중 Esc 안내 토스트가 패널 위로 보인다(Esc 무시 정책 유지 · 환불 없음 고지)
   · play 중 ✕/배경 오탭 1탭 = 즉시 종료 대신 경고 토스트 + 2.5초 내 2탭에만 종료(참가비 환불 없음 · ready·end 는 기존 1탭 · programmatic close 즉시 · 새 노드/버튼/저장 키 0) */
let mgQuitArmAt = 0;
function mgPlayEscNotice(){
  API().toast('⏸️ 게임 진행 중에는 Esc로 나갈 수 없어요 — 나가려면 ✕ 나가기 (참가비 환불 없음)', null, 2000);
}
function mgArmOrClose(){
  if(cur && cur.phase === 'play'){
    const now = performance.now();
    if(now - mgQuitArmAt > 2500){
      mgQuitArmAt = now;
      API().toast('⚠️ 한 번 더 누르면 게임을 포기해요 · 참가비 ' + won(cur.cost) + ' 환불 없음', 'warn', 2400);
      return;
    }
  }
  close();
}
function open(id){
  const f = FACTORY[id]; if(!f || !SR.GameAPI) return;
  const wasOpen = mgWrapVisible();
  stop();
  cur = f(); mgLastId = id;
  cur.phase = 'ready'; cur.t = 0; cur.over = false;
  cur.reset();
  $('mgTitle').textContent = cur.icon + ' ' + cur.name;
  $('mgSub').textContent = '1회 ' + won(cur.cost) + ' · ' + cur.prize;
  $('mgResult').classList.add('hidden'); $('mgResult').innerHTML = '';
  syncCash();
  clearRetryLock();
  $('mgWrap').classList.remove('hidden'); $('mgWrap').setAttribute('aria-hidden', 'false');
  SR.syncModalInert();   // ♿ v157 — 오락실 열림 동안 배경 루트 inert(#mgWrap 최상위)
  document.body.classList.add('mg-open'); mgQuitArmAt = 0;   // ♿ v151 — 오락실 열림 동안 #toasts z-index 68(패널 위 안내 토스트)
  buildReadyControls();
  if(!wasOpen) mgFocusIn();   // ♿ v150 — 첫 열림에서 opener 기억 후 #mgPanel 진입(재열림 시 기억 보존)
  if(SR.GameAPI && SR.GameAPI.sfx) SR.GameAPI.sfx('arcade');
  lastT = performance.now() / 1000;
  raf = requestAnimationFrame(loop);
}
function close(){
  stop(); clearRetryLock();
  const wasOpen = mgWrapVisible();
  if(cur && cur.phase === 'play'){ /* 진행 중 닫기 = 포기(환불 없음) */ }
  cur = null;
  const w = $('mgWrap'); if(w){ w.classList.add('hidden'); w.setAttribute('aria-hidden', 'true'); }
  SR.syncModalInert();   // ♿ v157 — 닫힘 inert 해제(포커스 복원 전)
  document.body.classList.remove('mg-open'); mgQuitArmAt = 0;   // ♿ v151 — 오락실 닫힘 시 토스트 z-index 원복 · 2탭 가드 초기화
  if(SR.GameAPI) SR.GameAPI.save();
  if(wasOpen) mgFocusRestore();   // ♿ v150 — 닫힘 시 직전 컨트롤(없으면 같은 게임 .dcard → #bExit) 복원
  if(window.SR && SR.GameAPI) SR.GameAPI.toast('🎮 오락실 게임을 나왔어요', null, 1500);
}

/* 이벤트 연결 */
if(cv){
  const toXY = e=>{ const r = cv.getBoundingClientRect(); return {x:(e.clientX - r.left) / r.width * W, y:(e.clientY - r.top) / r.height * H}; };
  cv.addEventListener('pointerdown', e=>{ if(performance.now() < mgInputGuardAt) return; if(!cur || cur.phase !== 'play') return; e.preventDefault(); const p = toXY(e); if(cur.onPointer) cur.onPointer(p.x, p.y, 'down'); });   // 🎮 v159 — 시작 직후 0.3초 캔버스 터치 가드
  cv.addEventListener('pointermove', e=>{ if(!cur || cur.phase !== 'play' || !cur.onPointer) return; const p = toXY(e); cur.onPointer(p.x, p.y, 'move'); });
  cv.addEventListener('pointerup', e=>{ if(!cur || cur.phase !== 'play' || !cur.onPointer) return; const p = toXY(e); cur.onPointer(p.x, p.y, 'up'); });
  cv.addEventListener('pointercancel', e=>{ if(!cur || cur.phase !== 'play' || !cur.onPointer) return; const p = toXY(e); cur.onPointer(p.x, p.y, 'up'); });
}
const closeBtn = $('mgClose'); if(closeBtn) closeBtn.addEventListener('click', mgArmOrClose);   // ♿ v151 — play 중 1탭은 2탭 가드(오탭 참가비 몰수 방지)
const bgBtn = $('mgBg'); if(bgBtn) bgBtn.addEventListener('click', mgArmOrClose);
/* 🎮 v159 — play 시작 직후 0.3초 #mgControls 캡처 pointerdown 가드(새로 그려진 조작 버튼으로 첫 탭이 관통하는 것 차단 · 포인터만 · 키보드 Enter·v153 kbHold/kbTap 무변) */
const mgCtlGuard = $('mgControls');
if(mgCtlGuard) mgCtlGuard.addEventListener('pointerdown', e=>{ if(performance.now() < mgInputGuardAt){ e.preventDefault(); e.stopImmediatePropagation(); } }, true);
/* ♿ v150 — 문서 keydown(capture): 오락실 열림 중 Tab 트랩(패널 안 순환 · 바깥 포커스 회수) · Esc 정책(ready·end 닫기 / 진행 중 play 무시) */
document.addEventListener('keydown', e=>{
  if(!mgWrapVisible()) return;
  if(e.key === 'Tab'){ mgFocusTrap(e); return; }
  if(e.key === 'Escape'){
    if(cur && cur.phase === 'play'){ e.preventDefault(); mgPlayEscNotice(); return; }   // ♿ v151 — 진행 중 Esc = 무시 유지 + 패널 위 안전 안내 토스트(환불 없음 고지)
    e.preventDefault(); close(); return;
  }
}, true);

SR.MG = {
  open: open, close: close,
  isOpen(){ const w = $('mgWrap'); return !!(cur && w && !w.classList.contains('hidden')); },
  cur: ()=>cur,
  pause(on){ if(!cur) return; if(on && cur.phase === 'play') cur.phase = 'paused'; else if(!on && cur.phase === 'paused'){ cur.phase = 'play'; lastT = performance.now() / 1000; } },
  games: { claw:{cost:10000}, shoot:{cost:20000}, basket:{cost:15000}, ride:{cost:15000} },
  _startPlay: startPlay,
  _finish: finishGame,
  focusables: mgFocusables, focusPanel: mgFocusPanel, focusTrap: mgFocusTrap, focusRestore: mgFocusRestore, returnFocus: ()=>mgReturnFocus,   // ♿ v150 — 포커스 관리 헬퍼 QA 훅
};
})();
