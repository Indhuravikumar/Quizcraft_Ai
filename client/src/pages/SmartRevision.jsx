import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { 
  Repeat, 
  Calendar, 
  Clock, 
  AlertCircle, 
  CheckCircle2, 
  Sparkles, 
  BookOpen, 
  RefreshCw, 
  ChevronRight, 
  ArrowRight, 
  Flame, 
  Check, 
  RotateCcw, 
  History, 
  HelpCircle,
  Eye,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Layers,
  ArrowUpRight,
  Send,
  X
} from 'lucide-react';
import AIErrorMessage from '../components/AIErrorMessage';

export default function SmartRevision() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [scheduleData, setScheduleData] = useState({
    summary: { totalDue: 0, overdueCount: 0, dueTodayCount: 0, upcomingCount: 0, totalTrackedTopics: 0 },
    overdue: [],
    dueToday: [],
    upcoming: []
  });
  const [syncing, setSyncing] = useState(false);
  const [activeTab, setActiveTab] = useState('due'); // 'due' | 'upcoming' | 'all'
  const [allItems, setAllItems] = useState([]);
  
  // Quick Recall Modal / Session State
  const [activeRecallItem, setActiveRecallItem] = useState(null);
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);
  const [userRecallAttempt, setUserRecallAttempt] = useState('');
  const [selectedOption, setSelectedOption] = useState('');
  const [isAttemptSubmitted, setIsAttemptSubmitted] = useState(false);
  const [completingId, setCompletingId] = useState(null);
  const [completionSuccess, setCompletionSuccess] = useState(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState(null);

  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  const fetchSchedule = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await axios.get(`${apiUrl}/revision/due`);
      setScheduleData(res.data);
    } catch (err) {
      console.error('Failed to fetch revision schedule:', err);
      setError(err.response?.data?.error || 'Unable to load your revision schedule. Please check connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const fetchAllItems = async () => {
    try {
      const res = await axios.get(`${apiUrl}/revision/all`);
      setAllItems(res.data);
    } catch (err) {
      console.error('Failed to load all topics:', err);
    }
  };

  useEffect(() => {
    fetchSchedule();
  }, []);

  const handleSyncFromQuizzes = async () => {
    try {
      setSyncing(true);
      setError(null);
      const res = await axios.post(`${apiUrl}/revision/sync`);
      setCompletionSuccess(res.data?.message || 'Revision schedule synced with quiz history.');
      await fetchSchedule();
      if (activeTab === 'all') {
        await fetchAllItems();
      }
      setTimeout(() => setCompletionSuccess(null), 3500);
    } catch (err) {
      console.error('Failed to sync past attempts:', err);
      setError(err.response?.data?.error || 'Failed to sync quiz attempts.');
    } finally {
      setSyncing(false);
    }
  };

  const handleOpenRecallSession = (item) => {
    setActiveRecallItem(item);
    setActiveQuestionIndex(0);
    setUserRecallAttempt('');
    setSelectedOption('');
    setIsAttemptSubmitted(false);
  };

  const handleCloseRecallSession = () => {
    setActiveRecallItem(null);
    setActiveQuestionIndex(0);
    setUserRecallAttempt('');
    setSelectedOption('');
    setIsAttemptSubmitted(false);
  };

  const handleCompleteReview = async (itemId, outcome) => {
    if (completingId) return; // Prevent double trigger
    try {
      setCompletingId(itemId);
      setError(null);
      const res = await axios.post(`${apiUrl}/revision/${itemId}/complete`, { outcome });
      setCompletionSuccess(res.data.message || 'Review recorded successfully!');
      
      // Refresh list
      await fetchSchedule();
      if (activeTab === 'all') {
        await fetchAllItems();
      }

      // Close modal if reviewing this item
      if (activeRecallItem && activeRecallItem._id === itemId) {
        setTimeout(() => {
          handleCloseRecallSession();
          setCompletionSuccess(null);
        }, 1200);
      } else {
        setTimeout(() => setCompletionSuccess(null), 3000);
      }
    } catch (err) {
      console.error('Failed to record review:', err);
      setError(err.response?.data?.error || 'Failed to complete review. Please try again.');
    } finally {
      setCompletingId(null);
    }
  };

  const handleLaunchTargetedPractice = (item) => {
    if (item.lastQuizId && (item.lastQuizId._id || item.lastQuizId)) {
      const qid = item.lastQuizId._id || item.lastQuizId;
      navigate(`/ready/${qid}`, {
        state: {
          isTargetedPractice: true,
          conceptTopic: item.topic
        }
      });
    } else {
      navigate('/create');
    }
  };

  const dueItems = [...(scheduleData.overdue || []), ...(scheduleData.dueToday || [])];

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300 border border-violet-200 dark:border-violet-800">
              Spaced Repetition
            </span>
            <span className="text-[12px] text-text-secondary font-medium">Interval-Based Engine</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-text-primary tracking-tight">
            Smart Revision Studio
          </h1>
          <p className="text-[13px] text-text-secondary mt-0.5">
            Spaced recall intervals (1, 3, 7, 14, 30, 60 days) to counter memory decay and reinforce weak concepts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleSyncFromQuizzes}
            disabled={syncing}
            className="px-3 py-2 text-[13px] font-semibold text-text-primary bg-surface border border-border hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl flex items-center gap-2 transition-colors shadow-xs disabled:opacity-50"
            title="Scan your quiz history to synchronize reviews for all tested topics"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-violet-600' : 'text-text-secondary'}`} />
            <span>{syncing ? 'Syncing...' : 'Sync History'}</span>
          </button>
        </div>
      </div>

      {/* Global Error Banner */}
      {error && (
        <AIErrorMessage 
          error={error} 
          onRetry={fetchSchedule}
        />
      )}

      {/* Inline Completion Toast */}
      {completionSuccess && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center gap-2.5 text-[13px] text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{completionSuccess}</span>
        </div>
      )}

      {/* Key Metrics Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-surface border border-border rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-text-secondary mb-1">
            <span className="text-[12px] font-semibold uppercase tracking-wider">Due Today</span>
            <Clock className="w-4 h-4 text-violet-500" />
          </div>
          <div className="text-2xl font-extrabold text-text-primary">
            {scheduleData.summary?.dueTodayCount || 0}
          </div>
          <p className="text-[11px] text-text-secondary mt-1">Ready for scheduled recall</p>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-text-secondary mb-1">
            <span className="text-[12px] font-semibold uppercase tracking-wider">Overdue</span>
            <AlertCircle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400">
            {scheduleData.summary?.overdueCount || 0}
          </div>
          <p className="text-[11px] text-text-secondary mt-1">Counter memory decay</p>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-text-secondary mb-1">
            <span className="text-[12px] font-semibold uppercase tracking-wider">Upcoming</span>
            <Calendar className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-extrabold text-text-primary">
            {scheduleData.summary?.upcomingCount || 0}
          </div>
          <p className="text-[11px] text-text-secondary mt-1">Next review scheduled</p>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-text-secondary mb-1">
            <span className="text-[12px] font-semibold uppercase tracking-wider">Tracked Topics</span>
            <Layers className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-extrabold text-text-primary">
            {scheduleData.summary?.totalTrackedTopics || 0}
          </div>
          <p className="text-[11px] text-text-secondary mt-1">Evidence-based progression</p>
        </div>
      </div>

      {/* Tabs Filter */}
      <div className="flex items-center gap-2 border-b border-border pb-2">
        <button
          onClick={() => setActiveTab('due')}
          className={`px-3.5 py-1.5 text-[13px] font-semibold rounded-lg transition-colors flex items-center gap-2 ${
            activeTab === 'due' 
              ? 'bg-violet-600 text-white shadow-xs' 
              : 'text-text-secondary hover:text-text-primary hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          <span>Due & Overdue</span>
          <span className={`text-[11px] px-1.5 py-0.2 rounded-full ${
            activeTab === 'due' ? 'bg-violet-700 text-violet-100' : 'bg-gray-200 dark:bg-gray-800 text-text-secondary'
          }`}>
            {(scheduleData.overdue?.length || 0) + (scheduleData.dueToday?.length || 0)}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('upcoming')}
          className={`px-3.5 py-1.5 text-[13px] font-semibold rounded-lg transition-colors flex items-center gap-2 ${
            activeTab === 'upcoming' 
              ? 'bg-violet-600 text-white shadow-xs' 
              : 'text-text-secondary hover:text-text-primary hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          <span>Upcoming Schedule</span>
          <span className={`text-[11px] px-1.5 py-0.2 rounded-full ${
            activeTab === 'upcoming' ? 'bg-violet-700 text-violet-100' : 'bg-gray-200 dark:bg-gray-800 text-text-secondary'
          }`}>
            {scheduleData.upcoming?.length || 0}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab('all');
            if (allItems.length === 0) fetchAllItems();
          }}
          className={`px-3.5 py-1.5 text-[13px] font-semibold rounded-lg transition-colors flex items-center gap-2 ${
            activeTab === 'all' 
              ? 'bg-violet-600 text-white shadow-xs' 
              : 'text-text-secondary hover:text-text-primary hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          <span>All Topics & History</span>
        </button>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="p-16 text-center text-text-secondary flex flex-col items-center justify-center gap-3">
          <RefreshCw className="w-6 h-6 animate-spin text-violet-600" />
          <span className="text-[14px]">Loading spaced recall schedule...</span>
        </div>
      ) : activeTab === 'due' ? (
        /* DUE & OVERDUE TAB */
        <div className="space-y-6">
          {dueItems.length === 0 ? (
            <div className="p-12 text-center bg-surface border border-border rounded-2xl shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 mx-auto flex items-center justify-center mb-3">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-[17px] font-bold text-text-primary mb-1">
                You're completely caught up!
              </h3>
              <p className="text-[13px] text-text-secondary max-w-md mx-auto mb-5">
                No spaced repetition reviews are due today. Your knowledge is safely scheduled across upcoming review windows.
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => navigate('/create')}
                  className="px-4 py-2 text-[13px] font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-xl transition-colors shadow-xs"
                >
                  Create New Quiz
                </button>
                <button
                  onClick={() => setActiveTab('upcoming')}
                  className="px-4 py-2 text-[13px] font-semibold text-text-primary bg-surface border border-border hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl transition-colors"
                >
                  View Upcoming Dates
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Overdue Items Banner if any */}
              {scheduleData.overdue?.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-amber-700 dark:text-amber-400">
                    <AlertCircle className="w-4 h-4" />
                    <span>Overdue for Review ({scheduleData.overdue.length})</span>
                  </div>
                  {scheduleData.overdue.map(item => (
                    <RevisionCard 
                      key={item._id}
                      item={item}
                      isOverdue={true}
                      onStartRecall={() => handleOpenRecallSession(item)}
                      onPractice={() => handleLaunchTargetedPractice(item)}
                      completingId={completingId}
                    />
                  ))}
                </div>
              )}

              {/* Due Today Items */}
              {scheduleData.dueToday?.length > 0 && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-violet-700 dark:text-violet-400">
                    <Clock className="w-4 h-4" />
                    <span>Due Today ({scheduleData.dueToday.length})</span>
                  </div>
                  {scheduleData.dueToday.map(item => (
                    <RevisionCard 
                      key={item._id}
                      item={item}
                      isOverdue={false}
                      onStartRecall={() => handleOpenRecallSession(item)}
                      onPractice={() => handleLaunchTargetedPractice(item)}
                      completingId={completingId}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : activeTab === 'upcoming' ? (
        /* UPCOMING SCHEDULE TAB */
        <div className="space-y-4">
          {scheduleData.upcoming?.length === 0 ? (
            <div className="p-12 text-center bg-surface border border-border rounded-2xl shadow-xs text-text-secondary text-[13px]">
              No upcoming reviews scheduled yet. Complete quizzes to populate your revision calendar.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {scheduleData.upcoming.map(item => {
                const hasEvidence = item.hasSufficientEvidence && item.quizTotalQuestions >= 3;
                return (
                  <div key={item._id} className="bg-surface border border-border rounded-2xl p-4 shadow-xs space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                          In {item.daysUntil} day{item.daysUntil > 1 ? 's' : ''} ({new Date(item.nextDueDate).toLocaleDateString()})
                        </span>
                        <h4 className="text-[15px] font-bold text-text-primary mt-0.5">
                          {item.topic}
                        </h4>
                      </div>
                      <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        Interval: {item.intervalDays}d
                      </span>
                    </div>

                    <p className="text-[12px] text-text-secondary line-clamp-2">
                      {item.dueReason}
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-text-secondary pt-2 border-t border-border">
                      <span>
                        {hasEvidence ? (
                          <>Accuracy: <strong className="text-text-primary">{item.quizAccuracy}%</strong> ({item.quizTotalQuestions} questions)</>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400 font-medium">Needs Assessment ({item.quizTotalQuestions || 0} attempts)</span>
                        )}
                      </span>
                      <button
                        onClick={() => handleLaunchTargetedPractice(item)}
                        className="text-violet-600 dark:text-violet-400 font-semibold hover:underline flex items-center gap-1"
                      >
                        <span>Study Ahead</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ALL TOPICS & HISTORY TAB */
        <div className="space-y-3">
          {allItems.length === 0 ? (
            <div className="p-12 text-center bg-surface border border-border rounded-2xl shadow-xs text-text-secondary text-[13px]">
              No tracked topics found. Sync past attempts or take a quiz to begin tracking.
            </div>
          ) : (
            <div className="bg-surface border border-border rounded-2xl shadow-xs divide-y divide-border overflow-hidden">
              {allItems.map(item => {
                const hasEvidence = item.hasSufficientEvidence && item.quizTotalQuestions >= 3;
                const isExpanded = expandedHistoryId === item._id;
                return (
                  <div key={item._id} className="p-4 space-y-3 transition-colors hover:bg-gray-50/50 dark:hover:bg-gray-900/40">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="text-[14px] font-bold text-text-primary">{item.topic}</h4>
                          <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md uppercase tracking-wider ${
                            item.status === 'mastered' 
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : item.status === 'reviewing'
                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}>
                            {item.status}
                          </span>
                        </div>
                        <div className="text-[12px] text-text-secondary flex flex-wrap items-center gap-3">
                          <span>Interval: <strong className="text-text-primary">{item.intervalDays}d</strong></span>
                          <span>Streak: <strong className="text-text-primary">{item.repetitions}</strong></span>
                          <span>Next: {new Date(item.nextDueDate).toLocaleDateString()}</span>
                          <span>
                            {hasEvidence ? (
                              <>Accuracy: <strong className="text-text-primary">{item.quizAccuracy}%</strong></>
                            ) : (
                              <span className="text-amber-600 dark:text-amber-400 font-medium">Needs Assessment</span>
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {item.history && item.history.length > 0 && (
                          <button
                            onClick={() => setExpandedHistoryId(isExpanded ? null : item._id)}
                            className="px-2.5 py-1.5 text-[12px] font-semibold text-text-secondary hover:text-text-primary bg-surface border border-border rounded-lg flex items-center gap-1 transition-colors"
                          >
                            <History className="w-3.5 h-3.5" />
                            <span>{item.history.length} Logs</span>
                            {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        )}
                        <button
                          onClick={() => handleOpenRecallSession(item)}
                          className="px-3 py-1.5 text-[12px] font-semibold text-text-primary bg-surface border border-border hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors"
                        >
                          Quick Recall
                        </button>
                        <button
                          onClick={() => handleLaunchTargetedPractice(item)}
                          className="px-3 py-1.5 text-[12px] font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 dark:bg-violet-950/50 dark:text-violet-300 rounded-lg transition-colors flex items-center gap-1"
                        >
                          <span>Practice</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Expandable Review History Log */}
                    {isExpanded && item.history && (
                      <div className="p-3 bg-gray-50 dark:bg-gray-900/60 border border-border rounded-xl space-y-2 text-[11px] fade-in">
                        <div className="font-bold text-text-primary uppercase tracking-wider text-[10px]">
                          Historical Recall Log
                        </div>
                        <div className="divide-y divide-border/60">
                          {item.history.map((log, lIdx) => (
                            <div key={lIdx} className="py-1.5 flex items-center justify-between text-text-secondary">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-text-primary capitalize">
                                  {log.outcome}
                                </span>
                                <span>({log.previousInterval}d → {log.newInterval}d)</span>
                              </div>
                              <span>{new Date(log.reviewedAt).toLocaleDateString()}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* QUICK ACTIVE RECALL MODAL */}
      {activeRecallItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Decoupled Backdrop */}
          <div 
            className="fixed inset-0 bg-slate-950/60 dark:bg-black/75 backdrop-blur-md transition-opacity" 
            onClick={handleCloseRecallSession}
            aria-hidden="true"
          />
          <div className="relative z-10 bg-white/95 dark:bg-[#111726]/95 backdrop-blur-xl border border-slate-200/80 dark:border-slate-700/60 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden fade-in max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="p-5 border-b border-border flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wider">
                  Active Spaced Recall Session
                </span>
                <h3 className="text-[17px] font-bold text-text-primary mt-0.5">
                  {activeRecallItem.topic}
                </h3>
              </div>
              <button
                onClick={handleCloseRecallSession}
                className="text-text-secondary hover:text-text-primary p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="p-3.5 bg-gray-50/80 dark:bg-surface-elevated/70 border border-border rounded-xl text-[12px] text-text-secondary">
                <span className="font-bold text-text-primary">Reason for review:</span> {activeRecallItem.dueReason}
              </div>

              {activeRecallItem.sampleQuestions && activeRecallItem.sampleQuestions.length > 0 ? (
                (() => {
                  const currentQ = activeRecallItem.sampleQuestions[activeQuestionIndex] || activeRecallItem.sampleQuestions[0];
                  const hasOptions = currentQ.options && currentQ.options.length > 0;

                  return (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-[12px] text-text-secondary font-medium">
                        <span>Recall Prompt {activeQuestionIndex + 1} of {activeRecallItem.sampleQuestions.length}</span>
                        {activeRecallItem.sampleQuestions.length > 1 && (
                          <div className="flex items-center gap-1">
                            {activeRecallItem.sampleQuestions.map((_, i) => (
                              <button
                                key={i}
                                onClick={() => {
                                  setActiveQuestionIndex(i);
                                  setSelectedOption('');
                                  setUserRecallAttempt('');
                                  setIsAttemptSubmitted(false);
                                }}
                                className={`w-2 h-2 rounded-full transition-colors ${
                                  i === activeQuestionIndex ? 'bg-violet-600' : 'bg-gray-300 dark:bg-gray-700'
                                }`}
                              />
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Question Text */}
                      <div className="p-4 bg-surface border border-border rounded-xl space-y-3">
                        <p className="text-[14px] font-semibold text-text-primary leading-relaxed">
                          {currentQ.questionText}
                        </p>

                        {/* Options if available */}
                        {hasOptions && !isAttemptSubmitted && (
                          <div className="space-y-2 pt-2">
                            {currentQ.options.map((opt, oIdx) => (
                              <button
                                key={oIdx}
                                onClick={() => setSelectedOption(opt)}
                                className={`w-full text-left p-3 rounded-xl border text-[13px] transition-all flex items-center justify-between ${
                                  selectedOption === opt
                                    ? 'border-violet-600 bg-violet-50/50 dark:bg-violet-950/30 text-text-primary font-medium'
                                    : 'border-border bg-surface hover:bg-gray-50 dark:hover:bg-gray-900 text-text-secondary'
                                }`}
                              >
                                <span>{opt}</span>
                                {selectedOption === opt && <Check className="w-4 h-4 text-violet-600" />}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Freeform input if no options or user prefers writing */}
                        {!hasOptions && !isAttemptSubmitted && (
                          <div className="space-y-2 pt-2">
                            <label className="text-[12px] text-text-secondary font-medium">
                              Type your recall attempt below before viewing the answer:
                            </label>
                            <textarea
                              rows={3}
                              value={userRecallAttempt}
                              onChange={(e) => setUserRecallAttempt(e.target.value)}
                              placeholder="Recall the concept, definition, or answer..."
                              className="w-full p-3 rounded-xl border border-border bg-surface text-[13px] text-text-primary focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-600"
                            />
                          </div>
                        )}

                        {/* Check Recall / Submit Attempt Button */}
                        {!isAttemptSubmitted && (
                          <div className="pt-2">
                            <button
                              onClick={() => setIsAttemptSubmitted(true)}
                              className="w-full py-2.5 px-4 text-[13px] font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-xl transition-colors shadow-xs flex items-center justify-center gap-2"
                            >
                              <Eye className="w-4 h-4" />
                              <span>Submit Attempt & Check Answer</span>
                            </button>
                          </div>
                        )}

                        {/* Verified Answer & Explanation (REVEALED ONLY AFTER ATTEMPT) */}
                        {isAttemptSubmitted && (
                          <div className="p-4 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl space-y-2 text-[13px] fade-in">
                            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                              <span>Verified Answer: {currentQ.correctAnswer}</span>
                            </div>
                            {currentQ.explanation && (
                              <p className="text-emerald-900/90 dark:text-emerald-400 text-[12px] leading-relaxed pl-6">
                                {currentQ.explanation}
                              </p>
                            )}

                            {(selectedOption || userRecallAttempt) && (
                              <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-800/60 text-[11px] text-emerald-800 dark:text-emerald-400">
                                <strong>Your Attempt:</strong> {selectedOption || userRecallAttempt}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="p-6 text-center text-text-secondary text-[13px] space-y-3">
                  <p>No past quiz questions saved for this topic yet.</p>
                  <p className="text-[12px]">Self-assess your recall of <strong>{activeRecallItem.topic}</strong> below, or launch Targeted Practice to generate new questions.</p>
                  <button
                    onClick={() => handleLaunchTargetedPractice(activeRecallItem)}
                    className="px-4 py-2 text-[12px] font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 dark:bg-violet-950/50 dark:text-violet-300 rounded-xl inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Practice {activeRecallItem.topic}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Recall Outcome Assessment (ENABLED AFTER ATTEMPT OR IF NO QUESTIONS AVAILABLE) */}
              <div className="pt-2 border-t border-border space-y-2">
                <span className="block text-[12px] font-bold text-text-primary">
                  Rate your recall difficulty to calculate your next review interval:
                </span>
                
                {(!isAttemptSubmitted && activeRecallItem.sampleQuestions && activeRecallItem.sampleQuestions.length > 0) && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    Attempt the prompt above first to evaluate your recall objectively.
                  </p>
                )}

                <div className="grid grid-cols-4 gap-2">
                  <button
                    disabled={completingId === activeRecallItem._id || (!isAttemptSubmitted && activeRecallItem.sampleQuestions?.length > 0)}
                    onClick={() => handleCompleteReview(activeRecallItem._id, 'again')}
                    className="p-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-center hover:opacity-90 transition-opacity disabled:opacity-40"
                  >
                    <div className="text-[13px] font-bold">Again</div>
                    <div className="text-[10px] text-rose-600/80 mt-0.5">Reset (1d)</div>
                  </button>

                  <button
                    disabled={completingId === activeRecallItem._id || (!isAttemptSubmitted && activeRecallItem.sampleQuestions?.length > 0)}
                    onClick={() => handleCompleteReview(activeRecallItem._id, 'hard')}
                    className="p-2.5 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-center hover:opacity-90 transition-opacity disabled:opacity-40"
                  >
                    <div className="text-[13px] font-bold">Hard</div>
                    <div className="text-[10px] text-amber-600/80 mt-0.5">Slow grow</div>
                  </button>

                  <button
                    disabled={completingId === activeRecallItem._id || (!isAttemptSubmitted && activeRecallItem.sampleQuestions?.length > 0)}
                    onClick={() => handleCompleteReview(activeRecallItem._id, 'good')}
                    className="p-2.5 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-center hover:opacity-90 transition-opacity disabled:opacity-40"
                  >
                    <div className="text-[13px] font-bold">Good</div>
                    <div className="text-[10px] text-blue-600/80 mt-0.5">Next stage</div>
                  </button>

                  <button
                    disabled={completingId === activeRecallItem._id || (!isAttemptSubmitted && activeRecallItem.sampleQuestions?.length > 0)}
                    onClick={() => handleCompleteReview(activeRecallItem._id, 'easy')}
                    className="p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-center hover:opacity-90 transition-opacity disabled:opacity-40"
                  >
                    <div className="text-[13px] font-bold">Easy</div>
                    <div className="text-[10px] text-emerald-600/80 mt-0.5">Bonus leap</div>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Subcomponent: Compact Revision Card
function RevisionCard({ item, isOverdue, onStartRecall, onPractice, completingId }) {
  const hasEvidence = item.hasSufficientEvidence && item.quizTotalQuestions >= 3;

  return (
    <div className={`p-4 sm:p-5 bg-surface border rounded-2xl shadow-xs space-y-3 transition-colors ${
      isOverdue ? 'border-amber-300 dark:border-amber-900/60 bg-amber-50/20 dark:bg-amber-950/10' : 'border-border'
    }`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h3 className="text-[16px] font-bold text-text-primary tracking-tight">
            {item.topic}
          </h3>
          <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md uppercase tracking-wider ${
            isOverdue 
              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
              : 'bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300'
          }`}>
            {isOverdue ? `Overdue by ${item.daysOverdue}d` : 'Due Today'}
          </span>
          <span className="text-[12px] text-text-secondary font-medium">
            Stage interval: {item.intervalDays}d
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onStartRecall}
            className="px-3 py-1.5 text-[12px] font-semibold text-text-primary bg-surface border border-border hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg flex items-center gap-1.5 transition-colors shadow-xs"
          >
            <HelpCircle className="w-3.5 h-3.5 text-violet-600" />
            <span>Quick Recall</span>
          </button>

          <button
            onClick={onPractice}
            className="px-3 py-1.5 text-[12px] font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-lg flex items-center gap-1.5 transition-colors shadow-xs"
          >
            <span>Targeted Practice</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      <p className="text-[13px] text-text-secondary">
        {item.dueReason}
      </p>

      {/* Honest Evidence & Quick Details */}
      <div className="pt-2 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px]">
        <div className="flex items-center gap-4 text-text-secondary text-[11px]">
          <span>
            {hasEvidence ? (
              <>Past Accuracy: <strong className="text-text-primary">{item.quizAccuracy}%</strong></>
            ) : (
              <span className="text-amber-600 dark:text-amber-400 font-medium">Needs Assessment</span>
            )}
          </span>
          <span>Missed Questions: <strong className="text-amber-600 dark:text-amber-400">{item.repeatedErrorsCount || 0}</strong></span>
          <span>Recall Streak: <strong className="text-text-primary">{item.repetitions || 0}</strong></span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onStartRecall}
            className="text-violet-600 dark:text-violet-400 font-semibold text-[11px] hover:underline flex items-center gap-1"
          >
            <span>Start Active Session</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
