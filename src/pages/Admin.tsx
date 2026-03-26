import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Edit2, Trash2, ArrowLeft, Database, ClipboardList, Upload, Download, Eye, EyeOff, Home } from "lucide-react";

interface Quiz {
  id: number;
  title: string;
  description: string;
  question_count: number;
  is_visible: boolean;
}

export default function Admin() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);

  const [deleteId, setDeleteId] = useState<number | null>(null);

  useEffect(() => {
    fetchQuizzes();
  }, []);

  const fetchQuizzes = () => {
    fetch("/api/quizzes")
      .then((res) => res.json())
      .then(setQuizzes);
  };

  const handleImport = async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const response = await fetch('/api/quizzes/import', {
        method: 'POST',
        body: formData,
      });
      
      if (response.ok) {
        alert("Тест успішно імпортовано!");
        fetchQuizzes();
      } else {
        const error = await response.json();
        alert(`Помилка при імпорті: ${error.error || "Невідома помилка"}`);
      }
    } catch (error) {
      console.error("Error importing quiz:", error);
      alert("Помилка при імпорті тесту");
    }
  };

  const deleteQuiz = async (id: number) => {
    try {
      const response = await fetch(`/api/quizzes/${id}`, { method: "DELETE" });
      if (response.ok) {
        fetchQuizzes();
        setDeleteId(null);
      } else {
        alert("Помилка при видаленні тесту");
      }
    } catch (error) {
      console.error("Delete error:", error);
      alert("Помилка при видаленні тесту");
    }
  };

  const toggleVisibility = async (id: number, current: boolean) => {
    try {
      const response = await fetch(`/api/quizzes/${id}/visibility`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_visible: !current }),
      });
      if (response.ok) {
        fetchQuizzes();
      }
    } catch (error) {
      console.error("Visibility toggle error:", error);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-8 text-neutral-900">
      {/* Delete Confirmation Modal */}
      {deleteId !== null && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white p-8 rounded-3xl shadow-2xl max-w-sm w-full text-center border border-neutral-200">
            <h3 className="text-xl font-bold mb-4">Видалити цей тест?</h3>
            <p className="text-neutral-500 mb-8">Ця дія видалить тест та всі пов'язані з ним результати. Це неможливо скасувати.</p>
            <div className="flex gap-3">
              <button 
                onClick={() => setDeleteId(null)}
                className="flex-1 px-6 py-3 rounded-full border border-neutral-200 font-bold hover:bg-neutral-50 transition-colors"
              >
                Скасувати
              </button>
              <button 
                onClick={() => deleteQuiz(deleteId)}
                className="flex-1 px-6 py-3 rounded-full bg-red-500 text-white font-bold hover:bg-red-600 transition-colors"
              >
                Видалити
              </button>
            </div>
          </div>
        </div>
      )}
      <header className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-12 border-b border-neutral-200 pb-6 gap-6">
        <div className="flex items-center gap-4">
          <Link to="/" className="p-2 rounded-full hover:bg-neutral-100 transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-4xl font-bold tracking-tight">Адмін-панель</h1>
            <p className="text-neutral-500 mt-2">Керування тестами та питаннями</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="flex items-center gap-2 bg-white border border-neutral-200 px-6 py-3 rounded-full hover:bg-neutral-100 transition-colors font-medium cursor-pointer">
            <Upload size={20} />
            Імпорт тестів
            <input 
              type="file" 
              accept=".xlsx" 
              className="hidden" 
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImport(file);
              }} 
            />
          </label>
          <Link 
            to="/admin/results" 
            className="flex items-center gap-2 border border-neutral-200 px-6 py-3 rounded-full hover:bg-neutral-100 transition-colors font-medium"
          >
            <ClipboardList size={20} />
            Результати
          </Link>
          <Link 
            to="/admin/quiz/new" 
            className="flex items-center gap-2 bg-neutral-900 text-white px-6 py-3 rounded-full hover:bg-neutral-800 transition-colors font-medium shadow-lg shadow-neutral-200"
          >
            <Plus size={20} />
            Створити тест
          </Link>
        </div>
      </header>

      <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm overflow-hidden mb-12">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-neutral-50 border-b border-neutral-200">
              <th className="p-6 font-serif italic text-xs uppercase tracking-widest text-neutral-400">Назва тесту</th>
              <th className="p-6 font-serif italic text-xs uppercase tracking-widest text-neutral-400">Питань</th>
              <th className="p-6 font-serif italic text-xs uppercase tracking-widest text-neutral-400 text-right">Дії</th>
            </tr>
          </thead>
          <tbody>
            {quizzes.map((quiz) => (
              <tr key={quiz.id} className="border-b border-neutral-100 hover:bg-neutral-50 transition-colors group">
                <td className="p-6">
                  <div className="font-semibold text-lg">{quiz.title}</div>
                  <div className="text-sm text-neutral-500 line-clamp-1">{quiz.description}</div>
                </td>
                <td className="p-6 font-mono text-sm text-neutral-400">{quiz.question_count}</td>
                <td className="p-6 text-right">
                  <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => toggleVisibility(quiz.id, quiz.is_visible)}
                      className={`p-2 rounded-full transition-colors ${quiz.is_visible ? 'text-green-500 hover:bg-green-50' : 'text-neutral-400 hover:bg-neutral-100'}`}
                      title={quiz.is_visible ? "Приховати з головної" : "Показати на головній"}
                    >
                      {quiz.is_visible ? <Eye size={18} /> : <EyeOff size={18} />}
                    </button>
                    <Link
                      to={`/admin/quiz/${quiz.id}`}
                      className="p-2 rounded-full hover:bg-neutral-200 transition-colors text-neutral-600"
                      title="Редагувати"
                    >
                      <Edit2 size={18} />
                    </Link>
                    <button
                      onClick={() => setDeleteId(quiz.id)}
                      className="p-2 rounded-full hover:bg-red-100 transition-colors text-red-500"
                      title="Видалити"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {quizzes.length === 0 && (
              <tr>
                <td colSpan={3} className="p-12 text-center text-neutral-400">
                  <div className="flex flex-col items-center gap-4">
                    <Database size={48} strokeWidth={1} />
                    <p>База тестів порожня</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="bg-neutral-50 rounded-3xl p-8 border border-neutral-200">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">Шаблон для імпорту Excel</h2>
          <button
            onClick={() => {
              const table = document.getElementById('template-table');
              if (!table) return;
              const rows = Array.from(table.querySelectorAll('tr'));
              const text = rows.map(row => {
                const cells = Array.from(row.querySelectorAll('th, td'));
                return cells.map(cell => cell.textContent).join('\t');
              }).join('\n');
              navigator.clipboard.writeText(text);
              alert("Шаблон скопійовано! Тепер ви можете вставити його в Excel.");
            }}
            className="flex items-center gap-2 text-sm font-medium bg-white border border-neutral-200 px-4 py-2 rounded-full hover:bg-neutral-100 transition-colors"
          >
            <Download size={16} />
            Скопіювати шаблон
          </button>
        </div>
        <div className="mb-6 space-y-2">
          <p className="text-neutral-600">
            Ви можете скопіювати цю таблицю та вставити її в Excel, щоб створити свій тест. 
            Потім збережіть файл як <b>.xlsx</b> та завантажте його через кнопку "Імпорт Excel".
          </p>
          <div className="flex flex-wrap gap-4 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-green-100 border border-green-200 rounded"></div>
              <span className="text-neutral-500">Зелений фон (у 3-й колонці) = правильна відповідь</span>
            </div>
            <div className="flex items-center gap-2 text-neutral-500">
              <span className="font-bold">Колонка 1 або 2</span>
              <span>= початок нового питання</span>
            </div>
          </div>
        </div>
        
        <div className="overflow-x-auto bg-white rounded-2xl border border-neutral-200">
          <table id="template-table" className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-neutral-100 border-b border-neutral-200">
                <th className="p-4 font-bold border-r border-neutral-200">№ Питання</th>
                <th className="p-4 font-bold border-r border-neutral-200">Текст питання</th>
                <th className="p-4 font-bold">Варіант відповіді</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-neutral-100">
                <td className="p-4 border-r border-neutral-200">1</td>
                <td className="p-4 border-r border-neutral-200">Яка столиця України?</td>
                <td className="p-4 bg-green-50">Київ</td>
              </tr>
              <tr className="border-b border-neutral-100">
                <td className="p-4 border-r border-neutral-200"></td>
                <td className="p-4 border-r border-neutral-200"></td>
                <td className="p-4">Львів</td>
              </tr>
              <tr className="border-b border-neutral-100">
                <td className="p-4 border-r border-neutral-200"></td>
                <td className="p-4 border-r border-neutral-200"></td>
                <td className="p-4">Одеса</td>
              </tr>
              <tr className="border-b border-neutral-100">
                <td className="p-4 border-r border-neutral-200 font-bold">2</td>
                <td className="p-4 border-r border-neutral-200 font-bold">Які міста є обласними центрами?</td>
                <td className="p-4 bg-green-50">Харків</td>
              </tr>
              <tr className="border-b border-neutral-100">
                <td className="p-4 border-r border-neutral-200"></td>
                <td className="p-4 border-r border-neutral-200"></td>
                <td className="p-4 bg-green-50">Дніпро</td>
              </tr>
              <tr className="border-b border-neutral-100">
                <td className="p-4 border-r border-neutral-200"></td>
                <td className="p-4 border-r border-neutral-200"></td>
                <td className="p-4">Бердянськ</td>
              </tr>
              <tr className="border-b border-neutral-100">
                <td className="p-4 border-r border-neutral-200"></td>
                <td className="p-4 border-r border-neutral-200"></td>
                <td className="p-4">Одеса</td>
              </tr>
              <tr className="border-b border-neutral-100">
                <td className="p-4 border-r border-neutral-200">3</td>
                <td className="p-4 border-r border-neutral-200">Які кольори прапора?</td>
                <td className="p-4 bg-green-50">Синій</td>
              </tr>
              <tr className="border-b border-neutral-100">
                <td className="p-4 border-r border-neutral-200"></td>
                <td className="p-4 border-r border-neutral-200"></td>
                <td className="p-4 bg-green-50">Жовтий</td>
              </tr>
              <tr>
                <td className="p-4 border-r border-neutral-200"></td>
                <td className="p-4 border-r border-neutral-200"></td>
                <td className="p-4">Червоний</td>
              </tr>
            </tbody>
          </table>
        </div>
        
        <div className="mt-6 flex items-start gap-3 text-sm text-neutral-500 bg-white p-4 rounded-2xl border border-neutral-200">
          <div className="bg-neutral-900 text-white w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-bold">!</div>
          <p>
            <b>Важливо:</b> Виділяйте правильні відповіді <b>зеленим кольором</b> в Excel. 
            Система автоматично визначить тип питання (одна чи декілька відповідей) за кількістю виділених клітинок.
          </p>
        </div>
      </div>
    </div>
  );
}
