# Elnovarix for VS Code

This development extension highlights checked .el and seed .eln programs. Checked documents support go to definition, document-wide completion suggestions and conservative rename within a file. A dependency-free stdio language server exposes the same features to other editors.

## Local setup

Build the [compiler](https://github.com/elnovarix/elnovarix), then run these commands from this repository in PowerShell.

```powershell
$env:ELNOVARIX_HOME = (Resolve-Path ../elnovarix).Path
node --test test.js
code --extensionDevelopmentPath="$PWD" ../elnovarix/examples/answer.el
```

Open a trusted workspace to enable compiler diagnostics on open and save. Only set ELNOVARIX_HOME to a trusted checkout. Diagnostics run the frontend and never execute the program. Without the environment variable, syntax and navigation remain available. If another extension handles .el files, choose Elnovarix in the language picker.

Other LSP clients can launch `node server.js` with full document synchronization. The server reports diagnostics on open and change. Navigation uses a lexical index for syntactically valid files. Suggestions can include identifiers outside the current scope. Rename conservatively rejects duplicate names, main and keywords. No Marketplace distribution is configured.
