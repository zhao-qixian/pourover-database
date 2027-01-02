/* Both archives are slices of the same circle, with its centre to the
   left of the page. Native scroll distance is arc length at the median
   radius. The sticky drawing surface does not also travel vertically. */
function fanPath(track,width,height,step,front){
 const css=getComputedStyle(track);
 const inner=parseFloat(css.getPropertyValue('--ring-start'));
 const narrow=parseFloat(css.getPropertyValue('--ring-tab'));
 const tab=Number.isFinite(narrow)?narrow:Math.round(Math.max(36,Math.min(52,innerWidth*.097)));
 const left=Number.isFinite(inner)?inner:Math.round(Math.max(44,Math.min(82,innerWidth*.135)));
 const radius=(width*width+height*height)/(2*width),cx=width-radius;
 const beans=track.dataset.side==='right';
 const split=beans===front?left+tab:width-tab;
 const near=(beans?split:left)-cx,far=(beans?width:split)-cx;
 const mid=(near+far)/2,angle=step/mid,half=angle/2;
 const pad=Math.ceil(far*Math.sin(half))+2;
 const start=-(half+.42/mid),end=half+.42/mid;
 const point=(r,a)=>[(cx+r*Math.cos(a)).toFixed(3),(pad+r*Math.sin(a)).toFixed(3)].join(' ');
 const path=`M${point(near,start)} L${point(far,start)} A${far} ${far} 0 0 1 ${point(far,end)} L${point(near,end)} A${near} ${near} 0 0 0 ${point(near,start)}Z`;
 const shape=`path("${path}")`;
 const prop=(k,v)=>track.style.setProperty('--arc-'+k,v);
 prop('mask',shape);prop('cx',cx+'px');prop('pad',pad+'px');prop('cut',-half+'rad');
 prop('near',near+'px');prop('far',far+'px');
 prop('left',(cx+near)+'px');prop('right',(radius-far)+'px');
 const limit=Math.acos(-cx/far);
 const anchor=step;
 const safe=Math.max(anchor,Math.acos(-cx/near)*mid-step-8);
 function place(sheet,top){
  for(const item of sheet.children){
   const i=Number(item.dataset.index);
   if(!Number.isFinite(i))continue;
   const a=(i+.5-top)*angle;
   const visible=a+half>0&&a-half<limit;
   item.hidden=!visible;
   if(visible)item.style.transform='translateY(-50%) rotate('+a.toFixed(6)+'rad)';
  }
 }
 return {anchor,safe,place};
}
function resetPath(track){
 track.parentElement.style.removeProperty('--travel');
 for(const name of ['mask','cx','pad','cut','near','far','left','right'])track.style.removeProperty('--arc-'+name);
 for(const item of track.children){item.hidden=false;item.style.removeProperty('transform')}
}

/* Keep both scroll surfaces alive when the reading pane opens. Each surface
   owns its own selection, virtual list, filters and scroll anchor. */
