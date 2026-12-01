const localComponent=location.pathname.includes('/component/');
const backgroundOnly=new URLSearchParams(location.search).get('background')==='1';
const svg=document.querySelector('#field'),layer=document.querySelector('#stones'),tip=document.querySelector('#tooltip'),ns='http://www.w3.org/2000/svg';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');let entries=[],active=null,touchSelected=null;
// Each closed spline has a separate silhouette; the fading edge is drawn by SVG,
// so the mouse hit area follows the actual pebble instead of a rectangular div.
function outline(seed,rx,ry){const pts=[];for(let i=0;i<9;i++){const a=i/9*Math.PI*2;const wobble=1+.075*Math.sin(i*2.1+seed)+.045*Math.cos(i*1.3+seed*2);pts.push([Math.cos(a)*rx*wobble,Math.sin(a)*ry*wobble])}let d=`M${pts[0].join(',')}`;for(let i=0;i<pts.length;i++){const p0=pts[(i+8)%9],p1=pts[i],p2=pts[(i+1)%9],p3=pts[(i+2)%9];d+=`C${p1[0]+(p2[0]-p0[0])/6},${p1[1]+(p2[1]-p0[1])/6} ${p2[0]-(p3[0]-p1[0])/6},${p2[1]-(p3[1]-p1[1])/6} ${p2[0]},${p2[1]}`}return d+'Z'}
const pageSeed=crypto.getRandomValues(new Uint32Array(1))[0];
let backgroundTop=innerHeight*.4;
function isLightColor(hex){const rgb=hex.match(/[\da-f]{2}/gi).map(v=>{const c=parseInt(v,16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4});return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.28}
function belongsBelow(hex){return isLightColor(hex)!==(document.documentElement.dataset.theme==='light')}
// The decorative view has its own composition; the interactive impression is unchanged.
function backgroundScatter(w,h,narrow){
 const rand=randomForLayout(),scale=narrow?Math.min(w/390,h/844):Math.min(w/1440,h/900),placed=[];
 return entries.map(e=>{
  const lower=belongsBelow(e.data.color),rx=(narrow?100+rand()*35:165+rand()*65)*scale,ry=(narrow?85+rand()*35:120+rand()*50)*scale;
  const dx=(narrow?16:30)*scale,dy=(narrow?21:34)*scale;
  let chosen,best=-Infinity;
  for(let j=0;j<350;j++){
   const x=w*(lower?-.08+rand()*.86:.34+rand()*.73);
   const minY=Math.max(h*.53,backgroundTop+ry*1.18+dy+40);
   const y=lower?minY+rand()*Math.max(h*.18,h*1.08-minY):h*(-.07+rand()*.64);
   let spacing=2;for(const p of placed)spacing=Math.min(spacing,Math.hypot((x-p.x)/(rx+p.rx),(y-p.y)/(ry+p.ry)));
   const target=Math.hypot(x/w-(lower?.25:.78),y/h-(lower?.85:.2));
   const score=spacing-target*.35+rand()*.06;
   if(score>best){best=score;chosen={x,y,rx,ry,seed:rand()*90,phase:rand(),duration:28000+rand()*16000,dx:lower?-dx:dx,dy:lower?-dy:dy,angle:-12+rand()*24}}
  }
  placed.push(chosen);return chosen;
 });
}
let lowerLayer,lowerGradient,lowerMaskRect;
if(backgroundOnly){
 const defs=svg.querySelector('defs');
 lowerGradient=document.createElementNS(ns,'linearGradient');lowerGradient.id='lower-safe-gradient';lowerGradient.setAttribute('gradientUnits','userSpaceOnUse');lowerGradient.setAttribute('x1','0');lowerGradient.setAttribute('x2','0');
 for(const [offset,color] of [['0','black'],['1','white']]){const stop=document.createElementNS(ns,'stop');stop.setAttribute('offset',offset);stop.setAttribute('stop-color',color);lowerGradient.append(stop)}
 const mask=document.createElementNS(ns,'mask');mask.id='lower-safe-mask';mask.setAttribute('maskUnits','userSpaceOnUse');mask.setAttribute('x','0');mask.setAttribute('y','0');mask.setAttribute('width','100%');mask.setAttribute('height','100%');
 lowerMaskRect=document.createElementNS(ns,'rect');lowerMaskRect.setAttribute('fill','url(#lower-safe-gradient)');mask.append(lowerMaskRect);defs.append(lowerGradient,mask);
 lowerLayer=document.createElementNS(ns,'g');lowerLayer.setAttribute('mask','url(#lower-safe-mask)');layer.append(lowerLayer);
}
function randomForLayout(){let n=pageSeed;return ()=>{n+=0x6D2B79F5;let t=n;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
function scatter(w,h,narrow){
 if(backgroundOnly)return backgroundScatter(w,h,narrow);
 const rand=randomForLayout(),scale=narrow?Math.min(w/390,h/844):Math.min(w/1440,h/900);
 const gap={x:w*(rand()<.5?.23:.77),y:h*(.3+rand()*.4),rx:w*.105,ry:h*.125};
 const result=[];
 for(let i=0;i<entries.length;i++){
  let rx=(narrow?110+rand()*38:185+rand()*70)*scale,ry=(narrow?92+rand()*42:135+rand()*55)*scale;
  let chosen;
  for(let attempt=0;attempt<12;attempt++){
   let best=-Infinity;
   for(let j=0;j<350;j++){
    const x=(-.045+rand()*1.09)*w,y=(-.045+rand()*1.09)*h;
    // Reserve a soft-edged empty island, including the drift envelope.
    if(Math.hypot((x-gap.x)/(rx*1.15+gap.rx+24*scale),(y-gap.y)/(ry*1.15+gap.ry+28*scale))<1.1)continue;
    let nearest=2;
    for(const p of result)nearest=Math.min(nearest,Math.hypot((x-p.x)/(rx+p.rx),(y-p.y)/(ry+p.ry)));
    const score=nearest+rand()*.035;
    if(score>best){best=score;chosen={x,y,rx,ry,seed:rand()*90,phase:rand(),duration:28000+rand()*16000,dx:(narrow?16:30)*scale,dy:(narrow?21:34)*scale,angle:-12+rand()*24}}
   }
   if(best>=.77)break;
   rx*=.96;ry*=.96;
  }
  result.push(chosen);
 }
 return result;
}
function placeTip(x,y){const r=tip.getBoundingClientRect();let left=x+20,top=y+20;if(left+r.width>innerWidth-12)left=x-r.width-18;if(top+r.height>innerHeight-12)top=y-r.height-18;tip.style.left=Math.max(12,Math.min(left,innerWidth-r.width-12))+'px';tip.style.top=Math.max(12,Math.min(top,innerHeight-r.height-12))+'px'}
function reveal(entry,x,y){if(active&&active!==entry)hide();active=entry;entry.motion.pause();const d=entry.data;document.querySelector('#tip-kind').textContent=d.kind;document.querySelector('#tip-hex').textContent=d.color;document.querySelector('.tip-source i').style.background=d.color;document.querySelector('#tip-label').textContent=d.label;document.querySelector('#tip-name').textContent=d.name;document.querySelector('#tip-date').textContent=d.date;document.querySelector('#tip-file').textContent=d.filename;document.querySelector('#tip-note').textContent=d.note;tip.hidden=false;placeTip(x,y)}
function hide(){if(active&&!reduced.matches&&!document.hidden)active.motion.play();active=null;tip.hidden=true;touchSelected=null}
function layout(){if(innerWidth<1||innerHeight<1)return;hide();const narrow=innerWidth<=600,w=innerWidth,h=innerHeight,positions=scatter(w,h,narrow);svg.setAttribute('viewBox',`0 0 ${w} ${h}`);if(backgroundOnly){lowerGradient.setAttribute('y1',Math.max(0,backgroundTop)+20);lowerGradient.setAttribute('y2',Math.max(0,backgroundTop)+100);lowerMaskRect.setAttribute('width',w);lowerMaskRect.setAttribute('height',h)}entries.forEach((e,i)=>{if(backgroundOnly)(belongsBelow(e.data.color)?lowerLayer:layer).append(e.base);const p=positions[i];e.base.setAttribute('transform',`translate(${p.x} ${p.y})`);e.path.setAttribute('d',outline(p.seed,p.rx,p.ry));e.motion?.cancel();const {dx,dy,angle}=p;e.motion=e.group.animate([{transform:`translate(${-dx*.4}px,${dy*.3}px) rotate(${angle-5}deg)`},{transform:`translate(${dx}px,${-dy}px) rotate(${angle+5}deg)`},{transform:`translate(${-dx}px,${dy*.6}px) rotate(${angle-2}deg)`},{transform:`translate(${-dx*.4}px,${dy*.3}px) rotate(${angle-5}deg)`}],{duration:p.duration,iterations:Infinity,easing:'ease-in-out'});e.motion.currentTime=p.phase*p.duration;if(reduced.matches||document.hidden)e.motion.pause()})}
function renderColors(data){hide();entries.forEach(e=>{e.motion?.cancel();e.base.remove()});entries=[];data.forEach((d,i)=>{const base=document.createElementNS(ns,'g'),group=document.createElementNS(ns,'a'),path=document.createElementNS(ns,'path');group.classList.add('stone');group.setAttribute('href',`#/brews/${d.brew_id}${d.kind==='个人风味'?'?tab=flavors':''}`);group.setAttribute('aria-label',`${d.kind}：${d.label}，${d.date}，${d.name}，打开冲煮记录`);group.setAttribute('aria-describedby','tooltip');group.setAttribute('tabindex',backgroundOnly?'-1':'0');if(backgroundOnly){group.removeAttribute('href');group.removeAttribute('aria-describedby');}path.classList.add('core');path.setAttribute('fill',d.color);path.setAttribute('fill-opacity','.88');path.setAttribute('filter','url(#soft-edge)');group.append(path);base.append(group);(backgroundOnly&&belongsBelow(d.color)?lowerLayer:layer).append(base);const entry={base,group,path,data:d,motion:null};entries.push(entry);group.addEventListener('pointerenter',ev=>{if(ev.pointerType==='mouse')reveal(entry,ev.clientX,ev.clientY)});group.addEventListener('pointermove',ev=>{if(active===entry&&ev.pointerType==='mouse')placeTip(ev.clientX,ev.clientY)});group.addEventListener('pointerleave',ev=>{if(ev.pointerType==='mouse'&&active===entry&&document.activeElement!==group)hide()});group.addEventListener('focus',()=>{const r=path.getBoundingClientRect();reveal(entry,Math.min(innerWidth-25,Math.max(25,r.x+r.width/2)),Math.min(innerHeight-25,Math.max(25,r.y+r.height/2)))});group.addEventListener('blur',()=>{if(active===entry)hide()});group.addEventListener('pointerdown',ev=>{if(ev.pointerType!=='mouse'){entry.firstTouch=touchSelected!==entry;reveal(entry,ev.clientX,ev.clientY);touchSelected=entry}});group.addEventListener('click',ev=>{ev.preventDefault();if(entry.firstTouch){entry.firstTouch=false;return}navigate(d.brew_id,d.kind==='个人风味')})});layout()}
addEventListener('resize',layout);reduced.addEventListener('change',layout);addEventListener('keydown',e=>{if(e.key==='Escape'){hide();document.activeElement?.blur()}});document.addEventListener('visibilitychange',()=>entries.forEach(e=>document.hidden?e.motion?.pause():!reduced.matches&&e!==active&&e.motion?.play()));document.addEventListener('pointerdown',e=>{if(!e.target.closest('.stone'))hide()});

// Keep the preview theme when entering its read-only archive or returning.

document.querySelector('main').addEventListener('click',e=>{
 if(backgroundOnly||e.defaultPrevented||e.target.closest('.stone,.title-link'))return;
 if(e.target===svg||e.target===layer||e.target===document.querySelector('main'))navigate();
});

addEventListener('message',e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.type==='impression:theme'&&['light','dark'].includes(e.data.theme)){const changed=document.documentElement.dataset.theme!==e.data.theme;document.documentElement.dataset.theme=e.data.theme;if(changed&&backgroundOnly&&entries.length)layout()}});

addEventListener('message',e=>{if(backgroundOnly&&e.source===parent&&e.origin===location.origin&&e.data?.type==='impression:safe-top'&&Number.isFinite(e.data.top)){const top=Math.max(0,e.data.top);if(Math.abs(top-backgroundTop)>2){backgroundTop=top;lowerGradient.setAttribute('y1',top+20);lowerGradient.setAttribute('y2',top+100)}}});

function navigate(id=null,flavors=false){
 if(backgroundOnly)return;
 if(localComponent)parent.postMessage({isStreamlitMessage:true,type:'streamlit:setComponentValue',value:{id,flavors,eventId:Date.now()},dataType:'json'},'*');
 else parent.postMessage({type:'impression:navigate',id,flavors},location.origin);
}
document.querySelector('.title-link').addEventListener('click',e=>{e.preventDefault();navigate()});
let lastColors='';
function receive(data){
 if(!data)return;
 const theme=data.theme==='light'?'light':'dark',changed=theme!==document.documentElement.dataset.theme;
 document.documentElement.dataset.theme=theme;
 const key=JSON.stringify(data.colors||[]);
 if(key!==lastColors){lastColors=key;renderColors(data.colors||[])}else if(changed&&backgroundOnly&&entries.length)layout();
}
addEventListener('message',e=>{
 if(e.source!==parent)return;
 if(e.data?.type==='impression:data'&&e.origin===location.origin)receive(e.data);
 if(localComponent&&e.data?.type==='streamlit:render'){
  receive(e.data.args.data);
  parent.postMessage({isStreamlitMessage:true,type:'streamlit:setFrameHeight',height:innerHeight||800},'*');
 }
});
if(localComponent&&!backgroundOnly)parent.postMessage({isStreamlitMessage:true,type:'streamlit:componentReady',apiVersion:1},'*');
else parent.postMessage({type:'impression:ready'},location.origin);
