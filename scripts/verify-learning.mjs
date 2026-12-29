import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
process.env.TZ = 'Asia/Shanghai';
const scratch = await mkdtemp(join(tmpdir(), 'bosch-study-check-'));
class MemoryStorage {
  data = new Map();
  getItem(k) {
    return this.data.get(k) ?? null;
  }
  setItem(k, v) {
    this.data.set(k, String(v));
  }
  removeItem(k) {
    this.data.delete(k);
  }
  clear() {
    this.data.clear();
  }
}
globalThis.localStorage = new MemoryStorage();
globalThis.sessionStorage = new MemoryStorage();
globalThis.window = new EventTarget();
let n = 0;
function test(label, run) {
  localStorage.clear();
  sessionStorage.clear();
  run();
  console.log('PASS', label);
  n++;
}
try {
  const file = join(scratch, 'checks.cjs');
  await build({
    stdin: {
      loader: 'jsx',
      resolveDir: process.cwd(),
      contents: `
      export * from './src/services/storage';
      export * from './src/services/studyService';
      export * from './src/services/statsService';
      export * from './src/services/examService';
      export * from './src/services/practiceSession';
      export * from './src/services/date';
      export * from './src/services/labs';
      export * from './src/services/training'; export * from './src/services/finder'; export * from './src/services/browserStore';
      export * from './src/data';
      export * from './src/data/units';
      import {renderToStaticMarkup} from 'react-dom/server';
      import {StaticRouter} from 'react-router-dom/server';
      import QuestionCard from './src/components/question/QuestionCard';
      export const render=(q,show)=>renderToStaticMarkup(
        <StaticRouter location="/practice"><QuestionCard question={q} showResult={show}
          userAnswer={[]} index={0} total={1} onAnswer={()=>{}}/></StaticRouter>);
    `,
    },
    bundle: true,
    format: 'cjs',
    platform: 'node',
    jsx: 'automatic',
    outfile: file,
  });
  const s = createRequire(import.meta.url)(file);
  const qs = s.getRawQuestions(),
    chapter = qs.filter((q) => q.chapter === 4);
  const first = chapter[0];
  const time = Date.parse('2026-12-10T00:10:00+08:00');
  const answer = (id = '401', isCorrect = true, timestamp = time) => ({
    questionId: id,
    timestamp,
    isCorrect,
    userAnswer: [isCorrect ? 'A' : 'B'],
    mode: 'practice',
  });
  test('716 个唯一题号，具身智能 116 题和 16 道实操题，其他六域题号和答案不变', () => {
    assert.equal(qs.length, 716);
    assert.equal(chapter.length, 116);
    assert.equal(s.getPracticalQuestions().length, 16);
    assert.equal(new Set(qs.map((q) => q.id)).size, qs.length);
    const old = qs
      .filter((q) => q.chapter !== 4)
      .map((q) => q.id + ':' + q.subChapter + ':' + q.answer.join(''))
      .sort()
      .join('\n');
    assert.equal(
      createHash('sha256').update(old).digest('hex'),
      'c441136d8bb8651ae566ddb7cef5d2c9d3f3084e27a064b8cf1c7623874ef9e1',
    );
    for (const q of qs) {
      assert.ok(q.options.length > q.answer.length || q.chapter !== 4);
      assert.equal(q.type, q.answer.length === 1 ? 'single' : 'multiple');
      assert.ok(
        q.answer.every((k) => q.options.some((o) => o.label === k)),
        q.id,
      );
    }
  });
  test('八单元均可从课程到入门三题、完整练习与实操验证，无跨单元串题', () => {
    assert.equal(s.units.length, 8);
    const used = new Set();
    for (const u of s.units) {
      assert.ok(u.refs.every((id) => s.references[id][1].startsWith('https://')));
      assert.equal(u.terms.length, 4);
      assert.equal(u.steps.length, 3);
      const starter = s.findRound(new URLSearchParams('unit=' + u.id + '&part=starter'));
      assert.deepEqual(
        starter.questions.map((q) => q.id),
        u.starter,
      );
      assert.ok(starter.questions.every((q) => q.unit === u.id));
      assert.equal(starter.questions.filter((q) => q.type === 'multiple').length, 1);
      const pool = s.unitPool(u).questions;
      pool.forEach((q) => used.add(q.id));
      assert.equal(pool.filter((q) => q.kind === 'practical').length, 2);
    }
    assert.equal(used.size, 116);
    assert.equal(s.findRound(new URLSearchParams('unit=invalid')), null);
  });
  test('116 题均先隐藏解析，提交后显示每个选择的依据与单元关联', () => {
    for (const q of chapter) {
      const a = s.render(q, false),
        b = s.render(q, true);
      assert.ok(!a.includes('正确答案') && !a.includes(q.analysis), q.id);
      assert.ok(b.includes(q.analysis) && b.includes('unit=' + q.unit), q.id);
      for (const o of q.options) {
        assert.ok(o.reason && !a.includes(o.reason) && b.includes(o.reason), q.id);
      }
    }
  });
  test('单选题不能靠极端长度或固定字母作答', () => {
    const single = chapter.filter((q) => q.type === 'single');
    assert.equal(single.length, 96);
    for (const extreme of [Math.max, Math.min]) {
      const hits = single.filter((q) => {
        const sizes = q.options.map((o) => Array.from(o.text).length);
        const len = extreme(...sizes);
        return (
          sizes.filter((n) => n === len).length === 1 && q.options[sizes.indexOf(len)].label === q.answer[0]
        );
      });
      assert.ok(hits.length >= 8 && hits.length <= 31);
    }
    for (const a of 'ABCD') assert.ok(Math.abs(single.filter((q) => q.answer.includes(a)).length - 24) <= 3);
  });
  test('全部单选多选的换序显示、解释与原始判分相同', () => {
    for (const q of chapter)
      for (let mask = 0; mask < 2 ** q.options.length; mask++) {
        const a = q.options.filter((o, i) => mask & (1 << i)).map((o) => o.label);
        const v = s.displayQuestion(q, a, 234);
        assert.deepEqual(v.toOriginal(v.answers), a);
        assert.equal(
          s.isAnswerCorrect(v.answers, v.question.answer, q.type),
          s.isAnswerCorrect(a, q.answer, q.type),
        );
        for (const o of v.question.options)
          assert.equal(o.reason, q.options.find((p) => p.text === o.text).reason);
      }
  });
  test('混合旧数据只保留本站题号，保留架构师原始数据，不把未答计为错题', () => {
    const other = answer('ch1-arch-001', false);
    const legacy = JSON.stringify({
      answerRecords: [other, answer(), { ...answer('402'), userAnswer: [] }],
      wrongQuestions: [other.questionId, '403'],
      favorites: ['s401', other.questionId],
      dailyStats: { '2026-12-10': { answered: 92, correct: 23 } },
    });
    const notes = JSON.stringify({ 401: '蓝杯', 'ch1-arch-001': '架构师笔记' });
    localStorage.setItem('tccp-practice-data', legacy);
    localStorage.setItem('tccp-question-notes', notes);
    localStorage.setItem('bosch-deleted-questions', '["404"]');
    assert.equal(s.getAnswerRecords().length, 1);
    assert.deepEqual(s.getField('dailyStats')['2026-12-10'], { answered: 1, correct: 1 });
    assert.deepEqual([...s.getWrongQuestions()], ['403']);
    assert.deepEqual([...s.getFavorites()], ['s401']);
    assert.deepEqual(s.getNotes(), { 401: '蓝杯' });
    assert.ok(!s.getQuestionById('404'));
    s.saveNote('401', '新笔记');
    s.clearAllData();
    assert.equal(s.getAnswerRecords().length, 0);
    assert.equal(s.getNote('401'), '');
    assert.equal(localStorage.getItem('tccp-practice-data'), legacy);
    assert.equal(localStorage.getItem('tccp-question-notes'), notes);
  });
  test('无关或损坏的旧站数据不会阻断首次学习', () => {
    localStorage.setItem(
      'tccp-practice-data',
      '{"wrongQuestions":17,"answerRecords":[null],"favorites":null}',
    );
    localStorage.setItem('tccp-question-notes', '[');
    assert.equal(s.getAnswerRecords().length, 0);
    assert.equal(s.getAllQuestions().length, 716);
  });
  test('重复答错去重，纠正后保留直至手动移除，覆盖按题号计算', () => {
    s.recordAnswerResult(answer('401', false));
    s.recordAnswerResult(answer('401', false, time + 1));
    s.recordAnswerResult(answer('401', true, time + 2));
    assert.deepEqual([...s.getWrongQuestions()], ['401']);
    assert.equal(s.getStatsData().chapterStats[4].uniqueAnswered, 1);
    s.removeWrongQuestion('401');
    assert.equal(s.getWrongQuestions().size, 0);
    s.recordAnswerResult(answer('401', false, time + 3));
    assert.ok(s.getWrongQuestions().has('401'));
  });
  test('隐藏和恢复能同步更新统计、练习和收藏，历史与备注保留', () => {
    s.saveNote('401', '归属');
    s.toggleFavorite('401');
    s.recordAnswerResult(answer('401', false));
    s.deleteQuestion('401');
    assert.equal(s.getStatsData().chapterStats[4].total, 115);
    assert.equal(s.getStatsData().chapterStats[4].uniqueAnswered, 0);
    assert.equal(s.getFavorites().size + s.getWrongQuestions().size, 0);
    assert.ok(!s.unitPool(s.units[0]).starter.some((q) => q.id === '401'));
    assert.equal(s.getNote('401'), '归属');
    s.restoreQuestion('401');
    assert.equal(s.getStatsData().chapterStats[4].uniqueAnswered, 1);
  });
  test('本机日期、错题间隔和正确间隔符合规则', () => {
    assert.equal(s.localDateKey(new Date(time)), '2026-12-10');
    const day = 86400000;
    assert.deepEqual(s.buildStudyQueue([answer()], new Date(time)).due, []);
    assert.deepEqual(s.buildStudyQueue([answer()], new Date(time + day)).due, ['401']);
    assert.deepEqual(
      s.buildStudyQueue([answer(), answer('401', true, time + day)], new Date(time + 2 * day)).due,
      [],
    );
    assert.deepEqual(
      s.buildStudyQueue([answer(), answer('401', false, time + day)], new Date(time + 2 * day)).due,
      ['401'],
    );
  });
  test('单元进度、笔记、收藏、隐藏清单和答题记录可合并且幂等', () => {
    s.setField('unitNotes', { loop: '信号' });
    s.setField('completedUnits', ['loop']);
    s.saveNote('401', '已存');
    s.toggleFavorite('402');
    s.deleteQuestion('403');
    s.recordAnswerResult(answer());
    const backup = s.exportData();
    s.clearAllData();
    s.saveNote('401', '本机');
    assert.ok(s.importData(backup).success);
    assert.ok(s.importData(backup).success);
    assert.equal(s.getAnswerRecords().length, 1);
    assert.equal(s.getNote('401'), '本机');
    assert.ok(s.getDeletedQuestions().has('403') && s.getFavorites().has('402'));
    assert.deepEqual(s.getField('completedUnits'), ['loop']);
    assert.equal(s.getField('unitNotes').loop, '信号');
    assert.ok(s.importData(backup, 'overwrite').success);
    assert.equal(s.getNote('401'), '已存');
  });
  test('旧版博世备份可识别，外站及损坏备份不能覆盖本机', () => {
    s.saveNote(first.id, '不变');
    const legacy = {
      _meta: { app: 'tccp-practice' },
      data: { answerRecords: [], wrongQuestions: [], favorites: ['401'] },
      deletedQuestions: ['402'],
    };
    assert.ok(s.importData(JSON.stringify(legacy)).success);
    assert.ok(s.getDeletedQuestions().has('402'));
    const before = JSON.parse(s.exportData()).data;
    for (const invalid of [
      '{bad',
      JSON.stringify({
        ...legacy,
        data: { answerRecords: [], wrongQuestions: [], favorites: ['ch3-dr-001'] },
        deletedQuestions: [],
      }),
      JSON.stringify({ ...before, notes: { 401: 123 } }),
      JSON.stringify({ ...before, answerRecords: [null] }),
      JSON.stringify({ ...before, dailyStats: { '2026-12-12': { answered: 1, correct: 3 } } }),
    ]) {
      assert.equal(s.importData(invalid).success, false);
      assert.deepEqual(JSON.parse(s.exportData()).data, before);
    }
  });
  test('练习续做仅恢复有效题号，保留题序与未提交选择', () => {
    const lesson = s.findRound(new URLSearchParams('chapter=4'));
    const [a, b, c] = lesson.questions;
    const sess = {
      questions: [a, b, c],
      currentIndex: 1,
      submitted: [a.id],
      answers: { [a.id]: ['A'], [b.id]: ['C'] },
    };
    s.saveRandomSession(sess);
    s.saveRound(lesson, sess);
    s.deleteQuestion(a.id);
    const updated = s.findRound(new URLSearchParams('chapter=4'));
    const state = s.restoreRound(updated);
    assert.equal(state.questions[state.currentIndex].id, b.id);
    assert.deepEqual(state.submitted, []);
    assert.deepEqual(state.answers[b.id], ['C']);
    assert.deepEqual(
      s.loadRandomSession().questions.map((q) => q.id),
      [b.id, c.id],
    );
    s.clearAllData();
    assert.equal(s.recentRound(), null);
    assert.equal(s.loadRandomSession(), null);
  });
  test('100 次自测不重号，单多选数与得分正确', () => {
    for (let i = 0; i < 100; i++) {
      const paper = s.generateExam();
      assert.equal(paper.length, 67);
      assert.equal(new Set(paper.map((q) => q.id)).size, 67);
      assert.equal(paper.filter((q) => q.type === 'multiple').length, 11);
      assert.equal(
        s.calculateScore(paper, Object.fromEntries(paper.map((q) => [q.id, q.answer]))).score,
        100,
      );
    }
    const q = s.getPracticalQuestions()[0],
      wrong = q.options.find((o) => !q.answer.includes(o.label)).label;
    assert.equal(s.calculateScore([q], { [q.id]: q.answer.slice(0, 1) }).score, 50);
    assert.equal(s.calculateScore([q], { [q.id]: [q.answer[0], wrong] }).score, 0);
  });
  test('交卷只计已作答，重复交卷不增加分数或错题', () => {
    const paper = s.generateExam(),
      answers = { [paper[0].id]: paper[0].answer };
    s.submitExam(paper, answers, time);
    s.submitExam(paper, answers, time);
    assert.equal(s.getExamHistory().length, 1);
    assert.equal(s.getAnswerRecords().length, 1);
    assert.equal(s.getWrongQuestions().size, 0);
  });
  test('整章隐藏后从其他领域补足，全部隐藏时不返回旧题', () => {
    s.setField(
      'deletedQuestions',
      chapter.map((q) => q.id),
    );
    const paper = s.generateExam();
    assert.equal(paper.length, 67);
    assert.ok(paper.every((q) => q.chapter !== 4));
    s.setField(
      'deletedQuestions',
      qs.map((q) => q.id),
    );
    assert.equal(s.generateExam().length, 0);
    s.restoreAllQuestions();
    assert.equal(s.getAllQuestions().length, 716);
  });
  test('教学示意图在滑动范围内保持上下臂长度', () => {
    for (let x = 164; x <= 224; x++) {
      const j = s.elbow(x);
      assert.ok(Math.abs(Math.hypot(j.x - 52, j.y - 156) - 103) < 1e-6);
      assert.ok(Math.abs(Math.hypot(j.x - x, j.y - 107) - 90) < 1e-6);
    }
  });
  test('时间对齐与检索实验使用各自的分母', () => {
    assert.equal(s.nearestFrame(1000, 30).index, 30);
    assert.equal(s.nearestFrame(1000, 100).index, 100);
    assert.deepEqual(s.retrieval(40, 10, 80), { returned: 50, missed: 40, precision: 0.8, recall: 0.5 });
    assert.equal(s.retrieval(0, 0, 0).precision, 0);
  });
  test('等待与吞吐、仿真因素、逐班达标及产出实验边界', () => {
    assert.equal(s.batchTime(60, 40, false, false).elapsed, 100);
    assert.equal(s.batchTime(60, 40, true, true).speedup, 2.5);
    assert.equal(s.domainGap(false, false).success, 96);
    assert.equal(s.domainGap(true, true).success, 62);
    assert.equal(s.gate(8).pass, false);
    assert.ok(s.gate(8).overall > 0.9);
    assert.equal(s.gate(9).pass, true);
    assert.equal(s.outputPerHour(45, 95), 76);
    assert.equal(s.outputPerHour(36, 90), 90);
  });
  test('全库题号可直达，相关练习排除原题，超出范围的编号不打开错误题目', () => {
    for (const q of s.getAllQuestions()) {
      assert.deepEqual(
        s.searchQuestions(q.id).map((item) => item.id),
        [q.id],
      );
      const one = s.findRound(new URLSearchParams({ item: q.id }));
      assert.equal(one.questions.length, 1);
      assert.equal(one.questions[0].id, q.id);
      const nearby = s.related(q);
      assert.ok(nearby.length <= 3 && nearby.every((item) => item.id !== q.id && item.chapter === q.chapter));
      const round = s.findRound(new URLSearchParams({ near: q.id }));
      assert.deepEqual(
        round?.questions.map((item) => item.id) || [],
        nearby.map((item) => item.id),
      );
    }
    assert.equal(s.findRound(new URLSearchParams({ item: 'unknown' })), null);
    assert.deepEqual(s.searchQuestions(''), []);
  });
  test('隐藏的题不再通过搜索、相关题或旧链接出现', () => {
    s.deleteQuestion('401');
    assert.ok(!s.searchQuestions('401').some((q) => q.id === '401'));
    assert.equal(s.findRound(new URLSearchParams({ item: '401' })), null);
    assert.ok(!s.related(s.getQuestionById('402')).some((q) => q.id === '401'));
    assert.ok(s.searchQuestions('域随机化').some((q) => q.id === '426'));
  });
  console.log(n + ' regression checks passed.');
} finally {
  await rm(scratch, { recursive: true, force: true });
}
