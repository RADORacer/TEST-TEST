import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Save, Plus, Trash2, Image as ImageIcon, CheckCircle, Circle, CheckSquare, Square, Percent, ClipboardList, RotateCcw, Check } from "lucide-react";

interface Option {
  id?: number;
  text: string;
  is_correct: boolean;
}

interface Question {
  id?: number;
  type: "single" | "multiple" | "image";
  text: string;
  question_number?: string;
  image_url?: string;
  options: Option[];
}

interface GradeEntry {
  grade: number;
  max_errors: number;
  min_percentage: number;
}

interface Quiz {
  id?: number;
  title: string;
  description: string;
  timer_minutes: number;
  question_count: number;
  pass_grade: number;
  questions: Question[];
  gradingScale: GradeEntry[];
}

const DEFAULT_GRADING_SCALE: GradeEntry[] = [
  { grade: 1, max_errors: 10, min_percentage: 0 },
  { grade: 2, max_errors: 9, min_percentage: 10 },
  { grade: 3, max_errors: 8, min_percentage: 20 },
  { grade: 4, max_errors: 7, min_percentage: 30 },
  { grade: 5, max_errors: 6, min_percentage: 40 },
  { grade: 6, max_errors: 5, min_percentage: 50 },
  { grade: 7, max_errors: 4, min_percentage: 60 },
  { grade: 8, max_errors: 4, min_percentage: 70 },
  { grade: 9, max_errors: 3, min_percentage: 80 },
  { grade: 10, max_errors: 2, min_percentage: 90 },
  { grade: 11, max_errors: 1, min_percentage: 95 },
  { grade: 12, max_errors: 0, min_percentage: 100 }
];

