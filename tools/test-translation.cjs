const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict')
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url')
process.chdir(path.resolve(__dirname,'..'))
async function run(){
 const browser=await chromium.launch({channel:'msedge',headless:true})
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'workshop-scripts-'))
 try{
  const write=(name,text)=>{
   const f=path.join(folder,name)
   fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,text)
  }
  write('common/scripted_variables/demo.txt','@supply_2 = 120')
  write('common/scripted_triggers/demo.txt','make_check = { has_country_flag = $FLAG$ }')
  write('common/scripted_effects/demo.txt','give_supply = { if = { limit = { make_check = { FLAG = ready } } add_resource = { minerals = @supply_$LEVEL$ } } }')
  write('common/inline_scripts/arrival.txt','country_event = { id = $ID$ base = relay.0 option = { name = choice give_supply = { LEVEL = 2 } } }')
  write('events/base.txt','country_event = { id = relay.0 title = arrival trigger = { is_ai = no } }')
  write('localisation/simp_chinese/demo.yml','l_simp_chinese:\n arrival:0 "到站"\n choice:0 "提取补给"')
  const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(8000)
  await p.addInitScript(()=>Object.defineProperty(window,'showDirectoryPicker',{value:undefined}))
  const $=s=>p.locator(s).first(),click=s=>$(s).click()
  const pick=async(selector,dir)=>{
   const [chooser]=await Promise.all([p.waitForEvent('filechooser'),click(selector)])
   await chooser.setFiles(dir)
  }
  await p.goto(pathToFileURL(path.resolve('群星事件工坊.html')).href)
  await click('#scriptTools')
  await pick('#scriptRead',folder)
  await p.waitForFunction(()=>ScriptTools.get()?.scripts.size===2)
  await click('#modal [data-act=close]')
  await $('#file').setInputFiles({name:'example.txt',mimeType:'text/plain',buffer:Buffer.from('namespace=relay\ninline_script = { script = arrival ID = relay.1 }')})
  const ok=()=>click('#modal [data-act=ok]')
  await ok()
  assert.equal(await p.evaluate(()=>eventNow().title),'到站')
  assert.equal(await p.evaluate(()=>eventNow().options[0].text),'提取补给')
  await click('#scriptTools')
  const prompt=await $('#aiPrompt').inputValue()
  for(const k of ['@supply_2 = 120','make_check','relay.0','give_supply','提取补给'])assert(prompt.includes(k),k)
  const [download]=await Promise.all([p.waitForEvent('download'),click('#aiDownload')])
  assert.equal(fs.readFileSync(await download.path(),'utf8').replace(/\r/g,''),prompt)
  const batch=JSON.parse(prompt.split('\n\n{')[0].split('\n').at(-1)).批次
  const reply=async obj=>{await $('#m_reply').fill(JSON.stringify(obj));await ok()}
  await reply({批次:'错',译文:{T1:'不应生效'}})
  assert.match(await $('#modal .err').textContent(),/批次/)
  await reply({批次:batch,译文:{source:'错误字段'}})
  assert.match(await $('#modal .err').textContent(),/无效/)
  const old=await p.evaluate(()=>eventNow()),translation='若国家有 ready 标记，获得 120 矿物。'
  await reply({批次:batch,译文:{T1:'不更新这条',T2:translation}})
  await $('.scriptEdit input').uncheck()
  await ok()
  const expected=structuredClone(old)
  expected.options[0].effect=translation
  assert.deepEqual(await p.evaluate(()=>eventNow()),expected)
  await click('[data-act=undo]');assert.deepEqual(await p.evaluate(()=>eventNow()),old)
  await click('[data-act=redo]');assert.deepEqual(await p.evaluate(()=>parseText(writeText(doc)).events[0]),expected)
  assert.deepEqual(errors,[])
  const sample=(name,text)=>({name,mimeType:'text/plain',buffer:Buffer.from(text)})
  const mixed='country_event={id=bg.1 hide_window=yes immediate={set_country_flag=background_marker}}\n'+
    'country_event={id=bg.2 base=bg.1}\n'+
    'country_event={id=show.1 base=bg.1 hide_window=no is_triggered_only=yes title="能显示" option={name="确定" hidden_effect={country_event={id=bg.1}}}}'
  await $('#file').setInputFiles(sample('mixed.txt',mixed))
  await $('#modal .fileMode').waitFor()
  assert.match(await $('#modal').textContent(),/已跳过 2 个后台事件/)
  await ok()
  assert.deepEqual(await p.evaluate(()=>doc.events.map(e=>e.id)),['show.1'])
  assert.match(await $('#f_effect').inputValue(),/bg\.1/)
  assert.equal(await p.locator('#right .jumpLink').count(),0)
  assert.equal(await p.locator('.navItem').count(),1)
  const legacy=await p.evaluate(raw=>writeText(Stellaris.read(raw,'mixed.txt',{},{},true).doc),mixed)
  await $('#file').setInputFiles(sample('old.md',legacy))
  await ok()
  assert.deepEqual(await p.evaluate(()=>doc.events.map(e=>e.id)),['show.1'])
  assert.equal(await p.evaluate(s=>parseText(Revisions.encode({kind:'workshop',original:s},doc)).events.length,legacy),3)
  assert.equal(await p.evaluate(()=>parseText(writeText(doc)).events.length),1)
  const checks='country_event = { id=show.1 trigger={ has_origin=origin_station } option={name="进入" trigger={NOT={has_origin=origin_station}} allow={has_valid_civic=civic_relay} } }'
  const zh='l_simp_chinese:\n origin_station:0 "远方车站"\n origin_station_desc:0 "这段起源效果不应出现"\n civic_relay:0 "星际邮局"'
  await $('#file').setInputFiles([sample('checks.txt',checks),sample('names.yml',zh)])
  await ok()
  assert.equal(await $('#f_condition').inputValue(),'是远方车站起源')
  assert.equal(await $('#f_visible').inputValue(),'不是远方车站起源')
  assert.equal(await $('#f_allow').inputValue(),'拥有生效中的国民理念「星际邮局」')
  await click('#scriptTools')
  const names=await $('#aiPrompt').inputValue()
  assert.match(names,/"origin_station": "远方车站"/)
  assert.doesNotMatch(names,/这段起源效果不应出现/)
  await click('#modal [data-act=close]')
  for(const [file,text,message] of [
    ['hidden.txt','event={id=bg.3 hide_window=yes}',/没有可显示的前台事件/],
    ['origin.txt','origin_demo = { is_origin=yes }',/起源或国民理念/],
    ['civic.txt','civic_example = { possible={} }',/起源或国民理念/]
  ]){
    await $('#file').setInputFiles(sample(file,text))
    await $('#modal[open]').waitFor()
    assert.match(await $('#modal').textContent(),message)
    await click('#modal [data-act=close]')
    assert.equal(await p.evaluate(()=>eventNow().id),'show.1')
  }
  assert.deepEqual(errors,[])
  console.log('后台过滤、继承覆盖、前台隐藏效果、旧稿保护和定义文件提示通过')
  console.log('目录索引、外部继承、内联生成、参数变量、翻译稿、选择回填、错误批次与撤销通过')
 }finally{await browser.close();fs.rmSync(folder,{force:true,recursive:true})}
}
run().catch(e=>{console.error(e);process.exitCode=1})
