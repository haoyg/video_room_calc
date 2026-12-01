$projectRoot = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $projectRoot
try {
    node --env-file-if-exists=.env.local server/server.mjs
} finally {
    Pop-Location
}