function createColumns({searchIcon,arrow,filterIcon,notes,activate,openFinder,moveBy}){
 const root=document.createElement('div');
 root.id='spread';root.hidden=true;
 document.querySelector('#main').prepend(root);
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const phone=matchMedia('(max-width:875px)');
 const nativeCurve=CSS.supports('animation-timeline:view(block)');
 // Move both scrollports as a single unit. They leave the viewport with
 // the recipe heading, so nothing covers the full-width timeline below it.
 function mount(){
  const parent=document.querySelector(phone.matches&&isOpen()?'.workspace':'#main');
  if(root.parentElement!==parent)parent.prepend(root);
 }
 phone.addEventListener('change',mount);
 const shelves={},names={brews:'冲煮',beans:'豆库'};
 const actions=['q','month','bean','country','roaster','process_category'];
 const unit=k=>k==='brews'?'杯':'包';
 const bounded=(i,n)=>Math.max(0,Math.min(n-1,i));
 const detailRoute=(k,id)=>'#/'+k+'/'+id;
 const isOpen=()=>mode==='read';
 const keyOf=k=>JSON.stringify(state[k]);
 let mode='hidden',focusLane='',prior=null,opening=false;
 function layout(view,kind){
  for(const s of Object.values(shelves))s.stop();
  if(mode!==view||isOpen()&&focusLane!==kind){
   prior=null;
   if(mode!=='hidden'&&view!=='hidden'&&!reduced.matches){
    prior=Object.values(shelves).map(s=>s.element.getBoundingClientRect());
   }
   for(const s of Object.values(shelves)){
    s.remember();
    s.element.getAnimations().forEach(a=>a.cancel());
   }
   opening=view==='read';
  }
  mode=view;focusLane=kind;mount();
  root.hidden=mode==='hidden';
  root.dataset.mode=mode;
  for(const s of Object.values(shelves)){
   s.element.classList.toggle('front',isOpen()&&s.kind===kind);
   s.element.classList.toggle('rear',isOpen()&&s.kind!==kind);
  }
 }
 function motion(){
  if(!prior)return;
  const start=prior;prior=null;
  const all=Object.values(shelves);
  const end=all.map(s=>s.element.getBoundingClientRect());
  // Move the two columns as whole layers. Neither the DOM nor the scroll
  // offsets are rebuilt on animation frames.
  all.forEach((s,i)=>{
   const from=start[i],to=end[i];
   if(!from.width||!to.width)return;
   if(phone.matches&&isOpen()){
    s.element.animate([{opacity:.48,transform:'translateY(12px)'},{opacity:1,transform:'none'}],
      {duration:265,easing:'cubic-bezier(.22,.7,.2,1)'});
    return;
   }
   const sx=from.width/to.width,sy=from.height/to.height;
   if(Math.abs(sx-1)<.005&&Math.abs(to.x-from.x)<1)return;
   const x=from.x-to.x,y=from.y-to.y;
   s.element.animate([{transform:`translate(${x}px,${y}px) scale(${sx},${sy})`,opacity:.76},
    {transform:'none',opacity:1}],{duration:420,easing:'cubic-bezier(.2,.75,.2,1)'});
  });
 }
 function card(r,index,s){
  const beans=s.kind==='beans',c=coffee(r);
  const brand=val(c.roaster)||'未知烘焙商';
  const name=val(c.product_name)||val(c.farm)||'未命名咖啡豆';
  const date=String((beans?val(c.roast_date):val(brew(r).brew_date))||(beans?number(r):r.month||'')).replaceAll('-','.');
  const n=notes(r,s.kind),tones=n.linked.length?n.linked:n.labels.map(name=>({name}));
  const chips=tones.slice(0,6).map(f=>{
   const ok=f.status==='approved'&&/^#[0-9a-f]{6}$/i.test(f.hex);
   return `<span class="flavor-card${ok?'':' neutral'}" style="${ok?Folio.swatch(f):''}">${esc(f.name)}</span>`;
  }).join('');
  const varietal=val(c.varieties);
  const params=beans?[val(c.country),Array.isArray(varietal)?varietal.join('、'):varietal,val(c.process)||val(c.process_category)].filter(Boolean):Folio.parameters(r);
  const caption=params.join(' · ');
  const photo=beans?packages[r.id]:stills[r.id]?.photos?.[0];
  // The same printed label as the bean detail, in miniature for a missing cover.
  const label=beans&&!photo?`<span class="index-photo label-print" aria-hidden="true">
   <i>${n.colors.slice(0,4).map(f=>`<i style="background:${f.hex}"></i>`).join('')}</i>
   <small>${esc(number(r))}</small><b>${esc(brand)}</b><small>${esc((val(c.country)||'').split(' ')[0])}</small>
  </span>`:'';
  const mark=beans?beanStatusIcon(r):r.score==null?'':'☆ '+r.score.toFixed(1);
  const line=beans?(r.brew_count&&chips?`<small>${r.brew_count} 次冲煮</small>`:''):(stills[r.id]?.stages?.length?Folio.plan(r,true):'');
  const accessible=[date,brand,name,caption,tones.map(f=>f.name).join('、'),beans?(r.is_finished===false?'未喝完':'已喝完'):mark].filter(Boolean).join('  ');
  const item=document.createElement('article');
  item.className='index-card';item.dataset.id=r.id;item.dataset.index=index;
  item.setAttribute('role','listitem');item.setAttribute('aria-posinset',index+1);item.setAttribute('aria-setsize',s.rows.length);
  item.style.cssText=`--i:${index};--skew:${[-.4,.32,-.21,.33,-.3,.18][index%6]}deg;--tone:${n.colors[0]?.hex||'var(--accent)'};--depth:${[.96,.79,.88,1,.93][index%5]}`;
  item.innerHTML=`<a class="open" href="${detailRoute(s.kind,r.id)}" aria-label="${esc(accessible)}" title="${esc(accessible)}">
   <div class="index-heading"><strong>${esc(brand)}</strong><span class="index-name">${esc(name)}</span></div>
   <div class="index-date"><time>${esc(date)}</time><span class="grade">${mark}</span></div>
   <div class="index-notes">${esc(caption)}</div>
   <div class="index-tail"><span class="samples">${chips}</span>${line}</div>
   ${photo?`<span class="index-photo" data-photo="${esc((manifest.media_base||'./')+(cardImages[photo]||photo))}"></span>`:label}
  </a>`;
  return item;
 }
 // Only the broad ring needs a date and a short origin label.
 function attachLabel(link,r){
  if(link.lastElementChild?.classList.contains('rail-facts'))return;
  const c=coffee(r),varieties=val(c.varieties);
  const raw=String(val(c.country)||'');
  const origin=(raw.match(/\p{Script=Han}+/gu)||[]).join('、')||raw;
  const cultivar=Array.isArray(varieties)?varieties.filter(Boolean).join('、'):varieties;
  const process=String(val(c.process)||val(c.process_category)||'');
  const method=Array.from(process).length>5&&val(c.process_category)?val(c.process_category):process;
  const date=link.querySelector('.index-date time').textContent;
  const stamp=date.match(/^(?:\d{4}\.)?(\d{1,2})\.(\d{1,2})$/);
  const time=document.createElement('time');
  time.className='rail-stamp';time.textContent=stamp?stamp[1].padStart(2,'0')+'.'+stamp[2].padStart(2,'0'):'';
  if(stamp&&date.length===10)time.dateTime=date.replaceAll('.','-');
  link.prepend(time);
  const facts=document.createElement('div');facts.className='rail-facts';
  for(const [key,v] of [['origin',origin],['cultivar',cultivar],['method',method]]){
   if(!v)continue;
   const row=document.createElement('span');row.className=key;
   row.textContent=v;row.title=key==='method'?process:v;facts.append(row);
  }
  link.append(facts);
  if(r.result?.brew)link.setAttribute('aria-label',[link.title,origin,cultivar,process].filter(Boolean).join('  '));
 }
 function revealPicture(item){
  if(isOpen()&&phone.matches)return;
  const photo=item?.querySelector('.index-photo:empty');
  if(!photo)return;
  const image=new Image();image.alt='';image.decoding='async';image.draggable=false;
  image.src=photo.dataset.photo;
  photo.append(image);
 }
 function makeLane(kind){
  const el=document.createElement('section'),beans=kind==='beans',name=names[kind];
  el.className='lane';el.dataset.kind=kind;el.setAttribute('aria-label',name);
  el.innerHTML=`<header class="lane-head">
    <div class="lane-title"><h2>${name}</h2><span class="lane-count"></span></div>
    <div class="lane-controls">
     <label class="lookup">${searchIcon}<input type="search" autocomplete="off" aria-label="检索${name}" placeholder="${beans?'检索豆名、产地、状态':'检索冲煮记录'}"></label>
     <button class="clear" type="button" aria-label="取消${name}筛选">取消筛选</button>
     <button class="more" type="button" title="${name}筛选与排序" aria-label="${name}筛选与排序">${filterIcon}</button>
    </div>
    <div class="months" role="group" aria-label="按${beans?'烘焙':'冲煮'}月份筛选"></div>
    <div class="flip"><button aria-label="上一条${name}" data-delta="-1">${arrow}</button><button aria-label="下一条${name}" data-delta="1">${arrow}</button></div>
    <button class="bring" aria-label="切换到${name}详情">${arrow}</button>
   </header>
   <div class="roll" role="region" tabindex="0" aria-label="${name}卡片"><div class="sheets" role="list"></div></div>`;
  root.append(el);
  const q=sel=>el.querySelector(sel),roll=q('.roll'),track=q('.sheets'),months=q('.months'),input=q('input');
  let stamp='',step=0,top=0,visible=0,frame=0,windowKey='',previousKey='',hot=-1,lastQuery=0,readAnchor=0;
  track.dataset.side=beans?'right':'left';
  const places=new Map();
  const s={kind,element:el,roll,track,rows:[],index:0,remember,show,paint,reveal,clear,advance,stop,reset(){stamp='';windowKey=''}};
  // Keep the velocity and turn the same spring towards the newest record.
  // Never queue a fresh animation on every wheel event.
  let flight=0,goal=0,yNow=0,speed=0,lastTime=0,arc=null,manualCurve=false;
  function stop(){
   cancelAnimationFrame(flight);flight=0;speed=0;el.classList.remove('gliding');
  }
  function glide(time){
   const dt=Math.max(1,Math.min(34,time-lastTime));lastTime=time;
   const rate=.049,d=yNow-goal,s=speed+rate*d,fall=Math.exp(-rate*dt);
   const before=Math.round(yNow);
   yNow=goal+(d+s*dt)*fall;
   speed=(speed-rate*s*dt)*fall;
   if(Math.abs(goal-yNow)<.55&&Math.abs(speed)<.02){
    stop();roll.scrollTop=goal;paint();return;
   }
   if(Math.round(yNow)!==before)roll.scrollTop=yNow;
   // The three-row overscan covers sub-row movement. Only reconcile the
   // virtual window as it reaches a new row or the end of the glide.
   if(arc||manualCurve||Math.floor(yNow/step)!==Math.floor(top))paint();
   flight=requestAnimationFrame(glide);
  }
  function follow(y){
   const maxStart=s.rows.length*step-visible;
   goal=Math.max(0,arc?Math.min(y,Math.max(0,(s.rows.length-1)*step-arc.anchor)):y<=maxStart?y:Math.min(y,roll.scrollHeight-visible));
   if(flight)return;
   yNow=roll.scrollTop;lastTime=performance.now();
   if(Math.abs(goal-yNow)>.5){
    el.classList.add('gliding');flight=requestAnimationFrame(glide);
   }
  }
  function advance(i,delta){
   s.index=i;
   reveal(delta);
   paint();
   q('.lane-count').textContent=(i+1)+' / '+s.rows.length;
   q('[data-delta="-1"]').disabled=i===0;
   q('[data-delta="1"]').disabled=i===s.rows.length-1;
  }
  roll.addEventListener('pointerdown',stop,{passive:true});
  function remember(){
   if(mode==='hidden'||!step||!previousKey)return;
   top=roll.scrollTop/step;places.set(previousKey,top);
   if(places.size>36)places.delete(places.keys().next().value);
  }
  function refreshMonths(){
   if(months.childElementCount)return;
   const counts=new Map();
   for(const row of db[kind]){
    const m=monthOf(row,kind);counts.set(m,(counts.get(m)||0)+1);
   }
   const values=[...counts.keys()].filter(m=>m!=='undated').sort().reverse();
   if(counts.has('undated'))values.push('undated');
   const byMonth=new Set(values.map(m=>m.slice(-2))).size!==values.length;
   months.innerHTML=`<button data-period="">全部</button>`+values.map(m=>{
    const title=m==='undated'?'待补':(byMonth?m.slice(2,4)+'.':'')+Number(m.slice(-2))+'月';
    const full=(m==='undated'?'日期待补':m)+' · '+counts.get(m)+' '+unit(kind);
    return `<button data-period="${m}" title="${full}" aria-label="${full}">${title}</button>`;
   }).join('');
  }
  function heading(){
   if(input.value!==state[kind].q)input.value=state[kind].q;
   const num=s.rows.length;
   q('.lane-count').textContent=isOpen()&&kind===focusLane?(num?s.index+1:0)+' / '+num:num+' '+unit(kind);
   q('.clear').classList.toggle('set',actions.some(k=>state[kind][k]));
   q('.bring').disabled=!num;
   q('[data-delta="-1"]').disabled=s.index===0;
   q('[data-delta="1"]').disabled=s.index>=num-1;
   refreshMonths();
   for(const b of months.children)b.setAttribute('aria-pressed',b.dataset.period===state[kind].month?'true':'false');
  }
  function show(rows,move){
   const signature=keyOf(kind);
   const refilter=stamp!==signature;
   if(previousKey&&refilter&&stamp)remember();
   const oldStep=step,oldIndex=s.index,oldHeight=visible;
   const nextKey=mode+'|'+signature;
   const viewChanged=previousKey!==nextKey;
   if(refilter||viewChanged)stop();
   if(refilter||rows&&s.rows.length!==rows.length){

    stamp=signature;windowKey='';track.replaceChildren();
    s.rows=rows||filtered(kind);
   }else if(rows)s.rows=rows;
   const pick=s.rows.findIndex(row=>row.id===selections[kind]);
   s.index=Math.max(0,pick);
   if(pick<0)selections[kind]=s.rows[0]?.id||0;
   heading();
   step=parseFloat(getComputedStyle(track).getPropertyValue('--step'))||116;
   visible=roll.clientHeight;
   const wasArc=!!arc;
   manualCurve=!nativeCurve&&isOpen()&&!phone.matches&&!reduced.matches;
   arc=isOpen()&&phone.matches&&visible?fanPath(track,roll.clientWidth,visible,step,focusLane===kind):null;
   if(wasArc&&!arc)resetPath(track);
   if(wasArc!==!!arc)windowKey='';
   if(arc)roll.style.setProperty('--travel',Math.max(0,(s.rows.length-1)*step-arc.anchor)+'px');
   track.style.height=s.rows.length*step+'px';
   if(viewChanged||step!==oldStep){
    // The anchor is a fractional row number, independent of the column width.
    // Keep the same first record across a resize, even when its height changes.
    top=places.get(nextKey)??(previousKey.endsWith('|'+signature)?top:0);
    if(viewChanged&&previousKey.split('|')[0]!==mode&&previousKey.endsWith('|'+signature))top=places.get(previousKey)??top;
    roll.scrollTop=top*step;
    previousKey=nextKey;
   }
   if(kind===focusLane&&(opening||move||wasArc!==!!arc||
     arc&&(oldIndex!==s.index||Math.abs(oldHeight-visible)>95)))reveal(move);
   paint();
  }
  function reveal(move=0){
   const y=s.index*step,offset=flight&&move?yNow:roll.scrollTop,limit=Math.max(0,visible-step-32);
   let next=offset;
   if(arc){
    if(move||y-offset<-.5||y-offset>arc.safe+.5)next=Math.max(0,y-arc.anchor);
   }else if(isOpen()&&move)next=Math.max(0,y-readAnchor);
   else if(y<offset-2||y-offset>limit)next=Math.max(0,y-(isOpen()?Math.floor(visible/step*.28)*step:Math.max(0,Math.min(limit,visible*.25))));
   if(isOpen()&&!move)readAnchor=Math.max(0,Math.min(limit,y-next));
   if(isOpen()&&move&&!reduced.matches&&Math.abs(move)<=4)follow(next);
   else{
    stop();
    if(next!==offset)roll.scrollTo({top:next,behavior:!isOpen()&&move&&!reduced.matches&&Math.abs(next-offset)<visible?'smooth':'instant'});
   }
   if(!move)paint();
  }
  function placeCards(){
   if(arc)return arc.place(track,top);
   if(!manualCurve)return;
   // Browsers without view timelines reuse the virtual list's measured rows.
   const half=Math.max(1,(visible/step-1)/2);
   for(const item of track.children){
    const u=(Number(item.dataset.index)-top-half)/half;
    item.style.setProperty('--bend',Math.max(-1,1-2*u*u).toFixed(3));
   }
  }
  function paint(){
   frame=0;if(!step||mode==='hidden')return;
   remember();
   const n=s.rows.length;
   if(!n){
    if(windowKey!=='empty')track.innerHTML=`<div class="no-match">暂无匹配的${name}<button type="button" class="retry">取消筛选</button></div>`;
    windowKey='empty';return;
   }
   const first=Math.max(0,Math.floor(top)-3),last=Math.min(n,Math.ceil(top+visible/step)+3);
   const focused=document.activeElement?.closest('.index-card');
   const keep=track.contains(focused)?+focused.dataset.index:-1;
   const chosen=isOpen()&&focusLane===kind;
   hot=!chosen&&(s.index<top-.22||s.index>top+(visible-26)/step-.9)?bounded(Math.ceil(top-.15),n):s.index;
   s.hot=hot;
   const highlight=!isOpen()||chosen;
   const compact=chosen&&phone.matches;
   const key=[first,last,keep,hot,highlight,compact].join(':');
   if(windowKey===key){placeCards();return}
   windowKey=key;
   const held=new Map();
   for(const entry of [...track.children]){
    const i=+entry.dataset.index;
    if(entry.dataset.index===undefined||i!==keep&&i!==hot&&(i<first||i>=last))entry.remove();
    else held.set(i,entry);
   }
   const list=new Set([hot]);
   if(keep>=0)list.add(keep);
   for(let i=first;i<last;i++)list.add(i);
   let node=track.firstElementChild;
   for(const i of [...list].sort((a,b)=>a-b)){
    let item=held.get(i);
    if(!item){item=card(s.rows[i],i,s);track.insertBefore(item,node)}
    const picked=highlight&&i===hot;
    if(picked)revealPicture(item);
    item.classList.toggle('picked',picked);
    const link=item.firstElementChild,order=i===hot?0:-1;
    if(compact)attachLabel(link,s.rows[i]);
    if(link.tabIndex!==order)link.tabIndex=order;
    if(picked&&!link.hasAttribute('aria-current'))link.setAttribute('aria-current','true');
    if(!picked&&link.hasAttribute('aria-current'))link.removeAttribute('aria-current');
    node=item.nextElementSibling;
   }
   placeCards();
  }
  function apply(){
   if(mode!=='deck')return;
   activate(kind);
   if(db.search_ref&&!searchReady&&state[kind].q){
    const id=++lastQuery;
    loadSearch().then(()=>{
     if(id!==lastQuery||mode==='hidden')return;
     if(page===kind)renderList();else show(filtered(kind),0);
    }).catch(()=>{q('.lane-count').textContent='未能读取检索资料'});
   }else renderList();
  }
  function clear(){
   for(const k of actions)if(k in state[kind])state[kind][k]='';
   if(isOpen()&&page!==kind){show(filtered(kind),0);return}
   if(isOpen()){renderFilters();renderList()}else apply();
  }
  const search=()=>{state[kind].q=input.value;apply()};
  input.addEventListener('input',e=>{if(!e.isComposing)search()});
  input.addEventListener('compositionend',search);
  input.onkeydown=e=>{
   if(e.isComposing)return;
   if(e.key==='Enter'&&s.rows.length)location.hash=detailRoute(kind,s.rows[s.index].id);
   if(e.key==='Escape'){input.value='';search();input.blur()}
  };
  q('.more').onclick=()=>{activate(kind);openFinder()};
  q('.clear').onclick=clear;
  months.onclick=e=>{
   const btn=e.target.closest('button');if(!btn)return;
   const m=btn.dataset.period;
   state[kind].month=state[kind].month===m?'':m;apply();
  };
  el.addEventListener('click',e=>{
   if(e.target.closest('.retry'))clear();
   const stepper=e.target.closest('[data-delta]');
   if(stepper)moveBy(+stepper.dataset.delta);
   if(isOpen()&&e.target.closest('header')){
    if(focusLane!==kind&&s.rows[hot])location.hash=detailRoute(kind,s.rows[hot].id);
    else if(arc)roll.scrollTo({top:Math.max(0,s.index*step-arc.anchor),behavior:reduced.matches?'instant':'smooth'});
   }
  });

  roll.addEventListener('scroll',()=>{if(!flight&&!frame)frame=requestAnimationFrame(paint)},{passive:true});
  let hovered=null,hoverTimer=0;
  track.addEventListener('pointerover',e=>{
   if(isOpen()||e.pointerType==='touch')return;
   const item=e.target.closest('.index-card');
   if(item===hovered)return;
   clearTimeout(hoverTimer);hovered=item;
   if(item)hoverTimer=setTimeout(()=>{
    if(!isOpen()&&item.isConnected&&item.matches(':hover')){
     revealPicture(item);item.classList.add('preview');
    }
   },72);
  });
  track.addEventListener('pointerout',e=>{
   if(hovered&&!hovered.contains(e.relatedTarget)){
    clearTimeout(hoverTimer);hovered.classList.remove('preview');hovered=null;
   }
  });
  track.addEventListener('focusin',e=>revealPicture(e.target.closest('.index-card')));
  el.addEventListener('dragstart',e=>e.preventDefault());
  // Native overflow handles the index and the recessed stack. In the foreground
  // keep the earlier one-notch-to-one-record behaviour and the trackpad threshold.
  let accumulated=0,lastWheel=0;
  el.addEventListener('wheel',e=>{
   if(e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||!e.deltaY)return;
   if(!isOpen()||focusLane!==kind){
    if(!roll.contains(e.target)){
     e.preventDefault();roll.scrollBy(0,e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?visible:1));
    }
    return;
   }
   e.preventDefault();
   if(e.timeStamp-lastWheel>160||Math.sign(e.deltaY)!==Math.sign(accumulated))accumulated=0;
   lastWheel=e.timeStamp;
   accumulated+=e.deltaY;
   if(e.deltaMode||Math.abs(e.deltaY)>=44||Math.abs(accumulated)>=78){
    accumulated=0;moveBy(Math.sign(e.deltaY));
   }
  },{passive:false});
  new ResizeObserver(()=>{
   if(mode!=='hidden'&&db&&stamp)show(null,0);
  }).observe(roll);
  return s;
 }
 for(const kind of Object.keys(names))shelves[kind]=makeLane(kind);
 function update(activeRows,move=0){
  if(mode==='hidden')return;
  if(isOpen()&&move&&focusLane===page&&shelves[page].rows===activeRows){
   shelves[page].advance(activeRows.findIndex(row=>row.id===selected),move);
   return;
  }
  if(!isOpen())focusLane=page;
  for(const s of Object.values(shelves))s.show(s.kind===page?activeRows:null,move);
  motion();opening=false;
 }
 function key(e){
  const target=e.target.closest('.lane');
  const kind=target?.dataset.kind||focusLane;
  const s=shelves[kind];
  if(!s)return;
  if(!isOpen()&&['ArrowRight','ArrowLeft'].includes(e.key)){
   e.preventDefault();const next=e.key==='ArrowLeft'?'brews':'beans';
   activate(next);focusLane=next;
   shelves[next].track.querySelector('.picked a')?.focus({preventScroll:true});return;
  }
  if(isOpen()&&kind!==focusLane)return;
  if(!target&&isOpen()&&!['ArrowLeft','ArrowRight'].includes(e.key))return;
  const count=s.rows.length-1,i=isOpen()?s.index:(s.hot??s.index);
  const stride=Math.max(1,Math.floor(s.roll.clientHeight/(parseFloat(getComputedStyle(s.track).getPropertyValue('--step'))||116))-1);
  const n={ArrowUp:-1,ArrowDown:1,ArrowLeft:-1,ArrowRight:1,Home:-i,End:count-i,PageUp:-stride,PageDown:stride}[e.key];
  if(n===undefined||count<0)return;
  e.preventDefault();if(!isOpen()){activate(kind);focusLane=kind}
  moveBy(n+i-s.index);
  if(e.key==='Home'||e.key==='End')s.roll.scrollTop=e.key==='Home'?0:s.roll.scrollHeight;
  if(target)s.track.querySelector('.picked a')?.focus({preventScroll:true});
 }
 function tabTarget(k){
  const s=shelves[k];
  const next=s.rows[s.hot]||s.rows[s.index];
  return next?detailRoute(k,next.id):'#/'+k;
 }
 return {layout,update,key,tabTarget,entries:k=>shelves[k].rows,reveal:k=>shelves[k].reveal(),invalidate:()=>Object.values(shelves).forEach(s=>s.reset())};
}


