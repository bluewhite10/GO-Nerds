# 🤖 DRAGON CODER - BLUE — Os 4 Agentes + OUTONO

> **DRAGON CODER - BLUE** é um campo de programação: o Campo compõe qualquer projeto, o Workspace serve para ajustar e ver o código. Quatro engenheiros autônomos e um líder (OUTONO) resolvem problemas de ponta a ponta.

> 🍂 **OUTONO é o Líder e Comandante das Operações** (a "Mãozinha" que mexe em tudo, inclusive sites externos, pedindo permissão de forma legal). Os agentes têm **auto-aprendizado** e **habilidades de conversação**: interpretam o que você quis dizer.

> 🌐 **Whitecode**: um script que junta HTML, CSS, JavaScript, TypeScript, Python, SQL e mais em blocos — pronto para o mercado internacional.

> 🔑 **Múltiplas IAs**: OpenAI, Anthropic, DeepSeek, Mistral, OpenRouter e Ollama podem atuar dentro do sistema via tokens.

---

## 🍂 OUTONO — o comandante (mãozinha)

O **OUTONO** é o chefe das operações: uma "mãozinha" que mexe em tudo e ativa tudo. Interpreta comandos de alto nível e coordena a equipe.

```bash
# Dar uma ordem ao comandante
POST /api/agents/outono/command
Content-Type: application/json

{ "command": "ative todos os motores e melhore o projeto" }
```

Tipos de comando reconhecidos: **ativar**, **aprender**, **pesquisar**, **delegar**, **status** e **missão** (padrão).

```bash
GET /api/agents/outono/status             # status do comandante
GET /api/agents/outono/operations         # histórico de operações
GET /api/agents/outono/operations/:id     # detalhe de uma operação
```

Cada operação registra passos com status (`pending → running → done/failed`) e o agente responsável.

---

## Conheça a equipe

| # | Agente | Função | Especialidade |
|---|--------|--------|---------------|
| 🧭 1 | **Blue Architect** | Arquiteto Profundo | Planeja, define contratos, escolhe a menor mudança correta |
| ⚙️ 2 | **Blue Core** | Engenheiro de Implementação | Escreve código completo, limpo e tipado |
| 🛡️ 3 | **Blue Shield** | Auditor & Debugger | Encontra bugs, endurece segurança, valida fronteiras |
| 🔨 4 | **Blue Forge** | Testes & Entrega | Testa, valida typecheck e cria o commit final |

Eles cooperam em **pipeline sequencial autônomo**:
`Pesquisa → Architect → Core → Shield → Forge → Commit`

---

## 🌐 Plataforma multi-usuário

A aba **"Plataforma"** e a API `/api/platform` oferecem:

- **IDs únicos** para usuários, dispositivos, tópicos e previews
- **Banco persistente** em `.deepworks/db` com locks e escrita atômica (funciona entre processos)
- **Auto-adaptação**: detecta tela, tema, movimento reduzido e recursos (WebGL, speech, service worker) e escolhe layout/colunas/preview ideais
- **Biblioteca de conhecimento** com 10 categorias, busca e tópicos compartilhados
- **Preview ampliado**: HTML + CSS, viewport ajustável, salvo com versionamento

```bash
GET  /api/platform/stats
POST /api/platform/users              { "handle": "joao" }
POST /api/platform/devices            { "userId": "...", "screenWidth": 390, ... }
GET  /api/platform/devices/:id/adaptation
GET  /api/platform/topics?search=...&category=bugfix
POST /api/platform/topics             { "title": "...", "content": "...", "category": "bugfix" }
POST /api/platform/previews           { "ownerId": "...", "html": "...", "css": "..." }
```

---

## Como usar a API

Base URL: `/api/agents` (no mesmo servidor do DRAGÃO AZUL).

### Descoberta (comece aqui)
```bash
GET /api/agents
```
Retorna quem são os agentes, o que fazem e todos os endpoints disponíveis.

### Status
```bash
GET /api/agents/status
```

### Conhecimento profundo das regras dos agentes
```bash
GET /api/agents/knowledge
```

### Perfil de um agente
```bash
GET /api/agents/core          # ou architect, shield, forge
GET /api/agents/core/profile
```

### Fazer uma pergunta a um agente específico
```bash
POST /api/agents/core/ask
Content-Type: application/json

{ "goal": "Crie uma função para validar CPF com testes" }
```

### Enviar uma missão autônoma aos 4 agentes
```bash
POST /api/agents/mission
Content-Type: application/json

{
  "goal": "Encontre e corrija bugs no cálculo de pontuação, com testes de regressão",
  "mode": "auto"
}
```

