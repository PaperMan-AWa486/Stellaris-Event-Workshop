'use strict'
const Recruit=(()=>{
  const images=new Map()
  function defaults(e){
    for(const [role,label] of [['仅回复','请介绍一下自己。'],['忽略','忽略'],['招募','招募']])
      e.options.push({...newOption(letter(e.options.length),label),role})
  }
  function replyButton(o,n){
    if(!o.reply&&o.role!=='仅回复')return ''
    return tool('reply','MessagesSquare',(o.role==='仅回复'?'仅回复':'查看回复')+' · 选项 '+letter(n),'replyIcon')
  }
  function closeReply(){
    const box=$('.response')
    if(!box)return false
    box.remove()
    $('.answering')?.classList.remove('answering')
    $('.bodyText').hidden=preview
    return true
  }
  function reply(n){
    closeReply()
    const e=eventNow(),o=e.options[n]
    if(!o||(!o.reply&&o.role!=='仅回复'))return
    $$('.choice')[n].classList.add('answering')
    $('.bodyText').hidden=true
    const who=e.speaker||e.title
    $('.copyBox').insertAdjacentHTML('beforeend','<div class="response"><div class="row">'+ico('MessagesSquare')+
      '<strong class="truncate">'+esc(who?who+' · ':'')+'回复 '+letter(n)+'</strong><div class="space"></div>'+
      '<button data-act="backToBody">'+ico('ChevronLeft')+'返回正文</button></div>'+
      '<textarea data-field="reply" data-n="'+n+'" aria-label="选项 '+letter(n)+' 的回复" placeholder="'+(preview?'暂无回复':'输入对方的回复…')+'" '+(preview?'readonly':'')+'></textarea></div>')
    $('.response textarea').value=o.reply
  }
  function select(b,focus=false){
    const n=+b.closest('.choice').dataset.n
    if(!preview)choose(n,focus)
    else if(n!==op){op=n;Branches.reset();drawSide(true)}
    reply(n)
  }
  function editOption(){
    const o=optionNow()
    ask('选项 '+letter(op)+' · 类型与回复','<label for="m_role" class="fieldLabel">选项类型</label><select class="single" id="m_role">'+
      optionRoles.map(x=>'<option value="'+x+'" '+(x===o.role?'selected':'')+'>'+(x||'普通选项')+'</option>').join('')+'</select>'+
      area('answer','对方的回复')+'<p class="hint">“仅回复”可反复提问，回复显示在正文位置。普通选项也可以附带回复。切换类型会保留已有的条件和效果。</p>',
      '保存',()=>{
        change(()=>{o.role=$('#m_role').value;o.reply=$('#m_answer').value})
        reply(op)
      })
    $('#m_answer').value=o.reply
  }
  function profile(){
    const e=eventNow(),labels={领袖姓名:'speaker',肖像标识:'portrait',...leaderFields}
    const long=['bio','quote','traits']
    ask('领袖资料','<div class="leaderForm">'+Object.entries(labels).map(([label,k])=>
      long.includes(k)?'<div class="full">'+area(k,k==='traits'?label+'（用顿号分隔）':label)+'</div>':
        '<div>'+field(k,label,e[k])+'</div>').join('')+'</div><p class="hint">这些资料会写入剧本，供编写招募脚本时参考。肖像文件仅在本页预览。</p>',
      '保存',()=>change(()=>{
        for(const k of Object.values(labels))e[k]=$('#m_'+k).value.trim()
      }),{big:true})
    for(const k of long)$('#m_'+k).value=e[k]||''
  }
  function card(e){
    const traits=(e.traits||'').split(/[、,，\n]+/).map(x=>x.trim()).filter(Boolean)
    const age=e.age&&(/^\d+$/.test(e.age)?e.age+' 岁':e.age)
    return '<aside class="dossier"><div class="row"><span class="truncate">'+esc(e.tier||'领袖档案')+'</span><div class="space"></div>'+
      tool('leaderProfile','PencilLine','编辑领袖资料','editOnly')+'</div>'+
      '<button class="leaderPortrait" data-act="leaderPortrait" title="选择本地肖像预览" aria-label="选择本地领袖肖像" '+(preview?'disabled':'')+'>'+
      ico('UserRound')+'<span class="editOnly">选择肖像</span><img hidden alt="">'+
      (e.level?'<b>等级 '+esc(e.level)+'</b>':'')+'</button>'+
      '<input hidden type="file" id="leaderImage" accept=".dds,.png,.webp,.jpg,.jpeg">'+
      '<div class="facts"><strong>'+esc(e.speaker||e.title||'待定领袖')+'</strong>'+
      '<div>'+esc([e.leaderClass,age,e.ethic].filter(Boolean).join(' · '))+'</div>'+
      (traits.length?'<div class="traitTags">'+traits.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':'')+
      (e.quote?'<p>'+esc(e.quote)+'</p>':'')+
      (e.bio?'<details><summary>领袖履历</summary><p>'+esc(e.bio)+'</p></details>':'')+'</div></aside>'
  }
  // 支持无压缩的 32 位 DDS，按颜色掩码读取通道。图片不进入剧本或草稿。
  async function portrait(file){
    if(!/\.dds$/i.test(file.name))return URL.createObjectURL(file)
    const head=new DataView(await file.slice(0,128).arrayBuffer())
    const u=i=>head.getUint32(i,true),bad=()=>{throw Error('请选择 PNG、JPG、WebP 或未压缩的 32 位 DDS 肖像。')}
    if(head.byteLength<128||u(0)!==0x20534444||u(4)!==124||u(84)||u(88)!==32)bad()
    const w=u(16),h=u(12),size=w*h*4
    if(!w||!h||w>4096||h>4096||file.size<128+size)bad()
    const channels=[92,96,100,104].map(i=>[255,65280,16711680,4278190080].indexOf(u(i)))
    if(channels.slice(0,3).includes(-1)||new Set(channels).size!==4)bad()
    const bytes=new Uint8Array(await file.slice(128,128+size).arrayBuffer())
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    const ctx=canvas.getContext('2d'),frame=ctx.createImageData(w,h)
    for(let i=0;i<size;i+=4){
      for(let j=0;j<3;j++)frame.data[i+j]=bytes[i+channels[j]]
      frame.data[i+3]=channels[3]<0?255:bytes[i+channels[3]]
    }
    ctx.putImageData(frame,0,0)
    return canvas.toDataURL()
  }
  function bind(e){
    const pick=$('#leaderImage'),img=$('.leaderPortrait img')
    const name=e.portrait.toLowerCase().replace(/\.[^.]+$/,'')
    const key=name&&!name.includes(':')?name:'event:'+e.id
    const lookup=ScriptTools.get()?.portraits?.get(name)
    let request=0
    async function show(read,manual){
      const now=++request
      try{
        const src=await portrait(await read())
        if(now!==request||!img.isConnected){if(src.startsWith('blob:'))URL.revokeObjectURL(src);return}
        const prev=images.get(key)
        if(prev?.startsWith('blob:'))URL.revokeObjectURL(prev)
        images.set(key,src);img.src=src;img.hidden=false
      }catch(err){if(manual)toast(err.message)}
    }
    img.onerror=()=>{images.delete(key);img.hidden=true;toast('无法显示这张肖像，请换一张图片。')}
    if(images.has(key)){img.src=images.get(key);img.hidden=false}
    else if(lookup)show(lookup,false)
    pick.onchange=()=>{if(pick.files.length)show(()=>pick.files[0],true)}
  }
  return {card,bind,defaults,replyButton,reply,select,closeReply,editOption,
    actions:{leaderProfile:profile,leaderPortrait:()=>$('#leaderImage').click(),reply:select,backToBody:closeReply}}
})()
