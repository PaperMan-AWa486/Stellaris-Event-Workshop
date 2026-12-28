'use strict'
const Revisions=(()=>{
  const mark='群星事件工坊修订 v1',end='群星事件工坊修订结束'
  const markers=kind=>kind==='script'?['# '+mark,'# '+end]:['<!-- '+mark,end+' -->']
  const clean=s=>s.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  const newline=s=>s.includes('\r\n')?'\r\n':'\n'
  function unpack(raw){
    for(const kind of ['script']){
      const [head,tail]=markers(kind)
      const hit=raw.lastIndexOf(head)
      if(hit<0||raw[hit-1]!=='\n')continue
      const before=raw.slice(0,hit),nl=before.endsWith('\r\n')?'\r\n':'\n'
      const text=clean(raw.slice(hit)).trimEnd()
      if(!text.startsWith(head+'\n')||!text.endsWith('\n'+tail))throw Error('文件末尾的工坊修订区不完整或后面还有其他内容。请核对后再打开。')
      const body=text.slice(head.length+1,-tail.length-1)
      const data=JSON.parse(kind==='script'?body.replace(/^# /gm,''):body)
      return {kind,original:before.slice(0,-nl.length),data}
    }
    const s=clean(raw)
    const kind=Clausewitz.isScript(s)?'script':'workshop'
    return {kind,original:raw}
  }
  function restore(base,patch){
    if(!patch)return base
    const doc=structuredClone(base),byID=new Map(doc.events.map(e=>[e.id,e]))
    const bad=()=>{throw Error('文件中的修订记录与事件不匹配。请核对事件编号和修订区。')}
    const validId=id=>typeof id==='string'&&safeId.test(id)
    for(const k of ['title','appendix'])if(Object.hasOwn(patch,k)){
      if(typeof patch[k]!=='string'||(k==='title'&&/[\r\n]/.test(patch[k])))bad()
      doc[k]=patch[k]
    }
    for(const diff of patch.events||[]){
      if(!validId(diff.id))bad()
      let e=byID.get(diff.id)
      if(!e){
        if(!diff.chapter||!patch.order?.includes(diff.id))bad()
        e=newEvent(diff.chapter,diff.id)
        byID.set(diff.id,e)
      }
      for(const [k,val] of Object.entries(diff)){
        if(k==='body'&&typeof val==='string'&&!Object.hasOwn(diff,'descriptions')){
          e.descriptions=[newDescription(val)]
        }else if(k==='descriptions'){
          if(!Array.isArray(val)||!val.length)bad()
          e.descriptions=val.map(g=>{
            if(typeof g?.when!=='string'||!Array.isArray(g.texts)||!g.texts.length||g.texts.some(s=>typeof s!=='string'))bad()
            return {when:g.when,texts:[...g.texts]}
          })
        }else if(k==='immediateBranches'||k==='afterBranches'){
          if(!validBranches(val))bad()
          e[k]=structuredClone(val)
        }else if(k==='options'){
          const seen=new Set()
          e.options=val.map(item=>{
            if(!validId(item.id)||seen.has(item.id))bad()
            seen.add(item.id)
            const o=newOption(item.id)
            for(const field of Object.keys(o)){
              if(field==='effectBranches'){
                if(item[field]!==undefined&&!validBranches(item[field]))bad()
                o[field]=structuredClone(item[field]||[])
                continue
              }
              if(item[field]===undefined&&['role','reply'].includes(field))continue
              if(typeof item[field]!=='string'||field==='role'&&!optionRoles.includes(item[field]))bad()
              o[field]=item[field]
            }
            return o
          })
        }else{
          if((!Object.hasOwn(e,k)&&k!=='source')||typeof val!=='string')bad()
          if(['chapter','title','speaker','portrait'].includes(k)&&/[\r\n]/.test(val))bad()
          e[k]=val
        }
      }
      if(!e.chapter||!eventTypes.includes(e.type))bad()
    }
    if(patch.order){
      if(!patch.order.length||new Set(patch.order).size!==patch.order.length)bad()
      doc.events=patch.order.map(id=>byID.get(id)||bad())
    }
    return migrateAfter(doc)
  }
  function encode(target,doc){
    if(target.kind==='workshop'&&doc.archived?.length&&target.original){
      const events=doc.events.slice()
      for(const {i,e} of doc.archived)events.splice(i,0,e)
      doc={...doc,events}
    }
    const {kind,original,base}=target,nl=newline(original)
    if(kind==='workshop')return (original.startsWith('\uFEFF')?'\uFEFF':'')+writeText(doc).replace(/\n/g,nl)
    throw Error('游戏脚本只读，请另存为 MD。')
  }
  return {unpack,restore,encode}
})()

// 只有“保存”和“另存为”入口可以请求写入权限。浏览器草稿没有文件写入路径。
const FileSync=(()=>{
  let current=null,busy=false,dirty=false,revision=0,restoring=null
  const options={mode:'readwrite'}
  const formats=[{description:'工坊剧本和群星事件',accept:{'text/plain':['.txt','.md','.markdown','.yml','.yaml']}}]
  const md=h=>!!h&&/\.md$/i.test(h.name)
  const writable=t=>md(t?.handle)&&t.kind==='workshop'
  const readable=t=>typeof t?.handle?.getFile==='function'
  const destination=()=>current?.target||current
  const label=()=>writable(destination())?destination().name:''
  const info=()=>({manual:true,id:current?.id,name:current?.name||'',dirty})
  function status(){
    const name=label()
    const hint=name?'保存到 '+name:'首次保存请选择 MD 文件'
    $('#status').title=hint
    action('save').title=hint+'（Ctrl + S）'
    action('refresh').title=current?.name?'从磁盘重新读取 '+current.name+(current.locales?.length?' 和关联的本地化文件':''):'请先选择需要更新的文件'
    action('refresh').setAttribute('aria-busy',String(busy==='read'))
    action('refresh').disabled=action('save').disabled=action('import').disabled=!!busy
    if(busy)return saveState(busy==='read'?'正在更新':'正在保存 MD','Cloud')
    if(draftFailed)return saveState('草稿未保存','CloudOff',true)
    if(dirty)return saveState('尚未保存到 MD','PencilLine')
    if(name&&destination().saved)return saveState('已保存到 MD','CloudCheck')
    if(current?.name)return saveState(writable(current)?'已打开 MD':'已只读载入','FileText')
    saveState('浏览器草稿','Cloud')
  }
  function track(){revision++;dirty=true;status()}
  // 保留源文件和关联的本地化文件。只有保存 MD 时才申请写入权限。
  function record(value){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('stellaris.public.workshop.files',1)
      req.onupgradeneeded=()=>req.result.createObjectStore('links')
      req.onerror=()=>reject(req.error)
      req.onsuccess=()=>{
        const db=req.result
        try{
          const tx=db.transaction('links',value?'readwrite':'readonly'),store=tx.objectStore('links')
          const op=value?store.put(value,'latest'):store.get('latest')
          tx.oncomplete=()=>{db.close();resolve(op.result)}
          tx.onabort=()=>{db.close();reject(tx.error)}
        }catch(e){db.close();reject(e)}
      }
    })
  }
  function bind(link){
    if(busy)throw Error('正在读写文件，请稍后再试。')
    current=readable(link)?{...link,id:crypto.randomUUID(),name:link.handle.name}:null
    revision++;dirty=false
    if(current)record(current).catch(()=>{})
    status()
  }
  function resume(link){
    if(!link?.manual)return
    dirty=!!link.dirty
    if(!link.id||!link.name)return
    const placeholder=current={id:link.id,name:link.name}
    restoring=record().then(t=>{
      if(current===placeholder)current=t?.id===link.id&&readable(t)?t:null
    }).catch(()=>{if(current===placeholder)current=null}).finally(()=>{status();saveDraft()})
  }
  function message(e){
    if(e.name==='NotAllowedError'||e.name==='SecurityError')return '没有文件写入权限。可以重试或另存为新的 MD 文件。'
    if(e.name==='NotFoundError')return '原文件已移动或删除，请另存为新的 MD 文件。'
    return e.message||'保存失败，请检查写入权限和剩余空间。'
  }
  async function verify(t){
    if(!writable(t))throw Error('仅支持保存 .md 文件。')
    if(await readUTF8(await t.handle.getFile())!==t.expected)
      throw Error('磁盘文件已被其他程序修改。本次没有覆盖它。可先下载当前稿，再点「更新」读取原文件。')
  }
  async function write(t,text){
    await verify(t)
    if(text===t.expected)return
    const stream=await t.handle.createWritable({mode:'exclusive'})
    try{
      await verify(t)
      await stream.write(text)
      await stream.close()
    }catch(e){
      try{await stream.abort()}catch{}
      throw e
    }
    t.expected=text
  }
  async function open(){
    if(busy)return
    if(!window.showOpenFilePicker)return $('#file').click()
    try{
      const handles=await showOpenFilePicker({multiple:true,types:formats})
      await importFiles(await Promise.all(handles.map(h=>h.getFile())),handles)
    }catch(e){
      if(e.name==='AbortError')return
      ask('无法打开文件','<p>'+esc(message(e))+'</p><p>可以普通导入，修改后另存为 MD。</p>','普通导入',()=>$('#file').click())
    }
  }
  async function readLatest(){
    if(busy)return
    if(current&&!current.handle&&restoring)await restoring
    const t=current
    if(!readable(t)||t.locales?.some(h=>!h)){
      toast('请重新选择原文件和需要的本地化文件')
      return open()
    }
    const rev=revision
    busy='read';status()
    try{
      const handles=[t.handle,...(t.locales||[])]
      const files=await Promise.all(handles.map(async h=>{
        if(h.queryPermission&&await h.queryPermission({mode:'read'})!=='granted'){
          if(await h.requestPermission({mode:'read'})!=='granted')throw Error('未取得 '+h.name+' 的读取权限，请重新打开文件。')
        }
        return h.getFile()
      }))
      // 先完整读取并解析，成功后才切换草稿。读取期间产生的新编辑不能被覆盖。
      const {next,link}=await importFiles(files,handles,true)
      if(rev!==revision||t!==current)throw Error('读取期间网页内容有改动，请再次点击「更新」。')
      if(t.target&&!writable(link))link.target={...t.target,saved:false}
      busy=false
      install(next,link,true)
    }catch(e){
      const msg=e.name==='NotFoundError'?'原文件已移动或删除，请用「打开文件」重新选择。':
        e.name==='NotAllowedError'?'没有文件读取权限，请重新打开文件。':e.message
      ask('未能更新','<p>'+esc(msg)+'</p><p>网页中的内容没有改动。</p>',null,null)
    }finally{busy=false;status()}
  }
  async function refresh(){
    if(busy)return
    if(!dirty||!current)return readLatest()
    ask('更新前确认','<p>网页中有尚未保存的修改。重新读取「'+esc(current.name)+'」会用磁盘版本替换这些修改。</p><p class="hint">可先下载当前稿，或取消更新继续编辑。</p>','仍然更新',readLatest,{extra:backupButton})
  }
  async function saveFile(copy){
    if(busy)return
    busy=true;status()
    try{
      if(current&&!current.handle&&restoring)await restoring
      let t=destination()
      const creating=copy||!writable(t)
      if(creating){
        if(!window.showSaveFilePicker){output();toast('已下载 MD 副本');return}
        const handle=await showSaveFilePicker({
          suggestedName:doc.title.replace(/[\\/:*?"<>|]/g,'_')+' - 事件剧本.md',
          types:[{description:'Markdown 剧本',accept:{'text/markdown':['.md']}}],
          excludeAcceptAllOption:true
        })
        if(!md(handle))throw Error('仅支持保存 .md 文件。TXT 和 YML 文件只读。')
        if(t?.handle?.isSameEntry&&await t.handle.isSameEntry(handle))throw Error('请选择新的文件名，或直接点「保存」更新当前 MD。')
        const expected=await readUTF8(await handle.getFile())
        if(expected.trim()&&Revisions.unpack(expected).kind!=='workshop')throw Error('这个文件包含原始剧本或事件脚本，请为工坊副本选择其他文件名。')
        t={id:crypto.randomUUID(),name:handle.name,handle,expected,kind:'workshop',original:expected}
      }else if(await t.handle.requestPermission(options)!=='granted'){
        throw Error('未取得 MD 文件的写入权限。当前修改仍保留在工坊中。')
      }
      const rev=revision
      const text=creating||dirty||current?.target?Revisions.encode(t,doc):t.expected
      await write(t,text)
      t.saved=true
      if(current&&!writable(current)&&!copy)current.target=t
      else current=t
      dirty=rev!==revision
      await record(current).catch(()=>{})
      toast('已保存到 '+t.name)
    }catch(e){
      if(e.name!=='AbortError')ask('未能保存 MD','<p>'+esc(message(e))+'</p>',null,null,{extra:'<button class="outline" data-act="saveCopy">另存为 MD</button>'})
    }finally{busy=false;saveDraft();status()}
  }
  return {info,label,status,track,bind,resume,open,refresh,manual:()=>saveFile(false),saveAs:()=>saveFile(true),isBusy:()=>!!busy}
})()
