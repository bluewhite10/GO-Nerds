# Pipeline Local do DeepWorks

Este documento descreve como o pipeline local do **DeepWorks** funciona no repositório **DRAGÃO AZUL - BLUE**, desde a fila de tarefas até a validação em sandbox, verificação de tipos, execução de testes e commit automático.

## Visão Geral

O pipeline local é orquestrado pelo daemon (`scripts/deepworks-daemon.ts`) em conjunto com os motores em `server/engines/` (`orchestrator.ts`, `router.ts`, `sandbox.ts`, `applier.ts` e `git.ts`). O objetivo é garantir que toda geração de código passe por validação técnica antes de ser aplicada ao repositório principal.

## Etapas do Pipeline

### 1. Orquestração e Roteamento

- O `orchestrator.ts` lê a tarefa pendente no armazenamento local (`store.ts`).
- O `router.ts` seleciona o provedor configurado (por exemplo, Gemini ou motor local) respeitando os limites e regras de segurança.
- A resposta é validada contra o schema esperado (`plan`, `commitMessage`, `files`, `notes`) e verificada quanto a caminhos permitidos (`src/**`, `docs/**`, `public/**`) e ausência de arquivos protegidos.

### 2. Sandbox (`server/engines/sandbox.ts`)

Antes de qualquer alteração definitiva no workspace principal, as mudanças propostas são copiadas para um ambiente isolado (sandbox):

- Os arquivos existentes necessários para compilação e testes são espelhados no diretório temporário do sandbox.
- Os arquivos criados ou atualizados pela tarefa são gravados apenas dentro do sandbox.
- Se alguma etapa de validação falhar, o repositório principal permanece intacto.

### 3. Typecheck (`tsc --noEmit`)

Dentro do sandbox, o pipeline executa a verificação estrita de tipos:

```bash
npm run typecheck
```

- Utiliza `tsc --noEmit` conforme definido no `package.json`.
- Garante que não existam erros de tipagem, imports inválidos ou violações das regras estritas do TypeScript 7.

### 4. Testes Automatizados (`node:test`)

Após o typecheck passar sem erros, a suíte de testes é executada no sandbox:

```bash
npm test
```

- Executa `tsx --test src/utils/*.test.ts src/data/*.test.ts`.
- Os testes utilizam `node:test` e `node:assert/strict`.
- Caso algum teste falhe, a aplicação das mudanças é abortada.

### 5. Aplicação e Commit Automático (`applier.ts` e `git.ts`)

Quando sandbox, typecheck e testes são aprovados:

- O `applier.ts` aplica os arquivos validados do sandbox para o repositório principal.
- O `git.ts` prepara os arquivos alterados e realiza o commit automático utilizando o `commitMessage` retornado pela tarefa.

## Comandos Úteis

| Comando | Descrição |
|---|---|
| `npm run deepworks` | Inicia o daemon do DeepWorks em modo contínuo |
| `npm run deepworks:once` | Executa apenas um ciclo de processamento de tarefas |
| `npm run deepworks:status` | Exibe o status atual do daemon e da fila |
| `npm run deepworks:check` | Executa autodiagnóstico do ambiente DeepWorks |
| `npm run deepworks:install` | Instala/configura o serviço local do DeepWorks |
| `npm run deepworks:uninstall` | Remove a configuração do serviço local |
