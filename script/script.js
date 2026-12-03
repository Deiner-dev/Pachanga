{
const $=s=>document.querySelector(s);
const TAU=Math.PI*2,rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}};
const wrapA=a=>{a=(a+Math.PI)%TAU;if(a<0)a+=TAU;return a-Math.PI};
function shade(hex,amt){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;const t=amt<0?0:255,p=Math.abs(amt);r=Math.round(r+(t-r)*p);g=Math.round(g+(t-g)*p);b=Math.round(b+(t-b)*p);return`rgb(${r},${g},${b})`}

// ---------- jugadores ----------
const COLS=['#ff4d6d','#3a86ff','#ffbe0b','#06d6a0','#b15cff','#ff8c42'];
const DEF=['Rojo','Azul','Amarillo','Verde','Morado','Naranja'];
let localN=clamp(LS('pa_n')||4,2,6),N=localN,localNames=LS('pa_names')||DEF.slice(),names=localNames,target=LS('pa_t')||5,myName=LS('pa_me')||'';
const nameOf=i=>(names[i]||'').trim()||DEF[i];
let score=[0,0,0,0,0,0],mode='torneo',lastKey=null,curKey=null;
// role: 'local' (todos en un teléfono) | 'cpu' | 'host' (crea la sala) | 'guest' (se une)
let role='local',outEv=[],thumbing=false;
// el anfitrión guarda sonidos y efectos para repetirlos en los teléfonos de los invitados
function rec(e){if(role==='host'&&G&&!thumbing&&phase!=='idle')outEv.push(e)}

// ---------- audio ----------
let AC=null,NB=null;
function au(){
  if(AC){if(AC.state==='suspended'&&!document.hidden)AC.resume().catch(()=>{});return AC}
  try{AC=new (window.AudioContext||window.webkitAudioContext)();NB=AC.createBuffer(1,AC.sampleRate*.5|0,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}catch(e){AC=null}
  if(AC)setMusic(curMus); // el navegador solo deja sonar audio después del primer toque
  return AC}
function osc(f,d,type='sine',v=.1,f2=0,delay=0){if(!AC)return;try{const t=AC.currentTime+delay,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d+.02)}catch(e){}}
function noise(d,f,v=.2,type='lowpass',delay=0){if(!AC)return;try{const t=AC.currentTime+delay,s=AC.createBufferSource(),fl=AC.createBiquadFilter(),g=AC.createGain();s.buffer=NB;fl.type=type;fl.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(fl);fl.connect(g);g.connect(AC.destination);s.start(t);s.stop(t+d+.02)}catch(e){}}
const SFX0={
  dash:()=>{noise(.18,1200,.18,'bandpass');osc(220,.15,'triangle',.06,520)},
  bump:i=>{osc(140,.12,'sine',.25*i,60);noise(.08,500,.15*i)},
  splash:()=>{noise(.5,900,.3);osc(500,.3,'sine',.05,120)},
  jump:()=>osc(300,.18,'square',.05,700),
  land:()=>noise(.06,400,.12),
  bang:()=>{noise(.35,2500,.45);osc(120,.25,'sawtooth',.12,40)},
  early:()=>osc(200,.25,'square',.06,110),
  step:()=>osc(rnd(500,700),.05,'triangle',.04),
  kick:()=>{osc(180,.1,'sine',.25,70);noise(.05,1500,.15)},
  goal:()=>{[523,659,784,1047].forEach((f,i)=>osc(f,.25,'triangle',.09,0,i*.09));noise(1.2,3000,.08,'highpass',.1)},
  beep:h=>osc(h?880:440,.15,'square',.06),
  win:()=>[523,659,784,659,1047].forEach((f,i)=>osc(f,.3,'triangle',.09,0,i*.12)),
  ko:()=>{osc(400,.4,'sawtooth',.06,80);noise(.2,800,.2)}
};
const SFX={};for(const k in SFX0)SFX[k]=a=>{SFX0[k](a);rec(['s',k,a===undefined?null:a])};

// ---------- música (se genera aquí mismo, sin archivos: funciona sin internet) ----------
// 'menu': cumbia tranquila con marimba (100 bpm) · 'game': ritmo rápido de fiesta (140 bpm)
let musicOn=LS('pa_mus')??true,curMus='menu',song=null,mBus=null,mStep=0,mNext=0,mTimer=null;
const mtof=m=>440*Math.pow(2,(m-69)/12);
function mTone(t,f,d,type,v,D,f2){const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(D);o.start(t);o.stop(t+d+.03)}
function mNoise(t,d,f,v,type,D){const s=AC.createBufferSource(),fl=AC.createBiquadFilter(),g=AC.createGain();s.buffer=NB;fl.type=type;fl.frequency.value=f;
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(fl);fl.connect(g);g.connect(D);s.start(t,Math.random()*.3);s.stop(t+d+.03)}
const INS={
  kick:(t,D,v=.5)=>mTone(t,150,.17,'sine',v,D,42),
  snare:(t,D,v=.14)=>{mNoise(t,.12,1800,v,'bandpass',D);mTone(t,210,.07,'triangle',v*.5,D,120)},
  hat:(t,D,v=.04,l=.035)=>mNoise(t,l,7500,v,'highpass',D),
  bass:(t,m,d,D,v=.22)=>{mTone(t,mtof(m),d,'triangle',v,D);mTone(t,mtof(m)*2,d*.6,'sine',v*.25,D)},
  mar:(t,m,D,v=.1,d=.4)=>{mTone(t,mtof(m),d,'sine',v,D);mTone(t,mtof(m)*4,d*.25,'sine',v*.22,D)},
  lead:(t,m,d,D,v=.05)=>{const o=AC.createOscillator(),f=AC.createBiquadFilter(),g=AC.createGain();o.type='square';o.frequency.value=mtof(m);f.type='lowpass';f.frequency.value=2400;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.01);g.gain.setValueAtTime(v,t+d*.6);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(f);f.connect(g);g.connect(D);o.start(t);o.stop(t+d+.03)}
};
// 8 compases de corcheas (64 pasos); 0 = silencio. Acordes en notas MIDI.
const SONGS={
  menu:{bpm:100,vol:.55,
    prog:[[48,52,55],[45,48,52],[41,45,48],[43,47,50]], // Do · Lam · Fa · Sol
    mel:[76,0,79,0,81,79,76,0, 72,0,76,0,74,72,69,0, 69,72,74,0,77,0,76,74, 74,0,71,0,74,76,79,0,
         84,0,81,79,76,0,79,0, 81,0,79,76,72,0,74,76, 77,0,76,74,72,0,69,72, 74,76,74,71,67,0,0,0],
    tick(t,i,sd,D){const b=i>>3,s=i&7,ch=this.prog[b&3],r=ch[0];
      if(s===0||s===4)INS.kick(t,D,.4);
      if(s===2||s===6)INS.snare(t,D,.08);
      INS.hat(t,D,s&1?.045:.02);                                   // güira
      if(s===0||s===4)INS.bass(t,r,sd*1.7,D);if(s===3||s===6)INS.bass(t,r+7,sd*1.2,D,.18);
      if(s&1)for(const n of ch)INS.mar(t,n+12,D,.028,.14);          // acordes a contratiempo
      const n=this.mel[i];if(n)INS.mar(t,n,D,.1,.45)}},
  game:{bpm:140,vol:.5,
    prog:[[45,48,52],[41,45,48],[48,52,55],[43,47,50]], // Lam · Fa · Do · Sol
    mel:[81,0,79,76,0,74,76,0, 72,0,74,76,0,79,76,0, 76,0,74,72,0,69,72,74, 71,0,74,0,79,0,74,0,
         69,72,76,81,0,79,76,0, 77,0,76,72,0,74,72,0, 72,74,76,79,81,0,79,76, 74,0,79,0,83,0,0,0],
    tick(t,i,sd,D){const b=i>>3,s=i&7,ch=this.prog[b&3],r=ch[0];
      if(!(s&1))INS.kick(t,D,.45);
      if(s===2||s===6)INS.snare(t,D,.15);
      INS.hat(t,D,s&1?.055:.025,s&1?.06:.03);
      INS.bass(t,s&1?r+12:r,sd*.9,D,.17);
      const n=this.mel[i];if(n)INS.lead(t,n,sd*1.8,D);
      if(b>=4)INS.mar(t,ch[s%3]+24,D,.035,.18)}}                   // arpegio en la segunda mitad
};
function musTick(){if(!AC||!song||AC.state!=='running')return;const S=SONGS[song],sd=60/S.bpm/2;
  if(mNext<AC.currentTime)mNext=AC.currentTime+.05;
  while(mNext<AC.currentTime+.3){try{S.tick(mNext,mStep%64,sd,mBus)}catch(e){}mNext+=sd;mStep++}}
function musFade(){if(!mBus)return;const g=mBus,t=AC.currentTime;g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(0,t+.5);setTimeout(()=>{try{g.disconnect()}catch(_){}},900);mBus=null}
function setMusic(name){curMus=name;
  if(!AC)return;
  if(!musicOn){if(song){musFade();song=null}return}
  if(song===name)return;
  musFade();song=name;mBus=AC.createGain();mBus.gain.setValueAtTime(0,AC.currentTime);mBus.gain.linearRampToValueAtTime(SONGS[name].vol,AC.currentTime+.6);mBus.connect(AC.destination);
  mStep=0;mNext=AC.currentTime+.1;if(!mTimer)mTimer=setInterval(musTick,60)}
function musToggle(){musicOn=!musicOn;LS('pa_mus',musicOn);au();const c=curMus;song=musicOn?null:song;setMusic(c);musUI()}
function musUI(){document.querySelectorAll('.musbtn').forEach(b=>{b.classList.toggle('off',!musicOn);b.setAttribute('aria-pressed',String(musicOn));b.setAttribute('aria-label',musicOn?'Silenciar música':'Activar música')})}
// en segundo plano no se gasta batería: se pausa todo el audio
document.addEventListener('visibilitychange',()=>{if(!AC)return;if(document.hidden)AC.suspend().catch(()=>{});else AC.resume().catch(()=>{})});
addEventListener('pointerdown',()=>au(),true);

// ---------- entrada ----------
const inp=Array.from({length:6},()=>({down:false,hit:false,up:false}));
function press(i){const s=inp[i];if(!s.down){s.down=true;s.hit=true;padUI(i,true)}}
function release(i){const s=inp[i];if(s.down){s.down=false;s.up=true;padUI(i,false)}}
function clearEdges(){for(const s of inp){s.hit=false;s.up=false}}
function padUI(i,on){const b=document.querySelector(`.pad[data-i="${i}"]`);if(b)b.classList.toggle('on',on)}

// ---------- efectos ----------
let fx={parts:[],texts:[],shake:0},clock=0;
function burst(x,y,col,n=10,sp=120,g=0,size=3,life=.6){rec(['b',...arguments]);for(let i=0;i<n;i++){const a=Math.random()*TAU,v=sp*(.3+Math.random()*.7);fx.parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,g,l:life*(.6+Math.random()*.6),m:life,r:size*(.6+Math.random()*.8),c:col})}}
function confetti(x,y,n=60){rec(['c',...arguments]);const cs=['#ff4d6d','#ffd23d','#06d6a0','#3a86ff','#b15cff','#ff8c42'];for(let i=0;i<n;i++){const a=-Math.PI/2+rnd(-1.1,1.1),v=rnd(150,420);fx.parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,g:420,l:rnd(1.2,2.2),m:2,r:rnd(3,5.5),c:cs[i%6],sq:1,rot:rnd(0,6)})}}
function ftext(x,y,txt,col='#fff',size=22){rec(['t',...arguments]);fx.texts.push({x,y,txt,col,size,l:1.2})}
function fxUpdate(dt){for(const p of fx.parts){p.vx*=Math.exp(-1.5*dt);p.vy=p.vy*Math.exp(-1.5*dt)+p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.l-=dt;if(p.sq)p.rot+=dt*8}fx.parts=fx.parts.filter(p=>p.l>0);for(const t of fx.texts){t.l-=dt;t.y-=30*dt}fx.texts=fx.texts.filter(t=>t.l>0);fx.shake*=Math.exp(-8*dt);if(fx.shake<.3)fx.shake=0}
function fxDraw(c){for(const p of fx.parts){c.globalAlpha=clamp(p.l/p.m*1.4,0,1);c.fillStyle=p.c;if(p.sq){c.save();c.translate(p.x,p.y);c.rotate(p.rot);c.fillRect(-p.r,-p.r*.5,p.r*2,p.r);c.restore()}else{c.beginPath();c.arc(p.x,p.y,p.r,0,TAU);c.fill()}}c.globalAlpha=1;
  for(const t of fx.texts){c.globalAlpha=clamp(t.l*1.5,0,1);c.font=`${t.size}px "Lilita One",sans-serif`;c.textAlign='center';c.lineWidth=5;c.strokeStyle='rgba(30,10,50,.7)';c.strokeText(t.txt,t.x,t.y);c.fillStyle=t.col;c.fillText(t.txt,t.x,t.y)}c.globalAlpha=1}
