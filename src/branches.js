'use strict'
// 路径只用于当前视图。0/w1/2 表示第一条分支、第二个候选项、第三条子分支。
const Branches=(()=>{
  const state=new WeakMap(),folds=new WeakSet()
  const owner=key=>key==='effect'?optionNow():eventNow()
  const listFor=key=>owner(key)?.[key+'Branches']||[]
  const expanded=(b,i)=>state.get(b)??(i===0)
  const canFollow=b=>conditionalKind(b?.kind)
  const child=(base,n)=>base?base+'/'+n:String(n)
  const parent=path=>path.split('/').slice(0,-1).join('/')
  const level=path=>path.split('/').filter(s=>s&&!s.startsWith('w')).length
  const scopeName=k=>k==='effect'?'选项 '+letter(op)+' · 效果':labels[k]
  let view=null,sideScroll=0
  function resolve(key,path){
    let list=listFor(key),part=owner(key),b,index,item,holder
    if(path)for(const s of path.split('/')){
      if(s[0]==='w'){
        item=+s.slice(1);part=b?.items[item]
      }else{
        holder=part;list=b?part.children||[]:list
        index=+s;b=part=list[index];item=undefined
      }
      if(!part)return null
    }
    return {key,path,list,part,b,index,item,holder}
  }
  const context=el=>resolve(el.closest('[data-scope]').dataset.scope,el.closest('[data-path]')?.dataset.path||'')
  const name=c=>c.item!=null?'候选 '+letter(c.item):c.b?numbered(c.index)+' '+branchKinds[c.b.kind]:scopeName(c.key)
  function text(b){
    if(weightedKind(b.kind))return b.items.length+' 项 · '+b.items.map(p=>p.value||'?').join(' / ')
    const lead=b.kind==='random'?b.value+'% · ':!b.kind?'权重 '+b.value+' · ':''
    return lead+([b.when,b.effect].filter(Boolean).join(' → ')||(b.children?b.children.length+' 个子分支':'待填写'))
  }
  function searchable(list){
    return list.map(b=>[branchKinds[b.kind],b.when,b.effect,b.value,b.modifier,searchable(b.items||[]),searchable(b.children||[])].join(' ')).join(' ')
  }
  function input(field,label,hint,number=false){
    const attrs=' data-bfield="'+field+'" placeholder="'+hint+'" aria-label="'+label+'" '+(preview?'readonly':'')
    return '<div class="branchInput'+(number?' numeric':'')+'"><span>'+label+'</span>'+
      (number?'<input autocomplete="off"'+attrs+'>':'<textarea rows="1" class="box"'+attrs+'></textarea>')+'</div>'
  }
  function addButton(key,path=''){
    return preview||level(path)>=maxBranchDepth?'':'<button class="branchAdd" data-scope="'+key+'" data-path="'+path+'" data-act="branchAdd" aria-label="'+labels[key]+(path?'添加子分支':'添加分支')+'">'+ico('Plus')+(path?'添加子分支':'添加分支')+'</button>'
  }
  const addWeight=()=>preview?'':'<button data-act="weightAdd" class="weightAdd">'+ico('Plus')+'添加候选项</button>'
  const drill=()=>tool('branchEnter','ChevronRight','进入编辑')
  const options=item=>preview?'':tool(item?'weightMenu':'branchMenu','Ellipsis',item?'候选项操作':'分支操作')
  const modifier=p=>p.modifier!==undefined?input('modifier',p.kind?'概率修正':'权重修正','影响概率或权重的规则'):''
  function fields(part){
    if(!part.kind)return input('value','权重','1',true)+input('when','候选条件','留空表示始终参与')+modifier(part)+input('effect','候选效果','抽中后执行什么？')
    return (conditionalKind(part.kind)?input('when','条件','满足什么条件？'):'')+
      (part.kind==='random'?input('value','概率 (%)','0–100',true)+modifier(part):'')+
      input('effect','效果',part.children?'在子分支之前执行，可留空':'执行什么？')
  }
  function children(key,path,part,depth){
    if(part.children?.length&&depth<2)return render(key,path,part.children,depth+1)
    if(!part.children?.length&&preview)return ''
    return '<div class="branchTools nestedTools">'+(part.children?.length?
      '<button class="deeper" data-act="branchEnter">'+ico('ListTree')+part.children.length+' 个子分支 · 进入编辑</button>':'')+
      '<div class="space"></div>'+addButton(key,path)+'</div>'
  }
  function editor(key,path,b,depth){
    if(!weightedKind(b.kind))return fields(b)+children(key,path,b,depth)
    return b.items.map((p,j)=>{
      const w=child(path,'w'+j)
      return '<div class="weighted" data-path="'+w+'" data-weight="'+j+'"><div class="weightHead">'+
        '<b>'+letter(j)+'</b>'+input('value','权重','1',true)+'<div class="space"></div>'+drill()+options(true)+'</div>'+
        input('when','候选条件','留空表示始终参与')+modifier(p)+input('effect','候选效果','抽中后执行什么？')+
        children(key,w,p,depth)+'</div>'
    }).join('')+addWeight()
  }
  function render(key,base='',list=listFor(key),depth=1){
    if(!list.length)return ''
    return '<div class="'+(base?'nestedList':'branchList field')+'" data-scope="'+key+'" data-path="'+base+'"><div class="branchTools"><small>'+list.length+(base?' 个子分支':' 个分支')+'</small>'+
      '<button data-act="branchAll">'+(list.every(expanded)?'全部收起':'全部展开')+'</button><div class="space"></div>'+addButton(key,base)+'</div>'+
      list.map((b,i)=>{
        const open=expanded(b,i),path=child(base,i)
        return '<div class="branch'+(continuation(b.kind)?' chained':'')+'" data-path="'+path+'" data-branch="'+i+'" data-kind="'+b.kind+'">'+
          '<div class="branchHead"><button class="branchToggle" data-act="branchToggle" aria-expanded="'+open+'">'+
          ico(open?'ChevronDown':'ChevronRight')+'<b>'+numbered(i)+'</b>'+branchKinds[b.kind]+
          '<small class="truncate" title="'+esc(text(b))+'">'+(open?'':esc(text(b)))+'</small></button>'+
          drill()+options(false)+'</div>'+(open?'<div class="branchBody">'+editor(key,path,b,depth)+'</div>':'')+'</div>'
      }).join('')+'</div>'
  }
  function crumbs(key,path){
    let p=''
    return '<div class="crumbs">'+['',...(path?path.split('/'):[])].map(s=>{
      p=child(p,s)
      return (p?ico('ChevronRight'):'')+'<button data-act="branchNav" data-to="'+p+'" '+(path===p?'aria-current="page"':'')+'>'+name(resolve(key,p))+'</button>'
    }).join('')+'</div>'
  }
  function wideButton(key,showLabel=false){
    return '<button class="expandField branchWide" data-act="branchWide" data-scope="'+key+'" title="展开效果树" aria-label="展开'+labels[key]+'树">'+ico('ListTree')+(showLabel?'效果树':'')+'</button>'
  }
  function detail(c,wide){
    const {key,path,b,part,item}=c,weighted=item!=null
    const list=b?weightedKind(part.kind)?part.items:part.children||[]:listFor(key)
    const title='<div class="nodeTitle row"><h2>'+(b?name(c):'共用效果')+'</h2>'+
      (b&&!weighted?'<code>'+b.kind+'</code>':'')+'<div class="space"></div>'+
      (b&&!weighted&&!preview?'<button data-act="branchType" class="optPicker">类型'+ico('ChevronDown')+'</button>':'')+
      (b?options(weighted):'')+'</div>'
    const isLottery=weightedKind(part.kind)
    const content=b?(isLottery?'':fields(part)):'<textarea class="box" id="treeCommon" data-field="'+key+'" aria-label="共用效果" placeholder="在各分支之前执行，可留空" '+(preview?'readonly':'')+'></textarea>'
    const sub='<div class="nodeSub row"><strong>'+(isLottery?'随机候选项':b?'子分支':'效果分支')+'</strong><small>'+list.length+'</small><div class="space"></div>'+
      (isLottery?addWeight():addButton(key,path))+'</div>'
    const rows=list.map((x,i)=>{
      const to=child(path,isLottery?'w'+i:i)
      return '<div class="nodeChild" data-kind="'+(x.kind||'weight')+'" data-path="'+to+'"><button data-act="branchEnter">'+
        '<span>'+name(resolve(key,to))+'</span><small class="truncate">'+esc(text(x))+'</small>'+ico('ChevronRight')+'</button>'+options(isLottery)+'</div>'
    }).join('')
    return '<div class="nodeDetail" data-scope="'+key+'" data-path="'+path+'">'+title+content+
      (wide?sub+rows:editorChildren())+'</div>'
    function editorChildren(){
      return isLottery?editor(key,path,part,1):children(key,path,part,1)
    }
  }
  function outline(key,base='',list=listFor(key)){
    return list.map((b,i)=>{
      const path=child(base,b.kind?i:'w'+i),kids=weightedKind(b.kind)?b.items:b.children
      const folded=folds.has(b),title=name(resolve(key,path)),s=text(b)
      return '<div class="twig" data-kind="'+(b.kind||'weight')+'" data-path="'+path+'"><div class="twigRow'+(view.path===path?' selected':'')+'">'+
        (kids?.length?'<button data-act="treeFold" aria-label="折叠或展开'+title+'" aria-expanded="'+!folded+'">'+ico(folded?'ChevronRight':'ChevronDown')+'</button>':'<i></i>')+
        '<button data-act="branchEnter" title="'+esc(s)+'"><span>'+title+'</span><small class="truncate">'+esc(s)+'</small></button></div>'+
        (kids?.length&&!folded?'<div class="twigs">'+outline(key,path,kids)+'</div>':'')+'</div>'
    }).join('')
  }
  function refreshTree(){
    const tree=$('#effectTree')
    if(!tree)return
    const top=tree.scrollTop,left=tree.scrollLeft,key=view.key
    tree.innerHTML='<button class="treeRoot'+(!view.path?' selected':'')+'" data-act="branchNav" data-to="">'+ico('Zap')+'共用效果</button>'+outline(key)
    tree.scrollTop=top;tree.scrollLeft=left
  }
  function drawEditor(){
    const box=$('#treeEditor'),side=$('#right')
    if(view&&(eventNow().id!==view.event||optionNow()?.id!==view.option||doc.title!==view.docTitle))view=null
    while(view?.path&&!resolve(view.key,view.path))view.path=parent(view.path)
    if(view&&!view.path&&!view.wide)view=null
    box.hidden=!view?.wide
    $('main').inert=$('#top').inert=$('#shade').inert=!!view?.wide
    const scroll=$('#effectTree')?.scrollTop||0
    box.innerHTML=''
    if(!view)return false
    const {key,path,wide}=view,c=resolve(key,path)
    const trail=crumbs(key,path)
    if(!wide){
      side.innerHTML='<div class="drillHead row">'+tool('branchBack','ChevronLeft','返回上一级')+trail+wideButton(key)+'</div><div class="block drilled">'+detail(c,false)+'</div>'
      return true
    }
    box.innerHTML='<div class="treePanel"><div class="treeBar row">'+ico('ListTree')+'<h2>效果'+(preview?'预览':'编辑器')+'</h2><span class="truncate">'+esc(eventNow().id+'　'+displayName(eventNow()))+'</span><div class="space"></div>'+
      (preview?'':tool('undo','Undo2','撤销')+tool('redo','Redo2','重做'))+
      '<button class="primary" data-act="branchClose">'+ico('Check')+(preview?'关闭':'完成')+'</button></div>'+
      '<div class="treePanes"><div class="treeLeft" data-scope="'+key+'"><div class="treeLabel row"><strong>'+scopeName(key)+'</strong><div class="space"></div>'+
      tool('treeAll','ChevronsUpDown','展开全部')+tool('treeNone','ChevronsDownUp','收起全部')+'</div><div id="effectTree"></div></div>'+
      '<div class="treeRight">'+trail+detail(c,true)+'</div></div></div>'
    refreshTree()
    $('#effectTree').scrollTop=scroll
    $('#effectTree .selected')?.scrollIntoView({block:'nearest',inline:'nearest'})
    updateTools()
    return false
  }
  function refreshLink(t){
    const box=t.parentElement
    box.querySelector('.jumpLink')?.remove()
    box.insertAdjacentHTML('beforeend',links('effect',t.value))
  }
  function fill(){
    if($('#treeCommon'))$('#treeCommon').value=owner(view.key)[view.key]
    for(const t of $$('#right [data-bfield],#treeEditor [data-bfield]')){
      const field=t.dataset.bfield
      t.value=context(t).part[field]??''
      if(field==='effect')refreshLink(t)
    }
    for(const bar of $$('.crumbs')){
      bar.scrollLeft=bar.scrollWidth;bar.scrollTop=bar.scrollHeight
    }
  }
  function edit(t){
    if(preview)return
    const {key,path,part}=context(t),field=t.dataset.bfield
    if(part[field]===t.value)return
    begin([index,op,key,path,field].join('/'))
    if(field==='modifier'&&!t.value)delete part.modifier
    else part[field]=t.value
    if(t.tagName==='TEXTAREA')fit(t)
    if(field==='effect')refreshLink(t)
    if($('#search').value)drawTree()
    refreshTree();changed()
  }
  function reveal(key,path,focus=false){
    const card=$('#right [data-scope="'+key+'"] :is(.branch,.weighted)[data-path="'+path+'"]')
    if(!card)return false
    card.firstElementChild.scrollIntoView({block:'nearest'})
    if(focus)card.querySelector('[data-bfield]')?.focus()
    return true
  }
  function navigate(key,path,wide=false){
    if(!view)sideScroll=$('#right').scrollTop
    const last=view
    const returnToDrill=wide&&(last?.wide?last.returnToDrill:!!last)
    view=wide||path?{key,path,wide,returnToDrill,event:eventNow().id,option:optionNow()?.id,docTitle:doc.title}:null
    for(let p=path;p;p=parent(p)){
      const part=resolve(key,p).part
      folds.delete(part);state.set(part,true)
    }
    merging=''
    drawSide(wide)
    if(wide)$('#treeEditor .crumbs [aria-current]')?.focus({preventScroll:true})
    else if(view)$('#right [data-act=branchBack]').focus({preventScroll:true})
    else{
      $('#right').scrollTop=sideScroll
      if(last?.path)reveal(key,last.path.split('/')[0])
    }
  }
  function back(){
    if(!view)return false
    const {key,path,wide}=view
    navigate(key,wide?(view.returnToDrill?path:''):parent(path))
    return true
  }
  function update(key,fn,path,focus=false){
    begin();fn()
    if($('#search').value)drawTree()
    changed()
    if(view?.wide||view&&(!path||!path.startsWith(view.path+'/'))){
      navigate(key,path,!!view?.wide)
      if(focus)$(view?.wide?'#treeEditor .nodeDetail [data-bfield]':'#right .nodeDetail [data-bfield]')?.focus()
    }else{
      drawSide(true)
      if(!reveal(key,path,focus)&&focus&&path){
        navigate(key,path)
        $('#right .nodeDetail [data-bfield]')?.focus()
      }
    }
  }
  function create(kind){
    const b=newBranch(kind)
    if(weightedKind(kind))b.items=[newWeighted(),newWeighted()]
    state.set(b,true)
    return b
  }
  function add(button){
    const {key,path,part}=context(button)
    if(level(path)>=maxBranchDepth)return
    const list=path?part.children||[]:listFor(key)
    menu(button,Object.entries(branchKinds).map(([kind,name])=>[
      kind.startsWith('random')?'Shuffle':'Plus',name,()=>{
        update(key,()=>{
          if(path)part.children=list
          list.push(create(kind))
        },child(path,list.length),true)
      },continuation(kind)&&!canFollow(list.at(-1))
    ]))
  }
  function type(button){
    const {key,path,list,index:i,b}=context(button)
    menu(button,Object.entries(branchKinds).map(([kind,name])=>{
      const blocked=continuation(kind)&&!canFollow(list[i-1])||continuation(list[i+1]?.kind)&&!conditionalKind(kind)
      const replace=()=>{
        const next=create(kind)
        if(weightedKind(kind)&&weightedKind(b.kind))next.items=b.items
        else if(!weightedKind(kind)&&!weightedKind(b.kind)){
          next.effect=b.effect
          if(b.children)next.children=b.children
          if(conditionalKind(kind))next.when=b.when
        }else if(weightedKind(kind)){
          next.items[0].effect=b.effect;next.items[0].when=b.when
          if(b.children)next.items[0].children=b.children
        }else{
          const first=b.items[0]
          next.effect=first.effect
          if(first.children)next.children=first.children
          if(conditionalKind(kind))next.when=first.when
        }
        update(key,()=>list[i]=next,path)
      }
      return [kind===b.kind?'Check':'ChevronRight',name,()=>{
        const warn=weightedKind(b.kind)&&!weightedKind(kind)?'仅保留第一个候选项的效果和子分支。其他候选项及所有权重会移除。':
          b.when&&!conditionalKind(kind)&&!weightedKind(kind)?'切换后会移除当前条件。':b.kind==='random'?'切换后会移除当前概率和修正。':''
        if(warn)ask('改为'+name,'<p>'+warn+'</p>','切换',replace)
        else replace()
      },blocked||kind===b.kind]
    }))
  }
  function toggle(button,all=false){
    const {key,path,index:i,b,part}=context(button)
    const top=button.getBoundingClientRect().top
    if(all){
      const list=path?part.children:listFor(key),open=!list.every(expanded)
      list.forEach(x=>state.set(x,open))
    }else state.set(b,!expanded(b,i))
    drawSide(true)
    const wrap=$('#right [data-scope="'+key+'"]'+(all?'[data-path="'+path+'"]:is(.branchList,.nestedList)':' [data-path="'+path+'"].branch'))
    const next=wrap.querySelector(all?'[data-act=branchAll]':'.branchToggle')
    $('#right').scrollTop+=next.getBoundingClientRect().top-top
    next.focus({preventScroll:true})
  }
  function controls(button){
    const {key,path,list,index:i,b,holder}=context(button)
    const base=parent(path),at=n=>child(base,n)
    const paired=continuation(list[i+1]?.kind)
    let first=i,last=i
    while(first>0&&continuation(list[first].kind))first--
    while(continuation(list[last+1]?.kind))last++
    function moveGroup(d){
      if(d<0?first===0:last===list.length-1)return null
      let to=d<0?first-1:first+1
      if(d<0)while(to>0&&continuation(list[to].kind))to--
      else for(let j=last+2;continuation(list[j]?.kind);j++)to++
      return ()=>update(key,()=>list.splice(to,0,...list.splice(first,last-first+1)),at(to+i-first))
    }
    function swap(d){
      const j=i+d
      if(j<first||j>last||!canFollow(b)||!canFollow(list[j]))return null
      return ()=>update(key,()=>{
        const a=list[j]
        list[j]={...b,kind:a.kind};list[i]={...a,kind:b.kind}
        state.set(list[j],true)
      },at(j))
    }
    const chain=first!==last,up=chain?swap(-1):moveGroup(-1),down=chain?swap(1):moveGroup(1)
    function insert(kind){
      update(key,()=>list.splice(i+1,0,create(kind)),at(i+1),true)
    }
    function copy(){
      const group=structuredClone(list.slice(first,last+1))
      state.set(group[i-first],true)
      update(key,()=>list.splice(last+1,0,...group),at(last+1+i-first))
    }
    function copyCondition(){
      const next=structuredClone(b)
      next.kind='else_if';state.set(next,true)
      update(key,()=>list.splice(i+1,0,next),at(i+1))
    }
    const del=()=>ask('删除分支 '+numbered(i),'<p>确定删除这条分支及其全部子分支？'+(b.kind==='if'&&paired?'后一条将改为'+(list[i+1].kind==='else'?'无条件执行':'条件执行')+'。':'')+'</p>','删除',()=>{
      update(key,()=>{
        list.splice(i,1)
        if(b.kind==='if'&&paired)list[i].kind=list[i].kind==='else'?'always':'if'
        if(base&&!list.length)delete holder.children
      },list.length>1?at(Math.min(i,list.length-2)):base)
    },{danger:true})
    menu(button,[
      ...(chain&&canFollow(b)?[['Copy','复制为否则如果',copyCondition]]:[]),
      ['Copy',chain?'复制整组':'复制分支',copy],
      ['ArrowUp','上移分支',up,!up],['ArrowDown','下移分支',down,!down],
      ...(chain&&first>0?[['ArrowUp','上移整组',moveGroup(-1)]]:[]),
      ...(chain&&last<list.length-1?[['ArrowDown','下移整组',moveGroup(1)]]:[]),
      ...(canFollow(b)?[['Plus','在下方插入否则如果',()=>insert('else_if')]]:[]),
      ...(canFollow(b)&&!paired?[['Plus','在下方插入否则',()=>insert('else')]]:[]),
      null,['Trash2','删除分支',del,false,'dangerText']
    ])
  }
  function weights(button,add=false){
    const {key,path,b,item:j}=context(button),items=b.items
    const at=n=>child(add?path:parent(path),'w'+n)
    if(add)return update(key,()=>items.push(newWeighted()),at(items.length),true)
    const shift=d=>()=>update(key,()=>items.splice(j+d,0,...items.splice(j,1)),at(j+d))
    const del=()=>update(key,()=>items.splice(j,1),at(Math.min(j,items.length-2)))
    menu(button,[
      ['Copy','复制候选项',()=>update(key,()=>items.splice(j+1,0,structuredClone(items[j])),at(j+1))],
      ['ArrowUp','上移候选项',shift(-1),!j],['ArrowDown','下移候选项',shift(1),j===items.length-1],
      ['Trash2','删除候选项',()=>items[j].children?ask('删除候选项','<p>同时删除这项下的全部子分支？</p>','删除',del,{danger:true}):del(),items.length===1,'dangerText']
    ])
  }
  function foldAll(open){
    function visit(list){
      for(const b of list){
        if(open)folds.delete(b);else folds.add(b)
        visit(b.items||[]);visit(b.children||[])
      }
    }
    visit(listFor(view.key));refreshTree()
  }
  const actions={branchAdd:add,branchToggle:toggle,branchAll:b=>toggle(b,true),branchMenu:controls,
    weightMenu:weights,weightAdd:b=>weights(b,true),branchType:type,
    branchEnter:b=>{const {key,path}=context(b);navigate(key,path,!!view?.wide)},
    branchNav:b=>navigate(view.key,b.dataset.to,view.wide),branchBack:back,branchClose:back,
    branchWide:b=>{const key=b.dataset.scope;navigate(key,view?.path||(listFor(key).length?'0':''),true)},
    treeAll:()=>foldAll(true),treeNone:()=>foldAll(false),
    treeFold:b=>{const {part}=context(b);if(folds.has(part))folds.delete(part);else folds.add(part);refreshTree()}}
  return {actions,edit,fill,render,addButton,searchable,listFor,wideButton,drawEditor,back,reset:()=>view=null}
})()