/* Coffee folios. The public app owns routes, filters, real IDs and details. */
(()=>{
'use strict';
const body=document.body;
const q=s=>document.querySelector(s);
const group=(s,el=document)=>Array.from(el.querySelectorAll(s));
const mobile=matchMedia('(max-width:640px)');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const icon=(path,extra='')=>`<svg ${extra} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65">${path}</svg>`;
const searchIcon=icon('<circle cx="10" cy="10" r="7.5"/><path d="m16 16 5 5"/>');
const arrow=icon('<path d="M2 12h20m-7-7 7 7-7 7"/>');
const closeIcon=icon('<path d="m5 5 14 14M5 19 19 5"/>');
const sun=icon('<circle cx="12" cy="12" r="4.7"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4"/>','class="sun"');
const moon=icon('<path d="M21 14a9.3 9.3 0 0 1-11-11A9.3 9.3 0 1 0 21 14Z"/>','class="moon"');
body.classList.add('edition');
body.insertAdjacentHTML('beforeend',`
 <div id="topline">
  <a class="wordmark" href="#/impressions" aria-label="Pour Over Database · 印象"><span></span></a>
  <div class="tools">
   <a id="return" href="#/brews" aria-label="返回卡片">${arrow}<span>返回卡片</span></a>
   <button id="magnify" hidden type="button" aria-controls="quick-lookup" aria-expanded="false" aria-label="搜索">${searchIcon}</button>
   <label id="quick-lookup">${searchIcon}<input id="quick-text" type="search" autocomplete="off" aria-label="文字检索" placeholder="搜索冲煮"></label>
   <button type="button" id="quick-reset" hidden><span>取消筛选</span>${closeIcon}</button>
   <button id="find" type="button" aria-controls="finder" aria-expanded="false" aria-label="检索与筛选">${icon('<path d="M3 6h18M3 12h18M3 18h18"/><path d="M8 3v6m8 0v6m-6 0v6" stroke-width="3"/>')}<span>筛选</span><i hidden></i></button>
  </div>
 </div>
 <div id="footline">
  <div id="counter" aria-label="当前记录与总数"></div><div id="chapters"></div>
  <div class="winds"><button id="previous" aria-label="上一条">${arrow}</button><button id="following" aria-label="下一条">${arrow}</button></div>
 </div>
 <div id="shade" hidden></div>
 <aside id="finder" role="dialog" aria-modal="true" aria-labelledby="finder-name" hidden>
  <header><h2 id="finder-name"></h2><button id="dismiss" aria-label="收起检索">${closeIcon}</button></header>
  <div id="jumps"></div><div class="catalog"></div>
  <footer><span id="published"></span><div id="compact-tools"></div><button id="see-results" type="button">浏览卡片 ${arrow}</button></footer>
 </aside>`);
const nav=q('#sidebar nav'),theme=q('#theme-switch');
q('#chapters').append(nav);
q('.tools').append(theme);
theme.innerHTML=sun+moon;
theme.title='切换明暗';
q('#published').append(q('#updated'));
q('#finder .catalog').append(q('#filters'),q('#list'));
const finder=q('#finder');
const collection=nav.querySelector('[data-page="brews"]');
collection.dataset.page='collection';collection.textContent='冲煮 · 豆库';
nav.querySelector('[data-page="beans"]').remove();
collection.addEventListener('click',e=>{
 if(isReader()&&inCollection()&&!e.defaultPrevented&&!e.ctrlKey&&!e.metaKey&&!body.classList.contains('studio-page')){
  e.preventDefault();location.hash='#/'+page;
 }
});
const spread=createColumns({searchIcon,arrow,filterIcon:q('#find svg').outerHTML,notes,activate,openFinder,moveBy});

const fmt=date=>String(date||'').replaceAll('-','.');
const dateOf=r=>page==='beans'?val(coffee(r).roast_date):val(brew(r).brew_date);
const inCollection=()=>page==='beans'||page==='brews';
const inDeck=()=>body.dataset.view==='deck';
const isReader=()=>body.dataset.view==='read';

// On a phone the two chapter links also label the two rings below them.
const narrow=matchMedia('(max-width:875px)');
const sections=['brews','beans'];
const tabs=sections.map((key,i)=>{
 const a=document.createElement('a');
 a.className='ring-tab';a.dataset.page=key;a.href='#/'+key;
 a.textContent=i?'豆单':'冲煮';
 a.addEventListener('click',e=>{
  if(e.defaultPrevented||e.metaKey||e.ctrlKey||body.classList.contains('studio-page'))return;
  if(!inCollection())return;
  e.preventDefault();
  if(isReader()){
   location.hash=key===page?'#/'+key:spread.tabTarget(key);
  }else if(key!==page){
   activate(key);renderFilters();renderList();
  }
 });
 collection.before(a);return a;
});
const magnify=q('#magnify'),lookup=q('#quick-lookup'),reset=q('#quick-reset');
const filterKeys=['q','month','bean','roaster','country','process_category'];
const hasFilters=kind=>filterKeys.some(key=>state[kind]?.[key]);
function syncFilterButtons(){
 const active=inCollection(),phone=narrow.matches;
 const applied=active&&hasFilters(page);
 reset.hidden=!active||(phone?!sections.some(hasFilters):!isReader());
 reset.classList.toggle('filtered',applied);
 magnify.classList.toggle('filtered',active&&!!state[page].q);
 q('#find i').hidden=phone||!applied;
}
function toggleSearch(show){
 magnify.setAttribute('aria-expanded',String(show));
 body.classList.toggle('quick-open',show);
 lookup.hidden=!inCollection()||(narrow.matches?!show:!isReader());
 if(show)q('#quick-text').focus({preventScroll:true});
}
function syncHeader(){
 toggleSearch(false);
 const active=inCollection(),phone=narrow.matches;
 magnify.hidden=!phone;
 reset.ariaLabel=phone?'重置冲煮和豆单的全部筛选':'取消筛选';
 syncFilterButtons();
 q('#find').hidden=!phone&&(!active||!isReader())&&page!=='terms';
 // Search and filters return to the last archive even when all four
 // chapter links are evenly spaced on the cover or flavour wheel.
 const archive=active?page:collection.hash.split('/')[1];
 body.dataset.archive=archive==='beans'?'beans':'brews';
 const target=body.dataset.archive==='beans'?'豆单':'冲煮';
 magnify.ariaLabel='搜索'+target;q('#find').ariaLabel=target+'筛选与排序';
 for(const link of tabs)link.title=link.textContent;
 if(active){
  q('#quick-text').value=state[page].q;
  q('#quick-text').placeholder=page==='beans'?'检索豆名、产地、状态':'检索冲煮记录';
  for(const a of tabs){
   const key=a.dataset.page;
   a.setAttribute('aria-current',key===page?'page':'false');
   if(key===page)a.href=collection.hash;
   a.title=key===page&&isReader()?'返回卡片总览':a.textContent;
  }
 }
 // The layout controls remain accessible from the filter drawer.
 const arrange=q('#arrange');
 if(arrange){
  const mobileSlot=q('#compact-tools'),tools=q('.tools');
  if(phone&&active&&arrange.parentNode!==mobileSlot)mobileSlot.prepend(arrange);
  if((!phone||!active)&&arrange.parentNode!==tools)tools.insertBefore(arrange,theme);
 }
}
narrow.addEventListener('change',syncHeader);
function archiveTool(action){
 if(narrow.matches&&!inCollection()){
  // A synchronous route keeps the phone's keyboard gesture when entering
  // from the cover or the flavour wheel. Return to the last archive.
  history.pushState(history.state,'',collection.hash||'#/brews');
  route();
 }
 action();
}
magnify.onclick=()=>archiveTool(()=>toggleSearch(lookup.hidden));
document.addEventListener('pointerdown',e=>{
 if(body.classList.contains('quick-open')&&!e.target.closest('#quick-lookup,#magnify'))toggleSearch(false);
},true);
finder.addEventListener('click',e=>{
 const section=e.target.closest('button[data-studio]');
 if(section){closeFinder(false);nav.querySelector('[data-section="'+section.dataset.studio+'"]')?.click()}
});

const valid=f=>f.status==='approved'&&/^#[0-9a-f]{6}$/i.test(f.hex);
const nameOf=r=>val(coffee(r).product_name)||val(coffee(r).farm)||'未命名咖啡豆';
let rows=[],position=0,lastInboxFocus,readingTimer=0;
const lengthLabel=i=>String(i+1).padStart(3,'0');
const bounded=i=>Math.max(0,Math.min(i,rows.length-1));

const url=(row,review=false)=>'#/'+page+'/'+row.id+(review&&page==='brews'?'?tab=flavors':'');

let cache=new WeakMap();
function notes(r,kind=page){
 if(cache.has(r))return cache.get(r);
 const beans=kind==='beans';
 const links=(kind,id)=>flavorLinks[kind]?.get(String(id))||[];
 const own=links(kind,r.id),official=beans?own:links('beans',r.coffee_id);
 const personal=beans?[]:val(brew(r).personal_flavors)||[];
 const formal=val(coffee(r).flavors)||[];
 const reported=beans||!personal.length?formal:personal;
 const primary=own.filter(valid);
 const secondary=official.filter(valid);
 const usesFallback=!beans&&!primary.length&&secondary.length>0;
 const colors=usesFallback?secondary:primary;
 const source=beans||usesFallback||(!personal.length&&formal.length)?'官方风味':'个人风味';
 const labels=Array.isArray(reported)?reported:reported?[reported]:[];
 const linked=usesFallback?official:own;
 const result={colors,source,labels,linked};
 cache.set(r,result);
 return result;
}

function navigate(m){
 stopContour();
 Paper.disconnect();
 cancelReading();
 if(!finder.hidden)closeFinder(false);
 const view=page==='impressions'?'welcome':page==='flavors'?'palette':inCollection()&&!m?.[2]?'deck':'read';
 spread.layout(inCollection()?view:'hidden',page);
 body.dataset.view=view;
 // Hold each chapter's open record until the visitor explicitly closes it.
 if(inCollection())remember();
 if(inCollection()){tab=0;q('.workspace').scrollTop=0}
 q('.workspace').hidden=view!=='read';
 q('#return').hidden=view!=='read'||!inCollection();
 q('#return').href='#/'+page;
 syncHeader();
 q('.winds').hidden=q('#counter').hidden=true;
 if(page==='flavors')q('#main').scrollTop=0;

 if(view!=='read'){q('#detail').replaceChildren();timelinePayloads.clear()}
 window.scrollTo({top:0,behavior:'instant'});
}
function remember(){
 collection.href=isReader()?location.hash:'#/'+page;
 for(const link of tabs)if(link.dataset.page===page)link.href=collection.hash;
}
function activate(kind){
 if(!inDeck()||!inCollection()||page===kind)return;
 page=kind;body.dataset.page=kind;selected=selections[kind]||0;
 rows=spread.entries(kind);position=Math.max(0,rows.findIndex(r=>r.id===selected));
 history.replaceState(history.state,'','#/'+page);
 q('#title').textContent=kind==='beans'?'豆库':'冲煮';
 remember();syncHeader();
}
function updateCounter(){
 q('#counter').innerHTML=`<b>${rows.length?lengthLabel(position):'—'}</b><span> / ${String(rows.length).padStart(3,'0')}</span>`;
 q('#previous').disabled=position<=0;q('#following').disabled=position>=rows.length-1;
 if(q('#quick-text').value!==state[page].q)q('#quick-text').value=state[page].q;
 syncFilterButtons();
}
function present(next){
 cancelReading();
 rows=next;
 position=Math.max(0,rows.findIndex(r=>r.id===selected));
 q('#jumps').replaceChildren();
 if(page==='terms')return false;
 updateCounter();

 if(!inDeck()){
  spread.update(rows);
  if(isReader()&&rows[position]&&location.hash.split('?')[0]!==url(rows[position])){
   history.replaceState(history.state,'',url(rows[position],tab===1));remember();
  }
  return false;
 }
 spread.update(rows);
 if(!finder.hidden)shortcuts();
 return true;
}
// Same quick jumps as the light studies, now attached to the searchable catalog.
function shortcuts(){
 if(!inCollection())return;
 const favorites=page==='brews'?['树莓','黄桃','苹果','薰衣草']:['莓果','橙子','黄桃','黑加仑'];
 const chosen=[];
 for(const name of favorites){
  const i=rows.findIndex((r,i)=>!chosen.some(item=>item.i===i)&&notes(r).colors.some(f=>f.name===name));
  if(i>=0)chosen.push({i,name});
 }
 q('#jumps').innerHTML=chosen.map(({i,name})=>{
  const r=rows[i],f=notes(r).colors.find(x=>x.name===name);
  return `<button data-jump="${i}" title="${esc(title(r))}"><span class="flavor-card" style="${Folio.swatch(f)}">${esc(f.name)}</span> <time>${fmt(dateOf(r)).slice(5)}</time></button>`;
 }).join('');
}
q('#jumps').onclick=e=>{
 const b=e.target.closest('[data-jump]');if(!b)return;
 const i=Number(b.dataset.jump);closeFinder();
 if(i===position)location.hash=url(rows[i],true);else moveBy(i-position);
};
function draw(movement=0){
 updateCounter();
 if(inCollection())spread.update(rows,movement);
}

// Keep the last fully mounted recipe until the next record is ready.
let readingVersion=0,lastTurn=-Infinity,warmup=0;
// Budget the expensive background redraws for pauses in active input.
// Keep the already drawn surface in place. The separate Impression scene
// continues to run and receives no messages from this handler.
let previousInput=-Infinity,previousSignal=-Infinity;
function paceBackground(){
 if(body.dataset.view!=='read'&&body.dataset.view!=='deck')return;
 const now=performance.now(),gap=now-previousInput;
 previousInput=now;
 if(gap>120||now-previousSignal<105)return;
 previousSignal=now;
 document.getElementById('impression-background')?.contentWindow?.postMessage({type:'impression:interacting'},location.origin);
}
for(const event of ['pointermove','wheel','touchmove'])addEventListener(event,paceBackground,{passive:true,capture:true});
const readingPane=q('.workspace');
function cancelReading(){
 ++readingVersion;clearTimeout(readingTimer);clearTimeout(warmup);
 readingPane.classList.remove('switching');
}
function queueReading(entry,delta){
 // Do not request JSON, images or controls for every record in a fast burst.
 const token=++readingVersion,chapter=page;
 const now=performance.now(),gap=now-lastTurn;
 // Allow for wheel dispatch jitter (one frame) inside a burst. A single
 // turn or very fast trackpad input still responds earlier.
 const quiet=gap<150?Math.round(Math.min(94,Math.max(gap<30?62:79,gap+17))):74;
 lastTurn=now;
 clearTimeout(readingTimer);clearTimeout(warmup);
 readingPane.classList.add('switching');
 const current=()=>token===readingVersion&&chapter===page&&selected===entry.id&&isReader();

 // Begin the verified JSON fetch just ahead of the commit, once inputs
 // appear to have stopped. Keep a single load for repeated requests.
 if(!entry.detailLoaded&&!reduced.matches){
  warmup=setTimeout(()=>{if(current())loadDetail(entry).catch(()=>{})},Math.max(0,quiet-10));
 }
 readingTimer=setTimeout(async()=>{
  if(!current())return;
  try{await loadDetail(entry)}catch{
   if(current()){cancelReading();renderDetail(entry)}
   return;
  }
  if(!current())return;
  tab=0;renderDetail(entry);
  readingPane.classList.remove('switching');
  if(!reduced.matches){
   const dy=5*Math.sign(delta);
   for(const node of group('#detail .lead-sheet > :is(.detail-layout,.bean-layout,.bean-flavor-fields),#detail .after-sheet')){
    node.animate([{opacity:.72,translate:'0 '+dy+'px'},{opacity:1,translate:'0 0'}],
      {duration:118,easing:'cubic-bezier(.2,.74,.24,1)'});
   }
  }
 },reduced.matches?0:quiet);
}
function moveBy(n){
 if(!inCollection()||!rows.length)return;
 const next=bounded(position+n);
 if(position===next){if(inDeck())spread.reveal(page);return}
 const delta=next-position;
 position=next;selections[page]=selected=rows[position].id;
 if(!finder.hidden){
  const old=q('#list-results .active');old?.classList.remove('active');old?.removeAttribute('aria-current');
  const link=q('#list-results a[href="'+url(rows[position])+'"]');link?.classList.add('active');link?.setAttribute('aria-current','true');
 }
 if(isReader()){
  spread.update(rows,delta);
  history.replaceState(history.state,'',url(rows[position]));remember();
  queueReading(rows[position],delta);
 }else draw(delta);
}
function hasBrews(id){
 return db.brews.some(row=>String(row.coffee_id)===String(id));
}
function openBeanBrews(){
 if(page!=='beans'||!isReader()||!hasBrews(selected))return;
 const filter=state.brews;
 for(const k of Object.keys(filter))if(!['sort','desc'].includes(k))filter[k]='';
 filter.bean=String(selected);
 const first=filtered('brews')[0];
 if(first)location.hash='#/brews/'+first.id;
}
// Indent each equipment line only as far as the arc actually extends at
// that height. Long titles and the optional gallery push the lines down.
// No scroll listeners or per-frame layout measurements are necessary.
let contourObserver,contourFrame;
function stopContour(){
 contourObserver?.disconnect();
 cancelAnimationFrame(contourFrame);
}
function fitContour(){
 stopContour();
 if(!narrow.matches||!isReader()||!inCollection())return;
 const sheet=q('#detail .lead-sheet'),ring=q('#spread');
 if(!sheet||!sheet.querySelector('.record-head'))return;
 const equipment=sheet.querySelector('.equipment-summary');
 const lines=equipment?group('.summary-line',equipment):group('.fields .field',sheet).slice(0,3);
 const photo=sheet.querySelector('#reader-photo');
 if(photo)lines.unshift(photo);
 function fit(){
  if(!sheet.isConnected||!narrow.matches)return;
  const w=ring.clientWidth,h=ring.clientHeight,t=sheet.getBoundingClientRect().top;
  if(!w||!h)return;
  const r=(w*w+h*h)/(2*w);
  const indent=y=>y<h?Math.ceil(w-r+Math.sqrt(Math.max(0,r*r-y*y))):0;
  const bounds=lines.map(line=>line.getBoundingClientRect());
  const room=equipment&&Math.max(0,Math.ceil(h+t-equipment.getBoundingClientRect().top));
  for(let i=0;i<lines.length;i++){
   if(bounds[i].height)lines[i].style.setProperty('--indent-at-row',indent(Math.max(0,bounds[i].top-t))+'px');
  }
  if(equipment)equipment.style.setProperty('--arc-remain',room+'px');
 }
 contourObserver=new ResizeObserver(()=>{
  cancelAnimationFrame(contourFrame);
  contourFrame=requestAnimationFrame(fit);
 });
 for(const el of [ring,sheet.querySelector('.record-head'),...lines])if(el)contourObserver.observe(el);
 fit();
}
narrow.addEventListener('change',fitContour);
function mounted(r){
 if(!inCollection())return;
 Leaves.prepare(r);
 // Prefetch only adjacent detail JSON, never gallery assets or editor models.
 clearTimeout(warmup);
 if(isReader()&&!navigator.connection?.saveData){
  const token=readingVersion;
  warmup=setTimeout(()=>{
   if(token!==readingVersion||!isReader()||selected!==r.id||document.hidden)return;
   for(const j of [position-1,position+1]){
    const row=rows[j];
    if(row?.detail_ref&&!row.detailLoaded)loadDetail(row).catch(()=>{});
   }
  },240);
 }
 const jump=q('#bean-brews');
 if(jump&&!hasBrews(r.id)){
  jump.disabled=true;
  jump.textContent='暂无冲煮记录';
 }
 const pane=q('.workspace');
 const name=q('#detail .brew-title-row h2,#detail .bean-title');
 const label=name&&Array.from(name.childNodes).find(node=>node.nodeType===Node.TEXT_NODE&&node.textContent===title(r));
 if(label){
  const holder=document.createElement('span');
  holder.className='record-name';
  holder.innerHTML=`<span>${esc(val(coffee(r).roaster)||'未知烘焙商')}</span><span class="record-dot"> · </span><span class="product">${esc(nameOf(r))}</span>`;
  label.replaceWith(holder);
  const metadata=name.querySelector('.bean-desktop-meta');
  if(metadata)metadata.textContent=metadata.textContent.replace(/^ · /,'');
 }
 pane.classList.remove('switching');
 pane.scrollTop=0;
 fitContour();
 const review=location.hash.includes('?tab=flavors');
 if(review){
  const place=()=>{const el=q('.review-field');if(el&&selected===r.id&&isReader()&&location.hash.includes('?tab=flavors'))pane.scrollTop+=el.getBoundingClientRect().top-pane.getBoundingClientRect().top-28};
  requestAnimationFrame(place);
  const timeline=q('#detail .timeline-frame');
  if(timeline){
   const observer=new ResizeObserver(place);
   observer.observe(timeline);
   const end=()=>observer.disconnect();
   pane.addEventListener('wheel',end,{once:true,passive:true});
   pane.addEventListener('pointerdown',end,{once:true});
   setTimeout(end,1250);
  }
 }
}

function markDrawer(open){
 q('#shade').hidden=!open;finder.hidden=!open;
 q('#find').setAttribute('aria-expanded',String(open));
 for(const node of [q('#topline'),q('#main'),q('#footline')])node.inert=open;
 body.classList.toggle('finding',open);
}
function openFinder(){
 toggleSearch(false);
 const slot=q('#compact-tools');
 if(body.classList.contains('studio')&&!slot.querySelector('[data-studio]')){
  for(const button of group('button[data-section]',nav)){
   const action=document.createElement('button');
   action.type='button';action.dataset.studio=button.dataset.section;
   action.textContent=button.textContent;slot.append(action);
  }
 }
 lastInboxFocus=document.activeElement;
 if(inDeck()){
  renderFilters();rows=filtered();
  position=Math.max(0,rows.findIndex(r=>r.id===selected));
 }
 q('#finder-name').textContent=page==='beans'?(narrow.matches?'豆单筛选':'豆库索引'):page==='terms'?'词条索引':narrow.matches?'冲煮筛选':'冲煮索引';
 q('#see-results').hidden=!inCollection();
 shortcuts();markDrawer(true);
 if(inCollection())paintFinder(rows);
 const item=q('#list-results .active');
 if(item){
  const offset=item.getBoundingClientRect().top-item.parentElement.getBoundingClientRect().top;
  if(offset>item.parentElement.clientHeight-item.offsetHeight)item.parentElement.scrollTop+=offset;
 }
 if(!mobile.matches)q('#finder input[data-filter=q]')?.focus({preventScroll:true});else q('#dismiss').focus({preventScroll:true});
}
function closeFinder(focus=true){
 closeSelect();closePopovers();
 q('.mobile-filter-menu')?.removeAttribute('open');
 markDrawer(false);
 if(focus&&lastInboxFocus?.isConnected)lastInboxFocus.focus({preventScroll:true});
}
const quick=q('#quick-text');
function quickSearch(){
 if(!inCollection())return;
 state[page].q=quick.value;
 syncFilterButtons();
 const field=q('#finder [data-filter=q]');
 if(field)field.value=quick.value;
 renderList();
}
quick.addEventListener('input',e=>{if(!e.isComposing)quickSearch()});
quick.addEventListener('compositionend',quickSearch);
quick.addEventListener('keydown',e=>{
 if(e.isComposing)return;
 if(e.key==='Enter'&&rows.length){quick.blur();toggleSearch(false);location.hash=url(rows[position])}
 if(e.key==='Escape'){e.preventDefault();quick.value='';quickSearch();quick.blur();toggleSearch(false)}
});
reset.onclick=()=>{
 if(!inCollection())return;
 // The compact bar serves both collections. Keep the established per-column
 // reset on desktop and leave sorting and the current record untouched.
 for(const kind of narrow.matches?sections:[page]){
  for(const key of filterKeys)if(key in state[kind])state[kind][key]='';
 }
 if(narrow.matches)toggleSearch(false);
 quick.value='';renderFilters();renderList();
};
q('#find').onclick=()=>archiveTool(openFinder);
q('#shade').onclick=q('#dismiss').onclick=()=>closeFinder();
q('#see-results').onclick=()=>{closeFinder();location.hash='#/'+page};
finder.addEventListener('click',e=>{
 const link=e.target.closest('a.item');
 if(!link||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 closeFinder(false);
 if(location.hash===link.hash)q('.workspace').scrollTop=0;
});
q('#previous').onclick=()=>moveBy(-1);q('#following').onclick=()=>moveBy(1);

document.addEventListener('keydown',e=>{
 if(body.classList.contains("studio-page")||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||q('#welcome')||q('#lightbox').open)return;
 if(!finder.hidden){
  if(e.key==='Escape'&&!openSelect&&!q('#bean-panel:not([hidden]),.mobile-filter-menu[open]')){
    e.preventDefault();closeFinder();
  }
  if(e.key==='Tab'){
   const focus=group('a,button,input,summary,[tabindex="0"]',finder).filter(el=>el.getClientRects().length&&!el.disabled);
   const i=focus.indexOf(document.activeElement);
   if(e.shiftKey&&i===0||!e.shiftKey&&i===focus.length-1){e.preventDefault();focus[e.shiftKey?focus.length-1:0]?.focus()}
  }
  return;
 }
 if(e.target.closest('input,select,textarea,[role=combobox],summary,[role=tab],dialog')||document.querySelector('dialog[open]')||openSelect)return;
 if(!inCollection())return;
 if(e.key==='/'){e.preventDefault();if(narrow.matches)toggleSearch(true);else openFinder();return}
 if(e.key==='Escape'&&isReader()){location.hash='#/'+page;return}
 spread.key(e);

},true);

q('.workspace').setAttribute('aria-label','记录详情');
q('.workspace').tabIndex=0;

window.album={navigate,present,mounted,openBeanBrews,redrawIndex(){cache=new WeakMap();spread.invalidate()},refresh(){rows=filtered();position=Math.max(0,rows.findIndex(row=>row.id===selected));draw()},redraw(){spread.invalidate();draw()}};
Leaves.init();
})();
