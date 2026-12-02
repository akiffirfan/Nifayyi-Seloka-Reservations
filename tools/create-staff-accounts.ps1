# Creates the four outlet logins for the staff site (user, 2 Dec 2026). Passwords are typed with hidden input,
# sent only to Supabase Auth (stored hashed) and never written to a file. Run from the project folder:
#   powershell -ExecutionPolicy Bypass -File tools\create-staff-accounts.ps1
# It asks for the project URL and its secret key (local: shown by `npx supabase status`; online: Dashboard ->
# Project Settings -> API Keys -> secret key). After it, run tools\staff-accounts.sql (SQL editor) to link outlets.

# To create only some logins: add -Only NifayyiAdmin (or several, comma-separated).
param([string[]]$Only)
$logins = @('NifayyiCathay', 'NifayyiFairpark', 'SelokaMeru', 'SelokaStation18', 'NifayyiAdmin')
# With -File, "A,B,C" arrives as one text, so split it on commas.
if ($Only) {
  $wanted = $Only -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ }
  $logins = @($logins | Where-Object { $wanted -contains $_ })
  if ($logins.Count -eq 0) { Write-Host "No login matches: $($wanted -join ', '). Names: NifayyiCathay, NifayyiFairpark, SelokaMeru, SelokaStation18, NifayyiAdmin."; exit 1 }
  Write-Host "Logins this time: $($logins -join ', ')"
}

# PowerShell's default User-Agent starts with "Mozilla", so Supabase takes it for a browser and refuses the
# secret key. Name the script plainly instead.
$PSDefaultParameterValues['Invoke-RestMethod:UserAgent'] = 'staff-account-setup'

function Read-Hidden([string]$prompt) {
  $secure = Read-Host -Prompt $prompt -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

# Same rule as Supabase Auth (BACKEND.md S15): 12+ characters, lower, upper, number, symbol.
function Test-StrongPassword([string]$p) {
  $p.Length -ge 12 -and $p -cmatch '[a-z]' -and $p -cmatch '[A-Z]' -and $p -match '[0-9]' -and $p -match '[^a-zA-Z0-9]'
}

$url = (Read-Host -Prompt 'Supabase URL (local: http://127.0.0.1:54321)').TrimEnd('/')
$key = (Read-Hidden 'Secret key (hidden)').Trim()
Write-Host "Secret key received: $($key.Length) characters."
if ($key.Length -lt 20) { Write-Host 'That is too short to be a secret key; the paste did not go through. Right-click to paste, then run again.'; exit 1 }
$headers = @{ apikey = $key; Authorization = "Bearer $key"; 'Content-Type' = 'application/json' }

foreach ($login in $logins) {
  while ($true) {
    $first = Read-Hidden "Password for $login (hidden)"
    if (-not (Test-StrongPassword $first)) { Write-Host 'Needs 12+ characters with lower and upper case, a number and a symbol.'; continue }
    if ($first -ne (Read-Hidden 'Type it again')) { Write-Host 'The two did not match, try again.'; continue }
    break
  }
  $email = "$($login.ToLower())@staff.nifayyi.internal"
  $body = @{ email = $email; password = $first; email_confirm = $true } | ConvertTo-Json
  try {
    # An existing login gets its password replaced; a new one is created.
    $users = (Invoke-RestMethod -Method Get -Uri "$url/auth/v1/admin/users?per_page=1000" -Headers $headers).users
    $existing = $users | Where-Object { $_.email -eq $email } | Select-Object -First 1
    if ($existing) {
      Invoke-RestMethod -Method Put -Uri "$url/auth/v1/admin/users/$($existing.id)" -Headers $headers -Body $body | Out-Null
      Write-Host "$login password changed."
    } else {
      Invoke-RestMethod -Method Post -Uri "$url/auth/v1/admin/users" -Headers $headers -Body $body | Out-Null
      Write-Host "$login created."
    }
  } catch {
    $why = if ($_.ErrorDetails.Message) { $_.ErrorDetails.Message } else { $_.Exception.Message }
    Write-Host "$login not created: $why"
  }
  $first = $null; $body = $null
}
$key = $null
Write-Host 'Done. Now run tools\staff-accounts.sql in the SQL editor to link each login to its outlet.'
