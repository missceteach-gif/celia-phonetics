'use client';

import { useEffect, useRef, useState } from 'react';
import words from './words.json';
import clips from './clips.json';
import phrases from './phrases.json';
import PhraseStudio from './PhraseStudio';
import { claimAudio, onOtherAudio } from './audio-utils';
import {
  originalA, pronunciationIndex, soundLessonPath,
  type SoundLesson, type SoundWord,
} from './sound-lesson';
import './single-sound.css';

const modes = [
  ['words', '01 · Word Studio', 'Escucha y descubre'],
  ['listen', '02 · Listen & Choose', 'Escucha y elige'],
  ['translation', '03 · English ↔ Español', 'Elige la traducción'],
  ['dictation', '04 · Dictation', 'Escucha y escribe'],
  ['phrases', '05 · Repeat These Phrases', 'Palabras progresivas'],
  ['review', '06 · Final Challenge', 'Repasa y consolida'],
  ['compare', '07 · Minimal Pairs', 'Compara sonidos'],
] as const;
type Mode = typeof modes[number][0];
type ASound = keyof typeof originalA;
type Feedback = { correct: boolean; message: string };

const aTitles = {
  cat: 'A corta · cat · gato',
  car: 'A larga · car · coche',
  cup: 'A central corta · cup · taza',
};
const candidateContrasts: [string, string, ASound, ASound][] = [
  ['cat', 'cut', 'cat', 'cup'], ['hat', 'hut', 'cat', 'cup'], ['cap', 'cup', 'cat', 'cup'],
  ['bag', 'bug', 'cat', 'cup'], ['pack', 'park', 'cat', 'car'], ['hat', 'heart', 'cat', 'car'],
  ['back', 'bark', 'cat', 'car'], ['duck', 'dark', 'cup', 'car'],
  ['come', 'calm', 'cup', 'car'], ['hut', 'heart', 'cup', 'car'],
];
const aCards = (Object.keys(originalA) as ASound[]).map(id => ({
  id, ipa: originalA[id], example: id.toUpperCase(),
}));
const wordAudio = clips as Record<string, string>;

function originalWord(word: string, id: ASound, es = ''): SoundWord {
  const target = id === 'cat' ? /a/i : id === 'car' ? /ar|ear|a/i : /ou|oo|o|u/i;
  return {
    word, es, ipa: originalA[id],
    mark: word.replace(target, match => '[' + match + ']'),
    src: pronunciationIndex + '/audio/pronunciation/words-v2/' + wordAudio[word.toLowerCase()],
    recorded: true,
  };
}

export const aLessons = Object.fromEntries(aCards.map(card => {
  const id = card.id;
  const lesson: SoundLesson = {
    ...card,
    description: aTitles[id],
    siblings: aCards,
    words: words.filter(word => word.sound === card.ipa && wordAudio[word.word.toLowerCase()])
      .map(word => originalWord(word.word, id, word.es)),
    phrases: phrases.filter(phrase => phrase.sound === card.ipa),
    contrasts: candidateContrasts
      .filter(([a, b, first, second]) => wordAudio[a] && wordAudio[b] && (first === id || second === id))
      .map(([a, b, first, second]) => [originalWord(a, first), originalWord(b, second)]),
    practice: pronunciationIndex + '/a1/pronunciation/worksheet-a/',
  };
  return [id, lesson];
})) as Record<ASound, SoundLesson>;

