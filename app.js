'use strict';
const $=s=>document.querySelector(s), el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;};
const money=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const cfg=window.IMOB_CONFIG||{}, configured=!!(cfg.url&&cfg.publishableKey);
let db=null;try{if(configured)db=window.supabase.createClient(cfg.url,cfg.publishableKey);}catch(e){console.error('Configuração inválida');}
const statuses=['Disponível','Reservado','Vendido'], stages=['Novo','Em contato','Visita agendada','Em negociação','Fechado','Perdido'], types=['Casa','Terreno','Apartamento','Outro'];
const salePurpose = 'sale';
const seasonalPurpose = 'seasonal_rental';
const urbanLocation = 'Via urbana';
const purposeLabels = {
  [salePurpose]: 'Venda',
  [seasonalPurpose]: 'Aluguel por temporada',
};

function listingPurpose(property) {
  return property.listing_purpose ?? salePurpose;
}

const rentalStayTypes = [
  {id: 'new_year', label: 'Réveillon', period: '29 de dezembro a 03 de janeiro · 5 diárias', unit: 'pacote', priceLabel: 'Valor do pacote de Réveillon (R$)'},
  {id: 'carnival', label: 'Carnaval', period: '05 a 10 de fevereiro · 5 diárias', unit: 'pacote', priceLabel: 'Valor do pacote de Carnaval (R$)'},
  {id: 'monthly', label: 'Aluguel mensal', unit: 'mês', priceLabel: 'Valor mensal (R$)'},
  {id: 'daily', label: 'Aluguel por diária', unit: 'diária', priceLabel: 'Valor da diária (R$)'},
];

function propertyStayRates(property) {
  const prices = property.stay_prices ?? {};
  const recorded = rentalStayTypes
    .filter(stay => Object.hasOwn(prices, stay.id))
    .map(stay => ({...stay, amount: Number(prices[stay.id])}));
  if (recorded.length) return recorded;

  // Anúncios anteriores ao cadastro de estadias usavam um valor por diária.
  const daily = rentalStayTypes.find(stay => stay.id === 'daily');
  return [{...daily, amount: Number(property.price)}];
}

function stayRateText(stay) {
  return money(stay.amount) + ' / ' + stay.unit;
}

function listingPrice(property) {
  if (listingPurpose(property) !== seasonalPurpose) return money(property.price);
  return propertyStayRates(property).map(stay => stay.label + ' ' + stayRateText(stay)).join(' · ');
}

