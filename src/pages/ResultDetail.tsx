import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, User, Calendar, CheckCircle2, XCircle, ClipboardList } from "lucide-react";

interface Answer {
  id: number;
  question_text: string;
  user_answer: string;
  correct_answer: string;
  is_correct: boolean;
}

interface TestResult {
  id: number;
  quiz_id: number;
  user_name: string;
  score: number;
  total_questions: number;
  percentage: number;
  grade: number;
  passed: boolean;
  completed_at: string;
  answers: Answer[];
}

export default function ResultDetail() {
  const { id } = useParams();
  const [result, setResult] = useState<TestResult | null>(null);

  useEffect(() => {
    fetch(`/api/results/${id}`)
      .then((res) => res.json())
      .then(setResult);
  }, [id]);

  if (!result) return <div className="p-20 text-center text-neutral-400">Завантаження...</div>;

  return (
    <div className="max-w-4xl mx-auto p-8">
      <header className="flex justify-between items-center mb-12 border-b border-neutral-200 pb-6">
        <div className="flex items-center gap-4">
          <Link to="/admin/results" className="p-2 rounded-full hover:bg-neutral-100 transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-4xl font-bold tracking-tight">Деталі проходження</h1>
            <p className="text-neutral-500 mt-2">Перегляд відповідей продавця</p>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-neutral-100 rounded-full flex items-center justify-center">
            <User size={24} className="text-neutral-900" />
          </div>
          <div>
            <div className="text-xs text-neutral-400 uppercase tracking-widest mb-1">Продавець</div>
            <div className="font-bold text-lg">{result.user_name}</div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-neutral-100 rounded-full flex items-center justify-center">
            <Calendar size={24} className="text-neutral-900" />
          </div>
          <div>
            <div className="text-xs text-neutral-400 uppercase tracking-widest mb-1">Дата</div>
            <div className="font-bold text-lg">{new Date(result.completed_at).toLocaleDateString('uk-UA')}</div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-neutral-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-neutral-100 rounded-full flex items-center justify-center">
            <ClipboardList size={24} className="text-neutral-900" />
          </div>
          <div>
            <div className="text-xs text-neutral-400 uppercase tracking-widest mb-1">Оцінка</div>
            <div className="font-bold text-lg">{result.grade} / 12</div>
          </div>
        </div>
      </div>

      <div className="bg-white p-8 rounded-3xl border border-neutral-200 shadow-sm mb-12">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-bold tracking-tight">Підсумок</h2>
          <div className={`px-4 py-2 rounded-full font-bold text-sm ${result.passed ? 'bg-green-50 text-green-600 border border-green-100' : 'bg-red-50 text-red-600 border border-red-100'}`}>
            {result.passed ? 'Пройдено' : 'Не пройдено'}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-8">
          <div>
            <div className="text-xs text-neutral-400 uppercase tracking-widest mb-2">Відсоток правильних</div>
            <div className="text-4xl font-bold font-mono">{result.percentage}%</div>
          </div>
          <div>
            <div className="text-xs text-neutral-400 uppercase tracking-widest mb-2">Кількість правильних</div>
            <div className="text-4xl font-bold font-mono">{result.score} / {result.total_questions}</div>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <h2 className="text-2xl font-bold tracking-tight">Відповіді на питання</h2>
        {result.answers.map((ans, idx) => (
          <div key={idx} className={`p-8 rounded-3xl border ${ans.is_correct ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
            <div className="flex justify-between items-start mb-6">
              <h3 className="font-bold text-xl flex-1 leading-tight">{ans.question_text}</h3>
              {ans.is_correct ? (
                <CheckCircle2 className="text-green-500 shrink-0" size={28} />
              ) : (
                <XCircle className="text-red-500 shrink-0" size={28} />
              )}
            </div>
            <div className="space-y-4 text-sm">
              <div className="flex gap-4">
                <span className="text-neutral-400 font-medium w-32 shrink-0">Відповідь продавця:</span>
                <span className={`font-semibold ${ans.is_correct ? 'text-green-700' : 'text-red-700'}`}>{ans.user_answer}</span>
              </div>
              {!ans.is_correct && (
                <div className="flex gap-4">
                  <span className="text-neutral-400 font-medium w-32 shrink-0">Правильна відповідь:</span>
                  <span className="text-green-700 font-bold">{ans.correct_answer}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
