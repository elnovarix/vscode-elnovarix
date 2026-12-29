'use strict'
const v = require('vscode')
const {analyze,diagnostics} = require('./analysis')
function activate(ctx) {
  const lang='elnovarix'
  const range = r=>new v.Range(r.start.line,r.start.character,r.end.line,r.end.character)
  const collection=v.languages.createDiagnosticCollection(lang)
  const refresh=doc=>{
    if(doc.languageId!==lang || !v.workspace.isTrusted) return
    try {
      collection.set(doc.uri,diagnostics(doc.getText()).map(d=>{
        const item=new v.Diagnostic(range(d.range),d.message,v.DiagnosticSeverity.Error)
        item.code=d.code
        item.source=d.source
        return item
      }))
    } catch(e) { collection.delete(doc.uri); console.error(e.message) }
  }
  ctx.subscriptions.push(collection,
    v.workspace.onDidOpenTextDocument(refresh),v.workspace.onDidSaveTextDocument(refresh),
    v.workspace.onDidCloseTextDocument(doc=>collection.delete(doc.uri)),
    v.languages.registerDefinitionProvider(lang,{provideDefinition(doc,p){
      const def=analyze(doc.getText()).at(p)
      if(def) return new v.Location(doc.uri,range(def.range))
    }}),
    v.languages.registerCompletionItemProvider(lang,{provideCompletionItems(doc){
      return analyze(doc.getText()).labels.map(label=>new v.CompletionItem(label))
    }}),
    v.languages.registerRenameProvider(lang,{provideRenameEdits(doc,p,name){
      const edits=analyze(doc.getText()).rename(p,name)
      if(!edits) throw Error('Select a binding and an unused non-reserved name')
      const workspace=new v.WorkspaceEdit()
      for(const edit of edits) workspace.replace(doc.uri,range(edit.range),edit.newText)
      return workspace
    }}))
  v.workspace.textDocuments.forEach(refresh)
}
module.exports={activate}
