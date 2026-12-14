param(
  [string]$FrontendOrigin = 'http://localhost:5100',
  [int]$Port = 18080
)

$env:AI_CLASSROOM_CONTENT_ROOT = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'content')).Path
$env:AI_CLASSROOM_CATALOG_FILE = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'chapters.json')).Path
$env:AI_CLASSROOM_ORIGIN = $FrontendOrigin
$env:AI_CLASSROOM_BROWSER_CHANNEL = 'msedge'
$env:PORT = [string]$Port
node (Join-Path $PSScriptRoot 'server.js')
