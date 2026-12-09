import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { Loader2, RefreshCw, Play, CheckCircle2, ShieldCheck, AlignLeft, Lightbulb } from 'lucide-react';

function ReviewStudio() {
  const { quizId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [quiz, setQuiz] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [regeneratingIds, setRegeneratingIds] = useState(new Set());

  const [revealedHints, setRevealedHints] = useState({});

  // Extracted study material passed from CreateQuiz
  const studyMaterial = location.state?.studyMaterial;
  const isSourceGrounded = Boolean(location.state?.sourceGrounded || quiz?.questions?.some(q => Boolean(q.sourceSnippet)));

  useEffect(() => {
    const fetchQuiz = async () => {
      try {
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const res = await axios.get(`${apiUrl}/quizzes/${quizId}/review`);
        setQuiz(res.data);
      } catch (err) {
        console.error(err);
        setError('Failed to fetch quiz for review.');
      } finally {
        setLoading(false);
      }
    };
    fetchQuiz();
  }, [quizId]);

  const handleRegenerate = async (questionId) => {
    if (!studyMaterial) {
      alert("Cannot regenerate question because study material was not preserved in this session.");
      return;
    }

    setRegeneratingIds(prev => new Set(prev).add(questionId));
    
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const res = await axios.post(`${apiUrl}/quizzes/${quizId}/regenerate/${questionId}`, {
        studyMaterial,
        difficulty: quiz.difficulty,
        sourceGrounded: 'true'
      });
      
      setQuiz(prev => ({
        ...prev,
        questions: prev.questions.map(q => 
          (q.id === questionId || q._id === questionId) ? res.data.question : q
        )
      }));
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.error || 'Failed to regenerate question.');
    } finally {
      setRegeneratingIds(prev => {
        const next = new Set(prev);
        next.delete(questionId);
        return next;
      });
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[60vh] text-text-secondary fade-in">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="max-w-xl mx-auto mt-16 p-6 bg-red-50 text-red-700 rounded-xl border border-red-100 text-center">
        <p>{error || "Quiz not found."}</p>
        <button onClick={() => navigate('/create')} className="mt-4 px-4 py-2 bg-red-100 hover:bg-red-200 rounded-lg font-medium transition-colors">
          Go Back
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[900px] mx-auto fade-in pb-20 space-y-6">
      
      <div className="bg-surface border border-border rounded-2xl shadow-sm p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sticky top-16 z-30">
        <div>
          <h1 className="text-[22px] font-bold text-text-primary tracking-tight mb-1">
            Question Review Studio
          </h1>
          <div className="flex items-center gap-3 text-[13px] text-text-secondary">
            <span className="font-medium px-2 py-0.5 bg-gray-100 rounded-md">{quiz.questions.length} Questions</span>
            <span className="font-medium px-2 py-0.5 bg-gray-100 rounded-md">Difficulty: {quiz.difficulty}</span>
            {isSourceGrounded && (
               <span className="font-bold px-2 py-0.5 bg-primary-50 text-primary-700 rounded-md border border-primary-200 flex items-center gap-1">
                 <ShieldCheck className="w-3.5 h-3.5" /> Source Grounded
               </span>
            )}
          </div>
        </div>
        <button 
          onClick={() => navigate(`/play/${quiz._id}`)}
          className="flex-shrink-0 bg-primary-600 hover:bg-primary-700 text-white px-6 py-2.5 rounded-xl text-[14px] font-medium transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-primary-500 flex items-center gap-2"
        >
          <Play className="w-4 h-4" fill="currentColor" /> Start Quiz
        </button>
      </div>

      <div className="space-y-6">
        {quiz.questions.map((q, index) => {
          const qKey = q.id || q._id;
          const isRegenerating = regeneratingIds.has(qKey);
          const isHintRevealed = !!revealedHints[qKey];
          
          return (
            <div key={qKey} className="bg-surface border border-border rounded-2xl p-6 shadow-sm relative overflow-hidden transition-all">
              
              {isRegenerating && (
                <div className="absolute inset-0 bg-surface/80 backdrop-blur-sm flex flex-col items-center justify-center z-10 fade-in">
                  <Loader2 className="w-6 h-6 text-primary-600 animate-spin mb-2" />
                  <span className="text-[13px] font-medium text-text-secondary">Regenerating with AI...</span>
                </div>
              )}

              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="flex items-center gap-3">
                  <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-gray-100 text-text-secondary font-bold text-[14px]">
                    {index + 1}
                  </span>
                  <span className="text-[12px] font-bold uppercase tracking-wider text-primary-600 bg-primary-50 px-2 py-0.5 rounded border border-primary-100">
                    {q.topic || 'General'}
                  </span>
                  {q.difficulty && (
                    <span className="text-[12px] font-medium text-text-secondary bg-gray-100 px-2 py-0.5 rounded">
                      {q.difficulty}
                    </span>
                  )}
                </div>
                {studyMaterial && (
                  <button 
                    onClick={() => handleRegenerate(qKey)}
                    disabled={isRegenerating}
                    className="flex items-center gap-1.5 text-[12px] font-semibold text-text-secondary hover:text-primary-600 bg-gray-50 hover:bg-primary-50 border border-border px-3 py-1.5 rounded-lg transition-colors focus:outline-none"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                  </button>
                )}
              </div>

              <h3 className="text-[16px] font-semibold text-text-primary mb-5 leading-relaxed">
                {q.question}
              </h3>

              {/* Display options neutrally without revealing the correct answer */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                {q.options.map((opt, i) => (
                  <div 
                    key={i}
                    className="p-3 rounded-xl border border-gray-200 bg-gray-50/50 text-text-primary text-[14px] flex items-start gap-3"
                  >
                    <span className="w-5 h-5 rounded-full border border-gray-300 bg-surface flex items-center justify-center text-[11px] font-bold text-text-secondary flex-shrink-0 mt-0.5">
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="leading-relaxed">{opt}</span>
                  </div>
                ))}
              </div>

              {/* Source evidence and hints (hidden until explicitly requested, no answer reveal) */}
              <div className="bg-gray-50 rounded-xl p-4 text-[13px] text-text-secondary space-y-3 border border-border">
                {q.sourceSnippet && (
                  <div className="flex items-start gap-2">
                    <AlignLeft className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
                    <p><span className="font-semibold text-text-primary">Source evidence:</span> "{q.sourceSnippet}"</p>
                  </div>
                )}
                
                {q.hint && (
                  <div className="pt-2 border-t border-gray-200">
                    {!isHintRevealed ? (
                      <button
                        onClick={() => setRevealedHints(prev => ({ ...prev, [qKey]: true }))}
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-lg transition-colors focus:outline-none"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                        View Hint
                      </button>
                    ) : (
                      <div className="flex items-start gap-2 text-amber-900 bg-amber-50/60 p-2.5 rounded-lg border border-amber-200 fade-in">
                        <Lightbulb className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                        <p><span className="font-semibold text-amber-800">Hint:</span> {q.hint}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

            </div>
          );
        })}
      </div>
    </div>
  );
}

export default ReviewStudio;
