'use strict'
// 一组对应一个 desc，同组各条 text 共用条件。字母只表示当前显示顺序。
function newDescription(body='',when=''){return {when,texts:[body]}}
function descriptionLetter(n){
  let s=''
  do{s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26)-1}while(n>=0)
  return s
}
function descriptionRows(e){
  return e.descriptions.flatMap(group=>group.texts.map((body,offset)=>({group,offset,body})))
}
const eventTypes=['普通事件','对话事件','领袖招募窗口']
const optionRoles=['','仅回复','招募','忽略']
const leaderFields={领袖职业:'leaderClass',领袖等级:'level',领袖年龄:'age',领袖思潮:'ethic',领袖品质:'tier',领袖特质:'traits',领袖履历:'bio',领袖语录:'quote'}
const blankLeader=Object.fromEntries(Object.values(leaderFields).map(k=>[k,'']))
function migrateDescriptions(doc){
  for(const e of doc.events){
    if(!e.descriptions?.length)e.descriptions=[newDescription(e.body)]
    delete e.body
    e.immediateBranches??=[];e.afterBranches??=[]
    for(const k of Object.keys(blankLeader))e[k]??=''
    for(const o of e.options){o.effectBranches??=[];o.role??='';o.reply??=''}
  }
}
function newEvent(chapter,id,title='') {
  return {chapter,id,title,type:'普通事件',...blankLeader,speaker:'',portrait:'',art:'',artNote:'',descriptions:[newDescription()],condition:'',immediate:'',postWhen:'',after:'',notes:'',options:[],immediateBranches:[],afterBranches:[]}
}
function newOption(id,text='') { return {id,text,role:'',reply:'',visible:'',allow:'',effect:'',effectBranches:[]} }
const branchKinds={always:'无条件执行',if:'条件执行',else_if:'否则如果',else:'否则',random:'概率执行',random_list:'权重随机',locked_random_list:'锁定权重随机'}
const weightedKind=k=>k==='random_list'||k==='locked_random_list'
const branchKeys={立刻效果分支:'immediate',选项效果分支:'effect',后续效果分支:'after'}
const conditionalKind=k=>k==='if'||k==='else_if'
const continuation=k=>k==='else_if'||k==='else'
const numbered=i=>i<20?String.fromCharCode(9312+i):'（'+(i+1)+'）'
function newBranch(kind){
  return {kind,when:'',effect:'',value:kind==='random'?'50':'',items:[]}
}
function newWeighted(value='1'){return {value,when:'',effect:''}}
// 旧稿先按编号配对，再按效果原顺序迁移。不能准确配对时把两栏原文放入同一条件分支。
function migrateAfter(doc){
  function paired(when,effect){
    const rows=s=>s.split('\n').map(line=>line.match(/^(始终|其余|[①-⑳]|（\d+）)[　 \t]+(.+)$/))
    const checks=rows(when),steps=rows(effect)
    if(checks.some(x=>!x)||steps.some(x=>!x))return null
    const byId=new Map(checks.map(([,id,s])=>[id,s]))
    if(byId.has('始终')||byId.size!==checks.length)return null
    const list=[]
    for(const [,id,s] of steps){
      if(id!=='始终'&&!byId.has(id))return null
      const b=newBranch(id==='始终'?'always':'if')
      if(b.kind==='if'){b.when=byId.get(id);byId.delete(id)}
      b.effect=s;list.push(b)
    }
    return byId.size?null:list
  }
  for(const e of doc.events){
    if(!e.postWhen)continue
    const list=paired(e.postWhen,e.after)||[{...newBranch('if'),when:e.postWhen,effect:e.after}]
    const common=[]
    while(list[0]?.kind==='always')common.push(list.shift().effect)
    e.after=common.join('\n')
    e.afterBranches=[...list,...e.afterBranches]
    e.postWhen=''
  }
  return doc
}
const maxBranchDepth=64
function validBranches(list,depth=1){
  const text=x=>typeof x==='string'
  const validChildren=x=>(x.modifier===undefined||text(x.modifier))&&(x.children===undefined||validBranches(x.children,depth+1))
  return depth<=maxBranchDepth&&Array.isArray(list)&&list.every((b,i)=>b&&text(b.kind)&&Object.hasOwn(branchKinds,b.kind)&&
    (!continuation(b.kind)||conditionalKind(list[i-1]?.kind))&&text(b.when)&&text(b.effect)&&text(b.value)&&
    Array.isArray(b.items)&&(weightedKind(b.kind)?b.children===undefined&&b.items.length>0&&
      b.items.every(x=>x&&x.kind===undefined&&x.items===undefined&&text(x.value)&&text(x.when)&&text(x.effect)&&validChildren(x)):!b.items.length&&validChildren(b)))
}
const fields = {类型:'type',说话人:'speaker',人物肖像:'portrait',肖像:'portrait',配图:'art',配图说明:'artNote',条件:'condition',立刻效果:'immediate',选项条件:'visible',选项允许条件:'allow',选项效果:'effect',后续条件:'postWhen',后续效果:'after',备注:'notes'}
fields['原始脚本']='source'
Object.assign(fields,leaderFields,{选项类型:'role',选项回复:'reply'})
const optKeys = ['visible','allow','effect','role','reply']
const safeId = /^[\w\u4e00-\u9fff·.-]+$/
function parseText(raw) {
  const text = raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  const doc = {title:'',events:[],appendix:''}
  let chapter, e, o, group, count, field, target, lines=[], inAppendix=false, branch, part
  const seen=new Set(), used=new Set()
  const linesForPart=new WeakMap(),parents=[]
  function finish(){
    if (!target) return
    while (lines.length && lines.at(-1)==='')lines.pop()
    target[field]=lines.join('\n')
    if(field==='kind'){
      const kind=Object.keys(branchKinds).find(k=>branchKinds[k]===target.kind.trim()||k===target.kind.trim())
      if(!kind)throw Error(e.id+' 的效果分支类型无效。')
      target.kind=kind
      if(kind==='random')target.value='50'
    }
    if(field==='type'&&!eventTypes.includes(target.type))throw Error(e.id+' 的类型请填写普通事件、对话事件或领袖招募窗口。')
    if(field==='role'&&!optionRoles.includes(target.role))throw Error(e.id+' 的选项类型请填写仅回复、招募或忽略，普通选项可省略。')
    if(['type','speaker','portrait'].includes(field)&&target[field].includes('\n')) throw Error(e.id+' 的类型、说话人和人物肖像只支持单行。')
    if(field==='art'&&/^(无|无插图|没有|暂无插图)$/.test(target.art.trim()))target.art=''
    target=field=null; lines=[]
  }
  for(const [n,line] of text.split('\n').entries()){
    const bad=msg=>{throw Error('第 '+(n+1)+' 行，'+msg)}
    if(line.startsWith('\\') && target){lines.push(line.slice(1)||null);continue}
    if(!line.trim() && !target)continue
    const h=line.match(/^(#{1,3})[ \t　]+(.*)$/)
    const b=line.match(/^【([^】]*)】[ \t　]?(.*)$/)
    if(!h && !b){
      if (!target)bad('内容需要放在【正文】等字段后面。')
      lines.push(line);continue
    }
    finish()
    if(b?.[1].trim()==='子分支结束'){
      if(!parents.length||b[2].trim())bad('【子分支结束】须独占一行，与【子分支】配对。')
      if(weightedKind(branch.kind)&&!branch.items.length)bad('权重随机至少需要一条【分支权重】。')
      const parent=parents.pop()
      branch=parent.branch;part=parent.part
      continue
    }
    if(!b||!/^(子分支|分支(条件|效果|概率|权重|修正))$/.test(b[1].trim())){
      if(parents.length)bad('请先用【子分支结束】返回上一级。')
      if(weightedKind(branch?.kind)&&!branch.items.length)bad('权重随机至少需要一条【分支权重】。')
      branch=part=null
    }
    if(inAppendix)bad('【附录】须放在末尾，其中的标题或字段须加反斜杠。')
    if(h){
      const name=h[2].trim()
      if(h[1]==='#'){
        if(doc.title||chapter||!name)bad('请在首行用 # 写一份剧本名。')
        doc.title=name
      } else if (h[1]==='##'){
        if(!doc.title||!name)bad('请先写剧本名，再写章节名。')
        chapter=name;e=o=null
      } else {
        const m=h[2].match(/^(\S+)(?:\s(.*))?$/)
        if(!chapter||!m||!safeId.test(m[1]))bad('请先用 ## 写章节，再用 ### 编号 标题 开始一个事件。')
        if(seen.has(m[1]))bad('事件编号 '+m[1]+' 已重复。')
        seen.add(m[1]);used.clear()
        e=newEvent(chapter,m[1],m[2]||'');doc.events.push(e);o=group=null;count=0
      }
      continue
    }
    if(!e)bad('请先写事件编号和标题。')
    const name=b[1].trim()
    const desc=name.match(/^(随机)?(?:正文|描述)(?:\s*([a-zA-Z]+))?$/)
    if(name==='子分支'){
      if(!part||weightedKind(branch.kind)&&part===branch)bad('【子分支】须放在分支或权重候选项中。')
      if(parents.length>=maxBranchDepth-1)bad('分支嵌套过深。')
      parents.push({branch,part})
      part.children??=[]
      branch=newBranch('');part.children.push(branch)
      target=part=branch;field='kind'
    }else if(Object.hasOwn(branchKeys,name)){
      const key=branchKeys[name],owner=key==='effect'?o:e
      if(!owner)bad('请先填写对应的【选项】。')
      branch=newBranch('');owner[key+'Branches'].push(branch)
      target=part=branch;field='kind'
    }else if(name==='分支权重'){
      if(!weightedKind(branch?.kind))bad('【分支权重】需要放在权重随机分支内。')
      part=newWeighted();branch.items.push(part);target=part;field='value'
    }else if(['分支条件','分支效果','分支概率','分支修正'].includes(name)){
      if(!part||weightedKind(branch.kind)&&part===branch)bad('请先填写分支类型或当前候选的权重。')
      field=({分支条件:'when',分支效果:'effect',分支概率:'value',分支修正:'modifier'})[name]
      if(field==='modifier'&&branch.kind!=='random'&&!weightedKind(branch.kind))bad('只有概率或权重分支可以填写修正。')
      if(field==='value'&&branch.kind!=='random')bad('只有概率执行可以填写【分支概率】。')
      if(field==='when'&&!conditionalKind(branch.kind)&&!weightedKind(branch.kind))bad('这个分支类型没有独立条件。')
      if(linesForPart.get(part)?.has(field))bad('重复填写了【'+name+'】。')
      if(!linesForPart.has(part))linesForPart.set(part,new Set())
      linesForPart.get(part).add(field)
      target=part
    }else if(name==='附录'){inAppendix=true;target=doc;field='appendix'}
    else if(desc){
      const id=descriptionLetter(count)
      if(desc[1]&&!group)bad('【随机描述】需要放在同组第一条描述之后。')
      if(desc[2]?desc[2].toUpperCase()!==id:count&&name==='正文')bad('请按顺序填写【'+(desc[1]?'随机':'')+'描述 '+id+'】。')
      if(desc[1])group.texts.push('')
      else{
        group=count?newDescription():e.descriptions[0]
        if(count)e.descriptions.push(group)
      }
      count++;target=group.texts;field=target.length-1
    }else if(name==='描述条件'||name==='正文条件'){
      if(!group)bad('请将【描述条件】放在对应的描述后。')
      if(used.has(group))bad('同一组描述只填写一次【描述条件】。')
      used.add(group);target=group;field='when'
    }
    else if (/^选项(?:\s|$)/.test(name)){
      const id=name.slice(2).trim() || (e.options.length<26?String.fromCharCode(65+e.options.length):String(1+e.options.length))
      if(!safeId.test(id)||e.options.some(x=>x.id===id))bad('选项编号无效或重复。')
      o=newOption(id);e.options.push(o);target=o;field='text'
    }else{
      if(!Object.hasOwn(fields,name))bad('无法识别【'+name+'】，请核对字段名。')
      field=fields[name];target=optKeys.includes(field)?o:e
      if(!target)bad('请将【'+name+'】放在对应的【选项】后。')
      const key=(target===o?o.id:'')+'/'+field
      if(used.has(key))bad('重复填写了【'+name+'】。')
      used.add(key)
    }
    if(b[2])lines.push(b[2])
  }
  finish()
  if(parents.length)throw Error(e.id+' 缺少【子分支结束】。')
  if(!doc.events.length) throw Error('没有识别到事件。请按格式示例填写 ### 编号 标题。')
  for(const e of doc.events){
    for(const list of [e.immediateBranches,e.afterBranches,...e.options.map(o=>o.effectBranches)]){
      if(!validBranches(list))throw Error(e.id+' 的分支顺序或权重有误。“否则如果”和“否则”须紧跟“条件执行”或“否则如果”。')
    }
    if(e.art&&!Object.hasOwn(DATA.pictures,e.art)){
      e.artNote=[e.art,e.artNote].filter(Boolean).join('\n')
      e.art=''
    }
  }
  return migrateAfter(doc)
}
function writeText(doc) {
  const lines=['# '+doc.title]
  function write(name,s,force=false) {
    if(!force&&!s)return
    const multi=s.includes('\n')||name==='正文'||name==='附录'||/^(随机)?描述 /.test(name)
    const free=s.replace(/^(?=\\|#{1,3}\s|【)/gm,'\\')+(s.endsWith('\n')?'\\':'')
    lines.push('【'+name+'】'+(multi?'\n'+free:' '+s))
  }
  function branches(label,list){
    for(const b of list){
      write(label+'分支',branchKinds[b.kind])
      if(b.kind==='random')write('分支概率',b.value,true)
      for(const part of weightedKind(b.kind)?b.items:[b]){
        if(part!==b)write('分支权重',part.value,true)
        write('分支条件',part.when)
        write('分支修正',part.modifier)
        write('分支效果',part.effect,true)
        if(part.children)branches('子',part.children)
      }
      if(label==='子')lines.push('【子分支结束】')
    }
  }
  let last=''
  for(const e of doc.events){
    if(last!==e.chapter){last=e.chapter;lines.push('\n## '+last)}
    lines.push('\n### '+e.id+' '+e.title)
    write('类型',e.type)
    write('说话人',e.speaker)
    write('人物肖像',e.portrait)
    for(const [label,key] of Object.entries(leaderFields))write(label,e[key])
    if(e.art||!e.artNote)write('配图',e.art||'无插图')
    write('配图说明',e.artNote)
    for(const label of ['条件','立刻效果'])write(label,e[fields[label]])
    branches('立刻效果',e.immediateBranches)
    const rows=descriptionRows(e)
    rows.forEach(({group,offset,body},i)=>{
      const plain=rows.length===1&&!group.when
      write(plain?'正文':(offset?'随机描述 ':'描述 ')+descriptionLetter(i),body,true)
      if(!offset)write('描述条件',group.when)
    })
    for(const o of e.options){
      write('选项 '+o.id,o.text,true)
      for(const label of ['选项类型','选项回复','选项条件','选项允许条件','选项效果'])write(label,o[fields[label]])
      branches('选项效果',o.effectBranches)
    }
    write('后续效果',e.after)
    branches('后续效果',e.afterBranches)
    write('备注',e.notes);write('原始脚本',e.source)
  }
  write('附录',doc.appendix)
  return lines.join('\n')+'\n'
}

