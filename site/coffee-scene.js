// Visual scene only; use a descriptive filename that is not an analytics-filter match.
(()=>{
 let colors=[],version='',current='impressions';
 const background=document.createElement('iframe');background.id='impression-background';background.title='装饰性色块背景';background.tabIndex=-1;background.setAttribute('aria-hidden','true');document.body.prepend(background);
 const foreground=document.createElement('iframe');foreground.id='impression-page';foreground.title='印象';document.body.append(foreground);
 let optics=null;
 function sendOptics(){background.contentWindow?.postMessage({type:'impression:optics',optics},location.origin)}
 window.setAlbumGlass=value=>{optics=value;sendOptics()};
 function theme(){return document.documentElement.dataset.theme||'dark'}
 function send(frame){frame.contentWindow?.postMessage({type:'impression:data',colors,theme:theme()},location.origin)}
 function sync(){for(const f of [background,foreground])f.contentWindow?.postMessage({type:'impression:theme',theme:theme()},location.origin)}
 let pending=false;
 function measure(){pending=false;
      background.contentWindow?.postMessage({type:'impression:safe-top',top:Math.round(innerHeight*.22)},location.origin);
     }
     function schedule(){if(!pending){pending=true;requestAnimationFrame(measure)}}
 // Both impression views already exist. Slide the original painting into
// the softer, low-resolution background while the live archive is mounting.
// Never snapshot the page or run a full-screen animated blur.
let arrival=null;
function enterArchive(next,fromPanel=false){
 const toCover=next==='impressions'&&(current!=='impressions'||fromPanel);
 const toCards=current==='impressions'&&document.body.dataset.view==='welcome'&&['brews','beans'].includes(next);
 arrival?.();
 if((!toCover&&!toCards)||document.hidden||
    matchMedia('(prefers-reduced-motion:reduce)').matches||!foreground.animate)return;
 const sheet=document.getElementById('spread');
 if(!toCover&&!sheet)return;
 const effects=[];
 const play=(node,frames,duration,easing='cubic-bezier(.31,.08,.25,1)')=>{
  if(!node?.animate)return;
  const animation=node.animate(frames,{duration,fill:'both',easing});
  effects.push(animation);return animation;
 };
 function reset(){
  if(arrival!==reset)return;
  arrival=null;
  for(const animation of effects)animation.cancel();
  foreground.hidden=current!=='impressions';
  background.hidden=current==='impressions';
  foreground.inert=false;
  foreground.style.removeProperty('z-index');
  foreground.style.removeProperty('pointer-events');
 }
 arrival=reset;
 try{
  foreground.hidden=false;
  const cover=foreground.contentDocument;
  if(toCover){
   // The original artwork stays interactive while it settles over the backdrop.
   background.hidden=false;
   const settle=play(foreground,[
    {opacity:0,transform:'translate(-2.4%,-1.6%) scale(1.065)'},
    {opacity:1,transform:'none'}
   ],210,'cubic-bezier(.22,.61,.36,1)');
   play(cover?.querySelector('.identity'),[
    {opacity:0,translate:'0 6px'},{opacity:1,translate:'0 0'}
   ],210,'ease-out');
   settle.onfinish=reset;settle.oncancel=reset;
   return;
  }
  foreground.inert=true;
  foreground.style.zIndex='1';foreground.style.pointerEvents='none';
  for(const node of cover?.querySelectorAll('.identity,#tooltip')||[]){
   play(node,[{opacity:1,translate:'0 0'},{opacity:0,translate:'0 -12px'}],116,'ease-out');
  }
  play(foreground,[{opacity:1,transform:'none'},{opacity:0,transform:'translate(-6.8%,-3.4%) scale(1.15)'}],237);
  play(background,[{transform:'translate(3%,2%) scale(1.08)'},{transform:'none'}],307);
  const rise=[{opacity:0,transform:'translateY(52px)'},{opacity:.9,transform:'translateY(7px)',offset:.77},{opacity:1,transform:'none'}];
  play(document.querySelector('#main .workspace'),rise,294);
  const last=play(sheet,rise,318);
  last.onfinish=reset;last.oncancel=reset;
 }catch{reset()}
}
// Closing an editor panel over the cover does not trigger a route change.
foreground.addEventListener('impression:reveal',()=>{
 if(current==='impressions')enterArchive(current,true);
});

 window.updateImpression=(data,page,v)=>{
  enterArchive(page);current=page;colors=data;foreground.hidden=page!=='impressions'&&!arrival;background.hidden=!arrival&&!['brews','beans','flavors'].includes(page);
  if(version!==v){version=v;background.src='./impression/index.html?background=1&theme='+theme()+'&v='+v;foreground.src='./impression/index.html?theme='+theme()+'&v='+v}
  schedule();
 };
 addEventListener('message',e=>{
  if(e.origin!==location.origin)return;
  const frame=[background,foreground].find(f=>f.contentWindow===e.source);if(!frame)return;
  if(e.data?.type==='impression:ready'){send(frame);if(frame===background)sendOptics();schedule()}
  if(frame===foreground&&e.data?.type==='impression:navigate'){
   const id=colors.some(c=>c.brew_id===e.data.id)?e.data.id:null;
   location.hash='#/brews'+(id?'/'+id:'')+(id&&e.data.flavors?'?tab=flavors':'');
  }
 });
 new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 
 document.addEventListener('load',schedule,true);addEventListener('resize',schedule);addEventListener('scroll',schedule,{passive:true});
})();
