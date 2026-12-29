import { persistent, tabStore } from './browserStore';
import { AnswerRecord, ExamRecord, StorageData } from '../types';
import { rawQuestions } from '../data/bank';
import { findUnit } from '../data/units';
import { localDateKey } from './date';

export const DATA_CHANGED_EVENT = 'bosch-data-changed';
export const STORAGE_KEY = 'bosch-practice-data';
const byId = new Map(rawQuestions.map((q) => [q.id, q]));
const known = (id: string) => byId.has(id);
const unique = <T>(items: T[]) => [...new Set(items)];
const empty = (): StorageData => ({
  version: 2,
  answerRecords: [],
  wrongQuestions: [],
  favorites: [],
  examHistory: [],
  dailyStats: {},
  completedUnits: [],
  notes: {},
  unitNotes: {},
  deletedQuestions: [],
  lastStudyDate: '',
  streakDays: 0,
});
const isObject = (t: unknown): t is Record<string, unknown> =>
  !!t && typeof t === 'object' && !Array.isArray(t);
function validAnswer(record: AnswerRecord) {
  const item = byId.get(record?.questionId);
  return (
    !!item &&
    Number.isFinite(record.timestamp) &&
    Number.isFinite(new Date(record.timestamp).getTime()) &&
    typeof record.isCorrect === 'boolean' &&
    ['random', 'practice', 'exam'].includes(record.mode) &&
    Array.isArray(record.userAnswer) &&
    record.userAnswer.length > 0 &&
    record.userAnswer.every((k) => item.options.some((o) => o.label === k))
  );
}
function validExam(e: ExamRecord) {
  if (
    !e ||
    typeof e.id !== 'string' ||
    !Number.isFinite(e.startTime) ||
    !Number.isFinite(e.endTime) ||
    !Number.isFinite(e.score) ||
    !Number.isSafeInteger(e.totalQuestions) ||
    e.totalQuestions < 1 ||
    !Number.isSafeInteger(e.correctCount) ||
    !isObject(e.answers) ||
    !isObject(e.chapterScores)
  )
    return false;
  const ids = e.questionIds || Object.keys(e.answers);
  return (
    Array.isArray(ids) &&
    !!ids.length &&
    ids.every(known) &&
    (!e.questionIds ||
      (e.questionIds.length === e.totalQuestions && unique(e.questionIds).length === e.totalQuestions)) &&
    Object.entries(e.answers).every(
      ([id, a]) =>
        known(id) && Array.isArray(a) && a.every((k) => byId.get(id)!.options.some((o) => o.label === k)),
    )
  );
}
function addDay(d: StorageData, r: AnswerRecord) {
  const key = localDateKey(new Date(r.timestamp));
  const day = (d.dailyStats[key] ??= { answered: 0, correct: 0 });
  day.answered++;
  if (r.isCorrect) day.correct++;
}
function streak(d: StorageData) {
  const dates = Object.keys(d.dailyStats)
    .filter((k) => d.dailyStats[k].answered)
    .sort();
  d.lastStudyDate = dates[dates.length - 1] || '';
  let count = 0;
  if (d.lastStudyDate) {
    const cursor = new Date(d.lastStudyDate + 'T12:00:00');
    while (d.dailyStats[localDateKey(cursor)]?.answered) {
      count++;
      cursor.setDate(cursor.getDate() - 1);
    }
  }
  d.streakDays = count;
}
function compact(d: StorageData) {
  const visible = (id: string) => known(id) && !d.deletedQuestions.includes(id);
  d.wrongQuestions = unique(d.wrongQuestions.filter(visible));
  d.favorites = unique(d.favorites.filter(visible));
  d.answerRecords = [...new Map(d.answerRecords.map((r) => [r.questionId + '_' + r.timestamp, r])).values()]
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-5000);
  d.examHistory = [...new Map(d.examHistory.map((e) => [e.id, e])).values()].sort(
    (a, b) => a.startTime - b.startTime,
  );
  streak(d);
  return d;
}