function fit(c,W,H,d,ww,wh){const s=Math.min(W/ww,H/wh);let ox=(W-ww*s)/2,oy=(H-wh*s)/2;if(fx.shake){ox+=rnd(-1,1)*fx.shake;oy+=rnd(-1,1)*fx.shake}c.setTransform(d*s,0,0,d*s,d*ox,d*oy);return s}

// ---------- personaje ----------
function blob(c,x,y,r,col,o={}){
  const lift=o.lift||0,sq=o.sq||0,lk=o.look??Math.PI/2,lx=Math.cos(lk),ly=Math.sin(lk);
  c.save();c.translate(x,y);
  if(!o.noShadow){c.fillStyle='rgba(0,0,0,.28)';c.beginPath();c.ellipse(0,r*.78,r*.95/(1+lift/90),r*.3/(1+lift/90),0,0,TAU);c.fill()}
  c.translate(0,-lift);if(o.rot)c.rotate(o.rot);c.scale(1+sq*.2,1-sq*.2);
  if(o.ring){c.fillStyle=o.ring;c.beginPath();c.arc(0,0,r*1.16,0,TAU);c.fill()}
  const g=c.createRadialGradient(-r*.35,-r*.45,r*.1,0,0,r*1.05);g.addColorStop(0,shade(col,.45));g.addColorStop(.55,col);g.addColorStop(1,shade(col,-.4));
  c.fillStyle=o.grey?'#8d8a99':g;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();
  c.fillStyle='rgba(255,255,255,.5)';c.beginPath();c.ellipse(-r*.4,-r*.52,r*.24,r*.13,-.6,0,TAU);c.fill();
  const ex=r*.34,ey=-r*.1,er=r*.25,fx_=lx*r*.14,fy=ly*r*.1;
  for(const s of[-1,1]){const cx=s*ex+fx_,cy=ey+fy;
    if(o.face==='ko'){c.strokeStyle='#1b1530';c.lineWidth=r*.1;c.lineCap='round';c.beginPath();c.moveTo(cx-er*.6,cy-er*.6);c.lineTo(cx+er*.6,cy+er*.6);c.moveTo(cx+er*.6,cy-er*.6);c.lineTo(cx-er*.6,cy+er*.6);c.stroke()}
    else if(o.face==='win'){c.strokeStyle='#1b1530';c.lineWidth=r*.1;c.lineCap='round';c.beginPath();c.arc(cx,cy+er*.3,er*.6,Math.PI*1.15,Math.PI*1.85);c.stroke()}
    else{c.fillStyle='#fff';c.beginPath();c.ellipse(cx,cy,er,er*1.15,0,0,TAU);c.fill();c.fillStyle='#1b1530';c.beginPath();c.arc(cx+lx*er*.4,cy+ly*er*.45,er*.55,0,TAU);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(cx+lx*er*.4-er*.18,cy+ly*er*.45-er*.2,er*.18,0,TAU);c.fill()}}
  c.fillStyle='rgba(255,110,150,.5)';c.beginPath();c.ellipse(-r*.58,r*.2,r*.15,r*.09,0,0,TAU);c.ellipse(r*.58,r*.2,r*.15,r*.09,0,0,TAU);c.fill();
  c.strokeStyle='#1b1530';c.fillStyle='#1b1530';c.lineWidth=r*.09;c.lineCap='round';
  if(o.face==='win'||o.face==='happy'){c.beginPath();c.arc(fx_*.5,r*.22,r*.26,.15*Math.PI,.85*Math.PI);c.fill()}
  else if(o.face==='ko'||o.face==='scared'){c.beginPath();c.ellipse(fx_*.5,r*.35,r*.11,r*.14,0,0,TAU);c.fill()}
  else if(o.face==='grit'){c.fillStyle='#fff';c.fillRect(-r*.2+fx_*.5,r*.24,r*.4,r*.14);c.strokeRect(-r*.2+fx_*.5,r*.24,r*.4,r*.14)}
  else{c.beginPath();c.arc(fx_*.5,r*.2,r*.15,.2*Math.PI,.8*Math.PI);c.stroke()}
  if(o.hat==='cowboy'){c.fillStyle='#7a4a24';c.beginPath();c.ellipse(0,-r*.78,r*1.05,r*.22,0,0,TAU);c.fill();c.fillStyle='#8f5a2e';c.beginPath();c.moveTo(-r*.55,-r*.8);c.quadraticCurveTo(-r*.6,-r*1.45,-r*.15,-r*1.35);c.quadraticCurveTo(0,-r*1.2,r*.15,-r*1.35);c.quadraticCurveTo(r*.6,-r*1.45,r*.55,-r*.8);c.fill();c.fillStyle='#3b2412';c.fillRect(-r*.55,-r*.95,r*1.1,r*.12)}
  if(o.hat==='band'){c.fillStyle=o.bandCol||'#fff';c.fillRect(-r*.9,-r*.62,r*1.8,r*.2)}
  if(o.crown){c.fillStyle='#ffd23d';c.strokeStyle='#b88400';c.lineWidth=r*.06;c.beginPath();c.moveTo(-r*.5,-r*.82);c.lineTo(-r*.55,-r*1.35);c.lineTo(-r*.25,-r*1.08);c.lineTo(0,-r*1.45);c.lineTo(r*.25,-r*1.08);c.lineTo(r*.55,-r*1.35);c.lineTo(r*.5,-r*.82);c.closePath();c.fill();c.stroke()}
  c.restore();
}

// ---------- física común ----------
function collide(a,b,rest=1){const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),m=a.r+b.r;if(d<=0||d>=m)return 0;const nx=dx/d,ny=dy/d,ov=m-d,ma=a.m||1,mb=b.m||1,tot=ma+mb;a.x-=nx*ov*mb/tot;a.y-=ny*ov*mb/tot;b.x+=nx*ov*ma/tot;b.y+=ny*ov*ma/tot;const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(rv>=0)return 0;const j=-(1+rest)*rv/(1/ma+1/mb);a.vx-=j*nx/ma;a.vy-=j*ny/ma;b.vx+=j*nx/mb;b.vy+=j*ny/mb;return-rv}
function collideStatic(b,x,y,r,rest=.8){const dx=b.x-x,dy=b.y-y,d=Math.hypot(dx,dy),m=b.r+r;if(d<=0||d>=m)return;const nx=dx/d,ny=dy/d;b.x=x+nx*m;b.y=y+ny*m;const vn=b.vx*nx+b.vy*ny;if(vn<0){b.vx-=(1+rest)*vn*nx;b.vy-=(1+rest)*vn*ny}}
function dashCtl(p,dt,s,base){
  p.cd-=dt;p.sq*=Math.exp(-7*dt);
  if(s&&s.up&&p.ch>0){const sp=base*(.45+.85*p.ch);p.vx+=Math.cos(p.ang)*sp;p.vy+=Math.sin(p.ang)*sp;p.cd=.28;p.sq=.4+.6*p.ch;burst(p.x-Math.cos(p.ang)*p.r,p.y-Math.sin(p.ang)*p.r,'rgba(255,255,255,.8)',8,80,0,3,.4);SFX.dash();p.ch=0}
  if(s&&s.down&&p.cd<=0)p.ch=Math.min(1,p.ch+dt*1.8);else{if(!(s&&s.down))p.ch=0;p.ang+=p.spin*dt}
}
function capV(p,m){const s=Math.hypot(p.vx,p.vy);if(s>m){p.vx*=m/s;p.vy*=m/s}}
function phys(p,dt,fr){const f=Math.exp(-fr*dt);p.vx*=f;p.vy*=f;p.x+=p.vx*dt;p.y+=p.vy*dt}
function aim(c,p,col){const r=p.r,a=p.ang,ch=p.ch;
  c.save();c.translate(p.x,p.y);
  if(ch>0){c.strokeStyle='rgba(255,255,255,.9)';c.lineWidth=4;c.lineCap='round';c.beginPath();c.arc(0,0,r+7,-Math.PI/2,-Math.PI/2+TAU*ch);c.stroke()}
  c.rotate(a);const d=r+10+ch*10;c.fillStyle='rgba(255,255,255,.35)';for(let i=0;i<3;i++){c.beginPath();c.arc(d+12+i*10+ch*8,0,2,0,TAU);c.fill()}
  c.fillStyle=col;c.strokeStyle='#fff';c.lineWidth=2.5;c.beginPath();c.moveTo(d+14,0);c.lineTo(d,-8);c.lineTo(d+3,0);c.lineTo(d,8);c.closePath();c.fill();c.stroke();c.restore()}
function dasher(id,x,y,ang,k){return{id,x,y,vx:0,vy:0,r:20,m:1,ang,spin:(k%2?1:-1)*3.3,cd:0,ch:0,sq:0,alive:true,fall:0}}

// =============== JUEGO 1: SUMO ===============
function makeSumo(ids){
  const n=ids.length,g={ww:400,wh:400,t:0,R:165,res:undefined,end:0,ps:ids.map((id,k)=>{const a=k/n*TAU-Math.PI/2;return dasher(id,200+Math.cos(a)*105,200+Math.sin(a)*105,a+Math.PI,k)}),rip:[]};
  g.update=(dt,live)=>{g.t+=dt;
    if(Math.random()<dt*1.5)g.rip.push({r:g.R+20,a:1});for(const q of g.rip){q.r+=dt*35;q.a-=dt*.35}g.rip=g.rip.filter(q=>q.a>0);
    if(live&&g.t>12&&g.R>100){g.R-=dt*4.5;g.shrink=true}else g.shrink=false;
    for(const p of g.ps){if(!p.alive){p.fall+=dt;p.x+=p.vx*dt*.5;p.y+=p.vy*dt*.5;continue}dashCtl(p,dt,live?inp[p.id]:null,320);phys(p,dt,2);capV(p,380)}
    for(let a=0;a<g.ps.length;a++)for(let b=a+1;b<g.ps.length;b++){const A=g.ps[a],B=g.ps[b];if(A.alive&&B.alive){const im=collide(A,B,1.25);if(im>70){const x=(A.x+B.x)/2,y=(A.y+B.y)/2;burst(x,y,'#fff6c2',Math.min(16,im/25|0),im*.5,0,3,.4);fx.shake=Math.min(10,im/50);SFX.bump(Math.min(1,im/400));A.sq=B.sq=.6}}}
    const outNow=[];for(const p of g.ps)if(p.alive&&Math.hypot(p.x-200,p.y-200)>g.R+8){outNow.push(p.id);p.alive=false;p.fall=0;burst(p.x,p.y,'#9fd8ff',22,160,300,4,.9);burst(p.x,p.y,COLS[p.id],8,90,200,3,.6);fx.shake=9;SFX.splash();ftext(p.x,p.y-30,'¡Fuera!','#fff',22)}
    if(outNow.length)g.lastOut=outNow;
    const al=g.ps.filter(p=>p.alive);if(live&&g.res===undefined&&al.length<=1){g.end+=dt;if(g.end>1)g.res=al.length?al.map(p=>p.id):(g.lastOut||[])}
  };
  g.draw=(c,W,H,d)=>{
    c.setTransform(d,0,0,d,0,0);const bg=c.createRadialGradient(W/2,H/2,10,W/2,H/2,Math.max(W,H)*.7);bg.addColorStop(0,'#1a6ea0');bg.addColorStop(1,'#062645');c.fillStyle=bg;c.fillRect(0,0,W,H);
    c.strokeStyle='rgba(255,255,255,.06)';c.lineWidth=2;for(let i=0;i<14;i++){const y=(i*67+clock*12)%(H+40)-20;c.beginPath();c.moveTo(0,y);for(let x=0;x<=W;x+=20)c.lineTo(x,y+Math.sin(x*.03+clock+i)*4);c.stroke()}
    fit(c,W,H,d,400,400);
    for(const q of g.rip){c.strokeStyle=`rgba(190,230,255,${q.a*.3})`;c.lineWidth=2;c.beginPath();c.arc(200,200,q.r,0,TAU);c.stroke()}
    for(const p of g.ps)if(!p.alive&&p.fall<.8)blob(c,p.x,p.y,p.r*Math.max(.05,1-p.fall*1.2),COLS[p.id],{face:'ko',noShadow:true});
    const R=g.R;c.fillStyle='#6b4423';c.beginPath();c.ellipse(200,212,R+16,R+14,0,0,TAU);c.fill();
    c.fillStyle='#8a5a2e';c.beginPath();c.arc(200,204,R+16,0,TAU);c.fill();
    const sg=c.createRadialGradient(185,180,10,200,200,R+10);sg.addColorStop(0,'#f6e2b3');sg.addColorStop(1,'#d8b071');c.fillStyle=sg;c.beginPath();c.arc(200,200,R+10,0,TAU);c.fill();
    c.strokeStyle=g.shrink&&Math.sin(clock*10)>0?'#ff4d6d':'#c49a52';c.lineWidth=9;c.beginPath();c.arc(200,200,R,0,TAU);c.stroke();
    c.strokeStyle='rgba(90,60,20,.35)';c.lineWidth=9;c.setLineDash([3,9]);c.beginPath();c.arc(200,200,R,0,TAU);c.stroke();c.setLineDash([]);
    c.fillStyle='rgba(255,255,255,.85)';c.fillRect(178,185,6,30);c.fillRect(216,185,6,30);
    c.strokeStyle='rgba(120,80,30,.15)';c.lineWidth=1;for(let i=0;i<5;i++){c.beginPath();c.arc(200,200,R*(.25+i*.15),0,TAU);c.stroke()}
    const al=g.ps.filter(p=>p.alive).sort((a,b)=>a.y-b.y);
    for(const p of al){aim(c,p,COLS[p.id]);blob(c,p.x,p.y,p.r,COLS[p.id],{look:p.ang,sq:p.sq,face:p.ch>.5?'grit':(Math.hypot(p.x-200,p.y-200)>R-25?'scared':''),hat:'band',bandCol:'#fff'})}
    fxDraw(c);
  };
  return g;
}

