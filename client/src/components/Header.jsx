import { Link, useLocation } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

function Header() {
  const location = useLocation();

  return (
    <header className="bg-surface border-b border-border sticky top-0 z-10">
      <div className="max-w-[1200px] mx-auto px-6 h-[68px] flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 group">
          <BookOpen className="w-5 h-5 text-primary-700 transition-transform group-hover:scale-105" />
          <span className="font-medium text-lg tracking-tight text-text-primary">QuizCraft</span>
        </Link>
        <nav className="flex items-center gap-6">
          <Link 
            to="/" 
            className={`text-sm transition-colors ${location.pathname === '/' ? 'text-primary-700 font-medium' : 'text-text-secondary hover:text-text-primary'}`}
          >
            Dashboard
          </Link>
          <Link 
            to="/create" 
            className={`text-sm transition-colors ${location.pathname === '/create' ? 'text-primary-700 font-medium' : 'text-text-secondary hover:text-text-primary'}`}
          >
            Create Quiz
          </Link>
        </nav>
      </div>
    </header>
  );
}

export default Header;
