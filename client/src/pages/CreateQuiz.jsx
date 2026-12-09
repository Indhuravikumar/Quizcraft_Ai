import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Upload, 
  FileText, 
  Sparkles, 
  Loader2, 
  AlertCircle, 
  X, 
  ShieldCheck, 
  Target, 
  CheckCircle2, 
  FileUp,
  Sliders,
  HelpCircle
} from 'lucide-react';
import axios from 'axios';
import AIErrorMessage from '../components/AIErrorMessage';

function CreateQuiz() {
  const navigate = useNavigate();
  
  const [inputType, setInputType] = useState('text');
  const [textInput, setTextInput] = useState('');
  const [pdfFile, setPdfFile] = useState(null);
  const [quizTitle, setQuizTitle] = useState('');
  
  const [questionCount, setQuestionCount] = useState('5');
  const [difficulty, setDifficulty] = useState('Medium');
  const [isAdapted, setIsAdapted] = useState(false);
  const [isAdaptive, setIsAdaptive] = useState(false);
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // If navigating from the dashboard "Increase Difficulty" recommendation, fetch suggested difficulty
    const fetchAdaptiveDifficulty = async () => {
      try {
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const res = await axios.get(`${apiUrl}/analytics`);
        if (res.data?.recommendedDifficulty && res.data.recommendedDifficulty !== 'Medium') {
          setDifficulty(res.data.recommendedDifficulty);
          setIsAdapted(true);
        }
      } catch (err) {
        console.error('Failed to load adaptive difficulty', err);
      }
    };
    fetchAdaptiveDifficulty();
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.type !== 'application/pdf') {
        setError('Please upload a valid PDF file.');
        setPdfFile(null);
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError('File size exceeds 5MB limit.');
        setPdfFile(null);
        return;
      }
      setError('');
      setPdfFile(file);
    }
  };

  const clearFile = (e) => {
    e.preventDefault();
    setPdfFile(null);
    const fileInput = document.getElementById('pdf-upload');
    if (fileInput) fileInput.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (inputType === 'text' && textInput.trim().length < 50) {
      setError('Please provide at least 50 characters of study material.');
      return;
    }
    
    if (inputType === 'pdf' && !pdfFile) {
      setError('Please upload a PDF file.');
      return;
    }

    setIsLoading(true);

    try {
      const formData = new FormData();
      if (quizTitle.trim()) formData.append('title', quizTitle.trim());
      formData.append('count', questionCount);
      formData.append('difficulty', difficulty);
      if (isAdaptive) formData.append('isAdaptive', 'true');

      if (inputType === 'text') {
        formData.append('text', textInput);
      } else {
        formData.append('pdf', pdfFile);
      }

      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      
      const response = await axios.post(`${apiUrl}/quizzes/generate`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      // Navigate directly to clean Quiz Ready screen (Question Review Studio bypassed)
      navigate(`/ready/${response.data.quizId}`, { state: { studyMaterial: response.data.studyMaterial } });

    } catch (err) {
      console.error('Quiz creation error:', err);
      const errData = err.response?.data;
      if (errData && (errData.title || errData.code)) {
        setError(errData);
      } else {
        setError({
          title: 'Quiz Generation Issue',
          message: errData?.error || 'Failed to generate quiz. Please verify study materials and try again.',
          actionLabel: 'Try Again',
          canRetry: true
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemo = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const response = await axios.post(`${apiUrl}/quizzes/demo`);
      navigate(`/ready/${response.data.quizId}`);
    } catch (err) {
      console.error(err);
      setError({
        title: 'Sample Quiz Issue',
        message: 'Failed to load sample quiz. Please try again.',
        actionLabel: 'Try Again',
        canRetry: true
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fade-in pb-16 space-y-8">
      
      {/* 1. Header */}
      <div className="border-b border-border pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[12px] font-semibold text-primary-700 dark:text-primary-400 uppercase tracking-wider">
              Quiz Generation Studio
            </span>
          </div>
          <h1 className="text-[26px] sm:text-[30px] font-bold text-text-primary tracking-tight">
            Create a New Quiz
          </h1>
          <p className="text-[14px] text-text-secondary mt-1">
            Add study material. Questions and source evidence are automatically verified against your text.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDemo}
          disabled={isLoading}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 bg-gray-50 dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-800 border border-border text-text-secondary hover:text-text-primary rounded-xl text-[13px] font-medium transition-colors"
        >
          <Sparkles className="w-4 h-4 text-primary-600 dark:text-primary-400" />
          <span>Load Sample Quiz</span>
        </button>
      </div>

      {error && (
        <AIErrorMessage
          error={error}
          onRetry={handleSubmit}
          isRetrying={isLoading}
        />
      )}

      {/* 2. Form Workspace */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Study Material Input (2 Cols) */}
        <div className="lg:col-span-2 bg-surface border border-border rounded-2xl shadow-sm overflow-hidden flex flex-col">
          {/* Mode Switch Tabs */}
          <div className="flex border-b border-border bg-gray-50/50 dark:bg-gray-900/40 p-1.5 gap-1.5">
            <button
              type="button"
              disabled={isLoading}
              className={`flex-1 py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-gray-900 ${
                inputType === 'text' 
                  ? 'bg-surface text-primary-700 dark:text-primary-200 shadow-xs border border-primary-500/30 dark:border-primary-500/40' 
                  : 'text-text-secondary hover:text-text-primary hover:bg-surface-elevated/70 border border-transparent'
              }`}
              onClick={() => setInputType('text')}
            >
              <FileText className={`w-4 h-4 transition-colors ${inputType === 'text' ? 'text-primary-600 dark:text-primary-400' : 'text-text-muted'}`} />
              <span>Paste Study Text</span>
            </button>
            <button
              type="button"
              disabled={isLoading}
              className={`flex-1 py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-gray-900 ${
                inputType === 'pdf' 
                  ? 'bg-surface text-primary-700 dark:text-primary-200 shadow-xs border border-primary-500/30 dark:border-primary-500/40' 
                  : 'text-text-secondary hover:text-text-primary hover:bg-surface-elevated/70 border border-transparent'
              }`}
              onClick={() => setInputType('pdf')}
            >
              <Upload className={`w-4 h-4 transition-colors ${inputType === 'pdf' ? 'text-primary-600 dark:text-primary-400' : 'text-text-muted'}`} />
              <span>Upload PDF Document</span>
            </button>
          </div>

          <div className="p-6 sm:p-7 flex-1 flex flex-col">
            {inputType === 'text' ? (
              <div className="flex-1 flex flex-col">
                <label className="block text-[13px] font-semibold text-text-primary mb-2">
                  Source Content
                </label>
                <textarea
                  className="w-full flex-1 min-h-[300px] p-4 bg-surface border border-border rounded-xl text-[14px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all resize-y placeholder:text-gray-400 font-mono text-[13px]"
                  placeholder="Paste your course notes, textbook excerpt, lecture slides, or technical study material here (minimum 50 characters)..."
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  disabled={isLoading}
                />
                <div className="flex items-center justify-between text-[12px] text-text-secondary mt-2">
                  <span className="flex items-center gap-1.5 text-primary-700 dark:text-primary-400 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" /> Source Grounding Active
                  </span>
                  <span>{textInput.length} characters</span>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col">
                <label className="block text-[13px] font-semibold text-text-primary mb-2">
                  Upload PDF File
                </label>
                <div className="border border-dashed border-border rounded-xl p-8 bg-gray-50/40 dark:bg-gray-900/20 flex flex-col items-center justify-center min-h-[260px] flex-1">
                  <input
                    type="file"
                    id="pdf-upload"
                    accept="application/pdf"
                    className="hidden"
                    onChange={handleFileChange}
                    disabled={isLoading}
                  />
                  {!pdfFile ? (
                    <label
                      htmlFor="pdf-upload"
                      className="cursor-pointer flex flex-col items-center gap-3 w-full text-center"
                    >
                      <div className="w-12 h-12 rounded-xl bg-primary-50 dark:bg-primary-950/40 border border-primary-200 dark:border-primary-800 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                        <FileUp className="w-6 h-6" />
                      </div>
                      <div>
                        <span className="text-[14px] font-semibold text-primary-600 dark:text-primary-400 hover:underline">
                          Click to browse
                        </span>
                        <span className="text-[14px] text-text-secondary"> or drag and drop</span>
                      </div>
                      <p className="text-[12px] text-text-secondary">PDF up to 5MB</p>
                    </label>
                  ) : (
                    <div className="flex items-center justify-between w-full max-w-md bg-surface p-4 rounded-xl border border-border shadow-xs">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-primary-50 dark:bg-primary-900/40 text-primary-600 flex items-center justify-center flex-shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[14px] font-medium text-text-primary truncate">{pdfFile.name}</p>
                          <p className="text-[11px] text-text-secondary">{Math.round(pdfFile.size / 1024)} KB</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={clearFile}
                        className="p-1.5 text-text-secondary hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors"
                        title="Remove file"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Parameters (1 Col) */}
        <div className="space-y-6">
          <div className="bg-surface border border-border rounded-2xl shadow-sm p-6 space-y-5">
            <div className="flex items-center gap-2 border-b border-border pb-4">
              <Sliders className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              <h2 className="text-[15px] font-bold text-text-primary">Quiz Parameters</h2>
            </div>

            {/* Custom Title */}
            <div>
              <label className="block text-[13px] font-semibold text-text-primary mb-1.5">
                Quiz Title <span className="text-text-secondary font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Java Fundamentals"
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
                disabled={isLoading}
                className="w-full h-11 px-3.5 bg-surface border border-border rounded-xl text-[14px] focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all placeholder:text-gray-400"
              />
              <span className="text-[11px] text-text-secondary block mt-1">
                If omitted, the title is automatically derived from the subject topic.
              </span>
            </div>

            {/* Question Count */}
            <div>
              <label className="block text-[13px] font-semibold text-text-primary mb-1.5">
                Question Count
              </label>
              <select
                className="w-full h-11 px-3.5 bg-surface border border-border rounded-xl text-[14px] focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all cursor-pointer font-medium"
                value={questionCount}
                onChange={(e) => setQuestionCount(e.target.value)}
                disabled={isLoading}
              >
                <option value="5">5 questions (Quick Check)</option>
                <option value="10">10 questions (Standard Assessment)</option>
                <option value="15">15 questions (Comprehensive Exam)</option>
              </select>
            </div>

            {/* Base Difficulty */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[13px] font-semibold text-text-primary">
                  Initial Difficulty
                </label>
                {isAdapted && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                    Auto-adapted
                  </span>
                )}
              </div>
              <select
                className="w-full h-11 px-3.5 bg-surface border border-border rounded-xl text-[14px] focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all cursor-pointer font-medium"
                value={difficulty}
                onChange={(e) => {
                  setDifficulty(e.target.value);
                  setIsAdapted(false);
                }}
                disabled={isLoading}
              >
                <option value="Easy">Easy (Foundations)</option>
                <option value="Medium">Medium (Balanced)</option>
                <option value="Hard">Hard (Advanced)</option>
              </select>
            </div>

            {/* Adaptive Mode Switch */}
            <div className="pt-2 border-t border-border">
              <label className="flex items-start gap-3 cursor-pointer select-none">
                <div className="relative flex items-center pt-0.5">
                  <input 
                    type="checkbox" 
                    className="sr-only peer"
                    checked={isAdaptive}
                    onChange={(e) => setIsAdaptive(e.target.checked)}
                    disabled={isLoading}
                  />
                  <div className="w-10 h-5 bg-gray-200 dark:bg-gray-700 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-600"></div>
                </div>
                <div className="flex flex-col">
                  <span className="text-[13px] font-semibold text-text-primary">Adaptive Mode</span>
                  <span className="text-[11px] text-text-secondary leading-tight mt-0.5">
                    Dynamically tunes difficulty based on live performance during the test.
                  </span>
                </div>
              </label>
            </div>

            {/* Submit Action */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-[14px] font-semibold transition-all shadow-sm flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-75"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating Grounded Quiz...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Quiz</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default CreateQuiz;
