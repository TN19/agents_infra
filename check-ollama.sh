#!/bin/bash
# Script para verificar status da instalação do Ollama

echo "Verificando instalação do Ollama..."
echo ""

# Verificar no PATH
if command -v ollama &> /dev/null; then
    echo "✅ Ollama encontrado no PATH"
    ollama --version
    echo ""

    # Testar serviço
    echo "Testando serviço Ollama..."
    if curl -s http://localhost:11434/api/tags &> /dev/null; then
        echo "✅ Serviço Ollama está rodando"
        echo ""
        echo "Modelos instalados:"
        curl -s http://localhost:11434/api/tags | grep -o '"name":"[^"]*"' || echo "Nenhum modelo encontrado"
    else
        echo "⚠️  Serviço não está rodando. Execute: ollama serve"
    fi
else
    echo "❌ Ollama não encontrado no PATH"
    echo ""
    echo "Opções:"
    echo "1. Execute manualmente: OllamaSetup.exe"
    echo "2. Ou via PowerShell: Start-Process OllamaSetup.exe -Wait"
    echo "3. Após instalação, reabra o terminal"
fi

echo ""
echo "Para próximos passos, veja: INSTALL_OLLAMA.txt"
