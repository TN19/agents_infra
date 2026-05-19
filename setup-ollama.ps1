# Ollama Setup Script for Windows
# Run this script as Administrator

Write-Host "=== OLLAMA INSTALLATION SCRIPT ===" -ForegroundColor Cyan

# Check if Ollama is already installed
$ollamaPath = Get-Command ollama -ErrorAction SilentlyContinue

if ($ollamaPath) {
    Write-Host "Ollama already installed at: $($ollamaPath.Source)" -ForegroundColor Green
} else {
    Write-Host "Installing Ollama..." -ForegroundColor Yellow

    if (Test-Path ".\OllamaSetup.exe") {
        Start-Process -FilePath ".\OllamaSetup.exe" -Wait
        Write-Host "Ollama installed successfully!" -ForegroundColor Green
    } else {
        Write-Host "OllamaSetup.exe not found. Download from: https://ollama.com/download" -ForegroundColor Red
        exit 1
    }
}

# Start Ollama service
Write-Host "`nStarting Ollama service..." -ForegroundColor Yellow
Start-Process -FilePath "ollama" -ArgumentList "serve" -NoNewWindow -PassThru

Start-Sleep -Seconds 3

# Pull embedding model
Write-Host "`nPulling nomic-embed-text model..." -ForegroundColor Yellow
ollama pull nomic-embed-text

# Verify installation
Write-Host "`nVerifying installation..." -ForegroundColor Yellow
$response = Invoke-WebRequest -Uri "http://localhost:11434/api/tags" -ErrorAction SilentlyContinue

if ($response.StatusCode -eq 200) {
    Write-Host "Ollama is running successfully!" -ForegroundColor Green
    Write-Host "API available at: http://localhost:11434" -ForegroundColor Cyan
} else {
    Write-Host "Warning: Ollama service may not be running properly" -ForegroundColor Yellow
}

Write-Host "`n=== SETUP COMPLETE ===" -ForegroundColor Cyan
Write-Host "Next steps:" -ForegroundColor White
Write-Host "1. Ensure Ollama service is running: ollama serve" -ForegroundColor Gray
Write-Host "2. Run the demo: npm run dev" -ForegroundColor Gray