function parseBackup(raw: unknown, shared = false): StorageData {
  if (!isObject(raw)) throw Error('数据格式不完整');
  const app = isObject(raw._meta) ? raw._meta.app : undefined;
  if (app && app !== 'bosch-practice' && app !== 'tccp-practice') throw Error('这份备份来自其他学习站');
  const source = isObject(raw.data) ? raw.data : raw;
  const legacy = shared || app === 'tccp-practice';
  const d = empty();
  function reject() {
    throw Error('题号或记录格式不正确，未改变本机数据');
  }
  const strings = (list: unknown, valid: (id: string) => boolean) => {
    if (!Array.isArray(list)) throw Error('备份缺少所需的列表');
    if (!legacy && list.some((id) => typeof id !== 'string' || !valid(id))) reject();
    return unique(list.filter((id) => typeof id === 'string' && valid(id)) as string[]);
  };
  const notes = (value: unknown, valid: (id: string) => boolean) => {
    if (!isObject(value)) throw Error('笔记应为按编号存储的文本');
    const entries = Object.entries(value);
    if (!legacy && entries.some(([id, n]) => !valid(id) || typeof n !== 'string')) reject();
    return Object.fromEntries(entries.filter(([id, n]) => valid(id) && typeof n === 'string')) as Record<
      string,
      string
    >;
  };
  if (!Array.isArray(source.answerRecords) || !Array.isArray(source.examHistory ?? []))
    throw Error('答题记录不完整');
  d.wrongQuestions = strings(source.wrongQuestions, known);
  d.favorites = strings(source.favorites, known);
  d.deletedQuestions = strings(raw.deletedQuestions ?? source.deletedQuestions ?? [], known);
  d.notes = notes(raw.notes ?? source.notes ?? {}, known);
  const records = source.answerRecords as AnswerRecord[];
  const exams = (source.examHistory || []) as ExamRecord[];
  if (!legacy && (!records.every(validAnswer) || !exams.every(validExam))) reject();
  d.answerRecords = records.filter(validAnswer);
  d.examHistory = exams.filter(validExam);
  if (!legacy) {
    d.completedUnits = strings(source.completedUnits ?? [], (id) => !!findUnit(id));
    d.unitNotes = notes(source.unitNotes ?? {}, (id) => !!findUnit(id));
    if (typeof source.lastUnit === 'string' && findUnit(source.lastUnit)) d.lastUnit = source.lastUnit;
    if (typeof source.autoAdvanceOnCorrect === 'boolean')
      d.autoAdvanceOnCorrect = source.autoAdvanceOnCorrect;
    if (
      typeof source.dailyGoal === 'number' &&
      Number.isInteger(source.dailyGoal) &&
      source.dailyGoal >= 5 &&
      source.dailyGoal <= 100
    )
      d.dailyGoal = source.dailyGoal;
  }
  // Legacy daily totals used the same key as the architect site. Reconstruct only our accepted answers.
  if (!legacy && source.dailyStats !== undefined) {
    if (!isObject(source.dailyStats)) throw Error('每日统计格式不正确');
    for (const [key, entry] of Object.entries(source.dailyStats)) {
      const row = entry as { answered: number; correct: number };
      if (
        !/^\d{4}-\d\d-\d\d$/.test(key) ||
        !row ||
        !Number.isSafeInteger(row.correct) ||
        !Number.isSafeInteger(row.answered) ||
        row.correct < 0 ||
        row.answered < row.correct
      )
        reject();
      d.dailyStats[key] = { answered: row.answered, correct: row.correct };
    }
  }
  compact(d);
  if (!Object.keys(d.dailyStats).length) d.answerRecords.forEach((r) => addDay(d, r));
  if (
    legacy &&
    !shared &&
    ![
      d.answerRecords,
      d.wrongQuestions,
      d.favorites,
      d.examHistory,
      d.deletedQuestions,
      Object.keys(d.notes),
    ].some((s) => s.length)
  )
    throw Error('未找到可识别的博世题号，未合并其他站点的记录');
  streak(d);
  return d;
}

