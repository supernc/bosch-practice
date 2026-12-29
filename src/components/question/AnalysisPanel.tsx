import { related } from '../../services/finder';
import { CheckCircle, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Question } from '../../types';
import { findUnit, references } from '../../data/units';
import Badge from '../common/Badge';

interface AnalysisPanelProps {
  question: Question;
  correctAnswer: string[];
  userAnswer: string[];
  isCorrect: boolean;
  referenceOnly: boolean;
  analysis: string;
  tags: string[];
  wikiUrl?: string;
}

export default function AnalysisPanel({
  question,
  correctAnswer,
  userAnswer,
  isCorrect,
  referenceOnly,
  analysis,
  tags,
  wikiUrl,
}: AnalysisPanelProps) {
  const unit = findUnit(question.unit);
  const relatedCount = related(question).length;
  const missed = correctAnswer.filter((k) => !userAnswer.includes(k));
  const extra = userAnswer.filter((k) => !correctAnswer.includes(k));
  return (
    <div
      data-feedback=""
      className="scroll-mt-20 mb-5 rounded-xl bg-bg-card/50 border border-white/5 overflow-hidden animate-slide-up"
    >
      {/* Result banner */}
      <div
        className={`flex flex-wrap items-center gap-2 px-4 py-2.5 ${
          isCorrect ? 'bg-success/10 border-b border-success/10' : 'bg-danger/10 border-b border-danger/10'
        }`}
      >
        {referenceOnly ? null : isCorrect ? (
          <CheckCircle size={16} className="text-success" />
        ) : (
          <XCircle size={16} className="text-danger" />
        )}
        <span className={`text-sm font-medium ${isCorrect ? 'text-success' : 'text-danger'}`}>
          {referenceOnly ? '答案回顾' : isCorrect ? '回答正确' : '回答错误'}
        </span>
        <span className="text-xs text-text-secondary ml-auto">
          正确答案：<span className="text-text-primary font-medium">{correctAnswer.join(', ')}</span>
          {!isCorrect && !referenceOnly && (
            <>
              {'　'}你的答案：
              <span className="text-danger font-medium">
                {userAnswer.length > 0 ? userAnswer.join(', ') : '未作答'}
              </span>
            </>
          )}
        </span>
      </div>

      {/* Analysis content */}
      <div className="px-4 py-3 space-y-2">
        <div>
          <p className="text-sm font-semibold text-primary-light mb-1">
            {referenceOnly ? '解题思路' : '关键区别'}
          </p>
          <p className="text-[15px] text-text-primary leading-6 whitespace-pre-line">{analysis}</p>
        </div>

        {!referenceOnly && !isCorrect && userAnswer.length > 0 && question.type === 'multiple' && (
          <p className="text-sm">
            {extra.length > 0 && <span className="text-danger mr-3">错选 {extra.join('、')}</span>}
            {missed.length > 0 && <span className="text-warning">漏选 {missed.join('、')}</span>}
          </p>
        )}
        {unit && (
          <details className="reading-note">
            <summary>回顾 · {unit.title}</summary>
            <p className="reading-copy">{unit.trap}</p>
            <Link className="inline-flex text-sm my-1 text-primary-light" to={'/embodied?unit=' + unit.id}>
              打开本节讲解与实验 →
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              {unit.refs.map((key) => (
                <a
                  key={key}
                  className="text-sm text-primary-light"
                  href={references[key][1]}
                  target="_blank"
                  rel="noreferrer"
                >
                  {references[key][0]} ↗
                </a>
              ))}
            </div>
          </details>
        )}
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <Badge key={tag} variant="primary">
              {tag}
            </Badge>
          ))}
        </div>
        {wikiUrl && (
          <a href={wikiUrl} target="_blank" rel="noreferrer" className="text-sm text-primary-light">
            参考资料 ↗
          </a>
        )}
        {relatedCount > 0 && (
          <Link
            className="inline-flex items-center min-h-10 text-sm text-primary-light font-semibold"
            to={'/practice?near=' + encodeURIComponent(question.id)}
          >
            同主题再练 · {relatedCount} 题 →
          </Link>
        )}
      </div>
    </div>
  );
}
