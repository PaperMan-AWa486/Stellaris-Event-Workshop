const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict')
process.chdir(path.resolve(__dirname,'..'))
const game=process.env.STELLARIS
if(!game)throw Error('请设置 STELLARIS 为游戏目录')
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
const names=['format','clausewitz','stellaris','scripts']
const {Clausewitz:C,Stellaris:S,parseText,writeText,ScriptLibrary:L,ScriptTranslation:T}=vm.runInNewContext(names.map(f=>read('src/'+f+'.js')).join('\n')+'\n;({Clausewitz,Stellaris,parseText,writeText,ScriptLibrary,ScriptTranslation})',{DATA:{pictures:{}}})
const lib=L.create(),files=[]
for(const dir of ['common/scripted_triggers','common/scripted_effects','common/scripted_variables','common/inline_scripts','events','localisation/simp_chinese']){
 for(const file of fs.readdirSync(path.join(game,dir),{recursive:true})){
   const name=L.pathFor(dir+'/'+file)
   if(!name)continue
   L.add(lib,name,read(path.join(game,name)))
   if(dir==='events')files.push(name)
 }
}
console.log(L.summary(lib))
const result={files:0,empty:0,explicit:0,generated:0,visible:0,hidden:0,onlyHidden:0,options:0,calls:0,inline:0,external:0,missing:new Set(),checks:0,large:0,unresolved:0}
let example=false
for(const file of files){
 const raw=read(path.join(game,file)),roots=C.parse(raw),defs=C.definitions(roots)
 if(!defs.length&&!roots.some(x=>x.key==='inline_script')){result.empty++;continue}
 assert(C.isScript(raw),file)
 const {doc,stats}=S.read(raw,path.basename(file),lib.dict,lib)
 if(doc.events.length)assert.deepEqual(parseText(writeText(doc)),doc,file)
 else result.onlyHidden++
 result.files++;result.explicit+=defs.length
 result.visible+=doc.events.length;result.hidden+=stats.hidden
 assert.equal(doc.events.length+stats.hidden,defs.length+stats.generated)
 for(const k of ['generated','calls','inline','external'])result[k]+=stats[k]
 for(const k of stats.missing)result.missing.add(k)
 const byId=new Map(doc.events.map(e=>[e.id,e]))
 for(const x of defs){
   const id=C.value(x,'id')
   if(C.value(x,'hide_window').toLowerCase()==='yes')assert(!byId.has(id),id)
   else if(byId.has(id))assert.equal(byId.get(id).source,raw.slice(x.start,x.end))
   else assert(C.get(x,'base')||C.get(x,'inline_script'),id)
 }
 for(const [i,e] of doc.events.entries()){
   result.options+=e.options.length
   const p=T.packet(doc,i,1,lib)
   if(p.warnings.length)result.unresolved++
   if(p.prompt.length>50000)result.large++
   if(e.source.includes('small_artifact_reward = yes')&&p.definitions.has('脚本效果 small_artifact_reward')&&p.definitions.has('脚本条件 has_ancrel'))example=true
   if(p.slots.length){
     const edits=T.validate(p,JSON.stringify({批次:p.batch,译文:{T1:'测试译文'}}))
     assert.equal(edits.length,1);result.checks++
   }
 }
}
assert(example)
console.log(result)
