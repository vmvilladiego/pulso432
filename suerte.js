// Jugada del día, resultados por país y comparación contra el azar. No predice sorteos.
(()=>{const PK=KEY+'j',MK=KEY+'m';
const rd=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const wr=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
const B=(n,max,sb=0,min=1)=>({tipo:'balotas',n,min,max,sb}),C4={tipo:'cifras'};
const BAL=B(5,43,16);
const PAIS={
 CO:{tz:'America/Bogota',url:'https://www.baloto.com/resultados',auto:'Baloto y Revancha',g:{'Baloto':BAL,'Revancha':BAL,'Lotería o chance (4 cifras)':C4}},
 US:{tz:'America/New_York',url:'https://data.ny.gov/d/d6yy-54nr',auto:'Powerball y Mega Millions',g:{'Powerball':B(5,69,26),'Mega Millions':B(5,70,24),'Lotería (4 cifras)':C4}},
 MX:{tz:'America/Mexico_City',url:'https://www.loterianacional.gob.mx',g:{'Melate':B(6,56),'Lotería (4 cifras)':C4}},
 PE:{tz:'America/Lima',url:'https://blog.latinka.com.pe/resultados/',g:{'La Tinka':B(6,53),'Lotería (4 cifras)':C4}},
 AR:{tz:'America/Argentina/Buenos_Aires',url:'https://www.loteriasantafe.gov.ar',g:{'Quini 6':B(6,45,0,0),'Lotería (4 cifras)':C4}},
 CL:{tz:'America/Santiago',url:'https://www.polla.cl',g:{'Loto':B(6,41),'Lotería (4 cifras)':C4}},
 ES:{tz:'Europe/Madrid',url:'https://www.loteriasyapuestas.es',g:{'La Primitiva':B(6,49),'Lotería (4 cifras)':C4}},
 EC:{tz:'America/Guayaquil',g:{'Lotería (4 cifras)':C4}},VE:{tz:'America/Caracas',g:{'Lotería (4 cifras)':C4}},ZZ:{g:{'Lotería (4 cifras)':C4}}};
const cfg=p=>PAIS[p]||PAIS.ZZ,GAMES=p=>cfg(p).g;
const valid=d=>{const g=GAMES(d.pais)[d.juego];if(!g)return false;if(g.tipo==='cifras')return/^\d{4}$/.test(d.numero);
 return Array.isArray(d.nums)&&d.nums.length===g.n&&new Set(d.nums).size===g.n&&d.nums.every(x=>Number.isInteger(x)&&x>=g.min&&x<=g.max)&&(!g.sb||(d.sb>=1&&d.sb<=g.sb))};
const profile=()=>rd(KEY+'p',{}),country=()=>profile().pais||'CO';
// Fecha y hora en el país del sorteo (Colombia usa su propia zona)
function now(){const tz=cfg(country()).tz,z=tz?{timeZone:tz}:{};const d=new Date(),f=d.toLocaleDateString('en-CA',z);return{f,h:+d.toLocaleTimeString('en-GB',{...z,hour:'2-digit'}).slice(0,2)}}
const CUT=()=>country()==='CO'?21:18;
function rng(s){let x=2166136261;for(const c of s)x=Math.imul(x^c.charCodeAt(0),16777619)>>>0;return()=>{x^=x<<13;x>>>=0;x^=x>>>17;x^=x<<5;x>>>=0;return x}}
const nameNum=t=>{const s=(t||'').normalize('NFD').replace(/[^a-zA-Z]/g,'').toLowerCase();return s?reduce([...s].reduce((a,c)=>a+(c.charCodeAt(0)-97)%9+1,0)):0};
function make(fecha){const b=$('birth').value;if(!b)return null;const p=profile(),[y,m,d]=fecha.split('-'),[,bm,bd]=b.split('-');
 const dia=reduce(digits(fecha)),camino=reduce(digits(b)),personal=reduce(digits(bm+bd+y)+digits(+m)+digits(+d)),nombre=nameNum(p.nom);
 const r=rng([fecha,b,country(),p.sexo||'',dia,personal,camino,nombre].join('|'));
 const bag=[...Array(43)].map((_,i)=>i+1),nums=[];for(let i=0;i<5;i++)nums.push(bag.splice(r()%bag.length,1)[0]);
 const juegos={};for(const[name,g]of Object.entries(GAMES(country()))){if(g.tipo!=='balotas'||g===BAL)continue;
  const q=rng([fecha,b,dia,personal,camino,nombre,name].join('|')),bolsa=[...Array(g.max-g.min+1)].map((_,i)=>i+g.min),ns=[];for(let i=0;i<g.n;i++)ns.push(bolsa.splice(q()%bolsa.length,1)[0]);
  juegos[name]={nums:ns.sort((a,c)=>a-c),sb:g.sb?q()%g.sb+1:0}}
 return{juegos,fecha,pais:country(),dia,personal,camino,nombre,nums:nums.sort((a,c)=>a-c),sb:r()%16+1,c4:String(r()%10000).padStart(4,'0')}}
// La primera jugada de cada día queda fija; solo cuenta en la estadística si se creó antes del corte
function seal(){const {f,h}=now(),all=rd(PK,[]);if(all.some(x=>x.fecha===f&&x.pais===country()))return;const j=make(f);if(!j)return;
 j.creado=new Date().toISOString();j.valida=h<CUT();all.push(j);wr(PK,all.slice(-730))}
let official=[];
async function load(){const all=[];for(const u of['resultados.json','api/results'])try{const r=await fetch(u,{cache:'no-cache'});if(r.ok)all.push(...await r.json())}catch(e){}if(all.length)official=all;render()}
// Lo registrado a mano solo aplica si no hay resultado publicado para ese sorteo
function draws(){const m=new Map;for(const d of[...rd(MK,[]),...official])if(d.pais===country()&&valid(d))m.set(d.fecha+d.juego,d);return[...m.values()].sort((a,b)=>b.fecha.localeCompare(a.fecha))}
const comb=(n,k)=>{let r=1;for(let i=0;i<k;i++)r=r*(n-i)/(i+1);return r};
const size=g=>g.max-g.min+1;
const pMain=(g,k)=>comb(g.n,k)*comb(size(g)-g.n,g.n-k)/comb(size(g),g.n);
const one=p=>p>=.01?(p*100).toFixed(1)+' %':'1 en '+Math.round(1/p).toLocaleString('es-CO');
const pick=(j,name,g)=>g===BAL?(j.nums?{nums:j.nums,sb:j.sb}:null):j.juegos?.[name];
function score(j,d){const g=GAMES(d.pais)[d.juego];
 if(g.tipo==='cifras'){const ex=j.c4===d.numero,u3=j.c4.slice(1)===d.numero.slice(1),u2=j.c4.slice(2)===d.numero.slice(2);
  return{cifras:true,ex,txt:`${j.c4} frente a ${d.numero}: ${ex?'coinciden las 4 cifras':u3?'coinciden las 3 últimas':u2?'coinciden las 2 últimas':'sin coincidencia en las terminaciones'}. Probabilidad previa de las 4 exactas: 1 en 10.000.`}}
 const p=pick(j,d.juego,g);if(!p)return null;
 const hit=p.nums.filter(n=>d.nums.includes(n)),sb=g.sb?p.sb===d.sb:false,k=hit.length;
 let atLeast=0;for(let i=k;i<=g.n;i++)atLeast+=pMain(g,i);
 const premio=g===BAL?(k>=3||(k===2&&sb)||(k===0&&sb)?' Categoría con premio.':k===1&&sb?' Verifica esta categoría en el reglamento.':' Sin premio.'):' Revisa las categorías de premio en el sitio oficial.';
 return{k,sb,g,txt:`${balls(p)}: ${k} de ${g.n}${hit.length?' ('+hit.join(', ')+')':''}${g.sb?(sb?' + especial':', sin la especial'):''}.${premio} ${k?`Por puro azar, ${k} o más aciertos: ${one(atLeast)}. `:''}Probabilidad de este resultado exacto: ${one(pMain(g,k)*(g.sb?(sb?1:g.sb-1)/g.sb:1))}.`}}
function stats(plays,ds){let N=0,k=0,e=0,v=0,sb=0,esb=0,C=0,ex=0;for(const d of ds)for(const j of plays.filter(x=>x.valida&&x.fecha===d.fecha)){const s=score(j,d);if(!s)continue;
  if(s.cifras){C++;ex+=+s.ex;continue}const g=s.g,T=size(g),q=g.n/T;N++;k+=s.k;e+=g.n*q;v+=g.n*q*(1-q)*(T-g.n)/(T-1);if(g.sb){sb+=+s.sb;esb+=1/g.sb}}
 if(!N&&!C)return'Aún no hay jugadas selladas antes de un sorteo para comparar.';let t='';
 if(N){const z=(k-e)/Math.sqrt(v);t=`Balotas: ${N} comparaciones, ${k} aciertos (el azar daría ${e.toFixed(1)}), especial ${sb} (azar ${esb.toFixed(1)}). ${N<30?'Muestra insuficiente: se necesitan al menos 30.':Math.abs(z)<2?`Compatible con el azar (z = ${z.toFixed(1)}).`:`Desviación z = ${z.toFixed(1)}: conviene revisar con más sorteos antes de concluir.`} `}
 if(C)t+=`4 cifras: ${C} comparaciones, ${ex} exactas (azar ${(C/10000).toFixed(4)}).`;return t}
const card=document.createElement('div');card.className='card';card.id='suerte';
const inp='style="width:100%;padding:10px;border-radius:8px;border:0;margin-bottom:8px"';
card.innerHTML=`<h2>🔢 Mi jugada y los resultados</h2><div id="sJ"></div><p id="sNew"></p><div id="sR"></div><div class="mut" id="sFu"></div><h3>Vibración contra azar</h3><div id="sS" class="mut"></div>
<details><summary>Registrar un resultado</summary><input type="date" id="sF" ${inp}><select id="sG" ${inp}></select><input id="sN" ${inp}><button class="sec" id="sOk">Guardar resultado</button><div class="mut" id="sM"></div></details>
<div class="mut">Juego simbólico: no predice resultados ni mejora las probabilidades.  Solo adultos; no apuestes dinero que necesites.</div>`;
$('oraculos').prepend(card);
const two=n=>String(n).padStart(2,'0'),balls=j=>j.nums.map(two).join(' · ')+(j.sb?'  +  '+two(j.sb):'');
function render(){seal();const P=country(),C=cfg(P),plays=rd(PK,[]).filter(x=>x.pais===P),ds=draws(),hoy=now().f,j=plays.find(x=>x.fecha===hoy),G=Object.keys(C.g);
 const mias=j?Object.entries(C.g).filter(([n,g])=>g.tipo==='balotas'&&n!=='Revancha').map(([n,g])=>{const p=pick(j,n,g);return p?`<p>${esc(n)}<br><span class="big" style="font-size:1.4rem">${balls(p)}</span></p>`:''}).join(''):'';
 $('sJ').innerHTML=j?`<p>Hoy ${esc(j.fecha)} · día ${j.dia} · personal ${j.personal} · camino ${j.camino}</p>${mias}<p>4 cifras: <b>${j.c4}</b> · 3: <b>${j.c4.slice(1)}</b> · 2: <b>${j.c4.slice(2)}</b></p><div class="mut">${j.valida?'Sellada antes del sorteo.':'Creada después del corte: no entra en la estadística.'}</div>`:'<p>Guarda tu fecha de nacimiento en Mi perfil (pestaña Hoy) para recibir tu jugada.</p>';
 // Aviso de resultados aún no revisados en este país
 const ids=ds.map(d=>[d.pais,d.juego,d.fecha].join('|')),vistos=new Set(rd(KEY+'v',[])),nuevos=ids.filter(i=>!vistos.has(i)).length,tab=document.querySelector('nav button[data-t=oraculos]'),abierto=$('oraculos').classList.contains('on');
 $('sNew').textContent=nuevos?`🔔 ${nuevos} resultado${nuevos>1?'s':''} sin revisar`:'';tab.textContent=nuevos&&!abierto?'Oráculos •':'Oráculos';
 if(abierto)wr(KEY+'v',[...new Set([...vistos,...ids])].slice(-800));
 $('sR').innerHTML=ds.slice(0,8).map(d=>{const saved=plays.find(x=>x.fecha===d.fecha),p=saved||make(d.fecha),s=p&&score(p,d);
  return`<p><b>${esc(d.juego)} ${esc(d.fecha)}</b>: ${d.numero?esc(d.numero):balls(d)}<br>${s?`${saved?(saved.valida?'Tu jugada':'Jugada creada tarde'):'Reconstruida hoy (no la recibiste ese día)'} · ${esc(s.txt)} Día ${p.dia}, personal ${p.personal}.`:p?'No tenías jugada para este juego ese día.':'Completa tu perfil para compararlo.'}</p>`}).join('')||'<p class="mut">No hay resultados cargados para tu país. Regístralos abajo.</p>';
 $('sFu').innerHTML=(C.auto?`Actualización automática diaria: ${C.auto}. `:'Sin carga automática en este país. ')+(C.url?`<a href="${C.url}" target="_blank" rel="noopener" style="color:#f3d98b">Consultar fuente</a>`:'');
 $('sS').textContent=stats(plays,ds);
 const sel=$('sG').value;$('sG').replaceChildren(...G.map(g=>new Option(g,g)));if(G.includes(sel))$('sG').value=sel;hint()}
function hint(){const g=GAMES(country())[$('sG').value];$('sN').placeholder=g?.tipo==='balotas'?`${g.n} números${g.sb?' y la especial':''}, separados por espacio`:'Número ganador de 4 cifras'}
$('sG').onchange=hint;
$('sOk').onclick=()=>{const f=$('sF').value,g=$('sG').value,v=$('sN').value.match(/\d+/g)||[],bad=m=>$('sM').textContent=m;if(!f||f>now().f)return bad('Elige una fecha válida.');
 const d={pais:country(),juego:g,fecha:f};
 const G=GAMES(country())[g];
 if(G.tipo==='balotas'){const a=v.map(Number),n=a.slice(0,G.n);d.nums=n.sort((x,y)=>x-y);d.sb=G.sb?a[G.n]:0;
  if(a.length!==G.n+(G.sb?1:0)||!valid(d))return bad(`Van ${G.n} números distintos de ${G.min} a ${G.max}${G.sb?` y la especial de 1 a ${G.sb}`:''}.`)}
 else{if(v.length!==1||v[0].length!==4)return bad('Escribe un número de 4 cifras.');d.numero=v[0]}
 wr(MK,[...rd(MK,[]).filter(x=>x.fecha!==f||x.juego!==g||x.pais!==d.pais),d]);bad('Guardado');render()};
document.addEventListener('perfil',render);document.querySelector('nav button[data-t=oraculos]').addEventListener('click',render);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});render();load()})();