let props=[],leads=[],contacts=[],condominiumNames=[],generation=0;
function msg(sel,text='',bad=false){const e=$(sel);if(e){e.textContent=text;e.className=bad?'error':'success';}}
function button(label,fn,cls='outline'){const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;}
function safeUrl(url){try{const u=new URL(url,location.href);return u.protocol==='https:'||u.origin===location.origin?u.href:null;}catch{return null;}}
function link(label,url,cls='outline'){const a=el('a',label,cls);const u=safeUrl(url);if(u){a.href=u;a.target='_blank';a.rel='noopener noreferrer';}return a;}
function photo(url,alt){const i=el('img');i.alt=alt;i.loading='lazy';const u=safeUrl(url);if(u)i.src=u;return i;}
function options(select,items,first){select.replaceChildren(new Option(first,''));for(const x of items)select.add(new Option(x.label??x,x.value??x));}
async function data(p){const {data,error}=await p;if(error)throw Error(error.message);return data;}
async function all(table, {purpose, orderBy = 'id'} = {}) {
  const rows = [];
  const pageSize = 500;
  for (let from = 0; ; from += pageSize) {
    let query = db.from(table).select('*').order(orderBy);
    if (purpose) query = query.eq('listing_purpose', purpose);
    const page = await data(query.range(from, from + pageSize - 1));
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

async function publicListings(purpose) {
  if (configured && !db) throw Error('Serviço indisponível.');
  const listings = configured ? await all('properties', {purpose}) : (window.INITIAL_CATALOG || []);
  return listings.filter(property => listingPurpose(property) === purpose);
}
function publicRender(){const f=Object.fromEntries(new FormData($('#filters')));let rows=props.filter(p=>(!f.search||norm([p.title,p.description,p.condo,p.location].join(' ')).includes(norm(f.search)))&&(!f.condo||p.condo===f.condo)&&(!f.location||p.location===f.location)&&(!f.type||p.type===f.type)&&(!f.max||Number(p.price)<=Number(f.max))&&(!f.beds||p.bedrooms>=Number(f.beds))&&(!f.status||p.status===f.status));if(f.sort!=='default')rows.sort((a,b)=>(a.price-b.price)*(f.sort==='asc'?1:-1));const root=$('#properties');root.replaceChildren();msg('#catalog-message',rows.length+' imóvel(is) encontrado(s).');for(const p of rows){const c=el('article',null,'property'),frame=el('div',null,'photo'),tag=el('span',p.status,'tag');tag.dataset.status=p.status;if(p.photos?.[0])frame.append(photo(p.photos[0],p.title));else frame.append(el('span','Sem foto'));frame.append(tag);const body=el('div',null,'property-body');body.append(el('span',p.condo+' · '+p.location,'muted'),el('h3',p.title),el('div',money(p.price),'price'),el('div',p.type+(p.bedrooms?' · '+p.bedrooms+' quarto(s)/suíte(s)':''),'muted'),button('Ver detalhes',()=>details(p),'btn'));c.append(frame,body);root.append(c);}}
function details(p){const root=$('#detail-content');root.replaceChildren(el('h2',p.title),el('p',p.condo+' · '+p.location),el('div',money(p.price),'price'),el('p',p.status),el('p',p.description));const g=el('div',null,'gallery');for(const u of p.photos||[])g.append(photo(u,p.title));root.append(g);if(p.gallery&&safeUrl(p.gallery))root.append(link('Mais fotos',p.gallery));root.append(button('Tenho interesse',()=>{$('#details').close();$('#inquiry').elements.property.value=p.id;$('#contato').scrollIntoView();},'btn'));$('#details').showModal();}
async function publicInit(){try{props=await publicListings(salePurpose);const f=$('#filters');options(f.elements.condo,[...new Set(props.map(p=>p.condo).filter(Boolean))].sort(),'Todos');options(f.elements.location,[...new Set(props.map(p=>p.location).filter(Boolean))].sort(),'Todas');options($('#inquiry').elements.property,props.map(p=>({label:p.title+' · '+p.condo,value:p.id})),'Ainda não escolhi');f.addEventListener('input',publicRender);f.addEventListener('reset',()=>setTimeout(publicRender));publicRender();}catch(e){msg('#catalog-message','Não foi possível carregar os imóveis. Tente novamente mais tarde.',true);}
$('#inquiry').addEventListener('submit',async e=>{if(!configured)return;e.preventDefault();if(!db){msg('#inquiry-message','Serviço indisponível.',true);return;}const form=e.currentTarget,b=form.querySelector('button[type=submit]'),v=Object.fromEntries(new FormData(form));b.disabled=true;try{await data(db.rpc('submit_interest',{p_name:v.name,p_email:v.email,p_phone:v.phone,p_property:v.property||null,p_message:v.message,p_consent:v.consent==='sim'}));form.reset();msg('#inquiry-message','Solicitação enviada. Obrigado pelo contato.');}catch{msg('#inquiry-message','Não foi possível enviar. Tente novamente ou use o WhatsApp.',true);}finally{b.disabled=false;}});}
function clearPrivate(){generation++;props=[];leads=[];contacts=[];condominiumNames=[];for(const s of ['#metrics','#admin-properties','#lead-list','#history-list','#editor-form'])$(s)?.replaceChildren();options($('#history-filter'),[],'Todos');if($('#editor')?.open)$('#editor').close();$('#dashboard').hidden=true;$('#login-panel').hidden=false;$('#logout').hidden=true;}
async function authorize(){clearPrivate();if(!db)return;const g=generation;const {data:sessionData,error}=await db.auth.getSession();if(error||!sessionData.session||g!==generation)return;try{if(!await data(db.rpc('is_admin'))){await db.auth.signOut();msg('#login-message','Esta conta não possui permissão administrativa.',true);return;}if(g!==generation)return;$('#login-panel').hidden=true;$('#dashboard').hidden=false;$('#logout').hidden=false;await refresh();}catch(e){clearPrivate();msg('#login-message','Não foi possível verificar o acesso: '+e.message,true);}}
async function refresh() {
  const currentGeneration = generation;
  try {
    if (!await data(db.rpc('is_admin'))) {
      clearPrivate();
      return;
    }
    const [properties, clients, history, condominiums] = await Promise.all([
      all('properties'),
      all('leads'),
      all('contacts'),
      all('condominiums', {orderBy: 'name'}),
    ]);
    if (currentGeneration !== generation) return;
    props = properties;
    leads = clients;
    contacts = history;
    condominiumNames = condominiums.map(condominium => condominium.name);
    renderAdmin();
    msg('#admin-message', 'Dados atualizados.');
  } catch (error) {
    if (currentGeneration === generation) msg('#admin-message', 'Falha ao carregar dados: ' + error.message, true);
  }
}
function record(title,subtitle,buttons){const r=el('article',null,'record'),d=el('div');d.append(el('strong',title),el('span',subtitle,'muted'));const a=el('div',null,'actions');a.append(...buttons);r.append(d,a);return r;}
function list(root,rows){root.replaceChildren();const r=el('div',null,'records');r.append(...rows);if(!rows.length)r.append(el('p','Nenhum registro encontrado.','muted'));root.append(r);}
function renderAdmin(){const closed=leads.filter(l=>l.stage==='Fechado'),metrics=[['Imóveis',props.length],...statuses.map(s=>[s,props.filter(p=>p.status===s).length]),['Clientes',leads.length],['Em negociação',leads.filter(l=>l.stage==='Em negociação').length],['Negócios fechados',closed.length],['Conversão',leads.length?(100*closed.length/leads.length).toFixed(1)+'%':'0%'],['Valor negociado fechado',money(closed.reduce((s,l)=>s+Number(l.deal_value||0),0))]];$('#metrics').replaceChildren(...metrics.map(([k,v])=>{const e=el('div',null,'metric');e.append(el('span',k,'muted'),el('strong',v));return e;}));renderInventory();renderLeads();const f=$('#history-filter'),old=f.value;options(f,leads.map(l=>({label:l.name,value:l.id})),'Todos');f.value=old;renderHistory();}
function renderInventory() {
  const search = norm($('#admin-property-search').value);
  const rows = props.filter(property => {
    const purpose = purposeLabels[listingPurpose(property)];
    return norm([property.title, property.condo, property.status, property.location, purpose].join(' ')).includes(search);
  }).map(property => record(
    property.title,
    [purposeLabels[listingPurpose(property)], listingPrice(property), property.condo, property.status].filter(Boolean).join(' · '),
    [
      button('Editar', () => editProperty(property)),
      button('Excluir', () => remove('properties', property.id, 'Excluir imóvel? As fotos públicas podem permanecer no armazenamento.'), 'outline danger'),
    ],
  ));
  list($('#admin-properties'), rows);
}
function renderLeads(){const q=norm($('#lead-search').value);list($('#lead-list'),leads.filter(l=>norm([l.name,l.phone,l.email,l.stage].join(' ')).includes(q)).map(l=>record(l.name,[l.email,l.phone,l.stage,props.find(p=>p.id===l.property_id)?.title,l.deal_value!=null?money(l.deal_value):''].filter(Boolean).join(' · '),[button('Editar',()=>editLead(l)),button('Registrar contato',()=>editHistory({lead_id:l.id})),button('Excluir',()=>remove('leads',l.id,'Excluir cliente e todo o seu histórico?'),'outline danger')])));}
function renderHistory(){const id=$('#history-filter').value;list($('#history-list'),contacts.filter(c=>!id||c.lead_id===id).sort((a,b)=>new Date(b.occurred_at)-new Date(a.occurred_at)).map(c=>record((leads.find(l=>l.id===c.lead_id)?.name||'Cliente')+' · '+c.channel,new Date(c.occurred_at).toLocaleString('pt-BR')+' · '+c.note+(c.next_action?' · Próxima ação: '+c.next_action:''),[button('Editar',()=>editHistory(c)),button('Excluir',()=>remove('contacts',c.id,'Excluir este registro?'),'outline danger')])));}
async function remove(table,id,prompt){if(!confirm(prompt))return;try{await data(db.from(table).delete().eq('id',id).select('id').single());await refresh();msg('#admin-message','Registro excluído.');}catch(e){msg('#admin-message',e.message,true);}}
function field(label,name,value='',kind='text',opts={}){const l=el('label',label,opts.wide?'wide':null);let input;if(kind==='select'){input=el('select');for(const x of opts.items)input.add(new Option(x.label??x,x.value??x));}else if(kind==='textarea'){input=el('textarea');input.rows=4;}else{input=el('input');input.type=kind;}input.name=name;if(kind==='checkbox')input.checked=!!value;else if(kind!=='file')input.value=value??'';if(opts.required)input.required=true;if(opts.min!=null)input.min=opts.min;if(opts.max!=null)input.max=opts.max;if(opts.step)input.step=opts.step;if(opts.maxlength)input.maxLength=opts.maxlength;l.append(input);return l;}
function editor(title,fields,save){const f=$('#editor-form');f.replaceChildren(...fields);const b=el('button','Salvar','btn');b.type='submit';f.append(b);$('#editor-title').textContent=title;msg('#editor-message');f.onsubmit=async e=>{e.preventDefault();b.disabled=true;msg('#editor-message','Salvando…');try{await save(Object.fromEntries(new FormData(f)),f);$('#editor').close();await refresh();}catch(err){msg('#editor-message',err.message,true);}finally{b.disabled=false;}};$('#editor').showModal();}
async function persist(table,id,v){await data((id?db.from(table).update(v).eq('id',id):db.from(table).insert(v)).select('id').single());}
function stayEditor(recordedRates) {
  const group = el('fieldset', null, 'wide stay-editor');
  group.append(el('legend', 'Estadias disponíveis'));
  const choices = el('div', null, 'stay-editor-choices');
  for (const stay of rentalStayTypes) {
    const saved = recordedRates.find(rate => rate.id === stay.id);
    const option = el('div', null, 'stay-editor-option');
    const choice = field(stay.label, 'stay_' + stay.id, Boolean(saved), 'checkbox');
    const enabled = choice.lastElementChild;
    choice.classList.add('stay-editor-check');
    choice.prepend(enabled);
    const price = field(stay.priceLabel, 'price_' + stay.id, saved?.amount, 'number', {
      required: true,
      min: 0,
      max: 999999999999.99,
      step: '0.01',
    });

    function updatePriceField() {
      price.hidden = !enabled.checked;
      price.lastElementChild.disabled = !enabled.checked;
    }
    enabled.addEventListener('change', updatePriceField);
    updatePriceField();

    option.append(choice);
    if (stay.period) option.append(el('p', stay.period, 'muted'));
    option.append(price);
    choices.append(option);
  }
  group.append(choices);
  return group;
}

function editProperty(property = {}) {
  const existingPrefix = 'listed:';
  const newCondominiumChoice = 'new';
  const selectedCondominium = property.id ? (property.condo || urbanLocation) : '';
  const registeredNames = [...condominiumNames, selectedCondominium].filter(name => name && name !== urbanLocation);
  const names = [...new Set(registeredNames), urbanLocation];
  const condoField = field('Condomínio', 'condo', selectedCondominium ? existingPrefix + selectedCondominium : '', 'select', {
    required: true,
    items: [
      {label: 'Selecione uma opção', value: ''},
      ...names.map(name => ({
        label: name === urbanLocation ? name + ' (fora de condomínio)' : name,
        value: existingPrefix + name,
      })),
      {label: '+ Cadastrar novo condomínio', value: newCondominiumChoice},
    ],
  });
  const newCondoField = field('Nome do novo condomínio', 'new_condominium', '', 'text', {wide: true, maxlength: 160});
  const condoInput = condoField.lastElementChild;
  const newCondoInput = newCondoField.lastElementChild;
  newCondoField.hidden = true;
  newCondoInput.disabled = true;
  condoInput.addEventListener('change', () => {
    const creating = condoInput.value === newCondominiumChoice;
    newCondoField.hidden = !creating;
    newCondoInput.disabled = !creating;
    newCondoInput.required = creating;
    if (creating) newCondoInput.focus();
  });

  const initialPurpose = listingPurpose(property);
  const purposeField = field('Finalidade do anúncio', 'listing_purpose', initialPurpose, 'select', {
    required: true,
    items: Object.entries(purposeLabels).map(([value, label]) => ({value, label})),
  });
  const salePrice = initialPurpose === salePurpose ? property.price : '';
  const priceField = field('Preço de venda (R$)', 'price', salePrice, 'number', {required: true, min: 0, step: '0.01'});
  const stayFields = stayEditor(initialPurpose === seasonalPurpose ? propertyStayRates(property) : []);
  const statusField = field('Situação', 'status', property.status || statuses[0], 'select', {
    items: statuses,
    required: true,
  });

  const purposeInput = purposeField.lastElementChild;
  const priceInput = priceField.lastElementChild;
  const statusInput = statusField.lastElementChild;
  function updatePurposeFields() {
    const isSeasonal = purposeInput.value === seasonalPurpose;
    priceField.hidden = isSeasonal;
    priceInput.disabled = isSeasonal;
    stayFields.hidden = !isSeasonal;
    stayFields.disabled = !isSeasonal;
    const selectedStatus = statusInput.value;
    const validStatuses = isSeasonal ? statuses.filter(status => status !== 'Vendido') : statuses;
    options(statusInput, validStatuses, 'Selecione a situação');
    statusInput.value = validStatuses.includes(selectedStatus) ? selectedStatus : '';
  }

  purposeInput.addEventListener('change', updatePurposeFields);
  updatePurposeFields();

  const photoTypes = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'};
  const images = field('Adicionar fotos (até 5 MB cada)', 'files', '', 'file', {wide: true});
  images.lastElementChild.multiple = true;
  images.lastElementChild.accept = Object.keys(photoTypes).join(',');
  let retained = [...(property.photos || [])];
  const gallery = el('div', null, 'wide gallery');
  for (const url of retained) {
    const item = el('div');
    item.append(photo(url, property.title || 'Foto'), button('Remover', () => {
      retained = retained.filter(photoUrl => photoUrl !== url);
      item.remove();
    }));
    gallery.append(item);
  }

  editor(property.id ? 'Editar imóvel' : 'Novo imóvel', [
    field('Título', 'title', property.title, 'text', {required: true, maxlength: 160, wide: true}),
    condoField,
    newCondoField,
    field('Localização', 'location', property.location, 'text', {required: true}),
    field('Tipo de imóvel', 'type', property.type || 'Casa', 'select', {items: types}),
    purposeField,
    priceField,
    stayFields,
    field('Quartos/suítes', 'bedrooms', property.bedrooms ?? 0, 'number', {min: 0, max: 100, step: 1, required: true}),
    statusField,
    field('Descrição e características', 'description', property.description, 'textarea', {wide: true}),
    field('Link externo de galeria', 'gallery', property.gallery, 'url', {wide: true}),
    gallery,
    images,
  ], async (values, form) => {
    const condo = values.condo === newCondominiumChoice
      ? values.new_condominium.trim()
      : values.condo.slice(existingPrefix.length);
    if (!condo) throw Error('Selecione uma opção ou informe o nome do novo condomínio.');

    let price = Number(values.price);
    const stayPrices = {};
    if (values.listing_purpose === seasonalPurpose) {
      const selectedStays = rentalStayTypes.filter(stay => values['stay_' + stay.id] === 'on');
      if (!selectedStays.length) throw Error('Selecione pelo menos uma estadia para o aluguel.');
      for (const stay of selectedStays) {
        const value = values['price_' + stay.id];
        const amount = Number(value);
        if (!value || !Number.isFinite(amount) || amount < 0) throw Error('Informe o valor de ' + stay.label + '.');
        stayPrices[stay.id] = amount;
      }
      price = stayPrices.daily ?? Math.min(...Object.values(stayPrices));
    }

    const files = [...form.elements.files.files];
    if (files.some(file => !Object.hasOwn(photoTypes, file.type) || file.size > 5242880)) {
      throw Error('Use JPEG, PNG ou WebP de até 5 MB.');
    }
    const uploaded = [];
    const bucket = db.storage.from('property-photos');
    try {
      for (const file of files) {
        const path = crypto.randomUUID() + '.' + photoTypes[file.type];
        await data(bucket.upload(path, file, {contentType: file.type, upsert: false}));
        uploaded.push(path);
      }
      const urls = uploaded.map(path => bucket.getPublicUrl(path).data.publicUrl);
      await persist('properties', property.id, {
        title: values.title.trim(),
        condo,
        location: values.location.trim(),
        type: values.type,
        listing_purpose: values.listing_purpose,
        price,
        stay_prices: stayPrices,
        bedrooms: Number(values.bedrooms),
        status: values.status,
        description: values.description,
        gallery: values.gallery,
        photos: [...retained, ...urls],
      });
    } catch (error) {
      if (uploaded.length) await bucket.remove(uploaded);
      throw error;
    }
  });
}
function editLead(l={}){editor(l.id?'Editar cliente':'Novo cliente',[field('Nome','name',l.name,'text',{required:true,maxlength:120}),field('E-mail','email',l.email,'email',{maxlength:200}),field('Telefone','phone',l.phone,'tel',{maxlength:40}),field('Imóvel','property_id',l.property_id||'','select',{items:[{label:'Não definido',value:''},...props.map(p=>({label:p.title+' · '+p.condo,value:p.id}))]}),field('Etapa','stage',l.stage||stages[0],'select',{items:stages}),field('Valor negociado (R$)','deal_value',l.deal_value,'number',{min:0,step:'0.01'}),field('Mensagem / observações','message',l.message,'textarea',{wide:true,maxlength:2000}),field('Consentimento registrado','consent',l.consent,'checkbox')],v=>persist('leads',l.id,{name:v.name.trim(),email:v.email,phone:v.phone,property_id:v.property_id||null,stage:v.stage,deal_value:v.deal_value===''?null:Number(v.deal_value),message:v.message,consent:v.consent==='on'}));}
function editHistory(c={}){if(!leads.length){msg('#admin-message','Cadastre um cliente antes de registrar um contato.',true);return;}const d=new Date(c.occurred_at||Date.now());const local=new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,16);editor('Registrar contato',[field('Cliente','lead_id',c.lead_id||leads[0].id,'select',{items:leads.map(l=>({label:l.name,value:l.id})),required:true}),field('Canal','channel',c.channel||'WhatsApp','select',{items:['WhatsApp','Telefone','E-mail','Visita','Outro']}),field('Data e hora','occurred_at',local,'datetime-local',{required:true}),field('Registro da negociação','note',c.note,'textarea',{wide:true,required:true,maxlength:3000}),field('Próxima ação','next_action',c.next_action,'textarea',{wide:true})],v=>persist('contacts',c.id,{lead_id:v.lead_id,channel:v.channel,occurred_at:new Date(v.occurred_at).toISOString(),note:v.note.trim(),next_action:v.next_action}));}
async function adminInit(){if(!db){msg('#setup-note','Painel preparado. A conexão com o Supabase precisa ser configurada antes de entrar.',true);$('#login-form').querySelector('button').disabled=true;return;}$('#login-form').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('button'),v=Object.fromEntries(new FormData(f));b.disabled=true;try{await data(db.auth.signInWithPassword({email:v.email,password:v.password}));f.reset();msg('#login-message');await authorize();}catch{msg('#login-message','Não foi possível entrar. Verifique suas credenciais.',true);}finally{b.disabled=false;}});$('#logout').onclick=async()=>{const {error}=await db.auth.signOut();clearPrivate();if(error)msg('#login-message','Não foi possível encerrar a sessão no servidor.',true);};$('#refresh').onclick=refresh;$('#new-property').onclick=()=>editProperty();$('#new-lead').onclick=()=>editLead();$('#new-history').onclick=()=>editHistory();$('#cancel-editor').onclick=()=>$('#editor').close();$('#admin-property-search').oninput=renderInventory;$('#lead-search').oninput=renderLeads;$('#history-filter').onchange=renderHistory;for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{for(const x of document.querySelectorAll('[data-tab]')){x.className=x===b?'btn':'outline';document.getElementById(x.dataset.tab).hidden=x!==b;}};db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT')clearPrivate();});await authorize();}
if($('#login-form'))adminInit();