// =============== JUEGO 2: FÚTBOL ===============
function makeFutbol(ids){
  const TEAM=[{n:'Sol',c:'#ffd23d'},{n:'Luna',c:'#4cc9f0'}];
  const g={ww:300,wh:480,t:0,res:undefined,sc:[0,0],pause:0,team:ids.map((id,k)=>k%2),TEAM};
  const L=20,R=280,T=30,B=450,G0=100,G1=200;
  g.kick=()=>{const tm=[[],[]];ids.forEach((id,k)=>tm[k%2].push(id));
    g.ps=ids.map((id,k)=>{const t=k%2,list=tm[t],j=list.indexOf(id),m=list.length,x=L+(R-L)*(j+1)/(m+1),y=t?150:330;const p=dasher(id,x,y,t?Math.PI/2:-Math.PI/2,k);p.r=17;p.spin=(j%2?1:-1)*3.1;p.team=t;return p});
    g.ball={x:150,y:240,vx:0,vy:0,r:10,m:.45,rot:0}};
  g.kick();
  g.update=(dt,live)=>{g.t+=dt;
    if(g.pause>0){g.pause-=dt;if(g.pause<=0){if(g.win!==undefined)g.res=ids.filter((id,k)=>k%2===g.win);else g.kick()}for(const p of g.ps){p.vx*=.9;p.vy*=.9}return}
    for(const p of g.ps){dashCtl(p,dt,live?inp[p.id]:null,330);phys(p,dt,1.9);
      if(p.x<L+p.r){p.x=L+p.r;p.vx=Math.abs(p.vx)*.5}if(p.x>R-p.r){p.x=R-p.r;p.vx=-Math.abs(p.vx)*.5}
      if(p.y<T+p.r){p.y=T+p.r;p.vy=Math.abs(p.vy)*.5}if(p.y>B-p.r){p.y=B-p.r;p.vy=-Math.abs(p.vy)*.5}}
    const b=g.ball;phys(b,dt,.75);b.rot+=Math.hypot(b.vx,b.vy)*dt/b.r;
    for(let i=0;i<g.ps.length;i++){for(let j=i+1;j<g.ps.length;j++){const im=collide(g.ps[i],g.ps[j],1.1);if(im>80){SFX.bump(Math.min(1,im/400));fx.shake=Math.min(6,im/70)}}
      const im=collide(g.ps[i],b,1);if(im>40){SFX.kick();burst(b.x,b.y,'#fff',6,90,0,2,.3)}}
    const sp=Math.hypot(b.vx,b.vy);if(sp>520){b.vx*=520/sp;b.vy*=520/sp}
    if(b.x<L+b.r){b.x=L+b.r;b.vx=Math.abs(b.vx)*.85}if(b.x>R-b.r){b.x=R-b.r;b.vx=-Math.abs(b.vx)*.85}
    const inMouth=b.x>G0&&b.x<G1;
    if(!inMouth){if(b.y<T+b.r){b.y=T+b.r;b.vy=Math.abs(b.vy)*.85}if(b.y>B-b.r){b.y=B-b.r;b.vy=-Math.abs(b.vy)*.85}}
    for(const [px,py] of [[G0,T],[G1,T],[G0,B],[G1,B]]){collideStatic(b,px,py,5,.8);for(const p of g.ps)collideStatic(p,px,py,5,.4)}
    if(live&&inMouth&&(b.y<T-4||b.y>B+4)){const tm=b.y<T?0:1;g.sc[tm]++;SFX.goal();fx.shake=10;confetti(b.x,b.y<T?T+10:B-10,70);ftext(150,240,'¡GOOOL!',TEAM[tm].c,46);
      if(g.sc[tm]>=2){g.win=tm;g.pause=2.2}else g.pause=1.8;b.vx*=.2;b.vy*=.2}
    if(b.y<T-14)b.y=T-14;if(b.y>B+14)b.y=B+14;
  };
  g.resTitle=()=>g.win!==undefined?`¡Gana el equipo ${TEAM[g.win].n}!`:null;
  g.draw=(c,W,H,d)=>{
    c.setTransform(d,0,0,d,0,0);c.fillStyle='#163d24';c.fillRect(0,0,W,H);
    if(!g.crowd){g.crowd=[];for(let i=0;i<260;i++)g.crowd.push([Math.random(),Math.random(),COLS[i%6],Math.random()*6])}
    for(const[x,y,cl,ph]of g.crowd){c.fillStyle=cl;c.globalAlpha=.55;c.beginPath();c.arc(x*W,y*H+Math.sin(clock*6+ph)*1.5,3,0,TAU);c.fill()}c.globalAlpha=1;
    fit(c,W,H,d,300,480);
    c.fillStyle='rgba(0,0,0,.35)';c.fillRect(L-8,T-26,R-L+16,B-T+52);
    for(let i=0;i<10;i++){c.fillStyle=i%2?'#3a9a48':'#43a952';c.fillRect(L,T+i*(B-T)/10,R-L,(B-T)/10+1)}
    c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=2.5;c.strokeRect(L,T,R-L,B-T);c.beginPath();c.moveTo(L,240);c.lineTo(R,240);c.stroke();c.beginPath();c.arc(150,240,38,0,TAU);c.stroke();
    c.strokeRect(80,T,140,55);c.strokeRect(80,B-55,140,55);c.strokeRect(112,T,76,22);c.strokeRect(112,B-22,76,22);
    c.fillStyle='#fff';c.beginPath();c.arc(150,240,3,0,TAU);c.fill();
    for(const [y,dir,tc] of [[T,-1,g.TEAM[1].c],[B,1,g.TEAM[0].c]]){c.fillStyle='rgba(255,255,255,.12)';c.fillRect(G0,dir<0?y-18:y,G1-G0,18);c.strokeStyle='rgba(255,255,255,.45)';c.lineWidth=1;
      for(let x=G0;x<=G1;x+=8){c.beginPath();c.moveTo(x,y);c.lineTo(x,y+dir*18);c.stroke()}for(let k=0;k<=18;k+=6){c.beginPath();c.moveTo(G0,y+dir*k);c.lineTo(G1,y+dir*k);c.stroke()}
      c.strokeStyle=tc;c.lineWidth=4;c.beginPath();c.moveTo(G0,y);c.lineTo(G0,y+dir*18);c.lineTo(G1,y+dir*18);c.lineTo(G1,y);c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(G0,y,5,0,TAU);c.arc(G1,y,5,0,TAU);c.fill()}
    c.textAlign='center';for(const [tm,y] of [[1,150],[0,345]]){c.globalAlpha=.22;c.fillStyle='#fff';c.font='96px "Lilita One",sans-serif';c.fillText(g.sc[tm],150,y);c.font='18px "Lilita One",sans-serif';c.globalAlpha=.55;c.fillStyle=g.TEAM[tm].c;c.fillText('Equipo '+g.TEAM[tm].n,150,y+24)}c.globalAlpha=1;
    const b=g.ball;c.fillStyle='rgba(0,0,0,.3)';c.beginPath();c.ellipse(b.x+2,b.y+7,b.r,b.r*.4,0,0,TAU);c.fill();
    const bgd=c.createRadialGradient(b.x-3,b.y-4,1,b.x,b.y,b.r);bgd.addColorStop(0,'#fff');bgd.addColorStop(1,'#d5d9e6');c.fillStyle=bgd;c.beginPath();c.arc(b.x,b.y,b.r,0,TAU);c.fill();
    c.save();c.beginPath();c.arc(b.x,b.y,b.r,0,TAU);c.clip();c.fillStyle='#222';for(let i=0;i<3;i++){const a=b.rot+i*2.1;c.beginPath();c.arc(b.x+Math.cos(a)*b.r*.55,b.y+Math.sin(a)*b.r*.55,b.r*.32,0,TAU);c.fill()}c.restore();
    for(const p of [...g.ps].sort((a,b)=>a.y-b.y)){aim(c,p,COLS[p.id]);blob(c,p.x,p.y,p.r,COLS[p.id],{look:p.ang,sq:p.sq,ring:g.TEAM[p.team].c,face:p.ch>.5?'grit':''})}
    fxDraw(c);
  };
  return g;
}

// =============== JUEGO 3: DUELO ===============
function makeDuelo(ids){
  const n=ids.length,g={ww:400,wh:500,t:0,res:undefined,st:'wait',tSig:rnd(2.2,5.2),go:0,win:null,end:0,tw:-60,
    ps:ids.map((id,k)=>({id,x:n===1?200:60+280*k/(n-1),y:395+(k%2)*22,out:false,shot:0,ko:0}))};
  if(n===2){g.ps[0].x=110;g.ps[1].x=290;g.ps.forEach(p=>p.y=405)}
  g.update=(dt,live)=>{g.t+=dt;g.tw+=dt*70;if(g.tw>480)g.tw=-80;
    for(const p of g.ps){if(p.shot>0)p.shot-=dt;if(p.ko>0)p.ko=Math.min(1,p.ko+dt*3)}
    if(!live)return;
    if(g.st==='wait'){g.w=(g.w||0)+dt;
      for(const p of g.ps)if(!p.out&&inp[p.id].hit){p.out=true;SFX.early();ftext(p.x,p.y-60,'¡Muy pronto!','#ff4d6d',20);burst(p.x+18,p.y-4,'#aaa',6,60,0,2,.4)}
      if(g.ps.every(p=>p.out)){g.st='done';g.res=[];g.msg='Todos dispararon antes de tiempo'}
      else if(g.w>=g.tSig){g.st='go';g.flash=1;SFX.beep(true)}}
    else if(g.st==='go'){g.go+=dt;g.flash=Math.max(0,(g.flash||0)-dt*3);
      if(!g.win)for(const p of g.ps)if(!p.out&&inp[p.id].hit){g.win=p;p.shot=.4;SFX.bang();fx.shake=8;burst(p.x+26,p.y-10,'#ffe08a',14,160,0,3,.35);ftext(p.x,p.y-70,`${g.go.toFixed(3)} s`,'#fff',24);
        for(const q of g.ps)if(q!==p){q.ko=.01;burst(q.x,q.y-24,'#7a4a24',5,80,250,3,.7)}break}
      if(g.win){g.end+=dt;if(g.end>1.6)g.res=[g.win.id]}else if(g.go>3){g.res=[];g.msg='Nadie disparó'}}
  };
  g.draw=(c,W,H,d)=>{
    c.setTransform(d,0,0,d,0,0);const sk=c.createLinearGradient(0,0,0,H);sk.addColorStop(0,'#3b1f6e');sk.addColorStop(.45,'#ff6f61');sk.addColorStop(.7,'#ffb36b');sk.addColorStop(1,'#e8a65d');c.fillStyle=sk;c.fillRect(0,0,W,H);
    fit(c,W,H,d,400,500);
    c.fillStyle='rgba(255,236,170,.9)';c.beginPath();c.arc(200,300,70,Math.PI,0);c.fill();c.fillStyle='rgba(255,236,170,.25)';c.beginPath();c.arc(200,300,110,Math.PI,0);c.fill();
    c.fillStyle='#8c3d3d';c.beginPath();c.moveTo(-200,300);c.lineTo(-40,300);c.lineTo(-20,230);c.lineTo(90,230);c.lineTo(110,300);c.lineTo(300,300);c.lineTo(320,250);c.lineTo(420,250);c.lineTo(440,300);c.lineTo(600,300);c.lineTo(600,320);c.lineTo(-200,320);c.fill();
    const gr=c.createLinearGradient(0,300,0,520);gr.addColorStop(0,'#d9944f');gr.addColorStop(1,'#b8733a');c.fillStyle=gr;c.fillRect(-200,300,800,400);
    c.fillStyle='rgba(120,60,20,.25)';for(let i=0;i<8;i++){c.beginPath();c.ellipse(i*70-30,350+(i%3)*40,50,6,0,0,TAU);c.fill()}
    const cactus=(x,y,s)=>{c.fillStyle='#3e8e5a';c.fillRect(x-6*s,y-60*s,12*s,60*s);c.fillRect(x-22*s,y-40*s,8*s,22*s);c.fillRect(x-22*s,y-26*s,18*s,8*s);c.fillRect(x+14*s,y-50*s,8*s,26*s);c.fillRect(x+4*s,y-30*s,18*s,8*s);c.fillStyle='rgba(255,255,255,.15)';c.fillRect(x-4*s,y-58*s,3*s,56*s)};
    cactus(30,330,1);cactus(370,325,.8);cactus(250,305,.5);
    c.save();c.translate(g.tw,330);c.rotate(g.tw*.05);c.strokeStyle='#8a5a2e';c.lineWidth=2;for(let i=0;i<6;i++){c.beginPath();c.arc(0,0,10+i%3*2,i,i+2.5);c.stroke()}c.restore();
    // letrero
    const go=g.st==='go'||(g.st==='done'&&g.win),sx=200,sy=115+(go?Math.sin(clock*40)*2:0);
    c.strokeStyle='#4a2c14';c.lineWidth=3;c.beginPath();c.moveTo(130,20);c.lineTo(140,sy-30);c.moveTo(270,20);c.lineTo(260,sy-30);c.stroke();
    c.fillStyle=go?'#e63946':'#8f5a2e';c.strokeStyle='#4a2c14';c.lineWidth=5;c.beginPath();c.roundRect?c.roundRect(sx-140,sy-34,280,72,12):c.rect(sx-140,sy-34,280,72);c.fill();c.stroke();
    c.fillStyle='#fff1d6';c.textAlign='center';c.font=`${go?44:34}px "Lilita One",sans-serif`;
    const txt=go?'¡DISPARA!':g.st==='done'?'¡Fallaron!':(g.w||0)<g.tSig*.45?'Preparados…':'Listos…';c.fillText(txt,sx,sy+(go?16:12));
    if(g.flash){c.fillStyle=`rgba(255,255,255,${g.flash*.6})`;c.fillRect(-200,-100,800,700)}
    for(const p of g.ps){const ko=p.ko>0;
      if(!ko){c.save();c.translate(p.x+18,p.y+2);c.rotate(p.shot>0?-.5:.35);c.fillStyle='#2b2b36';c.fillRect(0,-4,20,7);c.fillRect(0,-1,6,12);c.restore();
        if(p.shot>.2){c.fillStyle='#ffe066';c.beginPath();for(let i=0;i<10;i++){const a=i/10*TAU,rr=i%2?6:16;c.lineTo(p.x+44+Math.cos(a)*rr,p.y-12+Math.sin(a)*rr)}c.fill()}}
      blob(c,p.x,p.y,24,COLS[p.id],{look:-Math.PI/2,hat:'cowboy',rot:ko?p.ko*1.4*(p.x<200?-1:1):0,face:ko?'ko':g.win===p?'win':p.out?'scared':'grit',grey:p.out&&!ko});
      if(p.out){c.strokeStyle='#ff4d6d';c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(p.x-10,p.y-60);c.lineTo(p.x+10,p.y-44);c.moveTo(p.x+10,p.y-60);c.lineTo(p.x-10,p.y-44);c.stroke()}
      c.fillStyle='#fff';c.font='15px "Lilita One",sans-serif';c.textAlign='center';c.fillText(nameOf(p.id),p.x,p.y+46)}
    fxDraw(c);
  };
  return g;
}

