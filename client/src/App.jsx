import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import CreateQuiz from './pages/CreateQuiz';
import QuizReady from './pages/QuizReady.jsx';
import QuizPlayer from './pages/QuizPlayer';
import QuizResult from './pages/QuizResult';
import KnowledgeGraph from './pages/KnowledgeGraph.jsx';
import StudyPlanner from './pages/StudyPlanner.jsx';
import SmartRevision from './pages/SmartRevision.jsx';

// Trigger HMR
function App() {
  return (
    <Router>
      <div className="min-h-screen flex flex-col lg:flex-row font-sans bg-background text-text-primary antialiased">
        <Sidebar />
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 overflow-y-auto min-h-screen">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/planner" element={<StudyPlanner />} />
            <Route path="/revision" element={<SmartRevision />} />
            <Route path="/create" element={<CreateQuiz />} />
            <Route path="/ready/:quizId" element={<QuizReady />} />
            <Route path="/play/:quizId" element={<QuizPlayer />} />
            <Route path="/result" element={<QuizResult />} />
            <Route path="/graph" element={<KnowledgeGraph />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
