# Run locally as the Windows user who created the credential.
$ErrorActionPreference = 'Stop'
$credential = Import-Clixml -LiteralPath (Join-Path $env:USERPROFILE 'Jalaraksha-admin.credential.xml')
if ($credential -isnot [pscredential]) { throw 'The Windows credential could not be opened.' }
Set-Clipboard -Value $credential.GetNetworkCredential().Password
Write-Host 'Password copied. Paste into the sign-in form. This window clears the copied password in 45 seconds.'
Start-Sleep -Seconds 45
if ((Get-Clipboard -Raw) -ceq $credential.GetNetworkCredential().Password) { Set-Clipboard -Value '' }
