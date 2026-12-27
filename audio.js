/* ===== audio.js — 서울 배달 라이더 3D 사운드 엔진 (WebAudio 합성 · iOS Safari 언락 · 구역 앰비언스) ===== */
(function(){
'use strict';
const SR = window.SR, U = SR.U;

const AMB_ZONE = {
  myeongdong:{cut:300, tr:0.15, pad:[220, 329.6], padG:0.030, lvl:0.052},
  seongsu:   {cut:210, tr:0.075,pad:[174.6, 261.6], padG:0.046, lvl:0.050},
  hongdae:   {cut:240, tr:0.095,pad:[196, 293.7], padG:0.052, lvl:0.050},
  gangnam:   {cut:150, tr:0.085,pad:[146.8, 220],  padG:0.042, lvl:0.048},
  /* v22 신규 6구역 앰비언스 */
  jongno:    {cut:260, tr:0.11, pad:[196, 293.7],  padG:0.05,  lvl:0.05},
  euljiro:   {cut:230, tr:0.10, pad:[174.6, 261.6],padG:0.05,  lvl:0.052},
  yeouido:   {cut:190, tr:0.06, pad:[146.8, 220],  padG:0.03,  lvl:0.055},
  itaewon:   {cut:280, tr:0.13, pad:[220, 329.6],  padG:0.05,  lvl:0.05},
  sillim:    {cut:210, tr:0.09, pad:[174.6, 261.6],padG:0.048, lvl:0.05},
  jamsil:    {cut:160, tr:0.08, pad:[146.8, 220],  padG:0.04,  lvl:0.048},
  interior:  {cut:180, tr:0.03, pad:[174.6, 261.6], padG:0.02,  lvl:0.020}
};

const BGM_SRC = {city:'bgm.mp3', arcade:'bgm_arcade.mp3'};
const BGM_VOL = {city:0.52, arcade:0.42}; // × master(0.55) ≈ 0.29 / 0.23 — 엔진·효과음을 방해하지 않게 은은하게

const A = SR.Audio = {
  ctx:null, master:null, sfxBus:null, ready:false, muted:false, unlocked:false,
  eng:null, amb:null, noiseBuf:null, ambOn:true, ambZone:null,
  bgm:null, bgmOn:true, bgmMode:'none',
  bgmVol:0.7, sfxVol:0.8, sfxOn:true, mood:'bluehour',

  /* ---------- 언락 / 초기화 ---------- */
  init(){ this.unlock(); },
  unlock(){
    try{
      if(!this.ctx){
        const AC = window.AudioContext || window.webkitAudioContext;
        if(!AC) return false;
        const ctx = new AC();
        this.ctx = ctx;
        this.master = ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.55;
        this.master.connect(ctx.destination);
        // SFX 버스 (효과음·엔진·앰비언스 볼륨/음소거를 따로 조절)
        this.sfxBus = ctx.createGain();
        this.sfxBus.gain.value = this.sfxOn ? this.sfxVol : 0;
        this.sfxBus.connect(this.master);
        // 노이즈 버퍼 (1초 백색소음)
        const len = Math.floor(ctx.sampleRate * 1.0);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        let seed = 987654321;
        for(let i=0;i<len;i++){ seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = (seed / 0x3fffffff) - 1; }
        this.noiseBuf = buf;
        this._buildEngine();
        this._buildAmbience();
        this._buildBgm();
        this.ready = true;
      }
      this.resume();
      this._applyBgm();
      // iOS Safari: 무음 버퍼 1프레임 재생으로 오디오 세션을 확실히 깨운다
      if(!this.unlocked){
        this.unlocked = true;
        try{
          const b = this.ctx.createBuffer(1, 1, 22050);
          const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.ctx.destination); s.start(0);
        }catch(e){}
      }
      return true;
    }catch(e){ this.ready = false; return false; }
  },
  resume(){
    if(!this.ctx) return;
    try{
      if(this.ctx.state !== 'running'){ const p = this.ctx.resume(); if(p && p.then) p.catch(function(){}); }
    }catch(e){}
  },
  setMuted(m){
    this.muted = !!m;
    if(this.master){
      try{ this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ctx.currentTime, 0.02); }catch(e){ this.master.gain.value = this.muted ? 0 : 0.55; }
    }
    this._applyBgm();
    this._applyAmbience();
  },
  status(){
    const b = this.bgm || {};
    return {ready:this.ready, state:this.ctx ? this.ctx.state : 'none', muted:this.muted, unlocked:this.unlocked, amb:this.ambOn, zone:this.ambZone, mood:this.mood,
      ambLevels: this.amb ? {zone:+this.amb.gain.gain.value.toFixed(4), air:+this.amb.airG.gain.value.toFixed(4), rain:+this.amb.rainG.gain.value.toFixed(4), rainLow:+this.amb.rainLowG.gain.value.toFixed(4)} : null,
      bgmOn:this.bgmOn, bgmMode:this.bgmMode, bgmCity:!!(b.city && b.city.el && !b.city.el.paused), bgmArcade:!!(b.arcade && b.arcade.el && !b.arcade.el.paused),
      bgmVol:this.bgmVol, sfxVol:this.sfxVol, sfxOn:this.sfxOn};
  },
  setBgmVol(v){ this.bgmVol = U.clamp(v, 0, 1); this._applyBgm(); },
  setSfxVol(v){ this.sfxVol = U.clamp(v, 0, 1); this._applySfxBus(); },
  setSfxOn(on){ this.sfxOn = !!on; this._applySfxBus(); try{ if(SR.store) SR.store.set('sfxOn', this.sfxOn); }catch(e){} },
  _applySfxBus(){
    if(!this.ctx || !this.sfxBus) return;
    try{ this.sfxBus.gain.setTargetAtTime(this.sfxOn ? this.sfxVol : 0, this.ctx.currentTime, 0.03); }catch(e){}
  },

  /* ---------- 무료 BGM (로파이 시티팝 야간 드라이브 · 8F 오락실 칩튠 루프) ---------- */
  _buildBgm(){
    const ctx = this.ctx;
    const mk = (src, vol)=>{
      const el = new Audio();
      el.src = src; el.loop = true; el.preload = 'auto';
      el.addEventListener('error', function(){});
      try{
        const node = ctx.createMediaElementSource(el);
        const g = ctx.createGain(); g.gain.value = 0;
        node.connect(g); g.connect(this.master);
        return {el:el, gain:g, vol:vol};
      }catch(e){
        try{ el.volume = vol; }catch(e2){}
        return {el:el, gain:null, vol:vol};
      }
    };
    this.bgm = {city:mk(BGM_SRC.city, BGM_VOL.city), arcade:mk(BGM_SRC.arcade, BGM_VOL.arcade), cur:'none'};
  },
  setBgm(mode){
    if(this.bgmMode === mode) return;
    this.bgmMode = mode || 'none';
    this._applyBgm();
  },
  setBgmOn(on){
    this.bgmOn = !!on;
    this._applyBgm();
    try{ if(SR.store) SR.store.set('bgm', this.bgmOn); }catch(e){}
  },
  _applyBgm(){
    if(!this.ready || !this.bgm) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const want = this.bgmOn ? this.bgmMode : 'none';
    for(const k of ['city', 'arcade']){
      const b = this.bgm[k]; if(!b) continue;
      const on = (k === want) && !this.muted;
      try{
        if(b.gain) b.gain.gain.setTargetAtTime(on ? b.vol * this.bgmVol : 0, t, on ? 0.35 : 0.25);
        else b.el.volume = on ? b.vol * this.bgmVol : 0;
      }catch(e){}
      if(on){
        if(b.el.paused){ const p = b.el.play(); if(p && p.catch) p.catch(function(){}); }
      } else if(!b.el.paused){
        setTimeout(function(){ try{ if(A.bgmMode !== k && !b.el.paused) b.el.pause(); }catch(e){} }, 600);
      }
    }
  },

  /* ---------- 기본 합성 ---------- */
  tone(freq, t0, dur, type, vol, slide, dest){
    if(!this.ctx) return;
    try{
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
      if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol || 0.15, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(dest || this.sfxBus || this.master);
      o.start(t0); o.stop(t0 + dur + 0.04);
    }catch(e){}
  },
  noise(t0, dur, vol, ftype, f0, q, f1, dest){
    if(!this.ctx || !this.noiseBuf) return;
    try{
      const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = ftype || 'bandpass';
      f.frequency.setValueAtTime(f0 || 800, t0); f.Q.value = q || 1;
      if(f1) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol || 0.1, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f); f.connect(g); g.connect(dest || this.sfxBus || this.master);
      s.start(t0, Math.random() * 0.6); s.stop(t0 + dur + 0.06);
    }catch(e){}
  },

  /* ---------- 탈것 엔진 (스쿠터 · 슈퍼바이크 · V12 슈퍼카 · 헬기) ---------- */
  _buildEngine(){
    const ctx = this.ctx;
    const g = {};
    g.o1 = ctx.createOscillator(); g.o1.type = 'sawtooth'; g.o1.frequency.value = 55;
    g.o2 = ctx.createOscillator(); g.o2.type = 'square'; g.o2.frequency.value = 27;
    const g2 = ctx.createGain(); g2.gain.value = 0.42;
    // 배기/로터 바람 노이즈
    g.nz = ctx.createBufferSource(); g.nz.buffer = this.noiseBuf; g.nz.loop = true;
    g.nzF = ctx.createBiquadFilter(); g.nzF.type = 'bandpass'; g.nzF.frequency.value = 420; g.nzF.Q.value = 0.7;
    g.nzG = ctx.createGain(); g.nzG.gain.value = 0;
    g.nz.connect(g.nzF); g.nzF.connect(g.nzG);
    // 터빈/바이크 하이톤
    g.wh = ctx.createOscillator(); g.wh.type = 'sine'; g.wh.frequency.value = 800;
    g.whG = ctx.createGain(); g.whG.gain.value = 0;
    g.wh.connect(g.whG);
    // 토토토 · 로터 쵸핑 (AM)
    g.chop = ctx.createGain(); g.chop.gain.value = 1;
    g.lfo = ctx.createOscillator(); g.lfo.type = 'square'; g.lfo.frequency.value = 16;
    g.lfoG = ctx.createGain(); g.lfoG.gain.value = 0;
    g.lfo.connect(g.lfoG); g.lfoG.connect(g.chop.gain);
    // 로우패스
    g.flt = ctx.createBiquadFilter(); g.flt.type = 'lowpass'; g.flt.frequency.value = 400; g.flt.Q.value = 0.9;
    g.o1.connect(g.flt); g.o2.connect(g2); g2.connect(g.flt);
    g.flt.connect(g.chop); g.nzG.connect(g.chop); g.whG.connect(g.chop);
    g.out = ctx.createGain(); g.out.gain.value = 0;
    g.chop.connect(g.out); g.out.connect(this.sfxBus || this.master);
    g.o1.start(); g.o2.start(); g.nz.start(); g.wh.start(); g.lfo.start();
    this.eng = g;
  },
  engine(ratio, active, kind){
    if(!this.ready || !this.eng) return;
    const g = this.eng, t = this.ctx.currentTime;
    const r = U.clamp(ratio || 0, 0, 1.4);
    const K = kind || 'scooter';
    let f1, f2, cut, vol, nzF, nzVol, lfoF, lfoBase, lfoAmt, whF, whVol, t1, t2, q;
    if(K === 'bike'){
      f1 = 78 + r * 230; f2 = f1 * 0.5; cut = 520 + r * 2300; vol = 0.050 + r * 0.060;
      nzF = 900 + r * 1900; nzVol = 0.012 + r * 0.030; lfoF = 28 + r * 46; lfoBase = 0.82; lfoAmt = 0.16;
      whF = 950 + r * 1000; whVol = 0.010 + r * 0.016; t1 = 'sawtooth'; t2 = 'square'; q = 1.4;
    } else if(K === 'super'){
      f1 = 40 + r * 150; f2 = 20 + r * 75; cut = 200 + r * 950; vol = 0.060 + r * 0.070;
      nzF = 240 + r * 520; nzVol = 0.020 + r * 0.038; lfoF = 13 + r * 12; lfoBase = 0.72; lfoAmt = 0.26;
      whF = 70 + r * 80; whVol = 0.008 + r * 0.012; t1 = 'sawtooth'; t2 = 'square'; q = 1.1;
    } else if(K === 'heli'){
      f1 = 86 + r * 52; f2 = 43 + r * 26; cut = 360 + r * 420; vol = 0.036 + r * 0.036;
      nzF = 170 + r * 190; nzVol = 0.050 + r * 0.055; lfoF = 13 + r * 5; lfoBase = 0.45; lfoAmt = 0.50;
      whF = 480 + r * 560; whVol = 0.016 + r * 0.022; t1 = 'sawtooth'; t2 = 'square'; q = 0.6;
    } else { // 기본 배달 스쿠터 — 경쾌한 단기통 토토토
      f1 = 46 + r * 105; f2 = 23 + r * 52; cut = 260 + r * 820; vol = 0.032 + r * 0.056;
      nzF = 300 + r * 520; nzVol = 0.008 + r * 0.020; lfoF = 11 + r * 27; lfoBase = 0.55; lfoAmt = 0.46;
      whF = 200 + r * 300; whVol = 0.004 + r * 0.005; t1 = 'sawtooth'; t2 = 'square'; q = 0.8;
    }
    const on = active && !this.muted && this.sfxOn;
    try{
      g.o1.type = t1; g.o2.type = t2;
      g.o1.frequency.setTargetAtTime(f1, t, 0.08);
      g.o2.frequency.setTargetAtTime(f2, t, 0.08);
      g.flt.frequency.setTargetAtTime(cut, t, 0.1);
      g.flt.Q.setTargetAtTime(q, t, 0.15);
      g.nzF.frequency.setTargetAtTime(nzF, t, 0.1);
      g.nzG.gain.setTargetAtTime(on ? nzVol : 0, t, 0.12);
      g.wh.frequency.setTargetAtTime(whF, t, 0.1);
      g.whG.gain.setTargetAtTime(on ? whVol : 0, t, 0.12);
      g.chop.gain.setTargetAtTime(lfoBase, t, 0.08);
      g.lfo.frequency.setTargetAtTime(lfoF, t, 0.1);
      g.lfoG.gain.setTargetAtTime(on ? lfoAmt : 0, t, 0.1);
      g.out.gain.setTargetAtTime(on ? vol : 0, t, 0.12);
    }catch(e){}
  },
  /* 슈퍼카 배기 팝콘 (가속 시) */
  pop(){
    if(!this.ready || this.muted || !this.sfxOn) return;
    const c = this.ctx.currentTime + 0.005;
    this.noise(c, 0.14, 0.17, 'lowpass', 1100, 0.9, 150);
    this.tone(72, c, 0.14, 'square', 0.11, 38);
  },
  /* 바이크·스쿠터 스로틀 퍼퍼링 */
  puff(kind){
    if(!this.ready || this.muted || !this.sfxOn) return;
    const c = this.ctx.currentTime + 0.005;
    if(kind === 'bike') this.noise(c, 0.09, 0.07, 'bandpass', 1900, 1.2, 700);
    else this.noise(c, 0.07, 0.05, 'bandpass', 620, 1.4, 260);
  },

  /* ---------- 구역 앰비언스 ---------- */
  _buildAmbience(){
    const ctx = this.ctx;
    const a = {};
    a.gain = ctx.createGain(); a.gain.gain.value = 0; a.gain.connect(this.sfxBus || this.master);
    a.hum = ctx.createBufferSource(); a.hum.buffer = this.noiseBuf; a.hum.loop = true;
    a.humF = ctx.createBiquadFilter(); a.humF.type = 'lowpass'; a.humF.frequency.value = 260; a.humF.Q.value = 0.4;
    a.humG = ctx.createGain(); a.humG.gain.value = 0.5;
    a.hum.connect(a.humF); a.humF.connect(a.humG); a.humG.connect(a.gain);
    a.tr = ctx.createBufferSource(); a.tr.buffer = this.noiseBuf; a.tr.loop = true;
    a.trF = ctx.createBiquadFilter(); a.trF.type = 'bandpass'; a.trF.frequency.value = 620; a.trF.Q.value = 0.5;
    a.trG = ctx.createGain(); a.trG.gain.value = 0.12;
    a.tr.connect(a.trF); a.trF.connect(a.trG); a.trG.connect(a.gain);
    a.o1 = ctx.createOscillator(); a.o1.type = 'sine'; a.o1.frequency.value = 196;
    a.o2 = ctx.createOscillator(); a.o2.type = 'triangle'; a.o2.frequency.value = 293.7;
    a.padG = ctx.createGain(); a.padG.gain.value = 0.035;
    a.o1.connect(a.padG); a.o2.connect(a.padG); a.padG.connect(a.gain);
    a.lfo = ctx.createOscillator(); a.lfo.type = 'sine'; a.lfo.frequency.value = 0.09;
    a.lfoG = ctx.createGain(); a.lfoG.gain.value = 0.010;
    a.lfo.connect(a.lfoG); a.lfoG.connect(a.padG.gain);
    // v14 — 🌃 서울 밤공기 / 멀리 들리는 도시 앰비언스 (bluehour · sunset 공통)
    a.air = ctx.createBufferSource(); a.air.buffer = this.noiseBuf; a.air.loop = true;
    a.airF = ctx.createBiquadFilter(); a.airF.type = 'lowpass'; a.airF.frequency.value = 320; a.airF.Q.value = 0.3;
    a.airG = ctx.createGain(); a.airG.gain.value = 0;
    a.air.connect(a.airF); a.airF.connect(a.airG); a.airG.connect(this.sfxBus || this.master);
    a.air2 = ctx.createBufferSource(); a.air2.buffer = this.noiseBuf; a.air2.loop = true;
    a.air2F = ctx.createBiquadFilter(); a.air2F.type = 'bandpass'; a.air2F.frequency.value = 1500; a.air2F.Q.value = 0.35;
    a.air2G = ctx.createGain(); a.air2G.gain.value = 0;
    a.air2.connect(a.air2F); a.air2F.connect(a.air2G); a.air2G.connect(this.sfxBus || this.master);
    a.airLfo = ctx.createOscillator(); a.airLfo.type = 'sine'; a.airLfo.frequency.value = 0.11;
    a.airLfoG = ctx.createGain(); a.airLfoG.gain.value = 0.012;
    a.airLfo.connect(a.airLfoG); a.airLfoG.connect(a.airG.gain);
    // v14 — 🌧️ 비 오는 밤: 은은한 화이트노이즈 빗소리 (하이패스 hiss + 로우패스 빗소리 웅웅)
    a.rain = ctx.createBufferSource(); a.rain.buffer = this.noiseBuf; a.rain.loop = true;
    a.rainHP = ctx.createBiquadFilter(); a.rainHP.type = 'highpass'; a.rainHP.frequency.value = 850; a.rainHP.Q.value = 0.4;
    a.rainLP = ctx.createBiquadFilter(); a.rainLP.type = 'lowpass'; a.rainLP.frequency.value = 6200; a.rainLP.Q.value = 0.5;
    a.rainG = ctx.createGain(); a.rainG.gain.value = 0;
    a.rain.connect(a.rainHP); a.rainHP.connect(a.rainLP); a.rainLP.connect(a.rainG); a.rainG.connect(this.sfxBus || this.master);
    a.rainLow = ctx.createBufferSource(); a.rainLow.buffer = this.noiseBuf; a.rainLow.loop = true;
    a.rainLowF = ctx.createBiquadFilter(); a.rainLowF.type = 'lowpass'; a.rainLowF.frequency.value = 420; a.rainLowF.Q.value = 0.4;
    a.rainLowG = ctx.createGain(); a.rainLowG.gain.value = 0;
    a.rainLow.connect(a.rainLowF); a.rainLowF.connect(a.rainLowG); a.rainLowG.connect(this.sfxBus || this.master);
    a.rainLfo = ctx.createOscillator(); a.rainLfo.type = 'sine'; a.rainLfo.frequency.value = 0.13;
    a.rainLfoG = ctx.createGain(); a.rainLfoG.gain.value = 0.03;
    a.rainLfo.connect(a.rainLfoG); a.rainLfoG.connect(a.rainG.gain);
    a.hum.start(); a.tr.start(); a.o1.start(); a.o2.start(); a.lfo.start();
    a.air.start(); a.air2.start(); a.airLfo.start(); a.rain.start(); a.rainLow.start(); a.rainLfo.start();
    this.amb = a;
  },
  setAmbience(zoneId){
    if(this.ambZone === zoneId) return;
    this.ambZone = zoneId || null;
    this._applyAmbience();
  },
  setAmbOn(on){
    this.ambOn = !!on;
    this._applyAmbience();
    try{ if(SR.store) SR.store.set('amb', this.ambOn); }catch(e){}
  },
  setMood(mood){
    this.mood = (mood === 'sunset' || mood === 'rain') ? mood : 'bluehour';
    this._applyAmbience();
  },
  _applyAmbience(){
    if(!this.ready || !this.amb) return;
    const z = this.ambZone ? AMB_ZONE[this.ambZone] : null;
    const outside = !!(this.ambZone && this.ambZone !== 'interior');
    const audible = this.ambOn && !this.muted;
    const mood = this.mood || 'bluehour';
    const rain = mood === 'rain';
    const t = this.ctx.currentTime;
    const a = this.amb;
    const lvl = (z && audible) ? z.lvl * (rain ? 0.55 : 1) : 0;
    try{
      a.gain.gain.setTargetAtTime(lvl, t, 0.5);
      if(z){
        a.humF.frequency.setTargetAtTime(z.cut, t, 0.8);
        a.trG.gain.setTargetAtTime(z.tr * (rain ? 0.7 : 1), t, 0.8);
        a.o1.frequency.setTargetAtTime(z.pad[0], t, 0.8);
        a.o2.frequency.setTargetAtTime(z.pad[1], t, 0.8);
        a.padG.gain.setTargetAtTime(z.padG, t, 0.8);
      }
      // 🌃 평소: 잔잔한 서울 밤공기 / 멀리 들리는 도시 앰비언스
      const airLvl = audible ? (outside ? (rain ? 0.040 : 0.060) : (this.ambZone ? 0.014 : 0)) : 0;
      const air2Lvl = audible ? (outside ? (rain ? 0.006 : 0.014) : 0) : 0;
      a.airG.gain.setTargetAtTime(airLvl, t, 1.2);
      a.air2G.gain.setTargetAtTime(air2Lvl, t, 1.2);
      // 🌧️ 비 오는 밤: 은은한 빗소리 (실내에서는 웅웅거리는 정도로 감쇠)
      const rainLvl = (audible && rain) ? (outside ? 0.155 : 0.050) : 0;
      const rainLowLvl = (audible && rain) ? (outside ? 0.095 : 0.030) : 0;
      a.rainG.gain.setTargetAtTime(rainLvl, t, 1.0);
      a.rainLowG.gain.setTargetAtTime(rainLowLvl, t, 1.0);
      if(a.rainLP) a.rainLP.frequency.setTargetAtTime(outside ? 6200 : 2200, t, 0.8);
    }catch(e){}
  },

  /* ---------- 효과음 ---------- */
  sfx(name){
    if(!this.ready || this.muted || !this.sfxOn) return;
    const c = this.ctx.currentTime + 0.004;
    switch(name){
      case 'tap': this.tone(1050, c, 0.045, 'triangle', 0.06); break;
      case 'ok': this.tone(660, c, 0.09, 'sine', 0.13); this.tone(990, c + 0.1, 0.16, 'sine', 0.13); break;
      case 'bell': // 백화점 입장 · 착석 · 서빙 벨 "띵!"
        this.tone(1568, c, 0.05, 'sine', 0.12); this.tone(2093, c, 0.75, 'sine', 0.11);
        this.tone(3136, c, 0.4, 'sine', 0.035); this.tone(1046.5, c, 0.5, 'sine', 0.04); break;
      case 'call': // 배달 콜 도착 "딩동-!"
        for(const o of [0, 0.5]){
          this.tone(1318.5, c + o, 0.16, 'sine', 0.17); this.tone(2637, c + o, 0.1, 'sine', 0.05);
          this.tone(1046.5, c + o + 0.17, 0.30, 'sine', 0.17); this.tone(2093, c + o + 0.17, 0.2, 'sine', 0.05);
        }
        break;
      case 'complete': // 픽업/배달 완료 "차라랑"
        [784, 988, 1175, 1568, 1975].forEach((f, i)=> this.tone(f, c + i * 0.072, 0.26, 'triangle', 0.105));
        this.noise(c + 0.28, 0.4, 0.03, 'highpass', 5200, 0.7); break;
      case 'cash': // 캐시 레지스터 "짤랑"
        this.noise(c, 0.05, 0.09, 'highpass', 3200, 0.7);
        this.tone(1975, c + 0.02, 0.07, 'square', 0.05); this.tone(2637, c + 0.08, 0.09, 'square', 0.05);
        this.tone(1568, c + 0.2, 0.32, 'sine', 0.09); this.tone(2093, c + 0.26, 0.34, 'sine', 0.06);
        this.noise(c + 0.2, 0.24, 0.028, 'bandpass', 6200, 3); break;
      case 'buy':
        this.tone(880, c, 0.09, 'triangle', 0.13); this.tone(1318, c + 0.08, 0.12, 'triangle', 0.13);
        this.tone(1760, c + 0.17, 0.2, 'sine', 0.12); this.noise(c + 0.17, 0.22, 0.03, 'bandpass', 5600, 3); break;
      case 'err': this.tone(180, c, 0.16, 'sawtooth', 0.09, 110); break;
      case 'buzz': this.tone(110, c, 0.32, 'sawtooth', 0.14, 70); this.tone(92, c + 0.02, 0.3, 'square', 0.08); break;
      case 'honk': this.tone(392, c, 0.16, 'square', 0.07); this.tone(330, c, 0.16, 'square', 0.07); break;
      case 'chime': this.tone(1568, c, 0.14, 'sine', 0.1); this.tone(2093, c + 0.13, 0.2, 'sine', 0.1); break;
      case 'warp': this.tone(300, c, 0.25, 'sine', 0.1, 900); this.noise(c, 0.22, 0.03, 'bandpass', 500, 1.5, 2400); break;
      case 'drop': this.tone(240, c, 0.25, 'sine', 0.1, 90); break;
      case 'hit': this.tone(980, c, 0.07, 'square', 0.09, 1400); this.tone(520, c + 0.04, 0.1, 'triangle', 0.08); break;
      case 'coin': this.tone(1320, c, 0.05, 'square', 0.07); this.tone(1760, c + 0.05, 0.09, 'square', 0.07); break;
      case 'win': [784, 988, 1175, 1568].forEach((f, i)=> this.tone(f, c + i * 0.09, 0.2, 'triangle', 0.13)); break;
      case 'lose': this.tone(392, c, 0.18, 'sawtooth', 0.08, 220); this.tone(294, c + 0.15, 0.3, 'sawtooth', 0.08, 140); break;
      case 'whistle': this.tone(1800, c, 0.5, 'sine', 0.08, 2100); break;

      /* ---- 오락실: 인형뽑기 ---- */
      case 'motor': // 레일 이동 위이잉
        this.tone(220, c, 0.34, 'sawtooth', 0.045, 265); this.tone(110, c, 0.34, 'square', 0.028, 132);
        this.noise(c, 0.3, 0.02, 'bandpass', 760, 2); break;
      case 'claw_down': // 집게 하강 기계음
        this.tone(260, c, 0.55, 'sawtooth', 0.045, 115); this.noise(c, 0.52, 0.03, 'bandpass', 900, 2, 380); break;
      case 'claw_bite': // 집게 닫힘 철컥
        this.tone(180, c, 0.09, 'square', 0.09, 88); this.noise(c, 0.07, 0.08, 'bandpass', 1500, 1.4); break;
      case 'claw_up': // 집게 상승
        this.tone(115, c, 0.5, 'sawtooth', 0.04, 300); this.noise(c, 0.45, 0.022, 'bandpass', 500, 2, 1100); break;
      case 'fall': // 낙하 "아~"
        this.tone(540, c, 0.5, 'sine', 0.12, 170); this.tone(400, c + 0.1, 0.55, 'triangle', 0.065, 120); break;
      case 'fanfare': // 성공 팡파르
        [523.3, 659.3, 784, 1046.5].forEach((f, i)=> this.tone(f, c + i * 0.085, 0.26, 'square', 0.055));
        [1046.5, 1318.5, 1568, 2093].forEach((f, i)=> this.tone(f, c + 0.36 + i * 0.07, 0.5, 'triangle', 0.09));
        this.noise(c + 0.36, 0.5, 0.03, 'highpass', 6000, 0.7); break;

      /* ---- 오락실: 사격 ---- */
      case 'gun': // 탕!
        this.noise(c, 0.16, 0.36, 'highpass', 900, 0.6, 280);
        this.noise(c, 0.3, 0.24, 'lowpass', 620, 0.8, 120);
        this.tone(145, c, 0.16, 'square', 0.2, 45); break;
      case 'ricochet': // 챙! 금속 명중
        this.tone(2350, c, 0.5, 'sine', 0.11, 1750); this.tone(3520, c, 0.3, 'triangle', 0.05);
        this.noise(c, 0.045, 0.07, 'highpass', 4200, 0.8); break;
      case 'boom': // 쾅! 폭발
        this.noise(c, 0.75, 0.42, 'lowpass', 520, 1, 70);
        this.tone(110, c, 0.6, 'sine', 0.3, 32);
        this.noise(c, 0.12, 0.22, 'highpass', 2200, 0.6); break;
      case 'shell': // 탄피 짤랑
        this.tone(4300, c, 0.05, 'sine', 0.045); this.tone(3650, c + 0.1, 0.09, 'sine', 0.04);
        this.tone(5100, c + 0.22, 0.05, 'sine', 0.025); break;

      /* ---- 오락실: 농구 ---- */
      case 'whoosh': // 슛 슝~
        this.noise(c, 0.28, 0.11, 'bandpass', 520, 2.2, 1900); break;
      case 'rim': // 텅!
        this.tone(390, c, 0.24, 'square', 0.08, 240); this.tone(780, c, 0.12, 'triangle', 0.05, 600);
        this.noise(c, 0.06, 0.09, 'bandpass', 1400, 2); break;
      case 'swish': // 찰싹 스위시
        this.noise(c, 0.3, 0.13, 'bandpass', 2600, 1.3, 800); this.noise(c + 0.02, 0.12, 0.05, 'highpass', 5200, 0.7); break;
      case 'combo': [880, 1109, 1319, 1760].forEach((f, i)=> this.tone(f, c + i * 0.05, 0.18, 'triangle', 0.09)); break;

      /* ---- 오락실: 아케이드 라이딩 ---- */
      case 'boost': // 슈웅
        this.tone(180, c, 0.42, 'sawtooth', 0.075, 1250); this.noise(c, 0.42, 0.11, 'bandpass', 500, 1.5, 2600); break;
      case 'warn': // 삐삐
        this.tone(988, c, 0.08, 'square', 0.075); this.tone(988, c + 0.12, 0.08, 'square', 0.075); break;
      case 'crash': // 쾅
        this.noise(c, 0.45, 0.34, 'lowpass', 800, 0.9, 90); this.tone(95, c, 0.35, 'sine', 0.22, 38); break;
      case 'arcade': // 오락실 입장 짧은 징글
        [659.3, 784, 987.8, 1318.5].forEach((f, i)=> this.tone(f, c + i * 0.07, 0.2, 'square', 0.055)); break;
    }
  }
};

/* 첫 터치/클릭에서 AudioContext 생성 + resume + 무음 버퍼 재생 (iOS Safari 언락) */
function gestureUnlock(){
  if(A.ready && A.ctx && A.ctx.state === 'running' && A.unlocked) return;
  A.unlock();
}
try{ A.ambOn = SR.store ? SR.store.get('amb', true) !== false : true; }catch(e){}
try{ A.bgmOn = SR.store ? SR.store.get('bgm', true) !== false : true; }catch(e){}
try{ A.sfxOn = SR.store ? SR.store.get('sfxOn', true) !== false : true; }catch(e){}
['pointerdown', 'touchstart', 'touchend', 'click', 'keydown'].forEach(function(ev){
  try{ window.addEventListener(ev, gestureUnlock, {capture:true, passive:true}); }catch(e){ window.addEventListener(ev, gestureUnlock, true); }
});
try{
  document.addEventListener('visibilitychange', function(){
    if(!document.hidden && A.ctx){ A.resume(); }
  });
}catch(e){}

})();
