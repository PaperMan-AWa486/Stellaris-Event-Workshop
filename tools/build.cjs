const fs=require('fs'),path=require('path'),vm=require('vm')
const icons=require('lucide')
process.chdir(path.resolve(__dirname,'..'))
const read=f=>fs.readFileSync(f,'utf8')
const data={pictures:{},portraits:{},portraitIds:{}}
data.guide=read('导入规范.md')
data.template=read('事件模板.md')
const core=read('src/format.js')
const main=core+'\n'+['clausewitz','stellaris','app','branches','files','drafts','scripts','recruit','commands','sky'].map(n=>read('src/'+n+'.js')).join('\n')
const run=vm.createContext({DATA:data})
const out=vm.runInContext(core+'\nconst d=parseText(DATA.template); const exported=writeText(d); if(JSON.stringify(parseText(exported))!==JSON.stringify(d))throw Error("转换不一致");exported',run)
const names='Shuffle History Save RefreshCw FolderOpen ChevronDown CloudCheck CloudOff Cloud Undo2 Redo2 Upload Download ListTree ChevronsDownUp ChevronsUpDown Plus Search BookOpen CircleHelp PanelTop MessagesSquare Eye Maximize Minimize SlidersHorizontal ChevronLeft ChevronRight ChevronUp X FileText Image ImageOff NotebookPen Ellipsis PencilLine Zap ListFilter Expand ArrowUpRight Copy ArrowUp ArrowDown Trash2 FilePlus2 RotateCcw FileDown Check UserRound'.split(' ')
const license=read(path.join(require.resolve('lucide/package.json'),'../LICENSE'))
const symbols=names.map(name=>'<symbol id="ico-'+name+'" viewBox="0 0 24 24">'+icons[name].map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</symbol>').join('\n')
const bundle="'use strict'\nconst DATA="+JSON.stringify(data).replaceAll('<','\\u003c')+'\n'+main
const html=read('src/page.html').replace('/*STYLE*/',()=>read('src/style.css')).replace('<!--ICONS-->',()=>'<!--\n'+license+'\n-->\n'+symbols).replace('/*BUNDLE*/',()=>bundle)
fs.writeFileSync('群星事件工坊.html',html)
console.log('已生成单文件工坊，'+Math.round(Buffer.byteLength(html)/1024)+' KB')

