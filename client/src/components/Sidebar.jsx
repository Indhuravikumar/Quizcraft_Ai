import { Link, useLocation } from 'react-router-dom';
import { 
  BookOpen, 
  LayoutDashboard, 
  PlusCircle, 
  Menu, 
  X, 
  Network,
  Sun,
  Moon,
  Sparkles,
  CalendarDays,
  Repeat
} from 'lucide-react';
import { useState, useEffect } from 'react';

function Sidebar() {
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    setIsDarkMode(document.documentElement.classList.contains('dark'));
  }, []);

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.toggle('dark');
    setIsDarkMode(isDark);
  };

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Study Planner', path: '/planner', icon: CalendarDays },
    { name: 'Smart Revision', path: '/revision', icon: Repeat },
    { name: 'Knowledge Map', path: '/graph', icon: Network },
    { name: 'Quiz Studio', path: '/create', icon: PlusCircle },
  ];

  return (
    <>
      {/* Mobile Top Header */}
      <header className="lg:hidden flex items-center justify-between bg-surface border-b border-border h-16 px-4 sticky top-0 z-50">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-primary-50 dark:bg-primary-900/40 border border-primary-200 dark:border-primary-800 flex items-center justify-center text-primary-600 dark:text-primary-400">
            <BookOpen className="w-4 h-4" />
          </div>
          <span className="font-bold text-[16px] text-text-primary tracking-tight">QuizCraft AI</span>
        </Link>
        <div className="flex items-center gap-1">
          <button
            onClick={toggleTheme}
            className="p-2 text-text-secondary hover:text-text-primary hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors focus:outline-none"
            aria-label="Toggle theme"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
          <button 
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="text-text-secondary hover:text-text-primary p-2 focus:outline-none"
            aria-label="Open menu"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {isMobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-16 bg-surface/95 backdrop-blur-sm z-40 p-4 border-t border-border flex flex-col justify-between">
          <nav className="flex flex-col gap-1.5 pt-2">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.name}
                  to={item.path}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-gray-900 ${
                    isActive 
                      ? 'bg-primary-500/10 text-primary-700 dark:text-primary-200 font-semibold border border-primary-500/20 dark:border-primary-500/30' 
                      : 'text-text-secondary hover:bg-surface-elevated/70 hover:text-text-primary border border-transparent'
                  }`}
                >
                  <item.icon className={`w-4 h-4 flex-shrink-0 transition-colors ${isActive ? 'text-primary-600 dark:text-primary-400' : 'text-text-muted'}`} />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>
          <div className="pt-4 border-t border-border pb-6">
            <span className="text-[12px] text-text-secondary">QuizCraft AI • Personalized Learning</span>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 bg-surface border-r border-border h-screen sticky top-0 z-40 select-none">
        {/* Brand */}
        <div className="h-16 flex items-center px-5 border-b border-border">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-primary-50 dark:bg-primary-900/40 border border-primary-200 dark:border-primary-800 flex items-center justify-center text-primary-600 dark:text-primary-400 transition-transform group-hover:scale-105">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-[15px] tracking-tight text-text-primary leading-none">QuizCraft AI</span>
              <span className="text-[11px] font-medium text-text-secondary mt-0.5">Adaptive Learning</span>
            </div>
          </Link>
        </div>
        
        {/* Navigation */}
        <nav className="flex-1 px-3 py-5 flex flex-col gap-1">
          <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-text-muted">
            Platform
          </div>
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.name}
                to={item.path}
                className={`flex items-center gap-3 px-3 py-2 rounded-xl transition-all text-[13px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-gray-900 ${
                  isActive 
                    ? 'bg-primary-500/10 text-primary-700 dark:text-primary-200 font-semibold border border-primary-500/20 dark:border-primary-500/30 shadow-none' 
                    : 'text-text-secondary hover:bg-surface-elevated/70 hover:text-text-primary border border-transparent'
                }`}
              >
                <item.icon className={`w-4 h-4 flex-shrink-0 transition-colors ${isActive ? 'text-primary-600 dark:text-primary-400' : 'text-text-muted group-hover:text-text-secondary'}`} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
        
        {/* Footer info & Theme switch */}
        <div className="p-4 border-t border-border flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-full bg-primary-100 dark:bg-primary-900/50 border border-primary-200 dark:border-primary-800 flex items-center justify-center text-primary-700 dark:text-primary-300 font-bold text-[11px] flex-shrink-0">
              QC
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[12px] font-semibold text-text-primary truncate">Student Workspace</span>
              <span className="text-[10px] text-text-muted">Active Session</span>
            </div>
          </div>
          <button 
            onClick={toggleTheme} 
            className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-surface-elevated rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500/30"
            title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label="Toggle color theme"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-text-secondary" />}
          </button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
