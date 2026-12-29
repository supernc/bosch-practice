import QuestionFinder from '../components/question/QuestionFinder';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { chapters } from '../data/chapters';
import { getQuestionsByChapter, getQuestionsBySubChapter } from '../data';
import { getAnswerRecords } from '../services/storage';
import { findRound } from '../services/training';
import { recentRound } from '../services/practiceSession';
import StudyRun from '../components/question/StudyRun';

export default function PracticePage() {
  const [params] = useSearchParams();

  const round = useMemo(() => findRound(params), [params]);
  if (round) return <StudyRun round={round} key={round.path} />;
  const recent = recentRound();
  const covered = new Set(getAnswerRecords().map((r) => r.questionId));
  return (
    <div className="space-y-5">
      <QuestionFinder />
      {recent && (
        <Link className="resume-line" to={recent.path}>
          继续练习 · {recent.title}（{recent.done}/{recent.count}）<ChevronRight size={18} />
        </Link>
      )}
      <section className="panel">
        <div className="section-head">
          <h1 className="section-title">按领域选择练习</h1>
          <Link to="/embodied">具身智能学习路线 →</Link>
        </div>
        {chapters.map((c) => {
          const qs = getQuestionsByChapter(c.id);
          return (
            <div key={c.id} className="border-t border-white/10 py-4">
              <Link className="flex items-center justify-between gap-3" to={'/practice?chapter=' + c.id}>
                <strong className="text-base">{c.name}</strong>
                <span className="text-primary-light text-sm">
                  已练 {qs.filter((q) => covered.has(q.id)).length} / {qs.length} →
                </span>
              </Link>
              <p className="text-sm text-text-secondary mt-1 text-balance">{c.description}</p>
              <div className="mt-2 flex flex-wrap gap-x-5">
                {c.subChapters.map((sub) => (
                  <Link
                    key={sub.id}
                    to={'/practice?chapter=' + c.id + '&sub=' + sub.id}
                    className="text-sm text-primary-light py-2"
                  >
                    {sub.name.split('（')[0]} · {getQuestionsBySubChapter(sub.id).length} 题
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
