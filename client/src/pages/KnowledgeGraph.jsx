import { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Network, 
  BookOpen, 
  CheckCircle2, 
  AlertCircle, 
  Target, 
  ArrowRight, 
  Layers, 
  Loader2, 
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Info,
  Search,
  Filter,
  Calendar,
  Repeat,
  Sparkles,
  Link2,
  HelpCircle,
  ExternalLink,
  ShieldCheck,
  Check
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AIErrorMessage from '../components/AIErrorMessage';

export default function KnowledgeGraph() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [selectedEdge, setSelectedEdge] = useState(null);
  const [filterStatus, setFilterStatus] = useState('ALL'); // ALL, STRONG, REVIEW, PRACTICE, NEEDS_DATA
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllTopics, setShowAllTopics] = useState(false);

  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError('');
      const res = await axios.get(`${apiUrl}/analytics`);
      setData(res.data);
      if (res.data?.allTopics?.length > 0) {
        setSelectedTopic(res.data.allTopics[0].topic);
      }
    } catch (err) {
      console.error('Failed to load Knowledge Map analytics', err);
      setError('Failed to load learning map data. Please check connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleActionClick = (action) => {
    if (!action) return;
    if (action.type === 'PRACTICE' || action.type === 'COLLECT_DATA' || action.type === 'MAINTAIN') {
      navigate('/create', { state: { prefillTopic: selectedTopic } });
    } else if (action.route) {
      navigate(action.route);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col justify-center items-center min-h-[60vh] text-text-secondary fade-in">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600 mb-3" />
        <p className="text-[14px] font-medium">Constructing your Explainable Learning Map...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-xl mx-auto mt-16 fade-in">
        <AIErrorMessage 
          error={error} 
          onRetry={fetchData}
        />
      </div>
    );
  }

  const allTopics = data?.allTopics || [];
  const topicEdges = data?.topicEdges || [];

  if (allTopics.length === 0) {
    return (
      <div className="max-w-xl mx-auto mt-16 p-10 bg-surface border border-border rounded-2xl text-center shadow-sm fade-in">
        <div className="w-14 h-14 bg-primary-50 dark:bg-primary-950/40 rounded-2xl border border-primary-100 dark:border-primary-900/50 flex items-center justify-center mx-auto mb-4 text-primary-600 dark:text-primary-400">
          <Network className="w-7 h-7" />
        </div>
        <h2 className="text-[20px] font-bold text-text-primary mb-2">Learning Map is Empty</h2>
        <p className="text-[14px] text-text-secondary leading-relaxed mb-6">
          The Explainable Learning Map builds real relationship graphs from your submitted quizzes and revision milestones. Complete your first quiz to begin tracking topic relationships.
        </p>
        <button
          onClick={() => navigate('/create')}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-[14px] font-semibold transition-colors shadow-sm"
        >
          <span>Create First Quiz</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  // Topic Category and Visual Styling helper
  const getTopicCategory = (topic) => {
    if (!topic.hasSufficientEvidence || topic.total < 3) {
      return {
        key: 'NEEDS_DATA',
        label: 'Not enough data',
        badge: 'bg-gray-100 dark:bg-gray-800 text-text-secondary border-border',
        textColor: 'text-text-secondary',
        description: `Only ${topic.total} question${topic.total === 1 ? '' : 's'} answered (${topic.correct} correct, ${topic.incorrect} missed). Insufficient observations to make a reliable assessment (minimum 3 required).`
      };
    }
    if (topic.accuracy >= 80) {
      return {
        key: 'STRONG',
        label: 'Strong performance',
        badge: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300',
        textColor: 'text-emerald-600 dark:text-emerald-400',
        description: `Sufficient observations support strong performance at ${topic.accuracy}% (${topic.correct} of ${topic.total} questions answered correctly).`
      };
    }
    if (topic.accuracy >= 60) {
      return {
        key: 'DEVELOPING',
        label: 'Developing',
        badge: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300',
        textColor: 'text-amber-600 dark:text-amber-400',
        description: `Evidence shows progress at ${topic.accuracy}% (${topic.correct} correct, ${topic.incorrect} missed), but does not justify a strong mastery claim. Continued practice recommended.`
      };
    }
    return {
      key: 'PRACTICE',
      label: 'Needs practice',
      badge: 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300',
      textColor: 'text-rose-600 dark:text-rose-400',
      description: `Observed performance indicates difficulty at ${topic.accuracy}% accuracy (${topic.incorrect} missed questions). High-priority targeted reinforcement needed.`
    };
  };

  // Filter topics
  const filteredTopics = allTopics.filter(t => {
    const cat = getTopicCategory(t);
    const matchesFilter = filterStatus === 'ALL' || cat.key === filterStatus;
    const matchesSearch = t.topic.toLowerCase().includes(searchQuery.toLowerCase().trim());
    return matchesFilter && matchesSearch;
  });

  const displayedTopics = showAllTopics || searchQuery ? filteredTopics : filteredTopics.slice(0, 5);
  const selectedNode = allTopics.find(t => t.topic === selectedTopic) || allTopics[0];
  const selectedCat = getTopicCategory(selectedNode);

  // Related Co-occurring Connections for the selected node
  const relatedConnections = topicEdges.filter(
    e => e.source === selectedNode.topic || e.target === selectedNode.topic
  );

  return (
    <div className="fade-in space-y-6 pb-20">
      
      {/* 1. Header & Purpose */}
      <div className="border-b border-border pb-6">
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300 border border-violet-200 dark:border-violet-800">
            Explainable Learning Map
          </span>
          <span className="text-[12px] text-text-secondary font-medium">Evidence Grounded</span>
        </div>
        <h1 className="text-[26px] sm:text-[30px] font-bold text-text-primary tracking-tight">
          Curriculum & Knowledge Map
        </h1>
        <p className="text-[14px] text-text-secondary mt-1 max-w-3xl leading-relaxed">
          Inspect honest topic mastery, evidence confidence, relationship semantics, and next recommended actions without fabricated prerequisites.
        </p>

        {/* Status Legend */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5 text-[12px]">
          <span className="font-semibold text-text-primary text-[11px] uppercase tracking-wider mr-1">
            Status Legend:
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Strong performance (≥80%, ≥3q)
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-medium">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span> Developing (60-79%)
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 font-medium">
            <span className="w-2 h-2 rounded-full bg-rose-500"></span> Needs practice (&lt;60%)
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-800 border border-border text-text-secondary font-medium">
            <span className="w-2 h-2 rounded-full bg-gray-400"></span> Not enough data (&lt;3q)
          </span>
        </div>
      </div>

      {/* 2. Topic Explorer & Detail Inspection Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Left Column: Topics List, Search & Filter */}
        <div className="lg:col-span-2 bg-surface border border-border rounded-2xl shadow-sm p-6 sm:p-7 space-y-4">
          
          {/* Controls Bar: Search & Status Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
              <input
                type="text"
                placeholder="Search topic names..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-9 pl-9 pr-3 text-[13px] bg-gray-50 dark:bg-gray-900 border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary-500 placeholder:text-text-secondary"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { label: 'All', val: 'ALL' },
                { label: 'Strong', val: 'STRONG' },
                { label: 'Developing', val: 'DEVELOPING' },
                { label: 'Needs Practice', val: 'PRACTICE' },
                { label: 'Not Enough Data', val: 'NEEDS_DATA' }
              ].map(tab => (
                <button
                  key={tab.val}
                  onClick={() => setFilterStatus(tab.val)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                    filterStatus === tab.val
                      ? 'bg-primary-600 text-white shadow-xs'
                      : 'bg-gray-100 dark:bg-gray-800 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-[12px] text-text-secondary font-medium">
            <span>Showing {displayedTopics.length} of {allTopics.length} tracked topics</span>
            <span>Click any topic to view evidence details</span>
          </div>

          {/* Topics List */}
          <div className="space-y-2">
            {displayedTopics.map((item) => {
              const cat = getTopicCategory(item);
              const isSelected = selectedTopic === item.topic;

              return (
                <div
                  key={item.topic}
                  onClick={() => {
                    setSelectedTopic(item.topic);
                    setSelectedEdge(null);
                  }}
                  className={`border rounded-xl p-3.5 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-primary-50/50 dark:bg-primary-950/20 border-primary-500 dark:border-primary-600 ring-1 ring-primary-500'
                      : 'bg-surface border-border hover:border-gray-300 dark:hover:border-gray-700 hover:bg-gray-50/50 dark:hover:bg-gray-900/20'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-800 text-text-secondary flex items-center justify-center font-bold text-[12px] flex-shrink-0">
                      {item.topic.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className={`text-[14px] font-semibold truncate ${
                          isSelected ? 'text-primary-700 dark:text-primary-300' : 'text-text-primary'
                        }`}>
                          {item.topic}
                        </h3>
                        {item.revision && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300 font-medium">
                            {item.revision.intervalDays}d interval
                          </span>
                        )}
                        {item.isInActiveStudyPlan && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-medium">
                            In Plan
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-text-secondary">
                        {item.total} question{item.total === 1 ? '' : 's'} recorded • {item.correct} correct, {item.incorrect} missed
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    {item.hasSufficientEvidence ? (
                      <div className="text-right">
                        <span className="text-[14px] font-bold text-text-primary block leading-none">
                          {item.accuracy}%
                        </span>
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded border ${cat.badge}`}>
                          {cat.label}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[10px] font-semibold text-text-secondary px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 border border-border">
                        Needs Data ({item.total}/3q)
                      </span>
                    )}
                    <ChevronRight className={`w-4 h-4 transition-transform ${isSelected ? 'text-primary-600' : 'text-text-secondary'}`} />
                  </div>
                </div>
              );
            })}

            {filteredTopics.length === 0 && (
              <div className="py-8 text-center text-[13px] text-text-secondary">
                No topics matched the selected filter or search query.
              </div>
            )}
          </div>

          {/* View All Topics Control */}
          {allTopics.length > 5 && !searchQuery && (
            <div className="pt-3 border-t border-border text-center">
              <button
                type="button"
                onClick={() => setShowAllTopics(prev => !prev)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold text-primary-600 dark:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-950/40 rounded-xl transition-colors focus:outline-none"
              >
                <span>{showAllTopics ? 'Show Priority Topics (5)' : `View All Topics (${allTopics.length})`}</span>
                <ChevronDown className={`w-4 h-4 transition-transform ${showAllTopics ? 'rotate-180' : ''}`} />
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Deep Topic Inspection Details Panel */}
        <div className="bg-surface border border-border rounded-2xl shadow-sm p-6 sticky top-20 space-y-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${selectedCat.badge}`}>
                {selectedCat.label}
              </span>
              {selectedNode.revision && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300 border border-violet-200 dark:border-violet-800">
                  Spaced Repetition Active
                </span>
              )}
            </div>
            <h2 className="text-[18px] sm:text-[20px] font-bold text-text-primary tracking-tight leading-snug break-words">
              {selectedNode.topic}
            </h2>
          </div>

          {/* Verified Evidence Metrics */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 bg-gray-50 dark:bg-gray-900/40 border border-border rounded-xl">
              <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider block mb-0.5">
                Verified Accuracy
              </span>
              <span className="text-[22px] font-bold text-text-primary">
                {selectedNode.hasSufficientEvidence ? `${selectedNode.accuracy}%` : '—'}
              </span>
              <span className="text-[11px] text-text-secondary block mt-0.5">
                {selectedNode.hasSufficientEvidence ? 'Confidence: Reliable' : 'Confidence: Insufficient data'}
              </span>
            </div>

            <div className="p-3.5 bg-gray-50 dark:bg-gray-900/40 border border-border rounded-xl">
              <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider block mb-0.5">
                Observations
              </span>
              <span className="text-[22px] font-bold text-text-primary">
                {selectedNode.total}
              </span>
              <span className="text-[11px] text-text-secondary block mt-0.5">
                {selectedNode.correct} correct • {selectedNode.incorrect} missed
              </span>
            </div>
          </div>

          {/* Evidence Explanation */}
          <div className="p-4 rounded-xl bg-gray-50/80 dark:bg-gray-900/30 border border-border space-y-1.5 text-[13px]">
            <div className="font-semibold text-text-primary flex items-center gap-1.5">
              <Info className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              <span>Evidence Evaluation</span>
            </div>
            <p className="text-text-secondary leading-relaxed">
              {selectedCat.description}
            </p>
          </div>

          {/* Next Recommended Step */}
          {selectedNode.nextAction && (
            <div className="p-4 rounded-xl bg-violet-50/60 dark:bg-violet-950/20 border border-violet-200 dark:border-violet-800/60 space-y-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-bold text-violet-900 dark:text-violet-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-violet-600" />
                  <span>Recommended Next Step</span>
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-violet-200/60 dark:bg-violet-900/60 text-violet-800 dark:text-violet-200">
                  {selectedNode.nextAction.label}
                </span>
              </div>
              <p className="text-[12px] text-violet-800/90 dark:text-violet-300 leading-relaxed">
                {selectedNode.nextAction.reason}
              </p>
              <button
                onClick={() => handleActionClick(selectedNode.nextAction)}
                className="w-full mt-2 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg text-[13px] font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-xs"
              >
                <span>{selectedNode.nextAction.label}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Related Co-occurring Relationships & Honest Explanation */}
          <div className="space-y-3 pt-2 border-t border-border">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-text-primary flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-primary-600" />
                <span>Relationship Semantics</span>
              </span>
              <span className="text-[10px] text-text-secondary font-medium">Co-occurred in quizzes</span>
            </div>

            {relatedConnections.length > 0 ? (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {relatedConnections.map((e, idx) => {
                    const relatedName = e.source === selectedNode.topic ? e.target : e.source;
                    const isEdgeActive = selectedEdge?.id === e.id;
                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          setSelectedEdge(e);
                        }}
                        className={`px-2.5 py-1 text-[12px] border rounded-lg transition-colors ${
                          isEdgeActive
                            ? 'bg-primary-600 text-white border-primary-600'
                            : 'bg-surface hover:bg-primary-50 dark:hover:bg-primary-950/40 border-border text-text-secondary hover:text-primary-700 dark:hover:text-primary-300'
                        }`}
                      >
                        {relatedName} ({e.weight}x)
                      </button>
                    );
                  })}
                </div>

                {/* Selected Relationship Explanation */}
                {selectedEdge && (
                  <div className="p-3 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-xl text-[12px] text-blue-900 dark:text-blue-200 space-y-1 fade-in">
                    <div className="font-semibold flex items-center gap-1">
                      <span>Relationship:</span>
                      <strong>{selectedEdge.source} ↔ {selectedEdge.target}</strong>
                    </div>
                    <p className="text-blue-800/80 dark:text-blue-300">
                      {selectedEdge.explanation}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[12px] text-text-secondary leading-relaxed">
                This topic has not co-occurred alongside other topics in multi-topic quizzes yet. No relationships inferred.
              </p>
            )}
          </div>

          {/* Action CTAs */}
          <div className="space-y-2 pt-1">
            <button
              onClick={() => navigate('/create', { state: { prefillTopic: selectedNode.topic } })}
              className="w-full py-2.5 px-4 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-[13px] font-semibold transition-colors flex items-center justify-center gap-2 shadow-xs text-center"
            >
              <Target className="w-4 h-4 flex-shrink-0" />
              <span className="leading-snug break-words">Practice {selectedNode.topic}</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => navigate('/revision')}
                className="py-2 px-3 bg-surface border border-border hover:bg-gray-50 dark:hover:bg-gray-900 text-text-primary rounded-xl text-[12px] font-semibold transition-colors flex items-center justify-center gap-1.5"
                title="Open Smart Revision to review scheduled spaced repetition intervals"
              >
                <Repeat className="w-3.5 h-3.5 text-violet-600" />
                <span>Smart Revision</span>
              </button>

              <button
                onClick={() => navigate('/planner')}
                className="py-2 px-3 bg-surface border border-border hover:bg-gray-50 dark:hover:bg-gray-900 text-text-primary rounded-xl text-[12px] font-semibold transition-colors flex items-center justify-center gap-1.5"
                title="Open Study Planner to view scheduled tasks"
              >
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>Study Planner</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
