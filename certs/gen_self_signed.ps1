# Generate self-signed cert for localhost (dev only).
# Requires OpenSSL (e.g. from Git for Windows: "C:\Program Files\Git\usr\bin\openssl.exe").
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$cert = Join-Path $ScriptDir "cert.pem"
$key = Join-Path $ScriptDir "key.pem"

$openssl = $null
foreach ($p in @("openssl", "C:\Program Files\Git\usr\bin\openssl.exe", "C:\Program Files (x86)\Git\usr\bin\openssl.exe")) {
    if ($p -eq "openssl") {
        $exe = Get-Command openssl -ErrorAction SilentlyContinue
        if ($exe) { $openssl = $exe.Source; break }
    } else {
        if (Test-Path $p) { $openssl = $p; break }
    }
}

if (-not $openssl) {
    Write-Host "OpenSSL not found. Install Git for Windows or OpenSSL, then run:"
    Write-Host "  cd certs"
    Write-Host "  openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365 -nodes -subj `"/CN=localhost`""
    exit 1
}

& $openssl req -x509 -newkey rsa:4096 -keyout $key -out $cert -days 365 -nodes -subj "/CN=localhost"
if ($LASTEXITCODE -eq 0) {
    Write-Host "Created $cert and $key"
    Write-Host "Run backend with: uvicorn app.main:app --reload --ssl-keyfile certs/key.pem --ssl-certfile certs/cert.pem"
} else {
    exit 1
}
