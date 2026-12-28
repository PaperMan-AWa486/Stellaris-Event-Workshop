'use strict'
// 保留重复字段、源码位置和书写顺序。只在文件最外层查找事件定义。
const Clausewitz=(()=>{
  const eventKey=/^(?:[a-z0-9_]+_)?event$/i
  const isScript=s=>!/^###\s+\S+[^\n]*\n(?:\s*\n)*【/m.test(s)&&
    (/^\s*(?:inline_script|namespace|add_namespace|(?:[\w]+_)?event)\s*=/im.test(s)||/\b(?:\w+_)?event\s*=\s*\{/.test(s))
  function parse(src){
    const tokens=[]
    const re=/#.*|"(?:\\[\s\S]|[^"\\])*"|@\\?\[[^\]]*\]|[<>=!?]=|[{}=<>]|[^\s"{}=<>#!?]+|[!?]|"/g
    const fail=(pos,msg)=>{throw Error('第 '+src.slice(0,pos).split('\n').length+' 行，'+msg)}
    for(const m of src.matchAll(re)){
      const s=m[0]
      if(s.startsWith('#'))continue
      if(s==='"')fail(m.index,'字符串缺少结束引号。')
      tokens.push({s,start:m.index,end:m.index+s.length})
    }
    let i=0
    const decode=t=>t.s.startsWith('"')?t.s.slice(1,-1).replace(/\\(["\\nt])/g,(_,c)=>c==='n'?'\n':c==='t'?'\t':c):t.s
    function list(open,depth=0){
      if(depth>180)fail(open.start,'脚本嵌套层数过多。')
      const out=[]
      while(i<tokens.length){
        const a=tokens[i++]
        if(a.s==='}'){
          if(!open)fail(a.start,'多出了右花括号。')
          return out
        }
        const n={key:'',op:'',value:'',items:null,start:a.start,end:a.end}
        let v=a
        if(a.s!=='{'&&/^(?:[!<>=?]=|[=<>])$/.test(tokens[i]?.s)){
          n.key=decode(a);n.op=tokens[i++].s;v=tokens[i++]
          if(!v||v.s==='}')fail(a.start,n.key+' 后缺少值。')
        }
        if(v.s==='{'){
          n.items=list(v,depth+1)
          n.end=tokens[i-1].end
        }else{
          n.value=decode(v);n.end=v.end
        }
        out.push(n)
      }
      if(open)fail(open.start,'这里的左花括号缺少对应的右花括号。')
      return out
    }
    return list()
  }
  function localisation(src){
    const dict=Object.create(null)
    let lang=''
    for(const line of src.replace(/^\uFEFF/,'').split(/\r?\n/)){
      const heading=line.match(/^\s*(l_\w+):\s*(?:#.*)?$/i)
      if(heading){lang=heading[1];continue}
      const m=line.match(/^\s*([^\s#":]+):\s*\d*\s*"((?:[^"\\]|\\.)*)"\s*(?:#.*)?$/)
      if(m)dict[m[1]]=m[2].replace(/\\([nt"\\])/g,(_,c)=>c==='n'?'\n':c==='t'?'\t':c)
    }
    return {dict,lang}
  }
  const all=(n,key)=>(n?.items||[]).filter(x=>x.key.toLowerCase()===key)
  const get=(n,key)=>all(n,key)[0]
  const value=(n,key)=>get(n,key)?.value||''
  const definitions=nodes=>nodes.filter(n=>eventKey.test(n.key)&&n.items)
  // 名称只查内存索引，不将脚本中的路径传给文件系统。
  function expand(root,templates,onInclude,topOnly=false){
    let budget=500,remaining=4000000
    function expandList(items,stack){
      const out=[]
      for(const node of items){
        if(node.key.toLowerCase()==='inline_script'){
          const name=value(node,'script')||node.value
          if(!Object.hasOwn(templates,name)||stack.includes(name)||stack.length>=32||--budget<0){out.push(node);continue}
          const args=Object.create(null)
          for(const x of node.items||[])if(x.key!=='script')args[x.key]=x.items?format(x):x.value
          let src
          try{
            src=templates[name].replace(/\$([\w.]+)(?:\|([^$]*))?\$/g,(m,k,f)=>{
              const value=args[k]??f??m
              if((remaining-=value.length)<0)throw Error()
              return value
            })
            if((remaining-=src.length)<0)throw Error()
          }catch{out.push(node);continue}
          let replacements
          try{replacements=parse(src)}catch{out.push(node);continue}
          if(onInclude)onInclude(name,src)
          function mark(x){x.raw=src.slice(x.start,x.end);x.items?.forEach(mark)}
          replacements.forEach(mark)
          out.push(...expandList(replacements,stack.concat(name)))
        }else{
          out.push(node.items&&!topOnly?{...node,items:expandList(node.items,stack)}:node)
        }
      }
      return out
    }
    function format(n){
      return n.items?'{ '+n.items.map(x=>(x.key?x.key+' '+x.op+' ':'')+format(x)).join(' ')+' }':/\s/.test(n.value)?JSON.stringify(n.value):n.value
    }
    return {...root,items:expandList(root.items,[])}
  }
  return {parse,localisation,isScript,all,get,value,definitions,eventKey,expand}
})()