// =============== JUEGO 4: CARRERA ===============
function makeCarrera(ids){
  const n=ids.length,g={ww:400,wh:520,t:0,res:undefined,win:null,end:0,ps:ids.map((id,k)=>({id,lane:k,y:478,v:0,ph:0,place:0})),fin:0};
  const lx=k=>30+340*(k+.5)/n;
  g.update=(dt,live)=>{g.t+=dt;
    for(const p of g.ps){if(live&&inp[p.id].hit&&!p.place){p.v=Math.min(190,p.v+22);p.ph+=.6;burst(lx(p.lane)+rnd(-6,6),p.y+16,'rgba(255,235,210,.8)',2,40,0,2.5,.35);SFX.step()}
      p.v*=Math.exp(-1.6*dt);p.y-=p.v*dt;p.ph+=p.v*dt*.09;
      if(p.y<=62&&!p.place){p.place=++g.fin;p.y=62;if(p.place===1){g.win=p;SFX.win();confetti(lx(p.lane),70,60);fx.shake=5;ftext(lx(p.lane),110,'¡1.º!','#ffd23d',30)}}
      if(p.place){p.v*=.9}}
    if(g.win){g.end+=dt;if(g.end>1.3&&g.res===undefined)g.res=[g.win.id]}
  };
  g.draw=(c,W,H,d)=>{
    c.setTransform(d,0,0,d,0,0);c.fillStyle='#2f8f46';c.fillRect(0,0,W,H);c.fillStyle='rgba(255,255,255,.05)';for(let i=0;i<W;i+=40)c.fillRect(i,0,20,H);
    fit(c,W,H,d,400,520);
    c.fillStyle='rgba(0,0,0,.3)';c.fillRect(24,26,352,480);
    const tg=c.createLinearGradient(0,0,400,0);tg.addColorStop(0,'#b8432f');tg.addColorStop(.5,'#d4553d');tg.addColorStop(1,'#b8432f');c.fillStyle=tg;c.fillRect(30,20,340,480);
    c.fillStyle='rgba(0,0,0,.06)';for(let y=24;y<500;y+=6)c.fillRect(30,y,340,2);
    c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=2;for(let k=0;k<=n;k++){const x=30+340*k/n;c.beginPath();c.moveTo(x,20);c.lineTo(x,500);c.stroke()}
    for(let i=0;i<34;i++)for(let j=0;j<2;j++){c.fillStyle=(i+j)%2?'#fff':'#1d1626';c.fillRect(30+i*10,50+j*7,10,7)}
    c.fillStyle='#fff';c.fillRect(30,494,340,4);
    c.font='16px "Lilita One",sans-serif';c.textAlign='center';
    for(const p of g.ps){const x=lx(p.lane);c.fillStyle=COLS[p.id];c.globalAlpha=.25;c.fillRect(30+340*p.lane/n+2,462,340/n-4,32);c.globalAlpha=1;c.fillStyle='#fff';c.fillText(nameOf(p.id),x,512)}
    c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.moveTo(28,57);c.lineTo(28,8);c.moveTo(372,57);c.lineTo(372,8);c.stroke();
    for(const [x,s] of [[28,1],[372,-1]]){c.fillStyle='#ffd23d';c.beginPath();c.moveTo(x,8);c.lineTo(x+s*22,14+Math.sin(clock*6)*3);c.lineTo(x,22);c.fill()}
    for(const p of g.ps){const x=lx(p.lane),bob=Math.abs(Math.sin(p.ph*2))*Math.min(8,p.v*.08);
      if(p.v>60){c.strokeStyle='rgba(255,255,255,.45)';c.lineWidth=2;for(let i=-1;i<=1;i++){c.beginPath();c.moveTo(x+i*9,p.y+22);c.lineTo(x+i*9,p.y+22+p.v*.25);c.stroke()}}
      const lg=Math.sin(p.ph*2)*7;c.strokeStyle=shade(COLS[p.id],-.5);c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(x-7,p.y+8-bob);c.lineTo(x-7,p.y+18+lg*.5);c.moveTo(x+7,p.y+8-bob);c.lineTo(x+7,p.y+18-lg*.5);c.stroke();
      blob(c,x,p.y,Math.min(20,150/n),COLS[p.id],{look:-Math.PI/2,lift:bob,sq:p.v>100?-.15:0,face:p.place===1?'win':p.v>110?'grit':'',hat:'band',bandCol:'#fff',crown:p.place===1})}
    fxDraw(c);
  };
  return g;
}

// =============== JUEGO 5: GIRO ===============
function makeGiro(ids){
  const n=ids.length,g={ww:400,wh:400,t:0,res:undefined,end:0,w:1.7,rev:rnd(5,8),bars:[],warn:0,
    ps:ids.map((id,k)=>{const a=k/n*TAU-Math.PI/2;return{id,a,x:200+Math.cos(a)*120,y:200+Math.sin(a)*120,z:0,vz:0,r:20,alive:true,fx:0,fy:0,fvx:0,fvy:0,spin:0,fl:0}})};
  g.bars=[{a:-Math.PI/2+Math.PI/n}];
  g.update=(dt,live)=>{g.t+=dt;g.warn=Math.max(0,g.warn-dt);
    const sp=live?Math.sign(g.w)*Math.min(4.3,1.7+g.t*.075):Math.sign(g.w)*.6;
    if(live){g.rev-=dt;if(g.rev<=0){g.w=-g.w;g.rev=rnd(4,8);g.warn=.8;ftext(200,160,'¡Al revés!','#ffd23d',30);SFX.beep(false)}
      if(g.t>14&&g.bars.length<2){g.bars.push({a:g.bars[0].a+Math.PI});ftext(200,250,'¡Doble barra!','#fff',28);SFX.beep(true)}}
    const prev=g.bars.map(b=>b.a),outNow=[];for(const b of g.bars)b.a+=sp*dt;
    for(const p of g.ps){
      if(!p.alive){p.fl+=dt;p.x+=p.fvx*dt;p.y+=p.fvy*dt;p.spin+=dt*12;continue}
      if(live&&inp[p.id].hit&&p.z<=0){p.vz=280;SFX.jump();burst(p.x,p.y+16,'rgba(255,255,255,.7)',6,60,0,2.5,.3)}
      if(p.z>0||p.vz>0){p.vz-=980*dt;p.z+=p.vz*dt;if(p.z<=0){p.z=0;p.vz=0;SFX.land()}}
      if(live)for(let i=0;i<g.bars.length;i++){const d0=wrapA(p.a-prev[i]),d1=wrapA(p.a-g.bars[i].a),hw=.2;
        if(p.z<16&&(Math.abs(d1)<hw||(Math.abs(d0)<1&&Math.abs(d1)<1&&Math.sign(d0)!==Math.sign(d1)))){p.alive=false;outNow.push(p.id);const tg=Math.sign(sp)||1,ta=p.a+tg*Math.PI/2;
          p.fvx=Math.cos(p.a)*180+Math.cos(ta)*260;p.fvy=Math.sin(p.a)*180+Math.sin(ta)*260;fx.shake=10;SFX.ko();burst(p.x,p.y,COLS[p.id],16,200,0,4,.6);burst(p.x,p.y,'#fff',8,140,0,3,.4);ftext(p.x,p.y-30,'¡Pum!','#fff',24);break}}}
    if(outNow.length)g.lastOut=outNow;
    const al=g.ps.filter(p=>p.alive);if(live&&g.res===undefined&&al.length<=1){g.end+=dt;if(g.end>1)g.res=al.length?al.map(p=>p.id):(g.lastOut||[])}
  };
  g.draw=(c,W,H,d)=>{
    c.setTransform(d,0,0,d,0,0);const bg=c.createRadialGradient(W/2,H/2,20,W/2,H/2,Math.max(W,H)*.75);bg.addColorStop(0,'#4b1d7a');bg.addColorStop(1,'#140829');c.fillStyle=bg;c.fillRect(0,0,W,H);
    for(let i=0;i<30;i++){const x=(i+.5)*W/30,y=16+Math.sin(i*.7)*8;c.fillStyle=['#ffd23d','#ff4d8d','#4cc9f0','#7ae582'][i%4];c.globalAlpha=.4+.6*((Math.sin(clock*4+i)+1)/2);c.beginPath();c.arc(x,y,4,0,TAU);c.fill();c.beginPath();c.arc(x,H-y,4,0,TAU);c.fill()}c.globalAlpha=1;
    fit(c,W,H,d,400,400);
    c.fillStyle='#2a0f45';c.beginPath();c.arc(200,208,190,0,TAU);c.fill();
    const segs=['#ff7aa8','#ffe07a','#7fd8f5','#9ff0a5'];for(let i=0;i<16;i++){c.fillStyle=segs[i%4];c.beginPath();c.moveTo(200,200);c.arc(200,200,184,i/16*TAU,(i+1)/16*TAU);c.fill()}
    c.fillStyle='rgba(255,255,255,.22)';c.beginPath();c.arc(200,200,184,0,TAU);c.arc(200,200,90,0,TAU,true);c.fill('evenodd');
    c.strokeStyle='#2a0f45';c.lineWidth=8;c.beginPath();c.arc(200,200,186,0,TAU);c.stroke();
    for(let i=0;i<24;i++){const a=i/24*TAU;c.fillStyle=(i+Math.floor(clock*6))%2?'#fff3b0':'#ff9f1c';c.beginPath();c.arc(200+Math.cos(a)*186,200+Math.sin(a)*186,4,0,TAU);c.fill()}
    for(const p of g.ps)if(p.alive){c.strokeStyle='rgba(42,15,69,.25)';c.lineWidth=3;c.setLineDash([4,6]);c.beginPath();c.arc(p.x,p.y,26,0,TAU);c.stroke();c.setLineDash([])}
    const bar=(a,shadow)=>{c.save();c.translate(200+(shadow?6:0),200+(shadow?10:0));c.rotate(a);
      if(shadow){c.fillStyle='rgba(0,0,0,.3)';c.beginPath();c.roundRect?c.roundRect(0,-11,186,22,11):c.rect(0,-11,186,22);c.fill();c.restore();return}
      c.beginPath();c.roundRect?c.roundRect(0,-11,186,22,11):c.rect(0,-11,186,22);c.save();c.clip();c.fillStyle=g.warn>0&&Math.sin(clock*30)>0?'#ffd23d':'#fff';c.fillRect(0,-11,186,22);c.fillStyle='#e63946';for(let x=-20;x<200;x+=22){c.beginPath();c.moveTo(x,-11);c.lineTo(x+11,-11);c.lineTo(x+1,11);c.lineTo(x-10,11);c.fill()}
      c.fillStyle='rgba(255,255,255,.35)';c.fillRect(0,-9,186,5);c.restore();c.restore()};
    const sorted=[...g.ps].sort((a,b)=>a.y-b.y);
    for(const b of g.bars)bar(b.a,true);
    for(const p of sorted)if(p.alive&&p.z<16)blob(c,p.x,p.y,p.r,COLS[p.id],{look:Math.atan2(200-p.y,200-p.x),face:'scared'});
    for(const b of g.bars)bar(b.a,false);
    const hg=c.createRadialGradient(194,192,2,200,200,30);hg.addColorStop(0,'#fff6c2');hg.addColorStop(1,'#e0a100');c.fillStyle=hg;c.beginPath();c.arc(200,200,28,0,TAU);c.fill();c.strokeStyle='#8a5a00';c.lineWidth=3;c.stroke();
    c.fillStyle='#fff';c.beginPath();for(let i=0;i<10;i++){const a=i/10*TAU-Math.PI/2+clock,rr=i%2?6:14;c.lineTo(200+Math.cos(a)*rr,200+Math.sin(a)*rr)}c.fill();
    for(const p of sorted)if(p.alive&&p.z>=16)blob(c,p.x,p.y,p.r*(1+p.z/400),COLS[p.id],{lift:p.z*.5,look:-Math.PI/2,face:'happy',sq:p.vz>0?-.2:.1});
    for(const p of g.ps)if(!p.alive&&p.fl<1.2){c.globalAlpha=clamp(1.2-p.fl,0,1);blob(c,p.x,p.y,p.r,COLS[p.id],{rot:p.spin,face:'ko',noShadow:true});c.globalAlpha=1}
    fxDraw(c);
  };
  return g;
}

