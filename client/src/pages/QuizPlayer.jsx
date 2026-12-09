import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Clock, 
  ChevronRight, 
  ChevronLeft, 
  Loader2, 
  AlertCircle, 
  Target,
  Lightbulb,
  CheckCircle2,
  FileCheck
} from 'lucide-react';
import axios from 'axios';

function QuizPlayer() {
  const { quizId } = useParams();
  const navigate = useNavigate();
  
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [revealedHints, setRevealedHints] = useState({});
  
  const [timeLeft, setTimeLeft] = useState(0); 
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [error, setError] = useState('');

  // Standard Mode State
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);

  // Adaptive Mode State
  const [adaptiveSeq, setAdaptiveSeq] = useState([]);
  const [consecutiveCorrect, setConsecutiveCorrect] = useState(0);
  const [consecutiveIncorrect, setConsecutiveIncorrect] = useState(0);
  const [currentDifficulty, setCurrentDifficulty] = useState('Medium');
  
  const targetCount = 5;

  useEffect(() => {
    const fetchQuiz = async () => {
      try {
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const res = await axios.get(`${apiUrl}/quizzes/${quizId}`);
        setQuiz(res.data);
        
        if (res.data.isAdaptive) {
          setTimeLeft(targetCount * 60);
          const firstQ = res.data.questions.find(q => q.difficulty === 'Medium') || res.data.questions[0];
          setAdaptiveSeq([firstQ]);
        } else {
          setTimeLeft(res.data.questions.length * 60);
        }
      } catch (err) {
        console.error(err);
        setError('Failed to load quiz. It may not exist or has expired.');
      }
    };
    fetchQuiz();
  }, [quizId]);

  useEffect(() => {
    if (timeLeft <= 0 && quiz && !isSubmitting) {
      handleSubmit(); 
      return;
    }
    if (quiz && !isSubmitting) {
      const timerId = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
      return () => clearInterval(timerId);
    }
  }, [timeLeft, quiz, isSubmitting]);

  const handleOptionSelect = (questionId, option) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: option
    }));
  };

  const handleNext = async () => {
    if (!quiz) return;

    if (!quiz.isAdaptive) {
      setCurrentQuestionIdx(prev => prev + 1);
      return;
    }

    // Adaptive Mode Next
    const currentQ = adaptiveSeq[currentQuestionIdx];
    const qKey = currentQ.id || currentQ._id;
    const selectedOption = answers[qKey];

    if (currentQuestionIdx < adaptiveSeq.length - 1) {
      setCurrentQuestionIdx(prev => prev + 1);
      return;
    }

    if (adaptiveSeq.length >= targetCount) {
      if (currentQuestionIdx < targetCount - 1) {
        setCurrentQuestionIdx(prev => prev + 1);
      }
      return;
    }

    setIsNavigating(true);
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const answeredQuestionIds = adaptiveSeq.map(q => q.id || q._id);

      const res = await axios.post(`${apiUrl}/quizzes/${quizId}/check`, {
        questionId: qKey,
        selectedOption: selectedOption || currentQ.options[0],
        consecutiveCorrect,
        consecutiveIncorrect,
        currentDifficulty,
        answeredQuestionIds
      });

      setConsecutiveCorrect(res.data.consecutiveCorrect);
      setConsecutiveIncorrect(res.data.consecutiveIncorrect);
      setCurrentDifficulty(res.data.nextDifficulty);

      let nextQ = res.data.nextQuestion;
      if (!nextQ) {
        const pool = quiz.questions;
        const usedIds = new Set(adaptiveSeq.map(q => q.id || q._id));
        nextQ = pool.find(q => !usedIds.has(q.id || q._id) && q.difficulty === res.data.nextDifficulty) ||
                pool.find(q => !usedIds.has(q.id || q._id));
      }

      if (nextQ) {
        setAdaptiveSeq(prev => [...prev, nextQ]);
        setCurrentQuestionIdx(prev => prev + 1);
      } else {
        handleSubmit();
      }
    } catch (err) {
      console.error(err);
      if (currentQuestionIdx < targetCount - 1) {
        setCurrentQuestionIdx(prev => prev + 1);
      }
    } finally {
      setIsNavigating(false);
    }
  };

  const handlePrev = () => {
    if (currentQuestionIdx > 0) {
      setCurrentQuestionIdx(prev => prev - 1);
    }
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      
      const relevantQuestions = quiz.isAdaptive ? adaptiveSeq : quiz.questions;
      const formattedAnswers = relevantQuestions.map(q => {
        const qKey = q.id || q._id;
        return {
          questionId: q.id,
          selectedOption: answers[qKey] || 'Skipped'
        };
      });

      const initialSeconds = quiz.isAdaptive ? targetCount * 60 : quiz.questions.length * 60;
      const timeTaken = Math.max(1, initialSeconds - timeLeft);

      const res = await axios.post(`${apiUrl}/quizzes/${quizId}/submit`, {
        answers: formattedAnswers,
        timeTaken
      });

      navigate('/result', { 
        state: { 
          resultData: res.data, 
          userAnswers: answers 
        } 
      });
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Failed to submit quiz. Please try again.');
      setIsSubmitting(false);
    }
  };

  if (error) {
    return (
      <div className="max-w-md mx-auto mt-16 p-8 bg-surface border border-border rounded-2xl text-center shadow-sm fade-in">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
        <h2 className="text-[18px] font-bold text-text-primary mb-1">Exam Interrupted</h2>
        <p className="text-[14px] text-text-secondary mb-6 leading-relaxed">{error}</p>
        <button 
          onClick={() => navigate('/')} 
          className="px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-[14px] font-semibold transition-colors"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="flex flex-col justify-center items-center min-h-[50vh] text-text-secondary fade-in">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600 mb-3" />
        <p className="text-[14px] font-medium">Entering testing environment...</p>
      </div>
    );
  }

  const isAdaptiveMode = Boolean(quiz.isAdaptive);
  const questionsList = isAdaptiveMode ? adaptiveSeq : quiz.questions;
  const currentQ = questionsList[currentQuestionIdx];
  const totalQuestionsCount = isAdaptiveMode ? targetCount : quiz.questions.length;
  const isLastQuestion = isAdaptiveMode ? adaptiveSeq.length >= targetCount && currentQuestionIdx === targetCount - 1 : currentQuestionIdx === quiz.questions.length - 1;

  if (!currentQ) {
    return (
      <div className="flex justify-center items-center min-h-[40vh] text-text-secondary">
        <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading question...
      </div>
    );
  }

  const qKey = currentQ.id || currentQ._id;
  const selectedOption = answers[qKey];
  const answeredCount = Object.keys(answers).length;

  const formatTime = (sec) => {
    const safeSec = Math.max(0, sec);
    const m = Math.floor(safeSec / 60);
    const s = safeSec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-16 fade-in">
      
      {/* 1. Header Bar: Title, Mode, Question index, & Countdown Timer */}
      <div className="bg-surface border border-border rounded-2xl shadow-sm p-4 sm:p-5 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            {isAdaptiveMode ? (
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 flex items-center gap-1">
                <Target className="w-3 h-3" /> Adaptive
              </span>
            ) : (
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-text-secondary border border-border">
                {quiz.difficulty}
              </span>
            )}
            <span className="text-[12px] font-semibold text-text-secondary">
              Question {currentQuestionIdx + 1} of {totalQuestionsCount}
            </span>
          </div>
          <h1 className="text-[16px] sm:text-[18px] font-bold text-text-primary tracking-tight truncate">
            {quiz.title}
          </h1>
        </div>

        {/* Timer Badge */}
        <div className={`flex items-center gap-2 font-mono text-[14px] font-bold px-3.5 py-1.5 rounded-xl border flex-shrink-0 ${
          timeLeft < 60 
            ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 animate-pulse' 
            : 'text-text-primary bg-gray-50 dark:bg-gray-800/80 border-border'
        }`}>
          <Clock className="w-4 h-4 text-primary-600 dark:text-primary-400" />
          <span>{formatTime(timeLeft)}</span>
        </div>
      </div>

      {/* 2. Progress Tracker */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-text-secondary">
          <span>Progress</span>
          <span>{answeredCount} of {totalQuestionsCount} Answered</span>
        </div>
        <div className="w-full bg-gray-100 dark:bg-gray-800 h-2 rounded-full overflow-hidden">
          <div 
            className="bg-primary-600 h-full transition-all duration-300 ease-out"
            style={{ width: `${((currentQuestionIdx + 1) / totalQuestionsCount) * 100}%` }}
          />
        </div>
      </div>

      {/* 3. Question Card with Neutral, Distraction-Free Options */}
      <div className="bg-surface border border-border rounded-2xl p-6 sm:p-8 shadow-sm fade-in space-y-6">
        
        {/* Topic Tag & Optional Hint */}
        <div className="flex items-center justify-between gap-2 border-b border-border pb-4">
          <div className="flex items-center gap-2">
            {currentQ.topic && (
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary px-2.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 border border-border">
                {currentQ.topic}
              </span>
            )}
            {isAdaptiveMode && currentQ.difficulty && (
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800">
                {currentQ.difficulty}
              </span>
            )}
          </div>

          {currentQ.hint && !revealedHints[qKey] && (
            <button 
              type="button"
              onClick={() => setRevealedHints(prev => ({ ...prev, [qKey]: true }))}
              className="text-[12px] font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800 px-3 py-1 rounded-lg transition-colors flex items-center gap-1.5"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
              <span>Request Hint</span>
            </button>
          )}
        </div>

        {/* Revealed Hint (Does not reveal answer) */}
        {currentQ.hint && revealedHints[qKey] && (
          <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/80 text-[13px] text-amber-900 dark:text-amber-200 flex items-start gap-2.5 fade-in">
            <Lightbulb className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block mb-0.5">Hint:</span>
              <span>{currentQ.hint}</span>
            </div>
          </div>
        )}

        {/* Question Statement */}
        <h2 className="text-[18px] sm:text-[20px] font-bold text-text-primary leading-relaxed tracking-tight">
          {currentQ.question}
        </h2>

        {/* 4 Neutral Answer Choices (Strictly withhold correctness indicators) */}
        <div className="space-y-3 pt-2">
          {currentQ.options.map((option, idx) => {
            const isSelected = selectedOption === option;
            const letter = String.fromCharCode(65 + idx);

            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleOptionSelect(qKey, option)}
                disabled={isSubmitting}
                className={`w-full p-4 rounded-xl border text-left transition-all flex items-start gap-3.5 select-none focus:outline-none focus:ring-2 focus:ring-primary-500/20 ${
                  isSelected
                    ? 'border-primary-600 bg-primary-50/60 dark:bg-primary-950/30 ring-1 ring-primary-600 text-text-primary'
                    : 'border-border bg-surface hover:bg-gray-50/70 dark:hover:bg-gray-800/40 text-text-primary'
                }`}
              >
                <div className={`w-6 h-6 rounded-lg flex items-center justify-center font-bold text-[12px] flex-shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-800 border border-border text-text-secondary'
                }`}>
                  {letter}
                </div>
                <span className="text-[14px] leading-relaxed pt-0.5 font-medium">
                  {option}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Bottom Navigation Controls */}
      <div className="flex items-center justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={handlePrev}
          disabled={currentQuestionIdx === 0 || isSubmitting || isNavigating}
          className="px-4 py-2.5 rounded-xl border border-border bg-surface hover:bg-gray-50 dark:hover:bg-gray-800 text-text-secondary hover:text-text-primary text-[14px] font-semibold transition-colors disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1.5 shadow-xs"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Previous</span>
        </button>

        <div className="flex items-center gap-3">
          {!isLastQuestion ? (
            <button
              type="button"
              onClick={handleNext}
              disabled={isSubmitting || isNavigating}
              className="px-6 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-[14px] font-semibold transition-colors flex items-center gap-1.5 shadow-sm focus:outline-none disabled:opacity-60"
            >
              {isNavigating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Adapting...</span>
                </>
              ) : (
                <>
                  <span>Next Question</span>
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[14px] font-semibold transition-colors flex items-center gap-2 shadow-sm focus:outline-none disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Submitting Exam...</span>
                </>
              ) : (
                <>
                  <FileCheck className="w-4 h-4" />
                  <span>Finish & Submit</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default QuizPlayer;
