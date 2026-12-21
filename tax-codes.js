'use strict';
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const status=(s,error=false)=>{$('status').textContent=s;$('status').className=error?'error':'';};
const endpoint='/extensions/cy/vat-calculation-worksheet.html';
function bridge(type,extra={}){
  return new Promise((resolve,reject)=>{
    if(window.parent===window)return reject(Error('Open the installed report inside Manager Reports.'));
    const requestId=crypto.randomUUID();
    let timeout;
    const cleanup=()=>{clearTimeout(timeout);window.removeEventListener('message',onMessage);};
    const onMessage=e=>{
      if(e.source!==window.parent||e.data?.requestId!==requestId||e.data.type!==(type==='api-request'?'api-response':'page-response'))return;
      cleanup();resolve(e.data);
    };
    window.addEventListener('message',onMessage);
    timeout=setTimeout(()=>{cleanup();reject(Error('Manager proxy timeout; verify the installed version and permissions.'));},type==='page-request'?2000:45000);
    window.parent.postMessage({type,requestId,...extra},'*');
  });
}
async function request(path,method='GET',params={},body,proxied=false){
  if(proxied){
    const r=await bridge('api-request',{path,method,params,body});
    if(!(r.status>=200&&r.status<300))throw Error('Manager API '+r.status+': '+(r.error||'request failed'));
    return r.body;
  }
  const url=new URL(path,location.origin);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
  const r=await fetch(url,{method,credentials:'same-origin',headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  if(!r.ok)throw Error('Manager API '+r.status);
  if(r.status===204)return null;
  const txt=await r.text();return txt?(r.headers.get('content-type')?.includes('json')?JSON.parse(txt):txt):null;
}
async function batch(path,params,proxied=false){
  const all=[];let skip=0;
  while(skip<100000){
    const r=await request(path,'GET',{...params,skip,pageSize:100},undefined,proxied);
    if(!Array.isArray(r?.items)||r.items.some(e=>!e.key||!e.item))throw Error('Unexpected batch response: '+path);
    all.push(...r.items);if(r.items.length<100)return all;skip+=r.items.length;
  }
  throw Error('Too many records; review pagination.');
}
function checkCodes(existing){return CY_VAT.templates.map(t=>({t,...CY_VAT.diagnose(t,existing)}));}
if($('business')){
  const select=$('business'),refresh=$('refresh'),install=$('install'),out=$('setupOutput');
  let busy=false;
  async function load(){
    const business=select.value;if(!business)return;
    busy=true;select.disabled=refresh.disabled=install.disabled=true;out.textContent='Loading…';
    try{
      const data=await batch('/api4/tax-code-batch',{business});
      const ext=await batch('/api4/extension-batch',{business});
      const checks=checkCodes(data);
      const installed=ext.some(e=>e.item.endpoint===endpoint&&e.item.placement==='reports');
      out.innerHTML='<div class="scroll"><table><thead><tr><th>Tax code</th><th>Rate</th><th>Status</th><th>Action</th></tr></thead><tbody>'+checks.map((c,i)=>'<tr><td>'+esc(c.t.Name)+'</td><td>'+c.t.Rate+'%'+(c.t.ReverseCharged?' RC':'')+'</td><td>'+esc(c.state+(c.reason?' — '+c.reason:''))+'</td><td>'+(['missing','update'].includes(c.state)?'<button data-idx="'+i+'">'+(c.state==='missing'?'Create':'Link categories')+'</button>':'—')+'</td></tr>').join('')+'</tbody></table></div>';
      const extra=data.filter(e=>!CY_VAT.templates.some(t=>t.Name===e.item.name));
      if(extra.length)out.insertAdjacentHTML('beforeend','<p class="error">Other codes are not included: '+extra.map(e=>esc(e.item.name)).join(', ')+'. Reconcile before filing.</p>');
      for(const b of out.querySelectorAll('button[data-idx]'))b.onclick=async()=>{
        if(busy)return;
        const t=checks[+b.dataset.idx].t;
        if(!confirm('Apply '+t.Name+' to '+business+'? Existing reporting categories may be replaced; back up first.'))return;
        busy=true;select.disabled=refresh.disabled=install.disabled=true;for(const x of out.querySelectorAll('button'))x.disabled=true;
        try{
          const latest=await batch('/api4/tax-code-batch',{business});
          const d=CY_VAT.diagnose(t,latest);
          if(d.state==='missing')await request('/api4/tax-code','POST',{}, {Business:business,Value:t});
          else if(d.state==='update'){
            const updated={...d.existing.item};for(const f of CY_VAT.fields)updated[CY_VAT.lower(f)]=t[f]||null;
            await request('/api4/tax-code','PUT',{}, {Business:business,Key:d.existing.key,Value:updated});
          }else if(d.state!=='ok')throw Error('Configuration changed; review again.');
          await load();
        }catch(e){status(e.message,true);busy=false;select.disabled=refresh.disabled=false;}
      };
      install.textContent=installed?'Report already installed':'Install report';
      install.disabled=installed||checks.some(c=>c.state!=='ok');
      status(checks.every(c=>c.state==='ok')?'All nine tax codes linked.':'Resolve all nine tax-code statuses before installing.');
    }catch(e){status(e.message,true);out.textContent='Could not load configuration.';}
    finally{busy=false;select.disabled=refresh.disabled=false;}
  }
  refresh.onclick=load;select.onchange=()=>{out.textContent='';install.disabled=true;refresh.disabled=!select.value;if(select.value)load();};
  install.onclick=async()=>{
    if(busy||!select.value)return;const business=select.value;
    if(!confirm('Install Cyprus VAT report for '+business+'?'))return;
    busy=true;select.disabled=refresh.disabled=install.disabled=true;
    try{
      const current=await batch('/api4/tax-code-batch',{business});
      if(checkCodes(current).some(c=>c.state!=='ok'))throw Error('Tax code configuration is not ready.');
      const ext=await batch('/api4/extension-batch',{business});
      if(!ext.some(e=>e.item.endpoint===endpoint&&e.item.placement==='reports'))await request('/api4/extension','POST',{}, {Business:business,Value:{Name:'Cyprus VAT Calculation Worksheet',Source:0,Endpoint:endpoint,Placement:'reports'}});
      await load();
    }catch(e){status(e.message,true);busy=false;select.disabled=refresh.disabled=false;}
  };
  (async()=>{try{const d=await request('/api4/businesses');if(!Array.isArray(d?.businesses))throw Error('Invalid business list');select.innerHTML='<option value="">Select a business</option>'+d.businesses.map(b=>b.name).sort().map(n=>'<option value="'+esc(n)+'">'+esc(n)+'</option>').join('');}catch(e){status(e.message,true);select.innerHTML='<option value="">Unavailable</option>';}})();
}
if($('reportControls')){
  const form=$('reportControls'),out=$('reportOutput'),review=$('review');let snapshot=null;
  const now=new Date(),prev=new Date(now.getFullYear(),now.getMonth(),0);
  $('year').value=prev.getFullYear();
  $('month').innerHTML=Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'">'+new Date(2026,i,1).toLocaleString('en',{month:'long'})+'</option>').join('');
  $('month').value=prev.getMonth()+1;
  const defaultPeriod=CY_VAT.period(prev.getFullYear(),prev.getMonth()+1);
  $('from').value=defaultPeriod.from;$('to').value=defaultPeriod.to;
  function reset(){snapshot=null;out.textContent='';review.hidden=true;$('reconciled').checked=false;}
  form.onchange=()=>{const custom=$('mode').value==='custom';for(const el of form.querySelectorAll('.quarter'))el.hidden=custom;for(const el of form.querySelectorAll('.custom'))el.hidden=!custom;reset();};
  function download(name,csv){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
  function render(){
    if(!snapshot)return;
    const {rows,period,basis,extra,business}=snapshot;
    const r=CY_VAT.calculate(rows,{disallowed:$('disallowed').valueAsNumber,outsideSales:$('outsideSales').checked,outsidePurchases:$('outsidePurchases').checked});
    const money=(n,d=2)=>n.toLocaleString('en-IE',{minimumFractionDigits:d,maximumFractionDigits:d});
    const amount=(row,i,k)=>{const u=row.links[i];return u&&u.startsWith('/')&&!u.startsWith('//')?'<a target="_blank" rel="noopener" href="'+esc(u)+'">'+money(row[k])+'</a>':money(row[k]);};
    const blocked=r.errors.length||!$('reconciled').checked;
    out.innerHTML='<h2>Draft VAT return — '+esc(business)+'</h2><p>'+esc(period.from)+' → '+esc(period.to)+' · '+(basis===0?'Accrual':'Cash')+' · EUR assumed</p>'+
      '<p>Gross input VAT before adjustments: €'+money(r.grossInput)+'</p>'+
      (extra.length?'<p class="error">Unmapped codes: '+extra.map(esc).join(', ')+'</p>':'')+
      r.errors.map(s=>'<p class="error">'+esc(s)+'</p>').join('')+r.warnings.map(s=>'<p>'+esc(s)+'</p>').join('')+
      '<table><thead><tr><th>Box</th><th>Description</th><th class="num">EUR (unrounded net values)</th><th class="num">TFA amount</th></tr></thead><tbody>'+
      CY_VAT.order.map(k=>'<tr class="'+(['3','5'].includes(k)?'total':'')+'"><td>'+k+'</td><td>'+esc(CY_VAT.labels[k])+'</td><td class="num">'+money(r.raw[k])+'</td><td class="num">'+money(r.boxes[k],CY_VAT.order.indexOf(k)<5?2:0)+'</td></tr>').join('')+
      '</tbody></table><div class="report-actions"><button id="print" '+(blocked?'disabled':'')+'>Print reviewed draft</button><button id="csv" '+(blocked?'disabled':'')+'>Download CSV</button></div><h2>Tax code reconciliation</h2><div class="scroll"><table><thead><tr><th>Code</th><th class="num">Net sales</th><th class="num">Net purchases</th><th class="num">Input VAT</th><th class="num">Output VAT</th></tr></thead><tbody>'+
      rows.map(row=>'<tr><td>'+esc(row.name)+'</td>'+['sales','purchases','input','output'].map((k,i)=>'<td class="num">'+amount(row,i,k)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
    $('print').onclick=()=>window.print();
    $('csv').onclick=()=>download('CY-VAT-'+period.from+'-'+period.to+'.csv','Box,Description,Amount EUR\r\n'+CY_VAT.order.map(k=>k+',"'+CY_VAT.labels[k]+'",'+r.boxes[k].toFixed(CY_VAT.order.indexOf(k)<5?2:0)).join('\r\n'));
  }
  review.oninput=e=>{if(e.target.id!=='reconciled')$('reconciled').checked=false;render();};
  form.onsubmit=async e=>{
    e.preventDefault();reset();let period;
    const controls=[...form.elements];controls.forEach(x=>x.disabled=true);
    try{
      period=$('mode').value==='custom'?{from:$('from').value,to:$('to').value}:CY_VAT.period(+$('year').value,+$('month').value);
      if(!period.from||!period.to||period.from>period.to)throw Error('Invalid date range.');
      const basis=+$('basis').value;
      status('Checking tax codes and reading Manager figures…');
      const codes=await batch('/api4/tax-code-batch',{},true);
      const bad=checkCodes(codes).filter(c=>c.state!=='ok');
      if(bad.length)throw Error('Configure tax codes first: '+bad.map(c=>c.t.Name+' ('+c.state+')').join(', '));
      const data=await request('/api4/report-transformation-figures','POST',{}, {FromDate:period.from,ToDate:period.to,AccountingMethod:basis,Columns:CY_VAT.report.columns,Items:CY_VAT.report.items},true);
      let business='Current Manager business';
      try{const p=await bridge('page-request');business=p?.body?.query?.business||business;}catch{}
      snapshot={rows:CY_VAT.parse(data),period,basis,business,extra:codes.filter(e=>!CY_VAT.templates.some(t=>t.Name===e.item.name)).map(e=>e.item.name)};
      $('disallowed').value=0;$('outsideSales').checked=$('outsidePurchases').checked=false;
      review.hidden=false;status('Figures retrieved. Reconcile and review before exporting.');render();
    }catch(err){reset();status(err.message,true);}
    finally{controls.forEach(x=>x.disabled=false);}
  };
}
