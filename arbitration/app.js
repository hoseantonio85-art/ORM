(() => {
'use strict';
const STORE='orm-arbitration-demo-v1';
const clone=v=>JSON.parse(JSON.stringify(v));
let db={};
try { db=JSON.parse(localStorage.getItem(STORE)||'{}')||{} } catch {}
function persist(){try{localStorage.setItem(STORE,JSON.stringify(db))}catch{notify('Изменения доступны до перезагрузки страницы')}}
const blank=()=>({mode:'view',risks:{},guards:{},ownerProposal:null,measures:{},deadlineAt:Date.now()+3*86400000});
const snapshot=({risks,guards,ownerProposal,measures})=>clone({risks,guards,ownerProposal,measures});
const ownerData=r=>r.submitted||r;
const exampleReason='Платформа уже останавливает агента после пяти повторных вызовов. Второе ограничение прерывает длинные диалоги с клиентом, даже когда агент работает штатно.';
svg.comment='<path d="M7 18H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7l-5 4z"/><path d="M7.5 9h9m-9 4h6"/>';
function initial(id){
  const r=blank();
  if(id===agents[6].id||id===agents[7].id){
    r.mode='sent';
    r.submittedAt='2026-12-20T09:00:00+03:00';
    if(id===agents[6].id){
      r.risks[0]={level:'Средний',comment:'При сбое платформы сотрудник продолжит диалог по готовому сценарию. На учениях переключение заняло меньше минуты.'};
      r.guards.g1={assigned:false,direction:directions[0],deadline:'',comment:exampleReason};
    }else r.risks[1]={level:'Низкий',comment:'У агента отдельная очередь запросов. Нагрузка на соседние сервисы не влияет на время ответа.'};
  }
  return r;
}
function record(id){
  const r=db[id]??=initial(id);
  // Only backfill the original bundled scenario, never an owner's actual proposal.
  if(id===agents[6].id&&r.submittedAt==='2026-12-20T09:00:00+03:00'&&r.guards.g1?.assigned===false&&r.guards.g1.comment==null){
    r.guards.g1.comment=exampleReason;
  }
  // Keep the submitted values separate from the editable assessment, including old demos.
  if(r.mode==='review')r.mode='sent';
  if((r.mode==='sent'||r.mode==='done')&&!r.submitted){
    r.submitted=snapshot(r);
    for(const [key,value] of Object.entries(r.decisions||{})){
      if(value!=='no')continue;
      if(key==='people')r.ownerProposal=null;
      else if(key.startsWith('r'))delete r.risks[key.slice(1)];
      else if(key.startsWith('g'))delete r.guards[key];
      else delete r.measures[key];
    }
    delete r.decisions;
    delete r.takenAt;
  }
  return r;
}
const requestedRole=new URLSearchParams(location.search).get('role');
let role=requestedRole==='rm'?'rm':'owner';
const isRM=()=>role==='rm';
let active=agents.find(a=>a.id===location.hash.slice(1));
let drawer,form,initialForm,restoreFocus,confirmAction,toastTimer;
let hiddenInfo=new Set(),riskSort=0;
const filter={stage:'',level:'',q:'',sort:0,search:false};
const sent=r=>r.mode==='sent';
const closed=r=>r.mode==='done';
function visible(a){
  const r=record(a.id);
  if(isRM()&&!sent(r)&&!closed(r))return {...blank(),name:r.name};
  if(!isRM()&&sent(r))return {...r,...ownerData(r)};
  return r;
}
const rec=()=>visible(active);
const count=r=>Object.keys(r.risks).length+Object.keys(r.guards).length+Object.keys(r.measures).length+Number(!!r.ownerProposal);
const allowed=()=>!!active&&!isRM()&&active.stage==='Требуется принятие'&&!sent(rec())&&!closed(rec())&&rec().deadlineAt>Date.now();
const drafting=()=>allowed()&&rec().mode==='draft';
const reviewing=()=>isRM()&&!!active&&sent(rec());
const stage=a=>{const r=visible(a);return closed(r)?'Согласовано':sent(r)?'Арбитраж':a.stage};
const original=(a,i)=>i===0?a.risk:levels[Math.max(2,levels.indexOf(a.risk),levels.indexOf(riskDefs[i][1]))];
function current(a,i){
  const r=visible(a);
  return closed(r)&&r.risks[i]?r.risks[i].level:original(a,i);
}
const highest=arr=>levels[Math.min(...arr.map(x=>levels.indexOf(x)))];
const total=a=>highest(riskDefs.map((_,i)=>current(a,i)));
const formatDay=(d,compact=false)=>new Date(d).toLocaleDateString('ru-RU',compact?{}:{day:'numeric',month:'long'});
const stamp=d=>new Date(d).toLocaleString('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
const badge=(label,color='gray',extra='')=>`<span class="pill ${color} ${extra}">${label}</span>`;
const dot=l=>`<i class="symbol s${levels.indexOf(l)}" aria-hidden="true"></i>`;
const level=l=>badge(dot(l)+esc(l),'l'+levels.indexOf(l),'level');
const arb=()=>badge(icon('cycle')+'Арбитраж','yellow','tiny arbitration');
const ai=()=>`<span class="magic" data-tip="Рекомендация ИИ">${icon('spark')}</span>`;
const recommend=()=>badge(ai()+'Рекомендация','blue','tiny');
function compare(from,to,editing=false,adjusted=false){
  if(!to||from===to)return level(from);
  const hint=`Действующий уровень — ${from.toLowerCase()}\n${adjusted?'К согласованию':editing?'Вы предлагаете':'Владелец предлагает'} — ${to.toLowerCase()}`;
  return `<span class="compare" tabindex="0" role="img" aria-label="${esc(hint)}" data-tip="${esc(hint)}">${level(from)}<i class="round">${icon('arrowright')}</i>${level(to)}</span>`;
}
const btn=(action,text,cl='btn',value='',attrs='')=>`<button type="button" class="${cl}" data-act="${action}" data-value="${esc(value)}" ${attrs}>${text}</button>`;
const ib=(act,symbol,label,cl='ib',value='',attrs='')=>btn(act,icon(symbol),cl,value,`aria-label="${esc(label)}" data-tip="${esc(label)}" ${attrs}`);
const line=(label,value)=>`<div class="line"><span>${label}</span><div>${value}</div></div>`;
const escText=s=>`<div class="read">${esc(s)}</div>`;
function notify(msg){
  const el=$('#toast');el.textContent=msg;el.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,2800);
}
function overlay(title,content,primary='',cb=null,secondary='Отменить'){
  const el=$('#modal');
  confirmAction=cb;
  el.innerHTML=`<header><h2 id="modalHeading">${title}</h2>${ib('hideModal','x','Закрыть')}</header><div class="modalBody">${content}</div>${primary?`<footer>${btn('hideModal',secondary)}${btn('confirm',primary,'btn green')}</footer>`:''}`;
  if(!el.open)el.showModal();
}
function hideModal(){ $('#modal').close();confirmAction=null; }
function renderShell(){
  const profile=users[role];
  $('#rail').innerHTML=`<a href="index.html" class="brand" aria-label="Все оценки"><i></i></a>
    ${ib('add','plus','Добавить оценку','rail-plus')}
    <div class="services">
      <a data-tip="Все оценки" href="index.html" aria-label="Все оценки">${icon('home')}</a>
      ${['bolt','check','pulse','chart','docs','scale','badge','target','bell','shield','pie'].map(k=>`<span aria-hidden="true">${icon(k)}</span>`).join('')}
      ${ib('registry','ai','Риски ИИ-агентов','selected')}
    </div>
    <div class="rail-foot">${ib('settings','settings','Сменить роль','gear','','id="gear" aria-controls="settings" aria-expanded="false"')}</div>`;
  $('#head').innerHTML=`${ib('help','help','Как пройти сценарий')}
    ${btn('settings',`<b class="avatar">${profile.initials}</b><span>${profile.name}<small>${profile.role}</small></span>`,'profile','','aria-label="Сменить роль. Сейчас '+profile.role+'"')}
    ${ib('registry','exit','К списку агентов')}`;
  $('#settings').innerHTML=`<div class="pop-title">Роль в прототипе</div>
    ${Object.entries(users).map(([id,u])=>btn('role',`<b class="avatar">${u.initials}</b>${u.role}${role===id?icon('checkmark'):''}`,'option '+(role===id?'chosen':''),id,`aria-pressed="${role===id}"`)).join('')}
    <hr>${btn('example',icon('cycle')+'Пример с арбитражем','option')}
    ${btn('reset',icon('history')+'Начать заново','option')}`;
  $('#settings').hidden=true;
}
function settings(open){
  $('#settings').hidden=!open;
  $(drawer?'#drawerGear':'#gear').setAttribute('aria-expanded',String(open));
  if(open)$('#settings .chosen').focus({preventScroll:true});
}
function route(a,nextRole=role,keepScroll=false,replace=false){
  if($('#guardComment').open)$('#guardComment').close();
  if(drawer)closeDrawer();
  if($('#modal').open)hideModal();
  if(role!==nextRole){filter.stage='';role=nextRole}
  const url=new URL(location.href);
  url.searchParams.delete('panel');
  if(isRM())url.searchParams.set('role','rm');else url.searchParams.delete('role');
  url.hash=a?.id||'';
  history[replace?'replaceState':'pushState'](null,'',url);
  active=a;renderShell();render();
  if(a)persist();
  if(!keepScroll)window.scrollTo(0,0);
}
function render(){
  $('#tip').hidden=true;
  document.title=(active?active.title+' · ':'')+'Риски ИИ-агентов';
  if(active){
    const first=!db[active.id];
    renderDetail();
    if(first)persist();
  }else registry();
}
function registry(){
  const pills=[['Оценить','Оценка','blue'],['Принять','Требуется принятие','yellow']];
  if(isRM())pills.push(['Арбитраж','Арбитраж','yellow']);
  $('#app').innerHTML=`<div class="intro">
    <div><h1>Риски ИИ-агентов</h1><p>${isRM()?'Откройте оценку, чтобы проверить риски и рассмотреть предложения владельца агента. Для быстрого поиска используйте фильтры.':'Здесь собраны оценки ваших ИИ-агентов. Откройте нужную, чтобы посмотреть риски, проверить назначенные Guardrails и предложить изменения.'}</p></div>
    <div class="pending"><i>${ai()}</i><div><b>В обработке</b><small>Ничего нет</small></div></div>
  </div>
  <div class="board"><b>Уровень риска</b><div class="grid4">
    ${levels.slice(0,4).map((l,i)=>btn('levelFilter',`<i class="halo l${i}">${dot(l)}</i>${l}<b>${agents.filter(a=>total(a)===l).length}</b>`,'tile '+(filter.level===l?'picked':''),l,`aria-pressed="${filter.level===l}"`)).join('')}
  </div></div>
  <div class="toolbar">
    <div class="flex wrap">${pills.map(([label,value,c])=>btn('stageFilter',label+badge(agents.filter(a=>stage(a)===value).length,c,'tiny'),'chip '+(filter.stage===value?'picked':''),value,`aria-pressed="${filter.stage===value}"`)).join('')}</div>
    <div class="flex tools">
      ${filter.search?`<input type="search" aria-label="Поиск агентов" id="query" placeholder="Название или код агента" value="${esc(filter.q)}">`:''}
      ${ib('search',filter.search?'x':'search',filter.search?'Закрыть поиск':'Поиск','tool')}
      ${btn('sortAgents',icon('sort')+['Новые','Старые','По названию'][filter.sort],'tool')}
      ${ib('filters','filter','Фильтры','tool '+(filter.stage||filter.level?'picked':''))}
    </div>
  </div><div id="rows"></div>`;
  rows();
}
function rows(){
  const candidates=agents.filter(a=>(!filter.stage||filter.stage===stage(a))&&(!filter.level||filter.level===total(a))&&
    [a.title,a.id,a.long,a.area,a.dept].join(' ').toLowerCase().includes(filter.q.toLowerCase().trim()));
  if(filter.sort===1)candidates.reverse();
  if(filter.sort===2)candidates.sort((a,b)=>a.title.localeCompare(b.title,'ru'));
  if(isRM()&&!filter.sort)candidates.sort((a,b)=>Number(sent(visible(b)))-Number(sent(visible(a))));
  $('#rows').innerHTML=candidates.map(a=>{
    const s=stage(a),color=s==='Согласовано'?'mint':s==='Оценка'?'blue':'yellow';
    return `<a class="registryCard" href="#${a.id}" data-act="agent" data-value="${a.id}">
      <div><div class="card-title"><h2>${esc(visible(a).name||a.title)}</h2><span>${icon('docs')} Версия ${a.version}</span></div>
      <div class="meta">${a.id} <i></i> ${a.dept} <i></i> ${a.area} <i></i> ${icon('docs')} Версия ${a.version}</div></div>
      <div class="end"><div class="flex">${badge(s,color)}${level(total(a))}</div><span>Последнее изменение от ${visible(a).updated?formatDay(visible(a).updated,true):a.date}</span></div>
    </a>`;
  }).join('')||`<div class="empty"><h2>Подходящих агентов нет</h2>${btn('clearFilters','Сбросить фильтры','link')}</div>`;
}

function info(title,copy,extra='',kind='blue',dismiss=false){
  return `<div class="notice ${kind}"><i>${kind==='warn'?'!':'i'}</i><div>${title?`<b>${title}</b>`:''}<p>${copy}</p>${extra}</div>${dismiss?ib('dismiss','x','Скрыть подсказку'):''}</div>`;
}
const bannerKey=()=>[role,active.id,rec().mode].join('-');
function topPanel(){
  const r=rec();
  let note='',event='';
  const msg=(title,body,extra='',kind)=>info(title,body,extra,kind,true);
  if(closed(r)){
    note=msg('Оценка согласована','В карточке показаны итоговые уровни рисков, Guardrails и меры. Предложения владельца сохранились в истории.');
    event='Риск-менеджер согласовал оценку';
  } else if(sent(r)){
    note=isRM()?msg('Владелец агента предложил изменения','Если всё подходит, нажмите «Согласовать оценку». Чтобы что-то изменить, откройте нужный риск, Guardrails или меры и нажмите «Редактировать».'):
      msg('Предложения отправлены на согласование','Риск-менеджер проверит предложения и при необходимости внесёт правки. До согласования действует прежняя оценка.',btn('role','Посмотреть как риск-менеджер','link','rm'));
    event='Владелец агента отправил предложения на арбитраж';
  } else if(drafting()){
    note=msg('Предложите изменения к результатам оценки','Откройте риск, Guardrails или меры и укажите, что хотите изменить. Когда закончите, отправьте предложения на согласование.');
  } else if(allowed()){
    note=msg('Вы можете оспорить результаты оценки в течение 3 дней',
       `Если вы не согласны с уровнем риска, назначенными Guardrails или мерами, предложите изменения и отправьте их на согласование до ${formatDay(r.deadlineAt)}, ${new Date(r.deadlineAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}.`,
       btn('start','Перейти к арбитражу','link'),'warn');
    event='Риск-менеджер подтвердил оценку';
  } else if(active.stage==='Требуется принятие'){
    note=isRM()?msg('Оценка у владельца агента','Когда владелец отправит предложения, вы увидите их здесь.'):
      msg('Срок подачи предложений истёк','Прошло три дня с момента подтверждения оценки.');
  }
  if(hiddenInfo.has(bannerKey())||(drafting()&&count(r)))note='';
  if(!note&&!event)return '';
  return `<div class="topPanel">${note}${event?`<div class="event"><i>${icon('bolt')}</i><span>${event}</span>${btn('history','Показать','muted')}</div>`:''}</div>`;
}
function side(){
  const r=rec();
  const status=closed(r)?'Согласовано':active.stage==='Оценка'?'Оценка':active.stage==='Согласовано'?'Согласовано':'Согласование';
  let action='';
  if(drafting())action=btn('submit','Отправить на согласование','btn green')+ib('summary','user','Посмотреть предложения','btn square');
  else if(allowed())action=btn('start','Арбитраж')+ib('recommend','spark','Рекомендации ИИ','btn square gradient');
  else if(reviewing())action=btn('approve','Согласовать оценку','btn green');
  else if(sent(r))action=btn('summary','Посмотреть предложения');
  else if(closed(r))action=btn('history','Посмотреть изменения');
  return `<aside>
    <div class="infoBox">
      <b>Информация</b>
      ${line('Задача:',`${btn('details',icon('clock')+'Верификация','link')}<small>${status==='Согласовано'?'Завершена':'В работе  ·  1 день'}</small>`)}
      <hr>
      ${line('Оценка:','<b>GigaCode</b>')}
      ${line('Статус:',badge(status,status==='Согласовано'?'mint':'blue'))}
      ${line('Владелец:','Морозов А. И.')}
      ${line('Подразделение:',`<span class="truncate" data-tip="${active.dept}">${active.dept}</span>`)}
      ${line('Верификатор:','Иванова Д. С.')}
    </div>
    ${btn('details','Подробнее о версии'+icon('chevron'),'sideLink moreVersion')}
    ${btn('history','История версии и изменения'+icon('history'),'sideLink')}
    <div class="actions">${action?`<div class="flex">${action}</div>`:''}<div class="flex">${btn('download',icon('download')+'Скачать отчёт')}</div></div>
  </aside>`;
}
function renderDetail(){
  const a=active,r=rec(),pending=!closed(r);
  const changes=(Object.keys(r.guards).length||r.ownerProposal)&&pending;
  const section=(act,title,tags)=>btn(act,`<h2>${title} <em>3</em></h2>${tags}<i class="round">${icon('chevron')}</i>`,'sectionRow');
  $('#app').innerHTML=`<div class="agentTop">
    ${ib('registry','arrowleft','К списку агентов','back')}
    <div><h1>${esc(r.name||a.long||a.title)}</h1>
    <div class="attributes"><span>LLM приложение</span>${btn('details','Версия-'+a.version,'link')}<span>Опытная эксплуатация</span><span>${a.id}</span>${btn('details','Подробнее','link')}</div></div>
    <div class="flex">${!isRM()?btn('rename',icon('edit')+'Редактировать'):''}${ib('more','more','Действия с оценкой','btn square')}</div>
  </div>
  <div class="columns"><div class="main">
    ${topPanel()}
    <section class="riskBox">
      <div class="flex"><h2>Уровень риска</h2>${level(total(a))}</div>
      <div class="grid4">${['УМР','УОР','ДТН','ДКБ'].map(dept=>`<div class="dept"><h2>${dept}</h2>${level(highest(riskDefs.flatMap((d,i)=>d[3]===dept?[current(a,i)]:[])))}</div>`).join('')}</div>
    </section>
    ${section('guards','Guardrails',changes?arb()+badge(ai(),'blue','tiny iconOnly'):recommend())}
    ${section('measures','Меры митигации',pending&&Object.keys(r.measures).length?arb():badge(closed(r)&&Object.keys(r.measures).length?'Согласованы':'Отсутствуют','gray','tiny'))}
    <div class="listHead"><h2>Список рисков <em>${riskDefs.length}</em></h2>
      ${btn('sortRisks',icon('sort')+['По умолчанию','Сначала высокие','Сначала с изменениями'][riskSort],'sort')}
    </div>
    <div id="risks">${riskRows()}</div>
  </div>${side()}</div>`;
}
function riskRows(){
  const a=active,r=rec();
  const ids=riskDefs.map((_,i)=>i);
  if(riskSort===1)ids.sort((a1,b)=>levels.indexOf(current(a,a1))-levels.indexOf(current(a,b)));
  if(riskSort===2)ids.sort((a1,b)=>Number(!!r.risks[b])-Number(!!r.risks[a1]));
  return ids.map(i=>{
    const [title,,reason]=riskDefs[i],p=!closed(r)&&r.risks[i];
    return `<article class="riskCard" data-act="risk" data-value="${i}">
      <div class="riskLine">${btn('risk',title,'riskTitle',i)}
       <div class="flex tags">${p?compare(current(a,i),p.level,false,reviewing()&&p.level!==ownerData(r).risks[i]?.level):ai()+level(current(a,i))}
       ${drafting()||reviewing()?ib('riskEdit','edit',reviewing()?'Редактировать риск':p?'Редактировать оценку':'Предложить свою оценку','round',i):''}</div>
      </div>
      <details class="reason"><summary><b>Обоснование</b><span>${reason}</span></summary><p>${reason}</p></details>
    </article>`;
  }).join('');
}
function start(){if(!allowed())return;rec().mode='draft';persist();renderDetail()}

// Drawers share one focus trap and a single unsaved changes prompt.
function openDrawer(kind,i){
  if(!drawer)restoreFocus=document.activeElement;
  drawer={kind,i,edit:false};form=null;
  $('#shell').inert=true;$('#shade').hidden=false;
  if(!$('#drawerGear')){
    $('#drawer').insertAdjacentHTML('beforeend',ib('settings','settings','Сменить роль','gear','','id="drawerGear" aria-expanded="false" aria-controls="settings"'));
    $('#drawer').append($('#settings'));
  }
  document.body.classList.add('locked');
  $('.dismiss').innerHTML=icon('x');
  draw();
  $('#drawer').focus({preventScroll:true});
}
function dirty(){return form&&JSON.stringify(form)!==initialForm}
function abandon(cb){
  if(!dirty())return cb();
  overlay('Отменить изменения?','Если выйти сейчас, последние правки не сохранятся.','Выйти без сохранения',()=>{hideModal();cb()},'Продолжить редактирование');
}
function closeDrawer(){
  settings(false);
  $('#shell').append($('#settings'));$('#drawerGear')?.remove();
  drawer=null;form=null;$('#shade').hidden=true;$('#shell').inert=false;$('#tip').hidden=true;
  document.body.classList.remove('locked');
  restoreFocus?.focus?.({preventScroll:true});
}
function viewAgain(){form=null;drawer.edit=false;draw()}
function draw(keep=false){
  const scroll=$('#dBody').scrollTop;
  $('#tip').hidden=true;
  const {kind,i,edit}=drawer;
  ({risk:riskDrawer,guards:guardDrawer,measures:measureDrawer,history:historyDrawer,details:detailsDrawer,review:reviewDrawer})[kind](i,edit);
  $('#dBody').scrollTop=keep?scroll:0;
}
function layout(title,content,foot='',sub='',extra=''){
  $('#dHead').innerHTML=`<div class="dTitle">${sub?`<div class="overline">${sub}</div>`:''}<h1 id="drawerTitle">${title}</h1></div>${extra}`;
  $('#dBody').innerHTML=content;
  $('#dFoot').innerHTML=foot;
  $('#dFoot').hidden=!foot;
}
const editFooter=(label='Сохранить')=>btn('cancel','Отменить')+btn('save',label,'btn green');
function edit(){
  if(!allowed()&&!reviewing())return;
  if(allowed()&&!drafting())start();
  const r=rec();
  if(drawer.kind==='risk')form=reviewing()?{level:r.risks[drawer.i]?.level||original(active,drawer.i)}:clone(r.risks[drawer.i]||{level:'',comment:''});
  if(drawer.kind==='guards')form={
    owners:[...r.ownerProposal||defaultOwners],
    guards:Object.fromEntries(guardDefs.map(g=>{
      const v=guardValue(g,r.guards[g.id]);
      // Re-enabling a previously assigned guard restores its original plan.
      if(turningOff(g,v)){v.direction=g.direction;v.deadline=g.deadline}
      return [g.id,v];
    }))
  };
  if(drawer.kind==='measures')form=Object.fromEntries(measures.map(m=>[m.id,
    reviewing()?{request:r.measures[m.id]?.request||m.desc}:clone(r.measures[m.id]||{request:'',comment:''})]));
  drawer.edit=true;initialForm=JSON.stringify(form);draw();
}
function saveDraft(message){
  const r=rec();r.updated=Date.now();persist();renderDetail();viewAgain();notify(message);
}
function managerFooter(){
  return reviewing()?btn('edit','Редактировать'):'';
}
const textField=(label,value,id,hint)=>`<label class="field">${label}<span class="textBlock"><textarea id="${id}" placeholder="${hint}" maxlength="2000">${esc(value)}</textarea><span class="counter">${value.length}/2000</span></span></label>`;
function riskDrawer(i,editing){
  const r=rec(),p=r.risks[i], [title,,reason]=riskDefs[i];
  const proposal=ownerData(r).risks[i],manager=reviewing();
  const base=current(active,i);
  const cta=p?'Редактировать оценку':'Предложить свою оценку';
  const display=editing?form.level:!closed(r)&&p?.level;
  const levelRow=`<div class="levelRow"><span>Уровень риска</span>${compare(base,display,editing,manager&&display!==proposal?.level)}
    ${allowed()&&!editing?btn('edit',cta,'link nearLevel'):''}</div>`;
  const overline=`CRA-${12323+i}${p&&!closed(r)?arb():''}`;
  const showComment=proposal?.comment?`<h3>Комментарий владельца</h3>${escText(proposal.comment)}`:'';
  if(!editing){
    const footer=allowed()?btn('edit',cta,p?'btn':'btn green'):managerFooter();
    const proposed=proposal&&proposal.level!==(display||base)?`<div class="ownerLevel">Владелец предложил ${level(proposal.level)}</div>`:'';
    return layout(title,`<div class="riskView"><h2>Данные риска</h2>
      <span class="caption">Обоснование уровня риска</span><p>${reason}</p>
      ${proposed}${showComment}</div>`,footer,overline,levelRow);
  }
  const options=[levels[4],...levels.slice(0,4)].filter(l=>manager||l!==base);
  const pickLabel=manager?'Уровень риска':'Вы предлагаете';
  const mark=l=>manager&&l===base?'<small>Исходный</small>':manager&&l===proposal?.level?'<small>Предложение владельца</small>':'';
  const pick=`<div class="selector">
    <span id="chooseLabel">${pickLabel}</span>
    ${btn('pickLevel',`${form.level?dot(form.level)+form.level:'<span class="placeholder">Выберите один из пунктов</span>'}${icon('down')}`,'selectBtn','','id="levelPick" aria-haspopup="listbox" aria-labelledby="chooseLabel" aria-expanded="false"')}
    <div id="options" class="popup" role="listbox" aria-labelledby="chooseLabel" hidden>
      ${options.map(l=>btn('chooseLevel',dot(l)+l+mark(l),'option',l,`role="option" aria-selected="${form.level===l}"`)).join('')}
    </div></div>`;
  if(manager)return layout(title,`<div class="formBlock managerForm">${pick}</div>
    <div class="riskView">${showComment}<h3>Обоснование уровня риска</h3><p>${reason}</p></div>`,
    editFooter(),overline,levelRow);
  layout('Спор по риску',
    info('','Вы предлагаете новый уровень риска. До согласования оценки действует прежний уровень.')+
    `<div class="formBlock">${pick}
      ${textField('Комментарий',form.comment,'comment','Например, при сбое агент переключается на резервную платформу.')}
      <p class="error" id="riskError" role="alert" hidden>Выберите другой уровень риска и объясните, почему он подходит.</p>
    </div>
    <details open class="reason expanded"><summary><b>Обоснование риска</b></summary><p>${reason}</p></details>
    ${p?btn('removeRisk','Удалить предложение','link danger'):''}`,
    editFooter('Продолжить'),overline,levelRow);
}
function saveRisk(){
  if(reviewing()){
    const i=drawer.i;
    if(form.level===original(active,i))delete rec().risks[i];
    else rec().risks[i]={level:form.level};
    return saveDraft('Уровень риска сохранён');
  }
  if(!form.level||!form.comment.trim()){
    $('#riskError').hidden=false;
    $(form.level?'#comment':'#levelPick').focus();
    return;
  }
  rec().risks[drawer.i]={level:form.level,comment:form.comment.trim()};
  saveDraft('Предложение сохранено. Отправьте его из карточки оценки.');
}
function guardValue(g,p){
  return {assigned:p?.assigned??g.assigned,direction:p?.direction||g.direction,deadline:p?.deadline??g.deadline,...(p?.comment?{comment:p.comment}:{})};
}
const guardChanged=(g,v)=>v.assigned!==g.assigned||(v.assigned&&(v.direction!==g.direction||v.deadline!==g.deadline));
const turningOff=(g,v)=>g.assigned&&v?.assigned===false;
const missingReasons=guards=>guardDefs.filter(g=>turningOff(g,guards[g.id])&&!guards[g.id].comment?.trim());
function reasonInput(g,v){
  const text=v.comment||'';
  return `<div class="guardReason">
    <label class="field" for="why-${g.id}">Причина отключения <span aria-hidden="true">*</span></label>
    <div class="textBlock"><textarea required id="why-${g.id}" data-reason="${g.id}"
      aria-describedby="error-${g.id}" maxlength="2000" rows="2"
      placeholder="Например, число повторных вызовов уже ограничено на платформе.">${esc(text)}</textarea>
      <span class="counter">${text.length}/2000</span></div>
    <p id="error-${g.id}" class="error" role="alert" hidden>Объясните, почему этот Guardrail можно отключить.</p>
  </div>`;
}
function showMissingReasons(){
  const missing=missingReasons(form.guards);
  for(const g of missing){
    $('#why-'+g.id).setAttribute('aria-invalid','true');
    $('#error-'+g.id).hidden=false;
  }
  if(missing.length)$('#why-'+missing[0].id).focus();
  return missing.length>0;
}
function commentButton(id){
  const g=guardDefs.find(x=>x.id===id);
  if(!g||!ownerData(rec()).guards[id]?.comment?.trim())return '';
  return btn('guardComment',icon('comment'),'commentIcon',id,
    `aria-label="Комментарий владельца к Guardrail «${esc(g.title)}»" aria-haspopup="dialog" aria-controls="guardComment" data-tip="Посмотреть комментарий"`);
}
function showGuardComment(id){
  const g=guardDefs.find(x=>x.id===id),p=ownerData(rec()).guards[id];
  if(!g||!p?.comment?.trim())return;
  const panel=$('#guardComment');
  panel.innerHTML=`<button type="button" class="dismiss" data-act="closeComment" aria-label="Закрыть комментарий" autofocus>${icon('x')}</button>
    <div class="dTitle"><div class="overline">Guardrails ${closed(rec())?'':arb()}</div>
    <h1 id="reasonTitle">${esc(g.title)}</h1></div>
    <div class="commentBody">
      <h2>${turningOff(g,p)?'Причина отключения':'Комментарий владельца'}</h2>
      <div class="flex author"><b class="avatar">${users.owner.initials}</b>
        <div><b>${users.owner.name}</b><small>${users.owner.role}</small></div>
      </div>
      <p class="read" id="reasonBody">${esc(p.comment)}</p>
    </div>`;
  panel.showModal();
}
const sameOwners=arr=>arr.length===defaultOwners.length&&defaultOwners.every(x=>arr.includes(x));
const dateText=s=>s?s.split('-').reverse().join('.'):'Дата не указана';
const guardText=v=>v.assigned?'Назначен · '+v.direction+' · '+dateText(v.deadline):'Не назначен';
function peopleBlock(editing){
  const r=rec(),pending=!!r.ownerProposal&&!closed(r);
  const sel=editing?form.owners:r.ownerProposal||defaultOwners;
  const changed=editing?!sameOwners(sel):pending;
  const names=sel.map(o=>badge(esc(o),'gray','tiny')).join('');
  return `<div class="people"><div class="flex wrap"><h3>Ответственные сотрудники</h3>${changed?arb():''}</div>
    ${editing?btn('pickPeople',`<span class="flex wrap">${names||'Выберите сотрудников'}</span>${icon('down')}`,'selectBtn','','id="pickPeople" aria-expanded="false"'):
      `<div class="flex wrap">${names}</div>`}
    ${editing?`<div id="people" class="popup" hidden>${owners.map(o=>`<label class="option"><input type="checkbox" name="owner" value="${esc(o)}" ${sel.includes(o)?'checked':''}>${esc(o)}</label>`).join('')}</div>
      <p id="ownerError" class="error" hidden>Выберите хотя бы одного сотрудника.</p>`:
      pending?`<p>Сейчас отвечают за Guardrails — ${defaultOwners.join(', ')}.</p>`:''}
    </div>`;
}
function guardCard(g,editing){
  const r=rec(),p=r.guards[g.id],pending=p&&!closed(r);
  const v=editing?form.guards[g.id]:guardValue(g,p);
  const changed=editing?guardChanged(g,v):pending;
  const label=v.assigned?'Назначен':changed?'Отключён':'Не назначен';
  const hint=changed?`Сейчас — ${guardText(g)}\n${reviewing()?'К согласованию':'Предложение'} — ${guardText(v)}`:'';
  const mark=changed?(g.recommended?badge(ai(),'blue','tiny iconOnly'):'')+arb():g.recommended?recommend():'';
  const status=editing?`<span class="guardStatus">${reviewing()?commentButton(g.id):''}${btn('toggleGuard','<i></i>','switch',g.id,`role="switch" aria-checked="${v.assigned}" aria-label="${g.title}"`)}</span>`:
    `<span class="guardStatus">${commentButton(g.id)}<span ${hint?`data-tip="${esc(hint)}" tabindex="0"`:''}>${badge((v.assigned?icon('clock'):'')+label,v.assigned?'blue':'gray','tiny')}</span></span>`;
  const details=`<div class="guardSettings">
      <div><b>Направление</b><div class="directions">${directions.map(d=>btn('direction',d,'chip '+(v.direction===d?'picked':''),g.id+'|'+d,`aria-pressed="${v.direction===d}" ${v.assigned?'':'disabled'}`)).join('')}</div></div>
      <label>Плановая дата внедрения<input type="date" aria-label="Плановая дата внедрения · ${g.title}" data-guard="${g.id}" value="${esc(v.deadline)}" ${v.assigned?'':'disabled'}></label>
    </div>`;
  const tags=`<div class="flex wrap guardMeta">${badge(icon(['in','out','both'][directions.indexOf(v.direction)])+v.direction,'gray','tiny')}${badge(icon('calendar')+dateText(v.deadline),'gray','tiny')}</div>`;
  return `<section class="guard">
    <div class="guardTop"><div class="flex wrap"><h3>${g.title}</h3>${mark}</div>${status}</div>
    <p>${g.desc}</p>
    ${editing?(!reviewing()&&turningOff(g,v)?reasonInput(g,v):details):v.assigned?tags:''}
    ${!editing&&pending&&isRM()?`<p class="original">Сейчас — ${guardText(g)}</p>`:''}
  </section>`;
}
function guardDrawer(_,editing){
  const tip=!editing&&allowed()?info('Вы можете оспорить назначенные Guardrails','Нажмите «Предложить изменения», чтобы включить или отключить Guardrails, изменить сроки или выбрать других ответственных.'):'';
  layout('Guardrails',tip+peopleBlock(editing)+guardDefs.map(g=>guardCard(g,editing)).join(''),
    editing?editFooter():allowed()?btn('edit','Предложить изменения','btn green'):managerFooter());
}
function saveGuards(){
  if(!form.owners.length){$('#ownerError').hidden=false;$('#pickPeople').focus();return}
  if(!reviewing()&&showMissingReasons())return;
  const r=rec();r.guards={};
  for(const g of guardDefs){
    const v=form.guards[g.id];
    if(!guardChanged(g,v))continue;
    const saved={assigned:v.assigned,direction:v.direction,deadline:v.assigned?v.deadline:''};
    if(turningOff(g,v)&&!reviewing())saved.comment=v.comment.trim();
    r.guards[g.id]=saved;
  }
  r.ownerProposal=sameOwners(form.owners)?null:[...form.owners];
  saveDraft('Изменения Guardrails сохранены');
}

function measureDrawer(_,editing){
  const cards=measures.map(m=>{
    const r=rec(),p=r.measures[m.id],source=ownerData(r).measures[m.id];
    let fields='';
    if(editing&&reviewing())fields=textField('Описание меры',form[m.id].request,m.id+'-request',m.desc);
    else if(editing)fields=textField('Ваше предложение',form[m.id].request,m.id+'-request','Что вы хотите изменить?')+
      textField('Комментарий',form[m.id].comment,m.id+'-comment','Почему это нужно?')+`<p hidden class="error" id="err-${m.id}">Заполните оба поля или очистите их.</p>`;
    else if(p&&!closed(r))fields=escText(p.request+(source?.comment?'\n'+source.comment:''));
    return `<section class="guard measure"><div class="flex wrap"><h3>${m.title}</h3>${p&&!closed(r)?arb():''}</div><p>${esc(closed(r)&&p?p.request:m.desc)}</p>${fields}</section>`;
  }).join('');
  layout('Меры митигации',(editing?info('',reviewing()?'Чтобы вернуть исходное описание меры, очистите поле.':'Заполните только те меры, которые хотите изменить. Чтобы убрать предложение, очистите оба поля.'):'')+cards,
    editing?editFooter():allowed()?btn('edit','Предложить изменения','btn green'):managerFooter());
}
function saveMeasures(){
  const changes={};let invalid=false;
  for(const m of measures){
    const request=form[m.id].request.trim();
    if(reviewing()){
      if(request&&request!==m.desc)changes[m.id]={request};
      continue;
    }
    const comment=form[m.id].comment.trim();
    const wrong=!!request!==!!comment;
    $('#err-'+m.id).hidden=!wrong;
    if(wrong)invalid=true;
    if(request&&comment)changes[m.id]={request,comment};
  }
  if(invalid){$('.error:not([hidden])').scrollIntoView({block:'center'});return}
  rec().measures=changes;saveDraft(reviewing()?'Меры сохранены':'Предложения по мерам сохранены');
}
function items(r=rec()){
  const list=[];
  for(const [i,p] of Object.entries(r.risks)){
    list.push({key:'r'+i,title:riskDefs[i][0],from:original(active,+i),to:p.level,comment:p.comment});
  }
  for(const g of guardDefs)if(r.guards[g.id]){
    const v=guardValue(g,r.guards[g.id]);
    list.push({key:g.id,title:g.title,from:guardText(g),to:guardText(v),comment:v.comment});
  }
  if(r.ownerProposal)list.push({key:'people',title:'Ответственные за Guardrails',from:defaultOwners.join(', '),to:r.ownerProposal.join(', ')});
  for(const m of measures)if(r.measures[m.id]){
    list.push({key:m.id,title:m.title,from:m.desc,to:r.measures[m.id].request,comment:r.measures[m.id].comment});
  }
  return list;
}
function itemCards(r=rec()){
  return items(r).map(({key,title,from,to,comment})=>`<div class="proposal">
    <h3>${title}${key.startsWith('g')?commentButton(key):''}</h3>
    ${key[0]==='r'&&!closed(rec())?compare(from,to):`<p>${esc(from)} → ${esc(to)}</p>`}
    ${comment&&!key.startsWith('g')?escText(comment):''}
  </div>`).join('');
}
function historyDrawer(){
  const r=rec();
  const entry=(date,title)=>`<div class="entry"><div class="caption">${date}</div><h3>${title}</h3></div>`;
  const finalVersion=closed(r)?entry(stamp(r.doneAt),'Риск-менеджер согласовал оценку')+
    (count(r)?itemCards(r):'<p class="unchanged">Согласована исходная оценка.</p>'):'';
  const submitted=r.submittedAt?entry(stamp(r.submittedAt),'Владелец отправил предложения на арбитраж')+itemCards(ownerData(r)):'';
  layout('История версии и изменения',finalVersion+submitted+
    (drafting()&&count(r)?entry('Черновик','Владелец подготовил предложения')+itemCards():'')+
    entry(active.date,active.stage==='Оценка'?'Началась оценка агента':'Риск-менеджер подтвердил оценку'),btn('close','Закрыть'));
}
function detailsDrawer(){
  layout('Подробнее о версии',`<h2>${esc(rec().name||active.long||active.title)}</h2>
    ${line('Версия',active.version)}${line('Код агента',active.id)}${line('Подразделение',active.dept)}
    ${line('Направление',active.area)}${line('Эксплуатация','Опытная')}

    ${line('Владелец',users.owner.name)}${line('Верификатор',users.rm.name)}
    ${line('Уровень риска',level(total(active)))}`,btn('history','История версии и изменения'));
}
function submit(){
  if(!drafting())return;
  // Previously saved drafts may predate the required comment.
  if(missingReasons(rec().guards).length){
    openDrawer('guards');edit();showMissingReasons();return;
  }
  if(!count(rec()))return overlay('Пока нет предложений','Откройте нужный риск, Guardrails или меры и сохраните изменения. После этого их можно будет отправить на согласование.','Выбрать риск',()=>{hideModal();$('#risks').scrollIntoView({block:'start'})},'Закрыть');
  overlay('Отправить на согласование?',`<p>Риск-менеджер проверит предложения и согласует оценку целиком. После отправки вы не сможете изменить предложения.</p>${itemCards()}`,
    'Отправить',()=>{
      if(!drafting()){hideModal();render();return}
      const r=rec();r.submitted=snapshot(r);r.mode='sent';r.submittedAt=new Date().toISOString();r.updated=Date.now();
      persist();hideModal();render();window.scrollTo(0,0);
    },'Вернуться');
}
function reviewDrawer(){
  const data=ownerData(rec());
  layout('Предложения владельца',
    count(data)?itemCards(data):'<p>Пока нет предложений. Выберите риск, Guardrails или меры и сохраните изменения.</p>',
    drafting()&&count(data)?btn('submit','Отправить на согласование','btn green'):btn('close','Закрыть'));
}
function approve(){
  if(!reviewing()||drawer)return;
  const r=rec();
  r.mode='done';r.doneAt=new Date().toISOString();r.updated=Date.now();
  persist();render();window.scrollTo(0,0);
}
function download(){
  const r=rec();
  const lines=[active.title,'Версия '+active.version,'Уровень риска — '+total(active),'Статус — '+stage(active),'','Риски',
    ...riskDefs.map(([title],i)=>title+' — '+current(active,i)),'','Guardrails',
    ...guardDefs.map(g=>g.title+' — '+guardText(closed(r)?guardValue(g,r.guards[g.id]):g)),
    'Ответственные — '+(closed(r)&&r.ownerProposal?r.ownerProposal:defaultOwners).join(', ')];
  if(closed(r))lines.push('','Меры митигации',...measures.map(m=>m.title+' — '+(r.measures[m.id]?.request||m.desc)));
  const submitted=ownerData(r);
  if(count(submitted))lines.push('','Предложения владельца',...items(submitted).map(x=>x.title+'\n'+x.from+' → '+x.to+(x.comment?'\n'+x.comment:'')+'\n'));
  const anchor=document.createElement('a');
  anchor.href=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\n')],{type:'text/plain;charset=utf-8'}));
  anchor.download=active.id+'-report.txt';anchor.click();setTimeout(()=>URL.revokeObjectURL(anchor.href),1000);
}
function filters(){
  const choice=(title,id,values,selected)=>`<label class="field">${title}<select id="${id}"><option value="">Все</option>${values.map(v=>`<option ${v===selected?'selected':''}>${v}</option>`).join('')}</select></label>`;
  overlay('Фильтры',choice('Статус','stageFilter',['Оценка','Требуется принятие','Арбитраж','Согласовано'],filter.stage)+
    choice('Уровень риска','riskFilter',levels.slice(0,4),filter.level)+btn('clearFilters','Сбросить фильтры','link'),'Применить',()=>{
      filter.stage=$('#stageFilter').value;filter.level=$('#riskFilter').value;hideModal();registry();
    });
}
function demoReset(example=false){
  const target=example?agents[6]:active||agents[0];
  const reset=()=>{
    hideModal();db[target.id]=initial(target.id);persist();hiddenInfo.clear();
    route(target,example?'rm':'owner');
  };
  if(example&&record(target.id).mode==='sent')return route(target,'rm');
  overlay(example?'Вернуть пример к началу?':'Начать заново?',`По агенту «${target.title}» восстановятся исходные данные примера. Сохранённые в прототипе изменения по этому агенту будут удалены. Остальные оценки сохранятся.`,'Начать заново',reset);
}
function showMore(){
  overlay('Действия с оценкой',
    btn('details',icon('docs')+'Подробнее о версии','option')+btn('history',icon('history')+'История версии и изменения','option')+
    btn('download',icon('download')+'Скачать отчёт','option')+(drafting()?btn('discard',icon('x')+'Отменить арбитраж','option danger'):''));
}

function switchRole(id){
  const before=drawer;
  const scroll=$('#dBody').scrollTop;
  const change=()=>{
    route(active,id,true,true);
    if(before){
      const reopen=before.kind==='review'&&!sent(rec())&&!closed(rec())?'details':before.kind;
      openDrawer(reopen,before.i);$('#dBody').scrollTop=scroll;
    }
  };
  if(id!==role)abandon(change);
}
function pickMenu(id,trigger,force){
  const menu=$(id);
  if(!menu)return;
  const open=force??menu.hidden;
  menu.hidden=!open;$(trigger).setAttribute('aria-expanded',String(open));
  if(open)menu.querySelector('[aria-selected="true"],button,input')?.focus({preventScroll:true});
}
function perform(action,v,el){
  if(action==='guardComment')return showGuardComment(v);
  if(action==='closeComment')return $('#guardComment').close();
  if($('#modal').open&&!['confirm','hideModal'].includes(action))hideModal();
  switch(action){
    case 'confirm':return confirmAction?.();
    case 'hideModal':return hideModal();
    case 'registry':return route(null);
    case 'agent':return route(agents.find(a=>a.id===v));
    case 'settings':return settings($('#settings').hidden);
    case 'role':return switchRole(v);
    case 'example':return abandon(()=>{if(drawer)closeDrawer();demoReset(true)});
    case 'reset':return abandon(()=>{if(drawer)closeDrawer();demoReset()});
    case 'add':return overlay('Создание оценки','В этом прототипе можно проверить готовую оценку и пройти арбитраж по ней.', 'Открыть оценку',()=>route(agents[0],'owner'));
    case 'help':return overlay('Как пройти арбитраж',`<p>Откройте оценку со статусом «Требуется принятие» под ролью владельца. Перейдите к арбитражу, сохраните предложения по отдельным пунктам и отправьте их на согласование.</p><p>Нажмите на шестерёнку в левом нижнем углу и выберите риск-менеджера. При необходимости отредактируйте риски, Guardrails или меры. Затем нажмите «Согласовать оценку» в карточке агента.</p><p>Данные прототипа сохраняются только в этом браузере.</p>`,'Открыть готовый пример',()=>{hideModal();demoReset(true)},'Закрыть');
    case 'levelFilter':filter.level=filter.level===v?'':v;return registry();
    case 'stageFilter':filter.stage=filter.stage===v?'':v;return registry();
    case 'search':filter.search=!filter.search;filter.q='';registry();return $('#query')?.focus();
    case 'sortAgents':filter.sort=(filter.sort+1)%3;return registry();
    case 'filters':return filters();
    case 'clearFilters':Object.assign(filter,{stage:'',level:'',q:'',sort:0,search:false});return registry();
    case 'rename':{
      const r=record(active.id);
      return overlay('Редактировать карточку',`<label class="field">Название агента<textarea id="agentName" maxlength="180">${esc(r.name||active.long||active.title)}</textarea></label>`,'Сохранить',()=>{
        const value=$('#agentName').value.trim();if(!value)return $('#agentName').focus();
        r.name=value;persist();hideModal();render();
      });
    }
    case 'more':return showMore();
    case 'recommend':return openDrawer('guards');
    case 'start':return start();
    case 'dismiss':hiddenInfo.add(bannerKey());return renderDetail();
    case 'discard':return overlay('Отменить арбитраж?','Все предложения по этой оценке будут удалены.','Удалить предложения',()=>{
      const r=rec();Object.assign(r,{mode:'view',risks:{},guards:{},measures:{},ownerProposal:null});persist();hideModal();render();
    },'Вернуться');
    case 'details':case 'history':case 'guards':case 'measures':return openDrawer(action);
    case 'sortRisks':riskSort=(riskSort+1)%3;return renderDetail();
    case 'risk':case 'riskEdit':
      openDrawer('risk',Number(v));if(action==='riskEdit'&&(drafting()||reviewing()))edit();return;
    case 'edit':return edit();
    case 'cancel':return abandon(viewAgain);
    case 'close':return abandon(closeDrawer);
    case 'save':
      if(!allowed()&&!reviewing())return overlay('Срок подачи предложений истёк','Прошло три дня с момента подтверждения оценки.');
      return ({risk:saveRisk,guards:saveGuards,measures:saveMeasures})[drawer.kind]();
    case 'pickLevel':return pickMenu('#options','#levelPick');
    case 'chooseLevel':form.level=v;draw(true);return $(reviewing()?'#levelPick':'#comment').focus({preventScroll:true});
    case 'removeRisk':if(!drafting())return;return overlay('Удалить предложение?','Для этого риска останется текущий уровень.','Удалить',()=>{
      delete rec().risks[drawer.i];hideModal();saveDraft('Предложение удалено');
    });
    case 'pickPeople':return pickMenu('#people','#pickPeople');
    case 'toggleGuard':{
      form.guards[v].assigned=!form.guards[v].assigned;draw(true);
      if($('#why-'+v))return $('#why-'+v).focus();
      return $('[data-act="toggleGuard"][data-value="'+v+'"]').focus({preventScroll:true});
    }
    case 'direction':{
      const [id,d]=v.split('|');form.guards[id].direction=d;draw(true);
      return $('[data-act="direction"][data-value="'+v+'"]').focus({preventScroll:true});
    }
    case 'download':return download();
    case 'summary':return openDrawer('review');
    case 'submit':return submit();

    case 'approve':return approve();
  }
}
document.addEventListener('click',e=>{
  const t=e.target,el=t.closest('[data-act]'),action=el?.dataset.act;
  $('#tip').hidden=true;
  if(t===$('#guardComment')&&e.clientX<t.getBoundingClientRect().left)return t.close();
  if(action!=='settings'&&!t.closest('#settings')||t.closest('#settings button'))settings(false);
  if(!t.closest('.selector'))pickMenu('#options','#levelPick',false);
  if(!t.closest('.people'))pickMenu('#people','#pickPeople',false);
  if(t===$('#shade'))return abandon(closeDrawer);
  if(!el||t.closest('details')&&action==='risk')return;
  if(el.tagName==='A'&&(e.ctrlKey||e.metaKey||e.shiftKey))return;
  e.preventDefault();perform(action,el.dataset.value,el);
});
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.id==='query'){filter.q=el.value;rows();return}
  if(!form||el.tagName!=='TEXTAREA')return;
  if(el.id==='comment')form.comment=el.value;
  else if(drawer.kind==='guards'&&el.dataset.reason){
    const id=el.dataset.reason;
    form.guards[id].comment=el.value;
    if(el.value.trim()){
      el.removeAttribute('aria-invalid');
      $('#error-'+id).hidden=true;
    }
  }
  else if(drawer.kind==='measures'){
    const [id,k]=el.id.split('-');form[id][k]=el.value;
  }
  el.nextElementSibling.textContent=el.value.length+'/2000';
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.name==='owner'){
    const which=el.value;
    form.owners=$$('#people input:checked').map(i=>i.value);
    draw(true);pickMenu('#people','#pickPeople',true);
    $$('#people input').find(i=>i.value===which)?.focus({preventScroll:true});
  }
  if(el.dataset.guard){
    form.guards[el.dataset.guard].deadline=el.value;
    const card=el.closest('.guard'), g=guardDefs.find(x=>x.id===el.dataset.guard);
    const tmp=document.createElement('div');tmp.innerHTML=guardCard(g,true);
    card.querySelector('.guardTop').innerHTML=tmp.querySelector('.guardTop').innerHTML;
  }
});
document.addEventListener('keydown',e=>{
  if($('#modal').open||$('#guardComment').open)return;
  if(e.key==='Escape'){
    if(!$('#tip').hidden){$('#tip').hidden=true;return}
    if(!$('#settings').hidden){settings(false);return $(drawer?'#drawerGear':'#gear').focus()}
    if($('#options:not([hidden])')){pickMenu('#options','#levelPick',false);return $('#levelPick').focus()}
    if($('#people:not([hidden])')){pickMenu('#people','#pickPeople',false);return $('#pickPeople').focus()}
    if(drawer)abandon(closeDrawer);
    return;
  }
  if(['ArrowUp','ArrowDown'].includes(e.key)&&e.target.closest('#options,#levelPick,#settings')){
    e.preventDefault();
    if(e.target.id==='levelPick')return pickMenu('#options','#levelPick',true);
    const group=[...e.target.closest('.popup').querySelectorAll('button')];
    group[(group.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)+group.length)%group.length].focus();
  }
  if(e.key==='Tab'&&(drawer||!$('#settings').hidden)){
    const root=$('#settings').hidden?$('#drawer'):$('#settings');
    const els=[...root.querySelectorAll('button:not(:disabled),[tabindex="0"],input:not(:disabled),summary,textarea')].filter(el=>el.getClientRects().length);
    if(e.shiftKey&&(document.activeElement===els[0]||document.activeElement===root)){
      e.preventDefault();els.at(-1)?.focus();
    }else if(!e.shiftKey&&document.activeElement===els.at(-1)){e.preventDefault();els[0]?.focus()}
  }
});
function tooltip(e){
  const el=e.target.closest?.('[data-tip]'),tip=$('#tip');
  if(!el||$('#modal').open||!$('#settings').hidden)return;
  tip.textContent=el.dataset.tip;tip.hidden=false;
  const b=el.getBoundingClientRect();
  tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,b.left+(b.width-tip.offsetWidth)/2))+'px';
  tip.style.top=(b.top-tip.offsetHeight>16?b.top-tip.offsetHeight-8:b.bottom+8)+'px';
}
document.addEventListener('pointerover',e=>{if(e.pointerType!=='touch')tooltip(e)});
document.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))tooltip(e)});
for(const type of ['pointerout','focusout','scroll'])document.addEventListener(type,()=>{$('#tip').hidden=true},true);
window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=''}});
window.addEventListener('popstate',()=>{
  const next=agents.find(a=>a.id===location.hash.slice(1));
  const nextRole=new URLSearchParams(location.search).get('role')==='rm'?'rm':'owner';
  if(dirty()){
    history.pushState(null,'',location.pathname+(isRM()?'?role=rm':'')+(active?'#'+active.id:''));
    return abandon(()=>route(next,nextRole));
  }
  route(next,nextRole,false,true);
});
renderShell();render();
if(active&&new URLSearchParams(location.search).get('panel')==='guards')openDrawer('guards');
})();
