const $=id=>document.getElementById(id);
const KEY='pulso432';
let store=[];try{store=JSON.parse(localStorage.getItem(KEY))||[]}catch(e){}
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){alert('No se pudo guardar')}};
let kpNow=null;

// Numerología
const digits=s=>[...String(s)].reduce((a,c)=>a+(/\d/.test(c)?+c:0),0);
function reduce(n){while(n>9&&![11,22,33].includes(n))n=digits(n);return n}
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const dayNum=()=>reduce(digits(ymd(new Date())));
const MEAN={1:'Inicios, decisión, liderazgo.',2:'Cooperación, escucha, paciencia.',3:'Expresión y creatividad.',4:'Orden, estructura, trabajo.',5:'Cambio y movimiento.',6:'Cuidado y responsabilidad.',7:'Análisis e introspección.',8:'Gestión, resultados.',9:'Cierre y servicio.',11:'Intuición e inspiración.',22:'Construcción a gran escala.',33:'Enseñanza y servicio.'};
function renderNum(){const n=dayNum();$('num').textContent=n;$('numTxt').textContent=MEAN[n];
 let b='';try{b=localStorage.getItem(KEY+'b')||''}catch(e){}$('birth').value=b;
 if(b){const [,m,d]=b.split('-');const p=reduce(digits(m+d+new Date().getFullYear())+digits(new Date().getMonth()+1)+digits(new Date().getDate()));$('pers').textContent=`Día personal: ${p}. ${MEAN[p]}`}}
$('birth').onchange=e=>{try{localStorage.setItem(KEY+'b',e.target.value)}catch(x){}renderNum()};

// Gráficos
function draw(c,vals,max){const w=c.width=c.clientWidth*2,h=c.height=240,x=c.getContext('2d');const bw=w/vals.length;x.fillStyle='#5b7cfa';vals.forEach((v,i)=>{const bh=Math.max(1,Math.min(1,v/max)*h);x.fillRect(i*bw,h-bh,Math.max(1,bw-1),bh)})}

