/* The compact strip uses the same stop / dwell semantics as the detailed chart. */
const Folio=(()=>{
 const time=s=>s==null?'':Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
 function parameters(r){
  const m=stills[r.id]||{};
  const grinder=(m.grinder||'').replace(/幻刺pro/ig,'幻刺Pro');
  const grind=m.grind!=null&&m.grind!==''?String(m.grind):'';
  const setting=grind?(grinder?grinder+(/\d$/.test(grinder)?' · 刻度':''):'研磨度')+grind:grinder;
  const temp=r.summary?.includes('变温')?'变温':m.temperature_c!=null&&m.temperature_c!==''?String(m.temperature_c).replace(/\.0+$/,'')+'℃':'';
  const ratios=[['粉水',m.ratio],['粉液',m.yield_ratio],['粉冰',m.ice_ratio]]
   .filter(([,v])=>v).map(([k,v])=>k+'='+String(v).replace(/\s*[:：]\s*/g,':'));
  return [m.dripper,setting,temp,...ratios].filter(Boolean);
 }
 function plan(r,index=false){
  const info=stills[r.id],stages=info?.stages||[];
  if(!stages.length)return '<span class="no-strip">未记录分段</span>';
  const parts=stages.map((s,i)=>{
   const a=s.start_seconds;
   const stop=s.pour_end_seconds??(a!=null&&s.pour_seconds!=null?a+s.pour_seconds:null);
   const b=s.end_seconds??(stop!=null&&s.wait_seconds!=null?stop+s.wait_seconds:(stages[i+1]?.start_seconds??(i===stages.length-1?info.total:null)));
   const duration=a!=null&&b!=null&&b>a?b-a:null;
   const pour=duration&&stop!=null?Math.min(1,Math.max(0,(stop-a)/duration)):null;
   const amount=s.mass==null?'':s.mass+'g';
   const ratio=String(s.ratio||'').match(/^1\s*[:：]\s*(\d+(?:\.\d+)?)$/)?.[1]||'';
   return {a,b,stop,duration,pour,amount,ratio};
  });
  const timed=parts.filter(p=>p.duration);
  const mean=timed.length?timed.reduce((n,p)=>n+p.duration,0)/timed.length:1;
  const label=parts.map((p,i)=>[`第${i+1}段`,index?(p.ratio?(stages[i].yield?'粉液比 1 : ':'粉水比 1 : ')+p.ratio:''):(p.amount?(stages[i].yield?'出液量 ':'注水量 ')+p.amount:''),[time(p.a),p.stop!==p.b?time(p.stop):'',time(p.b)].filter(Boolean).join(' — ')].filter(Boolean).join(' ')).join('，');
  // Measure space between the middles of pours, not between stage starts.
  // The strip keeps the recorded timing even if a label needs the upper row.
  const ratios=index&&parts.some(p=>p.ratio);
  const total=parts.reduce((sum,p)=>sum+(p.duration||mean),0);
  let passed=0,previous=null,spacing=1;
  for(const p of parts){
   p.share=p.duration||mean;
   const center=passed+p.share*(p.pour??1)/2;
   p.print=ratios?(p.ratio?'1:'+p.ratio:'—'):'';
   const width=p.print.length*.54;
   if(previous)spacing=Math.max(spacing,((width+previous.width)/2+.28)*total/Math.max(center-previous.center,.01));
   previous={center,width};passed+=p.share;
  }
  const strip=parts.map(p=>`<span class="pour-section" style="--share:${p.share};--pour:${(p.pour??1)*100}%">
   ${index?'':`<b>${esc(p.amount)||'&nbsp;'}</b>`}
   <i class="pour-track ${p.pour==null?'undated':''}"><i>${p.print?`<span class="stage-ratio" aria-hidden="true">${p.print}</span>`:''}</i></i>
   ${index?'':`<small>${time(p.a)||'&nbsp;'}</small>`}
  </span>`).join('');
  const end=time(parts.at(-1).b);
  const metrics=index?` style="--span-cost:${spacing.toFixed(2)};--clock:${end?36:0}px"`:'';
  return `<div class="pour-strip${parts.some(p=>p.a!=null||p.b!=null)?'':' no-clock'}" role="img"${metrics} title="${esc(label)}" aria-label="${esc(label)}">${strip}${end?`<small class="last-time">${end}</small>`:''}</div>`;
 }
 
function swatch(f){
  const rgb=f.hex.slice(1).match(/../g).map(v=>parseInt(v,16));
  const text=rgb[0]*.299+rgb[1]*.587+rgb[2]*.114>150?'#241919':'#fff9ef';
  return `background:${f.hex};color:${text}`;
 }
 function print(r,n){
  const beans=page==='beans',c=coffee(r);
  const path=beans?packages[r.id]:stills[r.id]?.photos?.[0];
  const tilt=(r.id%3)-1;
  const fills=n.colors.length?n.colors.map(f=>f.hex):['#d6c7ac','#a38765','#75634f'];
  const bands=fills.map(color=>`<i style="background:${color}"></i>`).join('');
  const alt=beans?'包装或豆卡':'冲煮照片';
  const inside=path?`<img src="${esc((manifest.media_base||'./')+path)}" alt="${alt}" draggable="false" decoding="async">`:
   `<span class="stock-label" role="img" aria-label="文字卡片">
    <span class="stock-stripe">${bands}</span>
    <small>${esc(beans?number(r):'POUR OVER')}</small>
    <strong>${esc(val(c.roaster)||'Coffee')}</strong>
    <em>${esc(val(c.country)||val(c.region)||'')}</em>
    <span class="stock-rule"></span>
    <span>${esc([val(c.process),val(c.roast_level)].filter(Boolean).join('　'))}</span>
   </span>`;
  return `<span class="print ${beans?'pack':'photo'}" style="--angle:${tilt+3}deg">${inside}</span>`;
 }
 return {plan,parameters,print,swatch};

})();
