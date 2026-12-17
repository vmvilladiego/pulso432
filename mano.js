// Lectura de mano. La cámara se procesa en el móvil: la imagen no se sube ni se guarda.
(()=>{
const L={ // tradición quiromántica: [nombre, color, dónde está, tema, trazo largo, trazo corto]
vida:['Vida','#4ade80','Rodea la base del pulgar.','energía y forma de vivir','te relacionas con la vida con amplitud y empuje','prefieres cuidar y dosificar tu energía'],
cabeza:['Cabeza','#60a5fa','Cruza el centro de la palma desde el borde entre pulgar e índice.','forma de pensar','analizas con detalle antes de decidir','decides de forma directa y práctica'],
corazon:['Corazón','#f87171','La superior, bajo los dedos.','vida afectiva','expresas y sostienes los vínculos con amplitud','eres reservado al mostrar afecto'],
destino:['Destino','#f3d98b','Sube por el centro hacia el dedo medio. No todos la tienen.','rumbo y vocación','buscas un propósito definido','construyes el rumbo sobre la marcha'],
sol:['Sol','#fb923c','Sube hacia el dedo anular.','creatividad y reconocimiento','tu creatividad pide escenario','disfrutas crear sin buscar aplauso'],
mercurio:['Mercurio','#c084fc','Sube hacia el meñique.','comunicación e ingenio','la palabra es una de tus herramientas','comunicas con economía'],
union:['Unión','#f472b6','Rayas cortas en el borde, bajo el meñique.','compromisos','das peso a los compromisos','eliges con calma a qué comprometerte']};
const E=[['Tierra','práctica, estable y constante'],['Aire','curiosa, mental y comunicativa'],['Fuego','enérgica, intuitiva y de acción'],['Agua','sensible, imaginativa y empática']];
const GUIA=['borde de la palma, lado del índice','borde de la palma, lado del meñique','pliegue de la muñeca, al centro','base del dedo medio','punta del dedo medio'];
const sec=document.createElement('section');sec.id='mano';
sec.innerHTML=`<div class="card"><h2>Lectura de la mano</h2><div class="mut">Quiromancia: tradición simbólica sin validez científica. No habla de salud, duración de la vida ni futuro. La foto no sale de tu móvil.</div>
<p>Muestra la palma de tu mano dominante, abierta y con buena luz.</p><button id="msc">📷 Escanear mi mano</button>
<div id="mlv" hidden><div style="position:relative"><video id="mvd" playsinline muted style="width:100%;border-radius:10px"></video><canvas id="mov" style="position:absolute;inset:0;width:100%;height:100%"></canvas></div><button id="mnow">Capturar ahora</button><button class="sec" id="mcl">Cancelar</button></div>
<label id="mfl" class="mut" hidden>La cámara no está disponible; usa una foto: <input type="file" id="mf" accept="image/*"></label>
<button class="sec" id="mr" hidden>Resaltar pliegues</button><p id="mg"></p>
<canvas id="mc" style="height:auto;touch-action:none;border-radius:10px"></canvas>
<div id="ml"></div><button id="ma" hidden>Ver mi lectura</button><button class="sec" id="mz" hidden>Volver a marcar puntos</button></div>
<div class="card" id="mo" hidden><h2>Tu lectura</h2><div id="mt"></div></div>`;
document.querySelector('nav').before(sec);
const card=document.createElement('div');card.className='card';card.innerHTML='<h2>✋ Quiromancia</h2><button>Leer mi mano</button>';
$('oraculos').prepend(card);card.querySelector('button').onclick=()=>{document.querySelectorAll('section').forEach(e=>e.classList.remove('on'));sec.classList.add('on');scrollTo(0,0)};
const c=$('mc'),x=c.getContext('2d');let img=null,pts=[],lines={},cur=null,drawing=false,relief=false;
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function paint(){if(!img)return;x.filter=relief?'grayscale(1) contrast(2.2)':'none';x.drawImage(img,0,0,c.width,c.height);x.filter='none';
 x.fillStyle='#fff';pts.forEach(p=>{x.beginPath();x.arc(p[0],p[1],7,0,7);x.fill()});
 for(const k in lines){x.strokeStyle=L[k][1];x.lineWidth=5;x.lineCap='round';x.beginPath();lines[k].forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.stroke();const q=lines[k][Math.floor(lines[k].length/2)];x.font='bold '+Math.max(16,c.width*.035)+'px system-ui';x.lineWidth=4;x.strokeStyle='#000';x.strokeText(L[k][0],q[0]+6,q[1]-6);x.fillStyle=L[k][1];x.fillText(L[k][0],q[0]+6,q[1]-6)}}
function step(){const ready=pts.length===5;$('mg').textContent=ready?(cur?`Dibuja con el dedo la línea de ${L[cur][0]}: ${L[cur][2]}`:'Elige una línea y síguela con el dedo. Marca solo las que veas.'):`Toca el punto ${pts.length+1} de 5: ${GUIA[pts.length]}.`;
 $('ml').hidden=!ready;$('ma').hidden=!ready||!Object.keys(lines).length;$('mz').hidden=!img;if(!img)$('mg').textContent=''}
for(const k in L){const b=document.createElement('button');b.className='sec';b.style.borderLeft='8px solid '+L[k][1];b.textContent=L[k][0];b.onclick=()=>{cur=k;step()};$('ml').append(b)}
function reset(){pts=[];lines={};found2={};cur=null;$('mo').hidden=true;paint();step()}
$('mz').onclick=reset;$('mr').onclick=()=>{relief=!relief;paint()};
$('mf').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const b=await createImageBitmap(f,{imageOrientation:'from-image'});const s=Math.min(1,900/b.width);c.width=b.width*s;c.height=b.height*s;img=b;$('mr').hidden=false;reset()}catch(err){$('mg').textContent='No se pudo abrir la imagen'}e.target.value=''};
const pos=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]};
c.onpointerdown=e=>{if(!img)return;if(pts.length<5){pts.push(pos(e));paint();step();if(pts.length===5)auto();return}if(!cur)return;c.setPointerCapture(e.pointerId);drawing=true;lines[cur]=[pos(e)]};
c.onpointermove=e=>{if(drawing){lines[cur].push(pos(e));paint()}};
c.onpointerup=c.onpointercancel=()=>{if(!drawing)return;drawing=false;if(lines[cur].length<3)delete lines[cur];cur=null;paint();step()};
// Escaneo en vivo con detección de puntos (MediaPipe Hands, alojado en la propia app)
let stream=null,hands=null,last=null,since=0,found=null,running=false;
const load=()=>new Promise((ok,no)=>{if(window.Hands)return ok();const s=document.createElement('script');s.src='vendor/hands/hands.js';s.onload=ok;s.onerror=no;document.head.append(s)});
function stopCam(){running=false;stream&&stream.getTracks().forEach(t=>t.stop());stream=null;$('mlv').hidden=true;$('msc').disabled=false}
function onResults(r){if(!running)return;const o=$('mov'),v=$('mvd'),g=o.getContext('2d');o.width=v.videoWidth;o.height=v.videoHeight;
 const lm=r.multiHandLandmarks&&r.multiHandLandmarks[0];found=null;
 if(!lm){since=0;$('mg').textContent='Buscando tu mano…';return}
 found=lm;g.fillStyle='#f3d98b';for(const p of lm){g.beginPath();g.arc(p.x*o.width,p.y*o.height,6,0,7);g.fill()}
 const inside=[0,5,9,12,17].every(i=>lm[i].x>0.02&&lm[i].x<0.98&&lm[i].y>0.02&&lm[i].y<0.98);
 const moved=last?Math.hypot(lm[9].x-last.x,lm[9].y-last.y):1;last={x:lm[9].x,y:lm[9].y};
 if(!inside||moved>0.025){since=0;$('mg').textContent=inside?'Mantén la mano quieta':'Aleja un poco la mano';return}
 since=since||Date.now();$('mg').textContent='Escaneando… quieta';if(Date.now()-since>1500)grab()}
