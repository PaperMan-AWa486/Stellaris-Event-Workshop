const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url')
process.chdir(path.resolve(__dirname,'..'))
const raw=`country_event = {
 id = station.1 title = demo_title desc = demo_intro event_window_type = leader_recruit
 trigger = { has_tech_option = demoscan NOT = { has_tech_option = demodrive } }
 immediate = {
  sample_leader_creator = { NAME = demo_name CLASS = demojob TIER = demo_rank LEVEL = 3 LEADER_PORTRAIT = test_p }
  last_created_leader = { add_trait = { trait = sample_trait } set_age = 31 }
 }
 option = { name = demo_skip tag = dismiss_leader }
 option = { name = demo_ask response_text = demo_answer is_dialog_only = yes }
 option = { name = demo_take tag = hire_leader }
}
country_event = {
 id = station.2 diplomatic = yes title = demo_title desc = demo_intro
 option = { name = demo_ask response_text = { text = demo_answer } is_dialog_only = yes set_country_flag = asked }
}`
const loc=`l_simp_chinese:
 demo_title:0 "新来的测绘员"
 demo_intro:0 "你们需要一名测绘员吗？"
 demo_name:0 "许遥"
 demo_ask:0 "你的家乡在哪里？"
 demo_answer:0 "在北岸。"
 demo_take:0 "欢迎加入"
 demo_skip:0 "再见"
 demojob:0 "测绘员"
 demo_rank:0 "资深"
 sample_trait:0 "观察细致"
 demoscan:0 "测绘"
 demodrive:0 "航行"`
async function run(){
 const browser=await chromium.launch({channel:'msedge',headless:true})
 try{
  const errors=[],p=await browser.newPage({viewport:{width:1366,height:768}})
  p.setDefaultTimeout(5000)
  p.on('pageerror',e=>errors.push(e.message))
  const $=s=>p.locator(s).first(),click=s=>$(s).click(),act=k=>click('[data-act="'+k+'"]')
  const ok=()=>click('#modal [data-act=ok]')
  await p.goto(pathToFileURL(path.resolve('群星事件工坊.html')).href)
  await $('#file').setInputFiles([['test.txt',raw],['test.yml',loc]].map(([name,data])=>({name,mimeType:'text/plain',buffer:Buffer.from(data)})))
  await ok()
  assert.equal(await $('#f_condition').getAttribute('placeholder'),'何时允许触发这个事件？')
  assert.match(await $('#f_condition').inputValue(),/已有「测绘」.*没有「航行」/)
  assert.equal(await $('.switch .on').innerText(),'领袖招募窗口')
  assert.match(await $('.facts').innerText(),/许遥[\s\S]*测绘员 · 31 岁[\s\S]*观察细致/)
  const decision=await $('.choice[data-role=招募]').boundingBox(),question=await $('.choice[data-role=仅回复]').boundingBox()
  assert(decision.y>question.y)
  assert.equal(decision.y,(await $('.choice[data-role=忽略]').boundingBox()).y)
  await click('.choice[data-role=仅回复] textarea')
  assert.equal(await $('#f_effect').inputValue(),'')
  assert.equal(await $('.response textarea').inputValue(),'在北岸。')
  await $('.response textarea').fill('在北岸。\n【海港】')
  await act('backToBody')
  assert.equal(await $('.bodyText').inputValue(),'你们需要一名测绘员吗？')
  await act('leaderProfile');await $('#m_level').fill('4');await ok()
  assert.equal(await $('.leaderPortrait b').innerText(),'等级 4')
  await act('undo');assert.equal(await $('.leaderPortrait b').innerText(),'等级 3')
  await act('redo')
  await act('question')
  await $('.choice.active textarea').fill('最近过得怎样？')
  await $('.response textarea').fill('很好。')
  await click('.choice.active [data-act=optMenu]')
  await p.getByText('选项类型与回复',{exact:true}).click()
  assert.equal(await $('#m_role').inputValue(),'仅回复')
  await $('#m_answer').fill('我很好。')
  await ok()
  const round=await p.evaluate(()=>({doc,parsed:parseText(writeText(doc))}))
  assert.deepEqual(round.doc,round.parsed)
  assert.equal(round.parsed.events[0].options[1].reply,'在北岸。\n【海港】')
  assert.equal(round.parsed.events[0].options.at(-1).reply,'我很好。')
  await p.reload();await act('preview')
  await click('.choice[data-role=仅回复]')
  assert.equal(await $('.response textarea').inputValue(),'在北岸。\n【海港】')
  assert.equal(await $('.response textarea').isEditable(),false)
  await click('.choice[data-role=招募]')
  assert.equal(await $('.response').count(),0)
  await act('preview');await act('next')
  await act('reply')
  assert.equal(await $('.response textarea').inputValue(),'在北岸。')
  assert.match(await $('#f_effect').inputValue(),/asked/)
  await act('create');await $('#m_type').selectOption({label:'领袖招募窗口'});await ok()
  assert.equal(await p.locator('.choice').count(),3)
  await p.setViewportSize({width:390,height:844})
  await act('reply')
  assert(await p.evaluate(()=>['#bar','#desk','.gameMain'].every(s=>$(s).scrollWidth<=$(s).clientWidth+1)))
  assert.deepEqual(errors,[])
  console.log('领袖资料、仅回复、预览、普通对话、撤销、窄屏、草稿与 MD 往返通过')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