// =============== PODIO ===============
function makePodio(order){
  const g={ww:400,wh:420,t:0,order,res:null};
  g.update=dt=>{g.t+=dt;if(Math.random()<dt*3)confetti(rnd(40,360),-10,8)};
  g.draw=(c,W,H,d)=>{c.setTransform(d,0,0,d,0,0);const bg=c.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#2d1760');bg.addColorStop(1,'#5b2aa8');c.fillStyle=bg;c.fillRect(0,0,W,H);
    c.globalAlpha=.15;for(let i=0;i<8;i++){c.fillStyle=i%2?'#ffd23d':'#ff4d8d';c.beginPath();c.moveTo(W/2,H);c.arc(W/2,H,Math.max(W,H),Math.PI+i/8*Math.PI+clock*.1,Math.PI+(i+.5)/8*Math.PI+clock*.1);c.fill()}c.globalAlpha=1;
    fit(c,W,H,d,400,420);
    const spots=[[200,250,130,'#ffd23d','1'],[90,290,90,'#cfd6e6','2'],[310,315,65,'#f0a777','3']];
    spots.forEach(([x,y,h,cl,num],i)=>{c.fillStyle=shade(cl,-.25);c.fillRect(x-58,y+8,116,h+200);c.fillStyle=cl;c.fillRect(x-58,y,116,h+200);c.fillStyle='rgba(255,255,255,.3)';c.fillRect(x-58,y,116,8);
      c.fillStyle=shade(cl,-.5);c.font='48px "Lilita One",sans-serif';c.textAlign='center';c.fillText(num,x,y+62);
      const id=g.order[i];if(id!==undefined){const j=Math.abs(Math.sin(clock*(i?3:5)+i))*(i?6:14);blob(c,x,y-30,i?28:36,COLS[id],{lift:j,face:'win',crown:i===0,look:Math.PI/2});
        c.fillStyle='#fff';c.font='20px "Lilita One",sans-serif';c.fillText(nameOf(id),x,y-(i?82:100)-j)}});
    fxDraw(c)};
  return g;
}

const GAMES={
  sumo:{name:'Sumo',make:makeSumo,verb:'Mantén y suelta',how:'Tu flecha gira sola. Mantén pulsado para apuntar y cargar, suelta para embestir. ¡Saca a los demás del ring!',short:'Lucha en el ring'},
  futbol:{name:'Fútbol',make:makeFutbol,verb:'Mantén y suelta',how:'Equipo Sol contra equipo Luna. Apunta, carga y embiste el balón hacia el arco rival. Gana quien meta 2 goles.',short:'Por equipos'},
  duelo:{name:'Duelo',make:makeDuelo,verb:'¡Dispara!',how:'Espera el letrero rojo de ¡DISPARA! y toca de primero. Si disparas antes de tiempo, quedas fuera.',short:'Reflejos del oeste'},
  carrera:{name:'Carrera',make:makeCarrera,verb:'¡Toca rápido!',how:'Toca tu botón lo más rápido que puedas. El primero que cruce la meta gana.',short:'A toda velocidad'},
  giro:{name:'Barra loca',make:makeGiro,verb:'Saltar',how:'Una barra gira en el centro. Toca para saltarla justo a tiempo. Cambia de sentido y acelera. El último en pie gana.',short:'Salta o vuelas'}
};
const KEYS=Object.keys(GAMES);

// =============== CPU (bots) ===============
let diff=clamp(LS('pa_d')??1,0,2),rivals=clamp(LS('pa_r')||3,1,3);
const BOT=Array.from({length:6},()=>({on:false}));
const CPUN=['Rayo','Chispa','Tuerca'];
function botReset(){for(let i=0;i<6;i++)BOT[i]={on:BOT[i].on,t:rnd(.2,.6)}}
function near(p){let best=null,bd=1e9;for(const q of G.ps)if(q!==p&&q.alive){const d=Math.hypot(q.x-p.x,q.y-p.y);if(d<bd){bd=d;best=q}}return best}
const aimOk=(p,tx,ty,tol)=>Math.abs(wrapA(p.ang-Math.atan2(ty-p.y,tx-p.x)))<tol;
const BOTAI={
  sumo(i,b,dt,p){
    if(!p.alive){release(i);return}
    if(inp[i].down){b.h-=dt;if(b.h<=0)release(i);return}
    if(b.t>0||p.cd>0)return;
    const edge=Math.hypot(p.x-200,p.y-200)>G.R*.7;let tx=200,ty=200;
    if(!edge){const q=near(p);if(!q)return;tx=q.x;ty=q.y}
    if(aimOk(p,tx,ty,[.45,.28,.16][diff])){press(i);b.h=edge?rnd(.15,.3):rnd(.3,.7);b.t=[1,.5,.2][diff]+rnd(0,.4)}
  },
  futbol(i,b,dt,p){
    if(G.pause>0){release(i);return}
    if(inp[i].down){b.h-=dt;if(b.h<=0)release(i);return}
    if(b.t>0||p.cd>0)return;
    const bl=G.ball,gy=p.team?450:30,dx=150-bl.x,dy=gy-bl.y,dl=Math.hypot(dx,dy)||1;
    const behind=(p.x-bl.x)*dx+(p.y-bl.y)*dy<0;
    const tx=behind?bl.x:bl.x-dx/dl*26,ty=behind?bl.y:bl.y-dy/dl*26;
    if(aimOk(p,tx,ty,[.45,.3,.2][diff])){press(i);b.h=rnd(.15,.5);b.t=[.9,.45,.2][diff]+rnd(0,.3)}
  },
  duelo(i,b,dt,p){
    if(inp[i].down){release(i);return}
    if(p.out||G.win)return;
    if(b.e===undefined)b.e=Math.random()<[.15,.06,0][diff]?rnd(.8,G.tSig-.2):-1;
    if(G.st==='wait'){if(b.e>0&&(G.w||0)>=b.e)press(i);return}
    if(G.st==='go'){if(b.r===undefined)b.r=[rnd(.42,.75),rnd(.3,.5),rnd(.22,.34)][diff];if(G.go>=b.r)press(i)}
  },
  carrera(i,b,dt,p){
    if(inp[i].down){release(i);return}
    if(p.place||b.t>0)return;
    press(i);b.t=rnd(.75,1.25)/[5,6.8,8.6][diff];
  },
  giro(i,b,dt,p){
    if(inp[i].down){release(i);return}
    if(!p.alive||p.z>0)return;
    const sp=Math.sign(G.w)*Math.min(4.3,1.7+G.t*.075),dir=Math.sign(sp)||1,as=Math.abs(sp);
    if(b.j===undefined)b.j=[rnd(.05,.5),rnd(.15,.4),rnd(.2,.32)][diff];
    for(const bar of G.bars){let d=wrapA(p.a-bar.a)*dir;if(d<0)d+=TAU;if(d/as<=b.j){press(i);b.j=undefined;return}}
  }
};
function bots(dt){if(!G||!curKey||!G.ps)return;const f=BOTAI[curKey];if(!f)return;
  for(const i of ids()){const b=BOT[i];if(!b.on)continue;b.t=(b.t||0)-dt;const p=G.ps.find(q=>q.id===i);if(p)f(i,b,dt,p)}}

// ---------- motor ----------
const cv=$('#cv'),ctx=cv.getContext('2d'),arena=$('#arena'),ov=$('#ov'),card=$('#card');
let W=0,H=0,DPR=1,G=null,phase='idle',pt=0,last=0,introT=null,lastSnap=0,gameNo=0;
let cardHTML='',cardOn=false,mySlot=0,gDown=false;
function size(){const r=arena.getBoundingClientRect();DPR=Math.min(2,window.devicePixelRatio||1);W=Math.max(1,r.width);H=Math.max(1,r.height);cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR)}
new ResizeObserver(size).observe(arena);
function show(id){document.querySelectorAll('.scr').forEach(s=>s.classList.toggle('on',s.id===id));setMusic(id==='game'?'game':'menu');const s=$('#'+id);if(s&&s.classList.contains('page'))s.scrollTop=0}
function ids(){return Array.from({length:N},(_,i)=>i)}
function mySlots(){return role==='local'?ids():[role==='guest'?mySlot:0]}
function buildPads(verb){
  const sl=mySlots();let bot=sl,top=[];
  if(role==='local'){const b=Math.ceil(N/2);bot=sl.filter(i=>i<b);top=sl.filter(i=>i>=b).reverse()}
  const mk=i=>`<button class="pad" data-i="${i}" style="--c:${COLS[i]}"><small>${esc(nameOf(i))}${mode==='torneo'?' · '+score[i]:''}</small><b>${esc(verb)}</b></button>`;
  $('#padsBot').innerHTML=bot.map(mk).join('');$('#padsTop').innerHTML=top.map(mk).join('');$('#padsTop').style.display=top.length?'flex':'none';
  $('#game').classList.toggle('solo',role!=='local');
  if(role==='guest'&&gDown)padUI(mySlot,true);
}
function padDown(i,d){
  if(role==='guest'){if(gDown===d)return;gDown=d;padUI(i,d);netSend({t:'in',d});return}
  d?press(i):release(i);
}
function bindPad(el){
  el.addEventListener('pointerdown',e=>{const b=e.target.closest('.pad');if(!b)return;e.preventDefault();au();try{b.setPointerCapture(e.pointerId)}catch(_){}padDown(+b.dataset.i,true)});
  const up=e=>{const b=e.target.closest('.pad');if(!b)return;padDown(+b.dataset.i,false)};
  el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);
  el.addEventListener('contextmenu',e=>e.preventDefault());
}
bindPad($('#padsTop'));bindPad($('#padsBot'));
const KEYMAP={KeyA:0,KeyL:1,KeyG:2,KeyP:3,KeyZ:4,KeyM:5},SOLOKEYS=['Space','Enter','KeyA'];
function keySlot(e){if(phase==='idle'||e.target.tagName==='INPUT')return-1;if(role==='local'){const i=KEYMAP[e.code];return i!==undefined&&i<N?i:-1}return SOLOKEYS.includes(e.code)?mySlots()[0]:-1}
addEventListener('keydown',e=>{if(e.repeat)return;const i=keySlot(e);if(i<0)return;e.preventDefault();au();padDown(i,true)});
addEventListener('keyup',e=>{const i=keySlot(e);if(i<0)return;e.preventDefault();padDown(i,false)});

// tarjeta (se sincroniza con los invitados)
function renderCard(){
  card.innerHTML=cardHTML;
  if(role==='guest'){const bs=card.querySelectorAll('[data-a]');if(bs.length){bs.forEach(b=>b.remove());card.insertAdjacentHTML('beforeend','<p class="hostwait">El anfitrión elige qué sigue…</p>')}}
  ov.classList.toggle('hide',!cardOn);
}
function cardSet(html,on){cardHTML=html;cardOn=on;renderCard();if(role==='host')netAll({t:'card',h:html,o:on})}
function cardShow(on){cardOn=on;renderCard();if(role==='host')netAll({t:'card',o:on})}
function cardAsk(html){card.innerHTML=html;ov.classList.remove('hide')}

