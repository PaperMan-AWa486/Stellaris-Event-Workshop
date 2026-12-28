'use strict'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const ico=name=>'<svg class="ico" aria-hidden="true"><use href="#ico-'+name+'"/></svg>'
const tool=(action,icon,label,extra='')=>'<button class="tool '+extra+'" data-act="'+action+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+ico(icon)+'</button>'
const action=name=>$('[data-act="'+name+'"]')
const letter=n=>n<26?String.fromCharCode(65+n):String(n+1)
const speakerAlias={}
const category={M:'主线',E:'人物轶事',R:'政治分流',S:'支线',F:'国制'}
const STORAGE='stellaris.public.workshop.v1'
let doc,index=0,op=0,descIndex=0,preview=false,folded=new Set(),historyBack=[],historyForward=[],timer,noticeTimer,pending=false,merging='',lastUpdate=0
const eventNow=()=>doc.events[index]
const optionNow=()=>eventNow().options[op]
const descriptionNow=()=>descriptionRows(eventNow())[descIndex]
const chapters=()=>[...new Set(doc.events.map(e=>e.chapter))]
const displayName=e=>e.title||'未命名事件'
const recognized=s=>Object.hasOwn(DATA.pictures,s)
const countSummary=d=>new Set(d.events.map(e=>e.chapter)).size+' 章 · '+d.events.length+' 个事件窗口 · '+d.events.reduce((sum,e)=>sum+e.options.length,0)+' 个选项'
function toast(s){
  $('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>$('#toast').classList.remove('show'),2500)
}
function saveState(label,icon='CloudCheck',err=false){
  const s=$('#status');s.classList.toggle('error',err);s.innerHTML=ico(icon)+label
}
let draftFailed=false
function saveDraft(){
  clearTimeout(timer)
  try{
    localStorage.setItem(STORAGE,JSON.stringify({...snapshot(),afterVersion:1,link:FileSync.info(),backupPending:Drafts.pending()}))
    pending=false;draftFailed=false
  }catch{
    pending=true;draftFailed=true
  }
}
function cacheDraft(){
  saveDraft()
  FileSync.status()
}
function changed(){
  pending=true
  Drafts.change()
  FileSync.track()
  clearTimeout(timer);timer=setTimeout(cacheDraft,400)
  updateTools()
}
function snapshot(){return {doc,index,op,descIndex}}
function begin(key=''){
  const now=Date.now()
  if(!key||merging!==key||now-lastUpdate>1100){
    historyBack.push(structuredClone(snapshot()))
    if(historyBack.length>60)historyBack.shift()
  }
  historyForward=[];merging=key;lastUpdate=now
}
function travel(undo){
  const source=undo?historyBack:historyForward,dest=undo?historyForward:historyBack
  if(!source.length)return
  dest.push(snapshot())
  const prev=source.pop()
  doc=prev.doc;index=prev.index;op=prev.op;descIndex=prev.descIndex;merging=''
  preview=false;$('#search').value='';folded.delete(eventNow().chapter);draw();changed()
}
function updateTools(){
  $$('[data-act=undo]').forEach(b=>b.disabled=!historyBack.length)
  $$('[data-act=redo]').forEach(b=>b.disabled=!historyForward.length)
}
function change(fn){
  begin();fn();op=Math.max(0,Math.min(op,eventNow().options.length-1))
  folded.delete(eventNow().chapter);draw();changed()
}
function go(n){
  if(n<0||n>=doc.events.length)return
  Branches.reset()
  index=n;op=0;descIndex=0;merging=''
  if($('#search').value&&!matches(eventNow(),$('#search').value))$('#search').value=''
  const term=$('#search').value.trim().toLowerCase()
  if(term){
    descIndex=Math.max(0,descriptionRows(eventNow()).findIndex(r=>r.body.toLowerCase().includes(term)||r.group.when.toLowerCase().includes(term)))
    op=Math.max(0,eventNow().options.findIndex(o=>optionText(o).toLowerCase().includes(term)))
  }
  else if(preview)descIndex=randomDescription()
  folded.delete(eventNow().chapter);closeSide();draw();cacheDraft()
}
function optionText(o){
  return [o.id,o.text,o.reply,o.role,o.allow,o.visible,o.effect,Branches.searchable(o.effectBranches)].join(' ')
}
function matches(e,s){
  const text=[e.id,e.title,...e.descriptions.flatMap(g=>[g.when,...g.texts]),e.speaker,e.portrait,...Object.keys(blankLeader).map(k=>e[k]),e.art,e.artNote,e.condition,e.immediate,e.after,e.notes,e.source,
    Branches.searchable(e.immediateBranches),Branches.searchable(e.afterBranches),
    ...e.options.map(optionText)].join(' ')
  return text.toLowerCase().includes(s.trim().toLowerCase())
}
function drawTree(scroll=false){
  const term=$('#search').value.trim(), list=$('#tree')
  const groups=[]
  doc.events.forEach((e,n)=>{
    if(term&&!matches(e,term))return
    if(groups.at(-1)?.name!==e.chapter)groups.push({name:e.chapter,els:[]})
    groups.at(-1).els.push(n)
  })
  $('#total').textContent=groups.reduce((a,g)=>a+g.els.length,0)
  action('clear').innerHTML=term?ico('X'):'<kbd>/</kbd>'
  action('fold').innerHTML=ico(folded.size===chapters().length?'ChevronsUpDown':'ChevronsDownUp')
  list.innerHTML=groups.map(g=>{
    const closed=folded.has(g.name)&&!term
    return '<button class="chapter" data-act="chapter" data-n="'+g.els[0]+'" aria-expanded="'+!closed+'" title="'+esc(g.name)+'">'+ico(closed?'ChevronRight':'ChevronDown')+'<b>'+esc(g.name)+'</b><em>'+g.els.length+'</em></button>'+
    (closed?'':g.els.map(n=>{
      const e=doc.events[n],dialog=e.type==='对话事件',text=displayName(e)
      const caption=text+(dialog&&e.speaker&&text!==e.speaker?' · '+e.speaker:'')
      return '<button data-act="event" data-n="'+n+'" class="navItem '+(e.source?'nativeEvent ':'')+(index===n?'selected':'')+'" title="'+esc(e.id+' · '+caption+(e.source?'':'  '+(category[e.id[0]]||'')))+'">'+ico(e.type==='领袖招募窗口'?'UserRound':dialog?'MessagesSquare':'FileText')+'<code>'+esc(e.id)+'</code><span>'+esc(caption)+'</span></button>'
    }).join(''))
  }).join('')||'<div class="empty">没有匹配的事件<br><button data-act="clear">清除搜索</button></div>'
  if(scroll)list.querySelector('.selected')?.scrollIntoView({block:'nearest'})
}
function navState(){
  action('prev').disabled=index===0;action('next').disabled=index===doc.events.length-1
  $('#position').innerHTML='<b>'+String(index+1).padStart(2,'0')+'</b><span>/</span>'+doc.events.length
}
// 空值按发言人自动匹配。单独指定的肖像不改变姓名和背景。
const portraitNames=new Map()
for(const name of Object.keys(DATA.portraits)){
  portraitNames.set(name,name)
  const id=DATA.portraitIds[name]
  if(id)portraitNames.set(id.toLowerCase(),name)
}
for(const [alias,name] of Object.entries(speakerAlias))portraitNames.set(alias,name)
function portraitControls(e){
  return '<label class="portraitField editOnly">'+ico('UserRound')+'<span>人物肖像</span>'+
    '<input data-field="portrait" aria-label="人物肖像" aria-describedby="portraitHint" list="portraitChoices" autocomplete="off" spellcheck="false" value="'+esc(e.portrait)+'">'+
    '<datalist id="portraitChoices">'+Object.keys(DATA.portraits).map(n=>'<option value="'+esc(DATA.portraitIds[n]||n)+'" label="'+esc(n)+'"></option>').join('')+
    '<option value="blank" label="无肖像"></option></datalist>'+
    '<small id="portraitHint" aria-live="polite"></small></label>'
}
function refreshPortrait(){
  const e=eventNow(),pictureEl=$('#window .picture')
  if(!pictureEl||e.type!=='对话事件')return
  const input=$('[data-field=portrait]'),hint=$('#portraitHint')
  const custom=(e.portrait||'').trim(),builtInScene=false
  const key=custom||(builtInScene?'':e.speaker.trim())
  const hidden=/^(blank|无肖像|无)$/i.test(key)
  const person=!hidden&&portraitNames.get(key.toLowerCase())
  const id=person&&DATA.portraitIds[person]
  if(input){
    input.placeholder=builtInScene?'默认使用场景自带人物':!custom&&id?'跟随说话人 · '+id:'可选，填写肖像 ID'
    input.title='记录角色名或肖像 ID，供编写脚本时使用'
    hint.textContent=person?(custom===person&&id?id:person):hidden?'无肖像':custom?'无内置预览':builtInScene?'场景自带':'角色名 / ID'
    hint.classList.toggle('unknown',!!custom&&!hidden&&!person)
  }
  let face=pictureEl.querySelector('.portrait')
  if(!person){face?.remove();return}
  if(face?.alt===person)return
  if(!face){face=new Image();face.className='portrait';pictureEl.append(face)}
  face.alt=person
  face.src=DATA.portraits[person]
}
function picture(e){
  const talk=e.type==='对话事件'
  const art=recognized(e.art)
  const description=e.artNote||(!art?e.art:'')
  const notice='<label class="artNote'+(description?'':' missing')+'" '+(preview?'':'title="直接输入配图说明"')+'>'+
    '<span>'+ico('Image')+'配图说明</span>'+
    '<textarea rows="1" data-field="artNote" placeholder="无插图" aria-label="配图说明" '+(preview?'readonly':'')+'></textarea>'+
    (preview?'':ico('PencilLine'))+'</label>'
  return '<div class="picture corners '+(art?'illustrated':'unillustrated')+'">'+
    (art?'<img class="scene" alt="'+esc(e.art)+'" src="'+DATA.pictures[e.art]+'">':notice)+
    (talk?'<div class="speak"><input data-field="speaker" list="speakers" value="'+esc(e.speaker)+'" placeholder="说话人" aria-label="说话人" '+(preview?'readonly':'')+'><datalist id="speakers">'+Object.keys(DATA.portraits).map(n=>'<option value="'+esc(n)+'"></option>').join('')+'</datalist></div>':'')+
    '</div>'+(art&&description?notice:'')+(talk&&!preview?portraitControls(e):'')
}
function bodyMarkup(s){
  if(!s)return '<span class="shade">点击输入事件正文…</span>'
  return s.split('\n\n').map(p=>'<p>'+esc(p).replace(/^([^，。“！、（：\n]{1,8}：)/gm,'<span class="who">$1</span>').replace(/^(（[^\n]*?）)/gm,'<span class="aside">$1</span>')+'</p>').join('')
}
function descriptionRange(){
  const {group,offset}=descriptionNow(),first=descIndex-offset
  return descriptionLetter(first)+(group.texts.length>1?'–'+descriptionLetter(first+group.texts.length-1):'')
}
function randomDescription(another=false){
  const {group,offset}=descriptionNow(),count=group.texts.length
  if(count<2)return descIndex
  const pick=another?(offset+1+Math.floor(Math.random()*(count-1)))%count:Math.floor(Math.random()*count)
  return descIndex-offset+pick
}
function descriptionTitle({group,body},i){
  return '描述 '+descriptionLetter(i)+(group.texts.length>1?' · 同组随机':'')+'\n'+(group.when||'无条件')+'\n'+body.slice(0,90)
}
function drawDescription(){
  const rows=descriptionRows(eventNow())
  const {group,body}=rows[descIndex],shared=group.texts.length>1
  const tabs=rows.map((row,i)=>{
    const letter=descriptionLetter(i),random=row.group.texts.length>1
    return '<button data-act="desc" data-n="'+i+'" class="descTab'+(random?' pooled':'')+(row.offset?' joined':'')+'" aria-label="描述 '+letter+'" aria-pressed="'+(i===descIndex)+'" title="'+esc(descriptionTitle(row,i))+'">'+letter+'</button>'
  }).join('')
  const range=descriptionRange()
  $('#description').innerHTML=preview&&rows.length===1?'':'<div class="descBar">'+
    '<span>描述</span><div class="descTabs" role="group" aria-label="切换描述">'+tabs+'</div>'+
    tool('descList','ChevronDown','全部描述','descList')+
    (preview?'':'<button class="descAdd" data-act="descAdd" title="新增独立描述" aria-label="新增独立描述">'+ico('Plus')+'</button>')+
    '<div class="space"></div>'+
    (shared?'<button class="descRoll" data-act="descRoll" title="在 '+range+' 中随机换一条" aria-label="随机换一条">'+ico('Shuffle')+'随机</button>':'')+
    (preview?'':'<button data-act="descRandom" title="在当前条件下添加一条随机文本">'+ico('Plus')+'随机文本</button>'+
      tool('descMenu','Ellipsis','描述操作'))+'</div>'
  $('.bodyText').value=body
  $('.readText').innerHTML=bodyMarkup(body)
  $('.readText').scrollTop=$('.bodyText').scrollTop=0
}
function sizeDescription(){
  const list=$('.descTabs')
  if(!list)return
  const active=list.querySelector('[aria-pressed=true]'),more=action('descList')
  more.hidden=true
  more.hidden=list.scrollWidth<=list.clientWidth+1
  const start=active.offsetLeft,end=start+active.offsetWidth
  if(start<list.scrollLeft||end>list.scrollLeft+list.clientWidth)
    list.scrollLeft=start-(list.clientWidth-active.offsetWidth)/2
}
function selectDescription(n,fromSide=false){
  if(!descriptionRows(eventNow())[n])return
  Recruit.closeReply();descIndex=n;merging=''
  const left=$('.descTabs')?.scrollLeft||0
  drawDescription()
  if($('.descTabs'))$('.descTabs').scrollLeft=left
  sizeCard()
  if(fromSide)closed.delete('description')
  drawSide()
  const focus=fromSide?action('descPicker'):$('.descTab[aria-pressed=true]')
  focus?.focus({preventScroll:true})
  cacheDraft()
}
function choices(e){
  return e.options.map((o,n)=>'<div class="choice '+(op===n&&!preview?'active':'')+'" data-n="'+n+'" data-role="'+esc(o.role)+'">'+Recruit.replyButton(o,n)+'<button class="letter editOnly" data-act="select" title="'+esc(o.id)+'">'+letter(n)+'</button>'+
  '<textarea rows="1" data-field="text" aria-label="选项 '+letter(n)+'" placeholder="输入选项内容" '+(preview?'readonly':'')+'></textarea>'+tool('optMenu','Ellipsis','选项 '+letter(n)+' · '+o.id,'editOnly')+'</div>').join('')+
  '<div class="addChoices editOnly"><button class="addOption" data-act="add">'+ico('Plus')+'添加选项</button>'+
  (e.type!=='普通事件'?'<button class="addOption" data-act="question">'+ico('MessagesSquare')+'添加提问</button>':'')+'</div>'
}
function drawGame(){
  const e=eventNow(),a=$('#window'),talk=e.type==='对话事件'
  const recruit=e.type==='领袖招募窗口'
  a.className=(recruit?'recruit ':'')+(talk?'talk ':'')+(e.options.length>3?'many ':'')+(preview?'preview':'')
  a.innerHTML='<div class="frameInset"></div><div class="gameTitle"><svg class="gem"><use href="#ico-brand"/></svg>'+
    '<input data-field="title" aria-label="事件标题" placeholder="事件标题" '+(preview?'readonly':'')+'>'+
    '<button class="eid editOnly" data-act="info" title="'+esc(e.id)+' · 事件编号与备注">'+esc(e.id)+'</button>'+
    (e.source?tool('source','FileText','查看原始事件脚本','editOnly'):'')+
    tool('info','NotebookPen','编辑配图说明与事件备注', 'editOnly '+(e.notes||e.artNote?'hasNote':''))+
    tool('eventMenu','Ellipsis','事件操作','editOnly')+'</div><div class="eventline"></div>'+
    '<div class="gameMain">'+(recruit?Recruit.card(e):picture(e))+'<div id="description"></div><div class="lower"><div class="copyBox"><div class="readText"></div>'+
    '<textarea class="bodyText" data-field="body" aria-label="事件正文" placeholder="点击输入事件正文…" '+(preview?'hidden':'')+'></textarea></div><div class="buttons">'+choices(e)+'</div></div></div>'
  if(talk)refreshPortrait()
  if(recruit)Recruit.bind(e)
  $('[data-field=title]').value=e.title
  const note=$('[data-field=artNote]')
  if(note)note.value=e.artNote||(!recognized(e.art)?e.art:'')
  drawDescription()
  $('.readText').onscroll=bodyScroll
  $$('.choice textarea').forEach((t,n)=>t.value=e.options[n].text)
  action('recruit').classList.toggle('on',recruit);action('normal').classList.toggle('on',!talk&&!recruit);action('dialogue').classList.toggle('on',talk)
  action('preview').classList.toggle('on',preview)
  action('preview').innerHTML=ico(preview?'PencilLine':'Eye')+(preview?'返回编辑':'预览')
  action('recruit').disabled=action('normal').disabled=action('dialogue').disabled=preview
  $('#desk').scrollTop=0
  sizeCard()
}
function fit(t){
  const keep=t.scrollTop
  t.style.height='0';t.style.height=(t.scrollHeight+(t.classList.contains('box')?2:0))+'px'
  if(keep)t.scrollTop=keep
}
function bodyScroll(){
  const v=$('.readText'),box=$('.copyBox')
  const max=v.scrollHeight-v.clientHeight
  box.classList.toggle('overflow',max>1)
  box.classList.toggle('more',max>1&&v.scrollTop<max-1)
  const h=max>1?Math.max(18,Math.floor((v.clientHeight-10)*v.clientHeight/v.scrollHeight)):0
  box.style.setProperty('--h',h+'px')
  box.style.setProperty('--y',(5+(v.clientHeight-10-h)*v.scrollTop/Math.max(1,max))+'px')
}
function sizeCard(){
  if(!$('.copyBox'))return
  sizeDescription()
  const note=$('[data-field=artNote]')
  if(note)fit(note)
  if($('#window').classList.contains('recruit')){
    for(const el of $$('.choice:is([data-role=招募],[data-role=忽略])'))
      el.classList.toggle('longLabel',el.querySelector('textarea').value.length>12)
  }
  $$('.choice textarea').forEach(fit)
  const horizontal=getComputedStyle($('.lower')).display==='grid'
  const overhead=$('#window').offsetHeight-$('.lower').offsetHeight+(horizontal?0:$('.buttons').offsetHeight+12)
  $('#window').style.setProperty('--fixed',(overhead+2)+'px')
  bodyScroll()
}
function choose(n,focus=false,fromSide=false){
  if((preview&&!fromSide)||!eventNow().options[n])return
  if(fromSide)Recruit.reply(n)
  else if(op!==n)Recruit.closeReply()
  if(n!==op||fromSide){
    Branches.reset()
    op=n;merging=''
    $$('.choice').forEach((el,i)=>el.classList.toggle('active',!preview&&n===i))
    $$('.choice')[n].scrollIntoView({block:'nearest'})
    if(fromSide)closed.delete('option')
    drawSide(true)
    const section=$('[data-group=option]')
    if(section.offsetHeight<=$('#right').clientHeight)section.scrollIntoView({block:'nearest'})
    else section.querySelector('.row').scrollIntoView({block:'nearest'})
    if(fromSide){
      action('options').focus({preventScroll:true})
      cacheDraft()
    }
  }
  if(focus)$$('.choice textarea')[op].focus()
}
const labels={condition:'事件触发条件',visible:'选项条件',allow:'允许条件',immediate:'立刻效果',effect:'选项效果',after:'后续效果'}
const hints={condition:'何时允许触发这个事件？',visible:'始终显示',allow:'始终允许选择',immediate:'事件打开时发生什么？',effect:'选择后发生什么？',after:'选项结算后直接执行，可写延时和跳转'}
const afterHelp={after:'选项结算后直接执行。需要条件判断时，点「添加分支」。'}
const closed=new Set()
function links(key,value){
  if(!['effect','after','immediate'].includes(key))return ''
  const ids=new Set(value.match(/[a-zA-Z_0-9]+(?:[.·-][a-zA-Z_0-9]+)*/g)||[])
  const targets=[]
  for(const id of ids){
    let n=doc.events.findIndex(x=>x.id===id)
    if(n<0)n=doc.events.findIndex(x=>x.id.startsWith(id+'·')||x.id.endsWith('·'+id))
    if(n>=0&&n!==index&&!targets.includes(n))targets.push(n)
  }
  if(!targets.length)return ''
  const all=targets.length>1,x=doc.events[targets[0]]
  const label=all?targets.length+' 个关联':x.id.length>12?'…'+x.id.slice(-10):x.id
  return '<button type="button" class="jumpLink" title="'+esc(all?'查看关联事件':'跳转到 '+x.id+' · '+x.title)+'" data-act="'+(all?'links':'event')+'" data-n="'+targets.join(',')+'">'+esc(label)+ico('ArrowUpRight')+'</button>'
}
function drawSide(keep=false){
  const side=$('#right'),e=eventNow(),o=optionNow(),scroll=keep?side.scrollTop:0
  const {group,body}=descriptionNow(),shared=group.texts.length>1
  function section(id,icon,name,content,controls=''){
    const folded=closed.has(id)
    return '<section class="block'+(folded?' closed':'')+'" data-group="'+id+'"><div class="row">'+ico(icon)+'<h2>'+name+'</h2><div class="space"></div>'+controls+
      '<button class="tool" data-act="collapse" aria-expanded="'+!folded+'" aria-label="展开或收起'+name+'" title="展开或收起'+name+'">'+ico(folded?'ChevronDown':'ChevronUp')+'</button></div>'+content+'</section>'
  }
  function field(key){
    const per=optKeys.includes(key),enabled=!per||!!o,val=(per?o:e)?.[key]||''
    const fx=['immediate','effect','after'].includes(key)
    const multi=fx&&Branches.listFor(key).length>0
    const label=multi?'共用效果':labels[key]
    return '<div class="field'+(fx?' fx':'')+'"><label class="fieldLabel" for="f_'+key+'">'+label+
      (afterHelp[key]?'<small class="scriptHint" title="'+afterHelp[key]+'">after</small>':'')+
      (fx&&enabled&&!multi?Branches.addButton(key):'')+
      links(key,val)+
      (enabled&&fx?Branches.wideButton(key,multi):enabled&&!preview?'<button class="expandField" data-act="editField" data-key="'+key+'" title="展开编辑">'+ico('Expand')+'</button>':'')+
      '</label><textarea rows="1" class="box" id="f_'+key+'" data-field="'+key+'" '+(enabled&&!preview?'':'disabled')+' placeholder="'+(multi?'在各分支之前执行，可留空':enabled?hints[key]:'此窗口没有选项')+'"></textarea></div>'+
      (multi?Branches.render(key):'')
  }
  const picker=(act,label,text)=>'<button class="optPicker" data-act="'+act+'" title="'+esc(text)+'" aria-label="切换'+label+'" aria-haspopup="true">'+label+ico('ChevronDown')+'</button>'
  const descControls=(shared?'<small class="descRule" title="这组随机文本共用一个条件"><b>'+descriptionRange()+'</b> 共用</small>':'')+
    picker('descPicker','描述 '+descriptionLetter(descIndex),body||'空描述')
  const descField='<div class="field"><textarea id="descWhen" class="box" data-field="descWhen" aria-label="描述条件" rows="1" placeholder="留空表示不限条件" '+(preview?'disabled':'')+'></textarea>'+
    (preview?'':tool('descEdit','Expand','展开编辑描述条件'))+'</div>'
  if(!Branches.drawEditor())side.innerHTML=section('description','FileText','描述条件',descField,descControls)+
    section('event','ListFilter','共用条件与效果',field('condition')+field('immediate'))+
    section('option','MessagesSquare','选项条件与效果',field('visible')+field('allow')+field('effect'),
      o?picker('options','选项 '+letter(op)+(o.role==='仅回复'?' · 仅回复':''),o.id+' '+o.text):'<small class="noOptions">无选项</small>')+
    section('after','Zap','接续效果',field('after'))
  $$('#right textarea[data-field]').forEach(t=>{
    const key=t.dataset.field;t.value=key==='descWhen'?group.when:(optKeys.includes(key)?o:e)?.[key]||''
  })
  Branches.fill()
  sizeSide()
  side.scrollTop=scroll
}
function sizeSide(){
  const side=$('#right')
  side.classList.toggle('tight',innerHeight<=830 || (innerHeight<=935&&side.clientWidth<335))
  $$('#right textarea,#treeEditor textarea').forEach(fit)
}
function draw(){
  $('#project span').textContent=doc.title
  document.title=doc.title+' · 群星事件工坊'
  drawTree(true);drawGame();drawSide();navState();updateTools()
}
function closeSide(){
  $('#shade').hidden=true;$('#left').classList.remove('open');$('#right').classList.remove('open')
}
function openSide(side){
  $('#shade').hidden=false;$('#'+side).classList.add('open')
  if(side==='right')sizeSide()
  else drawTree(true)
}
function editBody(ev){
  if(preview)return
  const t=$('.bodyText'),v=$('.readText'),p=ev.target.closest('p')
  let caret=t.value.length
  if(p){
    const pt=document.caretPositionFromPoint?.(ev.clientX,ev.clientY)
    const r=document.createRange();r.selectNodeContents(p)
    if(pt&&p.contains(pt.offsetNode))r.setEnd(pt.offsetNode,pt.offset)
    caret=r.toString().length
    for(const el of v.children){if(el===p)break;caret+=el.textContent.length+2}
  }
  t.focus({preventScroll:true});t.setSelectionRange(caret,caret)
  t.scrollTop=v.scrollTop*Math.max(0,t.scrollHeight-t.clientHeight)/Math.max(1,v.scrollHeight-v.clientHeight)
}
function onEdit(ev){
  const t=ev.target,k=t.dataset.field
  if(t.dataset.bfield)return Branches.edit(t)
  if(!k||preview)return
  const n=k==='text'?Number(t.closest('.choice').dataset.n):k==='reply'?Number(t.dataset.n):op
  const desc=k==='body'||k==='descWhen'?descriptionNow():null
  const target=desc?desc.group:k==='text'||optKeys.includes(k)?eventNow().options[n]:eventNow()
  const field=k==='descWhen'?'when':k
  if(!target||(k==='body'?desc.body:target[field])===t.value)return
  begin([index,desc?descIndex:n,k].join('/'))
  if(k==='body'){
    target.texts[desc.offset]=t.value
    // 正文预览决定窗口高度。输入时同步尺寸，避免失焦时标签在按下和松开鼠标之间移位。
    $('.readText').innerHTML=bodyMarkup(t.value)
  }else target[field]=t.value
  if(k==='title'||k==='speaker'||((desc||k==='reply')&&$('#search').value))drawTree()
  if(k==='speaker'||k==='portrait'){refreshPortrait();sizeCard()}
  if(k==='artNote'){
    t.closest('.artNote').classList.toggle('missing',!t.value)
    $('.gameTitle .tool[data-act=info]').classList.toggle('hasNote',!!(target.notes||target.artNote))
    sizeCard()
  }else if(k==='text'){
    sizeCard()
    if(n===op&&action('options'))action('options').title=target.id+' '+target.text
  }else if(t.closest('#treeEditor')){
    fit(t)
    if($('#search').value)drawTree()
  }else if(t.closest('#right')){
    fit(t)
    if(['immediate','after','effect'].includes(k)){
      const label=t.previousElementSibling
      label.querySelector('.jumpLink')?.remove()
      label.querySelector('.expandField')?.insertAdjacentHTML('beforebegin',links(k,t.value))
    }
  }
  changed()
}
function onBlur(ev){
  const t=ev.target,k=t.dataset.field
  if(k==='body'){
    const v=$('.readText')
    v.scrollTop=t.scrollTop*Math.max(0,v.scrollHeight-v.clientHeight)/Math.max(1,t.scrollHeight-t.clientHeight)
    bodyScroll()
  }
  if(k==='body'||k==='descWhen'){
    const rows=descriptionRows(eventNow())
    if(k==='body'&&action('descPicker'))action('descPicker').title=t.value||'空描述'
    $$('.descTab').forEach((tab,i)=>{if(rows[i])tab.title=descriptionTitle(rows[i],i)})
  }
}

