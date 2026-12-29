import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FlaskConical,
  Search,
} from 'lucide-react';
import { findUnit, references, Unit, units } from '../data/units';
import { getAnswerRecords, getField, setField } from '../services/storage';
import { currentStats, drillPath, lessonPath, unitPool } from '../services/training';
import { recentRound } from '../services/practiceSession';
import Experiment from '../components/Experiment';
import RobotBench from '../components/RobotBench';
import Button from '../components/common/Button';
import ProgressBar from '../components/common/ProgressBar';
import useStats from '../hooks/useStats';

function Lesson({ unit, lab }: { unit: Unit; lab: boolean }) {
  const index = units.indexOf(unit);
  const prev = units[index - 1],
    next = units[index + 1];
  const pool = unitPool(unit);
  const [done, mark] = useState(() => getField('completedUnits').includes(unit.id));
  const [note, setNote] = useState(() => getField('unitNotes')[unit.id] || '');
  const [error, setError] = useState('');
  useEffect(() => {
    if (getField('lastUnit') !== unit.id) setField('lastUnit', unit.id);
    if (lab) {
      const frame = requestAnimationFrame(() =>
        document.getElementById('experiment')?.scrollIntoView({ block: 'start' }),
      );
      return () => cancelAnimationFrame(frame);
    }
  }, [unit.id, lab]);
  function complete() {
    const known = new Set(getField('completedUnits'));
    if (done) known.delete(unit.id);
    else known.add(unit.id);
    setField('completedUnits', [...known]);
    mark(!done);
  }
  function write(value: string) {
    setNote(value);
    const notes = getField('unitNotes');
    if (value.trim()) notes[unit.id] = value;
    else delete notes[unit.id];
    try {
      setField('unitNotes', notes);
      setError('');
    } catch {
      setError('本机存储空间不足，本次笔记未保存。');
    }
  }
  return (
    <div className="lesson-page">
      <div className="flex flex-wrap justify-between gap-3 text-sm text-text-secondary items-center mb-5">
        <Link to="/embodied" className="inline-flex gap-2 items-center hover:text-primary-light">
          <ArrowLeft size={17} />
          学习路线
        </Link>
        <span>
          第 {index + 1} / {units.length} 课
        </span>
      </div>
      <header className="lesson-title">
        <h1>{unit.title}</h1>
        <p>{unit.goal}</p>
        <div className="lesson-jumps">
          <button onClick={() => document.getElementById('experiment')?.scrollIntoView({ block: 'start' })}>
            <FlaskConical size={16} />
            动手实验
          </button>
          {pool.questions.length > 0 && (
            <Link to={drillPath(unit.id, true)}>
              入门练习 <ArrowRight size={15} />
            </Link>
          )}
          <button onClick={() => document.getElementById('mark-lesson')?.focus()}>学习进度</button>
        </div>
      </header>
      <div className="lesson-grid">
        <article className="lesson-explain">
          <p className="story">{unit.story}</p>
          <ol>
            {unit.steps.map(([title, text], i) => (
              <li key={title}>
                <span aria-hidden="true">0{i + 1}</span>
                <div>
                  <h2>{title}</h2>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="pitfall">
            <h2>容易混淆的地方</h2>
            <p>{unit.trap}</p>
          </div>
        </article>
        <div className="lab-area">
          <Experiment unit={unit.id} />
          <section className="panel practice-box">
            <div className="section-head">
              <h2>检验这一课</h2>
              <span className="text-text-secondary text-sm">{pool.questions.length} 题可练</span>
            </div>
            <p className="text-sm text-text-secondary leading-6 my-3">{unit.field}</p>
            {pool.questions.length ? (
              <div className="flex flex-wrap gap-4 items-center">
                <Link className="primary-link" to={drillPath(unit.id, true)}>
                  先练 {pool.starter.length} 题 <ArrowRight size={16} />
                </Link>
                <Link className="text-primary-light text-sm" to={drillPath(unit.id)}>
                  练本课全部题
                </Link>
              </div>
            ) : (
              <Link className="text-primary-light" to="/data">
                本课题目已隐藏，前往恢复
              </Link>
            )}
          </section>
        </div>
        <div className="lesson-extra">
          <details className="lesson-fold">
            <summary>术语速查 · {unit.terms.length} 个</summary>
            <dl>
              {unit.terms.map(([term, meaning]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{meaning}</dd>
                </div>
              ))}
            </dl>
          </details>
          <details className="lesson-fold">
            <summary>参考资料</summary>
            {unit.refs.map((key) => (
              <a className="list-row" href={references[key][1]} key={key} target="_blank" rel="noreferrer">
                {references[key][0]}
                <ExternalLink size={16} />
              </a>
            ))}
          </details>
          <details className="lesson-fold">
            <summary>我的单元笔记{note ? ' · 已记录' : ''}</summary>
            <textarea
              maxLength={12000}
              aria-label="单元笔记"
              value={note}
              onChange={(e) => write(e.target.value)}
              placeholder="用自己的话写下如何排查这个问题"
              className="w-full rounded-lg border border-white/10 bg-bg-secondary p-3 min-h-28"
            />
            <p role="status" className="text-sm text-text-secondary my-2">
              {error || '输入时自动保存在本机'}
            </p>
          </details>
        </div>
      </div>
      <footer className="lesson-footer">
        {prev ? <Link to={lessonPath(prev.id)}>← 上一课</Link> : <Link to="/embodied">全部课程</Link>}
        <Button id="mark-lesson" variant="outline" aria-pressed={done} onClick={complete}>
          {done && <Check size={16} />}
          {done ? '已学完' : '标记学完'}
        </Button>
        {next ? <Link to={lessonPath(next.id)}>下一课 →</Link> : <Link to="/practical">实操验证 →</Link>}
      </footer>
    </div>
  );
}

export function Journey({ overview = false }: { overview?: boolean }) {
  const completed = getField('completedUnits');
  const recent = recentRound();
  const inProgress = recent && /[?&](unit=|chapter=4|set=labs)/.test(recent.path) ? recent : null;
  const last = findUnit(getField('lastUnit'));
  const next = last && !completed.includes(last.id) ? last : units.find((u) => !completed.includes(u.id));
  const stats = currentStats(getAnswerRecords());
  const tried = stats.reduce((n, s) => n + s.tried, 0);
  const n = stats.reduce((n, s) => n + s.count, 0);
  return (
    <section className="journey">
      <div>
        <p className="eyebrow">具身智能 · 8 个单元 · {n} 道练习</p>
        <h1>{overview ? '从一次抓取学懂具身智能' : '让机器人把杯子放进托盘'}</h1>
        <p className="text-text-secondary leading-7">
          {inProgress
            ? `上次在练「${inProgress.title}」，已完成 ${inProgress.done} / ${inProgress.count} 题。`
            : next
              ? '沿着同一个任务，从看见杯子、选择动作到现场验收。每课先看一个例子，再动手调参数、做三道题。'
              : '八课都已读完，换一组场景，检验能否独立判断。'}
        </p>
        <div className="hero-links">
          <Link className="primary-link" to={inProgress?.path || (next ? lessonPath(next.id) : '/practical')}>
            {inProgress
              ? '继续上次练习'
              : next
                ? last || completed.length
                  ? '继续学习'
                  : '从第一课开始'
                : '做实操题'}
            <ArrowRight size={17} />
          </Link>
          {overview ? (
            <Link className="inline-flex gap-2 items-center" to="/embodied">
              <BookOpen size={16} />
              查看学习路线
            </Link>
          ) : (
            <Link className="inline-flex gap-2 items-center" to="/practical">
              <FlaskConical size={16} />
              全部实验
            </Link>
          )}
        </div>
        <div className="journey-progress">
          <span>已学 {completed.length} / 8 课</span>
          <span>
            已练 {tried} / {n} 题
          </span>
          <ProgressBar value={tried} max={n || 1} color="cyan" size="sm" />
        </div>
      </div>
      <RobotBench compact />
    </section>
  );
}

export default function EmbodiedPage() {
  const [params] = useSearchParams();
  const [search, set] = useState('');
  useStats();
  const active = findUnit(params.get('unit'));
  if (active) return <Lesson unit={active} lab={params.get('lab') === '1'} key={active.id} />;
  const word = search.trim().toLowerCase();
  const records = getAnswerRecords();
  const completed = getField('completedUnits');
  const results = currentStats(records).filter(({ unit }) =>
    [
      unit.title,
      unit.goal,
      unit.story,
      unit.trap,
      ...unit.terms.flat(),
      ...unit.steps.flat(),
      ...unit.refs.map((k) => references[k][0]),
    ]
      .join(' ')
      .toLowerCase()
      .includes(word),
  );
  return (
    <div className="space-y-6">
      <Journey />
      <div className="section-head">
        <h2>学习路线</h2>
        <Link to="/practice?chapter=4">
          整章练习 <ChevronRight size={16} />
        </Link>
      </div>
      <label className="search-box">
        <Search size={18} />
        <input
          aria-label="搜索具身智能课程"
          type="search"
          value={search}
          onChange={(e) => set(e.target.value)}
          placeholder="搜一个词，如 VLA、时间戳、召回率"
        />
      </label>
      {!results.length && (
        <button className="text-primary-light" onClick={() => set('')}>
          没有匹配单元，清空搜索
        </button>
      )}
      <div className="route-list">
        {results.map(({ unit, count, tried, correct }) => (
          <article key={unit.id}>
            <span className="chapter-number">
              {completed.includes(unit.id) ? (
                <CheckCircle2 size={21} aria-label="已学完" />
              ) : (
                '0' + (units.indexOf(unit) + 1)
              )}
            </span>
            <div>
              <Link to={lessonPath(unit.id)} className="text-lg font-semibold hover:text-primary-light">
                {unit.title}
              </Link>
              <p className="text-sm text-text-secondary mt-1 leading-6">{unit.goal}</p>
              {word &&
                unit.terms
                  .filter((t) => t.join(' ').toLowerCase().includes(word))
                  .map(([term, desc]) => (
                    <p key={term} className="mt-2 text-sm text-success">
                      {term} · {desc}
                    </p>
                  ))}
              <p className="text-sm mt-2 text-text-muted">
                {tried ? `已练 ${tried}/${count} · 按最近作答统计，答对 ${correct} 题` : `共 ${count} 题`}
              </p>
            </div>
            <div className="route-links">
              <Link to={lessonPath(unit.id)}>学习</Link>
              {count > 0 && <Link to={drillPath(unit.id, true)}>练习</Link>}
            </div>
          </article>
        ))}
      </div>
      <p className="text-sm text-text-secondary leading-6">
        本路线按机器人项目的学习顺序组织。练习与实验使用教学情境，数值不代表真实设备能力、产品报价或安全承诺。各单元下方可查阅技术资料。
      </p>
    </div>
  );
}
