import { targetRound } from './finder';
import { chapters } from '../data/chapters';
import {
  getAllQuestions,
  getQuestionsByChapter,
  getQuestionsBySubChapter,
  getPracticalQuestions,
} from '../data';
import { findUnit, units, Unit } from '../data/units';
import type { Round } from './practiceSession';

export const lessonPath = (id: string) => '/embodied?unit=' + id;
export const drillPath = (id: string, quick = false) =>
  '/practice?unit=' + id + (quick ? '&part=starter' : '');
export function unitPool(unit: Unit) {
  const questions = getQuestionsByChapter(4).filter((q) => q.unit === unit.id);
  const first = unit.starter.flatMap((id) => questions.filter((q) => q.id === id));
  const rest = questions.filter((q) => !unit.starter.includes(q.id));
  const starter = [...first, ...rest].slice(0, 3);
  return { questions, starter };
}

export function findRound(params: URLSearchParams): Round | null {
  if (params.has('near') || params.has('item')) return targetRound(params);
  const unit = findUnit(params.get('unit'));
  if (unit) {
    const pool = unitPool(unit);
    const quick = params.get('part') === 'starter';
    const next = units[units.indexOf(unit) + 1];
    return {
      path: drillPath(unit.id, quick),
      title: unit.title + (quick ? ' · 入门' : ' · 全部'),
      back: lessonPath(unit.id),
      questions: quick ? pool.starter : pool.questions,
      next: next
        ? { path: lessonPath(next.id), label: '下一课 · ' + next.title }
        : { path: '/practical', label: '进入实操验证' },
    };
  }
  if (params.get('set') === 'labs')
    return {
      path: '/practice?set=labs',
      title: '实操验证',
      questions: getPracticalQuestions(),
      back: '/practical',
      next: { path: '/embodied', label: '回顾具身智能课程' },
    };
  const ch = chapters.find((c) => c.id === Number(params.get('chapter')));
  if (!ch) return null;
  const sub = ch.subChapters.find((s) => s.id === params.get('sub'));
  const pool = sub ? getQuestionsBySubChapter(sub.id) : getQuestionsByChapter(ch.id);
  return {
    path: '/practice?chapter=' + ch.id + (sub ? '&sub=' + sub.id : ''),
    title: ch.name + (sub ? ' · ' + sub.name : ''),
    questions: pool,
    next: ch.id === 4 ? { path: '/embodied', label: '回顾具身智能' } : undefined,
  };
}

export function currentStats(records: { questionId: string; isCorrect: boolean }[]) {
  const seen = new Map(records.map((r) => [r.questionId, r.isCorrect]));
  const available = getAllQuestions();
  return units.map((u) => {
    const pool = available.filter((q) => q.unit === u.id);
    const tried = pool.filter((q) => seen.has(q.id));
    const right = tried.filter((q) => seen.get(q.id));
    return { unit: u, count: pool.length, tried: tried.length, correct: right.length };
  });
}