function aFromUrl(): ASound {
  const value = new URLSearchParams(location.search).get('sound');
  return aCards.find(card => card.id === value || card.ipa === value)?.id ?? 'cat';
}
function normalize(text: string) {
  return text.toLowerCase().replace(/[.,!?'’]/g, '').trim().replace(/\s+/g, ' ');
}
function marked(text: string) {
  return text.split(/(\[[^\]]+\])/).map((part, index) =>
    part.startsWith('[') ? <u key={index}>{part.slice(1, -1)}</u> : part);
}

function answerOptions(words: SoundWord[], target: SoundWord, index: number, direction: 'word' | 'es') {
  const get = (word: SoundWord) => normalize(word[direction]);
  const distinct = new Set([get(target)]);
  const alternatives: SoundWord[] = [];
  for (let i = 0; i < words.length && alternatives.length < 3; i += 1) {
    const candidate = words[(index * 3 + i) % words.length];
    const value = get(candidate);
    if (!distinct.has(value)) {
      distinct.add(value);
      alternatives.push(candidate);
    }
  }
  alternatives.splice((index * 7 + 1) % (alternatives.length + 1), 0, target);
  return alternatives;
}

export default function SingleSound({ lesson }: { lesson?: SoundLesson }) {
  const [a, setA] = useState<ASound>('cat');
  useEffect(() => {
    if (lesson) return;
    const sync = () => setA(aFromUrl());
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [lesson]);
  const current = lesson ?? aLessons[a];
  return <SoundPractice key={current.id} lesson={current} isA={!lesson}
    selectA={id => {
      history.pushState(null, '', '?sound=' + encodeURIComponent(originalA[id]));
      setA(id);
    }} />;
}

function SoundPractice({ lesson, isA, selectA }: {
  lesson: SoundLesson;
  isA: boolean;
  selectA: (id: ASound) => void;
}) {
  const [mode, setMode] = useState<Mode>('words');
  const [index, setIndex] = useState(0);
  const [tries, setTries] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>();
  const [answer, setAnswer] = useState('');
  const [heard, setHeard] = useState<Record<string, boolean>>({});
  const [practised, setPractised] = useState<string[]>([]);
  const [completed, setCompleted] = useState<Record<string, boolean>>({});
  const [ready, setReady] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [slow, setSlow] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
  const playedWord = useRef<string | null>(null);
  const playRequest = useRef(0);
  const fullTrack = useRef<HTMLAudioElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const storageKey = isA ? 'celia-ipa-' + lesson.ipa + '-v2' : 'celia-ipa-lesson-' + lesson.id;
  const soundWords = lesson.words;
  const wordQuestions = soundWords.slice(0, 14);
  const solved = feedback?.correct === true;
  const guide = soundWords.some(word => !word.recorded) || lesson.phrases.some(phrase => phrase.recorded === false) ||
    lesson.contrasts.some(pair => pair.some(word => !word.recorded));

  useEffect(() => {
    const audio = player.current;
    const full = fullTrack.current;
    const cleanAudio = audio && onOtherAudio(audio);
    const cleanFull = full && onOtherAudio(full);
    return () => { cleanAudio?.(); cleanFull?.(); };
  }, []);
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || '{}');
      setHeard(data.heard || {});
      setPractised(data.practised || []);
      setCompleted(data.completed || {});
    } catch { /* Continue without stored progress. */ }
    setReady(true);
  }, [storageKey]);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ heard, practised, completed }));
    } catch { /* Progress still works during this visit. */ }
  }, [completed, heard, practised, ready, storageKey]);

  function stop() {
    playRequest.current += 1;
    playedWord.current = null;
    claimAudio(null);
  }

  function play(word: SoundWord, countAsHeard = false) {
    const audio = player.current;
    if (!audio) return;
    stop();
    const request = playRequest.current;
    playedWord.current = countAsHeard ? word.word : null;
    setAudioError('');
    audio.src = word.src;
    audio.playbackRate = slow ? .8 : 1;
    audio.preservesPitch = true;
    claimAudio(audio);
    void audio.play().catch(error => {
      if (request === playRequest.current && error?.name !== 'AbortError') {
        setAudioError('No se ha podido reproducir el audio. Vuelve a pulsar para intentarlo.');
      }
    });
  }

  function resetAnswer() {
    setTries(0);
    setFeedback(undefined);
    setAnswer('');
  }
  function changeStep(next: Mode) {
    stop();
    setMode(next);
    setIndex(0);
    resetAnswer();
    setAudioError('');
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }
  function finish() {
    setCompleted(progress => ({ ...progress, [mode]: true }));
    const i = modes.findIndex(([id]) => id === mode);
    const next = modes[i + 1];
    if (next) changeStep(next[0]);
  }
  function nextQuestion(count: number) {
    if (index + 1 >= count) {
      finish();
      return;
    }
    stop();
    setIndex(index + 1);
    resetAnswer();
  }

  const question = wordQuestions[index];
  const translation = mode === 'translation';
  const review = mode === 'review';
  const dictation = mode === 'dictation';
  const quiz = mode === 'listen' || translation || review || dictation;
  const direction = translation ? 'es' : 'word';
  const choices = question && !dictation ? answerOptions(soundWords, question, index, direction) : [];
  const pair = lesson.contrasts[index];
  const count = quiz ? wordQuestions.length : mode === 'compare' ? lesson.contrasts.length : 0;

  function solution() {
    const phonetics = question.ipa ?? lesson.ipa;
    return '«' + question.word + '» /' + phonetics + '/ significa «' + question.es + '».';
  }
  function check() {
    if (!question || !answer.trim() || solved) return;
    if (normalize(answer) === normalize(question[direction])) {
      setFeedback({ correct: true, message: '✓ Correcto. ' + solution() });
      return;
    }
    setTries(attempts => attempts + 1);
    const chosen = choices.find(option => option[direction] === answer);
    const detail = dictation
      ? 'Escucha la vocal o consonante objetivo y vuelve a comprobar la grafía. Pista · ' + question.es + '.'
      : chosen ? '«' + chosen.word + '» significa «' + chosen.es + '». ' +
        (review ? 'Busca la palabra que corresponde al significado de la pregunta.' : 'Vuelve a escuchar la palabra de la pregunta.')
        : 'Escucha otra vez e inténtalo de nuevo.';
    setFeedback({ correct: false, message: detail });
  }

  return <section className="singleSound">
    <div className="ssTop"><a href={pronunciationIndex}>← Pronunciation · Todas las carpetas</a><span>A1 · PRONUNCIACIÓN</span></div>
    <div className="ssHero">
      <p className="ssLabel">One sound at a time · Un sonido cada vez</p>
      <h1>{lesson.example} <span>/{lesson.ipa}/</span></h1>
      <p>{lesson.description}</p>
      {lesson.cue && <p><span lang="en">{lesson.cue.en}</span> · {lesson.cue.es}</p>}
    </div>
    <nav className="ssSounds" aria-label="Sonidos de este grupo">
      {lesson.siblings.map(card => isA
        ? <button type="button" key={card.id} className={card.id === lesson.id ? 'selected' : ''}
            aria-current={card.id === lesson.id ? 'page' : undefined} onClick={() => selectA(card.id as ASound)}>
            <b>{card.example}</b><span>/{card.ipa}/</span>
          </button>
        : <a key={card.id} href={soundLessonPath(card.id)} className={card.id === lesson.id ? 'selected' : ''}
            aria-current={card.id === lesson.id ? 'page' : undefined}>
            <b>{card.example}</b><span>/{card.ipa}/</span>
          </a>)}
    </nav>
    <nav className="ssMissionNav" aria-label="Actividades">
      {modes.map(([id, title, caption]) =>
        <button type="button" key={id} className={id === mode ? 'current' : ''}
          aria-current={id === mode ? 'step' : undefined} onClick={() => changeStep(id)}>
          <b>{title}</b><small>{caption}{completed[id] ? ' · ✓' : ''}</small>
        </button>)}
    </nav>
    <div className="ssPanel">
      <div className="ssTopRow">
        <p className="ssLabel">{modes.find(([id]) => id === mode)?.[1]}</p>
        {count > 0 && <b>Reto {index + 1} / {count}</b>}
      </div>
      {mode !== 'phrases' && <label className="ssSpeed">
        <input type="checkbox" checked={slow} onChange={event => {
          const checked = event.target.checked;
          setSlow(checked);
          if (player.current) player.current.playbackRate = checked ? .8 : 1;
        }} /> Más lento (0,8×)
      </label>}
      <audio ref={player} preload="none" onEnded={() => {
        const word = playedWord.current;
        if (word) setHeard(progress => ({ ...progress, [word]: true }));
        playedWord.current = null;
      }} />
      {audioError && <p className="ssError" role="alert">{audioError}</p>}
      {mode === 'words' && <>
        <h2 ref={heading} tabIndex={-1}>Tap a word · Pulsa para escuchar</h2>
        <p>Escucha y repite. Fíjate en la grafía subrayada.</p>
        <div className="ssWordGrid">
          {soundWords.map(word => <button type="button" key={word.word} aria-label={'Escuchar ' + word.word}
            className={'ssWord ' + (heard[word.word] ? 'heard' : '')} onClick={() => play(word, true)}>
            <strong lang="en">{marked(word.mark ?? word.word)}</strong>
            <span>/{word.ipa ?? lesson.ipa}/ · {word.es}</span>
            <small>{heard[word.word] ? '✓ Escuchada' : '▶ Listen'}{!word.recorded ? ' · Voz de práctica' : ''}</small>
          </button>)}
        </div>
        <p className="ssHint" role="status">{soundWords.filter(word => heard[word.word]).length} de {soundWords.length} escuchadas.</p>
        <button className="ssPrimary" onClick={finish}>Siguiente práctica</button>
      </>}
      {quiz && question && <>
        <h2 ref={heading} tabIndex={-1}>
          {translation ? 'What does it mean? · ¿Qué significa?' :
            review ? 'Final Challenge · Reto final' :
              dictation ? 'Listen & type · Escucha y escribe' : 'Which word do you hear? · ¿Qué palabra oyes?'}
        </h2>
        {review ? <p className="ssQuestion">{question.es}</p> :
          <button type="button" className="ssPlay" onClick={() => play(question)}>
            ▶ {translation ? question.word : 'Escuchar palabra'}
          </button>}
        {dictation ? <>
          <label htmlFor="ssTyped">Escribe en inglés</label>
          <input id="ssTyped" className="ssInput" value={answer} disabled={solved}
            spellCheck={false} autoComplete="off" autoCapitalize="none" lang="en"
            onChange={event => { setAnswer(event.target.value); setFeedback(undefined); }}
            onKeyDown={event => { if (event.key === 'Enter') check(); }} />
        </> : <div className="ssChoices">
          {choices.map(option => <button key={option[direction]} type="button" disabled={solved}
            aria-pressed={answer === option[direction]} className={answer === option[direction] ? 'chosen' : ''}
            onClick={() => { setAnswer(option[direction]); setFeedback(undefined); }}>
            {option[direction]}
          </button>)}
        </div>}
        {feedback && <p className={feedback.correct ? 'ssGood' : 'ssError'} role="status">{feedback.message}</p>}
        {solved ? <button className="ssPrimary" onClick={() => nextQuestion(count)}>
          {index + 1 === count ? 'Siguiente práctica' : 'Siguiente pregunta'}
        </button> : <>
          <button className="ssPrimary" disabled={!answer.trim()} onClick={check}>Comprobar</button>
          {tries >= 2 && <button className="ssSecondary" onClick={() => {
            setAnswer(question[direction]);
            setFeedback({ correct: true, message: 'Solución · ' + solution() });
          }}>Ver respuesta</button>}
        </>}
      </>}
      {mode === 'phrases' && <>
        <h2 ref={heading} tabIndex={-1}>Repeat these phrases · Escucha y repite</h2>
        <p>Las palabras aparecen al ritmo del audio. Escucha y repite en voz alta.</p>
        {lesson.phrases.length ? <PhraseStudio customPhrases={lesson.phrases} practised={practised}
          onPractised={id => setPractised(previous => previous.includes(id) ? previous : [...previous, id])} />
          : <p>Aún no hay frases con audio para este sonido.</p>}
        <button className="ssPrimary" onClick={finish}>Final Challenge</button>
      </>}
      {mode === 'compare' && <>
        <h2 ref={heading} tabIndex={-1}>Minimal pairs & contrasts · Compara sonidos</h2>
        {pair && <>
          <p>Escucha los dos ejemplos y fíjate en el sonido subrayado.</p>
          <div className="ssWordGrid">
            {pair.map(word => <button type="button" key={word.word} className="ssWord" onClick={() => play(word)}>
              <strong lang="en">{marked(word.mark ?? word.word)}</strong>
              <span>/{word.ipa}/ · {word.es}</span>
              <small>▶ Listen{!word.recorded ? ' · Voz de práctica' : ''}</small>
            </button>)}
          </div>
          <button className="ssPrimary" onClick={() => nextQuestion(count)}>
            {index + 1 === count ? 'Terminar' : 'Siguiente contraste'}
          </button>
        </>}
        {completed.compare && <p className="ssGood" role="status">✓ Comparación terminada.</p>}
      </>}
    </div>
    <div className="ssFooter">
      {lesson.practice && <a href={lesson.practice}>Más ejercicios de la ficha original</a>}
      {lesson.source ? <details className="efHelp" onToggle={event => { if (!event.currentTarget.open) fullTrack.current?.pause(); }}>
        <summary>Pista original completa</summary>
        <audio ref={fullTrack} controls preload="none" src={lesson.source} onPlay={() => claimAudio(fullTrack.current)} />
      </details> : lesson.sourceLink && <a href={lesson.sourceLink} target="_blank" rel="noreferrer">Pista original completa</a>}
      <details className="efHelp">
        <summary>QR para abrir en el móvil</summary>
        <img src={pronunciationIndex + '/brand/pronunciation-qr/' + lesson.id + '.png'} width="144" height="144"
          loading="lazy" alt={'Código QR de ' + lesson.example + ' /' + lesson.ipa + '/'} />
      </details>
      <a href={pronunciationIndex}>Volver al índice IPA</a>
      {guide && <small>Los ejemplos con «Voz de práctica» usan una grabación de apoyo.</small>}
    </div>
  </section>;
}