function grab(){const v=$('mvd');if(!v.videoWidth)return;const lm=found,k=Math.min(1,900/v.videoWidth);c.width=v.videoWidth*k;c.height=v.videoHeight*k;
 const shot=document.createElement('canvas');shot.width=c.width;shot.height=c.height;shot.getContext('2d').drawImage(v,0,0,c.width,c.height);img=shot;stopCam();$('mr').hidden=false;reset();
 if(!lm)return;const P=i=>[lm[i].x*c.width,lm[i].y*c.height],a=P(5),b=P(17),mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],wide=p=>[mid[0]+(p[0]-mid[0])*1.2,mid[1]+(p[1]-mid[1])*1.2];
 pts=[wide(a),wide(b),P(0),P(9),P(12)];navigator.vibrate&&navigator.vibrate(120);auto()}
function save(m){store.push({type:'mano',ts:new Date().toISOString(),num:dayNum(),mano:m});persist();renderData()}
$('msc').onclick=async()=>{$('msc').disabled=true;$('mo').hidden=true;try{
  stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:720}}});
  const v=$('mvd');v.srcObject=stream;$('mlv').hidden=false;await v.play();running=true;since=0;last=found=null;$('mg').textContent='Preparando el escáner…';
  try{await load();if(!hands){hands=new Hands({locateFile:f=>'vendor/hands/'+f});hands.setOptions({maxNumHands:1,modelComplexity:0,minDetectionConfidence:0.6,minTrackingConfidence:0.6});hands.onResults(onResults);await hands.initialize()}
   $('mg').textContent='Buscando tu mano…';while(running){await hands.send({image:v});await new Promise(r=>setTimeout(r,80))}
  }catch(err){$('mg').textContent='Detección automática no disponible: pulsa Capturar ahora y marca los puntos.'}
 }catch(err){stopCam();$('mfl').hidden=false;$('mg').textContent='No se pudo abrir la cámara: '+err.message}};
