import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  BookOpen,
  Check,
  Crown,
  DoorClosed,
  DoorOpen,
  Heart,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CEU_STAGES } from '../data/ceuQuestions';

const STORAGE_KEY = 'dragao_ceu_progress_v1';
const POINTS_PER_QUESTION = 100;
const POINTS_PER_STAGE = 600;
const LIVES_PER_STAGE = 3;

const THRONE_VOICE_TEXT =
  'Bem-vindo, filho fiel. Abriste as sete portas e chegaste ao Trono. ' +
  'Eu sou o Alfa e o Ómega, o princípio e o fim. ' +
  'Vem, bendito de meu Pai: herda o reino que te está preparado desde a fundação do mundo. ' +
  'E Deus limpará de teus olhos toda a lágrima; e não haverá mais morte, nem pranto, nem clamor, nem dor. ' +
  'Entra no gozo do teu Senhor.';

/** A voz do Trono quando o jogador erra 3 vezes na mesma porta. */
const THRONE_WARNING_TEXT =
  'Filho, escuta a voz do Trono. Ainda não estás pronto para esta porta. ' +
  'Volta ao princípio, lê a minha palavra e aprende: a pergunta que não soubeste está escrita nas Escrituras. ' +
  'Eu sou o Alfa e o Ómega. Quem persevera até o fim será salvo. Tenta outra vez.';

/** Embaralha perguntas de forma determinística por estágio (sem repetir). */
function shuffleQuestions<T>(items: T[], seed: number): T[] {
  const result = [...items];
  let state = seed || 1;
  for (let i = result.length - 1; i > 0; i -= 1) {
    state = (state * 1664525 + 1013904223) % 4294967296;
    const j = state % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

interface CeuProgress {
  unlockedStage: number;
  completedStages: string[];
  score: number;
}

function loadProgress(): CeuProgress {
  const fallback: CeuProgress = { unlockedStage: 0, completedStages: [], score: 0 };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CeuProgress>;
    const unlocked =
      typeof parsed.unlockedStage === 'number' && Number.isFinite(parsed.unlockedStage)
        ? Math.min(Math.max(0, Math.floor(parsed.unlockedStage)), CEU_STAGES.length - 1)
        : 0;
    return {
      unlockedStage: unlocked,
      completedStages: Array.isArray(parsed.completedStages) ? parsed.completedStages : [],
      score: typeof parsed.score === 'number' && parsed.score > 0 ? Math.floor(parsed.score) : 0,
    };
  } catch {
    return fallback;
  }
}

function pickPortugueseVoice(): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const byName =
    voices.find((v) => /daniel/i.test(v.name)) ??
    voices.find((v) => /pt/i.test(v.lang) && /male|homem|david|francisco|tiago/i.test(v.name)) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
  return byName ?? null;
}

type Screen = 'intro' | 'playing' | 'door' | 'throne';

