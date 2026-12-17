// Monitoreo nocturno. Audio, video y clips permanecen en el móvil y se pierden al cerrar la app.
(()=>{
const sec=document.createElement('section');sec.id='noche';
sec.innerHTML=`<div class="card"><h2>🌙 Vigilia nocturna</h2><div class="mut">Registra ruidos, movimientos y cambios de imagen para que revises qué pasó. No detecta espíritus ni influencias espirituales, y la cámara no mide temperatura.</div>
<p>Móvil conectado al cargador, sobre una superficie firme y ventilada (nunca en la cama o bajo la almohada). La app debe quedar abierta.</p>
<label>Desde <input type="time" id="nd" value="00:00"></label> <label>hasta <input type="time" id="nh" value="05:00"></label><br>
<label><input type="checkbox" id="nv"> Usar cámara (necesita luz tenue)</label><br>
<label><input type="checkbox" id="nk"> Quienes duermen en este cuarto saben y aceptan que se graba</label>
<button id="ns">Iniciar vigilia</button><div class="mut" id="nst"></div></div>
<div class="card"><h2>Lo ocurrido</h2><div id="nr" class="mut">Sin registros</div></div>`;
document.querySelector('nav').before(sec);
const card=document.createElement('div');card.className='card';card.innerHTML='<h2>🌙 Vigilia nocturna</h2><button>Abrir</button>';
$('medir').prepend(card);card.querySelector('button').onclick=()=>{document.querySelectorAll('section').forEach(e=>e.classList.remove('on'));sec.classList.add('on');scrollTo(0,0)};
const veil=document.createElement('div');veil.hidden=true;veil.style.cssText='position:fixed;inset:0;z-index:9;background:#000;color:#555;text-align:center;padding-top:40vh';
veil.innerHTML='<div id="nvs">Vigilia activa</div><button id="nx" style="width:60%;background:#222;color:#888">Terminar</button>';document.body.append(veil);
let S=null;
const hora=t=>new Date(t).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
function nextAt(hm,after){const [h,m]=hm.split(':').map(Number),d=new Date(after);d.setHours(h,m,0,0);if(d<after)d.setDate(d.getDate()+1);return +d}
async function lock(){try{S.lock=await navigator.wakeLock.request('screen')}catch(e){}}
function vis(){if(!S)return;if(document.visibilityState==='visible')lock();else S.cortes++}
function addEvent(tipo,detalle){const now=Date.now();if(now-S.last<30000||S.ev.length>=60)return;S.last=now;const ev={t:now,tipo,detalle};S.ev.push(ev);S.n[tipo]++;
 if(window.MediaRecorder&&S.clips<30){try{const rec=new MediaRecorder(S.stream),parts=[];rec.ondataavailable=e=>parts.push(e.data);
  rec.onstop=()=>{ev.url=URL.createObjectURL(new Blob(parts,{type:rec.mimeType}));ev.video=S_video;if(!S)render(lastEv)};rec.start();S.clips++;S.rec=rec;setTimeout(()=>rec.state!=='inactive'&&rec.stop(),10000)}catch(e){}}}
let S_video=false,lastEv=[];
function tick(){const now=Date.now();if(now>=S.end)return stop();if(now<S.start){$('nvs').textContent='En espera hasta las '+hora(S.start);return}
 $('nvs').textContent='Vigilia activa';if(!S.t0)S.t0=now;
 S.an.getFloatTimeDomainData(S.wave);const db=Math.max(-70,20*Math.log10(Math.sqrt(S.wave.reduce((a,v)=>a+v*v,0)/S.wave.length)+1e-9));
 const warm=now-S.t0<10000;S.base=S.base==null?db:S.base+(db-S.base)*(warm?0.1:0.002);
 if(!warm&&db>S.base+12){S.an.getFloatFrequencyData(S.spec);let k=Math.ceil(30*S.an.fftSize/S.ctx.sampleRate);for(let i=k+1;i<S.spec.length;i++)if(S.spec[i]>S.spec[k])k=i;addEvent('ruido',`+${(db-S.base).toFixed(0)} dB, tono principal ${Math.round(k*S.ctx.sampleRate/S.an.fftSize)} Hz`)}
 if(!warm&&S.acc>0.25)addEvent('movimiento',`${S.acc.toFixed(2)} m/s²`);S.acc=0;
 if(S.video&&S.video.videoWidth){const g=S.cv.getContext('2d',{willReadFrequently:true});g.drawImage(S.video,0,0,64,48);const p=g.getImageData(0,0,64,48).data,f=new Uint8Array(3072);let diff=0;
  for(let i=0;i<3072;i++){f[i]=(p[i*4]+p[i*4+1]+p[i*4+2])/3;if(S.prev&&Math.abs(f[i]-S.prev[i])>30)diff++}S.prev=f;if(!warm&&diff>90)addEvent('imagen',`cambió el ${Math.round(diff/30.72)}% del cuadro`)}}
function motion(e){const a=e.accelerationIncludingGravity;if(!S||!a||a.x==null)return;const v=Math.hypot(a.x,a.y,a.z);if(S.g!=null)S.acc=Math.max(S.acc,Math.abs(v-S.g));S.g=S.g==null?v:S.g*.9+v*.1}
function render(list){const box=$('nr');box.textContent=list.length?'':'No se registraron eventos.';
 for(const ev of list){const p=document.createElement('p');p.textContent=`${hora(ev.t)} · ${ev.tipo}: ${ev.detalle}`;box.append(p);
  if(ev.url){const m=document.createElement(ev.video?'video':'audio');m.controls=true;m.src=ev.url;m.style.width='100%';m.playsInline=true;box.append(m)}}
 if(list.length){const p=document.createElement('p');p.textContent='Causas habituales: tu propio movimiento o voz, vecinos, calle, mascotas, electrodomésticos o cambios de luz.';box.append(p)}}
function stop(){if(!S)return;const s=S;clearInterval(s.iv);removeEventListener('devicemotion',motion);document.removeEventListener('visibilitychange',vis);
 if(s.rec&&s.rec.state!=='inactive')s.rec.stop();S=null;s.stream.getTracks().forEach(t=>setTimeout(()=>t.stop(),500));s.ctx.close();s.lock&&s.lock.release();veil.hidden=true;$('ns').disabled=false;
 lastEv=s.ev;const min=s.t0?Math.round((Math.min(Date.now(),s.end)-s.t0)/60000):0;
 setTimeout(()=>render(lastEv),600);$('nst').textContent=`Monitoreo: ${min} min. Interrupciones de pantalla: ${s.cortes}. Los clips se borran al cerrar la app.`;
 if(s.t0){store.push({type:'noche',ts:new Date().toISOString(),num:dayNum(),noche:{minutos:min,ruido:s.n.ruido,movimiento:s.n.movimiento,imagen:s.n.imagen,cortes:s.cortes}});persist();renderData()}}
$('ns').onclick=async()=>{if(S)return;if(!$('nk').checked){$('nst').textContent='Confirma la autorización de quienes están en el cuarto.';return}
 $('ns').disabled=true;const cam=$('nv').checked;let stream,ctx;
 try{if(window.DeviceMotionEvent&&DeviceMotionEvent.requestPermission){try{await DeviceMotionEvent.requestPermission()}catch(e){}}
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:cam&&{facingMode:'user',width:320,frameRate:10}});
  ctx=new AudioContext();await ctx.resume();const an=ctx.createAnalyser();an.fftSize=8192;ctx.createMediaStreamSource(stream).connect(an);
  let video=null;if(cam){video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=stream;await video.play()}
  const now=Date.now(),d=nextAt($('nd').value,new Date(now)),h=nextAt($('nh').value,new Date(now));
  // Si la hora actual ya está dentro de la franja, empieza de inmediato
  const start=h<d?now:d,end=nextAt($('nh').value,new Date(start));
  S_video=cam;const cv=document.createElement('canvas');cv.width=64;cv.height=48;
  S={stream,ctx,an,video,cv,start,end,wave:new Float32Array(an.fftSize),spec:new Float32Array(an.frequencyBinCount),ev:[],n:{ruido:0,movimiento:0,imagen:0},clips:0,last:0,acc:0,cortes:0};
  addEventListener('devicemotion',motion);document.addEventListener('visibilitychange',vis);await lock();veil.hidden=false;S.iv=setInterval(tick,250);
 }catch(e){stream&&stream.getTracks().forEach(t=>t.stop());ctx&&ctx.close();$('ns').disabled=false;$('nst').textContent='No se pudo iniciar: '+e.message}};
$('nx').onclick=stop;
})();
