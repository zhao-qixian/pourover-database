(()=>{'use strict';let initial=[],stages=[],dose=null,readonly=false,initialized=false,context='',lastSent=null,durationLayout=false;
const host=document.querySelector('#stages'),status=document.querySelector('#status');
const fmt=t=>t==null?'':`${Math.floor(t/60)}:${String(+(t%60).toFixed(2)).padStart(2,'0')}`;
function parseTime(text){if(!text.trim())return null;const match=text.trim().match(/^(\d+)\s*[:：]\s*([0-5]?\d(?:\.\d+)?)$/);if(match)return +match[1]*60+(+match[2]);if(/^\d+(?:\.\d+)?$/.test(text.trim()))return +text;throw Error('时间请填写 m:ss 或秒数，例如 1:08、68。');}
const names=['第一段','第二段','第三段','第四段','第五段','第六段','第七段','第八段','第九段','第十段'];
function input(cls,key,value,label,placeholder=''){const node=document.createElement('input');node.className=cls;node.dataset.key=key;node.value=value;node.setAttribute('aria-label',label);node.title=label;node.placeholder=placeholder;return node;}
// Decimal half-up, matching numeric_display.py without floating-point tie errors.
function decimalParts(value){const [m,e='0']=String(value).toLowerCase().split('e'),[whole,fraction='']=m.split('.'),scale=fraction.length-Number(e);return [BigInt(whole+fraction)*10n**BigInt(Math.max(0,-scale)),10n**BigInt(Math.max(0,scale))];}
function oneDecimal(value,divisor=1){const [a,b]=decimalParts(value),[c,d]=decimalParts(divisor),n=a*d*10n,den=b*c,q=(2n*n+den)/(2n*den);return String(q/10n)+(q%10n?'.'+String(q%10n):'');}
const amountKey=s=>s.kind==='液'?'yield_g':'water_g';
const amountText=s=>readonly&&s.display?.[amountKey(s)]!=null?s.display[amountKey(s)]:s.amount==null?'':s.calculated?.[amountKey(s)]?oneDecimal(s.amount):String(s.amount);
const tempText=s=>readonly&&s.display?.temperature_c!=null?s.display.temperature_c:s.temp==null?'':s.calculated?.temperature_c?oneDecimal(s.temp):String(s.temp);
function ratioValue(s){if(readonly&&s.display?.ratio!=null)return s.display.ratio;return s.amount==null||!(dose>0)?'':`1:${oneDecimal(s.amount,dose)}`;}
function render(){host.replaceChildren();stages.forEach((s,i)=>{
 const row=document.createElement('div');row.className='stage';row.dataset.index=i;
 const stageLabel=names[i]||`第${i+1}段`;const title=document.createElement('div');title.className='stage-name';const titleText=document.createElement('span');titleText.className='stage-title';titleText.textContent=stageLabel;title.append(titleText);row.append(title);if(!readonly){const del=document.createElement('button');del.className='remove-stage';del.textContent='删除';del.setAttribute('aria-label',`删除第${i+1}段`);del.onclick=()=>{stages.splice(i,1);render();emit()};const actions=document.createElement('div');actions.className='stage-actions';const insert=document.createElement('button');insert.className='insert-stage';insert.textContent='插入';insert.setAttribute('aria-label','在第'+(i+1)+'段下方插入一段');insert.onclick=()=>{stages.splice(i+1,0,newStage());render();emit()};actions.append(del,insert);title.append(actions);}
 const track=document.createElement('div');track.className='track';
 const metrics=document.createElement('div');metrics.className='metrics';
 const type=document.createElement('select');type.dataset.key='kind';type.setAttribute('aria-label',`${stageLabel} 注水量或出液量`);for(const k of ['水','液']){const o=document.createElement('option');o.value=k;o.textContent=k;type.append(o)}type.value=s.kind;metrics.append(type,input('amount','amount',amountText(s),`${stageLabel} ${s.kind==='水'?'注水':'出液'}量`,'—'),document.createTextNode('g'));
 track.append(metrics);
 for(const [key,cls,label] of [['start','start','开始时间'],['pourEnd','join','注水结束时间'],['end','end','本段结束时间']]){track.append(input(`time ${cls}`,key,fmt(s[key]),`${stageLabel} ${label}`,'—:—'));}
 const line=document.createElement('div');line.className='line';line.innerHTML='<span class="pour"></span><span class="wait"></span><span class="tick start"></span><span class="tick join"></span><span class="tick end"></span>';track.append(line);
 const wrap=document.createElement('div');wrap.className='method-wrap';const method=document.createElement('textarea');method.className='method';method.dataset.key='method';method.rows=1;method.value=s.method;method.placeholder='填写手法';method.setAttribute('aria-label',`${stageLabel} 手法`);wrap.append(method);track.append(wrap);row.append(track);
 const ratioWrap=document.createElement('div');ratioWrap.className='ratio-wrap';
 const temperature=document.createElement('label');temperature.className='stage-temperature';temperature.append(input('temperature','temp',tempText(s),`${stageLabel} 水温`,'—'),document.createTextNode('°C'));
 ratioWrap.append(temperature,input('ratio','ratio',ratioValue(s),`${stageLabel} 比例`,'—'));row.append(ratioWrap);host.append(row);
 });if(readonly){host.querySelectorAll('input,textarea').forEach(e=>{e.readOnly=true;e.tabIndex=-1;e.placeholder=''});host.querySelectorAll('select').forEach(e=>{const text=document.createElement('span');text.textContent=e.value;e.replaceWith(text)});}layout();markChanged();}
// Fractional positions within the original full-width track. Missing endpoints do
// not participate; the suffix bound leaves room for every later left edge.
function durationPositions(items){
 const result=items.map(()=>({left:0,width:1}));
 const timed=items.map((s,index)=>({index,duration:Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.start>=0&&s.end>s.start?s.end-s.start:0})).filter(s=>s.duration>0);
 if(!timed.length)return result;
 const longest=Math.max(...timed.map(s=>s.duration));
 const widths=timed.map(s=>s.duration/longest),bounds=widths.map(w=>1-w);
 for(let i=bounds.length-2;i>=0;i--)bounds[i]=Math.min(bounds[i],bounds[i+1]);
 let left=0,right=0;
 timed.forEach((s,i)=>{
  const width=widths[i];
  left=i===timed.length-1?1-width:i===0?0:Math.min(bounds[i],Math.max(left,(1-width)/2,right-width));
  result[s.index]={left,width};right=left+width;
 });
 return result;
}
function verticalLayout(){
 const rows=[...host.querySelectorAll('.stage')],positions=durationPositions(stages);
 const measurements=rows.map((row,i)=>{
  const method=row.querySelector('.method');method.style.height='auto';method.style.height=`${method.scrollHeight+2}px`;
  const readingsHeight=(stages[i].temp==null?0:24)+(ratioValue(stages[i])?24:0);
  return Math.max(166,method.scrollHeight+Math.max(14,readingsHeight+12)+14);
 });
 // Use one time scale for readable ordinary stages. Limit pathological ratios
 // so a one-second stage cannot create a multi-screen blank waiting section.
 const full=Math.max(220,...measurements.map((h,i)=>h/positions[i].width));
 const natural=positions.map((p,i)=>Math.max(measurements[i],full*p.width));
 const compact=natural.reduce((a,b)=>a+b,0)>16000;
 rows.forEach((row,i)=>{
  const s=stages[i],track=row.querySelector('.track'),h=compact?Math.max(measurements[i],220*positions[i].width):natural[i];
  const complete=[s.start,s.pourEnd,s.end].every(Number.isFinite)&&s.end>s.start&&s.pourEnd>=s.start&&s.pourEnd<=s.end;
  const portion=complete?(s.pourEnd-s.start)/(s.end-s.start):1;
  row.style.height=`${h}px`;track.style.setProperty('--portion',`${portion*100}%`);track.classList.toggle('incomplete',!complete);
  const start=track.querySelector('.time.start'),end=track.querySelector('.time.end'),join=track.querySelector('.time.join'),metrics=track.querySelector('.metrics');
  const sameStart=i>0&&s.start!=null&&s.start===stages[i-1].end;
  start.hidden=s.start==null||sameStart;end.hidden=s.end==null;
  join.hidden=s.pourEnd==null||s.pourEnd===s.start||s.pourEnd===s.end;
  metrics.hidden=s.amount==null;
  const temp=row.querySelector('.stage-temperature'),ratio=row.querySelector('.ratio'),readings=row.querySelector('.ratio-wrap');
  temp.hidden=s.temp==null;ratio.hidden=!ratioValue(s);readings.hidden=temp.hidden&&ratio.hidden;
  const labels=[];
  if(!start.hidden)labels.push({node:start,y:i>0?32:0,fixed:true});
  if(!metrics.hidden)labels.push({node:metrics,y:Math.min(h*.3,h*portion/2),min:32});
  if(!join.hidden)labels.push({node:join,y:complete?h*portion:h*.5,min:56});
  // Pin readings to the card's right edge, aligned with this segment's top.
  const readingsHeight=(temp.hidden?0:24)+(ratio.hidden?0:24);
  readings.style.top='0px';
  if(!end.hidden)labels.push({node:end,y:h,fixed:true});
  let bottom=-14;
  for(const label of labels){const half=(label.size||26)/2;if(!label.fixed)label.y=Math.max(label.y,label.min||0,bottom+6+half);bottom=label.y+half;}
  let top=h+13;
  for(const label of [...labels].reverse()){const half=(label.size||26)/2;if(!label.fixed)label.y=Math.min(label.y,top-6-half);top=label.y-half;label.node.style.top=`${label.y-half}px`;}
  // A displaced stop-time label is connected to its exact solid/dashed boundary.
  let leader=track.querySelector('.vertical-leader');
  if(!leader){leader=document.createElementNS('http://www.w3.org/2000/svg','svg');leader.classList.add('vertical-leader');leader.setAttribute('aria-hidden','true');track.append(leader);}
  const joinLabel=labels.find(l=>l.node===join),axis=parseFloat(getComputedStyle(row).getPropertyValue('--vertical-axis'));
  leader.setAttribute('viewBox',`0 0 ${axis+6} ${h}`);leader.setAttribute('width',axis+6);leader.setAttribute('height',h);
  leader.innerHTML=complete&&joinLabel&&Math.abs(joinLabel.y-h*portion)>3?`<path d="M${axis+3} ${h*portion} L${axis-9} ${joinLabel.y}"/>`:'';
  const method=row.querySelector('.method'),wrap=row.querySelector('.method-wrap'),mh=method.getBoundingClientRect().height;
  wrap.style.top=`${Math.max(readingsHeight?readingsHeight+12:14,Math.min(h-mh-14,h*portion/2-mh/2))}px`;
 });
}
function drawConnectors(){
 const rows=[...host.querySelectorAll('.stage')];let svg=host.querySelector('.stage-connectors');
 if(document.body.classList.contains('vertical-timeline')||rows.length<2){svg?.remove();return;}
 if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('stage-connectors');svg.setAttribute('aria-hidden','true');host.prepend(svg);}
 const origin=host.getBoundingClientRect();svg.setAttribute('viewBox',`0 0 ${origin.width} ${origin.height}`);
 svg.replaceChildren();
 const eligible=s=>Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.start>=0&&s.end>s.start;
 const node=(tag,attrs,parent)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e;};
 // A filled outline gives a continuous taper without seams between strokes.
 function ribbon(guide,from,to,width,color,group){
  const count=Math.max(8,Math.min(240,Math.ceil((to-from)/3))),a=[],b=[],length=guide.getTotalLength();
  for(let j=0;j<=count;j++){
   const d=from+(to-from)*j/count,p=guide.getPointAtLength(d),before=guide.getPointAtLength(Math.max(0,d-.4)),after=guide.getPointAtLength(Math.min(length,d+.4));
   const dx=after.x-before.x,dy=after.y-before.y,n=Math.hypot(dx,dy)||1,w=width(d/length)/2;
   a.push(`${(p.x-dy/n*w).toFixed(2)} ${(p.y+dx/n*w).toFixed(2)}`);b.push(`${(p.x+dy/n*w).toFixed(2)} ${(p.y-dx/n*w).toFixed(2)}`);
  }
  node('path',{class:'connector-ribbon',d:`M${a.join(' L')} L${b.reverse().join(' L')} Z`,fill:color},group);
 }
 for(let i=1;i<rows.length;i++){
  const outgoing=eligible(stages[i-1]),incoming=eligible(stages[i]);if(!outgoing&&!incoming)continue;
  const a=rows[i-1].querySelector('.line').getBoundingClientRect(),b=rows[i].querySelector('.line').getBoundingClientRect();
  const x1=a.right-origin.left,y1=a.top-origin.top+a.height/2,x2=b.left-origin.left,y2=b.top-origin.top+b.height/2;
  // Identical half-turns, related by a 180-degree rotation. In particular,
  // the straight middle meets both curves tangentially, without a tapered kink.
  const lane=(y1+y2)/2,time=rows[i].querySelector('.time.start').getBoundingClientRect();
  const turn=Math.max(24,x2-(time.left-origin.left)+12),control=turn*4/3,mid=(x1+x2)/2;
  const group=node('g',{class:'stage-connector','data-from':i-1,'data-to':i},svg);
  if(outgoing){
   const guide=node('path',{class:'connector-guide','data-side':'outgoing',d:`M${x1} ${y1} C${x1+control} ${y1} ${x1+control} ${lane} ${x1} ${lane} L${mid} ${lane}`},group);
   const length=guide.getTotalLength(),cut=length*.58,width=t=>{const u=Math.max(0,(t*length-18)/(length-18));return .55+1.45*(1-u*u*(3-2*u));};
   const wait=rows[i-1].querySelector('.wait'),phase=wait.getBoundingClientRect().width%10;
   for(let d=-phase;d<cut;d+=10){
    const start=Math.max(0,d),end=Math.min(cut,d+6);if(end<=start)continue;
    const points=[];for(let t=start;t<end;t+=1){const p=guide.getPointAtLength(t);points.push(`${p.x} ${p.y}`);}const q=guide.getPointAtLength(end);points.push(`${q.x} ${q.y}`);
    node('path',{class:'connector-dash',d:`M${points.join(' L')}`,'stroke-width':width((start+end)/2/length)},group);
   }
   ribbon(guide,cut,length,width,'var(--faint)',group);
  }
  if(incoming){
   const guide=node('path',{class:'connector-guide','data-side':'incoming',d:`M${mid} ${lane} L${x2} ${lane} C${x2-control} ${lane} ${x2-control} ${y2} ${x2} ${y2}`},group);
   const length=guide.getTotalLength();
   ribbon(guide,0,length,t=>{const u=Math.min(1,t*length/(length-18));return .55+5.45*u*u*(3-2*u);},'var(--accent)',group);
  }
 }
}
function layout(){if(document.body.classList.contains('vertical-timeline')){verticalLayout();drawConnectors();return;}const positions=durationLayout?durationPositions(stages):stages.map(()=>({left:0,width:1}));host.querySelectorAll('.stage').forEach((row,i)=>{const s=stages[i],track=row.querySelector('.track'),complete=[s.start,s.pourEnd,s.end].every(v=>v!=null)&&s.end>s.start;
 const position=positions[i];track.style.width=`${position.width*100}%`;track.style.marginLeft=`${position.left*100}%`;
 row.style.paddingTop='';row.querySelector('.stage-name').style.paddingBottom='';track.querySelectorAll('.time,.metrics').forEach(e=>e.style.top='');
 // Use the visible digits, not a fixed 64px empty input box, for collision
 // detection. Preserve an editable target and grow for longer timestamps.
 const measureTime=document.createElement('span');measureTime.className='measure';document.body.append(measureTime);
 track.querySelectorAll('.time').forEach(el=>{measureTime.style.font=getComputedStyle(el).font;measureTime.style.fontVariantNumeric='tabular-nums';measureTime.textContent=el.value||el.placeholder||'0:00';el.style.width=`${Math.ceil(measureTime.getBoundingClientRect().width)+8}px`;});measureTime.remove();
 const join=track.querySelector('.time.join');join.style.left='';join.style.transform='';
 // Readings follow the segment's right endpoint; labels/actions keep their grid column.
 const fullWidth=track.getBoundingClientRect().width/position.width;
 row.querySelector('.ratio-wrap').style.transform=`translateX(${-fullWidth*Math.max(0,1-position.left-position.width)}px)`;
 const portion=complete?(s.pourEnd-s.start)/(s.end-s.start):1;track.classList.toggle('incomplete',!complete);track.style.setProperty('--portion',`${portion*100}%`);
 if(durationLayout&&position.width<1&&!complete)join.style.left=`${Math.max(0,track.clientWidth-96)}px`;
 if(durationLayout&&position.width<1&&complete&&document.body.classList.contains('public-phone')){join.style.left=`${portion*100}%`;join.style.transform='translateX(-50%)';}
 const px=track.clientWidth*portion;track.classList.toggle('crowded',complete&&(px<110||track.clientWidth-px<70));
 const metrics=track.querySelector('.metrics'),width=metrics.getBoundingClientRect().width,base=track.getBoundingClientRect().left;
 const desired=(complete?px:track.clientWidth)/2-width/2;
 const occupied=[...track.querySelectorAll('.time')].map(e=>{const r=e.getBoundingClientRect();return [Math.max(0,r.left-base-4),Math.min(track.clientWidth,r.right-base+4)]}).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);
 let cursor=0;const gaps=[];for(const [a,b]of occupied){if(a-cursor>=width)gaps.push([cursor,a-width]);cursor=Math.max(cursor,b)}if(track.clientWidth-cursor>=width)gaps.push([cursor,track.clientWidth-width]);
 const candidates=gaps.map(([a,b])=>Math.max(a,Math.min(b,desired))).sort((a,b)=>Math.abs(a-desired)-Math.abs(b-desired));
 const labelLeft=readonly&&document.body.classList.contains('public-phone')?Math.max(12,Math.min(track.clientWidth-width,desired)):candidates[0]??Math.max(0,Math.min(track.clientWidth-width,desired));
 track.style.setProperty('--label-left',`${labelLeft}px`);
 if(durationLayout&&position.width<1){
  // Very short durations still keep their true scale. Stack only colliding
  // labels above the stroke instead of enforcing a misleading minimum width.
  const availableLeft=-fullWidth*position.left,availableRight=fullWidth*(1-position.left)-width;
  const preferredLabel=document.body.classList.contains('public-phone')?Math.max(12,desired):candidates[0]??desired;
  track.style.setProperty('--label-left',`${Math.max(availableLeft,Math.min(availableRight,preferredLabel))}px`);
  const temperatureBounds=row.querySelector('.stage-temperature').getBoundingClientRect();
  const levels=[[[temperatureBounds.left-4,temperatureBounds.right+4]]];
  for(const label of [track.querySelector('.time.start'),track.querySelector('.time.end'),join,metrics]){
   if(readonly&&label.matches('.time')&&!label.value)continue;
   const rect=label.getBoundingClientRect(),interval=[rect.left-4,rect.right+4];let level=label===metrics&&document.body.classList.contains('public-phone')?Math.max(1,levels.length):0;
   while(levels[level]?.some(([a,b])=>interval[0]<b&&interval[1]>a))level++;
   (levels[level]??=[]).push(interval);label.style.top=`${10-level*28}px`;
  }
  if(document.body.classList.contains('public-phone'))row.querySelector('.stage-name').style.paddingBottom=`${32+Math.max(0,(levels.length-1)*28-32)}px`;
  else row.style.paddingTop=`${18+(levels.length-1)*28}px`;
 }
 const method=row.querySelector('.method');const measure=document.createElement('span');measure.className='measure';measure.style.font=getComputedStyle(method).font;measure.textContent=method.value;document.body.append(measure);method.classList.toggle('long',measure.getBoundingClientRect().width+14>px);measure.remove();method.style.height='auto';method.style.height=`${method.scrollHeight+2}px`;
 });drawConnectors();}
