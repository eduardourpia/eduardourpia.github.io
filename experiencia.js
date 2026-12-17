'use strict';
// Interações das vitrines de venda e temporada.
(()=>{
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let favorites=new Set(), selected=new Set(), favoritesOnly=false, slides=[], slide=0, activeImage=0, playing=!reduced.matches, timer, detailIndex=0;
try{const stored=JSON.parse(localStorage.getItem('imob-favorites-v1')||'[]');if(Array.isArray(stored))favorites=new Set(stored.filter(x=>typeof x==='string'));}catch{}
const f=$('#filters'), detailsDialog=$('#details');
const isSeasonalPage = document.body.dataset.listingPurpose === seasonalPurpose;
const pagePurpose = isSeasonalPage ? seasonalPurpose : salePurpose;
let catalogLoaded = false;
const setText=(selector,v)=>{$(selector).textContent=v;};
const setPressed=(b,v)=>b.setAttribute('aria-pressed',String(v));
function saveFavorites(){try{localStorage.setItem('imob-favorites-v1',JSON.stringify([...favorites]));}catch{}}
function favorite(p,b){if(favorites.has(p.id))favorites.delete(p.id);else favorites.add(p.id);saveFavorites();updateFavoriteCount();if(b){setPressed(b,favorites.has(p.id));b.textContent=favorites.has(p.id)?'♥':'♡';b.setAttribute('aria-label',favorites.has(p.id)?'Remover dos favoritos':'Salvar nos favoritos');}if(favoritesOnly)render();}
function updateFavoriteCount(){setText('#fav-count',props.filter(p=>favorites.has(p.id)).length);}
function toggleFavorites(value){favoritesOnly=value;setPressed($('#only-favs'),value);render();}
function selectType(type){f.elements.type.value=type;render();}
function syncChips(){for(const b of document.querySelectorAll('[data-type]'))setPressed(b,b.dataset.type===f.elements.type.value);}
function setCompare(p,b){if(selected.has(p.id))selected.delete(p.id);else{if(selected.size>=3){setText('#compare-summary','Limite de 3 imóveis atingido.');return;}selected.add(p.id);}setPressed(b,selected.has(p.id));b.textContent=selected.has(p.id)?'✓ Selecionado':'+ Comparar';updateCompare();}
function updateCompare(){const n=selected.size;$('#compare-tray').hidden=!n;$('#open-compare').disabled=n<2;setText('#compare-summary',n+' de 3 imóveis selecionados');}
function stayRateList(property) {
 const list = el('ul', null, 'stay-rates');
 list.setAttribute('aria-label', 'Estadias e valores');
 for (const rate of propertyStayRates(property)) {
  const item = el('li', null, 'stay-rate');
  const information = el('div');
  information.append(el('strong', rate.label));
  if (rate.period) information.append(el('span', rate.period, 'stay-period'));
  item.append(information, el('span', stayRateText(rate), 'stay-amount'));
  list.append(item);
 }
 return list;
}

function initializeStayFilter() {
 const choices = $('#stay-options');
 if (!choices) {
  if (f.elements.stay) options(f.elements.stay, rentalStayTypes.map(stay => ({label: stay.label, value: stay.id})), 'Todas');
  return;
 }
 for (const stay of rentalStayTypes) {
  const label = field(stay.label, 'stay', false, 'checkbox');
  const input = label.lastElementChild;
  input.value = stay.id;
  label.prepend(input);
  label.classList.add('stay-filter-option');
  choices.append(label);
 }
}

function render(){
 if (!catalogLoaded) return;
 const formValues = new FormData(f);
 const filters = Object.fromEntries(formValues);
 const selectedStays = new Set(formValues.getAll('stay').filter(Boolean));
 const search = norm(filters.search);
 const matchingProperties = props.filter(property =>
  (!favoritesOnly || favorites.has(property.id)) &&
  (!search || norm([property.title, property.description, property.condo, property.location, property.type].join(' ')).includes(search)) &&
  (!filters.condo || property.condo === filters.condo) &&
  (!filters.location || property.location === filters.location) &&
  (!filters.type || property.type === filters.type) &&
  (!filters.beds || property.bedrooms >= Number(filters.beds)) &&
  (!filters.status || property.status === filters.status)
 );
 const result = [];
 for (const property of matchingProperties) {
  const amounts = isSeasonalPage
   ? propertyStayRates(property).filter(stay => !selectedStays.size || selectedStays.has(stay.id)).map(stay => stay.amount)
   : [Number(property.price)];
  const withinBudget = amounts.filter(amount =>
   (!filters.min || amount >= Number(filters.min)) && (!filters.max || amount <= Number(filters.max))
  );
  if (withinBudget.length) result.push({property, price: Math.min(...withinBudget)});
 }
 if (filters.sort !== 'default') {
  const direction = filters.sort === 'asc' ? 1 : -1;
  result.sort((a, b) => (a.price - b.price) * direction);
 }
 const rows = result.map(({property}) => property);
 const root = $('#properties');
 root.replaceChildren();
 const count = isSeasonalPage
  ? (rows.length === 1 ? '1 anúncio encontrado' : rows.length + ' anúncios encontrados')
  : (rows.length === 1 ? '1 imóvel encontrado' : rows.length + ' imóveis encontrados');
 msg('#catalog-message', count + (favoritesOnly ? ' nos favoritos' : '') + '.');
 syncChips();
 updateFavoriteCount();
 if (!rows.length) {
  const empty = el('div', null, 'empty');
  if (isSeasonalPage && !props.length) {
   const contact = el('a', 'Fale com os corretores', 'btn');
   contact.href = '#contato';
   empty.append(
    el('h3', 'Ainda não há anúncios de temporada'),
    el('p', 'Consulte nossa equipe sobre opções e datas para a sua estadia.'),
    contact,
   );
  } else {
   empty.append(
    el('h3', 'Nenhum imóvel encontrado'),
    el('p', 'Experimente ajustar os filtros ou explorar o catálogo completo.'),
    button('Limpar filtros', () => f.reset(), 'btn'),
   );
  }
  root.append(empty);
  return;
 }
 for(const [i,p] of rows.entries()){
  const card=el('article',null,'property');card.style.setProperty('--delay',Math.min(i*40,200)+'ms');
  const frame=button('',()=>openDetails(p),'photo');frame.setAttribute('aria-label','Ver fotos de '+p.title);
  const tag=el('span',p.status,'tag');tag.dataset.status=p.status;
  if(p.photos?.[0])frame.append(photo(p.photos[0],p.title));else frame.append(el('span','Sem foto'));frame.append(tag);
  const fav=button(favorites.has(p.id)?'♥':'♡',()=>favorite(p,fav),'favorite-button');setPressed(fav,favorites.has(p.id));fav.setAttribute('aria-label',favorites.has(p.id)?'Remover dos favoritos':'Salvar nos favoritos');
  const compare=button(selected.has(p.id)?'✓ Selecionado':'+ Comparar',()=>setCompare(p,compare),'outline');setPressed(compare,selected.has(p.id));
  const body=el('div',null,'property-body'), features=el('div',null,'property-features'),actions=el('div',null,'property-buttons');
  features.append(el('span',p.type));if(p.bedrooms)features.append(el('span','· '+p.bedrooms+' quarto(s)/suíte(s)'));
  actions.append(button('Ver detalhes ↗',()=>openDetails(p),'btn'),compare);
  body.append(el('span',[p.condo,p.location].filter(Boolean).join(' · '),'property-location'),el('h3',p.title),features,isSeasonalPage ? stayRateList(p) : el('div',listingPrice(p),'price'),actions);card.append(frame,fav,body);root.append(card);
  if(matchMedia('(hover:hover) and (pointer:fine)').matches&&!reduced.matches){card.addEventListener('pointermove',e=>{const r=card.getBoundingClientRect();card.style.setProperty('--ry',((e.clientX-r.left)/r.width-.5)*5+'deg');card.style.setProperty('--rx',(.5-(e.clientY-r.top)/r.height)*4+'deg');});card.addEventListener('pointerleave',()=>{card.style.setProperty('--rx','0deg');card.style.setProperty('--ry','0deg');});}
 }
}
function buildComparison(){
 const rows=props.filter(p=>selected.has(p.id));if(rows.length<2)return;
 const wrap=el('div',null,'compare-scroll'),table=el('table',null,'compare-table'),head=el('thead'),tr=el('tr');tr.append(el('th','Imóvel'));
 for(const p of rows){const th=el('th');if(p.photos?.[0])th.append(photo(p.photos[0],p.title));th.append(el('p',p.title));tr.append(th);}head.append(tr);table.append(head);
 const body = el('tbody');
 const fields = [
  isSeasonalPage ? ['Estadias e valores', stayRateList] : ['Preço', listingPrice],
  ['Condomínio', property => property.condo || 'Não informado'],
  ['Localização', property => property.location],
  ['Tipo', property => property.type],
  ['Quartos/suítes', property => property.type === 'Terreno' ? 'Não se aplica' : String(property.bedrooms)],
  ['Situação', property => property.status],
  ['Características', property => property.description],
 ];
 for (const [label, value] of fields) {
  const row = el('tr');
  row.append(el('th', label));
  for (const property of rows) {
   const cell = el('td');
   cell.append(value(property) ?? '');
   row.append(cell);
  }
  body.append(row);
 }
 const actions=el('tr');actions.append(el('th','Detalhes'));for(const p of rows){const td=el('td');td.append(button('Ver imóvel',()=>{$('#compare-dialog').close();openDetails(p);},'btn'));actions.append(td);}body.append(actions);table.append(body);wrap.append(table);$('#comparison').replaceChildren(wrap);$('#compare-dialog').showModal();
}
function share(p){const url=new URL(location.href);url.hash='imovel='+encodeURIComponent(p.id);if(navigator.share){navigator.share({title:p.title,text:p.title+' · '+listingPrice(p),url:url.href}).catch(()=>{});}else if(navigator.clipboard){navigator.clipboard.writeText(url.href).then(()=>setText('#share-status','Link copiado.')).catch(()=>setText('#share-status',url.href));}else setText('#share-status',url.href);}
function gallery(p,root){const urls=(p.photos||[]).filter(u=>safeUrl(u));if(!urls.length)return;const box=el('div',null,'detail-gallery'),img=photo(urls[0],p.title),thumbs=el('div',null,'thumbs'),controls=el('div',null,'gallery-controls'),count=el('span');img.loading='eager';let touchX=null;detailIndex=0;
 const update=n=>{detailIndex=(n+urls.length)%urls.length;img.src=safeUrl(urls[detailIndex]);img.alt=p.title+' · Foto '+(detailIndex+1);count.textContent=(detailIndex+1)+' / '+urls.length;[...thumbs.children].forEach((b,i)=>setPressed(b,i===detailIndex));};
 const prev=button('←',()=>update(detailIndex-1)),next=button('→',()=>update(detailIndex+1));prev.setAttribute('aria-label','Foto anterior');next.setAttribute('aria-label','Próxima foto');controls.append(prev,count,next);box.append(img);if(urls.length>1){box.append(controls);for(const [i,u] of urls.entries()){const b=button('',()=>update(i));b.append(photo(u,'Foto '+(i+1)));b.setAttribute('aria-label','Mostrar foto '+(i+1));thumbs.append(b);}box.addEventListener('touchstart',e=>touchX=e.touches[0].clientX,{passive:true});box.addEventListener('touchend',e=>{if(touchX!==null){const dx=e.changedTouches[0].clientX-touchX;if(Math.abs(dx)>50)update(detailIndex+(dx<0?1:-1));}touchX=null;},{passive:true});box.tabIndex=0;box.setAttribute('aria-label','Galeria de fotos; use as setas para navegar');box.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();update(detailIndex+(e.key==='ArrowLeft'?-1:1));}});}
 root.append(box);if(urls.length>1)root.append(thumbs);update(0);
}
function openDetails(property) {
 const root = $('#detail-content');
 root.replaceChildren();
 gallery(property, root);

 const summary = el('div', null, 'detail-summary');
 const title = el('div');
 const price = el('div');
 const tag = el('span', property.status, 'tag');
 const location = [property.condo, property.location].filter(Boolean).join(' · ');
 tag.dataset.status = property.status;
 title.append(el('span', location, 'muted'), el('h2', property.title));
 price.append(tag);
 if (!isSeasonalPage) price.append(el('div', listingPrice(property), 'price'));
 summary.append(title, price);
 root.append(summary, el('p', property.type + (property.bedrooms ? ' · ' + property.bedrooms + ' quarto(s)/suíte(s)' : ''), 'muted'));
 if (isSeasonalPage) root.append(stayRateList(property));
 root.append(el('p', property.description));

 const actions = el('div', null, 'detail-actions');
 const message = isSeasonalPage
  ? 'Olá! Gostaria de consultar as datas disponíveis para ' + property.title + ' por temporada.'
  : 'Olá! Tenho interesse no imóvel ' + property.title + ' — ' + property.condo + ' (' + listingPrice(property) + ').';
 actions.append(
  button(isSeasonalPage ? 'Consultar datas ↗' : 'Tenho interesse ↗', () => {
   detailsDialog.close();
   $('#inquiry').elements.property.value = property.id;
   $('#contato').scrollIntoView();
   $('#inquiry').elements.name.focus({preventScroll: true});
  }, 'btn'),
  link('WhatsApp Eduardo', 'https://wa.me/5571987089474?text=' + encodeURIComponent(message)),
  link('WhatsApp Veronica', 'https://wa.me/5571986913119?text=' + encodeURIComponent(message)),
 );
 if (property.gallery && safeUrl(property.gallery)) actions.append(link('Galeria completa', property.gallery));
 actions.append(button('Compartilhar', () => share(property)));
 const shareStatus = el('p', null, 'muted');
 shareStatus.id = 'share-status';
 shareStatus.setAttribute('role', 'status');
 root.append(actions, shareStatus);
 if (!detailsDialog.open) detailsDialog.showModal();
}
function showSlide(n){if(!slides.length)return;slide=(n+slides.length)%slides.length;const p=slides[slide],next=1-activeImage,a=$('#hero-img-'+(activeImage?'b':'a')),b=$('#hero-img-'+(next?'b':'a'));const u=safeUrl(p.photos[0]);if(u){b.src=u;b.classList.remove('inactive');a.classList.add('inactive');activeImage=next;}setText('#hero-title',p.title);setText('#hero-price',listingPrice(p));setText('#hero-index',(slide+1)+' / '+slides.length);$('#hero-detail').hidden=false;}
function schedule(){clearInterval(timer);if(playing&&slides.length>1&&!document.hidden)timer=setInterval(()=>showSlide(slide+1),6500);$('#hero-play').textContent=playing?'Ⅱ':'▶';$('#hero-play').setAttribute('aria-label',playing?'Pausar apresentação':'Iniciar apresentação');}
function buildHero(){slides=props.filter(p=>p.status==='Disponível'&&p.photos?.some(u=>safeUrl(u))&&safeUrl(p.photos[0]));if(slides.length){showSlide(0);schedule();}else{setText('#hero-title','Explore nosso catálogo');setText('#hero-index','—');}for(const s of ['#hero-prev','#hero-next','#hero-play'])$(s).disabled=slides.length<2;$('#hero-prev').onclick=()=>{showSlide(slide-1);schedule();};$('#hero-next').onclick=()=>{showSlide(slide+1);schedule();};$('#hero-play').onclick=()=>{playing=!playing;schedule();};$('#hero-detail').onclick=()=>{if(slides[slide])openDetails(slides[slide]);};document.addEventListener('visibilitychange',schedule);}
function buildRegions(condominiums){const root=$('#region-grid');root.replaceChildren();for(const condo of condominiums){const rows=props.filter(p=>p.condo===condo),p=rows.find(p=>p.photos?.length);const b=button('',()=>{f.reset();f.elements.condo.value=condo;favoritesOnly=false;setPressed($('#only-favs'),false);render();$('#imoveis').scrollIntoView();},'region-card');if(p)b.append(photo(p.photos[0],condo));const d=el('div');d.append(el('span',rows.length+' imóvel(is) no catálogo'),el('h3',condo),el('span','Explorar imóveis ↗'));b.append(d);root.append(b);}}
function countUp(selector,n){const e=$(selector);if(reduced.matches){e.textContent=n;return;}const t=performance.now();function tick(now){const x=Math.min(1,(now-t)/900);e.textContent=Math.round(n*(1-Math.pow(1-x,3)));if(x<1)requestAnimationFrame(tick);}requestAnimationFrame(tick);}
function navigation() {
 const links = [...document.querySelectorAll('#nav-links a')];
 const sections = links.filter(link => link.getAttribute('href').startsWith('#'));
 const header = $('.nav-shell');
 const menu = $('#menu-toggle');
 const nav = $('#nav-links');
 const propertyMenu = $('#nav-properties');
 const propertyToggle = propertyMenu.querySelector('summary');

 function closeNavigation() {
  nav.classList.remove('open');
  menu.setAttribute('aria-expanded', 'false');
  propertyMenu.open = false;
 }

 menu.onclick = () => {
  const open = nav.classList.toggle('open');
  menu.setAttribute('aria-expanded', String(open));
  if (!open) propertyMenu.open = false;
 };
 for (const link of links) link.addEventListener('click', closeNavigation);

 document.addEventListener('click', event => {
  if (!header.contains(event.target)) closeNavigation();
  else if (!propertyMenu.contains(event.target)) propertyMenu.open = false;
 });

 propertyMenu.addEventListener('focusout', event => {
  if (event.relatedTarget && !propertyMenu.contains(event.relatedTarget)) propertyMenu.open = false;
 });

 header.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (propertyMenu.open) {
   event.preventDefault();
   propertyMenu.open = false;
   propertyToggle.focus();
  } else if (nav.classList.contains('open')) {
   event.preventDefault();
   closeNavigation();
   menu.focus();
  }
 });

 let queued = false;
 const scroll = () => {
  queued = false;
  const max = document.documentElement.scrollHeight - innerHeight;
  $('#scroll-progress').style.setProperty('--progress', max > 0 ? Math.max(0, Math.min(1, scrollY / max)) : 0);
  if (isSeasonalPage) return;

  let active = sections[0];
  for (const link of sections) {
   const section = document.getElementById(link.hash.slice(1));
   if (section && section.getBoundingClientRect().top < innerHeight * .38) active = link;
  }
  for (const link of sections) {
   link.classList.toggle('active', link === active);
   if (link === active) link.setAttribute('aria-current', 'location');
   else link.removeAttribute('aria-current');
  }
  propertyMenu.classList.toggle('active', propertyMenu.contains(active));
 };
 addEventListener('scroll', () => {
  if (!queued) {
   queued = true;
   requestAnimationFrame(scroll);
  }
 }, {passive: true});
 scroll();

 if ('IntersectionObserver' in window && !reduced.matches) {
  document.body.classList.add('motion-ready');
  const observer = new IntersectionObserver(entries => {
   for (const entry of entries) {
    if (entry.isIntersecting) {
     entry.target.classList.add('seen');
     observer.unobserve(entry.target);
    }
   }
  }, {threshold: .1});
  document.querySelectorAll('.reveal').forEach(section => observer.observe(section));
 }
 if (!reduced.matches) $('#contato').addEventListener('pointermove', event => {
  const region = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty('--mx', (event.clientX - region.left) + 'px');
  event.currentTarget.style.setProperty('--my', (event.clientY - region.top) + 'px');
 });
}
async function init(){
 navigation();
 if (isSeasonalPage) initializeStayFilter();
 f.addEventListener('input',render);f.addEventListener('reset',()=>{favoritesOnly=false;setPressed($('#only-favs'),false);setTimeout(render);});f.addEventListener('submit',e=>{e.preventDefault();render();});$('#more-filters').onclick=()=>{const show=$('#advanced-filters').hidden;$('#advanced-filters').hidden=!show;$('#more-filters').setAttribute('aria-expanded',String(show));$('#more-filters').textContent=show?'Menos filtros −':'Mais filtros +';};document.querySelectorAll('[data-type]').forEach(b=>b.onclick=()=>selectType(b.dataset.type));$('#only-favs').onclick=()=>toggleFavorites(!favoritesOnly);$('#nav-favorites').onclick=()=>{f.reset();setTimeout(()=>{toggleFavorites(true);$('#imoveis').scrollIntoView();});};$('#clear-compare').onclick=()=>{selected.clear();updateCompare();render();};$('#open-compare').onclick=buildComparison;
 $('#inquiry').addEventListener('submit',async e=>{if(!configured)return;e.preventDefault();if(!db){msg('#inquiry-message','Serviço indisponível.',true);return;}const form=e.currentTarget,b=form.querySelector('button[type=submit]'),v=Object.fromEntries(new FormData(form));b.disabled=true;try{await data(db.rpc('submit_interest',{p_name:v.name,p_email:v.email,p_phone:v.phone,p_property:v.property||null,p_message:v.message,p_consent:v.consent==='sim'}));form.reset();msg('#inquiry-message','Solicitação enviada. Obrigado pelo contato.');}catch{msg('#inquiry-message','Não foi possível enviar. Tente novamente ou use o WhatsApp.',true);}finally{b.disabled=false;}});
 try {
  props = await publicListings(pagePurpose);
  const locations = [...new Set(props.map(property => property.condo).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  options(f.elements.condo, locations, 'Todos');
  options(f.elements.location, [...new Set(props.map(property => property.location).filter(Boolean))].sort(), 'Todas');
  options($('#inquiry').elements.property, props.map(property => ({
   label: [property.title, property.condo].filter(Boolean).join(' · '),
   value: property.id,
  })), 'Ainda não escolhi');

  catalogLoaded = true;
  render();
  if (!isSeasonalPage) {
   const condominiums = locations.filter(location => location !== urbanLocation);
   buildRegions(condominiums);
   buildHero();
   countUp('#stat-total', props.length);
   countUp('#stat-condos', condominiums.length);
   countUp('#stat-available', props.filter(property => property.status === 'Disponível').length);
  }

  const openHash = () => {
   if (!location.hash.startsWith('#imovel=')) return;
   let id;
   try { id = decodeURIComponent(location.hash.slice(8)); }
   catch { return; }
   const property = props.find(property => property.id === id);
   if (property) openDetails(property);
  };
  openHash();
  addEventListener('hashchange', openHash);
 } catch {
  msg('#catalog-message', 'Não foi possível carregar os imóveis. Tente novamente mais tarde.', true);
 }
}
init();
})();
