// Visual scene only; use a descriptive filename that is not an analytics-filter match.
(()=>{
 let colors=[],version='',current='impressions';
 const background=document.createElement('iframe');background.id='impression-background';background.title='装饰性色块背景';background.tabIndex=-1;background.setAttribute('aria-hidden','true');document.body.prepend(background);
 const foreground=document.createElement('iframe');foreground.id='impression-page';foreground.title='印象';document.body.append(foreground);
 function theme(){return document.documentElement.dataset.theme||'dark'}
 function send(frame){frame.contentWindow?.postMessage({type:'impression:data',colors,theme:theme()},location.origin)}
 function sync(){for(const f of [background,foreground])f.contentWindow?.postMessage({type:'impression:theme',theme:theme()},location.origin)}
 let pending=false;
 function measure(){pending=false;let top;
  const flavor=document.querySelector('#flavor-frame');
  if(current==='flavors'&&flavor){const panel=flavor.contentDocument?.querySelector('.panel');if(panel)top=flavor.getBoundingClientRect().top+panel.getBoundingClientRect().top}
  else{const card=document.querySelector(innerWidth<=600?'#list-results .item':'.content-card');if(card)top=card.getBoundingClientRect().top}
  background.contentWindow?.postMessage({type:'impression:safe-top',top:Math.max(0,top??innerHeight*.4)},location.origin);
 }
 function schedule(){if(!pending){pending=true;requestAnimationFrame(measure)}}
 window.updateImpression=(data,page,v)=>{
  current=page;colors=data;foreground.hidden=page!=='impressions';background.hidden=!['brews','beans','flavors'].includes(page);
  if(version!==v){version=v;background.src='./impression/index.html?background=1&theme='+theme()+'&v='+v;foreground.src='./impression/index.html?theme='+theme()+'&v='+v}
  schedule();
 };
 addEventListener('message',e=>{
  if(e.origin!==location.origin)return;
  const frame=[background,foreground].find(f=>f.contentWindow===e.source);if(!frame)return;
  if(e.data?.type==='impression:ready'){send(frame);schedule()}
  if(frame===foreground&&e.data?.type==='impression:navigate'){
   const id=colors.some(c=>c.brew_id===e.data.id)?e.data.id:null;
   location.hash='#/brews'+(id?'/'+id:'')+(id&&e.data.flavors?'?tab=flavors':'');
  }
 });
 new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 new MutationObserver(schedule).observe(document.querySelector('#main'),{childList:true,subtree:true});
 document.addEventListener('load',schedule,true);addEventListener('resize',schedule);addEventListener('scroll',schedule,{passive:true});
})();
