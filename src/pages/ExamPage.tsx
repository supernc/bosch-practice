import { useState, useEffect } from 'react';
import { getAllQuestions, getRawQuestions } from '../data';
import useExam from '../hooks/useExam';
import QuestionCard from '../components/question/QuestionCard';
import QuestionNav from '../components/question/QuestionNav';
import ExamToolbar from '../components/exam/ExamToolbar';
import ExamResult from '../components/exam/ExamResult';
import Button from '../components/common/Button';
import { ConfirmModal } from '../components/common/Modal';
import { FileText, Clock, Target, AlertTriangle } from 'lucide-react';
import { toggleFavorite, getFavorites, getExamHistory } from '../services/storage';
import { EXAM_DURATION_SECONDS, EXAM_QUESTION_COUNT } from '../data/exam';

export default function ExamPage() {
  const {
    state,
    examResult,
    currentQuestion,
    answeredCount,
    startExam,
    answerQuestion,
    toggleMark,
    goToQuestion,
    goNext,
    goPrev,
    submitExam,
    retryExam,
  } = useExam();

  const [showConfirm, setShowConfirm] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(getFavorites());

  const available = getAllQuestions();
  const count = Math.min(available.length, EXAM_QUESTION_COUNT);
  const [review, setReview] = useState('');
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [state.currentIndex, state.status, review]);
  const history = (state.status === 'idle' ? getExamHistory() : [])
    .slice()
    .reverse()
    .filter((r) => Array.isArray(r.questionIds) && r.questionIds.length > 0);
  const prior = history.find((r) => r.id === review);
  if (prior && state.status === 'idle') {
    const byId = new Map(getRawQuestions().map((q) => [q.id, q]));
    const list = prior.questionIds!.flatMap((id) => byId.get(id) || []);
    return (
      <div className="max-w-3xl mx-auto">
        <Button variant="outline" className="mb-4" onClick={() => setReview('')}>
          返回考试记录
        </Button>
        {list.length === prior.totalQuestions ? (
          <ExamResult
            record={prior}
            questions={list}
            onRetry={() => {
              setReview('');
              startExam();
            }}
          />
        ) : (
          <p>本卷含已停用题目，仍保留原成绩和答题记录。</p>
        )}
      </div>
    );
  }
  const handleToggleFavorite = (qId: string) => {
    toggleFavorite(qId);
    setFavorites(getFavorites());
  };

  // 考试前 - 须知页面
  if (state.status === 'idle' || state.status === 'preparing') {
    return (
      <div className="max-w-2xl mx-auto space-y-5 animate-fade-in">
        <div className="card-glow rounded-2xl bg-bg-secondary p-4 sm:p-8 text-center">
          <h1 className="text-2xl font-bold mb-2">七个领域随机自测</h1>
          <p className="text-text-secondary mb-8">
            从 {available.length} 道可见题中抽取，默认 56 道单选、11
            道多选。若隐藏题目导致某类不足，优先同题型补足，最多 67 题。
          </p>

          <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-6">
            <div className="bg-bg-card rounded-xl px-1.5 sm:px-4 py-4">
              <FileText size={20} className="text-primary-light mx-auto mb-2" />
              <div className="text-lg font-bold text-text-primary">{count} 题</div>
              <div className="text-xs text-text-secondary">本次题量</div>
            </div>
            <div className="bg-bg-card rounded-xl px-1.5 sm:px-4 py-4">
              <Clock size={20} className="text-primary-cyan mx-auto mb-2" />
              <div className="text-lg font-bold text-text-primary">{EXAM_DURATION_SECONDS / 60} 分钟</div>
              <div className="text-xs text-text-secondary">考试时长</div>
            </div>
            <div className="bg-bg-card rounded-xl px-1.5 sm:px-4 py-4">
              <Target size={20} className="text-success mx-auto mb-2" />
              <div className="text-lg font-bold text-text-primary">70 分</div>
              <div className="text-xs text-text-secondary">及格线</div>
            </div>
          </div>

          <div className="bg-bg-card rounded-xl px-1.5 sm:px-4 py-4 mb-8 text-left">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle size={16} className="text-warning" />
              <span className="text-sm font-semibold text-warning">考试须知</span>
            </div>
            <ul className="space-y-2 text-sm text-text-secondary">
              <li>• 考试中不显示正确答案，交卷后统一批改</li>
              <li>• 可以标记不确定的题目，稍后回来检查</li>
              <li>• 满分 100 分，按本卷题量均分。多选只选对部分且没有错选可得该题一半分数。</li>
              <li>• 超时将自动交卷</li>
              <li>• 刷新页面不会丢失答题进度</li>
            </ul>
          </div>

          <Button variant="primary" size="lg" onClick={startExam} disabled={!count} className="w-full">
            {count ? '开始自测' : '请先到数据管理恢复题目'}
          </Button>
        </div>
        {history.length > 0 && (
          <section className="panel">
            <h2 className="section-title">历次模考</h2>
            <p className="text-sm text-text-secondary mt-2">
              点开记录可按题号复盘，更新过的题目按当前题面展示，原成绩不变。
            </p>
            {history.map((r) => (
              <button className="list-row" key={r.id} onClick={() => setReview(r.id)}>
                <span>
                  {new Date(r.startTime).toLocaleString('zh-CN')}
                  <small>
                    {r.correctCount}/{r.totalQuestions} 题正确
                  </small>
                </span>
                <span>{r.score} 分 · 复盘 →</span>
              </button>
            ))}
          </section>
        )}
      </div>
    );
  }

  // 考试结束 - 结果页面
  if (state.status === 'submitted' && examResult) {
    return <ExamResult record={examResult} questions={state.questions} onRetry={retryExam} />;
  }

  // 考试进行中
  if (!currentQuestion) return null;

  const answeredMap: Record<number, boolean> = {};
  state.questions.forEach((q, i) => {
    answeredMap[i] = !!(state.answers[q.id] && state.answers[q.id].length > 0);
  });

  return (
    <div className="animate-fade-in">
      <ExamToolbar
        currentIndex={state.currentIndex}
        total={state.questions.length}
        answeredCount={answeredCount}
        deadline={(state.startTime ?? Date.now()) + EXAM_DURATION_SECONDS * 1000}
        isMarked={state.markedQuestions.has(state.currentIndex)}
        onPrev={goPrev}
        onNext={goNext}
        onMark={toggleMark}
        onSubmit={() => setShowConfirm(true)}
        onTimeUp={() => {
          setShowConfirm(false);
          submitExam();
        }}
      />

      <div className="max-w-4xl mx-auto mt-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_200px] gap-4 lg:gap-6">
        <QuestionCard
          question={currentQuestion}
          index={state.currentIndex}
          total={state.questions.length}
          userAnswer={state.answers[currentQuestion.id] || []}
          onAnswer={answerQuestion}
          showResult={false}
          isFavorited={favorites.has(currentQuestion.id)}
          onToggleFavorite={handleToggleFavorite}
          mode="exam"
        />

        <div className="card-glow rounded-xl bg-bg-secondary p-4 h-fit lg:sticky lg:top-40">
          <h2 className="text-sm font-semibold text-text-secondary mb-3">答题卡</h2>
          <QuestionNav
            total={state.questions.length}
            currentIndex={state.currentIndex}
            answeredMap={answeredMap}
            markedSet={state.markedQuestions}
            onNavigate={goToQuestion}
            compact
          />
          <div className="mt-3 pt-3 border-t border-white/5 flex items-center gap-3 text-xs text-text-muted">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-primary/15" /> 已答
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-warning/20" /> 标记
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-bg-card" /> 未答
            </span>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={() => {
          setShowConfirm(false);
          submitExam();
        }}
        title="确认交卷"
        message={`你已完成 ${answeredCount}/${state.questions.length} 题。${answeredCount < state.questions.length ? `还有 ${state.questions.length - answeredCount} 题未作答。` : ''} 确定要交卷吗？`}
        confirmText="确认交卷"
        variant="primary"
      />
    </div>
  );
}