$('mnow').onclick=grab;$('mcl').onclick=()=>{stopCam();$('mg').textContent=''};
document.querySelector('nav').addEventListener('click',()=>{if(stream)stopCam()});
// Detección de líneas: busca, cerca de la posición anatómica esperada, el camino de pliegues más oscuros
const T={corazon:[[1,.23],[.75,.21],[.5,.19],[.28,.11]],cabeza:[[.03,.30],[.3,.36],[.56,.43],[.82,.50]],
 vida:[[.06,.30],[.28,.43],[.36,.60],[.38,.78],[.32,.93]],destino:[[.52,.86],[.50,.60],[.48,.28]],sol:[[.72,.62],[.72,.24]]};
let found2={},full={};
function blur(a,w,h,r){const I=new Float64Array((w+1)*(h+1));for(let y=0;y<h;y++){let s=0;for(let i=0;i<w;i++){s+=a[y*w+i];I[(y+1)*(w+1)+i+1]=I[y*(w+1)+i+1]+s}}
 const o=new Float32Array(w*h);for(let y=0;y<h;y++){const y0=Math.max(0,y-r),y1=Math.min(h,y+r+1);for(let i=0;i<w;i++){const x0=Math.max(0,i-r),x1=Math.min(w,i+r+1);
  o[y*w+i]=(I[y1*(w+1)+x1]-I[y0*(w+1)+x1]-I[y1*(w+1)+x0]+I[y0*(w+1)+x0])/((x1-x0)*(y1-y0))}}return o}
function detect(){const w=c.width,h=c.height,tmp=document.createElement('canvas');tmp.width=w;tmp.height=h;const g=tmp.getContext('2d');g.drawImage(img,0,0,w,h);
 const px=g.getImageData(0,0,w,h).data,gray=new Float32Array(w*h);for(let i=0;i<w*h;i++)gray[i]=.3*px[4*i]+.6*px[4*i+1]+.1*px[4*i+2];
 const W=d(pts[0],pts[1]),small=blur(gray,w,h,Math.max(1,Math.round(W*.006))),big=blur(gray,w,h,Math.max(4,Math.round(W*.04)));
 const R=(p)=>{const i=Math.round(p[0]),j=Math.round(p[1]);if(i<0||j<0||i>=w||j>=h)return 0;const k=j*w+i;return Math.max(0,big[k]-small[k])};
 const at=(u,v)=>[pts[3][0]+(u-.5)*(pts[1][0]-pts[0][0])+v*(pts[2][0]-pts[3][0]),pts[3][1]+(u-.5)*(pts[1][1]-pts[0][1])+v*(pts[2][1]-pts[3][1])];
 const sample=[];for(let u=.15;u<=.85;u+=.012)for(let v=.15;v<=.85;v+=.012)sample.push(R(at(u,v)));sample.sort((a,b)=>a-b);
 const q=f=>sample[Math.floor(f*(sample.length-1))],p75=q(.75),p90=Math.max(q(.9),4);
 const out={},all={};
 for(const k in T){const base=T[k].map(p=>at(p[0],p[1])),seg=base.slice(1).map((p,i)=>d(base[i],p)),len=seg.reduce((a,b)=>a+b,0),N=36,K=14,step=Math.max(1,W*.075/K),cand=[];
  for(let n=0;n<N;n++){let s=len*n/(N-1),i=0;while(i<seg.length-1&&s>seg[i]){s-=seg[i];i++}const a=base[i],b=base[i+1],f=s/(seg[i]||1),nx=-(b[1]-a[1])/(seg[i]||1),ny=(b[0]-a[0])/(seg[i]||1);
   cand.push(Array.from({length:2*K+1},(_,j)=>{const o=(j-K)*step,p=[a[0]+(b[0]-a[0])*f+nx*o,a[1]+(b[1]-a[1])*f+ny*o];return{p,r:R(p),prior:-p90*.25*Math.abs(j-K)/K}}))}
  let score=cand[0].map(c=>c.r+c.prior);const back=[];
  for(let n=1;n<N;n++){const nb=[];score=cand[n].map((c,j)=>{let best=-1e9,bj=j;for(let m=Math.max(0,j-2);m<=Math.min(2*K,j+2);m++){const v=score[m]-p90*.15*Math.abs(j-m);if(v>best){best=v;bj=m}}nb[j]=bj;return best+c.r+c.prior});back.push(nb)}
  let j=score.indexOf(Math.max(...score));const path=[cand[N-1][j]];for(let n=N-2;n>=0;n--){j=back[n][j];path.unshift(cand[n][j])}
  let a=0,b=N-1;const weak=i=>(path[i].r+path[Math.min(N-1,i+1)].r+path[Math.max(0,i-1)].r)/3<p75;while(a<b&&weak(a))a++;while(b>a&&weak(b))b--;
  const part=path.slice(a,b+1),mean=part.reduce((s,c)=>s+c.r,0)/part.length,cover=part.filter(c=>c.r>p75).length/part.length;
  if(part.length>=N*.45&&mean>p90*.9&&cover>.7){out[k]=part.map(c=>c.p);all[k]={clara:mean>p90*1.3,frac:part.length/N}}}
 full=all;return out}
