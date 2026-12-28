'use strict'
const modal=$('#modal'),pop=$('#popup')
let accept=null
function closePop(){pop.hidden=true}
function menu(anchor,items){
  const r=anchor.getBoundingClientRect()
  pop.innerHTML=items.map((item,n)=>item?'<button class="'+(item[4]||'')+'" '+(item[3]?'disabled':'')+' data-item="'+n+'">'+ico(item[0])+'<span class="truncate">'+esc(item[1])+'</span></button>':'<hr>').join('')
  pop.hidden=false
  pop.style.left=Math.max(6,Math.min(innerWidth-pop.offsetWidth-6,r.right-pop.offsetWidth))+'px'
  pop.style.top=Math.max(5,(r.bottom+pop.offsetHeight+10>innerHeight?r.top-pop.offsetHeight-5:r.bottom+5))+'px'
  pop.onclick=ev=>{
    const b=ev.target.closest('button')
    if(!b)return
    closePop();items[b.dataset.item][2]()
  }
  pop.querySelector('button:not(:disabled)')?.focus({preventScroll:true})
}
function ask(title,body,ok,fn,opts={}){
  modal.className=opts.big?'big':''
  modal.innerHTML='<div class="modalHead"><h2>'+esc(title)+'</h2><div class="space"></div>'+tool('close','X','关闭')+'</div>'+
  '<div class="modalBody">'+body+'<div class="err" role="alert"></div></div>'+
  (ok||opts.extra?'<div class="foot">'+(opts.extra||'')+'<div class="space"></div><button data-act="close">'+(ok?'取消':'关闭')+'</button>'+(ok?'<button data-act="ok" class="'+(opts.danger?'danger':'primary')+'">'+esc(ok)+'</button>':'')+'</div>':'')
  accept=fn
  if(!modal.open)modal.showModal()
  modal.querySelector('.modalBody').scrollTop=0
  const first=modal.querySelector('input,textarea')
  if(first&&!opts.noFocus){first.focus();if(first.tagName==='INPUT')first.select()}
}
let committing=false
async function commit(){
  if(!accept||committing)return
  const fn=accept
  committing=true
  const buttons=[...modal.querySelectorAll('button')]
  buttons.forEach(b=>b.disabled=true)
  try{if(await fn()!==false&&fn===accept)modal.close()}
  catch(e){modal.querySelector('.err').textContent=e.message}
  finally{committing=false;buttons.forEach(b=>b.disabled=false)}
}
modal.addEventListener('cancel',ev=>{if(committing)ev.preventDefault()})
const field=(key,label,val='',other='')=>'<label for="m_'+key+'" class="fieldLabel">'+label+'</label><input class="single" id="m_'+key+'" value="'+esc(val)+'" '+other+'>'
const area=(key,label,large=false)=>'<label for="m_'+key+'" class="fieldLabel">'+label+'</label><textarea class="box '+(large?'long':'noteArea')+'" id="m_'+key+'"></textarea>'
function val(key){
  const v=$('#m_'+key).value.trim()
  if(!v)throw Error('请填写'+$('label[for="m_'+key+'"]').textContent+'。')
  return v
}
function makeId(){
  let n=1;while(doc.events.some(x=>x.id==='N'+String(n).padStart(2,'0'))||doc.archived?.some(x=>x.e.id==='N'+String(n).padStart(2,'0')))n++
  return 'N'+String(n).padStart(2,'0')
}
function info(create=false){
  const e=eventNow()
  ask(create?'新增事件':'事件信息',field('id','事件编号',create?makeId():e.id)+
    (create?field('title','事件标题','新事件'):'')+
    field('chapter','章节',e.chapter,'list="chapterList"')+
    '<datalist id="chapterList">'+chapters().map(c=>'<option value="'+esc(c)+'"></option>').join('')+'</datalist>'+
    (create?'<label class="fieldLabel">窗口类型</label><select class="single" id="m_type"><option>普通事件</option><option>对话事件</option><option>领袖招募窗口</option></select>':
    (e.art?'<p class="hint">原有插图　'+esc(e.art)+'</p>':'')+area('artNote','配图说明')+area('notes','备注与演出说明')+'<p class="hint">编号和顺序变更后，请核对正文与效果中的引用。</p>'),create?'添加':'保存',()=>{
      const id=val('id'),ch=val('chapter')
      if(!safeId.test(id)||doc.archived?.some(x=>x.e.id===id)||doc.events.some(x=>x.id===id&&(create||x!==e)))throw Error('请输入唯一编号，可用汉字、字母、数字、点、间隔号、横线和下划线。')
      const obj=create?newEvent(ch,id,val('title')):e
      change(()=>{
        if(create){
          obj.type=$('#m_type').value
          if(obj.type==='领袖招募窗口')Recruit.defaults(obj)
          else obj.options.push(newOption('A','继续。'))
          descIndex=0
        }else{obj.artNote=$('#m_artNote').value;obj.notes=$('#m_notes').value;obj.id=id}
        if(create||ch!==e.chapter){
          if(!create)doc.events.splice(index,1)
          const end=doc.events.findLastIndex(x=>x.chapter===ch)
          index=ch===e.chapter?index+1:end<0?doc.events.length:end+1
          obj.chapter=ch;doc.events.splice(index,0,obj);op=0
        }
        preview=false;$('#search').value=''
      })
    })
  if(!create){
    $('#m_notes').value=e.notes
    $('#m_artNote').value=e.artNote
    $('#m_artNote').placeholder='没有说明和插图时显示“无插图”'
  }
}
function confirmDelete(option){
  const e=eventNow(),o=optionNow()
  ask(option?'删除选项':'删除事件','<p>确认删除「'+esc(option?o.text:e.id+' '+displayName(e))+'」及其条件和效果？</p>','删除',()=>{
    change(()=>{
      if(option)e.options.splice(op,1)
      else{doc.events.splice(index,1);index=Math.min(index,doc.events.length-1);op=0;descIndex=0}
    })
  },{danger:true})
}
function switchType(kind){
  const e=eventNow()
  if(e.type===kind)return
  change(()=>{
    e.type=kind
    if(kind==='对话事件'&&!e.speaker){
      const who=descriptionNow().body.match(/(?:^|\n)([^，。！？（：“\n]{1,7})：/)
      if(who)e.speaker=who[1]
    }
  })
}
function eventMenu(b){
  const e=eventNow()
  function shift(d){change(()=>{doc.events.splice(index,1);index+=d;doc.events.splice(index,0,e)})}
  menu(b,[
    ['NotebookPen','事件信息与备注',()=>info()],
    ...(e.source?[['BookOpen','查看原始事件脚本',original]]:[]),
    ['Plus','在下方新增事件',()=>info(true)],
    ['Copy','复制事件',()=>change(()=>{
      const copy=structuredClone(e)
      copy.id=makeId();copy.title+='（副本）'
      copy.options.forEach(o=>{if(o.id.startsWith(e.id+'-'))o.id=copy.id+o.id.slice(e.id.length)})
      doc.events.splice(++index,0,copy)
    })],
    ['ArrowUp','上移事件',()=>shift(-1),doc.events[index-1]?.chapter!==e.chapter],
    ['ArrowDown','下移事件',()=>shift(1),doc.events[index+1]?.chapter!==e.chapter],
    null,['Trash2','删除事件',()=>confirmDelete(false),doc.events.length===1,'dangerText']
  ])
}
function addDescription(random=false,copy=false){
  const groups=eventNow().descriptions,{group,offset,body}=descriptionNow()
  change(()=>{
    if(random){
      descIndex+=group.texts.length-offset
      group.texts.push('')
    }else{
      descIndex=descriptionRows(eventNow()).length
      groups.push(copy?newDescription(body,group.when):newDescription())
    }
  })
  $('.bodyText').focus()
}
function editDescriptionCondition(){
  const {group}=descriptionNow(),range=descriptionRange()
  const hint=group.texts.length>1?'描述 '+range+' 共用这个条件，满足后随机显示其中一条。':'这个条件只用于描述 '+range+'。'
  ask('描述条件 · '+range,'<p class="hint">'+hint+'留空表示不限条件。</p>'+area('full','显示条件',true),'保存',()=>{
    const value=$('#m_full').value
    if(value!==group.when)change(()=>group.when=value)
  },{big:true})
  $('#m_full').value=group.when
}
async function splitOldDescription(){
  const e=eventNow()
  try{
    const refs=ScriptTools.get()||await Stellaris.dictionary()
    if(e!==eventNow()||preview)return
    const groups=Stellaris.splitLegacy(e,refs)
    if(!groups)return toast('没有找到能与旧版正文完全匹配的分支，已保留原文')
    change(()=>{e.descriptions=groups;descIndex=0})
    toast('已拆为 '+descriptionRows(e).length+' 条描述，可撤销')
  }catch{toast('无法核对原始脚本，已保留原文')}
}
function descMenu(b){
  const groups=eventNow().descriptions,{group,offset,body}=descriptionNow()
  const at=groups.indexOf(group),shared=group.texts.length>1
  const label='描述 '+descriptionLetter(descIndex)
  const remove=()=>{
    if(shared)group.texts.splice(offset,1)
    else groups.splice(at,1)
    descIndex=Math.min(descIndex,descriptionRows(eventNow()).length-1)
  }
  menu(b,[
    ['ListFilter','编辑描述条件',editDescriptionCondition],
    ['Plus','新增独立描述',()=>addDescription()],
    ['Shuffle','添加随机文本',()=>addDescription(true)],
    ['Copy','复制为独立描述',()=>addDescription(false,true)],
    ...(eventNow().source&&groups.length===1&&!shared&&!group.when?[
      ['FileText','拆分旧版描述',splitOldDescription]
    ]:[]),
    shared?['FileText','从随机组拆出',()=>change(()=>{
      group.texts.splice(offset,1)
      groups.splice(at+1,0,newDescription(body,group.when))
      descIndex+=group.texts.length-offset
    })]:at>0&&groups[at-1].when===group.when?['Shuffle','并入上一组随机显示',()=>change(()=>{
      groups[at-1].texts.push(body)
      groups.splice(at,1)
    })]:null,
    ['Trash2','删除'+label,()=>ask('删除'+label,'<p>确认删除'+label+'？'+(shared?'同组其余文本和条件将保留。':'对应的描述条件也会删除。')+'</p>','删除',()=>change(remove),{danger:true}),!shared&&groups.length===1,'dangerText']
  ])
}
function addOption(role=''){
  const e=eventNow()
  change(()=>{
    let n=e.options.length
    while(e.options.some(o=>o.id===letter(n)))n++
    op=e.options.push({...newOption(letter(n)),role})-1
  })
  if(role==='仅回复')Recruit.reply(op)
  const t=$$('.choice textarea')[op];t.focus();t.scrollIntoView({block:'nearest'})
}
function optMenu(b){
  choose(+b.closest('.choice').dataset.n)
  const list=eventNow().options
  function move(d){change(()=>{const [o]=list.splice(op,1);op+=d;list.splice(op,0,o)})}
  menu(b,[
    ['MessagesSquare','选项类型与回复',Recruit.editOption],
    ['PencilLine','编辑选项编号',()=>{
      ask('选项 '+letter(op),field('id','选项编号',optionNow().id),'保存',()=>{
        const id=val('id')
        if(!safeId.test(id)||list.some(o=>o!==optionNow()&&o.id===id))throw Error('请输入有效且不重复的选项编号。')
        change(()=>optionNow().id=id)
      })
    }],
    ['ArrowUp','上移选项',()=>move(-1),op===0],['ArrowDown','下移选项',()=>move(1),op===list.length-1],
    null,['Trash2','删除选项',()=>confirmDelete(true),false,'dangerText']
  ])
}
function editField(key){
  const dest=optKeys.includes(key)?optionNow():eventNow()
  const name=labels[key]+(optKeys.includes(key)?' · 选项 '+letter(op):'')
  ask(name,(afterHelp[key]?'<p class="hint">'+afterHelp[key]+'</p>':'')+area('full',esc(eventNow().id+' '+displayName(eventNow())),true),'保存',()=>change(()=>dest[key]=$('#m_full').value),{big:true})
  $('#m_full').value=dest[key]
}
function projectMenu(b){
  menu(b,[
    ['Save',FileSync.label()?'保存到 '+FileSync.label():'保存为 MD…',FileSync.manual],
    ['FileDown','另存为 MD…',FileSync.saveAs],
    ['History','读取草稿',Drafts.show],
    ['FolderOpen','打开文件…',FileSync.open],null,
    ['PencilLine','重命名剧本',()=>ask('重命名剧本',field('name','剧本名',doc.title),'保存',()=>{
      const name=val('name');change(()=>doc.title=name)
    })],
    ['FilePlus2','新建空白剧本',()=>ask('新建剧本',field('name','剧本名','未命名剧本')+'<p class="hint">新剧本会替换当前浏览器中的草稿。可以先导出备份。</p>','新建',()=>{
      const e=newEvent('01 第一章','M01','新事件')
      e.options.push(newOption('A','继续。'))
      install({title:val('name'),events:[e],appendix:''},null)
    },{extra:backupButton})],
    ['BookOpen','剧本资料',reference],
    null,['ListTree','载入效果分支示例',()=>offer(parseText(DATA.template),'内置示例','<p class="hint">选中 M01 的选项 A，点右侧「效果树」，可查看随行医生、巡诊结果和退烧药三层判断。选项 B 演示权重随机，M02 演示概率执行。</p>')],
  ])
}
function install(next,link,updating=false,restored=null){
  Branches.reset()
  const oldEvent=eventNow().id,oldChoice=optionNow()?.id
  FileSync.bind(link)
  Drafts.leave()
  if(!updating){folded.clear();$('#search').value='';closed.clear();preview=false}
  historyBack=[];historyForward=[];merging=''
  doc=next
  const pos=updating?doc.events.findIndex(e=>e.id===oldEvent):0
  index=pos<0?Math.min(index,doc.events.length-1):pos
  op=updating&&pos>=0?Math.max(0,eventNow().options.findIndex(o=>o.id===oldChoice)):0
  descIndex=updating&&pos>=0?Math.min(descIndex,descriptionRows(eventNow()).length-1):0
  if(restored){
    index=restored.index
    op=eventNow().options[restored.op]?restored.op:0
    descIndex=descriptionRows(eventNow())[restored.descIndex]?restored.descIndex:0
    FileSync.track()
  }
  folded.delete(eventNow().chapter)
  if($('#search').value&&!matches(eventNow(),$('#search').value))$('#search').value=''
  draw()
  cacheDraft()
  toast(restored?'已读取草稿 · '+eventNow().id:pos<0?'已更新，原事件已移除，已定位到相邻事件':(updating?'已更新':'已载入')+' '+doc.events.length+' 个事件窗口')
}
const backupButton='<button data-act="backup" class="outline">'+ico('Download')+'先导出当前稿</button>'
function offer(next,source,details='',link=null){
  const note=link?.handle&&link.kind!=='script'&&/\.md$/i.test(link.handle.name)?(    '点「保存」更新这份 MD，Ctrl + Shift + S 另存副本。'):
    '点「保存」将另存为 MD。TXT 和 YML 始终只读。'
  ask('载入剧本','<p>'+esc(source)+'</p><h3>'+esc(next.title)+'</h3><p>'+countSummary(next)+'</p>'+
    details+'<p class="hint fileMode">'+esc(note)+'</p>'+
    '<p class="hint">载入会替换当前本地草稿。需要保留旧稿时请先导出。</p>','载入',()=>install(next,link),{extra:backupButton})
}
function reference(){
  ask('剧本资料',area('ref','章节说明与附录（随剧本导出）',true),'保存',()=>change(()=>doc.appendix=$('#m_ref').value),{big:true,extra:eventNow().source?'<button class="outline" data-act="source">查看原始事件脚本</button>':''})
  $('#m_ref').value=doc.appendix
}
function original(){
  if(eventNow().source){
    const draft=modal.open?$('#m_ref')?.value:undefined
    ask('原始脚本 · '+eventNow().id,'<p class="hint">导入时的事件定义，只读。中文剧本的修改不会改变这段脚本。</p><pre class="scriptSource">'+esc(eventNow().source)+'</pre>',null,null,{big:true,extra:draft!==undefined?'<button id="returnRef" class="outline">返回资料</button>':''})
    if(draft!==undefined)$('#returnRef').onclick=()=>{reference();$('#m_ref').value=draft}
    return
  }
}
function download(name,content){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}))
  a.download=name.replace(/[\\/:*?"<>|]/g,'_')
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),8000)
}
function output(){
  const out=writeText(doc)
  download(doc.title+' - 事件剧本.md',out)
  cacheDraft()
}
async function readUTF8(f){
  const bytes=await f.arrayBuffer()
  try{return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}
  catch{throw Error(f.name+' 无法按 UTF-8 读取，请先转换文件编码。')}
}
async function addLocalisations(files,dict){
  const added=Object.create(null)
  for(const f of files){
    const {dict:entries}=Clausewitz.localisation(await readUTF8(f))
    if(!Object.keys(entries).length)throw Error(f.name+' 中没有找到群星本地化条目。')
    Object.assign(added,entries)
  }
  Object.assign(dict,added)
}
async function importFiles(files,handles=[],updating=false){
  if(!files.length)return
  try{
    const texts=files.filter(f=>!/\.ya?ml$/i.test(f.name)),locales=files.filter(f=>/\.ya?ml$/i.test(f.name))
    if(texts.length!==1)throw Error('每次请选择一份事件 TXT 或 MD 剧本。可以同时附带多份本地化 YML。')
    const f=texts[0],raw=await readUTF8(f),{kind,original,data}=Revisions.unpack(raw)
    if(/\.txt$/i.test(f.name)&&!/^###\s+\S+/m.test(raw)&&/^\s*(?:origin|civic)_[\w.]+\s*=\s*\{/im.test(raw)){
      const nodes=Clausewitz.parse(raw)
      if(!Clausewitz.definitions(nodes).length)
        throw Error('这是起源或国民理念定义文件。请从原版或模组的 events 目录选择事件 TXT。')
    }
    const handle=handles[files.indexOf(f)]
    const localeHandles=locales.map(l=>handles[files.indexOf(l)]||null)
    const link=base=>handle?{handle,kind,locales:localeHandles,...(kind==='script'?{}:
      {expected:raw,original})}:null
    if(kind!=='script'){
      if(locales.length)throw Error('本地化 YML 需要与群星 events 目录的事件脚本一起使用。')
      const base=parseText(original)
      const next=Revisions.restore(base,data)
      if(base!==next)migrateAfter(base)
      const hidden=Stellaris.foreground(next)
      if(updating)return {next,link:link(base)}
      return offer(next,f.name,hidden?'<p class="hint">跳过 '+hidden+' 个后台事件。原位保存 MD 会保留它们。</p>':'',link(base))
    }
    const defaults=await Stellaris.dictionary()
    const overrides=Object.create(null)
    await addLocalisations(locales,overrides)
    function previewImport(){
      const refs=ScriptTools.get()||defaults
      const dict=Object.assign(Object.create(null),refs.dict,overrides)
      const {doc:base,stats:s}=Stellaris.read(original,f.name,dict,refs,!!data)
      const next=Revisions.restore(base,data)
      ScriptTranslation.remember(next,defaults.dict,overrides)
      if(data)Stellaris.foreground(next)
      if(!next.events.length)throw Error('已跳过 '+s.hidden+' 个后台事件。此文件没有可显示的前台事件。'+(s.inline?'请先读取脚本库以展开内联脚本。':''))
      if(updating)return {next,link:link(base)}
      const warnings=[]
      if(s.missing.size)warnings.push(s.missing.size+' 个键缺少译文，原样保留。例　'+[...s.missing].slice(0,3).join('、'))
      if(s.external)warnings.push(s.external+' 个事件引用文件外的 base，仅显示本文件提供的字段。')
      if(s.inline)warnings.push(s.inline+' 处 inline_script 未展开，请读取脚本库或核对原文件。')
      offer(next,'群星事件脚本　'+f.name,
        '<div class="localeBox"><b>已匹配 '+s.hits+' 处本地化文本</b>'+(s.hidden?' · 已跳过 '+s.hidden+' 个后台事件':'')+
        '<p class="hint">'+esc(locales.length?'已追加 '+locales.map(x=>x.name).join('、'):ScriptTools.get()?'已使用本机脚本库。':'可在下方读取游戏目录，或单独添加 YML 文件。')+'</p>'+
        (s.calls||s.generated?'<p>匹配 '+s.calls+' 处脚本调用，内联生成 '+s.generated+' 个事件。</p>':'')+
        warnings.map(w=>'<p class="hint warn">'+esc(w)+'</p>').join('')+
        '<button id="addLocale" class="outline">'+ico('Plus')+'添加本地化 .yml</button><input type="file" id="locales" multiple accept=".yml,.yaml" hidden></div>'+
        ScriptTools.panel()+(data?'<p class="hint">已读取文件内的工坊修订。</p>':''),link(base))
      ScriptTools.bind(()=>{try{previewImport()}catch(e){modal.querySelector('.err').textContent=e.message}})
      const input=$('#locales')
      async function append(more,refs=[]){
        if(!more.length)return
        try{
          await addLocalisations(more,overrides)
          locales.push(...more)
          localeHandles.push(...more.map((_,i)=>refs[i]||null))
          if(modal.open&&input.isConnected)previewImport()
        }catch(e){modal.querySelector('.err').textContent=e.message}
      }
      input.onchange=()=>append([...input.files])
      $('#addLocale').onclick=async()=>{
        if(!window.showOpenFilePicker)return input.click()
        try{
          const refs=await showOpenFilePicker({multiple:true,types:[{description:'中文本地化',accept:{'text/plain':['.yml','.yaml']}}]})
          await append(await Promise.all(refs.map(h=>h.getFile())),refs)
        }catch(e){if(e.name!=='AbortError')modal.querySelector('.err').textContent=e.message}
      }
    }
    return previewImport()
  }catch(err){
    if(updating)throw err
    ask('未能导入','<p>'+esc(err.message)+'</p><p>当前剧本没有改动。</p>',null,null,{extra:'<button class="outline" data-act="help">查看规范</button>'})
  }
}
function help(){
  ask('MD / TXT 导入规范','<div class="pre">'+esc(DATA.guide)+'</div>',null,null,{big:true,extra:'<button class="outline" data-act="spec">下载规范</button><button class="outline" data-act="template">下载模板</button>'})
}
function jump(){
  ask('跳转事件',field('n','序号或事件编号',String(index+1)),'前往',()=>{
    const s=val('n')
    let n=doc.events.findIndex(e=>e.id.toLowerCase()===s.toLowerCase())
    if(n<0&&/^\d+$/.test(s))n=Number(s)-1
    if(!doc.events[n])throw Error('未找到该事件。')
    go(n)
  })
}
function wide(){
  closeSide()
  const on=document.body.classList.toggle('wide')
  action('wide').innerHTML=ico(on?'Minimize':'Maximize')
  action('wide').title=on?'退出专注编辑':'专注编辑'
  if(!on){sizeSide();drawTree(true)}
}
function collapse(name){
  closed.has(name)?closed.delete(name):closed.add(name)
  drawSide(true)
}
function descriptionMenu(b){
  const side=b.dataset.act==='descPicker'
  menu(b,descriptionRows(eventNow()).map(({body},i)=>[
    i===descIndex?'Check':'ChevronRight',descriptionLetter(i)+'　'+(body||'空描述'),()=>selectDescription(i,side)
  ]))
}
const commands={
  scriptTools:()=>ScriptTools.show(),
  ...Branches.actions,
  drafts:Drafts.show,draftNow:Drafts.now,draftRead:b=>Drafts.select(b,false),draftExport:b=>Drafts.select(b,true),
  project:projectMenu,undo:()=>travel(true),redo:()=>travel(false),
  import:FileSync.open,refresh:FileSync.refresh,save:FileSync.manual,saveCopy:()=>{modal.close();FileSync.saveAs()},
  export:b=>menu(b,[['FileDown','下载 MD 副本',output],['FileDown','另存为 MD…',FileSync.saveAs],null,['CircleHelp','导入规范与模板',help]]),
  help,reference,source:original,
  backup:output,template:()=>download('事件模板.md',DATA.template),spec:()=>download('导入规范.md',DATA.guide),
  ...Recruit.actions,recruit:()=>switchType('领袖招募窗口'),normal:()=>switchType('普通事件'),dialogue:()=>switchType('对话事件'),wide,
  preview:()=>{preview=!preview;if(preview)descIndex=randomDescription();merging='';drawGame();drawSide()},
  prev:()=>go(index-1),next:()=>go(index+1),jump,
  links:b=>menu(b,b.dataset.n.split(',').map(id=>['ArrowUpRight',doc.events[id].id+'　'+displayName(doc.events[id]),()=>go(+id)])),
  clear:()=>{$('#search').value='';drawTree(true);$('#search').focus()},
  event:b=>go(+b.dataset.n),chapter:b=>{
    const ch=doc.events[+b.dataset.n].chapter
    if($('#search').value.trim())return
    folded.has(ch)?folded.delete(ch):folded.add(ch);drawTree()
  },
  fold:()=>{
    $('#search').value='';folded=folded.size===chapters().length?new Set():new Set(chapters());drawTree(!folded.size)
  },
  create:()=>info(true),info:()=>info(),eventMenu,
  desc:b=>selectDescription(+b.dataset.n),descRoll:()=>selectDescription(randomDescription(true)),
  descAdd:()=>addDescription(),descRandom:()=>addDescription(true),descMenu,descEdit:editDescriptionCondition,
  descList:descriptionMenu,descPicker:descriptionMenu,
  add:()=>addOption(),question:()=>addOption('仅回复'),optMenu,select:b=>Recruit.select(b,true),
  options:b=>menu(b,eventNow().options.map((o,n)=>[n===op?'Check':'ChevronRight',letter(n)+'　'+(o.text||'空选项'),()=>choose(n,false,true)])),
  collapse:b=>collapse(b.closest('[data-group]').dataset.group),editField:b=>{if(!preview)editField(b.dataset.key)},
  close:()=>modal.close(),ok:commit,left:()=>openSide('left'),right:()=>openSide('right')
}
document.addEventListener('click',ev=>{
  if(!pop.contains(ev.target))closePop()
  if(ev.target===$('#shade'))return closeSide()
  const b=ev.target.closest('[data-act]')
  if(b){ev.preventDefault();commands[b.dataset.act]?.(b);return}
  if(ev.target.closest('.readText'))editBody(ev)
  const c=ev.target.closest('.choice')
  if(c)Recruit.select(c,!ev.target.closest('textarea'))
})
document.addEventListener('pointerdown',ev=>{
  const c=ev.target.closest('.choice')
  if(c&&!preview)choose(+c.dataset.n)
})
document.addEventListener('input',onEdit)
document.addEventListener('focusout',onBlur)
document.addEventListener('focusin',ev=>{
  if(ev.target.matches('.choice textarea'))choose(+ev.target.closest('.choice').dataset.n)
})
document.addEventListener('keydown',ev=>{
  if(ev.isComposing)return
  const key=ev.key.toLowerCase(),ctrl=ev.ctrlKey||ev.metaKey
  if(modal.open){
    if(key==='enter'&&ev.target.matches('input')&&accept){ev.preventDefault();commit()}
    return
  }
  if(key==='escape'){
    if(!pop.hidden)closePop()
    else if(Recruit.closeReply())return
    else if(Branches.back())return
    else if(!$('#shade').hidden)closeSide()
    else if($('#search').value)commands.clear()
    else if(preview)commands.preview()
    else if(document.body.classList.contains('wide'))wide()
    else ev.target.blur()
    return
  }
  const textInput=ev.target.matches('input,textarea')
  if(ctrl&&key==='s'){ev.preventDefault();if(ev.shiftKey)FileSync.saveAs();else FileSync.manual()}
  else if(ctrl&&(key==='z'||key==='y')&&ev.target!==$('#search')){
    ev.preventDefault();travel(key==='z'&&!ev.shiftKey)
  }else if(!$('#treeEditor').hidden)return
  else if(key==='/'&&!textInput&&!ctrl){
    ev.preventDefault();if(document.body.classList.contains('wide'))wide()
    if(innerWidth<=970)openSide('left')
    $('#search').focus()
  }else if(ev.altKey&&['arrowleft','arrowright'].includes(key)){
    ev.preventDefault();go(index+(key==='arrowright'?1:-1))
  }else if(key==='enter'&&ev.target===$('#search')){
    const first=$('.navItem');if(first)go(+first.dataset.n)
    ev.target.blur()
  }
})
$('#file').onchange=ev=>{importFiles([...ev.target.files]);ev.target.value=''}
$('#search').oninput=()=>{drawTree();$('#tree').scrollTop=0}
window.addEventListener('dragover',ev=>{if(ev.dataTransfer.types.includes('Files'))ev.preventDefault()})
window.addEventListener('drop',async ev=>{
  const files=[...ev.dataTransfer.files]
  if(!files.length)return
  ev.preventDefault()
  if(modal.open)return
  const items=[...ev.dataTransfer.items].filter(x=>x.kind==='file')
  const handles=await Promise.all(items.map(async item=>{try{return await item.getAsFileSystemHandle?.()}catch{return null}}))
  importFiles(files,handles)
})
window.addEventListener('resize',()=>{closePop();sizeCard();sizeSide();if(innerWidth>970)closeSide()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&pending)cacheDraft()})
window.addEventListener('pagehide',()=>{if(pending)cacheDraft()})
window.addEventListener('beforeunload',ev=>{
  if(pending)cacheDraft()
  if(pending||FileSync.isBusy()){ev.preventDefault();ev.returnValue=''} 
})
new ResizeObserver(sizeCard).observe($('#desk'))
$$('[data-icon]').forEach(n=>n.outerHTML=ico(n.dataset.icon))
let previousLink=null,recoverDraft=false
try{
  const saved=localStorage.getItem(STORAGE)
  const stored=JSON.parse(saved)
  if(stored?.doc?.events?.[stored.index]){
    for(const e of stored.doc.events)e.portrait??=''
    migrateDescriptions(stored.doc)
    migrateAfter(stored.doc)
    try{Stellaris.foreground(stored.doc,stored)}
    catch(e){
      localStorage.setItem(STORAGE+'.background',saved)
      toast(e.message)
      throw e
    }
    ;({doc,index,op}=stored)
    descIndex=descriptionRows(eventNow())[stored.descIndex]?stored.descIndex:0
    previousLink=stored.link
    recoverDraft=stored.backupPending??true
  }
}catch{}
if(!doc)doc=parseText(DATA.template)
if(index>0)folded=new Set(chapters().slice(0,chapters().indexOf(eventNow().chapter)))
draw();FileSync.resume(previousLink);Drafts.start(recoverDraft);saveDraft();FileSync.status()

