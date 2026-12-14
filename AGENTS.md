# 🤖 Os 4 Agentes Profundos — DRAGÃO AZUL - BLUE

> Quatro engenheiros de software autônomos que resolvem problemas de ponta a ponta: pesquisam, decidem, programam, auditam e entregam código limpo com commit.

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
