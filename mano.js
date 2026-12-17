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
 for(const k in lines){x.strokeStyle=L[k][1];x.lineWidth=5;x.lineCap='round';x.beginPath();lines[k].forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.stroke()}}
function step(){const ready=pts.length===5;$('mg').textContent=ready?(cur?`Dibuja con el dedo la línea de ${L[cur][0]}: ${L[cur][2]}`:'Elige una línea y síguela con el dedo. Marca solo las que veas.'):`Toca el punto ${pts.length+1} de 5: ${GUIA[pts.length]}.`;
 $('ml').hidden=!ready;$('ma').hidden=!ready||!Object.keys(lines).length;$('mz').hidden=!img;if(!img)$('mg').textContent=''}
for(const k in L){const b=document.createElement('button');b.className='sec';b.style.borderLeft='8px solid '+L[k][1];b.textContent=L[k][0];b.onclick=()=>{cur=k;step()};$('ml').append(b)}
function reset(){pts=[];lines={};cur=null;$('mo').hidden=true;paint();step()}
$('mz').onclick=reset;$('mr').onclick=()=>{relief=!relief;paint()};
$('mf').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const b=await createImageBitmap(f,{imageOrientation:'from-image'});const s=Math.min(1,900/b.width);c.width=b.width*s;c.height=b.height*s;img=b;$('mr').hidden=false;reset()}catch(err){$('mg').textContent='No se pudo abrir la imagen'}e.target.value=''};
const pos=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]};
c.onpointerdown=e=>{if(!img)return;if(pts.length<5){pts.push(pos(e));paint();step();return}if(!cur)return;c.setPointerCapture(e.pointerId);drawing=true;lines[cur]=[pos(e)]};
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
 pts=[wide(a),wide(b),P(0),P(9),P(12)];paint();step();navigator.vibrate&&navigator.vibrate(120);
 const m=features(),e=E[m.elemento-1],t=$('mt');t.textContent='';const p=document.createElement('p');p.textContent=`Mano de ${e[0]}: la tradición la asocia con una persona ${e[1]}. Para leer las líneas, elígelas y síguelas con el dedo.`;t.append(p);$('mo').hidden=false;save(m)}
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
// Rasgos numéricos, normalizados por el ancho de la palma
function features(){const w=d(pts[0],pts[1]),palm=d(pts[2],pts[3]),finger=d(pts[3],pts[4]);const r=v=>+v.toFixed(3);
 const larga=palm/w>1.15,dedos=finger/palm>0.78;
 const m={elemento:!larga&&!dedos?1:!larga&&dedos?2:larga&&!dedos?3:4,palma:r(palm/w),dedos:r(finger/palm),n_lineas:Object.keys(lines).length};
 for(const k in lines){const p=lines[k],len=p.slice(1).reduce((s,q,i)=>s+d(p[i],q),0),chord=d(p[0],p[p.length-1]);
  m[k+'_largo']=r(len/w);m[k+'_curva']=r(len?1-chord/len:0)}
 return m}
$('ma').onclick=()=>{if(d(pts[0],pts[1])<40||d(pts[2],pts[3])<40){reset();$('mg').textContent='Puntos demasiado juntos. Márcalos de nuevo.';return}
 const m=features(),t=$('mt');t.textContent='';const add=s=>{const p=document.createElement('p');p.textContent=s;t.append(p)};
 const e=E[m.elemento-1];add(`Mano de ${e[0]}: la tradición la asocia con una persona ${e[1]}.`);
 for(const k in lines){const v=L[k],largo=m[k+'_largo']>(k==='union'?0.15:k==='sol'||k==='mercurio'?0.4:0.7);
  add(`Línea de ${v[0]} (${v[3]}): ${largo?v[4]:v[5]}. ${m[k+'_curva']>0.08?'Su curva sugiere flexibilidad.':'Su trazo recto sugiere firmeza.'}`)}
 add('Toma lo que te sirva para reflexionar. Tus decisiones pesan más que cualquier línea.');$('mo').hidden=false;
 save(m)};
step();
})();
