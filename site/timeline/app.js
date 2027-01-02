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
function render(){document.querySelector('#add').hidden=readonly||stages.length>0;host.replaceChildren();stages.forEach((s,i)=>{
 const row=document.createElement('div');row.className='stage';row.dataset.index=i;
 const stageLabel=names[i]||`第${i+1}段`;const title=document.createElement('div');title.className='stage-name';const titleText=document.createElement('span');titleText.className='stage-title';titleText.textContent=stageLabel;title.append(titleText);row.append(title);if(!readonly){const del=document.createElement('button');del.className='remove-stage';del.textContent='删除';del.setAttribute('aria-label',`删除第${i+1}段`);del.onclick=()=>{stages.splice(i,1);render();emit()};const actions=document.createElement('div');actions.className='stage-actions';const insert=document.createElement('button');insert.className='insert-stage';insert.textContent='插入';insert.setAttribute('aria-label','在第'+(i+1)+'段下方插入一段');insert.onclick=()=>{stages.splice(i+1,0,newStage());render();emit()};actions.append(del,insert);title.append(actions);}
 const track=document.createElement('div');track.className='track';
 const metrics=document.createElement('div');metrics.className='metrics';metrics.hidden=readonly&&s.amount==null;
 const type=document.createElement('select');type.dataset.key='kind';type.setAttribute('aria-label',`${stageLabel} 注水量或出液量`);for(const k of ['水','液']){const o=document.createElement('option');o.value=k;o.textContent=k;type.append(o)}type.value=s.kind;metrics.append(type,input('amount','amount',amountText(s),`${stageLabel} ${s.kind==='水'?'注水':'出液'}量`,'—'),document.createTextNode('g'));
 track.append(metrics);
 for(const [key,cls,label] of [['start','start','开始时间'],['pourEnd','join','注水结束时间'],['end','end','本段结束时间']]){track.append(input(`time ${cls}`,key,fmt(s[key]),`${stageLabel} ${label}`,'—:—'));}
 const line=document.createElement('div');line.className='line';line.innerHTML='<span class="pour"></span><span class="wait"></span><span class="tick start"></span><span class="tick join"></span><span class="tick end"></span>';track.append(line);
 const wrap=document.createElement('div');wrap.className='method-wrap';const method=document.createElement('textarea');method.className='method';method.dataset.key='method';method.rows=1;method.value=s.method;method.placeholder='填写手法';method.setAttribute('aria-label',`${stageLabel} 手法`);wrap.append(method);track.append(wrap);row.append(track);
 const ratioWrap=document.createElement('div');ratioWrap.className='ratio-wrap';
 const temperature=document.createElement('label');temperature.className='stage-temperature';temperature.append(input('temperature','temp',tempText(s),`${stageLabel} 水温`,'—'),document.createTextNode('°C'));
 ratioWrap.append(temperature,input('ratio','ratio',ratioValue(s),`${stageLabel} 比例`,'—'));const actions=title.querySelector('.stage-actions');if(actions)ratioWrap.append(actions);row.append(ratioWrap);host.append(row);
 });if(readonly){host.querySelectorAll('input,textarea').forEach(e=>{e.readOnly=true;e.tabIndex=-1;e.placeholder=''});host.querySelectorAll('select').forEach(e=>{const text=document.createElement('span');text.textContent=e.value;e.replaceWith(text)});}layout();markChanged();}
