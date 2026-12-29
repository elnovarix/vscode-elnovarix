'use strict'
const path = require('node:path')
const {spawnSync} = require('node:child_process')
const words = ['fn','let','var','set','if','loop','put','ret']
function analyze(text) {
  const tokens = []
  text.split('\n').forEach((line, lineNo) => {
    for (const m of line.split('#')[0].matchAll(/[a-z][a-z0-9]*|[{}();=]/g)) {
      const start = {line:lineNo,character:m.index}
      tokens.push({name:m[0],range:{start,end:{...start,character:m.index+m[0].length}}})
    }
  })
  const scopes = [new Map()]
  const functions = new Map()
  const defs = []
  for (const [i,t] of tokens.entries()) {
    if (t.name === '{') { scopes.push(new Map()); continue }
    if (t.name === '}') { if (scopes.length>1) scopes.pop(); continue }
    if (!/^[a-z]/.test(t.name) || words.includes(t.name)) continue
    const prev = tokens[i-1]?.name
    if (['var','let','fn'].includes(prev)) {
      const table = prev==='fn' ? functions : scopes.at(-1)
      t.definition = t
      table.set(t.name,t)
      defs.push(t)
    } else {
      t.definition = tokens[i+1]?.name === '(' ? functions.get(t.name) :
        scopes.slice().reverse().find(s=>s.has(t.name))?.get(t.name)
    }
  }
  function at(p) {
    return tokens.find(t=>t.definition && t.range.start.line===p.line &&
      t.range.start.character<=p.character && p.character<t.range.end.character)?.definition
  }
  function rename(p,newText) {
    const def = at(p)
    if (!def || def.name==='main' || !/^[a-z][a-z0-9]*$/.test(newText) ||
        [...words,'main'].includes(newText) || tokens.some(t=>t.name===newText)) return null
    return tokens.filter(t=>t.definition===def).map(t=>({range:t.range,newText}))
  }
  return {at,rename,labels:[...new Set([...words,...defs.map(d=>d.name)])]}
}
function diagnostics(text,home=process.env.ELNOVARIX_HOME) {
  if (!home) return []
  if (!path.isAbsolute(home)) throw Error('ELNOVARIX_HOME must be absolute')
  const result=spawnSync(path.join(home,'bin','front.exe'),[],{
    input:Buffer.from(text),timeout:5000,windowsHide:true,encoding:'utf8'
  })
  if (result.error) throw result.error
  if (result.status===0) return []
  if (result.status!==1) throw Error('Compiler failed with exit '+result.status)
  const messages={E101:'Check syntax and source limits',E102:'Check binding, mutation and declaration order',E103:'Check operand and result types'}
  return [...result.stderr.matchAll(/(E10[123]) (\d+):(\d+) @(\d+)\+(\d+)/g)].map(m=>{
    const start={line:Math.max(0,+m[2]-1),character:Math.max(0,+m[3]-1)}
    return {range:{start,end:{...start,character:start.character+Number(m[5])}},
      severity:1,code:m[1],source:'Elnovarix',message:messages[m[1]]}
  })
}
module.exports={analyze,diagnostics}