// NOAA
async function loadKp(){try{
 const j=await (await fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json',{cache:'no-store'})).json();
 const rows=j.map(r=>Array.isArray(r)?{time_tag:r[0],Kp:+r[1]}:{time_tag:r.time_tag,Kp:+r.Kp}).filter(r=>isFinite(r.Kp));
 const last=rows[rows.length-1];kpNow=last.Kp;$('kp').textContent=last.Kp.toFixed(1);
 const t=new Date(last.time_tag.replace(' ','T')+'Z');
 $('kpTxt').textContent=`${kpNow>=5?'Tormenta geomagnética':kpNow>=4?'Activo':'Tranquilo'} · dato de ${t.toLocaleString('es-CO')}`;
 draw($('kpC'),rows.slice(-24).map(r=>r.Kp),9);
}catch(e){kpNow=null;$('kp').textContent='–';$('kpTxt').textContent='Sin conexión con NOAA'}}

// Captura
let busy=false;
async function capture(){
 if(busy)return;busy=true;$('cap').disabled=true;
 let ctx,stream,lock,onMotion;const acc=[];
 try{
  if(window.DeviceMotionEvent&&DeviceMotionEvent.requestPermission){try{await DeviceMotionEvent.requestPermission()}catch(e){}}
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
  try{lock=await navigator.wakeLock.request('screen')}catch(e){}
  ctx=new AudioContext();await ctx.resume();
  const an=ctx.createAnalyser();an.fftSize=32768;an.smoothingTimeConstant=0.5;ctx.createMediaStreamSource(stream).connect(an);
  onMotion=e=>{const a=e.accelerationIncludingGravity;if(a&&a.x!=null)acc.push({t:performance.now(),v:Math.hypot(a.x,a.y,a.z)})};
  addEventListener('devicemotion',onMotion);
  const f=new Float32Array(an.frequencyBinCount),res=ctx.sampleRate/an.fftSize,peaks=[],levels=[];
  const wave=new Float32Array(an.fftSize);
  for(let s=0;s<60;s++){
   await new Promise(r=>setTimeout(r,500));
   an.getFloatFrequencyData(f);an.getFloatTimeDomainData(wave);
   levels.push(20*Math.log10(Math.sqrt(wave.reduce((a,v)=>a+v*v,0)/wave.length)+1e-9));
   const lo=Math.ceil(60/res),hi=Math.floor(2000/res);let k=lo,sum=0;
   for(let i=lo;i<=hi;i++){if(f[i]>f[k])k=i;sum+=Math.max(f[i],-140)}
   if(f[k]-sum/(hi-lo+1)>30&&f[k]>-70){const a=f[k-1],b=f[k],c=f[k+1],p=.5*(a-c)/(a-2*b+c);const hz=(k+p)*res;peaks.push(hz);$('hz').textContent=hz.toFixed(1)+' Hz'}
   draw($('spec'),Array.from({length:80},(_,i)=>Math.max(0,f[Math.floor(lo+i*(hi-lo)/80)]+110)),90);
   $('capSt').textContent=`Capturando… ${30-Math.floor((s+1)/2)} s`;
  }
  const med=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[s.length>>1]:null};
  const hz=peaks.length>=10?med(peaks):null;
  // Ajuste de afinación: desviación respecto a la escala de 440 en cents
  let tuning='sin tono estable';
  if(peaks.length>=10){
   const fit=ref=>peaks.filter(p=>{const c=1200*Math.log2(p/ref);return Math.abs(c-100*Math.round(c/100))<10}).length/peaks.length;
   const a=fit(440),b=fit(432);tuning=a>.6&&a>b?'compatible con 440':b>.6&&b>a?'compatible con 432':'indeterminada';
  }
  let rms=null,vhz=null;
  if(acc.length>100){
   const m=acc.reduce((s,p)=>s+p.v,0)/acc.length;
   rms=Math.sqrt(acc.reduce((s,p)=>s+(p.v-m)**2,0)/acc.length);
   let cross=0;for(let i=1;i<acc.length;i++)if((acc[i-1].v-m)*(acc[i].v-m)<0)cross++;
   vhz=cross/2/((acc[acc.length-1].t-acc[0].t)/1000);
  }
  $('hz').textContent=hz?hz.toFixed(1)+' Hz':'–';$('tune').textContent='Afinación: '+tuning;
  $('rms').textContent=rms!=null?rms.toFixed(3)+' m/s²':'No disponible';
  $('vf').textContent=vhz!=null?`Variación RMS · cruces ≈ ${vhz.toFixed(1)} Hz (incluye ruido del sensor)`:'El navegador no entregó datos';
  store.push({type:'captura',ts:new Date().toISOString(),num:dayNum(),kp:kpNow,hz:hz&&+hz.toFixed(2),tuning,db:+med(levels).toFixed(1),rms:rms&&+rms.toFixed(4),vhz:vhz&&+vhz.toFixed(2),calm:+$('calm').value});
  persist();renderData();$('capSt').textContent='Guardado';
 }catch(e){$('capSt').textContent='No se pudo capturar: '+e.message+'. Requiere HTTPS y permiso de micrófono.'}
 finally{removeEventListener('devicemotion',onMotion);stream&&stream.getTracks().forEach(t=>t.stop());ctx&&ctx.close();lock&&lock.release();busy=false;$('cap').disabled=false}
}
$('cap').onclick=capture;

// Prueba ciega
let pending=null;
$('play').onclick=async()=>{
 $('play').disabled=true;$('rev').textContent='';$('post').hidden=true;
 const hz=crypto.getRandomValues(new Uint8Array(1))[0]&1?432:440,before=+$('before').value;
 const ctx=new AudioContext();await ctx.resume();const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime,D=120;
 o.frequency.value=hz;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.08,t+3);g.gain.setValueAtTime(.08,t+D-3);g.gain.linearRampToValueAtTime(0,t+D);
 o.connect(g).connect(ctx.destination);o.start();o.stop(t+D);
 const end=Date.now()+D*1000;const iv=setInterval(()=>{const s=Math.max(0,Math.round((end-Date.now())/1000));$('timer').textContent=s+' s';if(!s){clearInterval(iv);ctx.close();$('timer').textContent='';pending={hz,before};$('post').hidden=false}},500);
};
$('saveT').onclick=()=>{if(!pending)return;const after=+$('after').value;
 store.push({type:'prueba',ts:new Date().toISOString(),num:dayNum(),kp:kpNow,hz:pending.hz,before:pending.before,calm:after,delta:after-pending.before});
 persist();$('rev').textContent=`Escuchaste ${pending.hz} Hz. Cambio de calma: ${after-pending.before}`;pending=null;$('post').hidden=true;$('play').disabled=false;renderData()};