function readLegacy(key: string, fallback: unknown) {
  try {
    return JSON.parse(persistent.getItem(key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
function getData(): StorageData {
  const raw = persistent.getItem(STORAGE_KEY);
  if (raw !== null) {
    try {
      const d = JSON.parse(raw);
      if (
        !d ||
        ![
          d.answerRecords,
          d.examHistory,
          d.completedUnits,
          d.deletedQuestions,
          d.favorites,
          d.wrongQuestions,
        ].every(Array.isArray) ||
        !isObject(d.notes) ||
        !isObject(d.unitNotes) ||
        !isObject(d.dailyStats) ||
        d.answerRecords.some((r: AnswerRecord) => !r || !Number.isFinite(r.timestamp)) ||
        d.examHistory.some((e: ExamRecord) => !e || !e.answers || !Number.isFinite(e.startTime))
      )
        throw Error();
      return d;
    } catch {
      persistent.damaged(STORAGE_KEY);
      return empty();
    }
  }
  // The former keys may belong to other apps on the same origin. Never modify them.
  const old = readLegacy('tccp-practice-data', {});
  const legacy = empty();
  if (isObject(old)) {
    for (const k of ['answerRecords', 'examHistory', 'wrongQuestions', 'favorites'] as const) {
      if (Array.isArray(old[k])) Object.assign(legacy, { [k]: old[k] });
    }
  }
  const notes = readLegacy('tccp-question-notes', {});
  const deleted = readLegacy('bosch-deleted-questions', []);
  const d = parseBackup(
    {
      data: legacy,
      notes: isObject(notes) ? notes : {},
      deletedQuestions: Array.isArray(deleted) ? deleted : [],
    },
    true,
  );
  persistent.setItem(STORAGE_KEY, JSON.stringify(d));
  return d;
}
function setData(d: StorageData) {
  persistent.setItem(STORAGE_KEY, JSON.stringify(d));
  window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
}
export function getField<K extends keyof StorageData>(key: K): StorageData[K] {
  return getData()[key];
}
export function setField<K extends keyof StorageData>(key: K, value: StorageData[K]) {
  const d = getData();
  d[key] = value;
  setData(d);
}
export const getNotes = () => getField('notes');
export const getNote = (id: string) => getNotes()[id] || '';
export function saveNote(id: string, note: string) {
  if (!known(id)) return;
  const notes = getNotes();
  if (note.trim()) notes[id] = note;
  else delete notes[id];
  setField('notes', notes);
}
export const getWrongQuestions = () => new Set(getField('wrongQuestions'));
export const getFavorites = () => new Set(getField('favorites'));
export function removeWrongQuestion(id: string) {
  setField(
    'wrongQuestions',
    getField('wrongQuestions').filter((k) => k !== id),
  );
}
export function toggleFavorite(id: string) {
  const fav = getFavorites();
  if (fav.has(id)) fav.delete(id);
  else if (known(id) && !getDeletedQuestions().has(id)) fav.add(id);
  setField('favorites', [...fav]);
  return fav.has(id);
}
export const getAnswerRecords = () => getField('answerRecords');
export const getExamHistory = () => getField('examHistory');
function append(d: StorageData, records: AnswerRecord[]) {
  const mistakes = new Set(d.wrongQuestions);
  for (const r of records) {
    if (!validAnswer(r) || d.deletedQuestions.includes(r.questionId)) continue;
    addDay(d, r);
    if (!r.isCorrect) mistakes.add(r.questionId);
    d.answerRecords.push(r);
  }
  d.wrongQuestions = [...mistakes];
  d.answerRecords = d.answerRecords.slice(-5000);
  streak(d);
}
export function recordAnswerResult(r: AnswerRecord) {
  const d = getData();
  append(d, [r]);
  setData(d);
}
export function saveExamRecord(exam: ExamRecord, records: AnswerRecord[]) {
  const d = getData();
  if (d.examHistory.some((e) => e.id === exam.id)) return;
  d.examHistory.push(exam);
  append(d, records);
  setData(d);
}
export const getDeletedQuestions = () => new Set(getField('deletedQuestions'));
export function deleteQuestion(id: string) {
  if (!known(id)) return;
  const d = getData();
  d.deletedQuestions = unique([...d.deletedQuestions, id]);
  setData(compact(d));
}
export function restoreQuestion(id: string) {
  setField(
    'deletedQuestions',
    getField('deletedQuestions').filter((k) => k !== id),
  );
}
export function restoreAllQuestions() {
  setField('deletedQuestions', []);
}
function clearSessions() {
  persistent.removeItem('bosch-study-rounds');
  tabStore.removeItem('bosch-random-session');
  tabStore.removeItem('bosch-exam-state');
}
export function clearAllData() {
  clearSessions();
  // The empty record prevents a future reload from importing the old shared keys a second time.
  setData(empty());
}
export function exportData() {
  const d = getData();
  return JSON.stringify(
    { _meta: { app: 'bosch-practice', version: 2, exportTime: new Date().toISOString() }, data: d },
    null,
    2,
  );
}
export function downloadData() {
  const url = URL.createObjectURL(new Blob([exportData()], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'bosch-backup-' + localDateKey() + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
type CountKey = 'answerRecords' | 'wrongQuestions' | 'favorites' | 'examHistory' | 'dailyStats';
export interface ImportResult {
  success: boolean;
  message: string;
  stats?: Record<CountKey, { before: number; imported: number; after: number }>;
}
function sizes(d: StorageData) {
  return {
    answerRecords: d.answerRecords.length,
    wrongQuestions: d.wrongQuestions.length,
    favorites: d.favorites.length,
    examHistory: d.examHistory.length,
    dailyStats: Object.keys(d.dailyStats).length,
  };
}
export function importData(json: string, mode: 'merge' | 'overwrite' = 'merge'): ImportResult {
  try {
    const incoming = parseBackup(JSON.parse(json));
    const current = getData(),
      before = sizes(current),
      imported = sizes(incoming);
    let out = incoming;
    if (mode === 'merge') {
      out = compact({
        ...incoming,
        ...current,
        notes: { ...incoming.notes, ...current.notes },
        unitNotes: { ...incoming.unitNotes, ...current.unitNotes },
        completedUnits: unique([...current.completedUnits, ...incoming.completedUnits]),
        answerRecords: [...incoming.answerRecords, ...current.answerRecords],
        examHistory: [...incoming.examHistory, ...current.examHistory],
        deletedQuestions: unique([...current.deletedQuestions, ...incoming.deletedQuestions]),
        favorites: unique([...current.favorites, ...incoming.favorites]),
        wrongQuestions: unique([...current.wrongQuestions, ...incoming.wrongQuestions]),
      });
      out.dailyStats = {};
      out.answerRecords.forEach((r) => addDay(out, r));
      for (const d of [current, incoming])
        for (const [key, row] of Object.entries(d.dailyStats)) {
          const saved = out.dailyStats[key];
          if (!saved || row.answered > saved.answered) out.dailyStats[key] = row;
        }
      streak(out);
    }
    setData(out);
    if (mode === 'overwrite') clearSessions();
    const after = sizes(out);
    const stats = {} as NonNullable<ImportResult['stats']>;
    for (const key of Object.keys(after) as CountKey[])
      stats[key] = { before: before[key], imported: imported[key], after: after[key] };
    return {
      success: true,
      message: mode === 'merge' ? '合并完成，已按题号和时间去重，保留本机同题备注。' : '已用备份恢复。',
      stats,
    };
  } catch (error) {
    return {
      success: false,
      message: error instanceof SyntaxError ? '文件格式不正确，未导入。' : String((error as Error).message),
    };
  }
}
export function getDataSummary() {
  const d = getData();
  return {
    ...sizes(d),
    notes: Object.keys(d.notes).length,
    unitNotes: Object.keys(d.unitNotes).length,
    completedUnits: d.completedUnits.length,
    lastStudyDate: d.lastStudyDate,
    streakDays: d.streakDays,
    hasSettings: d.dailyGoal !== undefined || d.autoAdvanceOnCorrect !== undefined,
  };
}