export function CeuGameView() {
  const [progress, setProgress] = useState<CeuProgress>(() => loadProgress());
  const [screen, setScreen] = useState<Screen>('intro');
  const [stageIdx, setStageIdx] = useState(0);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [lives, setLives] = useState(LIVES_PER_STAGE);
  const [selected, setSelected] = useState<number | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [doorStageIdx, setDoorStageIdx] = useState(0);
  const [questionOrder, setQuestionOrder] = useState<number[]>(() =>
    shuffleQuestions(
      CEU_STAGES[0].questions.map((_, index) => index),
      Date.now(),
    ),
  );
  const audioCtxRef = useRef<AudioContext | null>(null);

  const stage = CEU_STAGES[stageIdx];
  const question = stage?.questions[questionOrder[phaseIdx] ?? phaseIdx];
  const isLastStage = stageIdx === CEU_STAGES.length - 1;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // storage cheio/indisponível: jogo continua só em memória
    }
  }, [progress]);

  useEffect(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!soundOn || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.pitch = 0.45;
        utterance.rate = 0.88;
        utterance.volume = 1;
        const voice = pickPortugueseVoice();
        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang;
        } else {
          utterance.lang = 'pt-PT';
        }
        window.speechSynthesis.speak(utterance);
      } catch {
        // sem voz disponível: o texto na tela continua a falar
      }
    },
    [soundOn],
  );

  const playTone = useCallback(
    (freqs: number[], type: OscillatorType = 'sine') => {
      if (!soundOn) return;
      try {
        audioCtxRef.current ??= new AudioContext();
        const ctx = audioCtxRef.current;
        freqs.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.value = freq;
          const start = ctx.currentTime + i * 0.11;
          gain.gain.setValueAtTime(0.12, start);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
          osc.connect(gain).connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.3);
        });
      } catch {
        // áudio indisponível neste navegador
      }
    },
    [soundOn],
  );

  const startStage = useCallback(
    (idx: number) => {
      setStageIdx(idx);
      setPhaseIdx(0);
      setLives(LIVES_PER_STAGE);
      setSelected(null);
      // Novo embaralhamento a cada porta: as perguntas não se repetem na mesma ordem
      setQuestionOrder(
        shuffleQuestions(
          CEU_STAGES[idx].questions.map((_, index) => index),
          Date.now() + idx * 7919,
        ),
      );
      setScreen('playing');
      const target = CEU_STAGES[idx];
      if (target) speak(target.voiceLine);
    },
    [speak],
  );

  const completeStage = useCallback(() => {
    const finished = CEU_STAGES[stageIdx];
    setProgress((prev) => ({
      unlockedStage: Math.min(Math.max(prev.unlockedStage, stageIdx + 1), CEU_STAGES.length - 1),
      completedStages: prev.completedStages.includes(finished.id)
        ? prev.completedStages
        : [...prev.completedStages, finished.id],
      score: prev.score + POINTS_PER_STAGE,
    }));
    setDoorStageIdx(stageIdx);
    setScreen('door');
    playTone([392, 523, 659, 784]);
    speak(
      isLastStage
        ? 'A última porta se abriu. Vem, bendito de meu Pai, e olha o Trono.'
        : 'A porta se abriu. Sobe, filho, sobe mais um degrau.',
    );
  }, [stageIdx, isLastStage, playTone, speak]);

  const advanceAfterAnswer = useCallback(
    (wasCorrect: boolean, livesAfter: number) => {
      if (!wasCorrect && livesAfter <= 0) {
        setPhaseIdx(0);
        setLives(LIVES_PER_STAGE);
        setSelected(null);
        setQuestionOrder(
          shuffleQuestions(
            stage.questions.map((_, index) => index),
            Date.now(),
          ),
        );
        // Voz do Trono: DEUS fala quando o jogador erra 3 vezes
        playTone([110, 82, 65], 'sine');
        speak(THRONE_WARNING_TEXT);
        return;
      }
      if (phaseIdx >= stage.questions.length - 1) {
        completeStage();
        return;
      }
      setPhaseIdx((p) => p + 1);
      setSelected(null);
    },
    [stage, phaseIdx, completeStage, speak, playTone],
  );

  const handleAnswer = (optionIdx: number) => {
    if (selected !== null || !question) return;
    setSelected(optionIdx);
    const correct = optionIdx === question.correctIndex;
    if (correct) {
      playTone([523, 659, 784]);
      setProgress((prev) => ({ ...prev, score: prev.score + POINTS_PER_QUESTION }));
    } else {
      playTone([196, 147], 'sawtooth');
      setLives(lives - 1);
    }
  };

  const handleContinue = () => {
    if (!question) return;
    advanceAfterAnswer(selected === question.correctIndex, lives);
  };

  const handleDoorContinue = () => {
    if (doorStageIdx >= CEU_STAGES.length - 1) {
      setScreen('throne');
      playTone([262, 330, 392, 523, 659]);
      speak(THRONE_VOICE_TEXT);
      return;
    }
    startStage(doorStageIdx + 1);
  };

  const resetJourney = () => {
    setProgress({ unlockedStage: 0, completedStages: [], score: 0 });
    setScreen('intro');
  };

  const particles = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => ({
        id: i,
        left: `${(i * 37 + 11) % 100}%`,
        delay: `${((i * 13) % 60) / 10}s`,
        duration: `${6 + ((i * 7) % 50) / 10}s`,
        size: 3 + ((i * 5) % 5),
      })),
    [],
  );

  const stageStatus = (idx: number): 'completed' | 'current' | 'open' | 'locked' => {
    if (progress.completedStages.includes(CEU_STAGES[idx].id)) return 'completed';
    if (idx === progress.unlockedStage) return 'current';
    if (idx < progress.unlockedStage) return 'open';
    return 'locked';
  };

  const firstIncomplete = CEU_STAGES.findIndex(
    (s) => !progress.completedStages.includes(s.id),
  );
  const startTarget = firstIncomplete === -1 ? 0 : firstIncomplete;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-amber-500">
            <Sparkles className="h-4 w-4" /> O jogo da escada
          </p>
          <h1 className="font-display text-3xl font-bold sm:text-4xl" style={{ color: 'var(--dragao-text)' }}>
            Ir para o Céu?
          </h1>
          <p className="mt-1 max-w-xl text-sm" style={{ color: 'var(--dragao-muted)' }}>
            Sete portas, seis perguntas difíceis da Bíblia em cada uma. Abre todas e chega ao
            Trono de Deus.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-sm font-semibold text-amber-500">
            Luz: {progress.score} pts
          </span>
          <button
            type="button"
            onClick={() => {
              setSoundOn((on) => !on);
              if ('speechSynthesis' in window) window.speechSynthesis.cancel();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition hover:brightness-110"
            style={{ borderColor: 'var(--dragao-border)', color: 'var(--dragao-text)' }}
            aria-pressed={soundOn}
          >
            {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            Voz {soundOn ? 'ligada' : 'desligada'}
          </button>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[290px_1fr]">
        {/* Escada de estágios */}
        <aside
          className="rounded-3xl border p-4"
          style={{ backgroundColor: 'var(--dragao-surface)', borderColor: 'var(--dragao-border)' }}
          aria-label="Escada para o céu"
        >
          <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--dragao-muted)' }}>
            <ArrowUp className="h-4 w-4" /> A escada — do chão ao Trono
          </p>
          <ol className="space-y-2">
            {[...CEU_STAGES].reverse().map((s) => {
              const idx = CEU_STAGES.indexOf(s);
              const status = stageStatus(idx);
              const locked = status === 'locked';
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    disabled={locked || screen === 'door'}
                    onClick={() => startStage(idx)}
                    className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition ${
                      status === 'current' && screen === 'playing' && idx === stageIdx
                        ? 'border-amber-400 bg-amber-400/10 shadow-[0_0_18px_rgba(251,191,36,0.25)]'
                        : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'
                    } ${locked ? 'cursor-not-allowed opacity-45' : ''}`}
                    style={{ marginLeft: `${(CEU_STAGES.length - 1 - idx) * 10}px` }}
                  >
                    {status === 'completed' ? (
                      <DoorOpen className="h-5 w-5 shrink-0 text-emerald-500" />
                    ) : locked ? (
                      <Lock className="h-5 w-5 shrink-0" style={{ color: 'var(--dragao-muted)' }} />
                    ) : (
                      <DoorClosed className="h-5 w-5 shrink-0 text-amber-500" />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold" style={{ color: 'var(--dragao-text)' }}>
                        {idx + 1}. {s.name}
                      </span>
                      <span className="block truncate text-xs" style={{ color: 'var(--dragao-muted)' }}>
                        {s.subtitle}
                      </span>
                    </span>
                    {status === 'completed' && <Check className="ml-auto h-4 w-4 shrink-0 text-emerald-500" />}
                  </button>
                </li>
              );
            })}
            <li
              className={`flex items-center gap-3 rounded-2xl border border-amber-300/50 bg-gradient-to-r from-amber-300/15 to-transparent px-3 py-2.5 ${
                screen === 'throne' ? 'shadow-[0_0_24px_rgba(251,191,36,0.45)]' : ''
              }`}
              style={{ marginLeft: '0px' }}
            >
              <Crown className="h-5 w-5 shrink-0 text-amber-400" />
              <span>
                <span className="block text-sm font-bold text-amber-500">O TRONO DE DEUS</span>
                <span className="block text-xs" style={{ color: 'var(--dragao-muted)' }}>
                  O Céu — a última porta abre para aqui
                </span>
              </span>
            </li>
          </ol>
        </aside>

        {/* Palco principal */}
        <main className="min-w-0">
          {screen === 'intro' && (
            <section className="relative overflow-hidden rounded-3xl border border-indigo-300/20 bg-gradient-to-b from-[#0a1030] via-[#101a4d] to-[#1b2a6b] px-6 py-10 text-center text-white shadow-2xl">
              <div className="ceu-rays pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
              <div className="relative">
                <DoorOpen className="mx-auto h-14 w-14 text-amber-300" />
                <h2 className="font-display mt-4 text-3xl font-bold sm:text-4xl">Eis que estou à porta, e bato</h2>
                <p className="mx-auto mt-2 max-w-lg text-sm text-indigo-200">
                  Apocalipse 3:20 — “Se alguém ouvir a minha voz e abrir a porta, entrarei em sua
                  casa e cearei com ele.” Neste jogo, cada porta só se abre com a resposta certa.
                </p>
                <ul className="mx-auto mt-6 grid max-w-lg gap-2 text-left text-sm text-indigo-100 sm:grid-cols-2">
                  <li className="rounded-xl bg-white/5 px-3 py-2">7 estágios — 7 portas para abrir</li>
                  <li className="rounded-xl bg-white/5 px-3 py-2">6 perguntas difíceis da Bíblia por porta</li>
                  <li className="rounded-xl bg-white/5 px-3 py-2">4 opções: só uma é a certa</li>
                  <li className="rounded-xl bg-white/5 px-3 py-2">3 corações por porta — sem medo, com fé</li>
                </ul>
                <button
                  type="button"
                  onClick={() => startStage(startTarget)}
                  className="mt-8 inline-flex items-center gap-2 rounded-full bg-amber-400 px-7 py-3 text-base font-bold text-amber-950 shadow-[0_0_30px_rgba(251,191,36,0.5)] transition hover:bg-amber-300"
                >
                  <Play className="h-5 w-5" />
                  {progress.completedStages.length > 0 ? 'Continuar a subida' : 'Começar a subir'}
                </button>
                {progress.completedStages.length === CEU_STAGES.length && (
                  <button
                    type="button"
                    onClick={() => {
                      setScreen('throne');
                      speak(THRONE_VOICE_TEXT);
                    }}
                    className="ml-2 mt-4 inline-flex items-center gap-2 rounded-full border border-amber-300/60 px-5 py-3 text-sm font-semibold text-amber-200 transition hover:bg-amber-300/10"
                  >
                    <Crown className="h-4 w-4" /> Ir ao Trono
                  </button>
                )}
              </div>
            </section>
          )}

          {screen === 'playing' && question && (
            <section
              className={`rounded-3xl border border-indigo-300/20 bg-gradient-to-b from-[#0a1030] via-[#101a4d] to-[#16236b] px-5 py-6 text-white shadow-2xl sm:px-8 ${
                selected !== null && selected !== question.correctIndex ? 'ceu-shake' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-300">
                    Estágio {stageIdx + 1} de {CEU_STAGES.length} — {stage.name}
                  </p>
                  <p className="mt-1 text-xs italic text-indigo-200">{stage.verse}</p>
                </div>
                <div className="flex items-center gap-1" aria-label={`${lives} corações restantes`}>
                  {[0, 1, 2].map((i) => (
                    <Heart
                      key={i}
                      className={`h-6 w-6 ${i < lives ? 'fill-red-500 text-red-400' : 'text-indigo-400/40'}`}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2" aria-label={`Fase ${phaseIdx + 1} de 6`}>
                {stage.questions.map((_, i) => (
                  <span
                    key={i}
                    className={`h-2.5 flex-1 rounded-full ${
                      i < phaseIdx
                        ? 'bg-emerald-400'
                        : i === phaseIdx
                          ? 'bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.8)]'
                          : 'bg-white/15'
                    }`}
                  />
                ))}
                <span className="ml-2 text-xs font-semibold text-indigo-200">
                  Fase {phaseIdx + 1}/6
                </span>
              </div>

              <h2 className="font-display mt-6 text-xl font-semibold leading-snug sm:text-2xl">
                {question.question}
              </h2>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {question.options.map((option, i) => {
                  const isCorrect = i === question.correctIndex;
                  const isPicked = i === selected;
                  let cls =
                    'border-white/20 bg-white/5 hover:border-amber-300/70 hover:bg-amber-300/10';
                  if (selected !== null && isCorrect) {
                    cls = 'border-emerald-300 bg-emerald-400/25 shadow-[0_0_22px_rgba(52,211,153,0.5)]';
                  } else if (selected !== null && isPicked) {
                    cls = 'border-red-400 bg-red-500/25';
                  } else if (selected !== null) {
                    cls = 'border-white/10 bg-white/5 opacity-60';
                  }
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={selected !== null}
                      onClick={() => handleAnswer(i)}
                      className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-left text-sm font-medium transition sm:text-base ${cls}`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400/90 text-xs font-bold text-amber-950">
                        {['A', 'B', 'C', 'D'][i]}
                      </span>
                      <span>{option}</span>
                    </button>
                  );
                })}
              </div>

              {selected !== null && (
                <div className="ceu-fade-up mt-6 rounded-2xl border border-white/15 bg-white/5 px-4 py-4">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <BookOpen className="h-4 w-4 text-amber-300" />
                    {selected === question.correctIndex
                      ? 'Resposta certa! A porta range... continua aberta.'
                      : `Não foi desta vez. A certa é a ${['A', 'B', 'C', 'D'][question.correctIndex]}.`}
                    <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-medium text-amber-200">
                      📖 Palavra de Deus · {question.reference}
                    </span>
                  </p>
                  <p className="mt-1.5 text-sm text-indigo-100">{question.explanation}</p>
                  <p className="mt-1 text-[11px] italic text-indigo-300">
                    Assim, sem perceber, você vai conhecendo as Escrituras.
                  </p>
                  <button
                    type="button"
                    onClick={handleContinue}
                    className="mt-4 inline-flex items-center gap-2 rounded-full bg-amber-400 px-5 py-2.5 text-sm font-bold text-amber-950 transition hover:bg-amber-300"
                  >
                    <ArrowUp className="h-4 w-4" />
                    {selected === question.correctIndex
                      ? phaseIdx >= stage.questions.length - 1
                        ? 'Abrir esta porta'
                        : 'Continuar a subida'
                      : lives <= 0
                        ? 'Recomeçar esta porta (3 corações novos)'
                        : 'Continuar a subida'}
                  </button>
                </div>
              )}
            </section>
          )}

          {screen === 'door' && (
            <section className="rounded-3xl border border-indigo-300/20 bg-gradient-to-b from-[#0a1030] via-[#101a4d] to-[#16236b] px-6 py-10 text-center text-white shadow-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-amber-300">
                {CEU_STAGES[doorStageIdx].name}
              </p>
              <div className="relative mx-auto mt-6 h-72 w-60 sm:h-80 sm:w-72" aria-hidden="true">
                <div className="absolute inset-0 rounded-t-[10rem] bg-[radial-gradient(circle_at_50%_30%,#fff7cc_0%,#fbbf24_45%,rgba(251,191,36,0)_75%)]" />
                <div className="ceu-door-panel-l absolute inset-y-0 left-0 w-1/2 rounded-tl-[10rem] border border-amber-200/60 bg-gradient-to-b from-[#3b2f5e] to-[#241a45]" />
                <div className="ceu-door-panel-r absolute inset-y-0 right-0 w-1/2 rounded-tr-[10rem] border border-amber-200/60 bg-gradient-to-b from-[#3b2f5e] to-[#241a45]" />
                <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
                  <Sparkles className="ceu-glow-pulse h-10 w-10 text-amber-100" />
                </div>
              </div>
              <h2 className="font-display mt-6 text-2xl font-bold sm:text-3xl">
                {doorStageIdx >= CEU_STAGES.length - 1
                  ? 'A última porta se abriu!'
                  : 'A porta se abriu!'}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-indigo-200">
                {doorStageIdx >= CEU_STAGES.length - 1
                  ? 'Diante de ti, o Trono. Aproxima-te com reverência.'
                  : `Completaste as 6 fases. ${CEU_STAGES[doorStageIdx + 1].name} espera por ti, mais acima.`}
              </p>
              <button
                type="button"
                onClick={handleDoorContinue}
                className="mt-7 inline-flex items-center gap-2 rounded-full bg-amber-400 px-7 py-3 text-base font-bold text-amber-950 shadow-[0_0_30px_rgba(251,191,36,0.5)] transition hover:bg-amber-300"
              >
                {doorStageIdx >= CEU_STAGES.length - 1 ? (
                  <>
                    <Crown className="h-5 w-5" /> Ir ao Trono de Deus
                  </>
                ) : (
                  <>
                    <ArrowUp className="h-5 w-5" /> Subir ao próximo degrau
                  </>
                )}
              </button>
            </section>
          )}

          {screen === 'throne' && (
            <section className="relative overflow-hidden rounded-3xl border border-amber-200/40 bg-[radial-gradient(circle_at_50%_0%,#fffbe8_0%,#fde68a_28%,#92400e_68%,#1c0a00_100%)] px-6 py-12 text-center text-white shadow-[0_0_80px_rgba(251,191,36,0.45)]">
              <div className="ceu-rays pointer-events-none absolute -inset-[60%] opacity-70" aria-hidden="true" />
              {particles.map((p) => (
                <span
                  key={p.id}
                  className="ceu-particle pointer-events-none absolute bottom-0 rounded-full bg-amber-100"
                  style={{
                    left: p.left,
                    width: p.size,
                    height: p.size,
                    animationDelay: p.delay,
                    animationDuration: p.duration,
                  }}
                  aria-hidden="true"
                />
              ))}
              <div className="relative">
                <Crown className="ceu-glow-pulse mx-auto h-28 w-28 text-amber-200 drop-shadow-[0_0_35px_rgba(251,191,36,0.95)] sm:h-36 sm:w-36" />
                <p className="mt-4 text-xs font-bold uppercase tracking-[0.4em] text-amber-100">
                  Apocalipse 4–5 · Mateus 25:34
                </p>
                <h2 className="font-display mt-2 text-4xl font-bold text-white drop-shadow-[0_0_25px_rgba(255,220,120,0.9)] sm:text-5xl">
                  O TRONO DE DEUS
                </h2>
                <blockquote className="mx-auto mt-6 max-w-2xl rounded-3xl border border-white/30 bg-black/25 px-6 py-5 text-base leading-relaxed backdrop-blur-sm sm:text-lg">
                  “Vinde, benditos de meu Pai, herdai o reino que vos está preparado desde a
                  fundação do mundo. E Deus limpará de teus olhos toda a lágrima; e não haverá
                  mais morte, nem pranto, nem clamor, nem dor.”
                  <span className="mt-2 block text-xs font-semibold uppercase tracking-widest text-amber-100">
                    Mt 25:34 · Ap 21:4
                  </span>
                </blockquote>
                <p className="mx-auto mt-5 max-w-xl text-sm text-amber-50/95">
                  Subiste as sete portas e respondeste às quarenta e duas perguntas. Luz total:{' '}
                  <strong>{progress.score} pontos</strong>. A voz que ouviste na subida fala agora
                  contigo — ouve outra vez, se quiseres.
                </p>
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => speak(THRONE_VOICE_TEXT)}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-amber-900 shadow-[0_0_25px_rgba(255,255,255,0.6)] transition hover:bg-amber-50"
                  >
                    <Volume2 className="h-4 w-4" /> Ouvir a Voz outra vez
                  </button>
                  <button
                    type="button"
                    onClick={() => startStage(0)}
                    className="inline-flex items-center gap-2 rounded-full border border-white/60 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                  >
                    <RotateCcw className="h-4 w-4" /> Jogar a escada outra vez
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('intro')}
                    className="inline-flex items-center gap-2 rounded-full border border-white/40 px-6 py-3 text-sm font-semibold text-white/90 transition hover:bg-white/10"
                  >
                    Voltar ao início
                  </button>
                </div>
                <button
                  type="button"
                  onClick={resetJourney}
                  className="mt-4 text-xs font-medium text-amber-100/70 underline-offset-4 hover:underline"
                >
                  Recomeçar o jogo do zero (limpa o progresso)
                </button>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
