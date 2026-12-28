'use strict'
// 浏览器当前稿仍使用 localStorage。备份用独立的 IndexedDB，不保存文件句柄。
const Drafts=(()=>{
  const LIMIT=10, INTERVAL=60000
  let connection,needs=false,revision=0,failed=false,listing=0
  function database(){
    if(!connection)connection=new Promise((resolve,reject)=>{
      const req=indexedDB.open('stellaris.public.workshop.drafts',1)
      req.onupgradeneeded=()=>req.result.createObjectStore('versions',{keyPath:'id',autoIncrement:true})
      req.onerror=()=>reject(req.error)
      req.onsuccess=()=>{
        const db=req.result
        db.onversionchange=()=>{db.close();connection=null}
        resolve(db)
      }
    }).catch(err=>{connection=null;throw err})
    return connection
  }
  async function transaction(mode,run){
    const db=await database()
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('versions',mode)
      let result
      tx.oncomplete=()=>resolve(result)
      tx.onabort=()=>reject(tx.error||Error('浏览器备份存储不可用。'))
      run(tx.objectStore('versions'),value=>{result=value})
    })
  }
  function stamp(time){
    const d=new Date(time),two=n=>String(n).padStart(2,'0')
    return d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate())+' '+two(d.getHours())+':'+two(d.getMinutes())+':'+two(d.getSeconds())
  }
  function report(row,err=false){
    const button=$('#drafts')
    button.classList.toggle('error',err)
    button.title=err?'自动备份受阻，请下载 MD 副本':row?'最近备份于 '+stamp(row.at)+' · '+row.title:'查看此浏览器的自动备份'
    $('#draftTime').textContent=err?'备份失败':row?'最近 '+stamp(row.at).slice(11,16):'每分钟备份'
    if(err&&!failed)toast('浏览器备份失败，请下载 MD 副本')
    failed=err
  }
  function put(row){
    return transaction('readwrite',(store,done)=>{
      const last=store.openCursor(null,'prev')
      last.onsuccess=()=>{
        // 比较整份剧本，不把切换事件、选择选项或撤销到原版本当成新内容。
        const prev=last.result?.value
        if(prev?.text===row.text){done({inserted:false,row:prev});return}
        store.add(row)
        const keys=store.getAllKeys()
        keys.onsuccess=()=>{
          for(const id of keys.result.slice(0,-LIMIT))store.delete(id)
          done({inserted:true,row})
        }
      }
    })
  }
  async function checkpoint(reason,force=false){
    if(!needs&&!force)return true
    const rev=revision
    try{
      // 在异步操作前取快照，避免切换剧本或连续输入导致内容和时间错位。
      const row={at:Date.now(),title:doc.title,reason,index,op,descIndex,summary:countSummary(doc),
        event:eventNow().id+' · '+displayName(eventNow()),text:JSON.stringify(doc)}
      const result=await put(row)
      if(rev===revision)needs=false
      report(result.row)
      return result.inserted?'saved':'same'
    }catch{
      report(null,true)
      return false
    }
  }
  function change(){needs=true;revision++}
  function leave(){
    if(needs)checkpoint('切换前')
    needs=false;revision++
  }
  function start(recovered){
    if(recovered){change();checkpoint('上次会话')}
    else transaction('readonly',(store,done)=>{
      const last=store.openCursor(null,'prev')
      last.onsuccess=()=>done(last.result?.value)
    }).then(row=>report(row)).catch(()=>report(null,true))
    setInterval(async()=>{
      const result=await checkpoint('自动备份')
      if(result==='saved'&&modal.open&&$('#draftList')){
        $('#draftFeedback').textContent='已自动备份当前剧本。'
        await list()
      }
    },INTERVAL)
  }
  function history(){
    return transaction('readonly',(store,done)=>{
      const req=store.getAll()
      req.onsuccess=()=>done(req.result.reverse().map(({text,...meta})=>meta))
    })
  }
  async function get(id){
    const row=await transaction('readonly',(store,done)=>{
      const req=store.get(id)
      req.onsuccess=()=>done(req.result)
    })
    if(!row)throw Error('这份备份已过期，请重新打开草稿列表。')
    const restored=JSON.parse(row.text)
    if(!restored?.events?.[row.index])throw Error('这份备份不完整，请选择其他版本。')
    migrateDescriptions(restored)
    migrateAfter(restored)
    return {...row,doc:restored}
  }
  function entry(r){
    return '<article class="draftRow"><div class="draftMeta"><div><time>'+stamp(r.at)+'</time><small>'+esc(r.reason)+'</small></div>'+
      '<strong class="truncate" title="'+esc(r.title)+'">'+esc(r.title)+'</strong>'+
      '<span class="truncate" title="'+esc(r.event)+'">'+esc(r.event)+'</span></div>'+
      '<div class="draftActions"><button data-act="draftExport" data-id="'+r.id+'" title="下载为 MD" aria-label="下载为 MD" class="tool">'+ico('Download')+'</button>'+
      '<button data-act="draftRead" class="outline" data-id="'+r.id+'">读取</button></div></article>'
  }
  async function list(){
    const n=++listing
    const box=$('#draftList')
    if(!box)return
    try{
      const rows=await history()
      if(n!==listing||!box.isConnected)return
      $('#draftCount').textContent=rows.length+' / '+LIMIT
      box.innerHTML=rows.map(entry).join('')||'<div class="draftEmpty">'+ico('History')+'<b>还没有历史备份</b><span>编辑后会自动备份，也可以点「立即备份」。</span></div>'
      if(!failed)report(rows[0])
    }catch{
      if(box.isConnected)box.textContent='无法访问浏览器备份，请检查站点存储权限或下载 MD 副本。'
      report(null,true)
    }
  }
  function show(){
    closeSide()
    ask('读取草稿','<div class="draftBar"><strong>本机备份 <span id="draftCount"></span></strong>'+
      '<button class="outline" data-act="draftNow">'+ico('Plus')+'立即备份</button></div>'+
      '<p class="hint">每分钟检查一次，有改动才备份。所有剧本共保留最近 10 份。</p>'+
      '<div id="draftFeedback" role="status"></div><div id="draftList">正在读取…</div>'+
      '<p class="hint draftNote">备份只保存在此浏览器。清理站点数据前，请下载需要的 MD 副本。</p>',null,null,{big:true})
    modal.classList.add('draftDialog')
    list()
  }
  async function now(button){
    button.disabled=true
    const state=await checkpoint('手动备份',true)
    if(!button.isConnected)return
    button.disabled=false
    $('#draftFeedback').textContent=state==='saved'?'已备份当前剧本。':state==='same'?'当前内容和最近一份备份相同。':'备份失败，请检查浏览器存储空间。'
    await list()
  }
  async function select(button,downloadOnly){
    const err=modal.querySelector('.err')
    try{
      const row=await get(Number(button.dataset.id))
      if(!button.isConnected)return
      if(downloadOnly){
        download(row.title+' - '+stamp(row.at).replaceAll(':','-')+'.md',writeText(row.doc))
        return
      }
      const skipped=Stellaris.foreground(row.doc,row)
      const event=row.doc.events[row.index]
      if(skipped){
        row.summary=countSummary(row.doc)
        row.event=event.id+'　'+displayName(event)
      }
      const rows=descriptionRows(event),body=(rows[row.descIndex]||rows[0]).body
      ask('读取这份草稿？','<p class="hint">'+stamp(row.at)+' · '+esc(row.reason)+'</p>'+
        '<h3>'+esc(row.title)+'</h3><p>'+esc(row.summary)+'</p><div class="draftPreview"><b>'+esc(row.event)+(rows.length>1?' · 描述 '+descriptionLetter(row.descIndex||0):'')+'</b>'+
        '<p>'+esc(body.slice(0,190)+(body.length>190?'…':''))+'</p></div>'+
        '<p class="hint">将以独立草稿打开，回到备份时的事件、描述和选项。当前改动会先备份，磁盘文件保持原样。</p>',
        '读取草稿',async()=>{
          if(FileSync.isBusy())throw Error('请等文件读写完成后再试。')
          if(!await checkpoint('恢复前'))throw Error('当前修改未能备份，已保留原稿。请先下载 MD 副本。')
          install(row.doc,null,false,row)
        },{extra:'<button class="outline" data-act="drafts">返回列表</button>'})
    }catch(e){err.textContent=e.message}
  }
  return {start,change,leave,show,now,select,pending:()=>needs}
})()