// Analítica
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
function pearson(p){if(p.length<10)return null;const mx=avg(p.map(q=>q[0])),my=avg(p.map(q=>q[1]));let a=0,b=0,c=0;for(const[x,y]of p){a+=(x-mx)*(y-my);b+=(x-mx)**2;c+=(y-my)**2}return b&&c?a/Math.sqrt(b*c):null}
const table=(h,rows)=>`<table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(x=>`<td>${x??'–'}</td>`).join('')}</tr>`).join('')}</table>`;
function group(list,key,val){const g={};list.forEach(r=>(g[key(r)]??=[]).push(val(r)));return Object.entries(g).map(([k,v])=>[k,v.length,avg(v).toFixed(2)])}
function renderData(){
 const cap=store.filter(r=>r.type==='captura'),tst=store.filter(r=>r.type==='prueba');
 const corr=[['Kp','kp'],['Vibración','rms'],['Nivel sonoro','db']].map(([n,k])=>{const p=cap.filter(r=>r[k]!=null).map(r=>[r[k],r.calm]);const r=pearson(p);return[n,p.length,r==null?null:r.toFixed(2)]});
 $('ana').innerHTML=`<p>Prueba ciega: cambio promedio de calma</p>${table(['Hz','n','Δ calma'],group(tst,r=>r.hz,r=>r.delta))}
 <p>Calma por número del día</p>${table(['Número','n','Calma'],group(cap,r=>r.num,r=>r.calm))}
 <p>Calma por hora</p>${table(['Hora','n','Calma'],group(cap,r=>new Date(r.ts).getHours(),r=>r.calm))}
 <p>Correlación con tu calma (mínimo 10 capturas)</p>${table(['Variable','n','r'],corr)}
 <p class="mut">Con menos de 30 datos por grupo, trata las diferencias como ruido. Correlación no implica causa.</p>`;
 $('hist').innerHTML=table(['Fecha','Tipo','Hz','Núm','Calma'],store.slice(-30).reverse().map(r=>[new Date(r.ts).toLocaleString('es-CO',{dateStyle:'short',timeStyle:'short'}),r.type,r.hz,r.num,r.calm]));
}
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
$('csv').onclick=()=>{const c=['ts','type','num','kp','hz','tuning','db','rms','vhz','before','calm','delta','area','nota','mano','noche'];download('pulso432.csv',[c.join(','),...store.map(r=>c.map(k=>'"'+String((typeof r[k]==='object'&&r[k]?JSON.stringify(r[k]):r[k])??'').replace(/"/g,'""')+'"').join(','))].join('\n'),'text/csv')};
$('wipe').onclick=()=>{if(confirm('¿Borrar todo el historial?')){store=[];persist();renderData()}};
$('ics').onclick=()=>{const d=ymd(new Date()).replace(/-/g,'');
 const ev=['060000','120000','180000','210000'].map(h=>`BEGIN:VEVENT\r\nUID:pulso-${h}@pulso432\r\nDTSTAMP:${d}T000000Z\r\nDTSTART:${d}T${h}\r\nDURATION:PT5M\r\nRRULE:FREQ=DAILY\r\nSUMMARY:Medir en Pulso 432\r\nBEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Medir\r\nTRIGGER:PT0S\r\nEND:VALARM\r\nEND:VEVENT`).join('\r\n');
 download('pulso432.ics',`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//pulso432//ES\r\n${ev}\r\nEND:VCALENDAR\r\n`,'text/calendar')};

for(const[r,o]of[['calm','cv'],['before','bv'],['after','av']])$(r).oninput=e=>$(o).textContent=e.target.value;
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{document.querySelectorAll('nav button,section').forEach(e=>e.classList.remove('on'));b.classList.add('on');$(b.dataset.t).classList.add('on');if(b.dataset.t==='hoy')loadKp()});
const AREAS={
 'Salud':'Anota cómo dormiste y si hay un síntoma que se repite. Si lo hay, tu acción es pedir cita médica.',
 'Dinero':'Registra los gastos de hoy y elige uno para reducir o una cuenta para poner al día.',
 'Emociones':'Nombra la emoción, qué la disparó y con quién puedes hablarla.',
 'Relaciones':'Escribe o llama a una persona. Pregunta cómo está y escucha.',
 'Espíritu':'Diez minutos de silencio, oración o contemplación, según tu creencia. Anota tres gratitudes.',
 'Suerte':'Abre una oportunidad: contacta a alguien nuevo, cambia una rutina o haz la propuesta que has aplazado.'};
