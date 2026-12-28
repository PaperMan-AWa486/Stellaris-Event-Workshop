'use strict'
// 脚本只读导入。中文说明和原始事件分开保存，未识别的指令保留脚本写法。
const Stellaris=(()=>{
  const {parse,all,get,value:v,definitions,eventKey}=Clausewitz
  const arr=n=>n?.items||[], key=n=>n.key.toLowerCase()
  const without=(n,...keys)=>arr(n).filter(x=>!keys.includes(key(x)))
  const join=(a,sep='\n')=>a.filter(Boolean).join(sep)
  const single=s=>s.replace(/\s*\n\s*/g,'　').trim()
  const yes=(n,k)=>v(n,k)==='yes'
  const ops={'=':'为','==':'等于','!=':'不等于','>=':'至少','<=':'至多','>':'超过','<':'低于'}
  const resources={energy:'能量币',minerals:'矿物',food:'食物',alloys:'合金',consumer_goods:'消费品',unity:'凝聚力',influence:'影响力',physics_research:'物理学研究点',society_research:'社会学研究点',engineering_research:'工程学研究点',physics:'物理学',society:'社会学',engineering:'工程学',minor_artifacts:'稀有文物',volatile_motes:'易爆微粒',exotic_gases:'异星天然气',rare_crystals:'稀有水晶',astral_threads:'星界丝缕',sr_dark_matter:'暗物质',sr_zro:'泽珞',sr_living_metal:'活体金属',nanites:'纳米机器人'}
  const types={country:'国家',planet:'行星',ship:'舰船',fleet:'舰队',system:'星系',event:'全局',leader:'领袖',situation:'局势',pop:'人口',pop_group:'人口组',global:'全局',starbase:'恒星基地',first_contact:'首次接触',espionage_operation:'谍报行动',astral_rift:'星界裂隙',pop_faction:'派系',agreement:'协议',observer:'观察者',colony:'殖民地',bypass:'捷径',carrier:'载体'}
  const scopes={last_created_leader:'刚创建的领袖',owner:'所有者',controller:'控制者',root:'事件主体',prev:'上一层作用域',from:'来源对象',fromfrom:'上一级来源',leader:'领袖',capital_scope:'首都',solar_system:'所在星系',target:'目标',explorer:'探索者',hidden_effect:'隐藏效果',hidden_trigger:'隐藏条件',tooltip:'仅提示',fleet:'舰队',planet:'行星',star:'恒星',this:'当前对象',capital_star:'首都恒星',every_owned_planet:'每颗拥有的行星',every_owned_leader:'每位拥有的领袖',every_country:'每个国家',every_playable_country:'每个可玩国家',any_owned_planet:'任一拥有的行星',any_owned_leader:'任一拥有的领袖',random_owned_planet:'随机一颗拥有的行星',random_owned_leader:'随机一位拥有的领袖',any_planet_within_border:'境内任一行星',if:'如果',else_if:'否则如果',else:'否则',while:'循环',random:'随机执行',random_list:'按权重随机选择',limit:'限定条件',trigger:'触发条件',allow:'允许条件',switch:'按条件分支'}
  const tests={is_ai:'由 AI 控制',is_gestalt:'是格式塔意识',is_machine_empire:'是机械帝国',is_lithoid_empire:'是石质生物帝国',is_hive_empire:'是蜂巢帝国',is_at_war:'处于战争中',is_capital:'是首都',is_colony:'是殖民地',is_owned:'有所有者',is_homeworld:'是母星',is_fallen_empire:'是失落帝国',is_xenophobe:'是排外主义',is_xenophile:'是亲外主义',is_materialist:'是唯物主义',is_spiritualist:'是唯心主义',is_galactic_community_member:'是星海共同体成员',has_owner:'有所有者',has_leader:'有领袖',has_ancrel:'已启用《远古遗物》',has_institution_branch_building:'有特许企业建筑'}
  const checks={has_origin:'起源为',has_modifier:'拥有修正',has_trait:'拥有特质',has_technology:'已研究科技',has_tradition:'已采纳传统',has_ethic:'具有思潮',has_civic:'拥有国民理念',has_valid_civic:'拥有生效中的国民理念',has_authority:'政体为',has_building:'拥有建筑',has_deposit:'拥有矿藏',has_deposit_for:'存在适用于下列设施的矿藏',has_ascension_perk:'拥有飞升天赋',has_policy_flag:'当前政策包含',has_resource:'拥有资源',is_country_type:'国家类型为',is_planet_class:'星球类型为',is_same_value:'与该对象相同',has_dlc:'已启用扩展包',has_event_chain:'已开启事件链',has_federation:'拥有联邦'}
  const measures={colony_age:'殖民地建立月数',situation_progress:'局势进度',years_passed:'已过年数',num_owned_planets:'拥有行星数',num_pops:'人口数',num_districts:'区划数量',num_starbases:'恒星基地数',current_year:'当前年份',empire_size:'帝国规模',level:'等级',num_planets:'行星数量',num_leaders:'领袖数',value:'数值'}
  const actions={add_deposit:'添加矿藏',remove_deposit:'移除矿藏',remove_modifier:'移除修正',add_building:'建造建筑',remove_building:'移除建筑',add_trait:'添加特质',remove_trait:'移除特质',add_research_option:'解锁研究选项',add_situation_progress:'调整局势进度',add_experience:'经验变化',add_skill:'技能等级变化',add_pop:'增加人口',add_unity:'调整凝聚力',add_influence:'调整影响力',set_situation_approach:'设定局势应对方案',save_event_target_as:'保存事件目标为',save_global_event_target_as:'保存全局事件目标为',clear_global_event_target:'清除全局事件目标',end_event_chain:'结束事件链',set_next_astral_rift_event:'设置下一星界裂隙事件',change_pc:'变更星球类型为',set_name:'更名为',play_sound:'播放音效',sound:'播放音效',set_planet_entity:'设置星球模型',set_owner:'设定所有者为',set_controller:'设定控制者为'}
  const commands={clear_deposits:'清除所有矿藏',destroy_situation:'结束局势',destroy_country:'移除国家',destroy_fleet:'摧毁舰队',destroy_ship:'摧毁舰船',kill_leader:'杀死领袖',remove_planet:'移除行星',colonize:'建立殖民地',small_artifact_reward:'获得少量稀有文物',refresh_institution_monopoly:'刷新行业垄断修正',remove_institution_branch_buildings:'移除特许企业建筑'}
  const own=(o,k)=>Object.hasOwn(o,k)?o[k]:''
  const scope=k=>own(scopes,k.toLowerCase().replace(/^hidden:/,''))||k.replace(/^hidden:/i,'').replace(/^event_target:/i,'事件目标 ')
  const etype=k=>own(types,k.replace(/_event$/,''))||k
  const leaderCreator=x=>x.items&&/^(create_leader|(?:\w+_)?leader_creator)$/.test(key(x))
  const short=n=>n.key+' '+n.op+' '+(n.items?'{ '+arr(n).map(short).join(' ')+' }':/\s/.test(n.value)?'"'+n.value+'"':n.value)
  const bracket=(s)=>'「'+s+'」'
  const duration=n=>join(['days','months','years','random_days','random_months','random_years'].map(k=>{
    const t=v(n,k)
    return t==='-1'?'永久':t?(k.startsWith('random_')?'随机追加最多 ':'')+t+' '+({days:'天',months:'个月',years:'年'})[k.replace('random_','')]:''
  }),'，')
  function render(dict,stats,refs={}){
    function scripted(n,kind){
      const def=refs.scripts?.get(key(n))
      if(!def||def.kind!==kind)return ''
      const args=arr(n).map(x=>x.items?short(x):x.key+' = '+label(x.value)).join('，')
      const note=kind==='条件'&&n.value==='no'?'不满足脚本条件':kind==='条件'?'满足脚本条件':'执行脚本效果'
      return note+'「'+n.key+'」'+(args?'（'+args+'）':n.value&&!['yes','no'].includes(n.value)?' '+n.op+' '+n.value:'')
    }
    function resolve(s,stack=[],budget={left:65536}){
      if(!s||stack.length>6)return s
      return s.replace(/\$([\w.-]+)(?:\|[^$\n]*)?\$/g,(token,k)=>{
        if(!Object.hasOwn(dict,k)||stack.includes(k)||(budget.left-=dict[k].length+1)<0)return token
        return resolve(dict[k],stack.concat(k),budget)
      })
        .replace(/§[!a-z0-9]/gi,'').replace(/£(\w+)£/g,(a,k)=>own(resources,k)||a)
    }
    function text(k,track=false){
      if(!k)return ''
      if(Object.hasOwn(dict,k)){if(track)stats.hits++;return resolve(dict[k])}
      if(track&&/^[\w.-]+$/.test(k))stats.missing.add(k)
      return resolve(k)
    }
    const label=k=>own(resources,k)||text(k)
    function namedCheck(n,negated=false){
      if(n.items||!['=','==','!='].includes(n.op))return ''
      const k=key(n),no=negated!==(n.op==='!=')
      if(k==='has_tech_option')return '可选研究中'+(no?'没有':'已有')+bracket(label(n.value))
      if(k==='has_origin'){
        const name=label(n.value)
        return (no?'不是':'是')+name+(name.endsWith('起源')?'':'起源')
      }
      if(k==='has_civic'||k==='has_valid_civic')
        return (no?'没有':'拥有')+(k==='has_valid_civic'?'生效中的':'')+'国民理念'+bracket(label(n.value))
      return ''
    }
    const compare=(n,label)=>label+(ops[n.op]||n.op)+' '+n.value
    function flag(n){
      const m=key(n).match(/^(has|set|remove)_(timed_)?(\w+)_flag$/)
      if(!m)return ''
      const target=own(types,m[3])||m[3]
      return join([({has:'具有',set:'设置',remove:'清除'})[m[1]]+target+'标记 '+(v(n,'flag')||n.value||short(n)),duration(n)],'，')
    }
    const conds=(nodes,sep='，且')=>join(nodes.map(cond),sep)
    function cond(n){
      const k=key(n),s=n.value,b=arr(n),f=flag(n)
      if(f)return f
      const named=['not','nor','nand'].includes(k)&&b.length===1?namedCheck(b[0],true):namedCheck(n)
      if(named)return named
      if(k==='factor'&&!n.items)return '倍率 '+s
      if(k==='always')return s==='yes'?'始终成立':'永不成立'
      if(k==='exists')return scope(s)+'存在'
      if(k==='check_variable'&&get(n,'value'))return compare(get(n,'value'),'变量 '+v(n,'which')+' ')
      if(k==='resource_stockpile_compare'&&get(n,'value'))return compare(get(n,'value'),label(v(n,'resource'))+'储量')
      if(k==='has_resource'&&get(n,'amount'))return compare(get(n,'amount'),label(v(n,'type'))+'储量')
      if(k==='custom_tooltip'&&n.items)return join([conds(without(n,'fail_text','text','success_text')),text(v(n,'fail_text')||v(n,'text'))],' · ')
      if(k==='custom_tooltip')return text(s)
      if(k==='not'&&b.length===1){
        const x=b[0],id=key(x),who=label(x.value)
        if(id==='has_deposit_for')return '没有可供'+who+'开采的矿藏'
        if(id==='has_modifier')return '没有'+bracket(who)+'修正'
        if(id==='has_building')return '没有建筑'+bracket(who)
        if(id==='has_technology')return '尚未研究'+bracket(who)
        if(id==='exists')return scope(x.value)+'不存在'
        if(id==='has_country_flag')return '没有国家标记 '+x.value
      }
      if(['not','nor','nand','or','and'].includes(k))return ({not:'不满足',nor:'均不满足',nand:'并非全部满足',or:'至少满足一项',and:'全部满足'})[k]+'（'+conds(b,k==='or'||k==='nor'?'、':'，且')+'）'
      if(n.items)return scripted(n,'条件')||scope(n.key)+'（'+conds(b)+'）'
      if(k==='is_ai'&&s==='no')return '由玩家控制'
      if(own(tests,k))return (s==='no'?'并非“'+tests[k]+'”':tests[k])
      if(own(checks,k))return checks[k]+bracket(label(s))
      if(own(measures,k)||own(resources,k))return compare(n,measures[k]||resources[k])
      return scripted(n,'条件')||short(n).trim()
    }
    function effect(n){
      const k=key(n),s=n.value,b=arr(n),time=duration(n),f=flag(n)
      const call=scripted(n,'效果')
      if(call)return call
      if(k==='small_artifact_reward')return '调用稀有文物奖励脚本 small_artifact_reward（具体条件和数值待核对）'
      if(f)return f
      if(k==='custom_tooltip'||k==='response_text')return (k==='response_text'?'对话回复　':'提示　')+text(s||v(n,'text')||short(n))
      if(k==='set_age'&&s)return '将年龄设为 '+s+' 岁'
      if(k==='text')return text(s)
      if(k==='set_next_astral_rift_event'&&v(n,'id'))return '设置下一星界裂隙事件 '+v(n,'id')
      if(eventKey.test(k)&&v(n,'id'))return (time?time+'后':'')+'触发'+etype(k)+'事件 '+v(n,'id')+join(without(n,'id','days','months','years','random_days','random_months','random_years').map(x=>'（'+short(x)+'）'),'')
      if(k==='add_modifier')return join(['添加修正'+bracket(label(s||v(n,'modifier'))),time,v(n,'multiplier')&&'倍率 '+v(n,'multiplier')],'，')
      if(k==='add_resource'||k==='add_resources'){
        const mult=v(n,'mult')||v(n,'multiplier')||'1'
        return join(without(n,'mult','multiplier').map(x=>{
          if(x.items)return short(x)
          const debit=x.value.startsWith('-')!==mult.startsWith('-'),factor=mult.replace(/^-/,'')
          return (debit?'扣除 ':'获得 ')+x.value.replace(/^-/,'')+(factor==='1'?'':' × '+factor)+' '+label(x.key)
        }),'，')
      }
      if(k==='add_monthly_resource_mult')return join(['按 '+v(n,'value')+' 个月的产量发放'+label(v(n,'resource')),v(n,'min')&&'至少 '+v(n,'min'),v(n,'max')&&'至多 '+v(n,'max')],'，')
      if(k==='add_tech_progress')return '增加'+bracket(label(v(n,'tech')))+'研究进度 '+v(n,'progress')
      if(k==='give_technology')return '获得科技'+bracket(label(v(n,'tech')||s))
      if(k==='enable_special_project')return join(['开启特殊项目'+bracket(label(v(n,'name')||s)),v(n,'location')&&'位置为 '+scope(v(n,'location')),v(n,'owner')&&'归属 '+scope(v(n,'owner'))],'，')
      if(k==='give_specimen')return '获得标本'+bracket(label(v(n,'key')||s))+(get(n,'targets')?'（'+short(get(n,'targets'))+'）':'')
      if(/^(set|change|multiply|divide|subtract)_variable$/.test(k))return '变量 '+v(n,'which')+({set:' 设为 ',change:' 加上 ',multiply:' 乘以 ',divide:' 除以 ',subtract:' 减去 '})[k.split('_')[0]]+(v(n,'value')||all(n,'which')[1]?.value||short(n))
      if(own(actions,k)&&(!n.items||v(n,'trait')))return actions[k]+' '+label(s||v(n,'trait'))
      if(s==='yes'&&own(commands,k))return commands[k]
      if(!n.items)return short(n).trim()
      if(k==='limit')return '限定为'+conds(b)
      if(k==='random'&&get(n,'chance'))return '以 '+v(n,'chance')+'% 的概率执行（'+effects(without(n,'chance'),'，')+'）'
      let subject=scope(n.key)
      if(get(n,'limit'))subject+=((k==='if'||k==='else_if')?'':'，限定为')+conds(get(n,'limit').items||[])+'，则'
      if(/^\d+$/.test(k))subject='权重 '+k
      return subject+'（'+effects(without(n,'limit'),'；')+'）'
    }
    function effects(ns,sep='\n'){return join(ns.map(effect),sep)}
    function blocks(n,k,fn){
      return join(all(n,k).map(x=>x.items?fn(x.items):x.value))
    }
    function triggers(n){
      return join([blocks(n,'trigger',conds),...all(n,'exclusive_trigger').map(x=>'独占条件　'+conds(arr(x)))])
    }
    // 共用栏只收录第一个分支之前的动作。分支之后的普通动作仍留在原位置。
    function readEffects(owner,field,nodes,scopePath=[],depth=1){
      // 资料卡已收录的创建参数只引用一次，其余参数和脚本名仍留给作者核对。
      const creators=owner.type==='领袖招募窗口'&&field==='immediate'?nodes.filter(leaderCreator):[]
      function describe(n){
        if(creators.length!==1||creators[0]!==n||key(n)==='create_leader')return effect(n)
        const rest=without(n,'name','class','leader_portrait','portrait','level','tier','age','ethic','desc','catch_phrase')
        const extra=rest.map(x=>{
          if(key(x)==='gender'&&['female','male'].includes(x.value))return x.value==='female'?'女性':'男性'
          if(key(x)==='immortal'&&['yes','no'].includes(x.value))return x.value==='yes'?'永生':'非永生'
          if(key(x)==='species_class'&&x.value)return '物种类别 '+label(x.value)
          return short(x)
        })
        return '按领袖资料创建招募候选人'+(extra.length?'（'+extra.join('，')+'）':'')+'，调用 '+n.key
      }
      const common=[],list=depth===1?owner[field+'Branches']:[]
      const branching=n=>n.items&&['if','else_if','else','random','random_list','locked_random_list'].includes(key(n))
      const wrapper=n=>/^(hidden_effect|hidden:.*|owner|controller|from|root|leader|event_target:.*)$/i.test(n.key)
      const contains=n=>branching(n)||wrapper(n)&&arr(n).some(contains)
      function walk(sequence,path=[]){
        const scoped=s=>s?join([...path,s],' · '):''
        const nested=(part,actions)=>readEffects(part,'effect',actions,path,depth+1)
        let chain=false
        for(const n of sequence){
          const k=key(n)
          if(wrapper(n)&&arr(n).some(contains)&&!get(n,'limit')&&!get(n,'trigger')){
            walk(arr(n),path.concat(scope(n.key)));chain=false;continue
          }
          if(depth<=maxBranchDepth&&branching(n)&&(!continuation(k)||chain)){
            const b=newBranch(k)
            if(conditionalKind(k)){
              b.when=scoped(blocks(n,'limit',conds))
              nested(b,without(n,'limit'))
            }else if(k==='else'){
              nested(b,arr(n))
            }else if(k==='random'&&get(n,'chance')&&!get(n,'chance').items){
              b.value=v(n,'chance')
              if(get(n,'modifier'))b.modifier=blocks(n,'modifier',conds)
              nested(b,without(n,'chance','modifier'))
            }else if(weightedKind(k)&&arr(n).length&&arr(n).every(x=>x.items&&/^(?:\d+(?:\.\d+)?|@\w+)$/.test(x.key))){
              b.items=arr(n).map(x=>{
                const item=newWeighted(x.key)
                item.when=scoped(triggers(x))
                if(get(x,'modifier'))item.modifier=blocks(x,'modifier',conds)
                nested(item,without(x,'trigger','exclusive_trigger','modifier'))
                return item
              })
            }else b.kind=null
            if(b.kind){list.push(b);chain=conditionalKind(k);continue}
          }
          chain=false
          const line=scoped(describe(n))
          if(!line)continue
          if(!list.length)common.push(line)
          else if(list.at(-1).kind==='always')list.at(-1).effect+='\n'+line
          else list.push({...newBranch('always'),effect:line})
        }
      }
      walk(nodes,scopePath)
      owner[field]=join(common)
      if(depth>1&&list.length)owner.children=list
    }
    function scriptedText(nodes){
      return join(nodes.map(n=>{
        const k=key(n)
        if(k==='text')return n.value==='newline'?'\n':variant(n)
        if(k==='switch')return join(without(n,'trigger').map(x=>'〔'+(x.key==='default'?'其他情况':v(n,'trigger')+' = '+x.key)+'〕'+scriptedText(arr(x))))
        if(k==='success_text'||k==='fail_text'){
          const condition=conds(without(n,'text'))
          return (condition?'〔'+(k==='fail_text'?'未满足　':'')+condition+'〕':'')+join(all(n,'text').map(variant))
        }
        if(['if','else_if','else'].includes(k)){
          const check=join([k==='else'?'否则':k==='else_if'?'否则如果':'',conds(arr(get(n,'limit')))],' ')
          return (check?'〔'+check+'〕':'')+scriptedText(without(n,'limit'))
        }
        return n.items?scope(n.key)+'（'+scriptedText(n.items)+'）':short(n)
      })).replace(/\n{3,}/g,'\n\n')
    }
    function variant(n){
      if(!n.items)return text(n.value,true)
      if(get(n,'trigger')&&!get(n,'text')&&!get(n,'desc'))return scriptedText(arr(get(n,'trigger')))
      const check=triggers(n)
      const body=join(without(n,'trigger','exclusive_trigger','show_sound').map(x=>['text','desc','name','title','first_valid','random_valid'].includes(key(x))?variant(x):short(x)))
      return (check?'〔'+single(check)+'〕':'')+body
    }
    // trigger 内的 text 是行文片段。只把一条完整的互斥分支链拆开，
    // 其余动态拼接保留原有行文与行内标注，避免把换行和公共段落当成随机项。
    function scriptedDescriptions(nodes,path=[]){
      if(nodes.length===1&&/^hidden:/i.test(nodes[0].key))
        return scriptedDescriptions(arr(nodes[0]),path.concat(scope(nodes[0].key)))
      const parts=nodes.filter(x=>key(x)!=='text')
      if(!parts.length)return null
      const first=nodes.indexOf(parts[0]),end=first+parts.length
      if(nodes[end-1]!==parts.at(-1))return null
      const cases=[]
      if(parts.length===1&&key(parts[0])==='switch'){
        const sw=parts[0]
        for(const x of without(sw,'trigger')){
          cases.push({when:key(x)==='default'?'其他情况':v(sw,'trigger')+' = '+x.key,body:arr(x)})
        }
      }else if(/^if( else_if)*( else)?$/.test(parts.map(key).join(' '))){
        for(const x of parts){
          const check=conds(arr(get(x,'limit')))
          cases.push({when:join([key(x)==='if'?'':'前面的分支均未满足',check],'，且'),body:without(x,'limit')})
        }
      }else return null
      if(!cases.length||cases.some(c=>!c.body.length||c.body.some(x=>key(x)!=='text')))return null
      const prefix=scriptedText(nodes.slice(0,first)),suffix=scriptedText(nodes.slice(end))
      if((prefix||suffix)&&!['else','switch'].includes(key(parts.at(-1))))cases.push({when:'前面的分支均未满足',body:[]})
      return cases.map(c=>newDescription(join([prefix,scriptedText(c.body),suffix]).replace(/\n{3,}/g,'\n\n'),join([...path,c.when],' · ')))
    }
    function descriptions(n){
      const groups=[]
      for(const d of all(n,'desc')){
        if(!d.items){groups.push(newDescription(variant(d)));continue}
        const texts=all(d,'text')
        if(texts.length&&!without(d,'trigger','exclusive_trigger','show_sound','text').length){
          groups.push({when:triggers(d),texts:texts.map(variant)})
        }else if(!texts.length&&get(d,'trigger')&&!get(d,'desc')){
          const nodes=arr(get(d,'trigger'))
          const branches=scriptedDescriptions(nodes)
          if(branches)groups.push(...branches)
          else if(nodes.some(function hasText(x){return key(x)==='text'||arr(x).some(hasText)}))
            groups.push(newDescription(scriptedText(nodes)))
          else groups.push(newDescription('',triggers(d)))
        }else groups.push(newDescription(variant(d)))
      }
      return groups.length?groups:[newDescription()]
    }
    const variants=(n,k)=>join(all(n,k).map(variant),'\n\n')
    return {conds,readEffects,triggers,blocks,variants,descriptions,text}
  }

  // 旧稿可能保留了后台事件的手工修改。分离编辑列表，原位保存 MD 时再合并。
  function foreground(doc,position){
    const current=doc.events[position?.index],visible=[],archive=[]
    for(const [i,e] of doc.events.entries()){
      let hidden=false
      if(e.source){
        try{
          const n=definitions(parse(e.source))[0]
          hidden=get(n,'hide_window')?yes(n,'hide_window'):/^隐藏窗口$/m.test(e.notes)
        }catch{} // 无法判断时保留用户内容
      }
      if(hidden)archive.push({i,e})
      else visible.push(e)
    }
    if(!archive.length)return 0
    if(!visible.length)throw Error('此稿仅包含后台事件，没有可编辑的前台窗口。')
    doc.archived=archive
    doc.events=visible
    if(position){
      const i=visible.indexOf(current)
      position.index=Math.max(0,i)
      if(i<0)position.op=position.descIndex=0
    }
    return archive.length
  }
  function read(raw,filename,dict={},refs={},restoreLegacy=false){
    const src=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n'),original=parse(src)
    const roots=Clausewitz.expand({items:original},refs.templates||{},null,true).items,defs=definitions(roots)
    if(!defs.length)throw Error(roots.some(n=>key(n)==='inline_script')?'没有可展开的事件。请先在「脚本与 AI」中读取游戏目录。':'没有找到事件定义。请选择 events 目录中包含 id 的事件脚本。')
    const stats={hits:0,missing:new Set(),hidden:0,external:0,inline:all({items:roots},'inline_script').length,generated:defs.filter(d=>d.raw).length,calls:0}
    const {conds,readEffects,triggers,blocks,variants,descriptions,text}=render(dict,stats,refs)
    const title=filename.replace(/\.[^.]+$/,'').trim()||'群星事件'
    const doc={title,events:[],appendix:''}
    const byId=new Map(),cache=new Map()
    const line=n=>'第 '+src.slice(0,n.start).split('\n').length+' 行，'
    for(const n of defs){
      const id=v(n,'id')
      if(!id||!safeId.test(id))throw Error(line(n)+'事件编号缺失或格式有误。')
      if(byId.has(id))throw Error(line(n)+'事件编号 '+id+' 重复。')
      byId.set(id,n)
    }
    for(const n of byId.values()){
      const id=v(n,'base'),s=own(refs.bases||{},id)
      if(!s||byId.has(id))continue
      const parent=definitions(parse(s))[0]
      if(!parent)continue
      for(const item of parent.items)item.raw=s.slice(item.start,item.end)
      byId.set(id,parent)
    }
    for(const [id,n] of byId)byId.set(id,Clausewitz.expand(n,refs.templates||{}))
    // 同一文件内的 base 会重用父事件字段。可叠加的字段按 *_clear 处理。
    function merge(n,stack=new Set()){
      if(cache.has(n))return cache.get(n)
      const ref=v(n,'base'),parent=byId.get(ref)
      if(!ref)return n
      if(!parent){stats.external++;return n}
      if(stack.has(n))throw Error(line(n)+'事件继承形成循环。')
      stack.add(n)
      const old=merge(parent,stack),multi=['desc','option','picture','trigger','show_sound','immediate','after']
      const inherited=arr(old).filter(x=>!['base','id'].includes(key(x))&&!key(x).endsWith('_clear')&&!yes(n,key(x)+'_clear')&&(multi.includes(key(x))||!get(n,key(x))))
      const result={...n,items:inherited.concat(n.items)}
      cache.set(n,result)
      return result
    }
    const meta=['name','response_text','trigger','exclusive_trigger','allow','ai_chance','icon','default_hide_option','is_dialog_only','tag','custom_gui']
    const statement=x=>x.raw||src.slice(x.start,x.end)
    const other=original.filter(n=>!eventKey.test(n.key))
    doc.appendix=join(other.map(statement))
    for(const def of defs){
      const id=v(def,'id'),n=merge(byId.get(id)),hidden=yes(n,'hide_window'),talk=yes(n,'diplomatic')||(!get(n,'diplomatic')&&!!get(n,'diplomatic_title'))
      // 先展开内联脚本并合并 base，允许子事件显式声明 hide_window = no。
      // is_triggered_only 只决定触发方式，hidden_effect 只隐藏效果提示。
      if(hidden){
        stats.hidden++
        if(!restoreLegacy)continue
      }
      const name=single(variants(n,'title')),dialogTitle=single(variants(n,'diplomatic_title'))
      const chapter=id.includes('.')?id.split('.')[0]:title
      const comment=!def.raw&&src.slice(Math.max(0,def.start-400),def.start).match(/(?:^|\n)[ \t]*#+[ \t]*([^#\n]+?)\s*\n[ \t]*$/)?.[1].trim()
      const e=newEvent(chapter,id,(talk&&dialogTitle)||name||(hidden?'隐藏事件':''))
      if(!name&&comment&&/[\w\u4e00-\u9fff]/.test(comment)&&comment.length<=70)e.title=(hidden?'隐藏 · ':'')+comment
      const notes=[etype(key(n))+'事件　'+n.key,hidden?'隐藏窗口':'',yes(n,'is_triggered_only')?'仅由其他脚本触发':'',yes(n,'fire_only_once')?'仅触发一次':'']
      const pictureData=get(n,'picture_event_data')
      if(v(n,'event_window_type')==='leader_recruit'){
        e.type='领袖招募窗口'
        e.speaker=dialogTitle||name
        e.portrait=single(v(pictureData,'portrait'))
        // 仅读取本事件中明确给出的参数，多个候选人时不猜测最终人选。
        const steps=all(n,'immediate').flatMap(arr)
        const creators=steps.filter(leaderCreator)
        if(creators.length===1){
          const creator=creators[0],next=steps[steps.indexOf(creator)+1]
          const leader=next&&key(next)==='last_created_leader'?next:null
          const param=k=>v(creator,k)
          const cls=param('class'),ethic=param('ethic'),tier=param('tier')
          const local=(k,prefix)=>k&&Object.hasOwn(dict,prefix+k)?text(prefix+k):text(k)
          e.speaker=single(text(param('name')||v(get(creator,'name'),'key')))||e.speaker
          e.portrait=single(param('leader_portrait')||param('portrait'))||e.portrait
          e.leaderClass=local(cls,'leader_class_')
          e.level=param('level')||param('skill')||v(leader,'set_skill')
          e.age=v(leader,'set_age')||param('age')
          e.ethic=local(ethic,'ethic_')
          const tierKey=tier.replace(/^leader_tier_/,'class_tier_').toUpperCase()
          e.tier=text(Object.hasOwn(dict,tierKey)?tierKey:tier)
          e.traits=[...new Set([creator,leader].flatMap(x=>[...all(x,'trait'),...all(x,'add_trait')])
            .map(x=>text(x.value||v(x,'trait'))).filter(Boolean))].join('、')
          e.bio=text(param('desc'))
          e.quote=text(param('catch_phrase'))
        }
      }else if(talk){
        e.type='对话事件';e.speaker=name
        e.portrait=v(pictureData,'portrait').replace(/[\r\n]+/g,' ')
      }
      e.descriptions=descriptions(n)
      for(const x of arr(n)){
        if(['picture','picture_event_data','show_sound','base','location','event_window_type','mean_time_to_happen','inline_script','custom_gui','abort_trigger','weight_multiplier'].includes(key(x)))notes.push(statement(x))
        if(key(x)==='abort_effect')notes.push('中止效果　'+statement(x))
      }
      function count(x){
        if(key(x)==='inline_script')stats.inline++
        if(refs.scripts?.has(key(x)))stats.calls++
        x.items?.forEach(count)
      }
      count(n)
      e.condition=join([blocks(n,'pre_triggers',conds),triggers(n)])
      readEffects(e,'immediate',all(n,'immediate').flatMap(arr))
      for(const item of all(n,'option')){
        const i=e.options.length,o=newOption(i<26?String.fromCharCode(65+i):String(i+1),variants(item,'name'))
        o.reply=variants(item,'response_text')
        o.role=yes(item,'is_dialog_only')?'仅回复':own({hire_leader:'招募',dismiss_leader:'忽略'},v(item,'tag'))
        o.visible=triggers(item)
        o.allow=blocks(item,'allow',conds)
        readEffects(o,'effect',without(item,...meta))
        if(yes(item,'default_hide_option'))notes.push('选项 '+o.id+' 默认隐藏')
        e.options.push(o)
      }
      readEffects(e,'after',all(n,'after').flatMap(arr))
      e.notes=join(notes)
      e.source=statement(def)
      doc.events.push(e)
    }
    return {doc,stats}
  }
  // 旧工坊把所有 desc 合成一段。只有能逐字还原这段正文时，才允许无损拆分。
  function splitLegacy(e,refs){
    const def=definitions(parse(e.source))[0]
    if(!def||e.descriptions.length!==1)return
    const current=e.descriptions[0]
    if(current.when||current.texts.length!==1)return
    const n=Clausewitz.expand(def,refs.templates||{})
    for(const dict of [refs.dict||{},{}]){
      const r=render(dict,{hits:0,missing:new Set()})
      if(r.variants(n,'desc')!==current.texts[0])continue
      const groups=r.descriptions(n)
      if(groups.length>1||groups[0].texts.length>1||groups[0].when)return groups
    }
  }
  async function dictionary(){return {dict:{}}}
  return {read,dictionary,splitLegacy,foreground}
})()

