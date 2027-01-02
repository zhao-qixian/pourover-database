const Leaves=(()=>{
 const q=(s,p=document)=>p.querySelector(s);
 const names={a:'双页',b:'留白'},piles={layer:'层叠',drift:'错落',fan:'横叠'};
 let layout,shelf;
 function init(){
  const bar=q('#topline');
  const entries=(set,attr)=>Object.entries(set).map(([id,name])=>
   `<button type="button" data-${attr}="${id}"><i></i>${attr==='study'?'':`<em class="${id}" aria-hidden="true"></em>`}${name}</button>`).join('');
  bar.insertAdjacentHTML('beforeend',`<div id="arrange"><button id="arrange-toggle" type="button" aria-expanded="false" title="切换总览和详情排版" aria-label="切换总览和详情排版"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.55"><path d="M4 8l8 4 8-4-8-4-8 4zm0 4 8 4 8-4M4 16l8 4 8-4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
  <div class="studies" hidden><small>卡片总览</small>${entries(piles,'stack')}<small>打开详情</small>${entries(names,'study')}</div></div>`);
  const menu=q('.studies'),btn=q('#arrange-toggle');
  q('.tools').insertBefore(q('#arrange'),q('#theme-switch'));
  function reveal(open){menu.hidden=!open;btn.setAttribute('aria-expanded',open)}

  function use(id,stack){
   layout=Object.hasOwn(names,id)?id:'a';
   shelf=Object.hasOwn(piles,stack)?stack:'drift';
   document.body.dataset.study=layout;document.body.dataset.stack=shelf;
   btn.title=btn.ariaLabel='切换排版，当前总览为'+piles[shelf]+'，详情为'+names[layout];
   menu.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',el.dataset.study===layout||el.dataset.stack===shelf));
   reveal(false);
  }
  const params=new URLSearchParams(location.search);
  let first=params.get('layout'),initial=params.get('stack');
  // Older builds persisted implicit defaults on every visit. From this edition
  // on, only a deliberate menu choice persists across visits.
  try{
   first??=localStorage.getItem('folio-chosen-layout');
   initial??=localStorage.getItem('folio-chosen-stack');
  }catch{}
  use(first,initial);

  btn.onclick=()=>reveal(menu.hidden);
  menu.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   const stack=b.dataset.stack,changed=stack&&stack!==shelf;
   use(b.dataset.study||layout,stack||shelf);
   try{localStorage.setItem(stack?'folio-chosen-stack':'folio-chosen-layout',stack?shelf:layout)}catch{}
   if(changed&&document.body.dataset.view==='deck'&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
    q('#spread').animate([{opacity:.68,translate:'0 5px'},{opacity:1,translate:'none'}],{duration:195,easing:'ease-out'});
   }
  };
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#arrange'))reveal(false)},true);
  document.addEventListener('keydown',e=>{if(!menu.hidden&&e.key==='Escape'){reveal(false);btn.focus();e.preventDefault()}},true);
  const body=document.body,pane=q('.workspace');
  // Geometry crosses the frame boundary only when a sheet changes. The
  // decorative frame owns its small displacement map and all moving pixels.
  const paneGlass=document.createElement('div');paneGlass.id='lens-edge';
  paneGlass.ariaHidden='true';document.body.append(paneGlass);
  const flat=matchMedia('(prefers-reduced-transparency:reduce)');
  let priorBox='',frame;
  function lens(){
   frame=0;
   const two=body.dataset.study==='a';
   if(body.dataset.view!=='read'||body.classList.contains('studio-page')||flat.matches){
    if(priorBox){priorBox='';window.setAlbumGlass(null)}
    return;
   }
   const r=pane.getBoundingClientRect(),x=r.left+4,y=r.top,w=r.width-8;
   if(w<=0)return;
   const areas=two?Array.from(pane.querySelectorAll('.lead-sheet,.after-sheet'),el=>{
    const {x,y,width,height}=el.getBoundingClientRect();return {x,y,width,height};
   }):[{x,y,width:w,height:innerHeight-y+100}];
   const box=[two?1:0,w,x,y,innerWidth,innerHeight,...areas.flatMap(s=>[s.y,s.height,s.x,s.width])].map(Math.round).join(',');
   if(box===priorBox)return;
   priorBox=box;
   Object.assign(paneGlass.style,{top:y+'px',width:w+'px',left:x+'px'});
   window.setAlbumGlass({two,y,w,areas});
  }
  flat.addEventListener('change',schedule);
  // During an inertial scroll keep the last optical surface. Recalculate only at rest.
  let settling=0;
  function schedule(){if(!frame&&!settling)frame=requestAnimationFrame(lens)}
  function resetLens(){settling=0;schedule()}
  function scrolling(){
   if(body.dataset.study!=='a')return;
   clearTimeout(settling);settling=setTimeout(resetLens,105);
  }
  const watch=new ResizeObserver(schedule);
  watch.observe(pane);watch.observe(q('#detail'));
  new MutationObserver(schedule).observe(body,{attributes:true,attributeFilter:['data-view','data-study','class']});
  new MutationObserver(schedule).observe(q('#detail'),{childList:true});
  pane.addEventListener('scroll',scrolling,{passive:true});
  pane.addEventListener('animationend',schedule);window.addEventListener('resize',schedule);schedule();
  const update=()=>pane.classList.toggle('at-end',pane.scrollHeight-pane.clientHeight-pane.scrollTop<3);
  pane.addEventListener('scroll',update,{passive:true});
  const resize=new ResizeObserver(update);resize.observe(q('#detail'));resize.observe(pane);
 }

 function prepare(r){
  const root=q('#detail');
  const layout=q('.detail-layout',root)||q('.bean-layout',root);
  if(!layout)return;
  const main=document.createElement('section');
  main.className='lead-sheet';layout.before(main);main.append(layout);
  const tastes=q('.bean-flavor-fields',root);
  if(tastes)main.append(tastes);
  const bottom=q('.text-fields',root)||q('.bean-records-panel',root);
  if(bottom){
   bottom.classList.add('after-sheet');
   const cut=document.createElement('div');cut.className='leaf-cut';cut.setAttribute('aria-hidden','true');
   cut.innerHTML='<span></span><i></i><span></span>';bottom.before(cut);
  }
  const source=q('.evidence .gallery',root);
  if(!source)return;
  const image=q('img.hero-image',source),sel=q('[data-gallery]',source);
  if(!image||!sel||sel.options.length<2)return;
  const deck=document.createElement('div');deck.className='photo-stack';image.before(deck);deck.append(image);
  function arrange(){
   for(const el of deck.querySelectorAll('.back-shot'))el.remove();
   const opts=Array.from(sel.options);
   const current=sel.selectedIndex;
   for(let n=Math.min(2,opts.length-1);n>0;n--){
    const idx=(current+n)%opts.length;
    const btn=document.createElement('button');btn.type='button';btn.className='back-shot photo-'+n;
    btn.setAttribute('aria-label','切换到'+opts[idx].textContent);
    const img=new Image();img.src=opts[idx].value;img.alt='';img.draggable=false;btn.append(img);
    btn.onclick=()=>{
     sel.selectedIndex=idx;sel.dispatchEvent(new Event('change',{bubbles:true}));
     const label=q('.select-trigger',source);
     if(label&&!label.childElementCount)label.textContent=opts[idx].textContent;
    };
    deck.append(btn);
   }
  }
  sel.addEventListener('change',arrange);arrange();
 }
 return {prepare,init};
})();
