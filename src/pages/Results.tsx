import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Search, Calendar, User, CheckCircle2, XCircle, Download, ChevronRight, ChevronDown, ClipboardList, Trash2, Edit2, Home } from "lucide-react";
import ExcelJS from "exceljs";

interface TestResult {
  id: number;
  quiz_id: number;
  quiz_title: string;
  user_name: string;
  first_name?: string;
  last_name?: string;
  score: number;
  total_questions: number;
  percentage: number;
  grade: number;
  passed: boolean;
  completed_at: string;
  attempt_count: number;
}

interface UserGroup {
  name: string;
  first_name?: string;
  last_name?: string;
  attempts: TestResult[];
}

export default function Results() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedQuizTitle, setSelectedQuizTitle] = useState<string | null>(null);
  const [expandedUser, setExpandedUser] = useState<string | null>(null);

  // Modals state
  const [deleteAttemptId, setDeleteAttemptId] = useState<number | null>(null);
  const [deleteUserGroup, setDeleteUserGroup] = useState<UserGroup | null>(null);
  const [editUser, setEditUser] = useState<UserGroup | null>(null);
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [showDeleteQuizConfirm, setShowDeleteQuizConfirm] = useState(false);
  const [showExportConfig, setShowExportConfig] = useState(false);
  const [exportConfig, setExportConfig] = useState({
    selectedQuizzes: [] as string[],
    startDate: "",
    endDate: "",
    sortBy: "date" as "date" | "best_per_quiz" | "best_overall"
  });

  useEffect(() => {
    fetchResults();
  }, []);

  const fetchResults = () => {
    fetch("/api/results")
      .then((res) => res.json())
      .then(setResults);
  };

  const deleteAttempt = async (id: number) => {
    try {
      const response = await fetch(`/api/results/${id}`, { method: "DELETE" });
      if (response.ok) {
        fetchResults();
        setDeleteAttemptId(null);
      }
    } catch (error) {
      console.error("Delete attempt error:", error);
    }
  };

  const deleteUserResults = async (user: UserGroup) => {
    const quiz = results.find(r => r.quiz_title === selectedQuizTitle);
    if (!quiz) return;

    try {
      const response = await fetch("/api/results/user", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quiz_id: quiz.quiz_id,
          first_name: user.first_name,
          last_name: user.last_name,
          user_name: user.name
        }),
      });
      if (response.ok) {
        fetchResults();
        setDeleteUserGroup(null);
        setExpandedUser(null);
      }
    } catch (error) {
      console.error("Delete user results error:", error);
    }
  };

  const deleteQuizResults = async () => {
    if (!selectedQuizTitle) return;

    try {
      const response = await fetch(`/api/results/quiz/${encodeURIComponent(selectedQuizTitle)}`, {
        method: "DELETE",
      });
      if (response.ok) {
        fetchResults();
        setSelectedQuizTitle(null);
        setShowDeleteQuizConfirm(false);
      }
    } catch (error) {
      console.error("Delete quiz results error:", error);
    }
  };

  const renameUser = async () => {
    const quiz = results.find(r => r.quiz_title === selectedQuizTitle);
    if (!quiz || !editUser) return;

    try {
      const response = await fetch("/api/results/user/rename", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quiz_id: quiz.quiz_id,
          old_first_name: editUser.first_name,
          old_last_name: editUser.last_name,
          old_user_name: editUser.name,
          new_first_name: newFirstName,
          new_last_name: newLastName
        }),
      });
      if (response.ok) {
        fetchResults();
        setEditUser(null);
      }
    } catch (error) {
      console.error("Rename user error:", error);
    }
  };

  const quizStats = useMemo(() => {
    const stats: Record<string, { title: string; count: number; lastActivity: string }> = {};
    results.forEach(r => {
      if (!stats[r.quiz_title]) {
        stats[r.quiz_title] = { title: r.quiz_title, count: 0, lastActivity: r.completed_at };
      }
      stats[r.quiz_title].count++;
      if (new Date(r.completed_at) > new Date(stats[r.quiz_title].lastActivity)) {
        stats[r.quiz_title].lastActivity = r.completed_at;
      }
    });
    return Object.values(stats).sort((a, b) => new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime());
  }, [results]);

  const quizResults = useMemo(() => {
    if (!selectedQuizTitle) return [];
    return results.filter(r => r.quiz_title === selectedQuizTitle);
  }, [results, selectedQuizTitle]);

  const groupedByUser = useMemo(() => {
    const groups: Record<string, TestResult[]> = {};
    quizResults.forEach(r => {
      const userKey = `${r.first_name || ""} ${r.last_name || ""}`.trim() || r.user_name;
      if (!groups[userKey]) groups[userKey] = [];
      groups[userKey].push(r);
    });
    
    // Sort users by their best score or last attempt
    return Object.entries(groups)
      .map(([name, attempts]): UserGroup => ({
        name,
        first_name: attempts[0].first_name,
        last_name: attempts[0].last_name,
        attempts: attempts.sort((a, b) => new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime())
      }))
      .filter(u => u.name.toLowerCase().includes(searchTerm.toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [quizResults, searchTerm]);

  const exportToExcel = async () => {
    let dataToExport = [...results];

    // Filter by selected quizzes
    if (exportConfig.selectedQuizzes.length > 0) {
      dataToExport = dataToExport.filter(r => exportConfig.selectedQuizzes.includes(r.quiz_title));
    }

    // Filter by date range
    if (exportConfig.startDate) {
      const start = new Date(exportConfig.startDate);
      start.setHours(0, 0, 0, 0);
      dataToExport = dataToExport.filter(r => new Date(r.completed_at) >= start);
    }
    if (exportConfig.endDate) {
      const end = new Date(exportConfig.endDate);
      end.setHours(23, 59, 59, 999);
      dataToExport = dataToExport.filter(r => new Date(r.completed_at) <= end);
    }

    // Sorting logic
    if (exportConfig.sortBy === "best_overall") {
      dataToExport.sort((a, b) => b.percentage - a.percentage);
    } else if (exportConfig.sortBy === "best_per_quiz") {
      // Group by user and quiz, keep only best attempt
      const bestAttempts: Record<string, TestResult> = {};
      dataToExport.forEach(r => {
        const key = `${r.user_name}_${r.quiz_id}`;
        if (!bestAttempts[key] || r.percentage > bestAttempts[key].percentage) {
          bestAttempts[key] = r;
        }
      });
      dataToExport = Object.values(bestAttempts).sort((a, b) => a.quiz_title.localeCompare(b.quiz_title) || b.percentage - a.percentage);
    } else {
      dataToExport.sort((a, b) => new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime());
    }

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Результати");

    worksheet.columns = [
      { header: "Дата та час", key: "date", width: 20 },
      { header: "Ім'я", key: "firstName", width: 15 },
      { header: "Прізвище", key: "lastName", width: 15 },
      { header: "Тест", key: "quiz", width: 30 },
      { header: "Результат (%)", key: "percentage", width: 15 },
      { header: "Бали", key: "score", width: 15 },
      { header: "Оцінка", key: "grade", width: 10 },
      { header: "Статус", key: "status", width: 15 },
      { header: "Спроба №", key: "attempt", width: 10 },
    ];

    dataToExport.forEach(r => {
      worksheet.addRow({
        date: new Date(r.completed_at).toLocaleString('uk-UA'),
        firstName: r.first_name || r.user_name.split(' ')[0],
        lastName: r.last_name || r.user_name.split(' ')[1] || "",
        quiz: r.quiz_title,
        percentage: r.percentage,
        score: `${r.score}/${r.total_questions}`,
        grade: r.grade,
        status: r.passed ? "Пройдено" : "Не пройдено",
        attempt: r.attempt_count
      });
    });

    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' }
    };

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `results_${new Date().toISOString().split('T')[0]}.xlsx`;
    anchor.click();
    window.URL.revokeObjectURL(url);
    setShowExportConfig(false);
  };

  return (
    <div className="max-w-6xl mx-auto p-8 text-neutral-900">
      {/* Delete Attempt Modal */}
      {deleteAttemptId && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white p-8 rounded-3xl shadow-2xl max-w-sm w-full text-center border border-neutral-200">
            <h3 className="text-xl font-bold mb-4">Видалити цей результат?</h3>
            <p className="text-neutral-500 mb-8">Ця дія видалить цей конкретний результат тестування. Це неможливо скасувати.</p>
            <div className="flex gap-3">
              <button 
                onClick={() => setDeleteAttemptId(null)}
                className="flex-1 px-6 py-3 rounded-full border border-neutral-200 font-bold hover:bg-neutral-50 transition-colors"
              >
                Скасувати
              </button>
              <button 
                onClick={() => deleteAttempt(deleteAttemptId)}
                className="flex-1 px-6 py-3 rounded-full bg-red-500 text-white font-bold hover:bg-red-600 transition-colors"
              >
                Видалити
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete User Results Modal */}
      {deleteUserGroup && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white p-8 rounded-3xl shadow-2xl max-w-sm w-full text-center border border-neutral-200">
            <h3 className="text-xl font-bold mb-4">Видалити всі результати користувача?</h3>
            <p className="text-neutral-500 mb-8">Ви видалите всі спроби користувача <b>{deleteUserGroup.name}</b> для цього тесту.</p>
            <div className="flex gap-3">
              <button 
                onClick={() => setDeleteUserGroup(null)}
                className="flex-1 px-6 py-3 rounded-full border border-neutral-200 font-bold hover:bg-neutral-50 transition-colors"
              >
                Скасувати
              </button>
              <button 
                onClick={() => deleteUserResults(deleteUserGroup)}
                className="flex-1 px-6 py-3 rounded-full bg-red-500 text-white font-bold hover:bg-red-600 transition-colors"
              >
                Видалити все
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Quiz Results Modal */}
      {showDeleteQuizConfirm && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white p-8 rounded-3xl shadow-2xl max-w-sm w-full text-center border border-neutral-200">
            <h3 className="text-xl font-bold mb-4">Видалити всі результати тесту?</h3>
            <p className="text-neutral-500 mb-8">Ви видалите абсолютно всі результати для тесту <b>{selectedQuizTitle}</b>. Цю дію неможливо скасувати.</p>
            <div className="flex gap-3">
              <button 
                onClick={() => setShowDeleteQuizConfirm(false)}
                className="flex-1 px-6 py-3 rounded-full border border-neutral-200 font-bold hover:bg-neutral-50 transition-colors"
              >
                Скасувати
              </button>
              <button 
                onClick={deleteQuizResults}
                className="flex-1 px-6 py-3 rounded-full bg-red-600 text-white font-bold hover:bg-red-700 transition-colors"
              >
                Видалити все
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editUser && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white p-8 rounded-3xl shadow-2xl max-w-md w-full border border-neutral-200">
            <h3 className="text-xl font-bold mb-6">Редагувати дані користувача</h3>
            <div className="space-y-4 mb-8">
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-neutral-400 mb-2">Прізвище</label>
                <input 
                  type="text" 
                  value={newLastName}
                  onChange={(e) => setNewLastName(e.target.value)}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl px-4 py-3 outline-none focus:border-neutral-900 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-neutral-400 mb-2">Ім'я</label>
                <input 
                  type="text" 
                  value={newFirstName}
                  onChange={(e) => setNewFirstName(e.target.value)}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl px-4 py-3 outline-none focus:border-neutral-900 transition-colors"
                />
              </div>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={() => setEditUser(null)}
                className="flex-1 px-6 py-3 rounded-full border border-neutral-200 font-bold hover:bg-neutral-50 transition-colors"
              >
                Скасувати
              </button>
              <button 
                onClick={renameUser}
                className="flex-1 px-6 py-3 rounded-full bg-neutral-900 text-white font-bold hover:bg-neutral-800 transition-colors"
              >
                Зберегти
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Export Configuration Modal */}
      {showExportConfig && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white p-8 rounded-3xl shadow-2xl max-w-2xl w-full border border-neutral-200 max-h-[90vh] overflow-y-auto">
            <h3 className="text-2xl font-bold mb-6">Налаштування експорту</h3>
            
            <div className="space-y-8">
              {/* Quiz Selection */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-neutral-400 mb-4">Виберіть тести для експорту</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {quizStats.map(quiz => (
                    <label key={quiz.title} className="flex items-center gap-3 p-3 rounded-2xl border border-neutral-100 hover:bg-neutral-50 cursor-pointer transition-colors">
                      <input 
                        type="checkbox"
                        checked={exportConfig.selectedQuizzes.includes(quiz.title)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setExportConfig(prev => ({ ...prev, selectedQuizzes: [...prev.selectedQuizzes, quiz.title] }));
                          } else {
                            setExportConfig(prev => ({ ...prev, selectedQuizzes: prev.selectedQuizzes.filter(t => t !== quiz.title) }));
                          }
                        }}
                        className="w-5 h-5 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                      />
                      <span className="text-sm font-medium truncate">{quiz.title}</span>
                    </label>
                  ))}
                  {quizStats.length === 0 && <p className="text-neutral-400 text-sm italic">Тестів не знайдено</p>}
                </div>
                <div className="mt-3 flex gap-4">
                  <button 
                    onClick={() => setExportConfig(prev => ({ ...prev, selectedQuizzes: quizStats.map(q => q.title) }))}
                    className="text-xs font-bold text-neutral-400 hover:text-neutral-900 transition-colors"
                  >
                    Вибрати всі
                  </button>
                  <button 
                    onClick={() => setExportConfig(prev => ({ ...prev, selectedQuizzes: [] }))}
                    className="text-xs font-bold text-neutral-400 hover:text-neutral-900 transition-colors"
                  >
                    Очистити вибір
                  </button>
                </div>
              </div>

              {/* Date Range */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-neutral-400 mb-4">Період (необов'язково)</label>
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1">
                    <span className="block text-[10px] text-neutral-400 mb-1 ml-1">Від</span>
                    <input 
                      type="date" 
                      value={exportConfig.startDate}
                      onChange={(e) => setExportConfig(prev => ({ ...prev, startDate: e.target.value }))}
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl px-4 py-3 outline-none focus:border-neutral-900 transition-colors"
                    />
                  </div>
                  <div className="flex-1">
                    <span className="block text-[10px] text-neutral-400 mb-1 ml-1">До</span>
                    <input 
                      type="date" 
                      value={exportConfig.endDate}
                      onChange={(e) => setExportConfig(prev => ({ ...prev, endDate: e.target.value }))}
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl px-4 py-3 outline-none focus:border-neutral-900 transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Sorting */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-neutral-400 mb-4">Сортування та фільтрація</label>
                <div className="space-y-3">
                  <label className="flex items-center gap-3 p-4 rounded-2xl border border-neutral-100 hover:bg-neutral-50 cursor-pointer transition-colors">
                    <input 
                      type="radio" 
                      name="sortBy"
                      checked={exportConfig.sortBy === "date"}
                      onChange={() => setExportConfig(prev => ({ ...prev, sortBy: "date" }))}
                      className="w-5 h-5 border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                    />
                    <div>
                      <div className="font-bold text-sm">За датою (всі спроби)</div>
                      <div className="text-xs text-neutral-500">Експортувати всі результати, відсортовані за часом завершення.</div>
                    </div>
                  </label>
                  <label className="flex items-center gap-3 p-4 rounded-2xl border border-neutral-100 hover:bg-neutral-50 cursor-pointer transition-colors">
                    <input 
                      type="radio" 
                      name="sortBy"
                      checked={exportConfig.sortBy === "best_per_quiz"}
                      onChange={() => setExportConfig(prev => ({ ...prev, sortBy: "best_per_quiz" }))}
                      className="w-5 h-5 border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                    />
                    <div>
                      <div className="font-bold text-sm">Кращий результат за кожним тестом</div>
                      <div className="text-xs text-neutral-500">Для кожного користувача та тесту буде збережено лише спробу з найвищим балом.</div>
                    </div>
                  </label>
                  <label className="flex items-center gap-3 p-4 rounded-2xl border border-neutral-100 hover:bg-neutral-50 cursor-pointer transition-colors">
                    <input 
                      type="radio" 
                      name="sortBy"
                      checked={exportConfig.sortBy === "best_overall"}
                      onChange={() => setExportConfig(prev => ({ ...prev, sortBy: "best_overall" }))}
                      className="w-5 h-5 border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                    />
                    <div>
                      <div className="font-bold text-sm">За рейтингом (всі спроби)</div>
                      <div className="text-xs text-neutral-500">Всі результати, відсортовані від найвищого відсотка до найнижчого.</div>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-10">
              <button 
                onClick={() => setShowExportConfig(false)}
                className="flex-1 px-6 py-4 rounded-full border border-neutral-200 font-bold hover:bg-neutral-50 transition-colors"
              >
                Скасувати
              </button>
              <button 
                onClick={exportToExcel}
                className="flex-1 px-6 py-4 rounded-full bg-green-600 text-white font-bold hover:bg-green-700 transition-colors shadow-lg shadow-green-100 flex items-center justify-center gap-2"
              >
                <Download size={20} />
                Експортувати
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12 border-b border-neutral-200 pb-6">
        <div className="flex items-center gap-4">
          <Link 
            to={selectedQuizTitle ? "/admin/results" : "/"} 
            onClick={(e) => {
              if (selectedQuizTitle) {
                e.preventDefault();
                setSelectedQuizTitle(null);
                setExpandedUser(null);
              }
            }}
            className="p-2 rounded-full hover:bg-neutral-100 transition-colors"
          >
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-4xl font-bold tracking-tight">
              {selectedQuizTitle ? selectedQuizTitle : "Результати"}
            </h1>
            <p className="text-neutral-500 mt-2">
              {selectedQuizTitle ? "Результати за користувачами" : "Виберіть тест для перегляду результатів"}
            </p>
          </div>
        </div>
        
        <div className="flex gap-4">
          {selectedQuizTitle && (
            <button
              onClick={() => setShowDeleteQuizConfirm(true)}
              className="flex items-center gap-2 bg-red-50 text-red-600 px-6 py-3 rounded-full hover:bg-red-100 transition-colors font-medium"
            >
              <Trash2 size={18} />
              Видалити всі результати тесту
            </button>
          )}
          <Link
            to="/"
            className="flex items-center gap-2 border border-neutral-200 px-6 py-3 rounded-full hover:bg-neutral-100 transition-colors font-medium"
          >
            <Home size={18} />
            На головну
          </Link>
          <button
            onClick={() => setShowExportConfig(true)}
            className="flex items-center gap-2 bg-green-600 text-white px-6 py-3 rounded-full hover:bg-green-700 transition-colors font-medium shadow-lg shadow-green-100"
          >
            <Download size={18} />
            Експорт Excel
          </button>
        </div>
      </header>

      {!selectedQuizTitle ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {quizStats.map((quiz) => (
            <button
              key={quiz.title}
              onClick={() => setSelectedQuizTitle(quiz.title)}
              className="bg-white p-8 rounded-3xl border border-neutral-200 shadow-sm hover:shadow-md hover:border-neutral-900 transition-all text-left group"
            >
              <div className="w-12 h-12 bg-neutral-100 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-neutral-900 group-hover:text-white transition-colors">
                <ClipboardList size={24} />
              </div>
              <h3 className="text-xl font-bold mb-2">{quiz.title}</h3>
              <div className="flex flex-col gap-1 text-sm text-neutral-500">
                <div className="flex items-center gap-2">
                  <User size={14} />
                  {quiz.count} проходжень
                </div>
                <div className="flex items-center gap-2">
                  <Calendar size={14} />
                  Останнє: {new Date(quiz.lastActivity).toLocaleDateString('uk-UA')}
                </div>
              </div>
            </button>
          ))}
          {quizStats.length === 0 && (
            <div className="col-span-full p-20 text-center text-neutral-400 bg-neutral-50 rounded-3xl border border-dashed border-neutral-200">
              Результатів ще немає
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative mb-8">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
            <input
              type="text"
              placeholder="Пошук за ім'ям або прізвищем..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-neutral-200 rounded-2xl pl-12 pr-4 py-4 text-lg outline-none focus:border-neutral-900 transition-colors shadow-sm"
            />
          </div>

          <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm overflow-hidden">
            {groupedByUser.map((user) => (
              <div key={user.name} className="border-b border-neutral-100 last:border-0">
                <div
                  onClick={() => setExpandedUser(expandedUser === user.name ? null : user.name)}
                  className="w-full flex items-center justify-between p-6 hover:bg-neutral-50 transition-colors cursor-pointer"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedUser(expandedUser === user.name ? null : user.name);
                    }
                  }}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-neutral-100 rounded-full flex items-center justify-center font-bold text-neutral-600">
                      {user.name.charAt(0)}
                    </div>
                    <div className="text-left">
                      <div className="font-bold text-lg">{user.name}</div>
                      <div className="text-sm text-neutral-500">{user.attempts.length} спроб(и)</div>
                    </div>
                  </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right hidden sm:block">
                        <div className="text-xs text-neutral-400 uppercase tracking-widest mb-1">Кращий результат</div>
                        <div className="font-mono font-bold text-green-600">
                          {Math.max(...user.attempts.map(a => a.percentage))}%
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setNewFirstName(user.first_name || user.name.split(' ')[0]);
                            setNewLastName(user.last_name || user.name.split(' ')[1] || "");
                            setEditUser(user);
                          }}
                          className="p-2 rounded-full hover:bg-neutral-200 transition-colors text-neutral-400 hover:text-neutral-900"
                          title="Редагувати ім'я"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteUserGroup(user);
                          }}
                          className="p-2 rounded-full hover:bg-red-50 transition-colors text-neutral-400 hover:text-red-500"
                          title="Видалити всі спроби"
                        >
                          <Trash2 size={16} />
                        </button>
                        {expandedUser === user.name ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
                      </div>
                    </div>
                </div>

                {expandedUser === user.name && (
                  <div className="bg-neutral-50 p-6 pt-0 space-y-3">
                    <div className="grid grid-cols-5 gap-4 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                      <div className="col-span-1">Дата</div>
                      <div className="col-span-1">Спроба</div>
                      <div className="col-span-1 text-center">Результат</div>
                      <div className="col-span-1 text-center">Оцінка</div>
                      <div className="col-span-1 text-right">Деталі</div>
                    </div>
                    {user.attempts.map((attempt) => (
                      <div key={attempt.id} className="grid grid-cols-5 gap-4 items-center bg-white p-4 rounded-2xl border border-neutral-100 shadow-sm">
                        <div className="col-span-1 text-sm text-neutral-500">
                          {new Date(attempt.completed_at).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        </div>
                        <div className="col-span-1">
                          <span className="bg-neutral-100 px-2 py-1 rounded text-[10px] font-mono font-bold">#{attempt.attempt_count}</span>
                        </div>
                        <div className="col-span-1 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {attempt.passed ? <CheckCircle2 size={14} className="text-green-500" /> : <XCircle size={14} className="text-red-500" />}
                            <span className={`font-bold ${attempt.passed ? 'text-green-600' : 'text-red-600'}`}>{attempt.percentage}%</span>
                          </div>
                        </div>
                        <div className="col-span-1 text-center font-bold text-lg">{attempt.grade}</div>
                        <div className="col-span-1 flex items-center justify-end gap-3">
                          <Link
                            to={`/admin/results/${attempt.id}`}
                            className="text-xs font-bold text-neutral-400 hover:text-neutral-900 transition-colors"
                          >
                            Переглянути
                          </Link>
                          <button
                            onClick={() => setDeleteAttemptId(attempt.id)}
                            className="p-2 rounded-full hover:bg-red-50 transition-colors text-neutral-400 hover:text-red-500"
                            title="Видалити результат"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {groupedByUser.length === 0 && (
              <div className="p-12 text-center text-neutral-400">
                Користувачів не знайдено
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
