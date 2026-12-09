import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { Activity, Check, Eye, Hash, Play, RotateCcw, Timer } from '../components/icons';
import { Button, Copy, EmptyState, Input, Notice, Row, Screen, StatTile } from '../components/ui';
import { usePao } from '../db/pao';
import { arcadeQuestion, challengeKinds, challengeNames, chapterNumbers, compatibleKey, coveredBy, evidenceVersions,
  examQuestion, memoryQuestion, personalRecords, weakNumbers, type ChallengeKind, type ChallengeResult, type TrialAnswer } from '../pao/challenges';
import { normalizeCue } from '../pao/collection';
import { sceneAnswer } from '../pao/scenes';
import { exerciseLabels, exerciseTypes, type Answer, type ExerciseType, type Question } from '../pao/training';
import { complete, fields, labels, numbers } from '../pao/types';
import { habitOptions } from '../pao/habit';
import { playFeedback } from '../components/sensory';

export default function TrialRoute() {
  const params = useLocalSearchParams<{ kind: ChallengeKind; scope?: string; type?: ExerciseType; level?: string }>();
  const [restart, setRestart] = useState(0);
  if (!challengeKinds.includes(params.kind)) return <Screen><EmptyState icon={Activity} title="Épreuve introuvable" /></Screen>;
  return <Trial key={restart} kind={params.kind} scope={params.scope ?? 'all'}
    type={params.type && exerciseTypes.slice(0, 6).includes(params.type) ? params.type : 'mixed'}
    level={Math.max(1, Math.min(10, Math.trunc(Number(params.level) || 1)))}
    restart={(level) => {
      if (level && level !== Number(params.level)) router.setParams({ level: String(level) });
      setRestart((value) => value + 1);
    }} />;
}

