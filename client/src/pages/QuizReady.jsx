import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { 
  Play, 
  ArrowLeft, 
  Clock, 
  FileText, 
  ShieldCheck, 
  Target, 
  BarChart2, 
  CheckCircle2, 
  AlertCircle, 
  Loader2,
  Sparkles
} from 'lucide-react';
import axios from 'axios';

function QuizReady() {
  const { quizId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [quiz, setQuiz] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Initial state passed from CreateQuiz navigation if available
  const navState = location.state || {};

  useEffect(() => {
    if (!quizId) {
      setError('No Quiz ID specified.');
      setLoading(false);
      return;
    }

    const fetchQuizDetails = async () => {
      try {
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const res = await axios.get(`${apiUrl}/quizzes/${quizId}`);
        setQuiz(res.data);
      } catch (err) {
        console.error('Failed to load quiz details', err);
        setError(err.response?.data?.error || 'Unable to load quiz details. It may have expired or is invalid.');
      } finally {
        setLoading(false);
      }
    };

    fetchQuizDetails();
  }, [quizId]);

  const handleStartTest = () => {
    if (!quizId) return;
    navigate(`/play/${quizId}`);
  };

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center h-[60vh] text-text-secondary fade-in">
        <Loader2 className="w-9 h-9 animate-spin text-primary-600 mb-4" />
        <p className="text-[14px] font-medium">Preparing your quiz...</p>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="max-w-lg mx-auto mt-16 p-8 bg-surface rounded-2xl border border-border shadow-sm text-center fade-in">
        <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 border border-red-200 flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-[18px] font-semibold text-text-primary mb-2">Quiz Not Found</h2>
        <p className="text-[14px] text-text-secondary mb-6 leading-relaxed">
          {error || 'We could not find the requested quiz. You can create a new quiz from your study materials.'}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button 
            onClick={() => navigate('/create')}
            className="w-full sm:w-auto px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-[14px] font-medium transition-colors"
          >
            Create New Quiz
          </button>
          <button 
            onClick={() => navigate('/')}
            className="w-full sm:w-auto px-5 py-2.5 bg-gray-50 hover:bg-gray-100 border border-border text-text-secondary hover:text-text-primary rounded-xl text-[14px] font-medium transition-colors"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const questionCount = quiz.questions?.length || 0;
  const isAdaptive = Boolean(quiz.isAdaptive);
  const estimatedMinutes = isAdaptive ? 5 : Math.max(1, questionCount);
  const hasGroundedEvidence = Boolean(quiz.questions?.some(q => q.sourceSnippet));

  return (
    <div className="max-w-2xl mx-auto py-8 sm:py-12 px-4 fade-in">
      {/* Top Breadcrumb / Return */}
      <div className="mb-6">
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 text-[13px] font-medium text-text-secondary hover:text-text-primary transition-colors focus:outline-none"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </button>
      </div>

      {/* Main Ready Card */}
      <div className="bg-surface border border-border rounded-2xl shadow-sm overflow-hidden">
        {/* Banner Header */}
        <div className="p-6 sm:p-8 border-b border-border bg-gradient-to-br from-primary-50/50 via-surface to-surface">
          <div className="flex items-center gap-2 text-primary-700 font-semibold text-[12px] tracking-wider uppercase mb-3">
            <Sparkles className="w-4 h-4 text-primary-600" />
            <span>{navState.isTargetedPractice || quiz.title?.startsWith('Targeted Practice') ? 'Targeted Concept Practice' : 'Quiz Ready to Begin'}</span>
          </div>

          <h1 className="text-[24px] sm:text-[28px] font-bold text-text-primary tracking-tight leading-snug mb-3">
            {quiz.title || 'AI Generated Quiz'}
          </h1>

          <p className="text-[14px] text-text-secondary leading-relaxed">
            {navState.isTargetedPractice || quiz.title?.startsWith('Targeted Practice')
              ? `Personalized practice session targeting "${navState.conceptTopic || 'your diagnosed concept gap'}". Answer each question carefully to master this topic.`
              : 'Your quiz has been generated and validated. Review the details below and click Start Test when you are ready to begin your timed exam.'}
          </p>
        </div>

        {/* Quiz Parameters Grid */}
        <div className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-border bg-gray-50/40 dark:bg-gray-900/30">
          <div className="p-4 bg-surface rounded-xl border border-border flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center flex-shrink-0 border border-blue-200 dark:border-blue-800">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider block mb-0.5">Questions</span>
              <span className="text-[16px] font-bold text-text-primary">
                {isAdaptive ? '5 Adaptive' : `${questionCount} Questions`}
              </span>
            </div>
          </div>

          <div className="p-4 bg-surface rounded-xl border border-border flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center flex-shrink-0 border border-purple-200 dark:border-purple-800">
              <BarChart2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider block mb-0.5">Difficulty</span>
              <span className="text-[16px] font-bold text-text-primary">
                {isAdaptive ? 'Dynamic' : quiz.difficulty}
              </span>
            </div>
          </div>

          <div className="p-4 bg-surface rounded-xl border border-border flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center flex-shrink-0 border border-emerald-200 dark:border-emerald-800">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider block mb-0.5">Time Limit</span>
              <span className="text-[16px] font-bold text-text-primary">{estimatedMinutes} Minutes</span>
            </div>
          </div>
        </div>

        {/* Feature Badges & Examination Rules */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800 rounded-lg text-[12px] font-semibold">
              <ShieldCheck className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              Source Grounded
            </span>

            {isAdaptive ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 rounded-lg text-[12px] font-semibold">
                <Target className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                Adaptive Mode (Adjusts live)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-gray-100 dark:bg-gray-800 text-text-secondary border border-border rounded-lg text-[12px] font-semibold">
                Standard Exam Mode
              </span>
            )}

            {quiz.topicCoverage && quiz.topicCoverage.totalSectionsCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-lg text-[12px] font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                {quiz.topicCoverage.testedSectionsCount} of {quiz.topicCoverage.totalSectionsCount} Concepts Sampled
              </span>
            )}
          </div>

          <div className="p-5 rounded-xl bg-gray-50/70 dark:bg-gray-900/40 border border-border space-y-2.5 text-[13px] text-text-secondary">
            <div className="font-semibold text-text-primary text-[13px] flex items-center gap-2 mb-1">
              <CheckCircle2 className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              Exam Guidelines
            </div>
            <ul className="space-y-2 list-disc list-inside">
              <li>The timer will begin as soon as you press <strong className="text-text-primary">Start Test</strong>.</li>
              <li>Correct answers, explanations, and scores are strictly revealed only upon final submission.</li>
              <li>You can navigate questions and change selections before the timer expires.</li>
            </ul>
          </div>

          {/* Action CTAs */}
          <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
            <button
              onClick={handleStartTest}
              className="w-full sm:flex-1 h-12 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-[15px] font-semibold transition-all shadow-sm hover:shadow flex items-center justify-center gap-2.5 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
            >
              <Play className="w-4 h-4" fill="currentColor" />
              <span>Start Test</span>
            </button>
            <button
              onClick={() => navigate('/')}
              className="w-full sm:w-auto h-12 px-6 bg-surface hover:bg-gray-50 dark:hover:bg-gray-800 border border-border text-text-secondary hover:text-text-primary rounded-xl text-[14px] font-medium transition-colors"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default QuizReady;