function commit(el){const row=el.closest('.stage');if(!row)return;const i=+row.dataset.index,s=stages[i],key=el.dataset.key;let value;
 try{if((key==='amount'&&el.value===amountText(s))||(key==='temp'&&el.value===tempText(s))||(key==='ratio'&&el.value===ratioValue(s)))return;
 if(['start','pourEnd','end'].includes(key)){value=parseTime(el.value);const next={...s,[key]:value};for(const [a,b] of [['start','pourEnd'],['pourEnd','end'],['start','end']])if(next[a]!=null&&next[b]!=null&&next[a]>next[b])throw Error('时间顺序应为：开始 ≤ 注水结束 ≤ 本段结束。');if(next.start!=null&&next.end!=null&&next.start===next.end)throw Error('本段结束时间需要晚于开始时间。');}
 else if(['amount','temp'].includes(key)){value=el.value.trim()===''?null:Number(el.value);if(value!=null&&(!Number.isFinite(value)||value<0||(key==='temp'&&value>100)))throw Error(key==='temp'?'水温请输入 0–100。':'水量请输入非负数。');}
 else if(key==='ratio'){value=el.value.trim()||null;if(value&&!/^\d+(?:\.\d+)?\s*:\s*\d+(?:\.\d+)?$/.test(value))throw Error('比例请输入如 1:4；留空后恢复自动计算。');}
 else value=el.value;
 if(key==='kind'){s[s.kind==='液'?'yield_g':'water_g']=s.amount;s.amount=s[value==='液'?'yield_g':'water_g'];s.kind=value;row.querySelector('.amount').value=amountText(s);}if(key==='ratio'){if(!(dose>0))throw Error('请先填写粉量，再编辑比例');if(value){const [a,b]=value.split(':').map(Number);if(!(a>0))throw Error('比例左侧必须大于 0');s.amount=dose*b/a;s.calculated={...s.calculated,[amountKey(s)]:true};row.querySelector('.amount').value=amountText(s);}value=null;}s[key]=value;if(key==='amount'||key==='temp')s.calculated={...s.calculated,[key==='amount'?amountKey(s):'temperature_c']:false};if(key==='amount'||key==='ratio')s[s.kind==='液'?'yield_g':'water_g']=s.amount;if(key==='end'&&stages[i+1])stages[i+1].start=value;if(key==='start'&&i>0)stages[i-1].end=value;el.removeAttribute('aria-invalid');if(['start','pourEnd','end'].includes(key))el.value=fmt(value);if(key==='amount')s.ratio=null;row.querySelector('.ratio').value=ratioValue(s);layout();status.textContent='有未保存修改';markChanged();emit();if(key==='start'||key==='end')render();
 }catch(e){el.setAttribute('aria-invalid','true');status.textContent=e.message;}}
