// Jugada del día, resultados por país y comparación contra el azar. No predice sorteos.
(()=>{const PK=KEY+'j',MK=KEY+'m';
const rd=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const wr=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
const BAL={tipo:'balotas',n:5,max:43,sb:16},C4={tipo:'cifras'};
const GAMES=p=>p==='CO'?{'Baloto':BAL,'Revancha':BAL,'Lotería o chance (4 cifras)':C4}:{'Lotería (4 cifras)':C4};
const profile=()=>rd(KEY+'p',{}),country=()=>profile().pais||'CO';
// Fecha y hora en el país del sorteo (Colombia usa su propia zona)
function now(){const z=country()==='CO'?{timeZone:'America/Bogota'}:{};const d=new Date(),f=d.toLocaleDateString('en-CA',z);return{f,h:+d.toLocaleTimeString('en-GB',{...z,hour:'2-digit'}).slice(0,2)}}
const CUT=()=>country()==='CO'?21:18;
function rng(s){let x=2166136261;for(const c of s)x=Math.imul(x^c.charCodeAt(0),16777619)>>>0;return()=>{x^=x<<13;x>>>=0;x^=x>>>17;x^=x<<5;x>>>=0;return x}}
const nameNum=t=>{const s=(t||'').normalize('NFD').replace(/[^a-zA-Z]/g,'').toLowerCase();return s?reduce([...s].reduce((a,c)=>a+(c.charCodeAt(0)-97)%9+1,0)):0};
function make(fecha){const b=$('birth').value;if(!b)return null;const p=profile(),[y,m,d]=fecha.split('-'),[,bm,bd]=b.split('-');
 const dia=reduce(digits(fecha)),camino=reduce(digits(b)),personal=reduce(digits(bm+bd+y)+digits(+m)+digits(+d)),nombre=nameNum(p.nom);
 const r=rng([fecha,b,country(),p.sexo||'',dia,personal,camino,nombre].join('|'));
 const bag=[...Array(43)].map((_,i)=>i+1),nums=[];for(let i=0;i<5;i++)nums.push(bag.splice(r()%bag.length,1)[0]);
 return{fecha,pais:country(),dia,personal,camino,nombre,nums:nums.sort((a,c)=>a-c),sb:r()%16+1,c4:String(r()%10000).padStart(4,'0')}}
// La primera jugada de cada día queda fija; solo cuenta en la estadística si se creó antes del corte
function seal(){const {f,h}=now(),all=rd(PK,[]);if(all.some(x=>x.fecha===f&&x.pais===country()))return;const j=make(f);if(!j)return;
 j.creado=new Date().toISOString();j.valida=h<CUT();all.push(j);wr(PK,all.slice(-730))}
let official=[];
async function load(){for(const u of['resultados.json','api/results'])try{const r=await fetch(u);if(r.ok)official.push(...await r.json())}catch(e){}render()}
// Lo registrado a mano solo aplica si no hay resultado publicado para ese sorteo
function draws(){const m=new Map;for(const d of[...rd(MK,[]),...official])if(d.pais===country()&&GAMES(d.pais)[d.juego])m.set(d.fecha+d.juego,d);return[...m.values()].sort((a,b)=>b.fecha.localeCompare(a.fecha))}
const comb=(n,k)=>{let r=1;for(let i=0;i<k;i++)r=r*(n-i)/(i+1);return r};
const pMain=k=>comb(5,k)*comb(38,5-k)/comb(43,5);
const one=p=>p>=.01?(p*100).toFixed(1)+' %':'1 en '+Math.round(1/p).toLocaleString('es-CO');
function score(j,d){
 if(GAMES(d.pais)[d.juego].tipo==='cifras'){const ex=j.c4===d.numero,u3=j.c4.slice(1)===d.numero.slice(1),u2=j.c4.slice(2)===d.numero.slice(2);
  return{ex,txt:`${j.c4} frente a ${d.numero}: ${ex?'coinciden las 4 cifras':u3?'coinciden las 3 últimas':u2?'coinciden las 2 últimas':'sin premio por terminación'}. Probabilidad previa de las 4 exactas: 1 en 10.000.`}}
 const hit=j.nums.filter(n=>d.nums.includes(n)),sb=j.sb===d.sb,k=hit.length,premio=k>=3||(k===2&&sb)||(k===0&&sb);
 let atLeast=0;for(let i=k;i<=5;i++)atLeast+=pMain(i);
 return{k,sb,txt:`${k} de 5${hit.length?' ('+hit.join(', ')+')':''}${sb?' + superbalota':', sin superbalota'}. ${premio?'Categoría con premio.':k===1&&sb?'Verifica esta categoría en el reglamento.':'Sin premio.'} Por puro azar${k?`, ${k} o más aciertos: ${one(atLeast)}`:''}; probabilidad de este resultado exacto: ${one(pMain(k)*(sb?1/16:15/16))}.`}}
function stats(plays,ds){let N=0,k=0,sb=0,C=0,ex=0;for(const d of ds)for(const j of plays.filter(x=>x.valida&&x.fecha===d.fecha)){const s=score(j,d);if('k'in s){N++;k+=s.k;sb+=+s.sb}else{C++;ex+=+s.ex}}
 if(!N&&!C)return'Aún no hay jugadas selladas antes de un sorteo para comparar.';let t='';
 if(N){const e=N*25/43,z=(k-e)/Math.sqrt(N*.4649);t=`Balotas: ${N} comparaciones, ${k} aciertos (el azar daría ${e.toFixed(1)}), superbalota ${sb} (azar ${(N/16).toFixed(1)}). ${N<30?'Muestra insuficiente: se necesitan al menos 30.':Math.abs(z)<2?`Compatible con el azar (z = ${z.toFixed(1)}).`:`Desviación z = ${z.toFixed(1)}: conviene revisar con más sorteos antes de concluir.`} `}
 if(C)t+=`4 cifras: ${C} comparaciones, ${ex} exactas (azar ${(C/10000).toFixed(4)}).`;return t}
const card=document.createElement('div');card.className='card';card.id='suerte';
const inp='style="width:100%;padding:10px;border-radius:8px;border:0;margin-bottom:8px"';
card.innerHTML=`<h2>🔢 Mi jugada y los resultados</h2><div id="sJ"></div><div id="sR"></div><h3>Vibración contra azar</h3><div id="sS" class="mut"></div>
<details><summary>Registrar un resultado</summary><input type="date" id="sF" ${inp}><select id="sG" ${inp}></select><input id="sN" ${inp}><button class="sec" id="sOk">Guardar resultado</button><div class="mut" id="sM"></div></details>
<div class="mut">Juego simbólico: no predice resultados ni mejora las probabilidades. Premio mayor de Baloto: 1 en 15.401.568. Solo adultos; no apuestes dinero que necesites.</div>`;
$('oraculos').prepend(card);
const balls=j=>`${j.nums.map(n=>String(n).padStart(2,'0')).join(' · ')}  +  ${String(j.sb).padStart(2,'0')}`;
function render(){seal();const plays=rd(PK,[]).filter(x=>x.pais===country()),ds=draws(),hoy=now().f,j=plays.find(x=>x.fecha===hoy),G=Object.keys(GAMES(country()));
 $('sJ').innerHTML=j?`<p>Hoy ${esc(j.fecha)} · día ${j.dia} · personal ${j.personal} · camino ${j.camino}</p>${country()==='CO'?`<div class="big" style="font-size:1.4rem">${balls(j)}</div>`:''}<p>4 cifras: <b>${j.c4}</b> · 3: <b>${j.c4.slice(1)}</b> · 2: <b>${j.c4.slice(2)}</b></p><div class="mut">${j.valida?'Sellada antes del sorteo.':'Creada después del corte: no entra en la estadística.'}</div>`:'<p>Agrega tu fecha de nacimiento en la pestaña Hoy para recibir tu jugada.</p>';
 $('sR').innerHTML=ds.slice(0,6).map(d=>{const saved=plays.find(x=>x.fecha===d.fecha),p=saved||make(d.fecha);
  return`<p><b>${esc(d.juego)} ${esc(d.fecha)}</b>: ${d.numero?esc(d.numero):esc(balls(d))}<br>${p?`${saved?(saved.valida?'Tu jugada':'Jugada creada tarde'):'Reconstruida hoy (no la recibiste ese día)'}: ${esc(score(p,d).txt)} Día ${p.dia}, personal ${p.personal}.`:'Completa tu perfil para compararlo.'}</p>`}).join('')||'<p class="mut">No hay resultados cargados para tu país.</p>';
 $('sS').textContent=stats(plays,ds);
 const sel=$('sG').value;$('sG').replaceChildren(...G.map(g=>new Option(g,g)));if(G.includes(sel))$('sG').value=sel;hint()}
function hint(){$('sN').placeholder=GAMES(country())[$('sG').value]?.tipo==='balotas'?'5 balotas y superbalota: 6 8 15 23 33 9':'Número ganador de 4 cifras'}
$('sG').onchange=hint;
$('sOk').onclick=()=>{const f=$('sF').value,g=$('sG').value,v=$('sN').value.match(/\d+/g)||[],bad=m=>$('sM').textContent=m;if(!f||f>now().f)return bad('Elige una fecha válida.');
 const d={pais:country(),juego:g,fecha:f};
 if(GAMES(country())[g].tipo==='balotas'){const a=v.map(Number),n=a.slice(0,5);if(a.length!==6||new Set(n).size!==5||n.some(x=>x<1||x>43)||a[5]<1||a[5]>16)return bad('Van 5 números distintos de 1 a 43 y la superbalota de 1 a 16.');d.nums=n;d.sb=a[5]}
 else{if(v.length!==1||v[0].length!==4)return bad('Escribe un número de 4 cifras.');d.numero=v[0]}
 wr(MK,[...rd(MK,[]).filter(x=>x.fecha!==f||x.juego!==g||x.pais!==d.pais),d]);bad('Guardado');render()};
$('birth').addEventListener('change',render);document.addEventListener('perfil',render);render();load()})();
