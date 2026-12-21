/* Cyprus VAT figures: Manager's signed GL categories + explicit tax-side markers.
 * Source contract: PostReportTransformationFigures.cs, upstream commit 8556e79d.
 */
const CY_VAT = (() => {
  const templates = typeof TAX_CODE_TEMPLATES !== 'undefined' ? TAX_CODE_TEMPLATES : require('./tax-codes.js');
  const SALES='211bb6c2-9ca7-4cda-a099-99bcde19a173', PURCHASES='89c4e9b6-f555-4243-8432-680a1cc97a61', NEG='0b3fe333-755b-42c0-b921-2835e39e50f0';
  const fields=['ReportingCategory','ReportingCategoryReversed','TaxAmountReportingCategory','TaxAmountReversedReportingCategory'];
  const lower = s => s[0].toLowerCase()+s.slice(1);
  const guid = x => String(x||'').toLowerCase();
  const items=templates.map(t=>{
    const row={Name:t.Name,Column1:[t.ReportingCategory,SALES,NEG],Column2:[t.ReportingCategory,PURCHASES]};
    if(t.ReverseCharged){
      // Original positive VAT posting and opposite negative posting; do not filter by IsSale,
      // because IsSale has exceptions for purchase tax transactions.
      row.Column3=[t.TaxAmountReportingCategory];
      row.Column4=[t.TaxAmountReversedReportingCategory,NEG];
    }else if(t.Rate){
      row.Column3=[t.TaxAmountReportingCategory,PURCHASES];
      row.Column4=[t.TaxAmountReportingCategory,SALES,NEG];
    }
    return row;
  });
  const report={id:'bdbcd383-7007-4f20-9b4e-9ef7c25260fe',name:'VAT Calculation Worksheet',columns:4,items};
  const labels={'1':'VAT due on outputs','2':'VAT due on EU goods acquisitions','3':'Total VAT due','4':'Deductible input VAT','5':'VAT payable / refundable','6':'Total outputs excluding VAT','7':'Total inputs excluding VAT','8A':'EU goods supplies','8B':'EU services supplied','9':'Zero-rated outputs (excluding 8A)','10':'Eligible outside-scope outputs','11A':'EU goods acquisitions','11B':'EU services received'};
  const order=['1','2','3','4','5','6','7','8A','8B','9','10','11A','11B'];
  function diagnose(t,existing){
    const same=existing.filter(e=>e.item?.name===t.Name);
    const aliases=existing.filter(e=>e.item?.name!==t.Name && String(e.item?.name||'').trim().toLowerCase()===t.Name.toLowerCase());
    const own=fields.map(f=>guid(t[f])).filter(Boolean);
    const collisions=existing.filter(e=>e.item?.name!==t.Name && [...fields.map(f=>e.item?.[lower(f)]),...(e.item?.components||[]).flatMap(c=>[c.componentTaxAmountReportingCategory,c.componentTaxAmountReversedReportingCategory])].some(v=>own.includes(guid(v))));
    if(same.length>1||aliases.length||collisions.length)return {state:'blocked',reason:'Duplicate/variant name or category collision'};
    if(!same.length)return {state:'missing'};
    const e=same[0],v=e.item;
    if(Number(v.taxRate??0)!==t.TaxRate||Number(v.rate??0)!==t.Rate||Boolean(v.reverseCharged)!==t.ReverseCharged||Number(v.type??0)!==0||(v.components||[]).length)
      return {state:'blocked',reason:'Rate, rate type or reverse-charge setting differs; review manually',existing:e};
    return {state:fields.every(f=>guid(v[lower(f)])===guid(t[f]))?'ok':'update',existing:e};
  }
  function parse(data){
    if(!Array.isArray(data?.rows)||data.rows.length!==items.length)throw Error('Unexpected figures response / number of rows');
    return items.map((item,i)=>{
      const row=data.rows[i];
      if(row.name!==item.Name||!Array.isArray(row.cells)||row.cells.length!==4)throw Error('Unexpected API row: '+item.Name);
      const values=[1,2,3,4].map((j)=>{
        if(!item['Column'+j])return 0;
        const n=row.cells[j-1]?.number;
        if(typeof n!=='number'||!Number.isFinite(n))throw Error('Missing numeric API cell: '+item.Name+' #'+j);
        return n;
      });
      return {name:item.Name,sales:values[0],purchases:values[1],input:values[2],output:values[3],links:row.cells.map(c=>c?.drillDownUrl||'')};
    });
  }
  const round=(n,d=2)=>{const a=Math.abs(n)*10**d;return Math.sign(n)*Math.round(a+1e-8)/10**d;};
  function calculate(rows,{disallowed=0,outsideSales=false,outsidePurchases=false}={}){
    const m=Object.fromEntries(rows.map(r=>[r.name,r]));
    const b=Object.fromEntries(order.map(k=>[k,0])), errors=[], warnings=[];
    if(rows.length!==templates.length||templates.some(t=>!m[t.Name])||rows.some(r=>['sales','purchases','input','output'].some(k=>!Number.isFinite(r[k]))))throw Error('Incomplete or invalid figures');
    for(const t of templates){
      const r=m[t.Name];
      if(t.ReverseCharged){
        if(Math.abs(r.sales)>0.005)errors.push(t.Name+': sales recorded with a purchase-only code.');
        if(Math.abs(r.input-r.output)>0.011)errors.push(t.Name+': reverse-charge VAT postings do not balance.');
        const goods=t.Name==='EU Goods Purchase';
        b[goods?'2':'1']+=r.output;b['4']+=r.input;b['7']+=r.purchases;
        b[goods?'11A':'11B']+=r.purchases;
        if(!goods)b['6']+=r.purchases;
      }else if(t.Name==='EU Goods Sales'||t.Name==='EU Services Sales'){
        if(Math.abs(r.purchases)>0.005)errors.push(t.Name+': purchases recorded with a sales-only code.');
        b['6']+=r.sales;b[t.Name==='EU Goods Sales'?'8A':'8B']+=r.sales;
      }else if(t.Name==='OUT-SCOPE-0%'){
        if(Math.abs(r.sales)>0.005&&!outsideSales)errors.push('Confirm OUT-SCOPE sales qualify for box 10 (otherwise recode/reconcile).');
        if(Math.abs(r.purchases)>0.005&&!outsidePurchases)errors.push('Confirm OUT-SCOPE purchases are reportable business inputs (otherwise recode/reconcile).');
        if(outsideSales){b['6']+=r.sales;b['10']+=r.sales;}
        if(outsidePurchases)b['7']+=r.purchases;
      }else{
        b['1']+=r.output;b['4']+=r.input;b['6']+=r.sales;b['7']+=r.purchases;
        if(t.Name==='VAT 0%')b['9']+=r.sales;
      }
    }
    const grossInput=round(b['4']);
    if(!Number.isFinite(disallowed)||disallowed<0||disallowed>Math.max(0,grossInput))errors.push('Non-deductible VAT must be between zero and positive gross input VAT; review negative adjustments separately.');
    else b['4']-=disallowed;
    b['1']=round(b['1']);b['2']=round(b['2']);b['4']=round(b['4']);
    b['3']=round(b['1']+b['2']);b['5']=round(b['3']-b['4']);
    for(const k of order.slice(5))if(b[k]<0)errors.push('Box '+k+' is negative; review credit notes/corrections before filing.');
    const raw={...b};
    for(const k of order.slice(5))b[k]=round(b[k],0);
    for(const [total,parts] of [['6',['8A','8B','9','10','11B']],['7',['11A','11B']]]){
      const sum=parts.reduce((s,k)=>s+b[k],0);
      if(b[total]<sum)errors.push('Box '+total+' is less than included boxes after rounding; reconcile manually.');
    }
    if(disallowed)warnings.push('Box 4 adjustment is worksheet-only; reconcile the ledger separately.');
    return {boxes:b,raw,grossInput,errors,warnings};
  }
  function period(year,endMonth){ // endMonth 1..12, quarter ending in that month
    if(!Number.isInteger(year)||year<1900||year>9999||!Number.isInteger(endMonth)||endMonth<1||endMonth>12)throw Error('Invalid period');
    const fmt=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    return {from:fmt(new Date(year,endMonth-3,1)),to:fmt(new Date(year,endMonth,0))};
  }
  return {templates,fields,lower,report,labels,order,diagnose,parse,calculate,period,round};
})();
const REPORTS=[CY_VAT.report];
if(typeof module!=='undefined')module.exports=CY_VAT;