export default function QuizEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState<Quiz>({
    title: "",
    description: "",
    timer_minutes: 5,
    question_count: 10,
    pass_grade: 10,
    questions: [],
    gradingScale: DEFAULT_GRADING_SCALE,
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (id) {
      setLoading(true);
      fetch(`/api/quizzes/${id}`)
        .then((res) => res.json())
        .then((data) => {
          setQuiz({
            title: data.title || "",
            description: data.description || "",
            timer_minutes: data.timer_minutes || 0,
            question_count: data.question_count || 0,
            pass_grade: data.pass_grade || 10,
            questions: data.questions || [],
            gradingScale: data.gradingScale?.length ? data.gradingScale : DEFAULT_GRADING_SCALE
          });
          setLoading(false);
        });
    }
  }, [id]);

  const saveQuiz = async () => {
    setLoading(true);
    const method = id ? "PUT" : "POST";
    const url = id ? `/api/quizzes/${id}` : "/api/quizzes";
    
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(quiz),
    });
    
    const data = await res.json();
    const quizId = id || data.id;

    // Save questions
    for (const q of quiz.questions) {
      const qUrl = q.id ? `/api/questions/${q.id}` : `/api/quizzes/${quizId}/questions`;
      const qMethod = q.id ? "PUT" : "POST";
      await fetch(qUrl, {
        method: qMethod,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(q),
      });
    }

    setLoading(false);
    navigate("/admin");
  };

  const addQuestion = () => {
    setQuiz({
      ...quiz,
      questions: [
        ...quiz.questions,
        {
          type: "single",
          text: "",
          question_number: (quiz.questions.length + 1).toString(),
          options: [
            { text: "", is_correct: true },
            { text: "", is_correct: false },
          ],
        },
      ],
    });
  };

  const updateQuestion = (index: number, data: Partial<Question>) => {
    const newQuestions = [...quiz.questions];
    newQuestions[index] = { ...newQuestions[index], ...data };
    setQuiz({ ...quiz, questions: newQuestions });
  };

  const deleteQuestion = async (index: number) => {
    const q = quiz.questions[index];
    if (q.id) {
      await fetch(`/api/questions/${q.id}`, { method: "DELETE" });
    }
    const newQuestions = quiz.questions.filter((_, i) => i !== index);
    setQuiz({ ...quiz, questions: newQuestions });
  };

  const updateGrade = (gradeIndex: number, minPercentage: number) => {
    const newScale = [...quiz.gradingScale];
    newScale[gradeIndex].min_percentage = isNaN(minPercentage) ? 0 : minPercentage;
    setQuiz({ ...quiz, gradingScale: newScale });
  };

  const handleImageUpload = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        updateQuestion(index, { image_url: reader.result as string, type: "image" });
      };
      reader.readAsDataURL(file);
    }
  };

  if (loading && id) return <div className="p-20 text-center text-neutral-400">Завантаження...</div>;

  return (
    <div className="max-w-4xl mx-auto p-8 pb-32">
      <header className="flex justify-between items-center mb-12 border-b border-neutral-200 pb-6 sticky top-0 bg-neutral-50/80 backdrop-blur-md z-10">
        <div className="flex items-center gap-4">
          <Link to="/admin" className="p-2 rounded-full hover:bg-neutral-100 transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">
            {id ? "Редагувати тест" : "Новий тест"}
          </h1>
        </div>
        <button
          onClick={saveQuiz}
          disabled={loading}
          className="flex items-center gap-2 bg-neutral-900 text-white px-6 py-2 rounded-full hover:bg-neutral-800 transition-colors font-medium disabled:opacity-50"
        >
          <Save size={18} />
          Зберегти
        </button>
      </header>

      <section className="space-y-8">
        <div className="bg-white p-8 rounded-3xl border border-neutral-200 shadow-sm space-y-6">
          <div className="grid grid-cols-1 gap-6">
            <div>
              <label className="block text-xs font-serif italic uppercase tracking-widest text-neutral-400 mb-2">Назва тесту</label>
              <input
                type="text"
                value={quiz.title || ""}
                onChange={(e) => setQuiz({ ...quiz, title: e.target.value })}
                className="w-full text-2xl font-semibold border-b border-neutral-100 bg-transparent focus:border-neutral-900 outline-none pb-2 transition-colors"
                placeholder="Введіть назву..."
              />
            </div>
            <div>
              <label className="block text-xs font-serif italic uppercase tracking-widest text-neutral-400 mb-2">Опис</label>
              <textarea
                value={quiz.description || ""}
                onChange={(e) => setQuiz({ ...quiz, description: e.target.value })}
                className="w-full text-neutral-600 border-b border-neutral-100 bg-transparent focus:border-neutral-900 outline-none pb-2 transition-colors resize-none"
                placeholder="Короткий опис тесту..."
                rows={2}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-8 pt-6 border-t border-neutral-50">
            <div>
              <label className="block text-xs font-serif italic uppercase tracking-widest text-neutral-400 mb-2">Час (хв)</label>
              <input
                type="number"
                value={isNaN(quiz.timer_minutes) ? "" : quiz.timer_minutes}
                onChange={(e) => setQuiz({ ...quiz, timer_minutes: parseInt(e.target.value) || 0 })}
                className="w-full font-mono text-lg border-b border-neutral-100 bg-transparent focus:border-neutral-900 outline-none pb-1"
              />
            </div>
            <div>
              <label className="block text-xs font-serif italic uppercase tracking-widest text-neutral-400 mb-2">К-сть питань</label>
              <input
                type="number"
                value={isNaN(quiz.question_count) ? "" : quiz.question_count}
                onChange={(e) => setQuiz({ ...quiz, question_count: parseInt(e.target.value) || 0 })}
                className="w-full font-mono text-lg border-b border-neutral-100 bg-transparent focus:border-neutral-900 outline-none pb-1"
              />
            </div>
            <div>
              <label className="block text-xs font-serif italic uppercase tracking-widest text-neutral-400 mb-2">Прохідний бал (1-12)</label>
              <input
                type="number"
                min="1"
                max="12"
                value={isNaN(quiz.pass_grade) ? "" : quiz.pass_grade}
                onChange={(e) => setQuiz({ ...quiz, pass_grade: parseInt(e.target.value) || 0 })}
                className="w-full font-mono text-lg border-b border-neutral-100 bg-transparent focus:border-neutral-900 outline-none pb-1"
              />
            </div>
          </div>
        </div>

        <div className="bg-white p-8 rounded-3xl border border-neutral-200 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <ClipboardList size={20} className="text-neutral-400" />
              <h2 className="text-xl font-bold tracking-tight">Градація оцінок (1-12)</h2>
            </div>
            <button
              onClick={() => {
                const N = quiz.question_count || 10;
                const halfErrors = Math.floor(N / 2);
                const newScale = [...quiz.gradingScale];
                
                // Grade 12
                const g12Idx = newScale.findIndex(s => s.grade === 12);
                if (g12Idx !== -1) newScale[g12Idx].max_errors = 0;
                
                // Grade 11
                const g11Idx = newScale.findIndex(s => s.grade === 11);
                if (g11Idx !== -1) newScale[g11Idx].max_errors = 1;
                
                // Grade 6
                const g6Idx = newScale.findIndex(s => s.grade === 6);
                if (g6Idx !== -1) newScale[g6Idx].max_errors = halfErrors;
                
                // Interpolate 7-10
                for (let g = 10; g >= 7; g--) {
                  const idx = newScale.findIndex(s => s.grade === g);
                  if (idx !== -1) {
                    const ratio = (11 - g) / (11 - 6);
                    newScale[idx].max_errors = 1 + Math.round(ratio * (halfErrors - 1));
                  }
                }
                
                // Interpolate 1-5
                for (let g = 5; g >= 1; g--) {
                  const idx = newScale.findIndex(s => s.grade === g);
                  if (idx !== -1) {
                    const ratio = (6 - g) / (6 - 1);
                    newScale[idx].max_errors = halfErrors + Math.round(ratio * (N - halfErrors));
                  }
                }
                
                // Update min_percentage
                for (const s of newScale) {
                  s.min_percentage = Math.round(Math.max(0, (N - s.max_errors) / N * 100));
                }
                
                setQuiz({ ...quiz, gradingScale: newScale });
              }}
              className="text-xs font-bold text-neutral-400 hover:text-neutral-900 transition-colors flex items-center gap-1"
            >
              <RotateCcw size={14} />
              Перерахувати за замовчуванням
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {quiz.gradingScale.map((g, idx) => (
              <div key={idx} className="p-4 bg-neutral-50 rounded-2xl border border-neutral-100">
                <div className="text-xs font-serif italic uppercase tracking-widest text-neutral-400 mb-1">Оцінка {g.grade}</div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-neutral-400">макс.</span>
                  <input
                    type="number"
                    value={isNaN(g.max_errors) ? "" : g.max_errors}
                    onChange={(e) => {
                      const newScale = [...quiz.gradingScale];
                      newScale[idx].max_errors = parseInt(e.target.value) || 0;
                      // Recalculate min_percentage based on max_errors and question_count
                      const totalQuestions = quiz.questions.length || quiz.question_count || 1;
                      newScale[idx].min_percentage = Math.round(Math.max(0, 100 - (newScale[idx].max_errors / totalQuestions * 100)));
                      setQuiz({ ...quiz, gradingScale: newScale });
                    }}
                    className="w-full bg-transparent font-mono font-bold text-lg outline-none border-b border-neutral-200 focus:border-neutral-900"
                  />
                  <span className="text-xs text-neutral-400">пом.</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold tracking-tight">Питання ({quiz.questions.length})</h2>
            <button
              onClick={addQuestion}
              className="flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-neutral-900 transition-colors"
            >
              <Plus size={18} />
              Додати питання
            </button>
          </div>

          {quiz.questions.map((q, qIndex) => {
            if (!q) return null;
            return (
              <div key={qIndex} className="bg-white p-8 rounded-3xl border border-neutral-200 shadow-sm relative group">
              <button
                onClick={() => deleteQuestion(qIndex)}
                className="absolute top-6 right-6 p-2 text-neutral-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
              >
                <Trash2 size={18} />
              </button>

              <div className="space-y-6">
                <div className="flex gap-4 items-start">
                  <div className="w-20">
                    <label className="block text-xs font-serif italic uppercase tracking-widest text-neutral-400 mb-2">№</label>
                    <input
                      type="text"
                      value={q.question_number || ""}
                      onChange={(e) => updateQuestion(qIndex, { question_number: e.target.value })}
                      className="w-full text-lg font-mono border-b border-neutral-100 bg-transparent focus:border-neutral-900 outline-none pb-2 transition-colors"
                      placeholder="№"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs font-serif italic uppercase tracking-widest text-neutral-400 mb-2">Текст питання</label>
                    <textarea
                      value={q.text}
                      onChange={(e) => updateQuestion(qIndex, { text: e.target.value })}
                      className="w-full text-lg font-medium border-b border-neutral-100 bg-transparent focus:border-neutral-900 outline-none pb-2 transition-colors resize-none"
                      placeholder="Введіть питання..."
                      rows={2}
                    />
                  </div>
                  <div className="w-32">
                    <label className="block text-xs font-serif italic uppercase tracking-widest text-neutral-400 mb-2">Тип</label>
                    <select
                      value={q.type}
                      onChange={(e) => updateQuestion(qIndex, { type: e.target.value as any })}
                      className="w-full bg-neutral-50 p-2 rounded-lg text-sm outline-none border border-neutral-100"
                    >
                      <option value="single">Один варіант</option>
                      <option value="multiple">Декілька</option>
                      <option value="image">Зображення</option>
                    </select>
                  </div>
                </div>

                {q.type === "image" && (
                  <div className="flex items-center gap-4 p-4 bg-neutral-50 rounded-2xl border border-dashed border-neutral-200">
                    {q.image_url ? (
                      <div className="relative w-32 h-32 rounded-xl overflow-hidden border border-neutral-200">
                        <img src={q.image_url} alt="Question" className="w-full h-full object-cover" />
                        <button 
                          onClick={() => updateQuestion(qIndex, { image_url: undefined })}
                          className="absolute inset-0 bg-black/50 text-white flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
                        >
                          Видалити
                        </button>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center w-full h-32 cursor-pointer hover:bg-neutral-100 transition-colors">
                        <ImageIcon size={32} className="text-neutral-300 mb-2" />
                        <span className="text-xs text-neutral-400">Завантажити зображення</span>
                        <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(qIndex, e)} />
                      </label>
                    )}
                  </div>
                )}

                <div className="space-y-3">
                  <label className="block text-xs font-serif italic uppercase tracking-widest text-neutral-400 mb-2">Варіанти відповідей</label>
                  {q.options.map((opt, oIndex) => (
                    <div key={oIndex} className="flex items-center gap-3">
                      <button
                        onClick={() => {
                          const newOptions = [...q.options];
                          if (q.type === "single" || q.type === "image") {
                            newOptions.forEach((o, i) => o.is_correct = i === oIndex);
                          } else {
                            newOptions[oIndex].is_correct = !newOptions[oIndex].is_correct;
                          }
                          updateQuestion(qIndex, { options: newOptions });
                        }}
                        className="text-neutral-400 hover:text-neutral-900 transition-colors"
                      >
                        {q.type === "multiple" ? (
                          opt.is_correct ? <CheckSquare size={20} className="text-neutral-900" /> : <Square size={20} />
                        ) : (
                          opt.is_correct ? <CheckCircle size={20} className="text-neutral-900" /> : <Circle size={20} />
                        )}
                      </button>
                      <input
                        type="text"
                        value={opt.text}
                        onChange={(e) => {
                          const newOptions = [...q.options];
                          newOptions[oIndex].text = e.target.value;
                          updateQuestion(qIndex, { options: newOptions });
                        }}
                        className="flex-1 bg-neutral-50 px-4 py-2 rounded-xl text-sm outline-none border border-transparent focus:border-neutral-200"
                        placeholder={`Варіант ${oIndex + 1}`}
                      />
                      <button
                        onClick={() => {
                          const newOptions = q.options.filter((_, i) => i !== oIndex);
                          updateQuestion(qIndex, { options: newOptions });
                        }}
                        className="p-2 text-neutral-300 hover:text-red-500 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => {
                      updateQuestion(qIndex, {
                        options: [...q.options, { text: "", is_correct: false }],
                      });
                    }}
                    className="text-xs font-medium text-neutral-400 hover:text-neutral-900 transition-colors mt-2"
                  >
                    + Додати варіант
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        </div>
      </section>
    </div>
  );
}
