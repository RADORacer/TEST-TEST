import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import Admin from "./pages/Admin";
import QuizEditor from "./pages/QuizEditor";
import QuizPlayer from "./pages/QuizPlayer";
import Results from "./pages/Results";
import ResultDetail from "./pages/ResultDetail";

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen font-sans bg-neutral-50 text-neutral-900">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/results" element={<Results />} />
          <Route path="/admin/results/:id" element={<ResultDetail />} />
          <Route path="/admin/quiz/new" element={<QuizEditor />} />
          <Route path="/admin/quiz/:id" element={<QuizEditor />} />
          <Route path="/quiz/:id" element={<QuizPlayer />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
