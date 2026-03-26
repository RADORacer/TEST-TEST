import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Play, Settings, ClipboardList } from "lucide-react";

interface Quiz {
  id: number;
  title: string;
  description: string;
  timer_minutes: number;
  question_count: number;
  is_visible: boolean;
}

export default function Home() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);

  useEffect(() => {
    fetch("/api/quizzes")
      .then((res) => res.json())
      .then(setQuizzes);
  }, []);

  const visibleQuizzes = quizzes.filter(q => q.is_visible !== 0 && q.is_visible !== false);

  return (
    <div className="max-w-4xl mx-auto p-8 text-neutral-900">
      <header className="flex justify-between items-center mb-12 border-b border-neutral-200 pb-6">
        <div>
          <h1 className="text-4xl font-bold tracking-tight">Тести для продавців</h1>
          <p className="text-neutral-500 mt-2">Оберіть тест для проходження</p>
        </div>
        <div className="flex gap-4">
          <Link 
            to="/admin/results" 
            className="flex items-center gap-2 px-4 py-2 rounded-full border border-neutral-200 hover:bg-neutral-100 transition-colors text-sm font-medium"
          >
            <ClipboardList size={16} />
            Результати
          </Link>
          <Link 
            to="/admin" 
            className="flex items-center gap-2 px-4 py-2 rounded-full border border-neutral-200 hover:bg-neutral-100 transition-colors text-sm font-medium"
          >
            <Settings size={16} />
            Панель адміна
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {visibleQuizzes.map((quiz) => (
          <div key={quiz.id} className="group bg-white p-6 rounded-2xl border border-neutral-200 hover:border-neutral-900 transition-all shadow-sm hover:shadow-md">
            <h2 className="text-xl font-semibold mb-2">{quiz.title}</h2>
            <p className="text-neutral-600 text-sm mb-6 line-clamp-2">{quiz.description}</p>
            
            <div className="flex items-center justify-between mt-auto">
              <div className="flex gap-4 text-xs text-neutral-400 font-mono uppercase tracking-wider">
                <span>{quiz.timer_minutes} хв</span>
                <span>{quiz.question_count} питань</span>
              </div>
              <Link
                to={`/quiz/${quiz.id}`}
                className="flex items-center gap-2 bg-neutral-900 text-white px-6 py-2 rounded-full hover:bg-neutral-800 transition-colors font-medium"
              >
                <Play size={16} fill="currentColor" />
                Почати
              </Link>
            </div>
          </div>
        ))}

        {quizzes.length === 0 && (
          <div className="col-span-full py-20 text-center border-2 border-dashed border-neutral-200 rounded-3xl">
            <p className="text-neutral-400">Наразі немає доступних тестів</p>
          </div>
        )}
      </div>
    </div>
  );
}