**Modos disponíveis:** `auto` (equipe completa), `fix` (corrigir bug), `build` (implementar), `plan` (planejar), `research` (pesquisar).

Resposta imediata:
```json
{
  "ok": true,
  "mission": { "id": "mis_...", "status": "researching", "steps": [...] },
  "message": "Missão aceita. Os 4 agentes estão pesquisando e trabalhando nela."
}
```

### Acompanhar a missão
```bash
GET /api/agents/missions/mis_...
GET /api/agents/missions?limit=30
```

Cada missão mostra o progresso dos 4 agentes (`pending → running → done/failed`) e o resultado final com o hash do commit.

### Motor de pesquisa
```bash
POST /api/agents/research
Content-Type: application/json

{ "query": "onde está a lógica de autenticação e como posso melhorá-la?" }
```

O motor varre o projeto, pontua os arquivos por relevância e (com `GEMINI_API_KEY` configurada) usa Gemini para produzir um relatório com **intenção, objetivo, descobertas e abordagem recomendada**. Esse relatório alimenta automaticamente as missões.

```bash
GET /api/agents/research?limit=10   # relatórios anteriores
```

### Diagnóstico estático (anti-falso-positivo)
```bash
POST /api/diagnostics/diagnose
Content-Type: application/json

{ "files": [{ "path": "src/server/x.ts", "content": "...", "language": "TypeScript" }] }
```

O analisador percorre o arquivo como um fluxo único e ignora delimitadores dentro de strings, template literals, regex e comentários — evitando os "13 erros" falsos que um scanner linha-a-linha produzia. Use-o em qualquer projeto (ex.: jaco-ia) para diagnóstico confiável.

---

## Auto-aprendizado dos agentes

Os agentes aprendem continuamente com duas fontes:

1. **Scripts dos usuários** — reconhecem padrões como funções puras, contratos explícitos, fail-fast, testes `node:test`, acessibilidade e sanitização.
2. **Dificuldades dos projetos** — erros reais de typecheck, testes, caminhos e commits viram lições com nível de confiança.

As lições são persistidas em `.deepworks/learning.json` e injetadas automaticamente nos prompts dos agentes via `getLearningContext()` — quanto mais uma lição aparece, maior sua confiança.

```bash
POST /api/agents/learning                 # executa ciclo de aprendizado
GET  /api/agents/learning?limit=80        # lista lições aprendidas
```

Você também pode ensinar com scripts específicos:

```bash
POST /api/agents/learning
Content-Type: application/json

{ "files": [{ "path": "src/utils/meu.ts", "content": "..." }] }
```

---

## Cognição profunda (engenharia aplicada)

Todos os agentes compartilham o módulo `server/engines/deepEngineering.ts` com:

- **8 Regras de Ouro**: responsabilidade única, explícito > implícito, funções puras, sem código morto, fail-fast, testar comportamento, UI acessível/bonita, segurança por padrão.
- **Protocolo de correção de bugs**: causa raiz → menor correção → teste de regressão → verificar efeitos colaterais → explicar.
- **Critérios de aceite**: correto, completo, compilável, limpo, bonito, seguro e mínimo.

---

## Segurança e guarda-corpos

- Auto-commit **somente após** `tsc --noEmit` e testes passarem em sandbox isolado.
- **Rollback automático** se escrita ou commit falhar.
- **Push nunca é automático** — você controla quando publicar.
- Caminhos permitidos: `src/`, `docs/`, `public/`. Núcleo protegido (App.tsx, configs, server) não é alterado.
- Nenhum segredo é incluído no código gerado.

---

## Exemplo completo (curl)

```bash
# 1. Descobrir os agentes
curl https://SEU-SERVIDOR/api/agents

# 2. Enviar missão
curl -X POST https://SEU-SERVIDOR/api/agents/mission \
  -H "Content-Type: application/json" \
  -d '{"goal":"Crie um utilitário de formatação de moeda em pt-BR com testes","mode":"build"}'

# 3. Acompanhar (use o id retornado)
curl https://SEU-SERVIDOR/api/agents/missions/mis_...
```

---

## Na interface

Abra a aba **"Agentes API"** no menu do DRAGÃO AZUL para:
- Conhecer os 4 agentes em cards com especialidades e endpoints
- Enviar missões e perguntar a agentes específicos
- Usar o motor de pesquisa
- Acompanhar o progresso de cada agente em tempo real

---

**DRAGÃO AZUL - BLUE** · Os 4 agentes profundos trabalhando por você. 🚀
