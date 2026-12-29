import { Question } from '../types';
import chapter1Data from './questions/chapter1.json';
import chapter2Data from './questions/chapter2.json';
import chapter3Data from './questions/chapter3.json';
import chapter4Data from './questions/chapter4.json';
import chapter5Data from './questions/chapter5.json';
import chapter6Data from './questions/chapter6.json';
import chapter7Data from './questions/chapter7.json';
import scenarioData from './questions/scenario.json';
import practicalData from './questions/practical.json';

// 合并所有领域题库：概念题 + 业务场景题（scenario.json，由 scripts/build_scenario_questions.py 生成）+ 实操题
export const rawQuestions: Question[] = [
  ...(chapter1Data as Question[]),
  ...(chapter2Data as Question[]),
  ...(chapter3Data as Question[]),
  ...(chapter4Data as Question[]),
  ...(chapter5Data as Question[]),
  ...(chapter6Data as Question[]),
  ...(chapter7Data as Question[]),
  ...(scenarioData as Question[]),
  ...(practicalData as Question[]),
];
