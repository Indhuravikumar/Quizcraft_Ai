import { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate, Navigate, Link } from 'react-router-dom';
import axios from 'axios';
import { 
  CheckCircle2, 
  Clock, 
  Award, 
  ArrowLeft, 
  RefreshCw, 
  XCircle, 
  LayoutDashboard, 
  Plus, 
  ShieldCheck, 
  FileText, 
  Target, 
  BarChart2, 
  Sparkles, 
  Bot,
  AlertTriangle,
  Lightbulb,
  BookOpen,
  ArrowRight,
  Info,
  CheckCircle
} from 'lucide-react';
import AITutor from '../components/AITutor';
import AIErrorMessage from '../components/AIErrorMessage';

function QuizResult() {
  const location = useLocation();
  const navigate = useNavigate();
  const resultData = location.state?.resultData;
  const userAnswers = location.state?.userAnswers || {};

  if (!resultData) {
    return <Navigate to="/" replace />;
  }

  const { score, percentage, timeTaken, quiz, points, attemptId } = resultData;
  const [selectedQuestion, setSelectedQuestion] = useState(null);
  const [tutorInitialPrompt, setTutorInitialPrompt] = useState(null);
  const tutorRef = useRef(null);

  // Phase 19: Mistake Diagnoses & Practice states
  const [diagnoses, setDiagnoses] = useState({});
  const [loadingDiagnoses, setLoadingDiagnoses] = useState({});
  const [practiceLoading, setPracticeLoading] = useState({});
  const [practiceError, setPracticeError] = useState(null);

  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  const handleFocusQuestionInTutor = (question, promptText = null) => {
    setSelectedQuestion(question);
    if (promptText) {
      setTutorInitialPrompt(promptText);
    }
    tutorRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleDiagnoseMistake = async (q) => {
    const qKey = q.id || q._id;
    if (diagnoses[qKey] || loadingDiagnoses[qKey]) return;

    setLoadingDiagnoses(prev => ({ ...prev, [qKey]: true }));
    try {
      const res = await axios.post(`${apiUrl}/tutor/diagnose`, {
        quizId: quiz._id,
        attemptId: attemptId,
        questionId: q.id || q._id
      });
      setDiagnoses(prev => ({ ...prev, [qKey]: res.data.diagnosis }));
    } catch (err) {
      console.error('Diagnosis error:', err);
      setDiagnoses(prev => ({
        ...prev,
        [qKey]: {
          observedMistake: `Submitted answer differs from "${q.correctAnswer}".`,
          hypothesizedMisconception: 'Conceptual misunderstanding or distractor confusion.',
          conceptualExplanation: q.explanation,
          evidence: q.sourceSnippet || 'Question options and verified explanation.',
          isEvidenceSufficient: !!q.sourceSnippet,
          uncertaintyNote: err.response?.data?.error || 'Based on a single question response.'
        }
      }));
    } finally {
      setLoadingDiagnoses(prev => ({ ...prev, [qKey]: false }));
    }
  };

  const handlePracticeConcept = async (q) => {
    const qKey = q.id || q._id;
    const topic = q.topic || quiz.title;
    setPracticeLoading(prev => ({ ...prev, [qKey]: true }));
    setPracticeError(null);

    try {
      const res = await axios.post(`${apiUrl}/tutor/targeted-practice`, {
        quizId: quiz._id,
        attemptId: attemptId,
        questionId: q.id || q._id,
        topic: topic
      });

      if (res.data?.quizId) {
        navigate(`/ready/${res.data.quizId}`, {
          state: {
            isTargetedPractice: true,
            conceptTopic: topic
          }
        });
      }
    } catch (err) {
      console.error('Targeted practice error:', err);
      const errData = err.response?.data;
      if (errData && (errData.title || errData.code)) {
        setPracticeError(errData);
      } else {
        setPracticeError({
          title: 'Targeted Practice Notice',
          message: errData?.error || 'Unable to generate targeted practice questions right now.',
          actionLabel: 'Try Again',
          canRetry: true
        });
      }
    } finally {
      setPracticeLoading(prev => ({ ...prev, [qKey]: false }));
    }
  };

  const displayQuestions = quiz.isAdaptive
    ? quiz.questions.filter(q => (q.id && userAnswers[q.id] !== undefined) || (q._id && userAnswers[q._id] !== undefined))
    : quiz.questions;
  const questionsToReview = displayQuestions.length > 0 ? displayQuestions : quiz.questions;
  const totalCount = questionsToReview.length;

  const formatTime = (sec) => {
    const safeSec = Math.max(0, sec || 0);
    const m = Math.floor(safeSec / 60);
    const s = safeSec % 60;
    return `${m}m ${s}s`;
  };

  const isPassed = percentage >= 70;

  return (
    <div className="max-w-3xl mx-auto space-y-8 fade-in pb-20">
      
      {/* 1. Top Navigation Actions */}
      <div className="flex items-center justify-between gap-4">
        <Link 
          to="/"
          className="text-[13px] font-semibold text-text-secondary hover:text-text-primary flex items-center gap-2 transition-colors focus:outline-none"
        >
          <ArrowLeft className="w-4 h-4" /> 
          <span>Back to Dashboard</span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate(`/play/${quiz._id}`)}
            className="px-3.5 py-2 text-[13px] font-semibold text-text-primary bg-surface border border-border hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl flex items-center gap-2 transition-colors shadow-xs"
          >
            <RefreshCw className="w-3.5 h-3.5 text-text-secondary" />
            <span>Retake Exam</span>
          </button>
          <Link
            to="/create"
            className="px-3.5 py-2 text-[13px] font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-xl flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Quiz</span>
          </Link>
        </div>
      </div>

      {/* 2. Main Score Hero Card */}
      <div className="bg-surface border border-border rounded-2xl p-7 sm:p-10 text-center shadow-sm relative overflow-hidden">
        <div className={`absolute top-0 left-0 w-full h-1.5 ${
          isPassed 
            ? 'bg-gradient-to-r from-emerald-500 to-teal-500' 
            : 'bg-gradient-to-r from-amber-500 to-rose-500'
        }`} />
        
        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 border ${
          isPassed
            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800'
        }`}>
          <Award className="w-8 h-8" />
        </div>
        
        <h1 className="text-[26px] sm:text-[30px] font-bold text-text-primary tracking-tight mb-1">
          {isPassed ? 'Assessment Completed!' : 'Assessment Reviewed'}
        </h1>
        <p className="text-[14px] text-text-secondary max-w-md mx-auto leading-relaxed mb-8">
          Performance summary and verified answers for <strong className="text-text-primary">{quiz.title}</strong>.
        </p>

        {/* 4 Performance Indicators */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl mx-auto">
          <div className="p-4 bg-gray-50/70 dark:bg-gray-900/40 border border-border rounded-xl flex flex-col items-center justify-center">
            <span className="text-[11px] text-text-secondary font-bold uppercase tracking-wider mb-1">Score</span>
            <div className="text-[24px] font-bold text-text-primary tracking-tight leading-none">
              {score} <span className="text-[15px] font-medium text-text-secondary">/ {totalCount}</span>
            </div>
          </div>

          <div className="p-4 bg-gray-50/70 dark:bg-gray-900/40 border border-border rounded-xl flex flex-col items-center justify-center">
            <span className="text-[11px] text-text-secondary font-bold uppercase tracking-wider mb-1">Accuracy</span>
            <div className={`text-[24px] font-bold tracking-tight leading-none ${
              isPassed ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
            }`}>
              {percentage}%
            </div>
          </div>

          <div className="p-4 bg-gray-50/70 dark:bg-gray-900/40 border border-border rounded-xl flex flex-col items-center justify-center">
            <span className="text-[11px] text-text-secondary font-bold uppercase tracking-wider mb-1">Time</span>
            <div className="text-[20px] font-bold text-text-primary tracking-tight leading-none">
              {formatTime(timeTaken)}
            </div>
          </div>

          <div className="p-4 bg-gray-50/70 dark:bg-gray-900/40 border border-border rounded-xl flex flex-col items-center justify-center">
            <span className="text-[11px] text-text-secondary font-bold uppercase tracking-wider mb-1">Points</span>
            <div className="text-[20px] font-bold text-primary-600 dark:text-primary-400 tracking-tight leading-none">
              +{points || (score * 10)}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Phase 19: Learn From Your Mistakes Section */}
      {(() => {
        const incorrectQuestions = questionsToReview.filter(q => {
          const qKey = q.id || q._id;
          return userAnswers[qKey] !== q.correctAnswer;
        });

        if (incorrectQuestions.length === 0) {
          return (
            <div className="bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-6 text-center">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-2">
                <CheckCircle className="w-5 h-5" />
              </div>
              <h3 className="text-[16px] font-bold text-text-primary">Flawless Concept Mastery!</h3>
              <p className="text-[13px] text-text-secondary max-w-md mx-auto mt-1">
                You answered every question correctly on this assessment. No mistake diagnoses required!
              </p>
            </div>
          );
        }

        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-[17px] font-bold text-text-primary tracking-tight">
                    Learn From Your Mistakes
                  </h2>
                  <p className="text-[12px] text-text-secondary">
                    Analyze probable misconceptions and launch targeted practice for difficult concepts.
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-2.5 py-1 rounded-md">
                {incorrectQuestions.length} {incorrectQuestions.length === 1 ? 'Concept Gap' : 'Concept Gaps'}
              </span>
            </div>

            {practiceError && (
              <AIErrorMessage
                error={practiceError}
                onRetry={() => setPracticeError(null)}
              />
            )}

            <div className="grid grid-cols-1 gap-4">
              {incorrectQuestions.map((q, idx) => {
                const qKey = q.id || q._id;
                const diag = diagnoses[qKey];
                const isDiagLoading = loadingDiagnoses[qKey];
                const isPracticing = practiceLoading[qKey];
                const studentAns = userAnswers[qKey] || 'Skipped';

                return (
                  <div 
                    key={qKey}
                    className="bg-surface border border-border hover:border-violet-300 dark:hover:border-violet-800/80 rounded-2xl p-5 shadow-xs transition-all space-y-4"
                  >
                    {/* Header */}
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/60 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                          {q.topic || 'Targeted Topic'}
                        </span>
                        <span className="text-[12px] font-semibold text-text-secondary">
                          Question #{questionsToReview.findIndex(item => (item.id || item._id) === qKey) + 1}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handlePracticeConcept(q)}
                          disabled={isPracticing}
                          className="px-3 py-1.5 text-[12px] font-semibold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50 rounded-xl flex items-center gap-1.5 transition-colors shadow-xs"
                        >
                          {isPracticing ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Target className="w-3.5 h-3.5" />
                          )}
                          <span>Practice This Concept</span>
                        </button>
                      </div>
                    </div>

                    {/* Question summary */}
                    <div>
                      <h4 className="text-[14px] font-bold text-text-primary leading-snug">
                        "{q.question}"
                      </h4>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                        <span className="text-text-secondary">Your Answer: <strong className="text-rose-600 dark:text-rose-400 font-semibold line-through">{studentAns}</strong></span>
                        <span className="text-text-secondary">•</span>
                        <span className="text-text-secondary">Correct Solution: <strong className="text-emerald-600 dark:text-emerald-400 font-semibold">{q.correctAnswer}</strong></span>
                      </div>
                    </div>

                    {/* Diagnosis or Trigger Button */}
                    {diag ? (
                      <div className="p-4 bg-gray-50/80 dark:bg-gray-900/40 border border-border rounded-xl space-y-3 text-[13px]">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary block mb-1">
                            Likely Misconception Hypothesis
                          </span>
                          <p className="text-text-primary font-medium leading-relaxed">
                            {diag.hypothesizedMisconception}
                          </p>
                        </div>

                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary block mb-1">
                            Conceptual Clarification
                          </span>
                          <p className="text-text-secondary leading-relaxed">
                            {diag.conceptualExplanation}
                          </p>
                        </div>

                        {/* Evidence & Uncertainty Indicator */}
                        <div className="pt-2 border-t border-border/60 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5 text-text-secondary">
                            <Info className="w-3.5 h-3.5 text-violet-500" />
                            <span>
                              {diag.isEvidenceSufficient 
                                ? 'Supported by study material evidence.' 
                                : (diag.uncertaintyNote || 'Inferred hypothesis from observed answer choice.')}
                            </span>
                          </div>

                          <button
                            onClick={() => handleFocusQuestionInTutor(q, `Can you break down why I confused "${studentAns}" with "${q.correctAnswer}" in this question?`)}
                            className="font-semibold text-violet-600 dark:text-violet-400 hover:underline flex items-center gap-1"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Ask Tutor for Guidance</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between pt-1">
                        <button
                          onClick={() => handleDiagnoseMistake(q)}
                          disabled={isDiagLoading}
                          className="text-[12px] font-semibold text-violet-700 dark:text-violet-300 hover:text-violet-800 dark:hover:text-violet-200 bg-violet-50/70 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800 px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shadow-xs"
                        >
                          {isDiagLoading ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Diagnosing Misconception...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                              <span>Diagnose Misconception with AI</span>
                            </>
                          )}
                        </button>

                        <button
                          onClick={() => handleFocusQuestionInTutor(q)}
                          className="text-[12px] font-semibold text-text-secondary hover:text-text-primary transition-colors flex items-center gap-1"
                        >
                          <span>Review with Tutor</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* 4. Section Header for Detailed Question Breakdown */}
      <div className="flex items-center justify-between border-b border-border pb-4 pt-2">
        <div>
          <h2 className="text-[18px] font-bold text-text-primary tracking-tight">
            Detailed Review & Explanations
          </h2>
          <p className="text-[12px] text-text-secondary">
            Inspect correct solutions, explanation rationales, and source evidence.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[12px] font-semibold">
          <span className="text-emerald-600 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> {score} Correct
          </span>
          <span className="text-rose-600 flex items-center gap-1">
            <XCircle className="w-3.5 h-3.5" /> {totalCount - score} Incorrect
          </span>
        </div>
      </div>

      {/* 4. Question Review Cards */}
      <div className="space-y-6">
        {questionsToReview.map((q, idx) => {
          const qKey = q.id || q._id;
          const userAnswer = userAnswers[qKey];
          const isCorrect = userAnswer === q.correctAnswer;
          
          return (
            <div 
              key={q._id || q.id} 
              className="bg-surface p-6 sm:p-7 rounded-2xl border border-border shadow-sm flex flex-col gap-5"
            >
              {/* Question Header & Correctness Badge */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-800 text-text-secondary font-bold text-[12px] flex items-center justify-center flex-shrink-0">
                    {idx + 1}
                  </span>
                  {q.topic && (
                    <span className="text-[11px] font-semibold text-text-secondary px-2.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 uppercase tracking-wider">
                      {q.topic}
                    </span>
                  )}
                  {q.difficulty && (
                    <span className="text-[11px] font-semibold text-text-secondary px-2.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800">
                      {q.difficulty}
                    </span>
                  )}
                </div>

                <div className="flex-shrink-0">
                  {isCorrect ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold uppercase tracking-wider">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[11px] font-bold uppercase tracking-wider">
                      <XCircle className="w-3.5 h-3.5" /> Missed
                    </span>
                  )}
                </div>
              </div>

              {/* Question text */}
              <h3 className="text-[17px] font-bold text-text-primary leading-relaxed">
                {q.question}
              </h3>

              {/* Options breakdown */}
              <div className="space-y-2.5">
                {q.options.map((opt, optIdx) => {
                  const isCorrectOption = opt === q.correctAnswer;
                  const isSelectedOption = opt === userAnswer;
                  
                  let optionStyles = 'border-border bg-surface text-text-secondary';
                  let iconBadge = 'border-border bg-gray-100 dark:bg-gray-800 text-text-secondary';
                  let stateIcon = null;

                  if (isCorrectOption) {
                    optionStyles = 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-100 font-semibold ring-1 ring-emerald-300 dark:ring-emerald-700';
                    iconBadge = 'bg-emerald-600 text-white border-emerald-600';
                    stateIcon = <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />;
                  } else if (isSelectedOption && !isCorrectOption) {
                    optionStyles = 'border-rose-300 dark:border-rose-700 bg-rose-50/70 dark:bg-rose-950/30 text-rose-900 dark:text-rose-100 font-semibold ring-1 ring-rose-300 dark:ring-rose-700';
                    iconBadge = 'bg-rose-600 text-white border-rose-600';
                    stateIcon = <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />;
                  }

                  return (
                    <div 
                      key={optIdx} 
                      className={`p-3.5 rounded-xl border text-[14px] flex items-center justify-between transition-colors ${optionStyles}`}
                    >
                      <div className="flex gap-3 items-center">
                        <span className={`w-6 h-6 flex items-center justify-center rounded-md font-bold text-[12px] flex-shrink-0 border ${iconBadge}`}>
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span className="leading-snug">{opt}</span>
                      </div>
                      {stateIcon}
                    </div>
                  );
                })}
              </div>

              {/* Explanation & Source Evidence */}
              <div className="space-y-3 pt-2">
                <div className="p-4 bg-gray-50 dark:bg-gray-900/40 border border-border rounded-xl text-[13px] text-text-primary leading-relaxed">
                  <span className="font-bold uppercase tracking-wider text-[11px] block text-text-secondary mb-1">
                    Explanation
                  </span>
                  <span>{q.explanation}</span>
                </div>

                {q.sourceSnippet && q.sourceSnippet.trim() !== '' && (
                  <div className="p-4 bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 rounded-xl text-[13px] text-blue-900 dark:text-blue-200 leading-relaxed border-l-4 border-l-blue-500">
                    <span className="font-bold block text-blue-800 dark:text-blue-300 uppercase tracking-wider text-[11px] mb-1">
                      Source Evidence (Verified Quote)
                    </span>
                    <span className="italic">"{q.sourceSnippet}"</span>
                  </div>
                )}
                {/* Tutor Action Button */}
                <div className="pt-1 flex items-center justify-end">
                  <button
                    onClick={() => handleFocusQuestionInTutor(q)}
                    className="text-[12px] font-semibold text-violet-700 dark:text-violet-300 hover:text-violet-800 dark:hover:text-violet-200 bg-violet-50/80 dark:bg-violet-950/40 hover:bg-violet-100 dark:hover:bg-violet-900/50 border border-violet-200 dark:border-violet-800 px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shadow-xs"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                    <span>Ask AI Tutor About This Question</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 5. Context-Aware AI Personal Tutor Section */}
      <div ref={tutorRef} className="pt-4">
        <AITutor
          quizId={quiz._id}
          attemptId={attemptId}
          quiz={quiz}
          selectedQuestion={selectedQuestion}
          onSelectQuestion={setSelectedQuestion}
          userAnswer={selectedQuestion ? userAnswers[selectedQuestion.id || selectedQuestion._id] : undefined}
          initialPrompt={tutorInitialPrompt}
        />
      </div>
    </div>
  );
}

export default QuizResult;
