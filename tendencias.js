document.getElementById('v').onclick=async()=>{const o=document.getElementById('o');
const r=await fetch('api/research',{headers:{'X-Admin-Token':document.getElementById('t').value}});
if(!r.ok){o.textContent='No autorizado';return}const d=await r.json();o.textContent=d.length?'':'Aún no hay grupos de 10 personas.';
const tb=document.createElement('table');const row=(v,tag)=>{const tr=tb.insertRow();for(const c of v){const e=document.createElement(tag||'td');e.textContent=c??'–';tr.append(e)}};
if(d.length){row(['Factor','Valor','Personas','Calma','Vibración','Hz'],'th');for(const g of d)row([g.dimension,g.valor,g.personas,g.calma,g.vibracion,g.hz]);o.append(tb)}};
