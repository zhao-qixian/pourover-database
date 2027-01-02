/* Arrange the exported read-only controls without replacing their links or event handlers. */
const Paper=(()=>{
 const make=(tag,cls,children=[])=>{
  const element=document.createElement(tag);element.className=cls;
  element.append(...children.filter(Boolean));return element;
 };
 // Keep DOM order and keyboard order newest first. Position the next entry at
 // the smallest available vertical coordinate, breaking ties left to right.
 let observer;
 function disconnect(){
  observer?.disconnect();
  observer=null;
 }
 function pack(grid){
  const cards=Array.from(grid.children);
  function place(){
   if(!grid.isConnected||!grid.clientWidth)return;
   const style=getComputedStyle(grid);
   const columns=style.gridTemplateColumns.split(' ').length;
   const gap=parseFloat(style.columnGap)||0;
   const next=Array(columns).fill(0);
   const heights=cards.map(card=>card.getBoundingClientRect().height);
   cards.forEach((card,i)=>{
    const col=next.indexOf(Math.min(...next));
    card.style.gridColumn=(col+1)+' / span 1';
    card.style.top=next[col]+'px';
    next[col]+=heights[i]+gap;
   });
   grid.style.height=Math.max(0,Math.max(...next)-gap)+'px';
  }
  grid.classList.add('flow');
  // All cards initially occupy one track so their natural heights can be measured.
  place();
  observer=new ResizeObserver(place);
  for(const item of [grid,...cards])observer.observe(item);
 }

 function compactPhoto(header,photo,kind){
  if(!header||!photo?.querySelector('.hero-image'))return;
  const label=kind==='beans'?'豆卡':'截图';
  const toggle=make('button','show-photo',['查看'+label]);
  photo.id='reader-photo';
  toggle.type='button';
  toggle.setAttribute('aria-controls',photo.id);
  toggle.setAttribute('aria-expanded','false');
  toggle.onclick=()=>{
   const show=photo.classList.toggle('expanded');
   toggle.setAttribute('aria-expanded',String(show));
   toggle.textContent=(show?'收起':'查看')+label;
  };
  header.append(toggle);
 }
 function prepare(r){
  disconnect();
  const root=document.querySelector('#detail');
  const q=s=>root.querySelector(s);
  root.dataset.kind=page;
  if(page==='brews'&&q('.detail-layout')){
   const layout=q('.detail-layout'),guide=q('.rating-guide'),rating=q('.rating-row');
   const tasting=q('.text-fields'),panel=q('#tab-content');
   const gallery=q('.evidence'),meta=q('.brew-meta');
   if(!panel||!tasting||!rating)return;
   const evidence=meta?.firstElementChild;
   if(evidence&&gallery){evidence.className='source-name';gallery.append(evidence)}
   const heading=q('.brew-header');
   if(meta&&heading)meta.append(heading.firstElementChild);
   gallery?.querySelectorAll('option').forEach(option=>{
    const raw=option.textContent;
    option.title=raw;
    const match=raw.match(/^(end_)?(\d+)s(?:_archive)?\.png$/);
    if(match)option.textContent=(match[1]?'倒数 ':'第 ')+match[2]+' 秒';
   });
   heading?.remove();
   q('.narrow-photo')?.remove();
   panel.querySelector('hr')?.remove();
   // The public rating guide is already the second child of the score row.
   // Keep all six explanations underneath the score, including for unrated cups.
   tasting.append(rating);
   layout.after(tasting);
   // Header and recipe are one text column. The photograph starts at the title.
   const title=make('header','record-head',[q('.brew-title-row'),meta]);
   layout.querySelector('.detail-body').prepend(title);
   compactPhoto(meta,gallery,page);
   const tools=q('.equipment-summary');
   if(tools){
    tools.classList.add('data-group');
    for(const item of tools.querySelectorAll('.annotated-value')){
     if(item.firstElementChild?.textContent==='磨豆机'){
      const value=item.lastElementChild;value.textContent=value.textContent.replace(/幻刺pro/ig,'幻刺Pro');
     }
    }
   }
   // Preserve the public layout's two equipment rows and separate formula/temperature group.
   if(guide){
    guide.querySelector('h4').textContent='评分标准';
    for(const row of guide.querySelectorAll('li')){
     const parts=row.textContent.match(/^(\d+(?:\.\d+)?\s*-\s*\d+(?:\.\d+)?)\s+(.+)$/);
     if(parts)row.replaceChildren(make('b','',[parts[1].replace(/\s*-\s*/,'–')]),document.createTextNode(' '+parts[2]));
    }
   }
  }
  if(page==='beans'&&q('.bean-layout')){
   // Keep adjacent facts together even when a neighbouring value is missing.
   // Reuse the exported nodes so local editing still targets the same fields.
   const facts=q('.bean-information .fields');
   for(const key of ['region','varieties','roast']){
    const first=facts.querySelector('[data-field="'+key+'"]'),second=first.nextElementSibling;
    const pair=make('div','bean-pair');
    first.before(pair);
    pair.append(first,second);
   }
   if(!val(coffee(r).roast_level))facts.querySelector('[data-field=roast_level]').classList.add('unset');
   const heading=q('.bean-title'),meta=q('.bean-desktop-meta'),num=q('#bean-brews');
   const caption=num?.previousElementSibling;
   if(meta){
    meta.textContent=meta.textContent.replace(/^ · /,'');
    const band=make('div','bean-meta',[meta,caption,num]);
    const identity=make('header','record-head',[heading,band]);
    q('.bean-information').prepend(identity);
    compactPhoto(band,q('.bean-photo'),page);
   }
   q('.bean-mobile-meta')?.remove();
   q('.narrow-photo')?.remove();
   const photo=q('.bean-photo .photo-placeholder');
   if(photo){
    const label=(flavorLinks.beans.get(String(r.id))||[]).filter(f=>f.status==='approved'&&f.hex);
    photo.outerHTML=Folio.print(r,{colors:label});
   }
   const flavors=q('.bean-flavor-fields');
   if(flavors){
    // Keep each written description paired with the chips from the same source.
    for(const field of [...flavors.querySelectorAll(':scope>.field')]){
     const cards=field.nextElementSibling;
     const block=make('section','bean-tastes',[field,cards?.matches('.flavor-cards')?cards:null]);
     flavors.append(block);
    }
    q('.bean-layout').after(flavors);
   }
   const zone=q('.bean-records-panel');
   if(zone){
    const record=item=>db.brews.find(r=>r.id===Number(item.querySelector('.brew-card-text').hash.split('/').pop()));
    const day=item=>val(brew(record(item)).brew_date)||'';
    const cards=[...zone.querySelectorAll('.brew-card')].sort((a,b)=>day(b).localeCompare(day(a)));
    const records=make('div','journal-grid');
    for(const item of cards){
     const link=item.querySelector('a.brew-card-text');
     const id=Number(link.hash.split('/').pop());
     const x=db.brews.find(v=>v.id===id);
     if(!x)continue;
     const heading=link.querySelector('strong');
     const stamp=make('time','',[(val(brew(x).brew_date)||'日期未填写').replaceAll('-','.')]);
     const score=make('span','result',[x.score==null?'未评分':'☆ '+x.score.toFixed(1)]);
     if(item.classList.contains('best')){score.title='最高分';score.textContent='最高 '+score.textContent}
     heading.replaceChildren(stamp,score);
     const specs=make('div','record-spec');
     for(const item of Folio.parameters(x)){
      if(specs.childElementCount)specs.append(' · ');
      specs.append(make('span','',[item]));
     }
     heading.parentElement.after(specs);
     records.append(item);
    }
    if(cards.length){
     zone.querySelector('.bean-brews-heading').after(records);
     pack(records);
    }
   }
  }
 }
 return {prepare,disconnect};
})();