function auto(){try{found2=detect()}catch(e){found2={}}lines={...found2};paint();step();reading()}
// Lectura con explicación de cada línea
function reading(){const m=features();m.auto=Object.keys(found2).length;const t=$('mt');t.textContent='';
 const add=(s,color)=>{const p=document.createElement('p');p.textContent=s;if(color){p.style.borderLeft='6px solid '+color;p.style.paddingLeft='10px'}t.append(p)};
 const e=E[m.elemento-1];add(`Mano de ${e[0]}: la tradición la asocia con una persona ${e[1]}.`);
 for(const k in L){const v=L[k];
  if(lines[k]){const mine=found2[k]===lines[k],largo=mine?full[k].frac>.8:m[k+'_largo']>(k==='union'?.15:k==='sol'||k==='mercurio'?.4:.7);
   add(`Línea de ${v[0]} ${mine?(full[k].clara?'(detectada)':'(detectada, tenue)'):'(marcada por ti)'}. Dónde: ${v[2]} Representa: ${v[3]}. ${(largo?v[4]:v[5]).replace(/^./,s=>s.toUpperCase())}. ${m[k+'_curva']>.08?'Su curva sugiere flexibilidad.':'Su trazo recto sugiere firmeza.'}`,v[1])}
  else add(`Línea de ${v[0]}: ${T[k]?'no se distingue en esta imagen.':'no se detecta automáticamente; puedes marcarla.'} Representa: ${v[3]}.`,'#555')}
 add('La detección es aproximada: si una línea quedó mal, elígela y síguela con el dedo. Es una lectura simbólica para reflexionar.');$('mo').hidden=false;save(m)}
// Rasgos numéricos, normalizados por el ancho de la palma
function features(){const w=d(pts[0],pts[1]),palm=d(pts[2],pts[3]),finger=d(pts[3],pts[4]);const r=v=>+v.toFixed(3);
 const larga=palm/w>1.15,dedos=finger/palm>0.78;
 const m={elemento:!larga&&!dedos?1:!larga&&dedos?2:larga&&!dedos?3:4,palma:r(palm/w),dedos:r(finger/palm),n_lineas:Object.keys(lines).length};
 for(const k in lines){const p=lines[k],len=p.slice(1).reduce((s,q,i)=>s+d(p[i],q),0),chord=d(p[0],p[p.length-1]);
  m[k+'_largo']=r(len/w);m[k+'_curva']=r(len?1-chord/len:0)}
 return m}
$('ma').onclick=()=>{if(d(pts[0],pts[1])<40||d(pts[2],pts[3])<40){reset();$('mg').textContent='Puntos demasiado juntos. Márcalos de nuevo.';return}
 reading()};
step();
})();
