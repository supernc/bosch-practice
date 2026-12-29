import { Link } from 'react-router-dom';
import { CalendarCheck2, ChevronRight, Clock3, FlaskConical, RotateCcw, Shuffle } from 'lucide-react';
import { Journey } from './EmbodiedPage';
import { chapters } from '../data/chapters';
import { getAllQuestions, getPracticalQuestions } from '../data';
import { getStudyQueue } from '../services/studyService';
import { getWrongQuestions } from '../services/storage';
import { recentRound } from '../services/practiceSession';
import useStats from '../hooks/useStats';

export default function HomePage() {
  const stats = useStats(),
    queue = getStudyQueue(),
    recent = recentRound();
  const wrong = getWrongQuestions().size;
  const questions = getAllQuestions();
  return (
    <div className="space-y-5">
      <Journey overview />
      {recent && !/[?&](unit=|chapter=4|set=labs)/.test(recent.path) && (
        <Link className="resume-line" to={recent.path}>
          继续 · {recent.title}（{recent.done}/{recent.count}）<ChevronRight size={16} />
        </Link>
      )}
      <div className="grid gap-5 lg:grid-cols-[1.6fr_minmax(278px,1fr)] items-start">
        <section className="panel">
          <div className="section-head">
            <h2>七个业务领域</h2>
            <Link to="/practice">
              选子章节 <ChevronRight size={16} />
            </Link>
          </div>
          <p className="mt-2 text-sm text-text-secondary">
            已练 {queue.covered} / {questions.length} 题 · 同一题只计一次
          </p>
          <div className="chapter-grid">
            {chapters.map((c) => {
              const progress = stats.chapterStats[c.id];
              return (
                <Link to={'/practice?chapter=' + c.id} key={c.id}>
                  <span className="chapter-number">0{c.id}</span>
                  <span>
                    {c.name}
                    <small>
                      {progress.uniqueAnswered} / {progress.total} 题
                    </small>
                  </span>
                  <ChevronRight size={16} />
                </Link>
              );
            })}
          </div>
        </section>
        <section className="panel">
          <div className="section-head">
            <h2>练习与复习</h2>
            <Link to="/stats">
              学习统计 <ChevronRight size={16} />
            </Link>
          </div>
          <Link className="list-row" to="/practical">
            <FlaskConical size={18} />
            <span>具身实操</span>
            <span>{getPracticalQuestions().length} 题</span>
          </Link>
          <Link className="list-row" to="/random?source=due">
            <Clock3 size={18} />
            <span>到期复习</span>
            <span>{queue.due.length} 题</span>
          </Link>
          <Link className="list-row" to="/wrong">
            <RotateCcw size={18} />
            <span>错题本</span>
            <span>{wrong} 题</span>
          </Link>
          <Link className="list-row" to="/random">
            <Shuffle size={18} />
            <span>随机练习</span>
            <span>自选题量</span>
          </Link>
          <Link className="list-row" to="/exam">
            <CalendarCheck2 size={18} />
            <span>随机自测</span>
            <span>{Math.min(questions.length, 67)} 题</span>
          </Link>
          <p className="text-sm text-text-secondary mt-3">
            今天已做 {stats.todayStats.answered} 题，答对 {stats.todayStats.correct} 题。
          </p>
        </section>
      </div>
    </div>
  );
}