let area='';
for(const a in AREAS){const b=document.createElement('button');b.className='sec';b.textContent=a;b.onclick=()=>{area=a;$('pr').hidden=false;$('prT').textContent=a;$('prX').textContent=AREAS[a];$('prS').textContent=''};$('areas').append(b)}
$('guardaP').onclick=()=>{const n=$('nota').value.trim();if(!n)return;store.push({type:'práctica',ts:new Date().toISOString(),num:dayNum(),kp:kpNow,area,nota:n});persist();$('nota').value='';$('prS').textContent='Guardado';renderData()};
$('resp').onclick=()=>{$('resp').disabled=true;let s=0;const step=()=>{if(s>=180){clearInterval(iv);$('br').textContent='Listo';$('resp').disabled=false;return}
 const p=s%10;$('br').textContent=p<4?'Inhala':'Exhala';if(p===0||p===4)navigator.vibrate&&navigator.vibrate(120);s++};step();const iv=setInterval(step,1000)};
renderNum();renderData();loadKp();setInterval(()=>{loadKp();renderNum()},15*60*1000);
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

// Flor de la vida
(()=>{const R=30,pts=[];for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)if(Math.abs(a+b)<=2)pts.push([R*(a+b/2),R*b*Math.sqrt(3)/2]);
$('flor').innerHTML=pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="${R}"/>`).join('')+'<circle r="92"/><circle r="97"/>'})();
// Luna (fase media aproximada) y oráculo
(()=>{const P=29.530588853,age=(((Date.now()-Date.UTC(2000,0,6,18,14))/864e5)%P+P)%P,i=Math.floor(age/P*8+.5)%8;
const F=[['🌑','Luna nueva','sembrar una intención'],['🌒','Creciente','dar el primer paso'],['🌓','Cuarto creciente','decidir'],['🌔','Gibosa creciente','perfeccionar'],['🌕','Luna llena','reconocer lo logrado'],['🌖','Gibosa menguante','compartir y agradecer'],['🌗','Cuarto menguante','soltar'],['🌘','Menguante','descansar']][i];
const M={1:'Yo inicio con claridad.',2:'Escucho antes de responder.',3:'Mi palabra crea.',4:'Construyo paso a paso.',5:'Me abro al cambio.',6:'Cuido y me dejo cuidar.',7:'En el silencio comprendo.',8:'Actúo con justicia y medida.',9:'Suelto lo que ya cumplió su ciclo.',11:'Confío y también verifico.',22:'Mi visión toma forma.',33:'Sirvo con alegría.'};
$('luna').textContent=F[0];$('orac').textContent=`${F[1]}: momento simbólico para ${F[2]}. Vibración ${dayNum()}.`;$('mantra').textContent='“'+M[dayNum()]+'”'})();

// Regente y frecuencia simbólica
const REG={1:['Sol',396,'iniciar sin temor'],2:['Luna',417,'escuchar y suavizar'],3:['Júpiter',528,'expresarte'],4:['Urano',432,'ordenar y enraizar'],5:['Mercurio',741,'comunicar el cambio'],6:['Venus',639,'armonizar vínculos'],7:['Neptuno',852,'mirar hacia dentro'],8:['Saturno',432,'enfocar con disciplina'],9:['Marte',963,'cerrar ciclos'],11:['Luna (maestro 11)',852,'afinar la intuición'],22:['Urano (maestro 22)',432,'construir'],33:['Venus (maestro 33)',528,'servir']};
let tono=null;
function personalNum(){const b=$('birth').value;if(!b)return null;const [,m,d]=b.split('-'),t=new Date();return reduce(digits(m+d+t.getFullYear())+digits(t.getMonth()+1)+digits(t.getDate()))}
function renderReg(){const n=dayNum(),p=personalNum(),[pl]=REG[n],[,hz,fin]=REG[p??n];
 $('reg').textContent=`Número ${n} · regente: ${pl}`;$('freq').textContent=hz+' Hz';$('freq').dataset.hz=hz;
 $('freqTxt').textContent=`Para ${fin}. ${p?'Según tu día personal '+p+'.':'Agrega tu fecha de nacimiento para personalizarla.'}`}
function parar(){if(tono){clearTimeout(tono.t);tono.c.close();tono=null}$('sint').textContent='Sintonizar 3 minutos'}
$('sint').onclick=async()=>{if(tono)return parar();const c=new AudioContext();tono={c};await c.resume();const o=c.createOscillator(),g=c.createGain(),t=c.currentTime;
 o.frequency.value=+$('freq').dataset.hz;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.06,t+4);g.gain.setValueAtTime(.06,t+176);g.gain.linearRampToValueAtTime(0,t+180);
 o.connect(g).connect(c.destination);o.start();o.stop(t+180);tono.t=setTimeout(parar,180000);$('sint').textContent='Detener'};
$('birth').addEventListener('change',renderReg);renderReg();setInterval(renderReg,6e4);

// Oráculos: una selección estable por día
(()=>{const hoy=ymd(new Date());const pick=(l,sal)=>{let x=2166136261;for(const c of hoy+sal)x=Math.imul(x^c.charCodeAt(0),16777619)>>>0;return l[x%l.length]};
const T=[['🎒','El Loco','Empieza con curiosidad, mirando dónde pisas.'],['🪄','El Mago','Ya tienes herramientas: usa una.'],['🌙','La Sacerdotisa','Escucha antes de hablar.'],['🌾','La Emperatriz','Cuida lo que quieres ver crecer.'],['🏛','El Emperador','Pon orden y límites claros.'],['📜','El Sumo Sacerdote','Busca consejo en quien sabe.'],['💞','Los Enamorados','Elige según tus valores.'],['🛞','El Carro','Dirige tu energía a una meta.'],['🦁','La Fuerza','La calma también es fuerza.'],['🏮','El Ermitaño','Date un rato de silencio.'],['🎡','La Rueda','Todo cambia; adáptate.'],['⚖️','La Justicia','Decide con equidad y datos.'],['🙃','El Colgado','Mira el asunto desde otro lado.'],['🍂','La Muerte','Cierra un ciclo para abrir otro. No anuncia muerte.'],['🏺','La Templanza','Mezcla paciencia y medida.'],['⛓','El Diablo','Identifica un hábito que te ata.'],['⚡','La Torre','Lo frágil pide reconstrucción.'],['⭐','La Estrella','Conserva la esperanza y actúa.'],['🌘','La Luna','No decidas solo por suposiciones.'],['☀️','El Sol','Comparte lo que va bien.'],['📯','El Juicio','Atiende lo que llevas aplazando.'],['🌍','El Mundo','Reconoce lo que ya completaste.']];
const V=[['Jehová es mi pastor; nada me faltará.','Salmos 23:1'],['Venid á mí todos los que estáis trabajados y cargados, que yo os haré descansar.','Mateo 11:28'],['Todo lo puedo en Cristo que me fortalece.','Filipenses 4:13'],['Fíate de Jehová de todo tu corazón, Y no estribes en tu prudencia.','Proverbios 3:5'],['Todas vuestras cosas sean hechas con caridad.','1 Corintios 16:14']];
const S=[['Kéter','corona','¿Cuál es tu propósito?'],['Jojmá','sabiduría','¿Qué intuyes?'],['Biná','entendimiento','¿Qué necesitas comprender?'],['Jésed','bondad','¿A quién puedes ayudar?'],['Guevurá','rigor','¿Qué límite falta?'],['Tiféret','armonía','¿Qué debes equilibrar?'],['Nétsaj','perseverancia','¿En qué vale insistir?'],['Hod','humildad','¿Qué puedes reconocer?'],['Yesod','fundamento','¿Qué sostiene tu día?'],['Maljut','reino','¿Qué acción concreta harás?']];
const A=[['An','el cielo','mira con amplitud'],['Enlil','el viento','usa tu autoridad con prudencia'],['Enki','las aguas y la sabiduría','resuelve con ingenio'],['Ninhursag','la tierra y la maternidad','cuida y nutre'],['Nanna','la luna','respeta tus ciclos'],['Utu','el sol y la justicia','actúa con claridad'],['Inanna','el amor y la guerra','defiende lo que amas']];
const R=[['ᚠ','Fehu','Administra tus recursos.'],['ᚢ','Uruz','Fortaleza y salud como hábito.'],['ᚨ','Ansuz','Cuida tus palabras.'],['ᚱ','Raidho','Avanza en el camino.'],['ᚷ','Gebo','Dar y recibir.'],['ᛉ','Algiz','Protege tus límites.'],['ᛊ','Sowilo','Claridad y energía.'],['ᛞ','Dagaz','Nuevo amanecer.']];
const v=pick(V,'v'),s=pick(S,'s'),a=pick(A,'a'),r=pick(R,'r');
$('verso').textContent=v[0];$('cita').textContent=v[1];$('sef').textContent=`${s[0]} (${s[1]}). ${s[2]}`;$('anu').textContent=`${a[0]}, ligado a ${a[1]}: ${a[2]}.`;$('runa').textContent=r[0];$('runaTxt').textContent=`${r[1]}. ${r[2]}`;
$('ora').textContent='Padre nuestro que estás en los cielos, santificado sea tu nombre. Venga tu reino. Sea hecha tu voluntad, como en el cielo, así también en la tierra. Danos hoy nuestro pan cotidiano. Y perdónanos nuestras deudas, como también nosotros perdonamos á nuestros deudores. Y no nos metas en tentación, mas líbranos del mal. Amén. (Mateo 6:9-13)';
$('oraB').onclick=()=>$('ora').hidden=!$('ora').hidden;
$('tar').onclick=()=>{const c=pick(T,'t'),n=$('carta');$('tar').disabled=true;n.classList.add('gira');navigator.vibrate&&navigator.vibrate(80);setTimeout(()=>{n.textContent=c[0];const m=document.createElement('small');m.textContent=c[1];n.append(m);n.classList.remove('gira');$('tarTxt').textContent=c[2];$('tar').textContent='Vuelve mañana por otra carta'},350)};
let dias=[];try{dias=JSON.parse(localStorage.getItem(KEY+'r'))||[]}catch(e){}
if(!dias.includes(hoy))dias.push(hoy);try{localStorage.setItem(KEY+'r',JSON.stringify(dias.slice(-400)))}catch(e){}
let n=0,d=new Date();while(dias.includes(ymd(d))){n++;d.setDate(d.getDate()-1)}
$('racha').textContent=`🔥 Racha: ${n} ${n===1?'día':'días'}`})();

// Ángeles: arcángel por día de la semana (asignación de tradición esotérica) y números repetidos
(()=>{const A=[['Miguel','protección','Cuida tus límites con serenidad.'],['Gabriel','mensajes','Di hoy lo que tienes pendiente, con respeto.'],['Samuel','amor y valor','Haz un gesto de afecto.'],['Rafael','sanación','Cuida tu cuerpo y atiende tus citas médicas.'],['Zadquiel','perdón','Suelta un resentimiento.'],['Haniel','armonía','Busca un momento de belleza.'],['Casiel','paciencia','Descansa y ordena.']];
// domingo=Miguel, lunes=Gabriel ... sábado=Casiel
const hoy=(new Date()).getDay(),a=A[hoy];
$('angel').textContent=`Arcángel ${a[0]}: ${a[1]}. ${a[2]}`;
const N={'111':'Atiende el pensamiento que más repites.','222':'Paciencia y equilibrio.','333':'Expresa tu talento.','444':'Apóyate en tus bases.','555':'Se vale cambiar.','666':'Equilibra lo material y lo espiritual.','777':'Reflexiona y aprende.','888':'Administra bien lo que recibes.','999':'Cierra lo pendiente.','1111':'Define una intención.'};
$('na').add(new Option('Elige un número',''));for(const k in N)$('na').add(new Option(k,k));$('na').onchange=e=>$('naTxt').textContent=N[e.target.value]||''})();

// Perfil local y personalización
(()=>{const K=KEY+'p';const get=()=>{try{return JSON.parse(localStorage.getItem(K))||{}}catch(e){return{}}};
const num=s=>{const t=s.normalize('NFD').replace(/[^a-zA-Z]/g,'').toLowerCase();return t?reduce([...t].reduce((a,c)=>a+(c.charCodeAt(0)-97)%9+1,0)):null};
const card=t=>[...document.querySelectorAll('#oraculos .card')].find(c=>c.querySelector('h2')?.textContent.startsWith(t));
function apply(){const p=get();$('pNom').value=p.nom||'';$('pSexo').value=p.sexo||'';$('pFe').value=p.fe||'';$('pInt').value=p.int||'';$('pSin').checked=!!p.sin;$('pOk').checked=!!p.ok;
 const show=(t,v)=>{const c=card(t);if(c)c.hidden=!v};const biblia=!p.fe||p.fe==='cri'||p.fe==='esp';
 show('Palabra',biblia);show('Ángel',biblia||p.fe==='otra');show('Tarot',!p.sin);show('Runa',!p.sin);
 $('saludo').textContent=p.nom?`${p.sexo==='F'?'Bienvenida':p.sexo==='M'?'Bienvenido':'Hola'}, ${p.nom.split(' ')[0]}`:'Tu lectura';
 const b=$('birth').value,l=[];if(b)l.push(`Camino de vida: ${reduce(digits(b))}. ${MEAN[reduce(digits(b))]}`);
 if(p.nom&&num(p.nom))l.push(`Número de tu nombre: ${num(p.nom)}. ${MEAN[num(p.nom)]}`);
 if(p.int)l.push(`Tu intención: ${p.int}. Elige hoy una acción en Practicar.`);
 $('lectura').textContent=l.length?l.join(' '):'Completa tu perfil y tu fecha de nacimiento para verla.'}
$('pSave').onclick=()=>{if(!$('pOk').checked){$('pSt').textContent='Marca la autorización para guardar.';return}
 try{localStorage.setItem(K,JSON.stringify({nom:$('pNom').value.trim(),sexo:$('pSexo').value,fe:$('pFe').value,int:$('pInt').value,sin:$('pSin').checked,ok:true}));$('pSt').textContent='Guardado';apply()}catch(e){$('pSt').textContent='No se pudo guardar'}};
$('pDel').onclick=()=>{try{localStorage.removeItem(K);localStorage.removeItem(KEY+'b')}catch(e){}$('birth').value='';$('pers').textContent='';renderReg();apply();$('pSt').textContent='Perfil borrado'};
$('birth').addEventListener('change',apply);apply()})();

// Compartir: tarjeta del día sin datos personales
function tarjeta(){const c=document.createElement('canvas');c.width=1080;c.height=1350;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,1350);
 g.addColorStop(0,'#3b2a6e');g.addColorStop(1,'#07060f');x.fillStyle=g;x.fillRect(0,0,1080,1350);x.textAlign='center';
 const t=(s,y,f,col)=>{x.font=f;x.fillStyle=col;x.fillText(s,540,y,1000)},n=dayNum();
 t('✦ PULSO 432 ✦',150,'60px Georgia','#f3d98b');t('Mi vibración de hoy',300,'48px system-ui','#fff');t(String(n),730,'bold 400px Georgia','#f3d98b');
 t('Regente: '+REG[n][0],880,'56px Georgia','#fff');t(MEAN[n],970,'40px system-ui','#cfd6ff');t('¿Cuál es la tuya?',1150,'56px Georgia','#f3d98b');t('Contenido de entretenimiento',1270,'30px system-ui','#97a1bd');
 return new Promise(r=>c.toBlob(r,'image/png'))}
let imagen=null;tarjeta().then(b=>imagen=b);
$('share').onclick=async()=>{let code='';try{code=localStorage.getItem(KEY+'code')||''}catch(e){}
 const url=new URL(code?'index.html?ref='+code:'inicio.html',location.href).href,text='Mi vibración de hoy en Pulso 432. ¿Cuál es la tuya?'+(code?' (Enlace de referido: recibo comisión si compras.)':'')+' '+url;
 const file=imagen&&new File([imagen],'mi-vibracion.png',{type:'image/png'});
 try{if(file&&navigator.canShare?.({files:[file]}))await navigator.share({files:[file],text});else if(navigator.share)await navigator.share({text});else location.href='https://wa.me/?text='+encodeURIComponent(text)}catch(e){}};

// Números simbólicos del día. No cambian la probabilidad de ganar ningún sorteo.
(()=>{const hash=s=>{let x=2166136261;for(const c of s)x=Math.imul(x^c.charCodeAt(0),16777619)>>>0;return x};
const SIG=[['Capricornio',19],['Acuario',18],['Piscis',20],['Aries',19],['Tauro',20],['Géminis',20],['Cáncer',22],['Leo',22],['Virgo',22],['Libra',22],['Escorpio',21],['Sagitario',21],['Capricornio',31]];
const card=document.createElement('div');card.className='card';
card.innerHTML='<h2>🔢 Mis números simbólicos</h2><div id="nums"></div><button>Generar</button><div class="mut">Juego simbólico: no predicen resultados ni mejoran tu suerte. Probabilidad de acertar en orden: 2 cifras 1 en 100; 3 cifras 1 en 1.000; 4 cifras 1 en 10.000. Solo adultos; no apuestes dinero que necesites.</div>';
$('oraculos').prepend(card);
card.querySelector('button').onclick=()=>{const hoy=ymd(new Date()),b=$('birth').value,out=$('nums');if(!b){out.textContent='Agrega tu fecha de nacimiento en la pestaña Hoy.';return}
 const [,m,d]=b.split('-').map(Number),signo=SIG[d>SIG[m-1][1]?m:m-1][0],P=29.530588853,fase=Math.floor(((((Date.now()-Date.UTC(2000,0,6,18,14))/864e5)%P+P)%P)/P*8+.5)%8;
 const lunas=['nueva','creciente','cuarto creciente','gibosa creciente','llena','gibosa menguante','cuarto menguante','menguante'],carta=hash(hoy+'t')%22,camino=reduce(digits(b));
 const semilla=[hoy,b,signo,dayNum(),camino,fase,carta].join('|');out.textContent='';
 for(const n of[2,3,4]){const p=document.createElement('div');p.className='big';p.textContent=String(hash(semilla+n)%10**n).padStart(n,'0');out.append(p)}
 const f=document.createElement('p');f.textContent=`Ingredientes: fecha, día ${dayNum()}, camino ${camino}, ${signo}, luna ${lunas[fase]} y arcano ${carta}.`;out.append(f)}})();

// Palabra del día según el número (correspondencia propia de la app). Texto: Reina-Valera 1909.
(()=>{const B={
1:['Josué 1:9','Mira que te mando que te esfuerces y seas valiente: no temas ni desmayes, porque Jehová tu Dios será contigo en donde quiera que fueres.',27,'Dame valor para comenzar y humildad para aprender.'],
2:['Salmos 133:1','¡Mirad cuán bueno y cuán delicioso es habitar los hermanos igualmente en uno!',133,'Ayúdame a escuchar y a buscar la paz.'],
3:['Salmos 150:6','Todo lo que respira alabe á JAH. Aleluya.',150,'Que mis palabras hoy animen y agradezcan.'],
4:['Salmos 127:1','Si Jehová no edificare la casa, en vano trabajan los que la edifican.',127,'Bendice mi trabajo y dame constancia.'],
5:['Salmos 121:8','Jehová guardará tu salida y tu entrada, desde ahora y para siempre.',121,'Acompáñame en los cambios y dame serenidad.'],
6:['1 Corintios 13:4','La caridad es sufrida, es benigna; la caridad no tiene envidia.',128,'Enséñame a cuidar con paciencia a los míos.'],
7:['Salmos 46:10','Estad quietos, y conoced que yo soy Dios.',46,'Aquieta mi mente y dame entendimiento.'],
8:['Proverbios 16:3','Encomienda á Jehová tus obras, y tus pensamientos serán afirmados.',112,'Que administre con justicia y generosidad.'],
9:['Salmos 30:5','Por la tarde durará el lloro, y á la mañana vendrá la alegría.',30,'Ayúdame a soltar lo que terminó y a esperar con confianza.'],
11:['Salmos 119:105','Lámpara es á mis pies tu palabra, y lumbrera á mi camino.',119,'Ilumina mi discernimiento.'],
22:['Salmos 90:17','Y ordena en nosotros la obra de nuestras manos.',90,'Que lo que construya sirva a otros.'],
33:['Salmos 100:2','Servid á Jehová con alegría.',100,'Dame un corazón dispuesto a servir.']};
const S23='Jehová es mi pastor; nada me faltará. En lugares de delicados pastos me hará yacer: junto á aguas de reposo me pastoreará. Confortará mi alma; guiárame por sendas de justicia por amor de su nombre. Aunque ande en valle de sombra de muerte, no temeré mal alguno; porque tú estarás conmigo: tu vara y tu cayado me infundirán aliento. Aderezarás mesa delante de mí, en presencia de mis angustiadores: ungiste mi cabeza con aceite: mi copa está rebosando. Ciertamente el bien y la misericordia me seguirán todos los días de mi vida: y en la casa de Jehová moraré por largos días.';
const card=[...document.querySelectorAll('#oraculos .card')].find(c=>c.querySelector('h2')?.textContent.startsWith('Palabra'));
const extra=document.createElement('div');card.append(extra);
function render(){const n=personalNum()??dayNum(),[cita,texto,salmo,pide]=B[n],noche=new Date().getHours()>=19||new Date().getHours()<5;
 $('verso').textContent=texto;$('cita').textContent=`${cita} · vibración ${n} · Salmo sugerido para leer: ${salmo}`;
 extra.innerHTML='';const add=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;extra.append(e);return e};
 add('p',`Oración del día: Señor, ${pide[0].toLowerCase()+pide.slice(1)} Amén.`);
 if(noche)add('p','Para dormir: «En paz me acostaré, y asimismo dormiré; porque solo tú, Jehová, me harás estar confiado.» (Salmos 4:8)');
 const s=add('p',S23+' (Salmo 23)');s.hidden=true;const b=add('button','Leer el Salmo 23');b.className='sec';b.onclick=()=>s.hidden=!s.hidden;
 if(window.speechSynthesis){const o=add('button','🔊 Escuchar');o.onclick=()=>{if(speechSynthesis.speaking){speechSynthesis.cancel();return}
   const u=new SpeechSynthesisUtterance([texto,pide,s.hidden?'':S23].join(' ').replace(/á/g,'a'));u.lang='es-CO';u.rate=.85;speechSynthesis.speak(u)}}}
$('birth').addEventListener('change',render);render()})();