host.addEventListener('change',e=>{if(e.target.dataset.key)commit(e.target)});
host.addEventListener('keydown',e=>{if(e.target.dataset.key&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();commit(e.target);if(e.target.getAttribute('aria-invalid')!=='true')e.target.blur()}if(e.key==='Escape'){const row=e.target.closest('.stage');if(row){const s=stages[+row.dataset.index],k=e.target.dataset.key;e.target.value=['start','pourEnd','end'].includes(k)?fmt(s[k]):k==='ratio'?ratioValue(s):k==='amount'?amountText(s):k==='temp'?tempText(s):s[k]??'';e.target.removeAttribute('aria-invalid');e.target.blur()}}});

function markChanged(){host.querySelectorAll('.stage').forEach((row,i)=>{const s=stages[i],old=initial.find(x=>x.uid===s.uid);row.querySelectorAll('[data-key]').forEach(e=>{const k=e.dataset.key;e.classList.toggle('changed',!readonly&&(!old||s[k]!==old[k]));});});}
function emit(){if(readonly)return;lastSent=crypto.randomUUID();parent.postMessage({isStreamlitMessage:true,type:'streamlit:setComponentValue',dataType:'json',value:{eventId:lastSent,stages}},'*');}
function newStage(start=null){return {uid:crypto.randomUUID(),start,pourEnd:null,end:null,water_g:null,yield_g:null,kind:'水',amount:null,temp:null,method:'',ratio:null};}
document.querySelector('#add').onclick=()=>{stages.push(newStage(stages.at(-1)?.end??null));render();emit()};
function receive(data){const vertical=!!data.readonly&&!!data.mobile,orientationChanged=vertical!==document.body.classList.contains('vertical-timeline');document.body.classList.toggle('vertical-timeline',vertical);document.documentElement.dataset.theme=data.theme||'dark';readonly=!!data.readonly;durationLayout=data.layout==='duration';document.body.classList.toggle('duration-layout',durationLayout);document.body.classList.toggle('readonly',readonly);document.body.classList.toggle('public-phone',readonly&&!!data.mobile);dose=Number(data.dose)||null;if(!initialized||context!==data.context){initial=structuredClone(data.original||data.stages||[]);stages=structuredClone(data.stages||[]);for(const s of stages){if(!s.calculated){const base=initial.find(x=>x.uid===s.uid);s.calculated=Object.fromEntries(['water_g','yield_g','temperature_c'].map(k=>[k,s[k==='temperature_c'?'temp':k]===base?.[k==='temperature_c'?'temp':k]&&!!base?.calculated?.[k]]));}}context=data.context;initialized=true;render();}else if(orientationChanged){render();}else{host.querySelectorAll('.ratio').forEach((e,i)=>e.value=ratioValue(stages[i]));layout();}height();}
let previousHeight=0;function height(){const h=Math.ceil(document.body.getBoundingClientRect().height)+4;if(h!==previousHeight){previousHeight=h;parent.postMessage({isStreamlitMessage:true,type:'streamlit:setFrameHeight',height:h},'*');parent.postMessage({type:'timeline:height',height:h},'*')}}
window.addEventListener('message',e=>{if(e.source!==parent)return;if(e.data.type==='streamlit:render')receive(e.data.args.data);if(e.data.type==='timeline:data')receive(e.data.data);if(e.data.type==='timeline:theme'){document.documentElement.dataset.theme=e.data.theme;}});
new ResizeObserver(()=>{if(initialized)layout();height()}).observe(host);new ResizeObserver(height).observe(document.body);document.fonts.ready.then(()=>{if(initialized)layout();height()});
// Match the OUTER page's brew-data breakpoint, not a narrow iframe column.
let stackedPage;
try{stackedPage=parent.matchMedia('(max-width:900px)');}catch{stackedPage=matchMedia('(max-width:900px)');}
function syncStageNames(){document.body.classList.toggle('hide-stage-names',stackedPage.matches);if(initialized)layout();height();}
stackedPage.addEventListener('change',syncStageNames);syncStageNames();
parent.postMessage({isStreamlitMessage:true,type:'streamlit:componentReady',apiVersion:1},'*');parent.postMessage({type:'timeline:ready'},'*');
})();