// Fractional positions within the original full-width track. Missing endpoints do
// not participate; the suffix bound leaves room for every later left edge.
function durationPositions(items,minWidths=[]){
 const result=items.map(()=>({left:0,width:1}));
 const timed=items.map((s,index)=>({index,duration:Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.start>=0&&s.end>s.start?s.end-s.start:0})).filter(s=>s.duration>0);
 if(!timed.length)return result;
 const longest=Math.max(...timed.map(s=>s.duration));
 const widths=timed.map(s=>Math.min(1,Math.max(s.duration/longest,minWidths[s.index]||0))),bounds=widths.map(w=>1-w);
 for(let i=bounds.length-2;i>=0;i--)bounds[i]=Math.min(bounds[i],bounds[i+1]);
 let left=0,right=0;
 timed.forEach((s,i)=>{
  const width=widths[i];
  if(i===timed.length-1)left=1-width;
  else if(i===0)left=0;
  else{
   // Share limited horizontal room with the later stage that constrains it,
   // instead of moving to that bound early and aligning all remaining starts.
   const anchor=widths.findIndex((w,j)=>j>i&&Math.abs(1-w-bounds[i])<1e-9);
   const budget=anchor<0?bounds[i]:left+(bounds[i]-left)/(anchor-i+1);
   const preferred=Math.min((1-width)/2,budget);
   const keepRight=right-width;
   left=Math.min(budget,Math.max(left,preferred,keepRight<=bounds[i]?keepRight:0));
  }
  result[s.index]={left,width};right=left+width;
 });
 return result;
}
function verticalLayout(){
 const rows=[...host.querySelectorAll('.stage')];
 const measurements=rows.map((row,i)=>{
  const method=row.querySelector('.method');method.style.height='auto';method.style.height=`${method.scrollHeight+2}px`;
  const readingsHeight=(stages[i].temp==null?0:24)+(ratioValue(stages[i])?24:0);
  return Math.max(144,method.scrollHeight+Math.max(14,readingsHeight+12)+14);
 });
 // One scale across all brews. A short stage or long method may grow only
 // its own row; neither may magnify the other stages or another brew.
 const pixelsPerSecond=2.6;
 rows.forEach((row,i)=>{
  const s=stages[i],track=row.querySelector('.track');
  const timed=Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.start>=0&&s.end>s.start;
  const h=Math.max(measurements[i],timed?(s.end-s.start)*pixelsPerSecond:190);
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
// The public renderer measures every track (including its label clearance).
// Draw those same normalized positions on the folio, with the readings above
// and the times below. The original continuous phone view remains available.
function drawStageLabels(rows){
 let ledger=document.querySelector('.pour-ledger');
 if(!ledger){
  ledger=document.createElement('div');
  ledger.className='pour-ledger';
  ledger.setAttribute('role','list');
  host.after(ledger);
 }
 const tag=(name,cls,content)=>{
  const el=document.createElement(name);
  el.className=cls;
  if(content!=null)el.textContent=content;
  return el;
 };
 const frag=document.createDocumentFragment();
 rows.forEach((row,i)=>{
  const track=row.querySelector('.track'),s=stages[i];
  const line=tag('div','pour-line');
  line.setAttribute('role','listitem');
  line.append(tag('span','stage-num',String(i+1).padStart(2,'0')));
  const space=tag('div','stage-space'),box=tag('div','stage-body');
  box.style.width=track.style.width;
  box.style.marginLeft=track.style.marginLeft;
  const data=tag('div','stage-values'),measures=[];
  if(s.amount!=null)data.append(tag('b','mass',s.kind+' '+amountText(s)+'g'));
  if(s.method)data.append(tag('span','technique',s.method));
  if(s.temp!=null)measures.push(String(tempText(s)).replace(/\.0+$/,'')+'℃');
  const ratio=ratioValue(s);
  if(ratio)measures.push(ratio);
  if(measures.length)data.append(tag('span','readings',measures.join(' · ')));
  const stroke=tag('div','stroke'+(track.classList.contains('incomplete')?' incomplete':''));
  stroke.append(tag('i',''));
  const times=tag('div','pour-times');
  const elapsed=(name,n)=>{
   if(n==null)return;
   const t=tag('time',name,fmt(n));
   t.setAttribute('aria-label',({start:'开始',middle:'注水结束',end:'结束'})[name]+' '+fmt(n));
   times.append(t);
  };
  elapsed('start',s.start);
  if(s.pourEnd!==s.end)elapsed('middle',s.pourEnd);
  elapsed('end',s.end);
  // The legacy track fits the mass readout inside the stroke, but here it sits above it.
  const timed=[s.start,s.pourEnd,s.end].every(Number.isFinite)&&s.end>s.start&&s.pourEnd>=s.start&&s.pourEnd<=s.end;
  box.style.setProperty('--run',timed?((s.pourEnd-s.start)/(s.end-s.start)*100)+'%':track.style.getPropertyValue('--portion'));
  box.append(data,stroke,times);space.append(box);line.append(space);frag.append(line);
 });
 ledger.replaceChildren(frag);
 // Keep the label tied to the solid stroke even on very short pours or waits.
 const collisions=[];
 for(const middle of ledger.querySelectorAll('.middle')){
  const t=middle.parentElement,first=t.querySelector('.start'),last=t.querySelector('.end');
  const r=middle.getBoundingClientRect();
  if((first&&first.getBoundingClientRect().right+5>r.left)||(last&&last.getBoundingClientRect().left-5<r.right))collisions.push(t);
 }
 collisions.forEach(line=>line.classList.add('two-levels'));
}

function layout(){if(document.body.classList.contains('vertical-timeline')){verticalLayout();return;}
 const rows=[...host.querySelectorAll('.stage')],amountSpace=[],measureTime=document.createElement('span');measureTime.className='measure';document.body.append(measureTime);
 const minimums=rows.map((row,i)=>{
  const track=row.querySelector('.track');track.style.width='100%';track.style.marginLeft='0%';
  track.querySelectorAll('.time').forEach(el=>{measureTime.style.font=getComputedStyle(el).font;measureTime.style.fontVariantNumeric='tabular-nums';measureTime.textContent=el.value||el.placeholder||'0:00';el.style.width=`${Math.ceil(measureTime.getBoundingClientRect().width)+8}px`;});
  const s=stages[i],join=track.querySelector('.time.join');
  join.hidden=readonly&&s.pourEnd!=null&&s.pourEnd===s.end;
  const times=[...track.querySelectorAll('.time')].filter(el=>!el.hidden&&(!readonly||el.value));
  const start=track.querySelector('.time.start'),outside=start.getBoundingClientRect().right<=track.getBoundingClientRect().left;
  // Enough room for times and the amount; only short segments depart from scale.
  const metrics=track.querySelector('.metrics');
  let needed=times.reduce((n,el)=>n+(outside&&el===start?0:el.getBoundingClientRect().width+8),0)+(metrics.hidden?0:metrics.getBoundingClientRect().width+8);
  const full=track.getBoundingClientRect().width;
  if(!metrics.hidden&&[s.start,s.pourEnd,s.end].every(Number.isFinite)&&s.end>s.start&&s.pourEnd>s.start&&s.pourEnd<=s.end){
   // Preserve the total-duration scale first. A short pour can borrow space
   // from its wait, without changing any saved endpoint or elapsed time.
   const portion=(s.pourEnd-s.start)/(s.end-s.start),amount=metrics.getBoundingClientRect().width;
   const startRight=(!readonly||start.value)?start.getBoundingClientRect().right-track.getBoundingClientRect().left:-8;
   const end=track.querySelector('.time.end');
   const endWidth=(!readonly||end.value)?end.getBoundingClientRect().width:0;
   const stopWidth=!join.hidden&&(!readonly||join.value)?join.getBoundingClientRect().width:0;
   const minPour=Math.max(amount+2*(startRight+9),amount+18);
   const rightSpace=amount/2+endWidth+stopWidth+16;
   amountSpace[i]={minPour,rightSpace};
   // Grow the whole stage only if even redistributing solid/dashed lengths
   // cannot fit the labels. Never divide by a very small pouring fraction.
   const packed=Math.max(minPour+(portion<1?12:0),minPour/2+rightSpace,rightSpace/(1-portion/2));
   if(packed<=full)needed=Math.max(needed,Math.ceil(packed)+2);
  }
  return Math.min(1,needed/full);
 });measureTime.remove();
 const positions=durationLayout?durationPositions(stages,minimums):stages.map(()=>({left:0,width:1}));rows.forEach((row,i)=>{const s=stages[i],track=row.querySelector('.track'),complete=[s.start,s.pourEnd,s.end].every(v=>v!=null)&&s.end>s.start;
 const position=positions[i];track.style.width=`${position.width*100}%`;track.style.marginLeft=`${position.left*100}%`;
 row.style.paddingTop='';row.querySelector('.stage-name').style.paddingBottom='';track.querySelectorAll('.time,.metrics').forEach(e=>e.style.top='');
 const join=track.querySelector('.time.join');join.style.left='';join.style.transform='';
 // Readings follow the segment's right endpoint; labels/actions keep their grid column.
 const fullWidth=track.getBoundingClientRect().width/position.width;
 row.querySelector('.ratio-wrap').style.transform=`translateX(${-fullWidth*Math.max(0,1-position.left-position.width)}px)`;
 let portion=complete?(s.pourEnd-s.start)/(s.end-s.start):1;
 const space=amountSpace[i],trackWidth=track.getBoundingClientRect().width;
 if(space&&portion>0&&portion<1){
  const maxPour=Math.min(trackWidth-12,2*(trackWidth-space.rightSpace));
  if(space.minPour<=maxPour)portion=Math.max(portion,space.minPour/trackWidth);
 }
 track.classList.toggle('incomplete',!complete);track.style.setProperty('--portion',`${portion*100}%`);
 if(durationLayout&&position.width<1&&!complete)join.style.left=`${Math.max(0,track.clientWidth-96)}px`;
 if(durationLayout&&position.width<1&&complete&&document.body.classList.contains('public-phone')){join.style.left=`${portion*100}%`;join.style.transform='translateX(-50%)';}
 const px=trackWidth*portion;track.classList.toggle('crowded',complete&&(px<110||trackWidth-px<70));
 // Shift a cramped pour-stop label left, never onto a higher baseline.
 const start=track.querySelector('.time.start'),end=track.querySelector('.time.end');
 if(!join.hidden&&(!readonly||join.value)&&(!readonly||end.value)){
  const base=track.getBoundingClientRect().left,j=join.getBoundingClientRect(),e=end.getBoundingClientRect(),a=start.getBoundingClientRect();
  const left=Math.max((!readonly||start.value)?a.right-base+8:0,Math.min(j.left-base,e.left-base-j.width-8));
  join.style.left=`${left}px`;join.style.transform='none';
 }
 const metrics=track.querySelector('.metrics'),width=metrics.getBoundingClientRect().width;
 const desired=(complete?px:track.clientWidth)/2-width/2;
 // Keep the amount anchored to the pour (or the whole incomplete segment).
 // Searching for any free gap could incorrectly place it over the wait.
 const availableLeft=-fullWidth*position.left,availableRight=fullWidth*(1-position.left)-width;
 track.style.setProperty('--label-left',`${Math.max(availableLeft,Math.min(availableRight,desired))}px`);
 {
  // All tracks need collision handling, including the longest/full-width one.
  const temperatureBounds=row.querySelector('.stage-temperature').getBoundingClientRect();
  const levels=[[[temperatureBounds.left-4,temperatureBounds.right+4]]];
  for(const label of [track.querySelector('.time.start'),track.querySelector('.time.end'),join,metrics]){
   if(label.hidden||(readonly&&label.matches('.time')&&!label.value))continue;
   const rect=label.getBoundingClientRect(),interval=[rect.left-4,rect.right+4];let level=label===metrics&&document.body.classList.contains('public-phone')?Math.max(1,levels.length):0;
   if(label===metrics)while(levels[level]?.some(([a,b])=>interval[0]<b&&interval[1]>a))level++;
   (levels[level]??=[]).push(interval);label.style.top=`${10-level*28}px`;
  }
  if(document.body.classList.contains('public-phone'))row.querySelector('.stage-name').style.paddingBottom=`${32+Math.max(0,(levels.length-1)*28-32)}px`;
  else row.style.paddingTop=`${10+(levels.length-1)*28}px`;
 }
 const method=row.querySelector('.method');const measure=document.createElement('span');measure.className='measure';measure.style.font=getComputedStyle(method).font;measure.textContent=method.value;document.body.append(measure);method.classList.toggle('long',measure.getBoundingClientRect().width+14>px);measure.remove();method.style.height='auto';method.style.height=`${method.scrollHeight+2}px`;
 });if(readonly)drawStageLabels(rows);}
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
