// Cuenta y nube. Solo se activa si la app se sirve con el backend.
(async()=>{
let h;try{h=await (await fetch('api/health',{cache:'no-store'})).json();if(!h.ok)return}catch(e){return}
const T=KEY+'t';
const q=new URLSearchParams(location.search).get('ref');if(q&&/^[0-9a-f]{8}$/i.test(q))try{localStorage.setItem(KEY+'ref',q)}catch(e){}
let ref='';try{ref=localStorage.getItem(KEY+'ref')||''}catch(e){}let token='';try{token=localStorage.getItem(T)||''}catch(e){}
const api=async(path,body,method)=>{const r=await fetch('api/'+path,{method:method||(body?'POST':'GET'),headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:body&&JSON.stringify(body)});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(typeof j.detail==='string'?j.detail:'Revisa los datos (contraseña de 10 caracteres o más)');return j};
const sec=document.createElement('section');sec.id='cuenta';document.querySelector('nav').before(sec);
const tab=document.createElement('button');tab.textContent='Cuenta';document.querySelector('nav').append(tab);
tab.onclick=()=>{document.querySelectorAll('nav button,section').forEach(e=>e.classList.remove('on'));tab.classList.add('on');sec.classList.add('on')};
const inp='style="width:100%;padding:10px;border-radius:8px;border:0;margin-bottom:8px"';
const msg=t=>$('cSt').textContent=t;
const run=f=>async()=>{try{await f()}catch(e){msg(e.message)}};
const setToken=t=>{token=t;try{localStorage.setItem(T,t)}catch(e){}};
async function sync(me){
 let owner='';try{owner=localStorage.getItem(KEY+'o')||''}catch(e){}
 const mine=!owner||owner===String(me.id);
 const keys=['ts','type','num','kp','hz','db','rms','vhz','calm','before','delta','tuning','mano','noche'];
 const send=mine?store.filter(r=>r.type!=='práctica').map(r=>Object.fromEntries(keys.map(k=>[k,r[k]??null]))):[];
 const j=await api('sync',{records:send});
 const notes=mine?store.filter(r=>r.type==='práctica'):[];
 store=[...j.records,...notes].sort((a,b)=>a.ts.localeCompare(b.ts));persist();renderData();
 try{localStorage.setItem(KEY+'o',me.id)}catch(e){}
}
async function view(){
 let me=null;if(token)try{me=await api('me')}catch(e){setToken('')}
 const price=n=>'$'+n.toLocaleString('es-CO')+' COP';
 if(!me){sec.innerHTML=`<div class="card"><h2>Ingresar o registrarse</h2>
  <input id="cE" type="email" placeholder="Correo" autocomplete="email" ${inp}><input id="cP" type="password" placeholder="Contraseña (mínimo 10)" ${inp}>
  <button id="cIn">Ingresar</button>
  <details><summary class="mut">Olvidé mi contraseña</summary><button class="sec" id="cFg">Enviar código a mi correo</button>
  <input id="cC" placeholder="Código recibido" ${inp}><button class="sec" id="cRs">Cambiar (escribe la nueva arriba)</button></details>
  <p class="mut">Para crear cuenta:</p>
  <label><input type="checkbox" id="cAd"> Soy mayor de 18 años</label><br>
  <label><input type="checkbox" id="cAc"> Acepto el <a href="privacidad.html" style="color:#f3d98b">tratamiento de mis datos</a> y los <a href="terminos.html" style="color:#f3d98b">términos</a></label><br>
  <label><input type="checkbox" id="cRe"> (Opcional) Autorizo usar mis mediciones en análisis estadísticos y probabilísticos, y publicar solo resultados agregados y anónimos</label>
  <select id="cS" ${inp}><option value="">Sexo (opcional, estadísticas)</option><option value="F">Mujer</option><option value="M">Hombre</option><option value="N">Prefiero no decir</option></select>
  <select id="cN" ${inp}><option value="">Nacionalidad (opcional, estadísticas)</option><option value="CO">Colombia</option><option value="MX">México</option><option value="PE">Perú</option><option value="EC">Ecuador</option><option value="VE">Venezuela</option><option value="AR">Argentina</option><option value="CL">Chile</option><option value="ES">España</option><option value="US">Estados Unidos</option><option value="ZZ">Otra</option></select>
  <div class="mut">🔒 Tus datos personales no se publican, venden ni comparten con otros usuarios. <a href="privacidad.html" style="color:#f3d98b">Ver cláusula y excepciones</a></div>
  <button class="sec" id="cReg">Crear cuenta</button><div class="mut" id="cSt"></div></div>`;
  try{const p=JSON.parse(localStorage.getItem(KEY+'p'))||{};$('cN').value=p.pais||'';$('cS').value=p.sexo||''}catch(e){}
  const enter=async(path,extra)=>{const j=await api(path,{email:$('cE').value.trim(),password:$('cP').value,...extra});setToken(j.token);await view()};
  $('cFg').onclick=run(async()=>{await api('forgot',{email:$('cE').value.trim()});msg('Si el correo está registrado, recibirás un código.')});
  $('cRs').onclick=run(async()=>{await api('reset',{email:$('cE').value.trim(),password:$('cP').value,code:$('cC').value});msg('Contraseña cambiada. Ya puedes ingresar.')});
  $('cIn').onclick=run(()=>enter('login',{}));
  $('cReg').onclick=run(()=>{const b=$('birth').value;return enter('register',{accept:$('cAc').checked,adult:$('cAd').checked,research:$('cRe').checked,ref:ref||null,country:$('cN').value||null,life_path:b?reduce(digits(b)):null,birth_month:b?+b.slice(5,7):null,sex:$('cS').value||null,birth_year:b&&+b.slice(0,4)<=2015?+b.slice(0,4):null})});
  return}
 sec.innerHTML=`<div class="card"><h2>Mi cuenta</h2><div id="cU"></div><p>${h.trial?'Periodo de prueba: todo abierto sin costo.':me.premium?'Premium activo.':'Plan gratis.'}</p>
  <label><input type="checkbox" id="cR2"> Aportar a estadísticas</label>
  <button id="cSy">Sincronizar historial</button><button class="sec" id="cOut">Cerrar sesión</button><button class="sec" id="cDel">Eliminar cuenta y datos</button><div class="mut" id="cSt"></div></div>
  <div class="card"><h2>Invita y gana</h2><div id="cRf"></div><button id="cSh">Compartir mi enlace</button>
  <div class="mut">10% de cada pago de tus referidos directos; 15% desde 10 que hayan pagado; 20% desde 50. Un solo nivel. Registrar personas sin pago no genera comisión. <a href="terminos.html" style="color:#f3d98b">Condiciones</a></div></div>
  <div class="card"><h2>Planes</h2><div class="mut">Historial en la nube y respaldo entre dispositivos. Pago único por periodo, sin renovación automática.</div>
  ${Object.entries(h.plans).map(([k,v])=>`<button data-plan="${k}" ${h.payments?'':'disabled'}>${k}: ${price(v)}</button>`).join('')}
  ${h.payments?'':'<div class="mut">Pagos aún no habilitados.</div>'}</div>`;
 try{localStorage.setItem(KEY+'code',me.referral.code)}catch(e){}
 if(me.premium&&me.research){let n=-1;const auto=async()=>{if(token&&store.length!==n){try{await sync(me);n=store.length}catch(e){}}};auto();clearInterval(window.autoSync);window.autoSync=setInterval(auto,30000)}
 const R=me.referral,link=new URL('index.html?ref='+R.code,location.href).href;
 $('cRf').textContent=`Tu código: ${R.code}. Referidos que pagaron: ${R.buyers} (${R.percent}%). Disponible: ${price(R.available)}. En espera (${R.hold_days} días): ${price(R.held)}. Pagado: ${price(R.paid)}.`;
 $('cSh').onclick=run(async()=>{if(navigator.share)await navigator.share({title:'Pulso 432',text:'Te invito a Pulso 432 (enlace de referido: recibo comisión si compras).',url:link}).catch(()=>{});else{await navigator.clipboard.writeText(link);msg('Enlace copiado')}});
 $('cU').textContent=me.email;$('cR2').checked=me.research;
 $('cR2').onchange=run(()=>api('consent',{research:$('cR2').checked},'PUT'));
 $('cSy').onclick=run(async()=>{await sync(me);msg('Sincronizado')});
 const clean=()=>{clearInterval(window.autoSync);try{localStorage.removeItem(KEY+'code')}catch(e){}setToken('');store=[];persist();renderData();try{localStorage.removeItem(KEY+'o')}catch(e){}};
 $('cOut').onclick=run(async()=>{await sync(me);await api('logout',{});clean();await view()});
 $('cDel').onclick=run(async()=>{if(!confirm('¿Eliminar tu cuenta y tus datos?'))return;await api('me',null,'DELETE');clean();await view()});
 sec.querySelectorAll('[data-plan]').forEach(b=>b.onclick=run(async()=>{location.href=(await api('checkout',{plan:b.dataset.plan})).url}));
}
await view();
})();
