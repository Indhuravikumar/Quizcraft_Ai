import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { 
  Calendar, 
  Clock, 
  CheckCircle2, 
  Circle, 
  Sparkles, 
  Target, 
  BookOpen, 
  RefreshCw, 
  AlertCircle, 
  ChevronRight, 
  ChevronDown,
  ArrowRight, 
  Plus, 
  Check, 
  CalendarDays, 
  SlidersHorizontal,
  Info,
  Layers,
  HelpCircle,
  X
} from 'lucide-react';
import AIErrorMessage from '../components/AIErrorMessage';

export default function StudyPlanner() {
  const navigate = useNavigate();
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [regenerating, setRegenerating] = useState(false);
  const [updatingTaskId, setUpdatingTaskId] = useState(null);
  
  // Daily selector state
  const [selectedDay, setSelectedDay] = useState('');
  const [showFullWeek, setShowFullWeek] = useState(false);
  const [expandedTopic, setExpandedTopic] = useState(null);

  // Setup modal / form state
  const [showSetup, setShowSetup] = useState(false);
  const [savedQuizzes, setSavedQuizzes] = useState([]);
  const [formData, setFormData] = useState({
    title: '',
    goal: '',
    examDate: '',
    dailyMinutes: 45,
    studyDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    focusTopics: '',
    sourceQuizIds: []
  });
  const [submittingSetup, setSubmittingSetup] = useState(false);
  const [setupError, setSetupError] = useState(null);

  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  const fetchPlan = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await axios.get(`${apiUrl}/study-plan`);
      setPlan(res.data);
      
      // Initialize selectedDay to today or first available study day
      if (res.data?.studyDays && res.data.studyDays.length > 0) {
        const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
        const matchingDay = res.data.studyDays.find(d => d.toLowerCase() === today.toLowerCase());
        setSelectedDay(matchingDay || res.data.studyDays[0]);
      }
    } catch (err) {
      if (err.response?.status === 404) {
        setPlan(null); // No plan created yet
      } else {
        const errData = err.response?.data;
        setError(errData?.title ? errData : {
          title: 'Study Plan Notice',
          message: errData?.error || 'Failed to load study plan.',
          actionLabel: 'Retry',
          canRetry: true
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchQuizzes = async () => {
    try {
      const res = await axios.get(`${apiUrl}/attempts`);
      const seen = new Set();
      const unique = [];
      res.data.forEach(att => {
        if (att.quizId && !seen.has(att.quizId._id)) {
          seen.add(att.quizId._id);
          unique.push(att.quizId);
        }
      });
      setSavedQuizzes(unique);
    } catch (e) {
      console.warn('Could not fetch quiz history for planner context', e);
    }
  };

  useEffect(() => {
    fetchPlan();
    fetchQuizzes();
  }, []);

  const handleToggleTask = async (task) => {
    if (updatingTaskId) return;
    setUpdatingTaskId(task.id);
    try {
      const res = await axios.patch(`${apiUrl}/study-plan/tasks/${task.id}`, {
        completed: !task.completed
      });
      if (res.data?.plan) {
        setPlan(res.data.plan);
      } else {
        setPlan(prev => ({
          ...prev,
          tasks: prev.tasks.map(t => t.id === task.id ? { ...t, completed: !t.completed } : t)
        }));
      }
    } catch (err) {
      console.error('Task toggle error:', err);
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleRegeneratePlan = async () => {
    if (regenerating) return;
    setRegenerating(true);
    setError(null);
    try {
      const res = await axios.post(`${apiUrl}/study-plan/regenerate`);
      setPlan(res.data);
    } catch (err) {
      console.error('Plan regeneration error:', err);
      const errData = err.response?.data;
      setError(errData?.title ? errData : {
        title: 'Plan Update Notice',
        message: errData?.error || 'Unable to update recommendations right now.',
        actionLabel: 'Try Again',
        canRetry: true
      });
    } finally {
      setRegenerating(false);
    }
  };

  const handleCreateOrUpdatePlan = async (e) => {
    e.preventDefault();
    setSubmittingSetup(true);
    setSetupError(null);

    try {
      const topicsArray = formData.focusTopics
        ? formData.focusTopics.split(',').map(t => t.trim()).filter(Boolean)
        : [];

      const payload = {
        title: formData.title.trim() || undefined,
        goal: formData.goal.trim(),
        examDate: formData.examDate || null,
        dailyMinutes: Number(formData.dailyMinutes),
        studyDays: formData.studyDays,
        focusTopics: topicsArray,
        sourceQuizIds: formData.sourceQuizIds
      };

      const res = await axios.post(`${apiUrl}/study-plan`, payload);
      setPlan(res.data);
      if (res.data?.studyDays?.length > 0) {
        const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
        const matchingDay = res.data.studyDays.find(d => d.toLowerCase() === today.toLowerCase());
        setSelectedDay(matchingDay || res.data.studyDays[0]);
      }
      setShowSetup(false);
    } catch (err) {
      console.error('Save plan error:', err);
      const errData = err.response?.data;
      setSetupError(errData?.title ? errData : {
        title: 'Plan Creation Notice',
        message: errData?.error || 'Failed to create study plan. Please verify all fields.',
        actionLabel: 'Check Input',
        canRetry: false
      });
    } finally {
      setSubmittingSetup(false);
    }
  };

  const handleTaskAction = (task) => {
    navigate('/create', { state: { prefillTopic: task.topic } });
  };

  const toggleStudyDay = (day) => {
    setFormData(prev => {
      const exists = prev.studyDays.includes(day);
      if (exists) {
        if (prev.studyDays.length === 1) return prev;
        return { ...prev, studyDays: prev.studyDays.filter(d => d !== day) };
      } else {
        return { ...prev, studyDays: [...prev.studyDays, day] };
      }
    });
  };

  const allWeekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  const tasks = plan?.tasks || [];
  const completedCount = tasks.filter(t => t.completed).length;
  const totalTasksCount = tasks.length;
  const progressPct = totalTasksCount > 0 ? Math.round((completedCount / totalTasksCount) * 100) : 0;

  // Group tasks by day
  const tasksByDay = {};
  tasks.forEach(t => {
    if (!tasksByDay[t.day]) tasksByDay[t.day] = [];
    tasksByDay[t.day].push(t);
  });

  const availableDays = plan?.studyDays && plan.studyDays.length > 0
    ? plan.studyDays
    : Object.keys(tasksByDay);

  const activeDay = selectedDay || availableDays[0] || 'Monday';
  const activeDayTasks = tasksByDay[activeDay] || [];
  const activeDayTotalMin = activeDayTasks.reduce((acc, t) => acc + (t.estimatedDuration || 0), 0);
  const activeDayCompletedCount = activeDayTasks.filter(t => t.completed).length;

  // Calculate days remaining to exam
  let daysUntilExam = null;
  if (plan?.examDate) {
    const examTime = new Date(plan.examDate).getTime();
    const nowTime = new Date().getTime();
    const diffDays = Math.ceil((examTime - nowTime) / (1000 * 60 * 60 * 24));
    daysUntilExam = Math.max(0, diffDays);
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 fade-in pb-20">
      
      {/* 1. Compact Header and Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-[22px] sm:text-[24px] font-bold text-text-primary tracking-tight">
            Personalized Study Planner
          </h1>
          <p className="text-[13px] text-text-secondary mt-0.5">
            Your personalized path to exam readiness.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {plan && (
            <button
              onClick={handleRegeneratePlan}
              disabled={regenerating}
              className="px-3 py-1.5 text-[12px] font-semibold text-text-primary bg-surface border border-border hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg flex items-center gap-1.5 transition-colors shadow-2xs disabled:opacity-50"
              title="Refresh recommendations based on your latest quiz performance without losing completed tasks"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin text-violet-600' : 'text-text-secondary'}`} />
              <span>{regenerating ? 'Updating...' : 'Refresh Plan'}</span>
            </button>
          )}

          <button
            onClick={() => {
              if (plan) {
                setFormData({
                  title: plan.title,
                  goal: plan.goal,
                  examDate: plan.examDate ? new Date(plan.examDate).toISOString().split('T')[0] : '',
                  dailyMinutes: plan.dailyMinutes,
                  studyDays: plan.studyDays || ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
                  focusTopics: (plan.focusTopics || []).join(', '),
                  sourceQuizIds: (plan.sourceQuizIds || []).map(q => q._id || q)
                });
              }
              setShowSetup(true);
            }}
            className="px-3 py-1.5 text-[12px] font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-lg flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{plan ? 'Adjust Schedule' : 'Create Plan'}</span>
          </button>
        </div>
      </div>

      {error && (
        <AIErrorMessage 
          error={error} 
          onRetry={fetchPlan}
        />
      )}

      {/* Main Content State */}
      {loading ? (
        <div className="p-12 text-center text-text-secondary flex flex-col items-center justify-center gap-3">
          <RefreshCw className="w-6 h-6 animate-spin text-violet-600" />
          <span className="text-[13px]">Loading your personalized study plan...</span>
        </div>
      ) : !plan ? (
        /* Empty State */
        <div className="bg-surface border border-border rounded-2xl p-8 text-center shadow-xs space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-violet-50 dark:bg-violet-950/60 border border-violet-200 dark:border-violet-800 text-violet-600 dark:text-violet-400 flex items-center justify-center mx-auto">
            <Calendar className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="text-[18px] font-bold text-text-primary">No Active Study Plan</h2>
            <p className="text-[13px] text-text-secondary leading-relaxed">
              Create a personalized, goal-driven study schedule. QuizCraft AI balances your daily time budget, upcoming exam deadline, and real quiz mistakes into an actionable plan.
            </p>
          </div>
          <button
            onClick={() => setShowSetup(true)}
            className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-[13px] font-semibold transition-colors shadow-xs inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Set Up Your Study Plan</span>
          </button>
        </div>
      ) : (
        /* Active Plan View */
        <div className="space-y-6">
          
          {/* 2. Compact Summary Metrics Card */}
          <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Active Plan:</span>
                <h2 className="text-[15px] font-bold text-text-primary tracking-tight">
                  {plan.title}
                </h2>
                {plan.isGeneralPlan && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-gray-100 dark:bg-gray-800 text-text-secondary border border-border">
                    Foundational
                  </span>
                )}
              </div>
              <span className="text-[12px] text-text-secondary truncate max-w-sm">
                Targeting: <strong className="text-text-primary font-medium">{plan.goal}</strong>
              </span>
            </div>

            {/* Four Compact Summary Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-2.5 bg-gray-50/80 dark:bg-gray-900/40 border border-border rounded-xl">
                <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary block mb-0.5">
                  Exam Countdown
                </span>
                <span className="text-[15px] font-extrabold text-violet-600 dark:text-violet-400">
                  {daysUntilExam !== null ? `${daysUntilExam} days` : 'No deadline'}
                </span>
              </div>

              <div className="p-2.5 bg-gray-50/80 dark:bg-gray-900/40 border border-border rounded-xl">
                <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary block mb-0.5">
                  Daily Budget
                </span>
                <span className="text-[15px] font-extrabold text-text-primary">
                  {plan.dailyMinutes} min/day
                </span>
              </div>

              <div className="p-2.5 bg-gray-50/80 dark:bg-gray-900/40 border border-border rounded-xl">
                <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary block mb-0.5">
                  Completed Tasks
                </span>
                <span className="text-[15px] font-extrabold text-emerald-600 dark:text-emerald-400">
                  {completedCount} <span className="text-[11px] text-text-secondary font-medium">/ {totalTasksCount}</span>
                </span>
              </div>

              <div className="p-2.5 bg-gray-50/80 dark:bg-gray-900/40 border border-border rounded-xl">
                <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary block mb-0.5">
                  Weekly Progress
                </span>
                <span className="text-[15px] font-extrabold text-text-primary">
                  {progressPct}%
                </span>
              </div>
            </div>

            {/* Slim Progress Bar */}
            <div className="w-full bg-gray-100 dark:bg-gray-800 h-1.5 rounded-full overflow-hidden">
              <div 
                className="bg-primary-600 h-full rounded-full transition-all duration-500 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* 3. Compact Topic Mastery & Priorities */}
          {plan.topicPriorities && plan.topicPriorities.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-bold text-text-primary tracking-tight flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-violet-600" />
                  <span>Topic Mastery & Priorities</span>
                </h3>
                <span className="text-[11px] text-text-secondary font-medium">
                  {plan.topicPriorities.length} relevant topic{plan.topicPriorities.length > 1 ? 's' : ''} evaluated
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {plan.topicPriorities.map((tp, idx) => {
                  let badgeStyles = 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900';
                  let statusLabel = 'High Priority';
                  
                  if (!tp.hasSufficientData) {
                    badgeStyles = 'bg-gray-100 dark:bg-gray-800 text-text-secondary border-border';
                    statusLabel = 'Needs Assessment';
                  } else if (tp.priority === 'medium') {
                    badgeStyles = 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900';
                    statusLabel = 'Medium Priority';
                  } else if (tp.priority === 'maintenance') {
                    badgeStyles = 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900';
                    statusLabel = 'Maintenance';
                  }

                  const isExpanded = expandedTopic === tp.topic;

                  return (
                    <div 
                      key={idx}
                      className="p-3 bg-surface border border-border rounded-xl shadow-2xs space-y-2 flex flex-col justify-between transition-all hover:border-gray-300 dark:hover:border-gray-700"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5 mb-1">
                          <div className="flex items-center gap-1">
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded border ${badgeStyles}`}>
                              {statusLabel}
                            </span>
                            {tp.isRecommended && (
                              <span className="text-[9px] font-semibold tracking-wider px-1.5 py-0.2 rounded border bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900">
                                Optional
                              </span>
                            )}
                          </div>
                          {tp.hasSufficientData && tp.accuracy !== null ? (
                            <span className="text-[11px] font-bold text-text-primary">
                              {tp.accuracy}% accuracy
                            </span>
                          ) : (
                            <span className="text-[10px] text-text-secondary font-medium">
                              {tp.attemptsCount || 0} questions tested
                            </span>
                          )}
                        </div>

                        <h4 className="text-[13px] font-bold text-text-primary truncate" title={tp.topic}>
                          {tp.topic}
                        </h4>

                        {/* Collapsible / expandable explanation */}
                        {isExpanded ? (
                          <p className="text-[11px] text-text-secondary leading-snug mt-1 fade-in">
                            {tp.reason}
                          </p>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setExpandedTopic(tp.topic)}
                            className="text-[11px] text-violet-600 dark:text-violet-400 hover:underline mt-0.5 flex items-center gap-0.5"
                          >
                            <span>View reason</span>
                            <ChevronDown className="w-2.5 h-2.5" />
                          </button>
                        )}
                        {isExpanded && (
                          <button
                            type="button"
                            onClick={() => setExpandedTopic(null)}
                            className="text-[10px] text-text-secondary hover:text-text-primary mt-1 block"
                          >
                            Hide reason
                          </button>
                        )}
                      </div>

                      <div className="pt-1.5 border-t border-border/60 text-[11px] flex items-center justify-between">
                        <span className="text-text-secondary text-[10px]">
                          {tp.hasSufficientData ? 'Verified evidence' : 'More data needed'}
                        </span>
                        <button
                          onClick={() => navigate('/create', { state: { prefillTopic: tp.topic } })}
                          className="font-semibold text-primary-600 hover:underline flex items-center gap-0.5"
                        >
                          <span>{tp.hasSufficientData ? 'Practice' : 'Assess'}</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. Daily View with Compact Monday-Sunday Selector */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-2.5">
              <div>
                <h3 className="text-[15px] font-bold text-text-primary tracking-tight">
                  Study Schedule
                </h3>
                <p className="text-[11px] text-text-secondary">
                  Focus on today's tasks or browse your weekly plan.
                </p>
              </div>

              {/* View Full Week Toggle */}
              <button
                type="button"
                onClick={() => setShowFullWeek(prev => !prev)}
                className="text-[12px] font-semibold text-primary-600 dark:text-primary-400 hover:underline self-start sm:self-auto flex items-center gap-1"
              >
                <span>{showFullWeek ? 'Show Daily Focus' : 'View Full Week'}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showFullWeek ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {/* Compact Day Selector (Horizontally scrollable on mobile) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {availableDays.map(day => {
                const dayTasksList = tasksByDay[day] || [];
                const isSelected = activeDay.toLowerCase() === day.toLowerCase() && !showFullWeek;
                const isToday = day.toLowerCase() === todayName.toLowerCase();
                const dayCompleted = dayTasksList.length > 0 && dayTasksList.every(t => t.completed);

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      setSelectedDay(day);
                      setShowFullWeek(false);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-[12px] font-semibold transition-all flex items-center gap-1.5 flex-shrink-0 border ${
                      isSelected
                        ? 'bg-primary-600 text-white border-primary-600 shadow-2xs'
                        : 'bg-surface text-text-secondary border-border hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-text-primary'
                    }`}
                  >
                    <span>{day.slice(0, 3)}</span>
                    {dayCompleted && (
                      <Check className={`w-3 h-3 ${isSelected ? 'text-white' : 'text-emerald-600'}`} />
                    )}
                    {isToday && !isSelected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Daily Tasks List View */}
            {!showFullWeek ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[12px] px-1 text-text-secondary font-medium">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-text-primary text-[13px]">{activeDay}</span>
                    {activeDay.toLowerCase() === todayName.toLowerCase() && (
                      <span className="px-1.5 py-0.2 text-[10px] font-bold uppercase rounded bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                        Today
                      </span>
                    )}
                  </div>
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-text-secondary" />
                    <span>{activeDayTotalMin}m scheduled</span>
                    <span>• {activeDayCompletedCount}/{activeDayTasks.length} done</span>
                  </span>
                </div>

                {activeDayTasks.length === 0 ? (
                  <div className="p-8 text-center text-text-secondary text-[12px] bg-surface border border-border rounded-xl">
                    No tasks scheduled for {activeDay}. Enjoy your rest day or practice ahead!
                  </div>
                ) : (
                  <div className="space-y-2">
                    {activeDayTasks.map(task => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        isUpdating={updatingTaskId === task.id}
                        onToggle={() => handleToggleTask(task)}
                        onAction={() => handleTaskAction(task)}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Collapsed Full Week View when explicitly expanded */
              <div className="space-y-5 fade-in">
                {availableDays.map(day => {
                  const dayTasks = tasksByDay[day] || [];
                  const isToday = day.toLowerCase() === todayName.toLowerCase();
                  const totalDayMin = dayTasks.reduce((acc, t) => acc + (t.estimatedDuration || 0), 0);

                  return (
                    <div key={day} className="space-y-2 border-b border-border/60 pb-3 last:border-b-0">
                      <div className="flex items-center justify-between px-1 text-[12px]">
                        <div className="flex items-center gap-2">
                          <span className={`font-bold ${isToday ? 'text-primary-600 dark:text-primary-400' : 'text-text-primary'}`}>
                            {day}
                          </span>
                          {isToday && (
                            <span className="px-1.5 py-0.2 text-[10px] font-bold uppercase rounded bg-primary-100 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300">
                              Today
                            </span>
                          )}
                        </div>
                        <span className="text-text-secondary font-medium">
                          {totalDayMin}m scheduled
                        </span>
                      </div>

                      <div className="space-y-2">
                        {dayTasks.map(task => (
                          <TaskCard
                            key={task.id}
                            task={task}
                            isUpdating={updatingTaskId === task.id}
                            onToggle={() => handleToggleTask(task)}
                            onAction={() => handleTaskAction(task)}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Setup / Edit Modal */}
      {showSetup && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="study-plan-modal-title"
        >
          {/* 1. Dedicated Full-screen Backdrop Layer */}
          <div 
            className="fixed inset-0 bg-slate-950/60 dark:bg-black/75 backdrop-blur-md transition-opacity duration-300"
            onClick={() => setShowSetup(false)}
            aria-hidden="true"
          />

          {/* 2. Premium Frosted Glassmorphism Modal Surface */}
          <div 
            className="relative z-10 w-full max-w-xl my-auto rounded-2xl overflow-hidden fade-in max-h-[92vh] flex flex-col transition-all
              bg-white/95 dark:bg-[#111726]/95 backdrop-blur-xl
              border border-slate-200/80 dark:border-slate-700/60
              shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3),0_0_0_1px_rgba(255,255,255,0.4)_inset]
              dark:shadow-[0_25px_65px_-15px_rgba(0,0,0,0.7),0_1px_0_0_rgba(255,255,255,0.08)_inset]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200/70 dark:border-slate-800/80 bg-white/40 dark:bg-slate-900/40 flex items-center justify-between flex-shrink-0">
              <div>
                <h3 id="study-plan-modal-title" className="text-[17px] font-bold text-text-primary tracking-tight">
                  {plan ? 'Update Study Plan Settings' : 'Create Personalized Study Plan'}
                </h3>
                <p className="text-[12px] text-text-secondary mt-0.5">
                  Specify your subject goal, daily duration, and optional deadline.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSetup(false)}
                aria-label="Close dialog"
                className="text-text-secondary hover:text-text-primary hover:bg-slate-100 dark:hover:bg-slate-800/60 p-1.5 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-violet-500/40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body & Form */}
            <form onSubmit={handleCreateOrUpdatePlan} className="flex-1 flex flex-col min-h-0 overflow-hidden">
              <div className="p-6 space-y-4 overflow-y-auto flex-1 overscroll-contain">
                {setupError && (
                  <AIErrorMessage 
                    error={setupError} 
                    onRetry={handleCreateOrUpdatePlan}
                    retryLoading={submittingSetup}
                  />
                )}

                {/* Goal */}
                <div className="space-y-1.5">
                  <label className="block text-[12px] font-bold text-text-primary uppercase tracking-wider">
                    Subject or Study Goal <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.goal}
                    onChange={(e) => setFormData({ ...formData, goal: e.target.value })}
                    placeholder="e.g. Master Tree and DP Algorithms"
                    className="w-full h-10 px-3.5 text-[13px] bg-white/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-xl text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 transition-all shadow-2xs"
                  />
                </div>

                {/* Plan Title (Optional) */}
                <div className="space-y-1.5">
                  <label className="block text-[12px] font-bold text-text-primary uppercase tracking-wider">
                    Plan Title <span className="text-[11px] font-normal text-text-secondary lowercase">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. Spring Exam Sprint"
                    className="w-full h-10 px-3.5 text-[13px] bg-white/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-xl text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 transition-all shadow-2xs"
                  />
                </div>

                {/* Daily Duration & Exam Date - Consistent alignment */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                  <div className="space-y-1.5">
                    <label className="block text-[12px] font-bold text-text-primary uppercase tracking-wider">
                      Daily Study Time <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.dailyMinutes}
                      onChange={(e) => setFormData({ ...formData, dailyMinutes: Number(e.target.value) })}
                      className="w-full h-10 px-3.5 pr-8 text-[13px] bg-white/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-xl text-text-primary focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 transition-all shadow-2xs cursor-pointer truncate"
                    >
                      <option value={30}>30 mins / day</option>
                      <option value={45}>45 mins / day (Recommended)</option>
                      <option value={60}>60 mins / day</option>
                      <option value={90}>90 mins / day</option>
                      <option value={120}>120 mins / day</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[12px] font-bold text-text-primary uppercase tracking-wider">
                      Exam Date <span className="text-[11px] font-normal text-text-secondary lowercase">(optional)</span>
                    </label>
                    <input
                      type="date"
                      value={formData.examDate}
                      min={new Date().toISOString().split('T')[0]}
                      onChange={(e) => setFormData({ ...formData, examDate: e.target.value })}
                      className="w-full h-10 px-3.5 text-[13px] bg-white/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-xl text-text-primary focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 transition-all shadow-2xs"
                    />
                  </div>
                </div>

                {/* Study Days Selector */}
                <div className="space-y-1.5">
                  <label className="block text-[12px] font-bold text-text-primary uppercase tracking-wider">
                    Designated Study Days <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {allWeekDays.map(day => {
                      const isSelected = formData.studyDays.includes(day);
                      return (
                        <button
                          type="button"
                          key={day}
                          onClick={() => toggleStudyDay(day)}
                          className={`px-3.5 py-1.5 text-[12px] font-semibold rounded-xl border transition-all focus:outline-none focus:ring-2 focus:ring-violet-500/30 ${
                            isSelected
                              ? 'bg-primary-600 text-white border-primary-600 shadow-xs'
                              : 'bg-white/60 dark:bg-slate-900/50 text-text-secondary border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:text-text-primary'
                          }`}
                        >
                          {day.slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Focus Topics */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[12px] font-bold text-text-primary uppercase tracking-wider">
                      Focus Topics <span className="text-[11px] font-normal text-text-secondary lowercase">(comma separated)</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={formData.focusTopics}
                    onChange={(e) => setFormData({ ...formData, focusTopics: e.target.value })}
                    placeholder="e.g. Binary Search Trees, Dynamic Programming, Graph Algorithms"
                    className="w-full h-10 px-3.5 text-[13px] bg-white/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-xl text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 transition-all shadow-2xs"
                  />
                  <p className="text-[11px] text-text-secondary leading-snug">
                    Preserves your selected focus areas. Any additional major concepts from your goal are automatically scheduled.
                  </p>
                </div>

                {/* Link saved quizzes - Deduplicated by stable ID */}
                {savedQuizzes.length > 0 && (
                  <div className="space-y-1.5 pt-0.5 pb-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-[12px] font-bold text-text-primary uppercase tracking-wider">
                        Connect Existing Course Quizzes
                      </label>
                      <span className="text-[11px] text-text-secondary font-medium">
                        {savedQuizzes.length} available
                      </span>
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-1.5 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 bg-slate-50/70 dark:bg-slate-950/40">
                      {savedQuizzes.map(q => {
                        const qIdStr = (q._id || q.id || q).toString();
                        const isChecked = formData.sourceQuizIds.some(id => (id || '').toString() === qIdStr);
                        return (
                          <label 
                            key={qIdStr} 
                            className={`flex items-center justify-between gap-2.5 text-[12px] cursor-pointer p-2 rounded-lg transition-colors border ${
                              isChecked 
                                ? 'bg-violet-50/80 dark:bg-violet-950/30 border-violet-200 dark:border-violet-900/60 text-text-primary font-medium' 
                                : 'border-transparent text-text-secondary hover:text-text-primary hover:bg-white/60 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setFormData(prev => ({ 
                                      ...prev, 
                                      sourceQuizIds: Array.from(new Set([...prev.sourceQuizIds, qIdStr]))
                                    }));
                                  } else {
                                    setFormData(prev => ({ 
                                      ...prev, 
                                      sourceQuizIds: prev.sourceQuizIds.filter(id => (id || '').toString() !== qIdStr)
                                    }));
                                  }
                                }}
                                className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-primary-600 focus:ring-primary-500/30 flex-shrink-0"
                              />
                              <span className="truncate">{q.title}</span>
                            </div>
                            {q.difficulty && (
                              <span className="text-[10px] uppercase font-bold px-1.5 py-0.2 rounded bg-slate-200/60 dark:bg-slate-800 text-text-secondary flex-shrink-0">
                                {q.difficulty}
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Stable Modal Footer outside scroll container */}
              <div className="px-6 py-3.5 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/60 flex items-center justify-end gap-2.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setShowSetup(false)}
                  className="px-4 py-2.5 text-[13px] font-semibold text-text-secondary hover:text-text-primary hover:bg-slate-100/70 dark:hover:bg-slate-800/50 rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingSetup}
                  className="px-5 py-2.5 text-[13px] font-semibold text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50 rounded-xl flex items-center gap-1.5 shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                >
                  {submittingSetup ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Generating Plan...</span>
                    </>
                  ) : (
                    <span>Save Plan</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// 5. Simplified Task Card Subcomponent
function TaskCard({ task, isUpdating, onToggle, onAction }) {
  const isDone = task.completed;

  // Evidence-based concise reason
  const showReason = task.reason && (
    task.reason.includes('mistake') || 
    task.reason.includes('error') || 
    task.reason.includes('accuracy') || 
    task.reason.includes('priority') ||
    task.reason.includes('exam')
  );

  return (
    <div 
      className={`p-3.5 rounded-xl border transition-all ${
        isDone 
          ? 'bg-gray-50/50 dark:bg-gray-900/20 border-border opacity-70' 
          : 'bg-surface border-border hover:border-gray-300 dark:hover:border-gray-700 shadow-2xs'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <button
            onClick={onToggle}
            disabled={isUpdating}
            className="mt-0.5 text-text-secondary hover:text-primary-600 transition-colors focus:outline-none flex-shrink-0"
            title={isDone ? 'Mark task incomplete' : 'Mark task complete'}
          >
            {isDone ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Circle className="w-4 h-4 text-gray-400 hover:text-gray-600" />
            )}
          </button>

          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-[13px] font-bold text-text-primary ${isDone ? 'line-through text-text-secondary' : ''}`}>
                {task.title}
              </span>
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.2 rounded bg-gray-100 dark:bg-gray-800 text-text-secondary">
                {task.topic}
              </span>
            </div>

            {task.instructions && (
              <p className="text-[12px] text-text-secondary leading-normal">
                {task.instructions}
              </p>
            )}

            {/* Display evidence-based reason only when valuable */}
            {showReason && !isDone && (
              <p className="text-[11px] text-violet-700 dark:text-violet-400 font-medium pt-0.5">
                {task.reason}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-[11px] font-semibold text-text-secondary bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-md flex items-center gap-1">
            <Clock className="w-3 h-3" /> {task.estimatedDuration}m
          </span>
          <button
            onClick={onAction}
            className="p-1 text-text-secondary hover:text-primary-600 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
            title="Practice or study this topic"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