function startGame(key){
  au();curKey=key;lastKey=key;gameNo++;fx={parts:[],texts:[],shake:0};outEv=[];
  for(let i=0;i<6;i++){inp[i].down=false;inp[i].hit=false;inp[i].up=false}botReset();
  G=GAMES[key].make(ids());show('game');size();buildPads(GAMES[key].verb);phase='intro';
  cardSet(`<h2>${esc(GAMES[key].name)}</h2><p>${esc(GAMES[key].how)}</p><div class="verb">${esc(GAMES[key].verb)}</div><div class="prog"><i></i></div><p style="font-size:13px;color:#7a6a99;margin-bottom:0">Toca aquí para empezar ya</p>`,true);
  clearTimeout(introT);introT=setTimeout(beginCount,2800);
}
function beginCount(){if(phase!=='intro')return;clearTimeout(introT);cardShow(false);phase='count';pt=3;SFX.beep(false)}
card.addEventListener('click',e=>{const a=e.target.closest('[data-a]');if(a){e.stopPropagation();act(a.dataset.a);return}if(phase==='intro'&&role!=='guest')beginCount()});
function act(a){
  if(a==='stay'){renderCard();return}
  if(a==='leave'){goHome();return}
  if(role==='guest')return;
  if(a==='next')startGame(pick());else if(a==='again')startGame(curKey);else if(a==='menu')toMenu();else if(a==='rematch'){score=[0,0,0,0,0,0];startGame(pick())}
}
function pick(){const pool=KEYS.filter(k=>k!==lastKey);return pool[Math.random()*pool.length|0]}
function stopGame(){phase='idle';G=null;clearTimeout(introT);cardHTML='';cardOn=false;ov.classList.add('hide');gDown=false;for(let i=0;i<6;i++)release(i)}
function toMenu(){stopGame();if(role==='host')hostToLobby();else if(role==='cpu')openCpu();else openLocal()}
$('#exit').addEventListener('click',()=>{
  if(role==='guest'){cardAsk(`<h2>¿Salir?</h2><p>Saldrás de la sala de tus amigos.</p><button class="cbtn" data-a="leave">Salir</button><button class="cbtn alt" data-a="stay">Seguir</button>`);return}
  if(phase==='podio'){toMenu();return}
  cardAsk(`<h2>¿Salir?</h2><p>${role==='host'?'Todos vuelven a la sala de espera.':'Se pierde la partida en curso.'}</p><button class="cbtn" data-a="menu">Salir</button><button class="cbtn alt" data-a="stay">Seguir</button>`)});

function finish(winners){
  phase='result';pt=2;G.winners=winners;
  if(winners.length){SFX.win();winners.forEach(i=>score[i]++)}
  setTimeout(showScore,1900);
}
function pips(i){let s='';for(let k=0;k<target;k++)s+=`<i class="${k<score[i]?'f':''}"></i>`;return`<span class="pips">${s}</span>`}
function showScore(){
  if(phase!=='result')return;const w=G.winners||[];
  if(mode==='torneo'){const champ=ids().filter(i=>score[i]>=target);
    if(champ.length){const order=ids().sort((a,b)=>score[b]-score[a]);G=makePodio(order);gameNo++;phase='podio';buildPads('¡Bien jugado!');SFX.win();fx={parts:[],texts:[],shake:0};confetti(200,200,120);
      cardSet(`<h2>¡${esc(nameOf(order[0]))} campeón!</h2><p>Ganó el torneo con ${score[order[0]]} ${score[order[0]]===1?'punto':'puntos'}.</p><ul class="sb">${order.map(i=>`<li><span class="dot" style="background:${COLS[i]}"></span><span class="nm">${esc(nameOf(i))}</span><b>${score[i]}</b></li>`).join('')}</ul><button class="cbtn" data-a="rematch">Revancha</button><button class="cbtn alt" data-a="menu">Menú</button>`,false);
      setTimeout(()=>{if(phase==='podio')cardShow(true)},2600);return}}
  const order=ids().sort((a,b)=>score[b]-score[a]);
  const title=w.length?(G.resTitle&&G.resTitle())||`¡Gana ${nameOf(w[0])}!`:'Nadie gana esta';
  cardSet(`<h2>${esc(title)}</h2>${G.msg?`<p>${esc(G.msg)}</p>`:''}`+
    (mode==='torneo'?`<p style="margin-bottom:0">Primero en llegar a ${target} gana</p><ul class="sb">${order.map(i=>`<li><span class="dot" style="background:${COLS[i]}"></span><span class="nm">${esc(nameOf(i))}</span>${w.includes(i)?'<span class="plus">+1</span>':''}${pips(i)}</li>`).join('')}</ul><button class="cbtn" data-a="next">Siguiente juego</button>`
    :`<button class="cbtn" data-a="again">Repetir</button><button class="cbtn alt" data-a="menu">Otro juego</button>`),true);
  buildPads(GAMES[curKey].verb);
}

function frame(now){
  const dt=Math.min(.033,(now-last)/1000||0);last=now;clock+=dt;
  if(G&&(phase!=='idle')){
    fxUpdate(dt);
    if(role==='guest'){if(phase==='count')pt-=dt}
    else if(phase==='count'){const before=Math.ceil(pt);pt-=dt;if(Math.ceil(pt)!==before&&pt>0)SFX.beep(false);if(pt<=0){phase='play';SFX.beep(true);pt=0}G.update(dt,false)}
    else if(phase==='play'){bots(dt);G.update(dt,true);if(G.res!==undefined&&G.res!==null)finish(G.res)}
    else G.update(dt,false);
    clearEdges();
    G.draw(ctx,W,H,DPR);
    ctx.setTransform(DPR,0,0,DPR,0,0);ctx.textAlign='center';
    if(phase==='count'||(phase==='play'&&pt>-.6)){if(phase==='play')pt-=dt;const txt=phase==='count'?String(Math.max(1,Math.ceil(pt))):'¡YA!',f=phase==='count'?pt%1:1+pt/.6,s=1+f*.5;
      ctx.save();ctx.translate(W/2,H/2);ctx.scale(s,s);ctx.globalAlpha=phase==='count'?1:clamp(1+pt/.6,0,1);ctx.font=`${Math.round(Math.min(W,H)*.22)}px "Lilita One",sans-serif`;ctx.lineWidth=10;ctx.strokeStyle='#2a1650';ctx.strokeText(txt,0,30);ctx.fillStyle=phase==='count'?'#fff':'#ffd23d';ctx.fillText(txt,0,30);ctx.restore();ctx.globalAlpha=1}
    if(phase==='result'){const w=G.winners||[],txt=w.length?(G.resTitle&&G.resTitle())||`¡${nameOf(w[0])}!`:'¡Empate!';
      ctx.font=`${Math.round(Math.min(W*.1,48))}px "Lilita One",sans-serif`;ctx.lineWidth=9;ctx.strokeStyle='#2a1650';ctx.strokeText(txt,W/2,H*.2);ctx.fillStyle=w.length?COLS[w[0]]:'#fff';ctx.fillText(txt,W/2,H*.2)}
    if(role==='host'&&G&&now-lastSnap>45){lastSnap=now;netSnap()}
  }
  requestAnimationFrame(frame);
}

// ---------- pantallas ----------
function logos(){document.querySelectorAll('[data-logo]').forEach(el=>el.innerHTML=[...el.dataset.logo].map((ch,i)=>`<span style="color:${COLS[i%6]};animation-delay:${i*.12}s">${ch}</span>`).join(''))}
function tChips(){document.querySelectorAll('.tchips').forEach(el=>el.innerHTML=[3,5,7].map(k=>`<button class="chip${k===target?' on':''}" data-t="${k}">${k}</button>`).join(''))}
function avatars(root){root.querySelectorAll('[data-av]').forEach(cn=>{const c=cn.getContext('2d');c.clearRect(0,0,80,80);blob(c,40,40,28,COLS[+cn.dataset.av],{look:Math.PI/2+.3,face:'happy',noShadow:true})})}
const myNameOr=()=>myName.trim()||'Jugador';
function goHome(msg=''){netLeave();stopGame();role='local';show('home');$('#homeMsg').textContent=msg}
function nav(k){
  if(k==='home')goHome();
  else if(k==='cpu')openCpu();
  else if(k==='friends'){netLeave();role='local';show('friends')}
  else if(k==='local')openLocal();
  else if(k==='lan'||k==='online')openNet(k);
}
function openCpu(){role='cpu';N=1+rivals;names=[myName.trim()||'Tú',...CPUN.map(n=>'CPU '+n)];for(let i=0;i<6;i++)BOT[i]={on:i>0&&i<N};renderCpu();show('cpu')}
function renderCpu(){
  $('#rivChips').innerHTML=[1,2,3].map(k=>`<button class="chip${k===rivals?' on':''}" data-r="${k}">${k}</button>`).join('');
  $('#difChips').innerHTML=['Fácil','Normal','Difícil'].map((t,k)=>`<button class="chip${k===diff?' on':''}" data-d="${k}">${t}</button>`).join('');
  $('#cpuList').innerHTML=ids().map(i=>`<div class="prow"><canvas width="80" height="80" data-av="${i}"></canvas><span class="pn">${esc(nameOf(i))}</span></div>`).join('');
  avatars($('#cpuList'));tChips();
}
function openLocal(){role='local';N=localN;names=localNames;for(const b of BOT)b.on=false;renderLocal();show('local')}
function renderLocal(){
  $('#nChips').innerHTML=[2,3,4,5,6].map(k=>`<button class="chip${k===N?' on':''}" data-n="${k}">${k}</button>`).join('');
  $('#plist').innerHTML=ids().map(i=>`<label class="prow"><canvas width="80" height="80" data-av="${i}"></canvas><input data-name="${i}" maxlength="12" value="${esc(nameOf(i))}" aria-label="Nombre del jugador ${i+1}"></label>`).join('');
  avatars($('#plist'));tChips();
}
$('#plist').addEventListener('input',e=>{const i=e.target.dataset.name;if(i===undefined)return;localNames[+i]=e.target.value.slice(0,12);LS('pa_names',localNames)});
$('#meName').value=myName;
$('#meName').addEventListener('input',e=>{myName=e.target.value.slice(0,12);LS('pa_me',myName)});
const canStart=()=>role!=='guest'&&phase==='idle'&&N>=2;
document.addEventListener('click',e=>{
  const g=e.target.closest('[data-go]');if(g){au();nav(g.dataset.go);return}
  const t=e.target.closest('[data-t]');if(t){target=+t.dataset.t;LS('pa_t',target);tChips();if(role==='host')syncLobby();return}
  const r=e.target.closest('[data-r]');if(r){rivals=+r.dataset.r;LS('pa_r',rivals);openCpu();return}
  const d=e.target.closest('[data-d]');if(d){diff=+d.dataset.d;LS('pa_d',diff);renderCpu();return}
  const n=e.target.closest('[data-n]');if(n){localN=N=+n.dataset.n;LS('pa_n',N);renderLocal();return}
  if(!canStart())return;
  const gb=e.target.closest('[data-g]');if(gb){mode='libre';score=[0,0,0,0,0,0];startGame(gb.dataset.g);return}
  if(e.target.closest('[data-torneo]')){mode='torneo';score=[0,0,0,0,0,0];lastKey=null;startGame(pick())}
});
const THUMB={};
function renderGrids(){document.querySelectorAll('.ggrid').forEach(el=>el.innerHTML=KEYS.map(k=>`<button class="gcard" data-g="${k}">${THUMB[k]?`<img src="${THUMB[k]}" alt="">`:''}<div><b>${esc(GAMES[k].name)}</b><small>${esc(GAMES[k].short)}</small></div></button>`).join(''))}
function thumbs(){
  thumbing=true;const sv=fx,sn=names;names=DEF;
  for(const k of KEYS){try{const w=300,h=200,d=2,cn=document.createElement('canvas');cn.width=w*d;cn.height=h*d;fx={parts:[],texts:[],shake:0};
    const g=GAMES[k].make([0,1,2,3]);for(let i=0;i<20;i++)g.update(.03,false);
    if(g.ps&&g.ps[0]&&g.ps[0].ch!==undefined){g.ps[0].ch=.6}if(k==='giro'){g.ps[1].z=40}if(k==='carrera'){g.ps.forEach((p,i)=>{p.y=300-i*40;p.v=90;p.ph=i})}
    if(k==='duelo'){g.st='go';g.w=9}
    g.draw(cn.getContext('2d'),w,h,d);THUMB[k]=cn.toDataURL('image/jpeg',.85)}catch(e){}}
  fx=sv;names=sn;thumbing=false;renderGrids();
}

