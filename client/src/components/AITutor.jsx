import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { 
  Sparkles, 
  Send, 
  RefreshCw, 
  AlertCircle, 
  HelpCircle, 
  Lightbulb, 
  BookOpen, 
  CheckCircle, 
  RotateCcw,
  MessageSquare,
  Bot,
  User,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import AIErrorMessage from './AIErrorMessage';

export default function AITutor({ 
  quizId, 
  attemptId, 
  quiz, 
  selectedQuestion, 
  onSelectQuestion,
  userAnswer,
  initialPrompt 
}) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Hello! I'm your AI Personal Tutor for "${quiz?.title || 'this quiz'}". I can explain difficult concepts in simpler terms, provide step-by-step examples, explain why an answer was correct or incorrect, or generate a new practice question. What would you like to explore?`
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isExpanded, setIsExpanded] = useState(true);

  const messagesEndRef = useRef(null);
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  useEffect(() => {
    if (initialPrompt) {
      setIsExpanded(true);
      handleSendMessage(initialPrompt);
    }
  }, [initialPrompt]);

  useEffect(() => {
    if (isExpanded) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isExpanded, isLoading]);

  const quickPrompts = [
    { label: 'Explain this more simply', icon: Lightbulb, prompt: 'Can you explain the concept behind this in simpler terms with an intuitive analogy?' },
    { label: 'Why was my answer wrong?', icon: HelpCircle, prompt: 'Why was my submitted answer incorrect, and what is the exact reasoning behind the correct solution?' },
    { label: 'Give me another example', icon: BookOpen, prompt: 'Could you provide another practical example demonstrating this same concept?' },
    { label: 'New practice question', icon: Sparkles, prompt: 'Can you give me a new conceptual practice question to test my understanding of this topic?' }
  ];

  const lastSentRef = useRef('');

  const handleSendMessage = async (textToSend) => {
    const rawText = textToSend || input;
    // Normalize excessive whitespace and trim
    const messageContent = (rawText || '').replace(/\s+/g, ' ').trim();

    if (!messageContent) {
      setError({
        title: 'Empty Message',
        message: 'Please enter a question or topic to discuss with the AI Tutor.',
        canRetry: false
      });
      return;
    }

    if (messageContent.length > 1000) {
      setError({
        title: 'Message Too Long',
        message: `Your question is ${messageContent.length} characters. Please shorten it to under 1000 characters so the tutor can provide a focused answer.`,
        canRetry: false
      });
      return;
    }

    // Deduplicate identical consecutive submissions and guard against pending in-flight requests
    if (isLoading) return;
    if (messageContent === lastSentRef.current && messages.length > 1 && messages[messages.length - 1].role === 'user') {
      return;
    }

    lastSentRef.current = messageContent;
    setError(null);
    setInput('');

    // Append student message
    const updatedMessages = [
      ...messages,
      { role: 'user', content: messageContent }
    ];
    setMessages(updatedMessages);
    setIsLoading(true);

    try {
      // Build conversation history strictly bounded to recent turns
      const historyPayload = updatedMessages
        .slice(1, -1)
        .slice(-6)
        .map(m => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content
        }));

      const res = await axios.post(`${apiUrl}/tutor/chat`, {
        quizId: quizId || quiz?._id,
        attemptId: attemptId || undefined,
        questionId: selectedQuestion ? (selectedQuestion.id || selectedQuestion._id) : undefined,
        message: messageContent,
        history: historyPayload
      });

      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: res.data.reply
        }
      ]);
    } catch (err) {
      console.error('Tutor chat request error:', err);
      const errData = err.response?.data;
      if (errData && (errData.title || errData.code)) {
        setError(errData);
      } else {
        setError({
          title: 'AI Tutor Notice',
          message: errData?.error || 'Unable to get response from AI Tutor. Please try again.',
          actionLabel: 'Retry',
          canRetry: true
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetChat = () => {
    setMessages([
      {
        role: 'assistant',
        content: `Conversation reset. Feel free to ask about any concept from "${quiz?.title || 'this quiz'}" or select a specific question above to focus on!`
      }
    ]);
    setError(null);
  };

  return (
    <div className="bg-surface border border-border rounded-2xl shadow-sm overflow-hidden transition-all duration-200">
      {/* Tutor Header */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-violet-500/10 via-purple-500/5 to-transparent border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-violet-600 text-white flex items-center justify-center shadow-xs">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-bold text-text-primary tracking-tight">AI Personal Tutor</h3>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800">
                Context-Aware
              </span>
            </div>
            <p className="text-[12px] text-text-secondary">
              Personalized concept explanations & mistake guidance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleResetChat}
            title="Reset conversation"
            className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors text-[12px] flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline text-[11px] font-medium">Clear</span>
          </button>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            title={isExpanded ? 'Collapse tutor' : 'Expand tutor'}
            className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="flex flex-col h-[520px]">
          {/* Active Focus Context Banner */}
          {selectedQuestion ? (
            <div className="px-4 py-2.5 bg-violet-50/70 dark:bg-violet-950/30 border-b border-violet-100 dark:border-violet-900/50 flex items-center justify-between gap-3 text-[12px]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-violet-700 dark:text-violet-400 flex-shrink-0">
                  Focus Question:
                </span>
                <span className="text-text-primary truncate font-medium">
                  "{selectedQuestion.question}"
                </span>
                {selectedQuestion.topic && (
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-surface border border-violet-200 dark:border-violet-800 text-violet-700 dark:text-violet-300 flex-shrink-0">
                    {selectedQuestion.topic}
                  </span>
                )}
              </div>
              <button
                onClick={() => onSelectQuestion && onSelectQuestion(null)}
                className="text-[11px] font-semibold text-text-secondary hover:text-text-primary px-2 py-0.5 rounded hover:bg-white dark:hover:bg-gray-800 border border-transparent hover:border-border transition-colors flex-shrink-0"
              >
                Clear Focus
              </button>
            </div>
          ) : (
            <div className="px-4 py-2 bg-gray-50/50 dark:bg-gray-900/30 border-b border-border flex items-center gap-2 text-[11px] text-text-secondary">
              <MessageSquare className="w-3 h-3 text-text-secondary" />
              <span>General quiz context: <strong>{quiz?.title}</strong> ({quiz?.difficulty || 'Standard'}). Click "Ask AI Tutor" on any question to focus specifically.</span>
            </div>
          )}

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((m, idx) => {
              const isAssistant = m.role === 'assistant';
              return (
                <div 
                  key={idx} 
                  className={`flex items-start gap-2.5 ${isAssistant ? 'justify-start' : 'justify-end'}`}
                >
                  {isAssistant && (
                    <div className="w-7 h-7 rounded-lg bg-violet-600 text-white flex items-center justify-center flex-shrink-0 mt-0.5 shadow-xs">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}
                  <div 
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${
                      isAssistant 
                        ? 'bg-surface-elevated/80 dark:bg-surface-elevated border border-border text-text-primary' 
                        : 'bg-primary-600 text-white rounded-tr-xs shadow-xs'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{m.content}</div>
                  </div>
                  {!isAssistant && (
                    <div className="w-7 h-7 rounded-lg bg-gray-200 dark:bg-gray-700 text-text-primary flex items-center justify-center flex-shrink-0 mt-0.5">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-start gap-2.5 justify-start">
                <div className="w-7 h-7 rounded-lg bg-violet-600 text-white flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="bg-surface-elevated/80 dark:bg-surface-elevated border border-border rounded-2xl px-4 py-3 text-[13px] text-text-secondary flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-violet-600 dark:text-violet-400" />
                  <span>AI Tutor is thinking...</span>
                </div>
              </div>
            )}

            {error && (
              <AIErrorMessage
                error={error}
                onRetry={() => handleSendMessage()}
                isRetrying={isLoading}
              />
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Concept Prompts */}
          <div className="px-4 py-2 border-t border-border bg-gray-50/40 dark:bg-gray-900/40">
            <div className="text-[11px] font-semibold text-text-secondary mb-1.5 flex items-center gap-1">
              <Lightbulb className="w-3 h-3 text-amber-500" />
              <span>Suggested Learning Prompts</span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {quickPrompts.map((qp, qpIdx) => {
                const IconComponent = qp.icon;
                return (
                  <button
                    key={qpIdx}
                    onClick={() => handleSendMessage(qp.prompt)}
                    disabled={isLoading}
                    className="flex-shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-lg bg-surface border border-border text-text-secondary hover:text-text-primary hover:border-violet-300 dark:hover:border-violet-700 hover:bg-violet-50/40 dark:hover:bg-violet-950/30 transition-all flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <IconComponent className="w-3 h-3 text-violet-600 dark:text-violet-400" />
                    <span>{qp.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Input Form */}
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3 bg-surface border-t border-border flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={selectedQuestion ? "Ask a question about this problem..." : "Ask your personal tutor anything about this quiz topic..."}
              maxLength={1000}
              disabled={isLoading}
              className="flex-1 px-3.5 py-2 text-[13px] bg-surface-elevated/60 dark:bg-surface-elevated border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-violet-500 text-text-primary placeholder:text-text-muted disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="px-4 py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 disabled:hover:bg-violet-600 text-white text-[13px] font-semibold rounded-xl flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
