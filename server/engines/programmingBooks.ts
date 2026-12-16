/**
 * Biblioteca de livros de programação do DRAGON CODER.
 * Cada "livro" é um conjunto estruturado de capítulos com conhecimento
 * que alimenta a inteligência dos 4 agentes.
 */

export interface BookChapter {
  id: string;
  title: string;
  summary: string;
  content: string;
}

export interface ProgrammingBook {
  id: string;
  title: string;
  author: string;
  category: 'fundamentos' | 'frontend' | 'backend' | 'dados' | 'devops' | 'arquitetura' | 'qualidade' | 'seguranca';
  level: 'iniciante' | 'intermediario' | 'avancado';
  description: string;
  chapters: BookChapter[];
}

export const PROGRAMMING_BOOKS: ProgrammingBook[] = [
  {
    id: 'livro-clean-code',
    title: 'Código Limpo na Prática',
    author: 'Casa DRAGON CODER',
    category: 'qualidade',
    level: 'intermediario',
    description: 'Princípios para escrever código legível, manutenível e com responsabilidade única.',
    chapters: [
      {
        id: 'cc-1',
        title: 'Nomes que contam histórias',
        summary: 'Nomes descritivos revelam intenção.',
        content: 'Use nomes que expliquem por que a variável existe. Evite abreviações obscuras e variáveis de uma letra. Um bom nome elimina a necessidade de comentários.',
      },
      {
        id: 'cc-2',
        title: 'Funções pequenas e puras',
        summary: 'Uma função faz uma coisa.',
        content: 'Funções devem ter uma única responsabilidade, poucos parâmetros e preferencialmente serem puras. Se o nome precisa de "e", divida a função.',
      },
      {
        id: 'cc-3',
        title: 'Sem código morto',
        summary: 'Remova o que não serve.',
        content: 'Imports não usados, variáveis órfãs, TODOs e código comentado são dívida. O repositório deve ficar limpo a cada entrega.',
      },
    ],
  },
  {
    id: 'livro-ts-estrito',
    title: 'TypeScript Estrito sem Medo',
    author: 'Casa DRAGON CODER',
    category: 'fundamentos',
    level: 'intermediario',
    description: 'Tipagem explícita, contratos e segurança de tipos em projetos React + Node.',
    chapters: [
      {
        id: 'ts-1',
        title: 'Contratos antes de código',
        summary: 'interface e type descrevem o domínio.',
        content: 'Defina as formas dos dados com interface/type antes de implementar. Tipos são documentação executável.',
      },
      {
        id: 'ts-2',
        title: 'Nunca use any',
        summary: 'any desliga o compilador.',
        content: 'Prefira unknown com narrowing, generics ou uniões discriminadas. @ts-ignore e @ts-nocheck são proibidos.',
      },
      {
        id: 'ts-3',
        title: 'Fail-fast com tipos',
        summary: 'Valide entradas no limite.',
        content: 'Use TypeGuard para validar dados externos e lance TypeError/RangeError com mensagens claras.',
      },
    ],
  },
  {
    id: 'livro-react-moderno',
    title: 'React Moderno e Acessível',
    author: 'Casa DRAGON CODER',
    category: 'frontend',
    level: 'intermediario',
    description: 'Componentes funcionais, hooks, acessibilidade e estética bluewhite.',
    chapters: [
      {
        id: 'rx-1',
        title: 'Componentes composáveis',
        summary: 'Props tipadas, componentes pequenos.',
        content: 'Prefira composição a herança. Cada componente recebe props explícitas e devolve UI previsível.',
      },
      {
        id: 'rx-2',
        title: 'Acessibilidade é obrigatória',
        summary: 'Semântica, aria e foco visível.',
        content: 'Use HTML semântico, labels associados, aria-* adequados, contraste e foco visível. Interface bonita também é acessível.',
      },
      {
        id: 'rx-3',
        title: 'Estado previsível',
        summary: 'useState/useReducer com intenção clara.',
        content: 'Mantenha estado mínimo e derivado. Evite efeitos colaterais em render e prefira funções puras para transformações.',
      },
    ],
  },
  {
    id: 'livro-testes',
    title: 'Testes que Dão Confiança',
    author: 'Casa DRAGON CODER',
    category: 'qualidade',
    level: 'iniciante',
    description: 'Testes determinísticos com node:test cobrindo comportamento, não implementação.',
    chapters: [
      {
        id: 'ts-1',
        title: 'Teste o comportamento',
        summary: 'Casos felizes, bordas e falhas.',
        content: 'Use node:test e assert/strict. Cubra entrada vazia, valores limite e erros esperados. Nenhum teste deve depender de tempo ou ordem.',
      },
      {
        id: 'ts-2',
        title: 'Regressão de bugs',
        summary: 'Todo bug vira um teste.',
        content: 'Ao corrigir um bug, escreva primeiro um teste que o reproduza. Depois corrija até o teste passar.',
      },
    ],
  },
  {
    id: 'livro-api-node',
    title: 'APIs Node & Express Robustas',
    author: 'Casa DRAGON CODER',
    category: 'backend',
    level: 'intermediario',
    description: 'Rotas seguras, validação de entrada e erro claro.',
    chapters: [
      {
        id: 'api-1',
        title: 'Valide na fronteira',
        summary: 'Nunca confie no body.',
        content: 'Valide tipos e limites de req.body antes de usar. Responda 400 com mensagem acionável.',
      },
      {
        id: 'api-2',
        title: 'Erros que explicam',
        summary: 'Falhe rápido e com contexto.',
        content: 'Padronize respostas { ok:false, error, message }. Nunca exponha stack traces ou segredos.',
      },
    ],
  },
  {
    id: 'livro-seguranca',
    title: 'Segurança por Padrão',
    author: 'Casa DRAGON CODER',
    category: 'seguranca',
    level: 'avancado',
    description: 'Sanitização, segredos e defesa em profundidade.',
    chapters: [
      {
        id: 'seg-1',
        title: 'Segredos nunca no código',
        summary: 'Tokens em variáveis de ambiente.',
        content: 'Chaves de API vivem em .env.local e nunca são commitadas. Use .gitignore e rotação de chaves.',
      },
      {
        id: 'seg-2',
        title: 'Não confie em entrada externa',
        summary: 'Whitelist e sanitização.',
        content: 'Use allowlists de caminhos, rejeite traversal, eval e child_process no frontend, e sanitize antes de renderizar.',
      },
    ],
  },
  {
    id: 'livro-arquitetura',
    title: 'Arquitetura de Sistemas Enxutos',
    author: 'Casa DRAGON CODER',
    category: 'arquitetura',
    level: 'avancado',
    description: 'Fronteiras, acoplamento e a menor mudança correta.',
    chapters: [
      {
        id: 'arq-1',
        title: 'Fronteiras claras',
        summary: 'Módulos com contratos.',
        content: 'Defina fronteiras entre módulos com contratos explícitos. Reduza acoplamento e aumente coesão.',
      },
      {
        id: 'arq-2',
        title: 'A menor mudança correta',
        summary: 'Resolva a causa raiz.',
        content: 'Antes de editar, identifique a causa raiz. Faça a intervenção mínima que preserve o comportamento correto existente.',
      },
    ],
  },
  {
    id: 'livro-fullstack',
    title: 'Full Stack do Zero ao Deploy',
    author: 'Casa DRAGON CODER',
    category: 'devops',
    level: 'intermediario',
    description: 'Como construir qualquer sistema completo: front, back, banco e publicação.',
    chapters: [
      {
        id: 'fs-1',
        title: 'Comece pelo contrato',
        summary: 'Defina dados e rotas.',
        content: 'Antes de escrever UI, defina o modelo de dados e os endpoints. O front consome contratos claros.',
      },
      {
        id: 'fs-2',
        title: 'Sandbox antes de publicar',
        summary: 'Valide em isolamento.',
        content: 'Todo código gerado passa por typecheck e testes em sandbox antes de virar commit. Nunca publique sem validar.',
      },
      {
        id: 'fs-3',
        title: 'Deploy controlado',
        summary: 'Push é decisão humana.',
        content: 'O sistema prepara tudo; o push para GitHub/Render/Cloudflare é feito pelo usuário, nunca automático.',
      },
    ],
  },
];

/** Texto consolidado para injetar nos prompts dos agentes. */
export function buildBooksKnowledge(maxChars = 8000): string {
  const parts: string[] = ['BIBLIOTECA DE PROGRAMAÇÃO DO DRAGON CODER (livros que os agentes estudaram):'];
  for (const book of PROGRAMMING_BOOKS) {
    parts.push(`\n📘 ${book.title} (${book.level}, ${book.category}): ${book.description}`);
    for (const chapter of book.chapters.slice(0, 2)) {
      parts.push(`  • ${chapter.title}: ${chapter.content.slice(0, 400)}`);
    }
    if (parts.join('\n').length > maxChars) break;
  }
  return parts.join('\n').slice(0, maxChars);
}

export const BOOK_CATEGORIES = Array.from(
  new Set(PROGRAMMING_BOOKS.map((book) => book.category)),
);
