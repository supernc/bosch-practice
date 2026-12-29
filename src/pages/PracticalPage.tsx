import { Link } from 'react-router-dom';
import { getPracticalQuestions } from '../data';
import { units } from '../data/units';
import { lessonPath } from '../services/training';
import { getAnswerRecords } from '../services/storage';
import { ArrowRight, ChevronRight } from 'lucide-react';

export default function PracticalPage() {
  const tests = getPracticalQuestions();
  const tried = new Set(getAnswerRecords().map((r) => r.questionId));
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="study-hero block">
        <div className="hero-main">
          <p className="eyebrow">具身智能 · 实操验证</p>
          <h1>用数据检验你的判断</h1>
          <p className="text-text-secondary">
            先在单元里调条件、看结果，再做多选练习。这里的数字都是教学示例，不会控制真实设备。
          </p>
          <div className="hero-links">
            {tests.length ? (
              <Link className="primary-link" to="/practice?set=labs">
                练习 {tests.length} 道实操题 <ArrowRight size={17} />
              </Link>
            ) : (
              <Link to="/data">实操题已隐藏，前往恢复</Link>
            )}
            <span>已练 {tests.filter((q) => tried.has(q.id)).length} 题</span>
          </div>
        </div>
      </div>
      <section className="panel">
        <h2 className="section-title">选择一个实验</h2>
        {units.map((u, i) => (
          <Link key={u.id} className="list-row" to={lessonPath(u.id) + '&lab=1'}>
            <span className="chapter-number">0{i + 1}</span>
            <span>
              {u.title}
              <small>{u.goal}</small>
            </span>
            <ChevronRight size={16} />
          </Link>
        ))}
      </section>
    </div>
  );
}
