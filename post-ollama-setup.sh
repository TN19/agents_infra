#!/bin/bash
# Execute este script APÓS instalar o Ollama manualmente

set -e

echo "╔═══════════════════════════════════════════════════════════════════════════════╗"
echo "║           POST-INSTALLATION SETUP - OLLAMA CONFIGURATION                      ║"
echo "╚═══════════════════════════════════════════════════════════════════════════════╝"
echo ""

# Step 1: Verificar Ollama instalado
echo "Step 1: Verificando instalação do Ollama..."
if ! command -v ollama &> /dev/null; then
    echo "❌ ERRO: Ollama não encontrado no PATH"
    echo ""
    echo "Por favor:"
    echo "  1. Execute: OllamaSetup.exe"
    echo "  2. Reinicie este terminal"
    echo "  3. Execute este script novamente"
    exit 1
fi
echo "✅ Ollama instalado: $(ollama --version)"
echo ""

# Step 2: Verificar serviço rodando
echo "Step 2: Verificando serviço Ollama..."
if curl -s http://localhost:11434/api/tags &> /dev/null; then
    echo "✅ Serviço Ollama está rodando"
else
    echo "⚠️  Serviço não está rodando"
    echo "Iniciando serviço em background..."
    ollama serve > /dev/null 2>&1 &
    sleep 3

    if curl -s http://localhost:11434/api/tags &> /dev/null; then
        echo "✅ Serviço iniciado com sucesso"
    else
        echo "❌ ERRO: Não foi possível iniciar o serviço"
        echo "Execute manualmente em outro terminal: ollama serve"
        exit 1
    fi
fi
echo ""

# Step 3: Baixar modelo de embedding
echo "Step 3: Baixando modelo de embedding (nomic-embed-text)..."
echo "   Tamanho: ~300MB - Aguarde..."
if ollama list | grep -q "nomic-embed-text"; then
    echo "✅ Modelo já instalado"
else
    ollama pull nomic-embed-text
    echo "✅ Modelo baixado com sucesso"
fi
echo ""

# Step 4: Testar embedding
echo "Step 4: Testando geração de embedding..."
RESPONSE=$(curl -s http://localhost:11434/api/embeddings -X POST \
    -H "Content-Type: application/json" \
    -d '{"model":"nomic-embed-text","prompt":"test"}')

if echo "$RESPONSE" | grep -q "embedding"; then
    echo "✅ Embedding gerado com sucesso"
    VECTOR_SIZE=$(echo "$RESPONSE" | grep -o '"embedding":\[[^]]*\]' | grep -o ',' | wc -l)
    echo "   Dimensão do vetor: $((VECTOR_SIZE + 1))"
else
    echo "❌ ERRO: Falha ao gerar embedding"
    echo "Resposta: $RESPONSE"
    exit 1
fi
echo ""

# Step 5: Validar setup completo
echo "Step 5: Executando validação completa..."
./validate-setup.sh

echo ""
echo "╔═══════════════════════════════════════════════════════════════════════════════╗"
echo "║                          ✅ SETUP COMPLETO                                    ║"
echo "╚═══════════════════════════════════════════════════════════════════════════════╝"
echo ""
echo "Próximo passo: Executar demo"
echo "   $ npm run dev"
echo ""
echo "Ou criar sua primeira tarefa:"
echo "   $ cp task.example.json task.json"
echo "   $ npm run dev"