function Trial({ kind, scope, type, level, restart }: { kind: ChallengeKind; scope: string; type: ExerciseType | 'mixed';
  level: number; restart: (level?: number) => void }) {
  const { data, change } = usePao();
  const exam = kind === 'chapter' || kind === 'final';
  const [pool] = useState(() => (kind === 'chapter' ? chapterNumbers(scope) : scope === 'weak' ? weakNumbers(data) : numbers)
    .filter((number) => complete(data.entries[number])));
  const [version] = useState(() => evidenceVersions(data, exam && kind === 'chapter' ? chapterNumbers(scope) : pool));
  const [id] = useState(() => 'e-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [question, setQuestion] = useState<Question>();
  const [revealed, setRevealed] = useState(false);
  const [answer, setAnswer] = useState('');
  const [parts, setParts] = useState(['', '', '']);
  const [answers, setAnswers] = useState<TrialAnswer[]>([]);
  const [history, setHistory] = useState<Answer[]>([]);
  const [feedback, setFeedback] = useState<boolean>();
  const [remaining, setRemaining] = useState(60);
  const [elapsed, setElapsed] = useState(0);
  const [newRecord, setNewRecord] = useState(false);
  const lock = useRef(false);
  const end = useRef(false);
  const began = useRef(0);
  const shown = useRef(0);
  const recalled = useRef<number | undefined>(undefined);
  const memoryMs = useRef(0);
  const rules = compatibleKey(kind, scope, pool, type, kind === 'memory' ? level : 1, version);
  const sectionSize = 12;

  function choose(recent = answers, past = history) {
    const familiarType = kind === 'perfect' && type === 'mixed' && recent.length < 3 ? 'forward-person' : type;
    const next = kind === 'memory' ? memoryQuestion(data, pool, level)
      : kind === 'chapter' || kind === 'final' ? examQuestion(data, kind, scope, pool, recent, id)
      : arcadeQuestion(data, pool, familiarType, past);
    setQuestion(next);
    setRevealed(false);
    setAnswer('');
    setParts(['', '', '']);
    setFeedback(undefined);
    shown.current = Date.now();
    recalled.current = undefined;
    memoryMs.current = 0;
    lock.current = false;
  }

  function store(events: TrialAnswer[], duration: number) {
    if (!events.length) return;
    const result: ChallengeResult = { id, kind, at: new Date().toISOString(), scope, rules, ms: duration, answers: events };
    const previousBest = personalRecords(data.challenges ?? []).find((item) => item.rules === rules);
    const best = personalRecords([...(data.challenges ?? []).filter((item) => item.id !== id), result]).find((item) => item.rules === rules);
    change((current) => ({ ...current, challenges: [...(current.challenges ?? []).filter((item) => item.id !== id), result] }));
    if (!exam && best?.id === id && previousBest?.id !== id) {
      setNewRecord(true);
      signal('record');
    }
  }

  function signal(effect: 'success' | 'error' | 'record') {
    void playFeedback(effect, { vibration: data.preferences.training?.vibration ?? true, sound: habitOptions(data).sound }, true)
      .catch(() => console.warn('Le retour sensoriel Z99 a échoué.'));
  }

  function finish(events = answers) {
    if (end.current) return;
    const duration = kind === 'speed' ? Math.min(60000, Date.now() - began.current) : Date.now() - began.current;
    end.current = true;
    try {
      if (!exam) store(events, duration);
      setElapsed(duration);
      setFinished(true);
    } catch { end.current = false; Alert.alert('Épreuve non enregistrée', 'Réessaie sur cet écran.'); }
  }

  useEffect(() => {
    if (!started || finished || kind !== 'speed') return;
    const tick = () => {
      const ms = Math.max(0, began.current + 60000 - Date.now());
      setRemaining(Math.ceil(ms / 1000));
      if (!ms) finish();
    };
    const timer = setInterval(tick, 100);
    return () => clearInterval(timer);
  }, [started, finished, answers]);

  function grade(correct: boolean) {
    if (!question || lock.current || end.current) return;
    if (kind === 'speed' && Date.now() >= began.current + 60000) { finish(); return; }
    lock.current = true;
    const now = new Date();
    const ms = Math.min(86400000, recalled.current ?? (+now - shown.current));
    const event: TrialAnswer = { key: question.key, covered: coveredBy(question), success: correct, ms, at: now.toISOString(),
      ...(question.mode === 'sequence' ? { memoryMs: memoryMs.current } : {}) };
    const events = [...answers, event];
    const past = [...history, { question, rating: correct ? 3 as const : 1 as const, newNumbers: [], ms }];
    try { if (exam) store(events, +now - began.current); }
    catch { lock.current = false; Alert.alert('Réponse non enregistrée', 'Réessaie sur cet écran.'); return; }
    setAnswers(events);
    setHistory(past);
    if ((kind === 'perfect' && !correct) || kind === 'memory' || (exam && events.length === sectionSize)) {
      signal(correct ? 'success' : 'error');
      finish(events);
      return;
    }
    if (kind === 'speed') {
      signal(correct ? 'success' : 'error');
      choose(events, past);
    } else {
      signal(correct ? 'success' : 'error');
      setFeedback(correct);
    }
  }

  if (!started) return <Screen>
    <Copy kind="hero">{challengeNames[kind]}</Copy>
    <Notice>
      <Copy>{kind === 'speed' ? '60 secondes · rappel autoévalué' : kind === 'perfect' ? 'Première erreur · rappel autoévalué' :
        kind === 'memory' ? level * 6 + ' chiffres · correction objective' : '12 questions par séance · rappel autoévalué et combinaisons corrigées.'}</Copy>
      <Copy kind="muted">{pool.length} associations disponibles</Copy>
    </Notice>
    <Button label="Commencer" icon={Play} disabled={!pool.length || (kind === 'final' && pool.length !== 100)} onPress={() => { began.current = Date.now(); choose(); setStarted(true); }} />
  </Screen>;

  if (finished) {
    const successes = answers.filter(({ success }) => success).length;
    return <Screen>
      <Copy kind="hero">{newRecord ? 'Record personnel' : 'Bilan de l’épreuve'}</Copy>
      <Notice><Row>
        <StatTile label="Réussites" value={successes + ' / ' + answers.length} icon={Check} tone="success" />
        <StatTile label="Durée" value={(elapsed / 1000).toFixed(1) + ' s'} icon={Timer} />
      </Row>
      {kind === 'memory' && <Copy>Suite attendue · {question?.answer}</Copy>}
      {!!answers.length && <Copy kind="muted">{Math.round(successes * 100 / answers.length)} % · {(answers.reduce((sum, item) => sum + item.ms, 0) / answers.length / 1000).toFixed(1)} s/réponse</Copy>}
      {kind === 'memory' && answers[0]?.memoryMs !== undefined && <Copy kind="muted">{(answers[0].memoryMs / 1000).toFixed(1)} s de mémorisation</Copy>}
      {exam && question && <Copy kind="muted">Dernière correction · {question.answer}</Copy>}
      </Notice>
      <Button label={exam ? 'Autre séance' : 'Recommencer'} icon={RotateCcw} onPress={() => restart()} />
      {kind === 'memory' && successes > 0 && level < 10 && <Button label="Augmenter la longueur" variant="secondary" onPress={() => restart(level + 1)} />}
      {exam && pool.length > 0 && <Button label="Entraînement ciblé" variant="plain" onPress={() =>
        router.push({ pathname: '/entrainement', params: { target: pool.join(',') } })} />}
    </Screen>;
  }

  if (!question) return <Screen><EmptyState icon={Activity} title="Aucune question avec ces paramètres" detail="Essaie un autre type de rappel ou complète des associations." />
    <Button label="Revenir" onPress={() => router.back()} /></Screen>;
  const active = question.mode === 'direct' || question.mode === 'inverse';
  const memorize = question.mode === 'sequence' && !revealed;
  const title = question.mode === 'sequence' && revealed ? 'Restitue la suite' : question.prompt;
  return <Screen>
    <Row style={{ justifyContent: 'space-between' }}>
      <Copy kind="muted">{kind === 'speed' ? remaining + ' s' : exam ? (answers.length + Number(feedback === undefined)) + ' / ' + sectionSize : answers.length + ' réponses'}</Copy>
      <Copy kind="muted">{exerciseLabels[question.type]}{active ? ' · autoévalué' : ''}</Copy>
    </Row>
    <Notice><Copy kind="hero">{title}</Copy>
      {(active && revealed || feedback !== undefined) && <Copy kind="heading" tone={feedback === false ? 'error' : 'success'}>{question.answer}</Copy>}
    </Notice>
    {feedback !== undefined ? <Button label="Continuer" onPress={() => choose()} />
      : active ? revealed ? <Row>
        <Button label="Réussi" icon={Check} onPress={() => grade(true)} />
        <Button label="À revoir" variant="secondary" onPress={() => grade(false)} />
      </Row> : <Button label="Révéler" icon={Eye} onPress={() => { recalled.current = Date.now() - shown.current; setRevealed(true); }} />
      : memorize ? <Button label="Masquer et restituer" icon={Eye} onPress={() => {
        memoryMs.current = Math.min(86400000, Date.now() - shown.current); shown.current = Date.now(); setRevealed(true);
      }} /> : question.mode === 'encode' ? <>
        {fields.map((field, index) => <Input key={field} label={labels[field]} value={parts[index]} maxLength={120}
          onChangeText={(text) => setParts((current) => current.map((item, position) => position === index ? text : item))} />)}
        <Button label="Vérifier" disabled={parts.some((part) => !part.trim())}
          onPress={() => grade(parts.every((part, index) => normalizeCue(part) === normalizeCue(question.scene![index])))} />
      </> : <>
        <Input label="Suite numérique" keyboardType="number-pad" value={answer} maxLength={100} onChangeText={setAnswer} />
        <Button label="Vérifier" icon={Hash} disabled={!sceneAnswer(answer)} onPress={() => grade(sceneAnswer(answer) === question.answer)} />
      </>}
    <Button label="Terminer la séance" variant="plain" onPress={() => finish()} />
  </Screen>;
}
