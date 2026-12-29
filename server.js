'use strict'
const {analyze,diagnostics} = require('./analysis')
const docs = new Map()
function send(body) {
  const json=JSON.stringify({jsonrpc:'2.0',...body})
  process.stdout.write('Content-Length: '+Buffer.byteLength(json)+'\r\n\r\n'+json)
}
let shutdown=false
function receive({id,method,params={}}) {
  const uri=params.textDocument?.uri
  const reply=result=>send({id,result})
  if (method==='initialize') return reply({capabilities:{textDocumentSync:1,definitionProvider:true,renameProvider:true,completionProvider:{}}})
  if (method==='shutdown') {shutdown=true;return reply(null)}
  if (method==='exit') process.exit(shutdown?0:1)
  if (['textDocument/didOpen','textDocument/didChange','textDocument/didClose'].includes(method)) {
    const text=params.contentChanges?.at(-1)?.text ?? params.textDocument.text
    if (text==null) docs.delete(uri)
    else docs.set(uri,text)
    let list=[]
    try { if(text!=null) list=diagnostics(text) }
    catch(e){send({method:'window/logMessage',params:{type:1,message:e.message}})}
    return send({method:'textDocument/publishDiagnostics',params:{uri,diagnostics:list}})
  }
  if(id==null) return
  const a=analyze(docs.get(uri)||'')
  if(method==='textDocument/completion') return reply(a.labels.map(label=>({label})))
  if(method==='textDocument/definition') {
    const d=a.at(params.position)
    return reply(d?{uri,range:d.range}:null)
  }
  if(method==='textDocument/rename') {
    const edits=a.rename(params.position,params.newName)
    return reply(edits?{changes:{[uri]:edits}}:null)
  }
  send({id,error:{code:-32601,message:'Unsupported method'}})
}
let pending=Buffer.alloc(0)
process.stdin.on('data',chunk=>{
  pending=Buffer.concat([pending,chunk])
  for(;;) {
    const h=pending.indexOf('\r\n\r\n')
    if(h<0) { if(pending.length>8192) process.exit(1);return }
    const size=Number(/Content-Length:\s*(\d+)/i.exec(pending.subarray(0,h).toString())?.[1])
    if(!Number.isInteger(size)||size>1048576) process.exit(1)
    if(pending.length<h+4+size) return
    const body=pending.subarray(h+4,h+4+size)
    pending=pending.subarray(h+4+size)
    try {receive(JSON.parse(body.toString()))}
    catch {send({id:null,error:{code:-32700,message:'Malformed request'}})}
  }
})
