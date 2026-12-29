import { Question } from '../types';
import { getDeletedQuestions } from '../services/storage';
import { rawQuestions } from './bank';

// 是否为业务场景题
export function isScenarioQuestion(q: Question): boolean {
  return q.subChapter.startsWith('sc');
}

// 获取全部题目（已排除用户删除的题目）
export function getAllQuestions(): Question[] {
  const deleted = getDeletedQuestions();
  if (deleted.size === 0) return rawQuestions;
  return rawQuestions.filter((q) => !deleted.has(q.id));
}

// 获取包括已删除在内的全部题目（仅用于「已删除题目」恢复管理）
export function getRawQuestions(): Question[] {
  return rawQuestions;
}

// 按章节获取题目
export function getQuestionsByChapter(chapter: number): Question[] {
  return getAllQuestions().filter((q) => q.chapter === chapter);
}

// 按子章节获取题目
export function getQuestionsBySubChapter(subChapter: string): Question[] {
  return getAllQuestions().filter((q) => q.subChapter === subChapter);
}

// 按 ID 获取单题
export function getQuestionById(id: string): Question | undefined {
  return getAllQuestions().find((q) => q.id === id);
}

// 仅获取实操模拟题（场景判断 / 架构图 等）
export function getPracticalQuestions(): Question[] {
  return getAllQuestions().filter((q) => q.kind === 'practical');
}
