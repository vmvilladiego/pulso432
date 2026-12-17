// Lectura de mano. La foto se procesa en el móvil: no se sube ni se guarda.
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
<p>Fotografía tu mano dominante abierta, completa y con buena luz.</p><input type="file" id="mf" accept="image/*" capture="environment">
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
 $('ml').hidden=!ready;$('ma').hidden=!ready||!Object.keys(lines).length;$('mz').hidden=!img}
for(const k in L){const b=document.createElement('button');b.className='sec';b.style.borderLeft='8px solid '+L[k][1];b.textContent=L[k][0];b.onclick=()=>{cur=k;step()};$('ml').append(b)}
function reset(){pts=[];lines={};cur=null;$('mo').hidden=true;paint();step()}
$('mz').onclick=reset;$('mr').onclick=()=>{relief=!relief;paint()};
$('mf').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const b=await createImageBitmap(f,{imageOrientation:'from-image'});const s=Math.min(1,900/b.width);c.width=b.width*s;c.height=b.height*s;img=b;$('mr').hidden=false;reset()}catch(err){$('mg').textContent='No se pudo abrir la imagen'}e.target.value=''};
const pos=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]};
c.onpointerdown=e=>{if(!img)return;if(pts.length<5){pts.push(pos(e));paint();step();return}if(!cur)return;c.setPointerCapture(e.pointerId);drawing=true;lines[cur]=[pos(e)]};
c.onpointermove=e=>{if(drawing){lines[cur].push(pos(e));paint()}};
c.onpointerup=c.onpointercancel=()=>{if(!drawing)return;drawing=false;if(lines[cur].length<3)delete lines[cur];cur=null;paint();step()};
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
 store.push({type:'mano',ts:new Date().toISOString(),num:dayNum(),mano:m});persist();renderData()};
step();
})();
