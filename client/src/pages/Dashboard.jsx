import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Plus, 
  BookOpen, 
  ChevronRight, 
  ChevronDown,
  Target, 
  Zap, 
  Loader2, 
  ArrowUpRight, 
  Compass, 
  LayoutGrid, 
  CalendarDays, 
  Activity,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  Info,
  Search,
  Layers
} from 'lucide-react';
import axios from 'axios';

function Dashboard() {
  const [attempts, setAttempts] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [practicing, setPracticing] = useState(null);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [showAllTopics, setShowAllTopics] = useState(false);
  const [topicSearch, setTopicSearch] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const [historyRes, analyticsRes] = await Promise.all([
          axios.get(`${apiUrl}/attempts`),
          axios.get(`${apiUrl}/analytics`)
        ]);
        setAttempts(historyRes.data || []);
        setAnalytics(analyticsRes.data || null);
      } catch (err) {
        console.error('Failed to load dashboard data', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handlePracticeTopic = async (topic) => {
    if (!topic || practicing) return;
    setPracticing(topic);
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const res = await axios.post(`${apiUrl}/quizzes/practice`, { topic });
      navigate(`/play/${res.data.quizId}`);
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.error || 'Failed to generate practice quiz.');
      setPracticing(null);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  // Activity Timeline (Last 7 Days)
  const getActivityTimeline = () => {
    const timeline = [];
    const today = new Date();
    // Normalize today to local midnight for consistent day stepping
    today.setHours(0, 0, 0, 0);

    const formatLocalDateKey = (d) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    // Pre-aggregate attempts count by local date key
    const attemptCountsByDate = {};
    attempts.forEach(a => {
      if (!a.createdAt) return;
      const aDate = new Date(a.createdAt);
      const key = formatLocalDateKey(aDate);
      attemptCountsByDate[key] = (attemptCountsByDate[key] || 0) + 1;
    });

    for (let i = 6; i >= 0; i--) {
      const targetDate = new Date(today);
      targetDate.setDate(today.getDate() - i);
      
      const key = formatLocalDateKey(targetDate);
      const count = attemptCountsByDate[key] || 0;
      const label = targetDate.toLocaleDateString(undefined, { weekday: 'short' });
      const fullDate = targetDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      
      timeline.push({ 
        dateKey: key, 
        label, 
        fullDate, 
        count,
        isToday: i === 0 
      });
    }
    return timeline;
  };

  // Formal Score Trend
  const getFormalScoreTrend = () => {
    const formalAttempts = [...attempts].reverse().filter(a => !a.isPractice);
    return formalAttempts.slice(-8).map(a => ({
      score: a.percentage,
      date: new Date(a.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      quizTitle: a.quizId?.title || 'Assessment'
    }));
  };

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center min-h-[50vh] text-text-secondary fade-in">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600 mb-3" />
        <p className="text-[14px] font-medium">Loading learning analytics...</p>
      </div>
    );
  }

  const primaryRecommendation = analytics?.recommendations?.[0];
  const allTopics = analytics?.allTopics || [];
  const activityTimeline = getActivityTimeline();
  const scoreTrend = getFormalScoreTrend();
  const maxActivity = Math.max(...activityTimeline.map(t => t.count), 1);
  const streakDays = analytics?.streak || 0;

  // Evaluate Topic Status
  const getTopicStatus = (t) => {
    if (t.total < 3) {
      return {
        key: 'NEEDS_DATA',
        label: 'Not Enough Data',
        badge: 'bg-slate-100 dark:bg-slate-800/80 text-text-secondary border-border',
        textColor: 'text-text-secondary',
        description: `Answered ${t.total} question${t.total === 1 ? '' : 's'}. Complete at least 3 questions to evaluate mastery reliably.`
      };
    }
    if (t.accuracy >= 80) {
      return {
        key: 'STRONG',
        label: 'Strong',
        badge: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-700/60 text-emerald-700 dark:text-emerald-300',
        textColor: 'text-emerald-600 dark:text-emerald-400',
        description: `Demonstrated mastery at ${t.accuracy}% accuracy (${t.correct} of ${t.total} correct).`
      };
    }
    if (t.accuracy >= 60) {
      return {
        key: 'REVIEW',
        label: 'Review',
        badge: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-700/60 text-amber-700 dark:text-amber-300',
        textColor: 'text-amber-600 dark:text-amber-400',
        description: `Moderate accuracy at ${t.accuracy}% (${t.correct} of ${t.total} correct). Practice to reinforce understanding.`
      };
    }
    return {
      key: 'PRACTICE',
      label: 'Needs Practice',
      badge: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-700/60 text-rose-700 dark:text-rose-300',
      textColor: 'text-rose-600 dark:text-rose-400',
      description: `Low accuracy at ${t.accuracy}% (${t.correct} of ${t.total} correct). Recommended for focused review.`
    };
  };

  // Filter topics by search query
  const filteredTopics = allTopics.filter(t => 
    t.topic.toLowerCase().includes(topicSearch.toLowerCase().trim())
  );

  // Show at most 5 priority topics initially unless "View All Topics" is expanded
  const displayedTopics = showAllTopics ? filteredTopics : filteredTopics.slice(0, 5);
  const selectedTopicData = allTopics.find(t => t.topic === selectedTopic);
  const selectedStatus = selectedTopicData ? getTopicStatus(selectedTopicData) : null;

  return (
    <div className="fade-in space-y-8 pb-16">
      
      {/* 1. Header & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[12px] font-semibold text-primary-700 dark:text-primary-400 uppercase tracking-wider">
              Student Dashboard
            </span>
          </div>
          <h1 className="text-[26px] sm:text-[30px] font-bold text-text-primary tracking-tight">
            {getGreeting()}, Learner
          </h1>
          <p className="text-[14px] text-text-secondary">
            Track mastery, target weak spots, and practice adaptive questions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/create"
            className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-4 py-2.5 rounded-xl text-[14px] font-medium transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
          >
            <Plus className="w-4 h-4" />
            <span>Create Quiz</span>
          </Link>
          <Link
            to="/graph"
            className="inline-flex items-center gap-2 bg-surface hover:bg-gray-50 dark:hover:bg-gray-800/60 border border-border text-text-secondary hover:text-text-primary px-4 py-2.5 rounded-xl text-[14px] font-medium transition-colors"
          >
            <Compass className="w-4 h-4" />
            <span>Knowledge Map</span>
          </Link>
        </div>
      </div>

      {/* 2. Focused Learning Mission Card */}
      <div className="bg-gradient-to-r from-primary-500/10 via-surface to-surface dark:from-primary-950/30 dark:via-surface-elevated/70 dark:to-surface-elevated/50 border border-primary-500/20 dark:border-primary-500/30 rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-xl bg-primary-500/15 dark:bg-primary-900/40 border border-primary-500/30 dark:border-primary-500/40 flex items-center justify-center flex-shrink-0 text-primary-600 dark:text-primary-300 shadow-2xs">
              <Zap className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-primary-700 dark:text-primary-300 uppercase tracking-wider">
                  Recommended Next Step
                </span>
              </div>
              <h2 className="text-[16px] sm:text-[17px] font-bold text-text-primary leading-snug break-words">
                {primaryRecommendation ? primaryRecommendation.title : 'Generate Your First Quiz'}
              </h2>
              <p className="text-[13px] text-text-secondary leading-relaxed max-w-3xl">
                {primaryRecommendation 
                  ? (primaryRecommendation.reason || primaryRecommendation.description || "Review this topic to build your mastery and correct recent mistakes.") 
                  : 'Add your study notes or upload a PDF to kickstart your personalized topic mastery map.'}
              </p>
            </div>
          </div>

          <div className="flex-shrink-0 w-full md:w-auto pt-1 md:pt-0">
            {primaryRecommendation?.topic ? (
              <button
                onClick={() => handlePracticeTopic(primaryRecommendation.topic)}
                disabled={practicing === primaryRecommendation.topic}
                className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-5 py-2.5 rounded-xl text-[13px] font-semibold transition-colors shadow-sm disabled:opacity-70 focus:outline-none focus:ring-2 focus:ring-primary-500/40"
              >
                {practicing === primaryRecommendation.topic ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Target className="w-4 h-4" />
                )}
                <span>Practice {primaryRecommendation.topic}</span>
              </button>
            ) : (
              <Link
                to={primaryRecommendation?.route || "/create"}
                className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-5 py-2.5 rounded-xl text-[13px] font-semibold transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500/40"
              >
                <span>{primaryRecommendation?.action || "Get Started"}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* 3. Performance Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { 
            icon: Target, 
            label: 'Average Score', 
            value: attempts.length > 0 ? `${analytics?.averageScore || 0}%` : '—', 
            helper: attempts.length > 0 ? 'Across completed quizzes' : 'No quiz data yet',
            color: 'text-primary-600 dark:text-primary-400',
            bg: 'bg-primary-50 dark:bg-primary-950/40'
          },
          { 
            icon: Zap, 
            label: 'Active Streak', 
            value: `${streakDays} ${streakDays === 1 ? 'day' : 'days'}`, 
            helper: streakDays > 0 ? 'Keep it going today' : 'Take a quiz to start',
            color: 'text-amber-500',
            bg: 'bg-amber-50 dark:bg-amber-950/40'
          },
          { 
            icon: BookOpen, 
            label: 'Quizzes Taken', 
            value: analytics?.formalCount || 0, 
            helper: `${attempts.length} total attempt${attempts.length === 1 ? '' : 's'} recorded`,
            color: 'text-blue-500',
            bg: 'bg-blue-50 dark:bg-blue-950/40'
          },
          { 
            icon: CheckCircle2, 
            label: 'Overall Accuracy', 
            value: attempts.length > 0 ? `${analytics?.overallAccuracy || 0}%` : '—', 
            helper: 'Correct answers ratio',
            color: 'text-emerald-500',
            bg: 'bg-emerald-50 dark:bg-emerald-950/40'
          }
        ].map((stat, i) => (
          <div 
            key={i} 
            className="bg-surface border border-border p-5 rounded-2xl shadow-sm flex flex-col justify-between h-[124px] hover:border-primary-200 dark:hover:border-primary-800 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-text-secondary uppercase tracking-wider">
                {stat.label}
              </span>
              <div className={`w-7 h-7 rounded-lg ${stat.bg} ${stat.color} flex items-center justify-center`}>
                <stat.icon className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="text-[24px] sm:text-[26px] font-bold text-text-primary tracking-tight leading-none mb-1">
                {stat.value}
              </div>
              <p className="text-[11px] text-text-secondary truncate">
                {stat.helper}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* 4. Two-Column Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Left 2 Cols: Simplified Compact Topic Mastery List & Score Trend */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Redesigned Clean & Compact Topic Mastery List */}
          <div className="bg-surface border border-border rounded-2xl shadow-sm p-6 sm:p-7">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-border">
              <div>
                <h2 className="text-[17px] font-bold text-text-primary flex items-center gap-2">
                  <Compass className="w-5 h-5 text-primary-600" />
                  <span>Topic Mastery</span>
                </h2>
                <p className="text-[12px] text-text-secondary mt-0.5">
                  Priority learning topics. Minimum 3 questions required to reliably evaluate mastery.
                </p>
              </div>

              {allTopics.length > 5 && (
                <div className="relative w-full sm:w-48">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
                  <input
                    type="text"
                    placeholder="Search topics..."
                    value={topicSearch}
                    onChange={(e) => setTopicSearch(e.target.value)}
                    className="w-full h-8 pl-8 pr-3 text-[12px] bg-gray-50 dark:bg-gray-900 border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-500 placeholder:text-text-secondary"
                  />
                </div>
              )}
            </div>

            {/* Informational Guidance Notice (Explained Once, Eliminates Clutter) */}
            <div className="mb-4 px-3.5 py-2.5 bg-gray-50/80 dark:bg-gray-900/30 border border-border rounded-xl flex items-center justify-between text-[12px] text-text-secondary">
              <span className="flex items-center gap-1.5 font-medium">
                <Info className="w-4 h-4 text-primary-600 dark:text-primary-400 flex-shrink-0" />
                <span>Showing {displayedTopics.length} of {allTopics.length} curriculum topics</span>
              </span>
              <div className="flex items-center gap-2 text-[11px] font-medium hidden sm:flex">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Strong (≥80%)</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500"></span> Review</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500"></span> Needs Practice</span>
              </div>
            </div>
            
            {allTopics.length === 0 ? (
              <div className="py-12 px-4 border border-dashed border-border rounded-xl text-center bg-gray-50/50 dark:bg-gray-900/20 flex flex-col items-center justify-center">
                <div className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-gray-800 text-text-secondary flex items-center justify-center mb-3">
                  <Compass className="w-6 h-6" />
                </div>
                <h3 className="text-[15px] font-semibold text-text-primary mb-1">No Topic Data Yet</h3>
                <p className="text-[13px] text-text-secondary max-w-sm mb-4">
                  Take your first quiz to extract topics and track accuracy over time.
                </p>
                <Link
                  to="/create"
                  className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-[13px] font-medium transition-colors"
                >
                  Create First Quiz
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {displayedTopics.map((topic) => {
                  const status = getTopicStatus(topic);
                  const isSelected = selectedTopic === topic.topic;
                  const hasEnoughData = topic.total >= 3;

                  return (
                    <div 
                      key={topic.topic}
                      onClick={() => setSelectedTopic(isSelected ? null : topic.topic)}
                      className={`border rounded-xl p-3.5 transition-all cursor-pointer ${
                        isSelected 
                          ? 'bg-primary-50/50 dark:bg-primary-950/20 border-primary-300 dark:border-primary-700 ring-1 ring-primary-300 dark:ring-primary-700' 
                          : 'bg-surface border-border hover:border-gray-300 dark:hover:border-gray-700 hover:bg-gray-50/40 dark:hover:bg-gray-900/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-text-secondary flex-shrink-0 font-semibold text-[12px]">
                            {topic.topic.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-[14px] font-semibold text-text-primary truncate">
                              {topic.topic}
                            </h3>
                            <span className="text-[11px] text-text-secondary">
                              {topic.total} question{topic.total === 1 ? '' : 's'} answered
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 flex-shrink-0">
                          {hasEnoughData ? (
                            <div className="text-right">
                              <span className="text-[14px] font-bold text-text-primary block leading-none">
                                {topic.accuracy}%
                              </span>
                              <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded border ${status.badge}`}>
                                {status.label}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[10px] font-semibold text-text-secondary px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 border border-border">
                              Not Enough Data
                            </span>
                          )}
                          <ChevronDown className={`w-4 h-4 text-text-secondary transition-transform ${isSelected ? 'rotate-180' : ''}`} />
                        </div>
                      </div>

                      {/* Expandable Topic Details Section */}
                      {isSelected && (
                        <div className="mt-3.5 pt-3.5 border-t border-border space-y-3 fade-in">
                          <div className="p-3 bg-surface border border-border rounded-lg text-[12px] text-text-secondary space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-text-primary">Performance Breakdown:</span>
                              <span>{topic.correct} correct, {topic.total - topic.correct} incorrect</span>
                            </div>
                            <p className="leading-relaxed text-[12px] text-text-secondary">
                              {status.description}
                            </p>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-text-secondary">
                              Ready to test or reinforce this topic?
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handlePracticeTopic(topic.topic);
                              }}
                              disabled={practicing === topic.topic}
                              className="px-3.5 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-[12px] font-semibold transition-colors flex items-center gap-1.5 shadow-xs"
                            >
                              {practicing === topic.topic ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Target className="w-3.5 h-3.5" />
                              )}
                              <span>Practice Topic</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {filteredTopics.length === 0 && (
                  <div className="py-6 text-center text-[13px] text-text-secondary">
                    No topics found matching "{topicSearch}".
                  </div>
                )}
              </div>
            )}

            {/* Functional View All Topics Control */}
            {allTopics.length > 5 && !topicSearch && (
              <div className="mt-4 pt-3 border-t border-border text-center">
                <button
                  type="button"
                  onClick={() => setShowAllTopics(prev => !prev)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold text-primary-600 dark:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-950/40 rounded-xl transition-colors focus:outline-none"
                >
                  <span>{showAllTopics ? 'Show Less Topics' : `View All Topics (${allTopics.length})`}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${showAllTopics ? 'rotate-180' : ''}`} />
                </button>
              </div>
            )}
          </div>

          {/* Performance Trends Chart */}
          <div className="bg-surface border border-border rounded-2xl shadow-sm p-6 sm:p-7">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-border">
              <div>
                <h2 className="text-[17px] font-bold text-text-primary flex items-center gap-2">
                  <Activity className="w-5 h-5 text-primary-600" />
                  <span>Recent Assessment Trend</span>
                </h2>
                <p className="text-[12px] text-text-secondary mt-0.5">
                  Percentage scores on completed standard and adaptive quizzes.
                </p>
              </div>

              {analytics?.trendDirection === 'Improving' && (
                <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-full">
                  <ArrowUpRight className="w-3.5 h-3.5" /> Improving
                </span>
              )}
            </div>
            
            {scoreTrend.length > 0 ? (
              <div className="space-y-4">
                <div className="h-[140px] flex items-end gap-2.5 sm:gap-4 px-2 pt-4 relative">
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-20">
                    {[100, 75, 50, 25, 0].map(y => (
                      <div key={y} className="border-b border-dashed border-text-secondary w-full relative">
                        <span className="absolute -left-1 -top-2 text-[10px] text-text-secondary -translate-x-full pr-1">{y}%</span>
                      </div>
                    ))}
                  </div>
                  
                  {scoreTrend.map((trend, i) => (
                    <div key={i} className="relative flex-1 flex flex-col justify-end items-center h-full group z-10">
                      <div className="absolute -top-8 opacity-0 group-hover:opacity-100 transition-opacity bg-gray-900 text-white text-[11px] font-semibold px-2 py-1 rounded shadow-md pointer-events-none whitespace-nowrap z-20">
                        {trend.score}% • {trend.quizTitle}
                      </div>
                      <div 
                        className="w-full max-w-[36px] bg-primary-200 dark:bg-primary-900/60 group-hover:bg-primary-500 rounded-t transition-colors border-x border-t border-primary-300 dark:border-primary-700"
                        style={{ height: `${Math.max(8, trend.score)}%` }}
                      />
                      <span className="text-[10px] text-text-secondary truncate w-full text-center mt-2">
                        {trend.date}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-[13px] text-text-secondary h-[130px] flex items-center justify-center border border-dashed border-border rounded-xl bg-gray-50/40 dark:bg-gray-900/20">
                Complete at least one formal quiz to visualize your score progression.
              </div>
            )}
          </div>
        </div>

        {/* Right Col: Timeline & History */}
        <div className="space-y-6">
          
          {/* 7-Day Activity Calendar */}
          <div className="bg-surface border border-border rounded-2xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-[16px] font-bold text-text-primary flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-primary-600" />
                <span>7-Day Activity</span>
              </h2>
              <span className="text-[11px] font-semibold text-text-secondary">
                {activityTimeline.reduce((sum, d) => sum + d.count, 0)} completed
              </span>
            </div>
            <p className="text-[12px] text-text-secondary mb-5">
              Daily quiz participation over the last seven days.
            </p>

            {/* 7 Visible, Equal-Sized Calendar Day Cells */}
            <div className="grid grid-cols-7 gap-2 pt-1 pb-2">
              {activityTimeline.map((day, i) => {
                // Determine clear visual state based on count and current day
                let cellColor = '';
                if (day.isToday) {
                  if (day.count >= 4) {
                    cellColor = 'bg-primary-700 text-white border-primary-400 font-bold shadow-2xs';
                  } else if (day.count >= 2) {
                    cellColor = 'bg-primary-600 text-white border-primary-400 font-bold shadow-2xs';
                  } else if (day.count === 1) {
                    cellColor = 'bg-primary-500/25 dark:bg-primary-500/30 text-primary-800 dark:text-primary-100 border-primary-500/60 font-semibold';
                  } else {
                    // Current day without activity: restrained violet surface, subtle primary border
                    cellColor = 'bg-primary-500/10 dark:bg-primary-500/15 border-primary-500/40 dark:border-primary-500/50 text-primary-700 dark:text-primary-300 font-semibold';
                  }
                } else {
                  if (day.count >= 4) {
                    cellColor = 'bg-primary-700 text-white border-primary-600 font-bold shadow-2xs';
                  } else if (day.count >= 2) {
                    cellColor = 'bg-primary-600 text-white border-primary-500 font-semibold shadow-2xs';
                  } else if (day.count === 1) {
                    cellColor = 'bg-primary-500/20 dark:bg-primary-500/25 text-primary-800 dark:text-primary-200 border-primary-500/40 font-semibold';
                  } else {
                    // Inactive day: clear neutral elevated surface
                    cellColor = 'bg-surface-elevated/70 dark:bg-surface-elevated/50 border-border text-text-muted font-medium';
                  }
                }

                return (
                  <div key={i} className="flex flex-col items-center gap-1.5 group relative">
                    {/* Tooltip on hover/focus */}
                    <div className="absolute -top-8 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity bg-gray-900 text-white text-[11px] font-medium px-2.5 py-1 rounded-lg whitespace-nowrap z-30 shadow-md pointer-events-none">
                      {day.count} quiz{day.count === 1 ? '' : 'zes'} • {day.fullDate} {day.isToday ? '(Today)' : ''}
                    </div>

                    {/* Weekday Label */}
                    <span className={`text-[11px] uppercase tracking-wider transition-colors ${
                      day.isToday 
                        ? 'font-bold text-primary-700 dark:text-primary-300' 
                        : 'font-semibold text-text-secondary'
                    }`}>
                      {day.label.slice(0, 3)}
                    </span>

                    {/* Visible Activity Cell */}
                    <div 
                      tabIndex={0}
                      aria-label={`${day.count} quizzes completed on ${day.fullDate}${day.isToday ? ' (Today)' : ''}`}
                      className={`w-full aspect-square max-w-[40px] rounded-xl border flex items-center justify-center transition-all ${cellColor} hover:scale-105 cursor-default focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60`}
                    >
                      <span className="text-[12px] leading-none text-center">
                        {day.count}
                      </span>
                    </div>

                    {/* Consistent Date Label */}
                    <span className={`text-[10px] leading-tight text-center ${
                      day.isToday 
                        ? 'font-semibold text-primary-700 dark:text-primary-300' 
                        : 'text-text-muted'
                    }`}>
                      {day.isToday ? 'Today' : (day.fullDate.split(' ')[1] || '')}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Subtle Activity Summary / Accurate Legend */}
            <div className="mt-3 pt-3 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-text-secondary">
              <span>{activityTimeline.reduce((sum, d) => sum + d.count, 0) > 0 ? 'Active participation logged' : 'No quizzes completed this week yet'}</span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-text-muted">Levels:</span>
                <div className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-surface-elevated/70 dark:bg-surface-elevated/50 border border-border" title="0 quizzes" />
                  <span className="text-[10px]">0</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-primary-500/25 border border-primary-500/40" title="1 quiz" />
                  <span className="text-[10px]">1</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-primary-600 border border-primary-500" title="2-3 quizzes" />
                  <span className="text-[10px]">2-3</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-primary-700 border border-primary-600" title="4+ quizzes" />
                  <span className="text-[10px]">4+</span>
                </div>
              </div>
            </div>
          </div>

          {/* Recent History List */}
          <div className="bg-surface border border-border rounded-2xl shadow-sm overflow-hidden">
            <div className="p-5 border-b border-border flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-text-primary flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-primary-600" />
                <span>Recent History</span>
              </h2>
              <span className="text-[11px] text-text-secondary font-medium">
                {attempts.length} logged
              </span>
            </div>
            
            {attempts.length === 0 ? (
              <div className="p-8 text-center flex flex-col items-center">
                <BookOpen className="w-8 h-8 text-text-secondary/50 mb-2" />
                <p className="text-[13px] text-text-secondary font-medium">No quiz history available yet.</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {attempts.slice(0, 6).map((attempt) => (
                  <div 
                    key={attempt._id} 
                    onClick={() => attempt.quizId?._id && navigate(`/play/${attempt.quizId._id}`)} 
                    className="p-3.5 sm:p-4 hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors group cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-[13px] font-semibold text-text-primary truncate group-hover:text-primary-700 dark:group-hover:text-primary-400 transition-colors">
                        {attempt.quizId?.title || (attempt.isPractice ? 'Practice Session' : 'Completed Quiz')}
                      </span>
                      <div className="flex items-center gap-2 mt-0.5">
                        {attempt.isPractice && (
                          <span className="text-[9px] font-bold tracking-wider uppercase text-purple-700 bg-purple-100 dark:bg-purple-950/60 dark:text-purple-300 px-1.5 py-0.5 rounded">
                            Practice
                          </span>
                        )}
                        <span className="text-[11px] text-text-secondary">
                          {new Date(attempt.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 flex-shrink-0">
                      <span className={`text-[13px] font-bold ${
                        attempt.percentage >= 80 
                          ? 'text-emerald-600 dark:text-emerald-400' 
                          : attempt.percentage >= 60 
                            ? 'text-amber-600 dark:text-amber-400' 
                            : 'text-rose-600 dark:text-rose-400'
                      }`}>
                        {attempt.percentage}%
                      </span>
                      <ChevronRight className="w-4 h-4 text-text-secondary group-hover:text-primary-600 transition-colors" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