// ---------- jugar con amigos ----------
// El anfitrión simula el juego y manda "fotos" del estado ~22 veces por segundo.
// Los invitados solo dibujan y mandan cuándo aprietan su botón.
// Online: PeerJS (necesita internet para encontrarse con el código de 4 caracteres).
// Mismo Wi‑Fi: WebRTC directo emparejado con códigos QR, funciona sin internet (ver más abajo).
const PEERJS='script/vendor/peerjs.min.js',MAXP=4;
let peer=null,hostConn=null,netKind='online',roomCode='',players=[],gNo=-1;
const randCode=()=>Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random()*32|0]).join('');
const codeOk=c=>/^[A-Z0-9]{4}$/.test(c);
const pid=c=>`pachanga-${netKind}-${c.toLowerCase()}`;
const cleanName=s=>String(s||'').trim().slice(0,12);
function peerCfg(){const c={debug:0,config:{iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:global.stun.twilio.com:3478'}]}};
  // con el servidor propio (Render) las salas se crean ahí; si no hay (ej. GitHub Pages) se usa el servidor público de PeerJS
  if(SRV&&SRV.peer){const https=location.protocol==='https:';Object.assign(c,{host:location.hostname,port:+location.port||(https?443:80),path:SRV.peer.path,secure:https})}
  return c}
// configuración del servidor (server.js en Render): ¿hay servidor de salas propio? ¿está activo el modo Online (JUGAR_ONLINE)?
let SRV=null;
function loadSrv(){if(!/^https?:$/.test(location.protocol))return;
  fetch('config.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(c=>{if(c&&typeof c==='object'){SRV=c;onlineUI()}}).catch(()=>{})}
function onlineUI(){const b=document.querySelector('#friends [data-go=online]');if(!b)return;const off=SRV&&SRV.online===false;
  b.disabled=!!off;b.querySelector('small').textContent=off?'No disponible por ahora':'Amigos en cualquier lugar'}
function loadPeer(){if(window.Peer)return Promise.resolve();return new Promise((res,rej)=>{const s=document.createElement('script');s.src=PEERJS;s.onload=res;s.onerror=()=>{s.remove();rej(new Error('peerjs'))};document.head.appendChild(s)})}
function netAll(m){for(const p of players)if(p.conn&&p.conn.open)try{p.conn.send(m)}catch(_){}}
function netSend(m){if(hostConn&&hostConn.open)try{hostConn.send(m)}catch(_){}}
function netLeave(){netTok++;lanCancel();pairClose();const pr=peer,hc=hostConn,ps=players;peer=null;hostConn=null;players=[];
  try{hc&&hc.close()}catch(_){}for(const p of ps)try{p.conn&&p.conn.close()}catch(_){}try{pr&&pr.destroy()}catch(_){}}
function openNet(k){netLeave();role='local';netKind=k;
  $('#netTitle').textContent=k==='lan'?'Mismo Wi‑Fi':'Online';
  $('#netNote').textContent=k==='lan'?'Funciona sin internet. Todos deben estar conectados al mismo Wi‑Fi.':'Tus amigos pueden estar en cualquier lugar. Todos necesitan internet.';
  $('#netOn').hidden=k==='lan';$('#netLan').hidden=$('#netTip').hidden=k!=='lan';
  netMsg('');busy(false);show('net')}
function netMsg(t,err){const m=$('#netMsg');m.textContent=t;m.classList.toggle('err',!!err);if(err)busy(false)}
function busy(b){$('#hostGo').disabled=$('#joinGo').disabled=b}
let netTok=0; // cambia cada vez que se sale de una sala: las respuestas viejas se ignoran
document.querySelectorAll('.codein').forEach(el=>{
  el.addEventListener('input',()=>{const v=el.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,4);if(v!==el.value)el.value=v});
  el.addEventListener('keydown',e=>{if(e.key==='Enter')$(el.dataset.btn).click()})});
$('#rndCode').addEventListener('click',()=>{$('#hostCode').value=randCode()});
$('#hostGo').addEventListener('click',()=>{if(SRV&&SRV.online===false)return netMsg('El modo Online está apagado en el servidor.',1);const c=$('#hostCode').value;if(!codeOk(c))return netMsg('El código debe tener 4 letras o números.',1);au();busy(true);hostCreate(c)});
$('#joinGo').addEventListener('click',()=>{if(SRV&&SRV.online===false)return netMsg('El modo Online está apagado en el servidor.',1);const c=$('#joinCode').value;if(!codeOk(c))return netMsg('El código tiene 4 letras o números.',1);au();busy(true);guestJoin(c)});

// --- anfitrión ---
async function hostCreate(code){
  netMsg('Creando la sala…');
  try{await loadPeer()}catch(e){return netMsg('No se pudo cargar la conexión. Revisa tu internet.',1)}
  netLeave();const pr=new Peer(pid(code),peerCfg());peer=pr;let opened=false;
  pr.on('open',()=>{if(peer!==pr)return;opened=true;role='host';roomCode=code;players=[{name:myNameOr(),conn:null}];syncLobby();openLobby()});
  pr.on('error',e=>{if(peer!==pr||opened)return;netLeave();netMsg(e.type==='unavailable-id'?'Ese código ya está en uso. Elige otro.':'No se pudo crear la sala. Revisa tu conexión.',1)});
  pr.on('disconnected',()=>{if(peer===pr)try{pr.reconnect()}catch(_){}});
  pr.on('connection',c=>{if(peer!==pr){c.close();return}c.on('data',d=>hostData(c,d));c.on('close',()=>hostDrop(c));c.on('error',()=>hostDrop(c))});
}
function hostData(c,d){
  if(!d||typeof d!=='object'||role!=='host')return;
  if(d.t==='hi'){if(players.some(p=>p.conn===c))return;
    const no=r=>{try{c.send({t:'no',r})}catch(_){}setTimeout(()=>{try{c.close()}catch(_){}},600)};
    if(phase!=='idle')return no('La partida ya empezó. Espera a que vuelvan a la sala.');
    if(players.length>=MAXP)return no(`La sala está llena (máximo ${MAXP} jugadores).`);
    players.push({name:cleanName(d.name)||'Amigo',conn:c,seen:performance.now()});syncLobby();return}
  const i=players.findIndex(p=>p.conn===c);if(i<1)return;
  players[i].seen=performance.now();
  if(d.t==='bye'){hostDrop(c);try{c.close()}catch(_){}return}
  if(d.t==='in'&&phase!=='idle')d.d?press(i):release(i);
}
function hostDrop(c){const i=players.findIndex(p=>p.conn===c);if(i<1)return;
  if(phase!=='idle'){players[i].conn=null;players[i].gone=true;release(i);BOT[i]={on:true,t:.3};return} // la CPU toma su lugar
  players.splice(i,1);syncLobby()}
function syncLobby(){N=players.length;names=players.map(p=>p.name);
  players.forEach((p,i)=>{if(p.conn&&p.conn.open)try{p.conn.send({t:'lobby',slot:i,names,code:roomCode,tg:target,kind:netKind})}catch(_){}});
  if($('#lobby').classList.contains('on'))renderLobby()}
function hostToLobby(){stopGame();players=players.filter(p=>!p.gone);for(const b of BOT)b.on=false;syncLobby();openLobby()}
const rep=(k,v)=>k==='crowd'?undefined:typeof v==='number'?Math.round(v*100)/100:v;
function netSnap(){if(players.length<2)return;
  netAll({t:'s',n:gameNo,k:phase==='podio'?'podio':curKey,ph:phase,pt:Math.round(pt*100)/100,sh:Math.round(fx.shake*10)/10,sc:score.slice(0,N),m:mode,tg:target,ev:outEv,g:JSON.stringify(G,rep)});outEv=[]}

// --- invitado ---
async function guestJoin(code){
  netMsg('Buscando la sala…');
  try{await loadPeer()}catch(e){return netMsg('No se pudo cargar la conexión. Revisa tu internet.',1)}
  netLeave();const pr=new Peer(peerCfg());peer=pr;let ok=false;
  const fail=t=>{if(peer!==pr||ok)return;clearTimeout(to);netLeave();netMsg(t,1)};
  const to=setTimeout(()=>fail(netKind==='lan'?'No encontramos la sala. ¿Están en el mismo Wi‑Fi y el código es correcto?':'No encontramos la sala. Revisa el código.'),12000);
  pr.on('error',e=>fail(e.type==='peer-unavailable'?'No hay ninguna partida con ese código.':'No se pudo conectar. Revisa tu conexión.'));
  pr.on('open',()=>{if(peer!==pr)return;const c=pr.connect(pid(code),{reliable:true,serialization:'json'});hostConn=c;
    c.on('open',()=>{try{c.send({t:'hi',name:myNameOr()})}catch(_){}});
    c.on('data',d=>{if(peer!==pr||!d)return;hostSeen=performance.now();if(d.t==='no')return fail(d.r);if(!ok&&d.t==='lobby'){ok=true;clearTimeout(to);role='guest';gNo=-1}if(ok)guestData(d)});
    c.on('close',()=>{if(peer!==pr)return;if(ok)goHome('Se cerró la sala de juego.');else fail('No se pudo conectar.')})});
}
function guestData(d){
  if(d.t==='lobby'){mySlot=d.slot;names=d.names;N=names.length;roomCode=d.code;target=d.tg;netKind=d.kind||netKind;if(phase!=='idle'||G)stopGame();gNo=-1;openLobby()}
  else if(d.t==='s')gSnap(d);
  else if(d.t==='card'){if(d.h!==undefined)cardHTML=d.h;cardOn=d.o;renderCard();if(G)buildPads(gVerb())}
}
const gVerb=()=>curKey==='podio'?'¡Bien jugado!':GAMES[curKey]?GAMES[curKey].verb:'';
function gSnap(m){
  if(!$('#game').classList.contains('on')){show('game');size()}
  mode=m.m;target=m.tg;m.sc.forEach((v,i)=>score[i]=v);
  const d=JSON.parse(m.g);
  if(!G||m.n!==gNo){gNo=m.n;curKey=m.k;fx={parts:[],texts:[],shake:0};G=m.k==='podio'?makePodio(d.order):GAMES[m.k].make(ids());buildPads(gVerb())}
  Object.assign(G,d);if(G.win&&typeof G.win==='object'&&G.ps)G.win=G.ps.find(p=>p.id===G.win.id)||G.win;
  phase=m.ph;pt=m.pt;fx.shake=m.sh;
  for(const e of m.ev||[]){const[k,...a]=e;if(k==='b')burst(...a);else if(k==='c')confetti(...a);else if(k==='t')ftext(...a);else if(k==='s'&&SFX0[a[0]])SFX0[a[0]](a[1])}
}

// ---------- Mismo Wi‑Fi sin internet: WebRTC emparejado con códigos QR ----------
// Sin un servidor, cada teléfono le pasa al otro "cómo encontrarme" dentro de un QR:
// el anfitrión muestra una oferta, el amigo la escanea y muestra su respuesta, el anfitrión la escanea.
// iceServers vacío = solo direcciones de la red local, nada sale a internet.
let lanPend=null,stopScan=null,jsqrP=null;
const RTC={iceServers:[]};
// conexión con la misma forma que la de PeerJS (open, send, close, on) para reutilizar hostData/guestData
function wrapDC(pc,dc){
  const L={},h={open:false,
    on(e,f){(L[e]=L[e]||[]).push(f);return h},
    send(m){if(dc.readyState==='open')dc.send(JSON.stringify(m))},
    close(){try{dc.close()}catch(_){}try{pc.close()}catch(_){}end()}};
  const emit=(e,a)=>(L[e]||[]).forEach(f=>{try{f(a)}catch(err){console.error(err)}});
  const end=()=>{if(h.open){h.open=false;emit('close')}};
  dc.onopen=()=>{h.open=true;emit('open')};
  dc.onmessage=e=>{let d;try{d=JSON.parse(e.data)}catch(_){return}emit('data',d)};
  dc.onclose=end;
  pc.addEventListener('connectionstatechange',()=>{if(pc.connectionState==='failed'||pc.connectionState==='closed')end()});
  return h;
}
function lanCancel(){if(lanPend){try{lanPend.pc.close()}catch(_){}lanPend=null}}
const gathered=pc=>new Promise(r=>{if(pc.iceGatheringState==='complete')return r();const t=setTimeout(r,3000);
  pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);r()}})});
