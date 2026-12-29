const test=require('node:test')
const assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const {analyze,diagnostics}=require('./analysis')
const text='fn main(){\n  let x=2;\n  put x; # x\n  ret 0;\n}'
test('navigation and safe rename',()=>{
  const a=analyze(text)
  const p={line:2,character:6}
  assert.equal(a.at(p).range.start.line,1)
  assert.equal(a.rename(p,'total').length,2)
  assert.equal(a.rename(p,'ret'),null)
  assert(a.labels.includes('x'))
  assert(!analyze('fn main(){if 1=1{let x=2;}put x;}').at({line:0,character:30}))
})
test('real compiler ranges',()=>{
  assert.deepEqual(diagnostics(text),[])
  const errors=diagnostics('fn main(){\n  put ;\n  put 1<2;\n  ret 0;}')
  assert.deepEqual(errors.map(x=>x.code),['E101','E103'])
  assert.deepEqual(errors[0].range.start,{line:1,character:2})
})
test('framed LSP requests',()=>{
  const textDocument={uri:'file:///test.el',text}
  const position={line:2,character:6}
  const requests=[{id:1,method:'initialize'},{method:'textDocument/didOpen',params:{textDocument}},
    {id:2,method:'textDocument/definition',params:{textDocument,position}},
    {id:3,method:'textDocument/rename',params:{textDocument,position,newName:'z'}},
    {id:4,method:'shutdown'},{method:'exit'}]
  const input=requests.map(x=>JSON.stringify({jsonrpc:'2.0',...x})).map(x=>'Content-Length: '+Buffer.byteLength(x)+'\r\n\r\n'+x).join('')
  const r=spawnSync(process.execPath,['server.js'],{input,encoding:'utf8'})
  assert.equal(r.status,0,r.stderr)
  const replies=r.stdout.split(/Content-Length: \d+\r\n\r\n/).slice(1).map(JSON.parse)
  assert.equal(replies[2].result.range.start.line,1)
  assert.equal(replies[3].result.changes[textDocument.uri].length,2)
})
