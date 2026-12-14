# DRAGÃO AZUL - BLUE

Ambiente inteligente multi-agente: workspace com editor e preview ao vivo,
4 agentes pioneiros (Blue Architect, Blue Core, Blue Shield e Blue Forge),
Radar de provedores/redes, sincronização híbrida (local → servidor → nuvem),
base de conhecimento por PDFs e deploy multi-plataforma. App React/Vite +
servidor Express/TypeScript (`server.ts`) com PWA.

> 🤖 **Os 4 agentes agora têm API pública, são autônomos e contam com um motor de pesquisa.**
> Veja **[AGENTS.md](AGENTS.md)** para conhecer a equipe e usar `POST /api/agents/mission`.
> Abra a aba **"Agentes API"** na interface para enviar missões e acompanhar cada agente.

## Rodar localmente

Pré-requisitos: Node.js >= 20.

```bash
npm install
cp .env.example .env.local   # PowerShell: Copy-Item .env.example .env.local
npm run dev                  # http://localhost:3000 (Vite via server.ts)
```

Sem `GEMINI_API_KEY`, o app continua utilizável: o **Motor Offline** responde
no chat e PDFs usam a extração local de texto. Com a chave no `.env.local`,
os agentes passam a usar o Gemini no servidor.

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor Express + Vite em desenvolvimento (porta `PORT`, padrão 3000) |
| `npm run build` | Build de produção do front em `dist/` |
| `npm start` | Build já gerado servido pelo Express (`tsx server.ts --prod`) |
| `npm run preview` | Preview estático do Vite (proxy `/api` → `:3000`) |
| `npm test` | Testes `node:test` dos motores offline/sync/PDF |
| `npm run lint` | Typecheck (`tsc --noEmit`, modo estrito) |
| `npm run typecheck` | Idem |
| `npm run clean` | Remove `dist/`, `dev-dist/` e `server.js` |

## Variáveis de ambiente (servidor)

Ver [`.env.example`](.env.example): `GEMINI_API_KEY` (agentes + PDF multimodal),
chaves de provedores externos (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, …) e
tokens de deploy (`GITHUB_TOKEN`, `VERCEL_TOKEN`, `NETLIFY_AUTH_TOKEN`,
`CLOUDFLARE_API_TOKEN`, `RENDER_API_KEY`, …). O servidor carrega `.env.local`
e depois `.env`. Só configure os tokens de deploy se for usar o Deploy Hub.

## Firebase (opcional)

Login Google e sync em Firestore são opcionais — sem login, tudo fica local
(localStorage + IndexedDB). A configuração web atual está em
`firebase-applet-config.json`; regras em `firestore.rules`
(`firebase.json` liga o arquivo ao CLI: `firebase deploy --only firestore:rules`).
Restrinja a `apiKey` web por referrer no Google Cloud Console.

## Notas

- Modelo padrão Gemini: `gemini-4-hydrogen` (fallback `gemini-3.5-flash-lite`).
- Estado do servidor (previews/snapshots) persiste em `.dragao-azul-data/`
  (ignorado pelo git; não há TTL — limpe a pasta se crescer).
- A API não tem autenticação embutida: rode o servidor em máquina/rede
  confiável; não exponha `server.ts` publicamente com tokens de deploy.
