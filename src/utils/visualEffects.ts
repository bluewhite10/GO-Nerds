export interface VisualEffectPlugin {
  id: string;
  name: string;
  description: string;
  icon: string;
  css: string;
  script: string;
}

/**
 * Plugins de efeitos e animações aplicáveis ao preview ao vivo.
 * Cada plugin é autocontido: injeta CSS e um pequeno script opcional.
 */
export const VISUAL_EFFECT_PLUGINS: VisualEffectPlugin[] = [
  {
    id: 'entrance-fade',
    name: 'Entrada suave',
    description: 'Elementos aparecem com fade e leve deslocamento.',
    icon: '✨',
    css: `
@keyframes dw-fade-up { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
body > * , main > *, .card, section { animation: dw-fade-up .55s cubic-bezier(.22,1,.36,1) both; }
main > *:nth-child(2) { animation-delay: .08s; }
main > *:nth-child(3) { animation-delay: .16s; }
main > *:nth-child(4) { animation-delay: .24s; }
`,
    script: '',
  },
  {
    id: 'aurora',
    name: 'Aurora bluewhite',
    description: 'Gradiente animado ao fundo, estilo céu azul.',
    icon: '🌌',
    css: `
@keyframes dw-aurora { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }
body { background: linear-gradient(-45deg, #050914, #0b1d39, #1e3a8a, #0284c7) !important; background-size: 300% 300% !important; animation: dw-aurora 12s ease infinite; }
`,
    script: '',
  },
  {
    id: 'float',
    name: 'Flutuar',
    description: 'Títulos e cartões flutuam suavemente.',
    icon: '🎈',
    css: `
@keyframes dw-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
h1, h2, .card, button { animation: dw-float 3.2s ease-in-out infinite; }
`,
    script: '',
  },
  {
    id: 'particles',
    name: 'Partículas',
    description: 'Partículas luminosas que caem lentamente.',
    icon: '⭐',
    css: `
.dw-particles { position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 9999; }
.dw-particle { position: absolute; width: 4px; height: 4px; border-radius: 50%; background: #93c5fd; box-shadow: 0 0 8px #60a5fa; animation: dw-fall linear infinite; }
@keyframes dw-fall { from { transform: translateY(-10vh); opacity: 0; } 20% { opacity: .8; } to { transform: translateY(110vh); opacity: 0; } }
`,
    script: `
(function(){ if (window.__dwParticles) return; window.__dwParticles = true;
var box=document.createElement('div'); box.className='dw-particles';
for (var i=0;i<26;i++){ var p=document.createElement('span'); p.className='dw-particle'; p.style.left=(Math.random()*100)+'%'; p.style.animationDuration=(6+Math.random()*8)+'s'; p.style.animationDelay=(Math.random()*8)+'s'; p.style.opacity=String(.3+Math.random()*.6); box.appendChild(p); }
(document.body||document.documentElement).appendChild(box); })();
`,
  },
  {
    id: 'glow-buttons',
    name: 'Botões luminosos',
    description: 'Brilho pulsante suave em botões e links.',
    icon: '💡',
    css: `
@keyframes dw-glow { 0%,100% { box-shadow: 0 0 0 rgba(37,99,235,0); } 50% { box-shadow: 0 0 18px rgba(37,99,235,.55); } }
button, .btn, a.button { animation: dw-glow 2.4s ease-in-out infinite; border-radius: 10px; }
`,
    script: '',
  },
  {
    id: 'smooth-scroll',
    name: 'Rolar suave',
    description: 'Rolagem suave e barras estilizadas.',
    icon: '🪶',
    css: `
html { scroll-behavior: smooth; }
::-webkit-scrollbar { width: 9px; } ::-webkit-scrollbar-thumb { background: #2563eb66; border-radius: 9px; }
`,
    script: '',
  },
  {
    id: 'typing',
    name: 'Máquina de escrever',
    description: 'Títulos com efeito de digitação.',
    icon: '⌨️',
    css: `
.dw-type { overflow: hidden; white-space: nowrap; border-right: 2px solid #93c5fd; animation: dw-caret .7s steps(1) infinite; }
@keyframes dw-caret { 50% { border-color: transparent; } }
`,
    script: `
(function(){ var h=document.querySelector('h1'); if(!h || h.dataset.dwTyped) return; h.dataset.dwTyped='1'; var t=h.textContent||''; h.textContent=''; h.classList.add('dw-type'); var i=0; var id=setInterval(function(){ h.textContent=t.slice(0,++i); if(i>=t.length) clearInterval(id); }, 45); })();
`,
  },
];

/** Constrói o CSS/JS combinado dos plugins ativos. */
export function buildEffectBundle(activeIds: string[]): { css: string; script: string } {
  const active = VISUAL_EFFECT_PLUGINS.filter((plugin) => activeIds.includes(plugin.id));
  return {
    css: active.map((plugin) => plugin.css).join('\n'),
    script: active.map((plugin) => plugin.script).filter(Boolean).join('\n'),
  };
}