// la descripción WebRTC completa es larga; solo viaja lo necesario para que el QR sea pequeño y fácil de leer
function sdpPack(sdp,type){
  const g=re=>(sdp.match(re)||[])[1];
  const uf=g(/a=ice-ufrag:(\S+)/),pw=g(/a=ice-pwd:(\S+)/),fp=g(/a=fingerprint:sha-256 (\S+)/i),st=g(/a=setup:(\S+)/);
  const cs=[...new Set([...sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gi)].map(m=>m[1]+','+m[2]))];
  if(!uf||!pw||!fp||!cs.length)throw new Error('sin red');
  const fb=btoa(String.fromCharCode(...fp.split(':').map(h=>parseInt(h,16))));
  return['PCH1',type,uf,pw,fb,st||'',cs.join(';')].join('|');
}
function sdpUnpack(s,want){
  const f=String(s||'').trim().split('|');if(f.length!==7||f[0]!=='PCH1'||f[1]!==want)return null;
  const[,type,uf,pw,fb,st,cs]=f;let fp;
  try{fp=[...atob(fb)].map(c=>c.charCodeAt(0).toString(16).padStart(2,'0').toUpperCase()).join(':')}catch(_){return null}
  const L=['v=0','o=- 1 2 IN IP4 127.0.0.1','s=-','t=0 0','a=group:BUNDLE 0','a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel','c=IN IP4 0.0.0.0',`a=ice-ufrag:${uf}`,`a=ice-pwd:${pw}`,'a=ice-options:trickle',
    `a=fingerprint:sha-256 ${fp}`,`a=setup:${st||(type==='O'?'actpass':'active')}`,'a=mid:0','a=sctp-port:5000','a=max-message-size:262144'];
  cs.split(';').forEach((c,i)=>{const[a,p]=c.split(',');if(a&&p)L.push(`a=candidate:${i+1} 1 udp ${2113937151-i} ${a} ${p} typ host generation 0`)});
  return{type:type==='O'?'offer':'answer',sdp:L.join('\r\n')+'\r\n'};
}
// Con permiso de cámara, Chrome usa la IP real en vez de un nombre .local (más fiable en zonas Wi‑Fi de teléfonos)
async function camPermit(){try{const s=await navigator.mediaDevices.getUserMedia({video:true});s.getTracks().forEach(t=>t.stop())}catch(_){}}

// --- ventana de emparejar ---
function pairOpen(title){scanStop();$('#pair').hidden=false;$('#pTitle').textContent=title;$('#pQR').hidden=$('#pCam').hidden=$('#pNext').hidden=true;$('#pMan').hidden=true;$('#pMan').open=false;pairMsg('')}
function pairClose(){scanStop();$('#pair').hidden=true}
function pairMsg(t,err){const m=$('#pMsg');m.textContent=t;m.classList.toggle('err',!!err)}
function pairErr(t){scanStop();$('#pCam').hidden=true;$('#pNext').hidden=true;pairMsg(t,1)}
function drawQR(cv,text){const q=qrcode(0,'L');q.addData(text,'Byte');q.make();const n=q.getModuleCount(),m=3,s=Math.max(3,Math.floor(600/(n+m*2)));
  cv.width=cv.height=(n+m*2)*s;const c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,cv.width,cv.height);c.fillStyle='#000';
  for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))c.fillRect((k+m)*s,(r+m)*s,s,s)}
function pairShowQR(text,payload,next,nextFn){
  scanStop();$('#pText').textContent=text;$('#pCam').hidden=true;drawQR($('#pQR'),payload);$('#pQR').hidden=false;
  $('#pNext').hidden=!next;$('#pNext').textContent=next||'';$('#pNext').onclick=nextFn||null;
  $('#pMan').hidden=false;$('#pManTxt').textContent='Copia este texto y pásaselo a la otra persona (por ejemplo, por mensaje).';
  const ta=$('#pTxt');ta.value=payload;ta.readOnly=true;$('#pManBtn').textContent='Copiar';
  $('#pManBtn').onclick=()=>{ta.select();try{navigator.clipboard.writeText(payload)}catch(_){try{document.execCommand('copy')}catch(__){}}pairMsg('Texto copiado.')};
}
async function pairShowScan(text,onCode){
  $('#pText').textContent=text;$('#pQR').hidden=true;$('#pNext').hidden=true;
  $('#pMan').hidden=false;$('#pManTxt').textContent='Pega aquí el texto que te pasó la otra persona.';
  const ta=$('#pTxt');ta.value='';ta.readOnly=false;$('#pManBtn').textContent='Usar este texto';
  $('#pManBtn').onclick=()=>{if(!onCode(ta.value))pairMsg('Ese texto no es un código de Pachanga.',1)};
  $('#pCam').hidden=false;
  try{stopScan=await scanQR($('#pVid'),t=>onCode(t))}
  catch(e){$('#pCam').hidden=true;$('#pMan').open=true;pairMsg('No se pudo abrir la cámara. Dale permiso a la cámara o usa el texto de abajo.',1)}
}
function scanStop(){if(stopScan){stopScan();stopScan=null}}
function loadJsQR(){return jsqrP||(jsqrP=new Promise((res,rej)=>{const s=document.createElement('script');s.src='script/vendor/jsQR.js';s.onload=res;s.onerror=rej;document.head.appendChild(s)}))}
// escáner: BarcodeDetector (Chrome Android) y si no existe, jsQR
async function scanQR(video,onCode){
  const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});
  let alive=true;const stop=()=>{alive=false;stream.getTracks().forEach(t=>t.stop());video.srcObject=null};
  video.srcObject=stream;try{await video.play()}catch(_){}
  let det=null;try{if('BarcodeDetector' in window&&(await BarcodeDetector.getSupportedFormats()).includes('qr_code'))det=new BarcodeDetector({formats:['qr_code']})}catch(_){}
  if(!det)try{await loadJsQR()}catch(_){}
  const cv=document.createElement('canvas'),c=cv.getContext('2d',{willReadFrequently:true});
  const tick=async()=>{if(!alive)return;let txt=null;
    try{if(video.videoWidth){
      if(det){const r=await det.detect(video);if(r.length)txt=r[0].rawValue}
      else if(window.jsQR){const k=Math.min(1,640/video.videoWidth);cv.width=video.videoWidth*k|0;cv.height=video.videoHeight*k|0;c.drawImage(video,0,0,cv.width,cv.height);const im=c.getImageData(0,0,cv.width,cv.height),r=jsQR(im.data,im.width,im.height);if(r)txt=r.data}}}catch(_){}
    if(alive&&txt&&onCode(txt)){stop();stopScan=null;try{navigator.vibrate&&navigator.vibrate(40)}catch(_){}return}
    if(alive)setTimeout(tick,180)};
  tick();return stop;
}
$('#pCancel').addEventListener('click',()=>{if(role==='host'){lanCancel();pairClose()}else{netLeave();openNet('lan')}});

// --- anfitrión por Wi‑Fi ---
$('#lanHostGo').addEventListener('click',()=>{au();netLeave();netKind='lan';role='host';roomCode='';players=[{name:myNameOr(),conn:null}];syncLobby();openLobby()});
$('#lbAdd').addEventListener('click',lanAddFriend);
async function lanAddFriend(){
  if(role!=='host'||players.length>=MAXP)return;
  lanCancel();const tok=netTok;pairOpen('Añadir amigo');$('#pText').textContent='';pairMsg('Preparando el código…');
  await camPermit();if(tok!==netTok||$('#pair').hidden)return;
  const pc=new RTCPeerConnection(RTC),dc=pc.createDataChannel('pachanga',{ordered:true}),conn=wrapDC(pc,dc);lanPend={pc};
  conn.on('data',d=>hostData(conn,d));conn.on('close',()=>hostDrop(conn));
  conn.on('open',()=>{if(lanPend&&lanPend.pc===pc)lanPend=null;pairClose()});
  let offer;
  try{await pc.setLocalDescription(await pc.createOffer());await gathered(pc);if(tok!==netTok||!lanPend||lanPend.pc!==pc)return;offer=sdpPack(pc.localDescription.sdp,'O')}
  catch(e){return pairErr('No encontramos tu red. Conéctate a un Wi‑Fi (o activa la zona Wi‑Fi) e intenta de nuevo.')}
  pairMsg('');
  pairShowQR('Paso 1 de 2: tu amigo toca «Unirse → Escanear código QR» y escanea este código.',offer,'Ya lo escaneó → Paso 2',()=>{
    pairShowScan('Paso 2 de 2: escanea el código que ahora aparece en el teléfono de tu amigo.',txt=>{
      const ans=sdpUnpack(txt,'A');if(!ans)return false;
      scanStop();$('#pCam').hidden=true;$('#pMan').hidden=true;pairMsg('Conectando…');
      pc.setRemoteDescription(ans).catch(()=>pairErr('Ese código no sirve. Toca Cancelar e intenta de nuevo.'));
      setTimeout(()=>{if(!conn.open&&lanPend&&lanPend.pc===pc)pairErr('No se pudo conectar. ¿Están los dos en el mismo Wi‑Fi?')},15000);
      return true})});
}

// --- invitado por Wi‑Fi ---
$('#lanJoinGo').addEventListener('click',()=>{au();netLeave();netKind='lan';const tok=netTok;pairOpen('Unirse por Wi‑Fi');
  pairShowScan('Paso 1 de 2: escanea el código QR del teléfono de quien creó la partida.',txt=>{const o=sdpUnpack(txt,'O');if(!o)return false;lanAnswer(o,tok);return true})});
async function lanAnswer(offer,tok){
  scanStop();$('#pCam').hidden=true;$('#pMan').hidden=true;pairMsg('Preparando tu código…');
  const pc=new RTCPeerConnection(RTC);lanPend={pc};let ok=false;
  pc.ondatachannel=e=>{const c=wrapDC(pc,e.channel);hostConn=c;
    c.on('open',()=>{if(tok===netTok)c.send({t:'hi',name:myNameOr()})});
    c.on('data',d=>{if(tok!==netTok||!d)return;hostSeen=performance.now();
      if(d.t==='no'){const r=d.r;netLeave();openNet('lan');netMsg(r,1);return}
      if(!ok&&d.t==='lobby'){ok=true;lanPend=null;role='guest';gNo=-1;pairClose()}
      if(ok)guestData(d)});
    c.on('close',()=>{if(tok!==netTok)return;if(ok)goHome('Se cerró la sala de juego.');else pairErr('Se cortó la conexión. Toca Cancelar e intenta de nuevo.')})};
  let ans;
  try{await pc.setRemoteDescription(offer);await pc.setLocalDescription(await pc.createAnswer());await gathered(pc);if(tok!==netTok)return;ans=sdpPack(pc.localDescription.sdp,'A')}
  catch(e){return pairErr('No encontramos tu red. Conéctate al mismo Wi‑Fi que el anfitrión e intenta de nuevo.')}
  pairMsg('Esperando a que el anfitrión lo escanee…');
  pairShowQR('Paso 2 de 2: muéstrale este código al anfitrión para que lo escanee.',ans);
  setTimeout(()=>{if(tok===netTok&&!ok)pairErr('No se pudo conectar. ¿Están en el mismo Wi‑Fi? Toca Cancelar e intenta de nuevo.')},120000);
}

// --- latido: cerrar una pestaña no siempre avisa, así que cada lado comprueba que el otro siga ahí ---
let hostSeen=0;
setInterval(()=>{const now=performance.now();
  if(role==='host'){netAll({t:'hb'});for(const p of players.slice(1))if(p.conn&&now-p.seen>8000){const c=p.conn;hostDrop(c);try{c.close()}catch(_){}}}
  else if(role==='guest'&&hostConn){netSend({t:'hb'});if(now-hostSeen>9000)goHome('Se perdió la conexión con el anfitrión.')}
},2000);
addEventListener('pagehide',()=>{if(role==='guest')netSend({t:'bye'});netLeave()});

// --- sala de espera ---
function openLobby(){show('lobby');renderLobby()}
function renderLobby(){
  const host=role==='host';
  const lan=netKind==='lan';
  $('#lbCode').textContent=roomCode;$('#lbKind').textContent=lan?'Mismo Wi‑Fi':'Online';
  $('#lbCodeSec').hidden=lan;$('#lbAddSec').hidden=!(lan&&host);
  $('#lbAdd').disabled=N>=MAXP;$('#lbAdd').textContent=N>=MAXP?'Sala llena':'Añadir amigo';
  $('#lbList').innerHTML=Array.from({length:MAXP},(_,i)=>names[i]!==undefined&&i<N
    ?`<li><span class="dot" style="background:${COLS[i]}"></span><span class="nm">${esc(names[i])}</span>${i===0?'<small>Anfitrión</small>':''}${role==='guest'&&i===mySlot?'<small>Tú</small>':''}</li>`
    :`<li class="empty"><span class="dot"></span><span class="nm">Esperando a un amigo…</span></li>`).join('');
  $('#lbHost').hidden=!host;$('#lbGuest').hidden=host;
  $('#lbNeed').textContent=host&&N<2?(lan?'Toca «Añadir amigo»: necesitas al menos un amigo para empezar.':'Comparte el código: necesitas al menos un amigo para empezar.'):'';
  document.querySelectorAll('#lbHost [data-torneo],#lbHost [data-g]').forEach(b=>b.disabled=N<2);
  if(!host)$('#lbTarget').textContent=`Torneo a ${target} puntos`;
  tChips();
}
$('#lbExit').addEventListener('click',()=>openNet(netKind));

logos();
document.querySelectorAll('.musbtn').forEach(b=>{b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><path class="sl" d="M3 3l18 18"/></svg>';b.addEventListener('click',e=>{e.stopPropagation();musToggle()})});
musUI();
loadSrv();
// PWA: guarda el juego en el teléfono para abrirlo sin internet (necesita https o localhost)
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('sw.js').catch(()=>{});
const go=()=>{thumbs();requestAnimationFrame(t=>{last=t;frame(t)})};
(document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(go,go);
}
