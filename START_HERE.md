# 🚀 START HERE - Quick Setup

## ⚠️ AÇÃO IMEDIATA NECESSÁRIA

O projeto está 95% configurado. **Falta apenas instalar o Ollama**.

---

## 📋 3 Passos Simples (5 minutos)

### 1️⃣ Instale o Ollama (2 min)

**Windows Explorer**:
1. Navegue até este diretório
2. Duplo clique em: `OllamaSetup.exe`
3. Siga o instalador → Next → Install → Finish

**OU PowerShell** (Como Administrador):
```powershell
cd C:\Users\tingweichang_v\Desktop\code\agents_infra
.\OllamaSetup.exe
```

---

### 2️⃣ Configure (1 min)

**Feche e reabra o terminal** (para recarregar PATH), então:

```bash
./post-ollama-setup.sh
```

Este script automaticamente:
- ✅ Verifica instalação
- ✅ Inicia serviço Ollama
- ✅ Baixa modelo de embedding (~300MB)
- ✅ Valida tudo

---

### 3️⃣ Execute o Demo (30 seg)

```bash
npm run dev
```

Você verá os 3 agentes em ação! 🎉

---

## 🆘 Problemas?

### Ollama não encontrado?
```bash
# Verifique status
./check-ollama.sh

# Se não instalado, execute OllamaSetup.exe
# Depois, feche e reabra o terminal
```

### Serviço não rodando?
```bash
# Terminal 1: Inicie o serviço
ollama serve

# Terminal 2: Execute o projeto
npm run dev
```

---

## 📚 Documentação Completa

| Arquivo | Descrição |
|---------|-----------|
| [QUICKSTART.md](QUICKSTART.md) | Guia rápido de 5 minutos |
| [INSTALL_OLLAMA.txt](INSTALL_OLLAMA.txt) | Instruções detalhadas Ollama |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Como o sistema funciona |
| [GOVERNANCE.md](GOVERNANCE.md) | Regras dos agentes |
| [DELIVERY_REPORT.md](DELIVERY_REPORT.md) | Status completo |

---

## 🎯 O Que Este Sistema Faz?

- 🤖 **3 Agentes Autônomos**: Planner, Worker, Verifier
- 💰 **Custo Zero**: 100% local (Ollama + SQLite)
- 🔍 **Indexação Semântica**: Busca vetorial de código
- 📐 **Arquitetura Auto-Governada**: Limites e triggers automáticos
- 🔄 **Git Integrado**: Commits e rollback automáticos

---

## ✅ Status Atual

✓ Node.js, TypeScript, npm instalados  
✓ 3 agentes implementados  
✓ Parser AST configurado  
✓ Vector DB pronto  
✓ Git inicializado (3 commits)  
✓ Documentação completa  
⚠️ **Ollama - aguardando instalação manual**

---

## 🚦 Próximo Passo

**👉 Instale o Ollama agora: duplo clique em `OllamaSetup.exe`**

Depois:
```bash
./post-ollama-setup.sh
npm run dev
```

---

**Dúvidas?** Leia [QUICKSTART.md](QUICKSTART.md) ou [INSTALL_OLLAMA.txt](INSTALL_OLLAMA.txt)
