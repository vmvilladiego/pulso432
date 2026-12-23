// Control de chance: número fijo por numerología, inversión, resultados y saldo. No predice sorteos.
(()=>{const RK=KEY+'c',CK=KEY+'cc',IVA=1.19,UMBRAL=48*52374; // 48 UVT de 2026
const rd=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const wr=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
const $$=n=>'$'+Math.round(n).toLocaleString('es-CO');
const orden=s=>[...s].sort().join('');
const perms=s=>{const f=n=>n>1?n*f(n-1):1;return[...new Set(s)].reduce((a,d)=>a/f([...s].filter(x=>x===d).length),f(s.length))};
const MOD={p:['Pata (2 cifras)',2,50],u:['Uña (1 cifra)',1,5],c3:['3 cifras combinado',3,83],d3:['3 cifras directo',3,400],c4:['4 cifras combinado',4,208],d4:['4 cifras directo',4,4500]};
const jugado=(num,m)=>num.slice(-MOD[m][1]);
const acierta=(num,m,res)=>{const a=jugado(num,m),b=jugado(res,m);return m[0]==='c'?orden(a)===orden(b):a===b};
const premio=r=>r.res&&acierta(r.num,r.mod,r.res)?Math.round(r.valor/IVA*MOD[r.mod][2]):0;
const prob=(num,m)=>(m[0]==='c'?perms(jugado(num,m)):1)/10**MOD[m][1];
const uno=n=>{while(n>9)n=digits(n);return n};
function numerologia(){const b=$('birth').value;if(!b)return null;const[y,m,d]=b.split('-');
 const x={dia:uno(+d),mes:uno(+m),camino:uno(digits(b)),anio:uno(digits(y))};x.num=`${x.dia}${x.mes}${x.camino}${x.anio}`;return x}
const hoy=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Bogota'});
const cfg=()=>({tope:72000,valor:2400,mod:'p',num:'',sorteo:'',...rd(CK,{})});
let official=[];
const norm=s=>String(s).normalize('NFD').replace(/[^a-z0-9]/gi,'').toLowerCase();
const comunes=(a,b)=>{const r=[...b];return[...a].filter(d=>{const i=r.indexOf(d);if(i<0)return false;r.splice(i,1);return true}).length};
const NIVEL=[['d4','las 4 exactas'],['c4','las 4 en desorden'],['d3','las 3 últimas'],['c3','las 3 últimas en desorden'],['p','la pata'],['u','la uña']];
const nivel=(num,res)=>NIVEL.find(([m])=>acierta(num,m,res));
const cerca=(num,res)=>{const n=nivel(num,res);return n?'Cayó '+n[1]:`No cayó · ${comunes(num,res)} de 4 cifras en común, ${[...num].filter((d,i)=>res[i]===d).length} en su posición`};
// Completa los resultados pendientes con el sorteo publicado del mismo nombre y fecha
function completar(){const m=new Map(official.map(d=>[norm(d.juego)+d.fecha,d.numero]));let cambio=false;
 const all=rd(RK,[]).map(r=>{const n=!r.res&&!r.manual&&m.get(norm(r.sorteo)+r.fecha);if(!n)return r;cambio=true;return{...r,res:n,auto:true}});
 if(cambio)wr(RK,all)}
function caidas(){const num=cfg().num||numerologia()?.num;
 if(!official.length){$('kX').innerHTML='<p class="mut">Aún no hay resultados cargados.</p>';return}
 if(!/^\d{4}$/.test(num||'')){$('kX').innerHTML='<p class="mut">Falta tu número: guarda tu fecha de nacimiento o registra una jugada.</p>';return}
 const corte=new Date(Date.now()-30*864e5).toLocaleDateString('en-CA',{timeZone:'America/Bogota'}),g=$('kG').value;
 const ds=official.filter(d=>d.fecha>=corte&&(!g||d.juego===g)).sort((a,b)=>b.fecha.localeCompare(a.fecha)||a.juego.localeCompare(b.juego));
 const fila=d=>`<div style="border-bottom:1px solid #2b375c;padding:6px 0"><b>${esc(d.juego)}</b> ${esc(d.fecha)}: <b>${d.numero}</b><br><span class="mut">${cerca(num,d.numero)}</span></div>`;
 const vistos=new Set(),ultimos=ds.filter(d=>!vistos.has(d.juego)&&vistos.add(d.juego));
 const buenos=ds.filter(d=>['d4','c4','d3','c3','p'].some(m=>acierta(num,m,d.numero)));
 $('kX').innerHTML=`<p>Número <b>${num}</b> · ${ds.length} sorteos en los últimos 30 días</p><table><tr><th>Modalidad</th><th>Cayó</th><th>Esperado por azar</th></tr>${NIVEL.map(([m])=>`<tr><td>${MOD[m][0]}</td><td>${ds.filter(d=>acierta(num,m,d.numero)).length}</td><td>${(ds.length*prob(num,m)).toLocaleString('es-CO',{maximumFractionDigits:1})}</td></tr>`).join('')}</table>
 <details open><summary>Pata o más (${buenos.length})</summary>${buenos.slice(0,20).map(fila).join('')||'<p class="mut">Ninguno.</p>'}</details><details><summary>Último resultado de cada sorteo</summary>${ultimos.map(fila).join('')}</details>
 <div class="mut">Cuenta sobre todos los sorteos, no solo los que jugaste. Estar cerca no paga ni anuncia que vaya a caer. Fuente no oficial: <a href="https://www.loteriasdehoy.com/" target="_blank" rel="noopener" style="color:#f3d98b">loteriasdehoy.com</a>; verifica el tiquete con tu operador.</div>`}
async function load(){try{const r=await fetch('chances.json',{cache:'no-cache'});if(r.ok)official=await r.json()}catch(e){}
 const nombres=[...new Set(official.map(d=>d.juego))].sort(),sel=$('kG').value;
 $('kL').replaceChildren(...nombres.map(n=>new Option(n)));$('kG').replaceChildren(new Option('Todos los sorteos',''),...nombres.map(n=>new Option(n,n)));$('kG').value=sel;render()}
const inp='style="width:100%;padding:10px;border-radius:8px;border:0;margin:0 0 8px"';

const sec=document.createElement('section');sec.id='control';
sec.innerHTML=`<div class="card"><h2>Mi número por numerología</h2><div id="kN"></div></div>
<div class="card"><h2>¿Cayó mi número?</h2><select id="kG" ${inp}></select><div id="kX"></div></div>
<div class="card"><h2>Control del mes</h2><input type="month" id="kM" ${inp}><div id="kR"></div>
 <label>Tope mensual<input type="number" id="kT" min="0" step="1000" ${inp}></label></div>
<div class="card"><h2>Registrar jugada</h2>
 <label>Fecha<input type="date" id="kF" ${inp}></label><label>Sorteo<input id="kS" maxlength="40" list="kL" placeholder="Elige de la lista para traer el resultado" ${inp}></label><datalist id="kL"></datalist>
 <label>Número de 4 cifras<input id="kU" inputmode="numeric" maxlength="4" ${inp}></label><label>Modalidad<select id="kD" ${inp}></select></label>
 <label>Valor pagado (IVA incluido)<input type="number" id="kV" min="0" step="100" ${inp}></label>
 <div id="kI" class="mut"></div><button id="kOk">Registrar jugada</button><div class="mut" id="kE"></div></div>
<div class="card"><h2>Jugadas y resultados</h2><div id="kH"></div><button class="sec" id="kC">Exportar CSV</button></div>
<div class="mut">La numerología es simbólica y no cambia las probabilidades. En promedio, el chance devuelve menos de la mitad de lo pagado. Solo adultos; no apuestes dinero que necesites ni intentes recuperar pérdidas. Los registros se guardan solo en este móvil.</div>`;
document.querySelector('nav').before($('datos'),sec);
const tab=document.createElement('button');tab.dataset.t='control';tab.textContent='Control';document.querySelector('nav').append(tab);
tab.onclick=()=>{document.querySelectorAll('nav button,section').forEach(e=>e.classList.remove('on'));tab.classList.add('on');sec.classList.add('on');render()};
$('kD').replaceChildren(...Object.entries(MOD).map(([k,v])=>new Option(v[0],k)));

function info(){const n=$('kU').value,m=$('kD').value,v=+$('kV').value;
 if(!/^\d{4}$/.test(n)){$('kI').textContent='';return}
 const p=prob(n,m);$('kI').textContent=`Juegas ${jugado(n,m)}. Si aciertas: ${$$(v/IVA*MOD[m][2])}. Probabilidad por sorteo: ${(p*100).toLocaleString('es-CO',{maximumFractionDigits:2})} %. Pérdida media de esta jugada: ${$$(v-v/IVA*MOD[m][2]*p)}.`}
function fill(){const c=cfg(),x=numerologia();$('kF').value=hoy();$('kM').value=hoy().slice(0,7);$('kT').value=c.tope;$('kV').value=c.valor;$('kD').value=c.mod;$('kS').value=c.sorteo;$('kU').value=c.num||x?.num||''}
function render(){completar();caidas();const x=numerologia(),c=cfg(),all=rd(RK,[]),mes=$('kM').value||hoy().slice(0,7);
 $('kN').innerHTML=x?`<div class="big">${x.num}</div><p>Día ${x.dia} · Mes ${x.mes} · Camino de vida ${x.camino} · Año ${x.anio}</p><div class="mut">3 cifras: ${x.num.slice(1)} · Pata: ${x.num.slice(2)} · Uña: ${x.num.slice(3)}</div>`:'<p>Escribe tu fecha de nacimiento en Mi perfil (pestaña Hoy) para calcularlo, o digita tu número abajo.</p>';
 if(x&&!$('kU').value)$('kU').value=c.num||x.num;
 const rows=all.filter(r=>r.fecha.startsWith(mes)),inv=rows.reduce((a,r)=>a+r.valor,0),gan=rows.reduce((a,r)=>a+premio(r),0),pend=rows.filter(r=>!r.res).length;
 const esp=rows.reduce((a,r)=>a+r.valor/IVA*MOD[r.mod][2]*prob(r.num,r.mod),0);
 $('kR').innerHTML=`<table><tr><td>Invertido</td><td>${$$(inv)}</td></tr><tr><td>Premios (estimados)</td><td>${$$(gan)}</td></tr><tr><td><b>Saldo</b></td><td><b>${gan<inv?'−':''}${$$(Math.abs(gan-inv))}</b></td></tr><tr><td>Disponible del tope</td><td>${$$(Math.max(0,c.tope-inv))}</td></tr><tr><td>Jugadas / aciertos / sin resultado</td><td>${rows.length} / ${rows.filter(premio).length} / ${pend}</td></tr><tr><td>Retorno promedio por azar</td><td>${$$(esp)}</td></tr></table>${inv>c.tope?'<p style="color:#ff8f8f"><b>Superaste tu tope del mes. Detén las jugadas.</b></p>':''}`;
 $('kH').innerHTML=rows.length?[...rows].sort((a,b)=>b.fecha.localeCompare(a.fecha)).map(r=>{const g=premio(r);return`<div style="border-bottom:1px solid #2b375c;padding:8px 0"><b>${esc(r.fecha)}</b> · ${esc(r.sorteo||'sin sorteo')}<br>${MOD[r.mod][0]}: <b>${jugado(r.num,r.mod)}</b> · ${$$(r.valor)} · día ${r.dia}<br>${r.res?`Resultado ${r.res}: ${g?'<b style="color:#8fe3a0">ganó '+$$(g)+'</b>'+(g>UMBRAL?' antes de retención del 20 %':''):'no ganó'}<br><span class="mut">${cerca(r.num,r.res)}${r.auto?' · resultado automático':''} · <a href="#" data-e="${r.id}" style="color:#97a1bd">corregir</a></span>`:`<input data-r="${r.id}" inputmode="numeric" maxlength="4" placeholder="Resultado (4 cifras)" style="width:60%;padding:8px;border-radius:8px;border:0">`} <a href="#" data-x="${r.id}" style="color:#97a1bd;float:right">borrar</a></div>`}).join(''):'<p class="mut">Sin jugadas en este mes.</p>'}

$('kOk').onclick=()=>{const f=$('kF').value,n=$('kU').value.trim(),v=+$('kV').value,m=$('kD').value,s=$('kS').value.trim(),say=t=>$('kE').textContent=t;
 if(!f||f>hoy())return say('Elige una fecha de hoy o anterior.');if(!/^\d{4}$/.test(n))return say('El número debe tener 4 cifras.');if(!(v>0))return say('Escribe el valor pagado.');
 const all=rd(RK,[]),c=cfg(),total=all.filter(r=>r.fecha.slice(0,7)===f.slice(0,7)).reduce((a,r)=>a+r.valor,v);
 if(total>c.tope&&!confirm(`Con esta jugada el mes suma ${$$(total)} y supera tu tope de ${$$(c.tope)}. Regístrala solo si ya la pagaste. ¿Registrar?`))return;
 all.push({id:Date.now().toString(36),fecha:f,sorteo:s,num:n,mod:m,valor:v,dia:uno(digits(f)),res:''});
 if(!wr(RK,all))return say('No se pudo guardar en este móvil.');
 const x=numerologia();wr(CK,{...c,valor:v,mod:m,sorteo:s,num:x&&n===x.num?'':n});$('kM').value=f.slice(0,7);say('Registrada.');render()};
$('kH').onchange=e=>{const id=e.target.dataset.r;if(!id)return;const res=e.target.value.trim();if(!/^\d{4}$/.test(res))return void($('kE').textContent='El resultado debe tener 4 cifras.',alert('El resultado debe tener 4 cifras.'));
 wr(RK,rd(RK,[]).map(r=>r.id===id?{...r,res,auto:false}:r));render()};
$('kH').onclick=e=>{const ed=e.target.dataset.e;if(ed){e.preventDefault();wr(RK,rd(RK,[]).map(r=>r.id===ed?{...r,res:'',auto:false,manual:true}:r));return render()}const id=e.target.dataset.x;if(!id)return;e.preventDefault();if(confirm('¿Borrar esta jugada?')){wr(RK,rd(RK,[]).filter(r=>r.id!==id));render()}};
$('kC').onclick=()=>{const h=['fecha','sorteo','numero','modalidad','jugado','valor','numero_del_dia','resultado','premio','saldo'];
 const q=v=>{let s=String(v);if(/^[=+\-@]/.test(s)&&isNaN(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};
 download('pulso432-chance.csv','\ufeff'+[h.join(','),...rd(RK,[]).map(r=>[r.fecha,r.sorteo,r.num,MOD[r.mod][0],jugado(r.num,r.mod),r.valor,r.dia,r.res,premio(r),premio(r)-r.valor].map(q).join(','))].join('\n'),'text/csv')};
$('kT').onchange=()=>{wr(CK,{...cfg(),tope:Math.max(0,+$('kT').value||0)});render()};
$('kM').onchange=render;$('kG').onchange=caidas;document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});for(const i of['kU','kD','kV'])$(i).addEventListener('input',()=>info());
$('birth').addEventListener('change',()=>{$('kU').value='';wr(CK,{...cfg(),num:''});render();info()});
document.addEventListener('perfil',()=>{fill();render();info()});fill();render();info();load()})();
