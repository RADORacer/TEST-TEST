import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Clock, CheckCircle2, XCircle, RotateCcw, Home as HomeIcon, SkipForward, User, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface Option {
  id: number;
  text: string;
  is_correct: boolean;
}

interface Question {
  id: number;
  type: "single" | "multiple" | "image";
  text: string;
  image_url?: string;
  options: Option[];
}

interface GradeEntry {
  grade: number;
  max_errors: number;
}

interface Quiz {
  id: number;
  title: string;
  description: string;
  timer_minutes: number;
  question_count: number;
  pass_grade: number;
  questions: Question[];
  grading_scale: GradeEntry[];
}

interface AnswerFeedback {
  question_text: string;
  user_answer: string;
  correct_answer: string;
  is_correct: boolean;
}

export default function QuizPlayer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number[]>>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [isTimeUp, setIsTimeUp] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [showNameModal, setShowNameModal] = useState(true);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [resultFeedback, setResultFeedback] = useState<AnswerFeedback[]>([]);
  const [finalResult, setFinalResult] = useState<{ score: number; percentage: number; grade: number; passed: boolean } | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    fetch(`/api/quizzes/${id}`)
      .then((res) => res.json())
      .then((data: Quiz) => {
        setQuiz(data);
        setTimeLeft(data.timer_minutes * 60);
        
        // Randomize and limit questions, and randomize options for each question
        const shuffled = [...data.questions].sort(() => Math.random() - 0.5);
        const selected = shuffled.slice(0, data.question_count).map(q => ({
          ...q,
          options: [...q.options].sort(() => Math.random() - 0.5)
        }));
        setQuestions(selected);
      });
  }, [id]);

  useEffect(() => {
    if (timeLeft > 0 && !isFinished && !showNameModal) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current!);
            setIsTimeUp(true);
            finishQuiz();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timeLeft, isFinished, showNameModal]);

  const handleAnswer = (optionId: number) => {
    const q = questions[currentIndex];
    const currentAnswers = answers[q.id] || [];
    
    if (q.type === "single" || q.type === "image") {
      setAnswers({ ...answers, [q.id]: [optionId] });
    } else {
      if (currentAnswers.includes(optionId)) {
        setAnswers({ ...answers, [q.id]: currentAnswers.filter(id => id !== optionId) });
      } else {
        setAnswers({ ...answers, [q.id]: [...currentAnswers, optionId] });
      }
    }
  };

  const skipQuestion = () => {
    const currentQ = questions[currentIndex];
    const newQuestions = [...questions];
    newQuestions.splice(currentIndex, 1);
    newQuestions.push(currentQ);
    setQuestions(newQuestions);
    // Don't increment index, because the next question is now at the same index
  };

  const finishQuiz = async () => {
    if (!quiz) return;
    
    let correctCount = 0;
    const feedbacks: AnswerFeedback[] = questions.map((q) => {
      const userOptionIds = answers[q.id] || [];
      const correctOptions = q.options.filter(o => o.is_correct);
      const correctOptionIds = correctOptions.map(o => o.id);
      
      const isCorrect = userOptionIds.length === correctOptionIds.length && 
                        userOptionIds.every(id => correctOptionIds.includes(id));
      
      if (isCorrect) correctCount++;

      return {
        question_text: q.text,
        user_answer: q.options.filter(o => userOptionIds.includes(o.id)).map(o => o.text).join(", ") || "Немає відповіді",
        correct_answer: correctOptions.map(o => o.text).join(", "),
        is_correct: isCorrect
      };
    });

    const totalQuestions = questions.length;
    const errorCount = totalQuestions - correctCount;
    const percentage = Math.round((correctCount / totalQuestions) * 100);
    
    // Calculate grade 1-12 based on max_errors
    let grade = 1;
    if (quiz.grading_scale?.length) {
      const sortedScale = [...quiz.grading_scale].sort((a, b) => b.grade - a.grade);
      const matchingGrade = sortedScale.find(s => errorCount <= s.max_errors);
      if (matchingGrade) {
        grade = matchingGrade.grade;
      }
    } else {
      // Fallback: simple linear scale if no grading scale exists
      grade = Math.max(1, Math.min(12, Math.ceil((percentage / 100) * 12)));
    }

    const passed = grade >= (quiz.pass_grade || 9);
    const result = { score: correctCount, percentage, grade, passed };
    
    setFinalResult(result);
    setResultFeedback(feedbacks);
    setIsFinished(true);

    // Save to DB
    await fetch("/api/results", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        quiz_id: quiz.id,
        quiz_title: quiz.title,
        first_name: firstName,
        last_name: lastName,
        score: correctCount,
        total_questions: questions.length,
        percentage,
        grade,
        passed,
        answers: feedbacks
      })
    });
  };

  if (!quiz || (questions.length === 0 && !isFinished)) return <div className="p-20 text-center text-neutral-400">Завантаження...</div>;

  if (showNameModal) {
    return (
      <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-10 rounded-3xl shadow-2xl max-w-md w-full relative border border-neutral-200"
        >
          <button 
            onClick={() => navigate("/")}
            className="absolute top-6 right-6 p-2 rounded-full hover:bg-neutral-100 transition-colors text-neutral-400"
          >
            <X size={24} />
          </button>

          <div className="flex flex-col items-center text-center mb-8">
            <div className="w-16 h-16 bg-neutral-100 rounded-full flex items-center justify-center mb-4">
              <User size={32} className="text-neutral-900" />
            </div>
            <h2 className="text-2xl font-bold">Представтеся</h2>
            <p className="text-neutral-500 mt-2">Введіть ваше прізвище та ім'я для початку тесту</p>
          </div>
          
          <div className="space-y-4 mb-6">
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-neutral-400 mb-2 ml-2">Прізвище</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl px-6 py-4 text-lg outline-none focus:border-neutral-900 transition-colors"
                placeholder="Введіть прізвище..."
                autoFocus
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-neutral-400 mb-2 ml-2">Ім'я</label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl px-6 py-4 text-lg outline-none focus:border-neutral-900 transition-colors"
                placeholder="Введіть ім'я..."
              />
            </div>
          </div>
          
          <button
            disabled={!firstName.trim() || !lastName.trim()}
            onClick={() => setShowNameModal(false)}
            className="w-full bg-neutral-900 text-white py-4 rounded-2xl font-bold text-lg hover:bg-neutral-800 transition-colors disabled:opacity-50"
          >
            Почати тест
          </button>
        </motion.div>
      </div>
    );
  }

  if (isFinished && finalResult) {
    return (
      <div className="max-w-4xl mx-auto p-8 py-20">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white p-12 rounded-3xl border border-neutral-200 shadow-xl mb-12"
        >
          {isTimeUp && (
            <div className="mb-8 p-4 bg-red-50 text-red-600 rounded-2xl border border-red-100 font-medium text-center">
              Час вийшов! Тест зупинено.
            </div>
          )}
          
          <div className="text-center mb-12">
            {finalResult.passed ? (
              <CheckCircle2 size={80} className="mx-auto text-green-500 mb-4" />
            ) : (
              <XCircle size={80} className="mx-auto text-red-500 mb-4" />
            )}
            <h1 className="text-4xl font-bold tracking-tight">
              {finalResult.passed ? "Тест пройдено!" : "Тест не пройдено"}
            </h1>
            <p className="text-neutral-500 mt-2">{firstName} {lastName}, ваш результат збережено</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-12">
            <div className="p-6 bg-neutral-50 rounded-2xl text-center">
              <div className="text-xs text-neutral-400 uppercase tracking-widest mb-1">Оцінка</div>
              <div className="text-4xl font-bold text-neutral-900">{finalResult.grade}</div>
            </div>
            <div className="p-6 bg-neutral-50 rounded-2xl text-center">
              <div className="text-xs text-neutral-400 uppercase tracking-widest mb-1">Відсоток</div>
              <div className="text-4xl font-bold text-neutral-900">{finalResult.percentage}%</div>
            </div>
            <div className="p-6 bg-neutral-50 rounded-2xl text-center">
              <div className="text-xs text-neutral-400 uppercase tracking-widest mb-1">Правильно</div>
              <div className="text-4xl font-bold text-neutral-900">{finalResult.score} / {questions.length}</div>
            </div>
          </div>

          <div className="flex flex-col md:flex-row gap-4 justify-center">
            <Link 
              to="/"
              className="flex items-center justify-center gap-2 bg-neutral-900 text-white px-8 py-4 rounded-full hover:bg-neutral-800 transition-colors font-bold shadow-lg shadow-neutral-200"
            >
              <HomeIcon size={20} />
              На головну
            </Link>
          </div>
        </motion.div>

        <div className="space-y-6">
          <h2 className="text-2xl font-bold tracking-tight">Детальний звіт</h2>
          {resultFeedback.map((f, idx) => (
            <div key={idx} className={`p-6 rounded-3xl border ${f.is_correct ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
              <div className="flex justify-between items-start mb-4">
                <h3 className="font-bold text-lg flex-1 leading-tight">{f.question_text}</h3>
                {f.is_correct ? (
                  <CheckCircle2 className="text-green-500 shrink-0" size={24} />
                ) : (
                  <XCircle className="text-red-500 shrink-0" size={24} />
                )}
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex gap-2">
                  <span className="text-neutral-400 font-medium w-32 shrink-0">Ваша відповідь:</span>
                  <span className={`font-semibold ${f.is_correct ? 'text-green-700' : 'text-red-700'}`}>{f.user_answer}</span>
                </div>
                {!f.is_correct && (
                  <div className="flex gap-2">
                    <span className="text-neutral-400 font-medium w-32 shrink-0">Правильна:</span>
                    <span className="text-green-700 font-bold">{f.correct_answer}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];

  if (!currentQuestion) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-neutral-50">
        <div className="bg-white p-12 rounded-3xl shadow-xl border border-neutral-200 text-center max-w-md w-full">
          <h2 className="text-2xl font-bold mb-4">Помилка завантаження питання</h2>
          <p className="text-neutral-500 mb-8">Не вдалося завантажити поточне питання. Спробуйте оновити сторінку.</p>
          <button 
            onClick={() => window.location.reload()}
            className="w-full bg-neutral-900 text-white py-4 rounded-full font-bold hover:bg-neutral-800 transition-all shadow-lg"
          >
            Оновити сторінку
          </button>
        </div>
      </div>
    );
  }
  const formatTime = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="max-w-3xl mx-auto p-8">
      {/* Exit Confirmation Modal */}
      {showExitConfirm && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white p-8 rounded-3xl shadow-2xl max-w-sm w-full text-center border border-neutral-200">
            <h3 className="text-xl font-bold mb-4">Завершити тест достроково?</h3>
            <p className="text-neutral-500 mb-8">Всі питання, на які ви не відповіли, будуть зараховані як невірні.</p>
            <div className="flex gap-3">
              <button 
                onClick={() => setShowExitConfirm(false)}
                className="flex-1 px-6 py-3 rounded-full border border-neutral-200 font-bold hover:bg-neutral-50 transition-colors"
              >
                Продовжити
              </button>
              <button 
                onClick={() => {
                  setShowExitConfirm(false);
                  finishQuiz();
                }}
                className="flex-1 px-6 py-3 rounded-full bg-red-500 text-white font-bold hover:bg-red-600 transition-colors"
              >
                Завершити
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="flex justify-between items-center mb-12">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setShowExitConfirm(true)} 
            className="flex items-center gap-2 px-4 py-2 rounded-full border border-red-100 text-red-500 hover:bg-red-50 transition-colors font-bold text-sm"
          >
            <X size={16} />
            Завершити тест
          </button>
          <div className="ml-2">
            <h1 className="text-xl font-bold tracking-tight">{quiz.title}</h1>
            <p className="text-xs text-neutral-400 font-mono">Питання {currentIndex + 1} з {questions.length}</p>
          </div>
        </div>
        <div className={`flex items-center gap-2 px-4 py-2 rounded-full font-mono font-bold border ${timeLeft < 60 ? 'bg-red-50 text-red-600 border-red-100 animate-pulse' : 'bg-white text-neutral-900 border-neutral-200'}`}>
          <Clock size={18} />
          {formatTime(timeLeft)}
        </div>
      </header>

      <div className="mb-8 h-1 bg-neutral-100 rounded-full overflow-hidden">
        <motion.div 
          className="h-full bg-neutral-900"
          initial={{ width: 0 }}
          animate={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion.id}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          className="bg-white p-10 rounded-3xl border border-neutral-200 shadow-sm"
        >
          {currentQuestion.image_url && (
            <div className="mb-8 rounded-2xl overflow-hidden border border-neutral-100 max-h-64">
              <img src={currentQuestion.image_url} alt="Question" className="w-full h-full object-contain bg-neutral-50" />
            </div>
          )}

          <h2 className="text-2xl font-bold mb-8 leading-tight">{currentQuestion.text}</h2>

          <div className="space-y-3">
            {currentQuestion.options.map((opt) => {
              const isSelected = (answers[currentQuestion.id] || []).includes(opt.id);
              return (
                <button
                  key={opt.id}
                  onClick={() => handleAnswer(opt.id)}
                  className={`w-full text-left p-5 rounded-2xl border-2 transition-all duration-200 flex items-center justify-between group ${
                    isSelected 
                      ? 'border-neutral-900 bg-neutral-900 text-white' 
                      : 'border-neutral-100 hover:border-neutral-200 bg-neutral-50'
                  }`}
                >
                  <span className="font-medium">{opt.text}</span>
                  <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                    isSelected 
                      ? 'border-white bg-white' 
                      : 'border-neutral-200 bg-white group-hover:border-neutral-300'
                  }`}>
                    {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-neutral-900" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-12 flex justify-between items-center">
            <button
              onClick={skipQuestion}
              className="flex items-center gap-2 px-6 py-2 text-neutral-400 hover:text-neutral-900 transition-colors font-medium"
            >
              <SkipForward size={18} />
              Пропустити
            </button>
            <div className="text-sm font-mono text-neutral-400">
              Питання {currentIndex + 1} з {questions.length}
            </div>
            <button
              onClick={() => {
                if (currentIndex < questions.length - 1) {
                  setCurrentIndex(prev => prev + 1);
                } else {
                  finishQuiz();
                }
              }}
              className="bg-neutral-900 text-white px-10 py-3 rounded-full hover:bg-neutral-800 transition-colors font-bold shadow-lg shadow-neutral-200"
            >
              {currentIndex === questions.length - 1 ? "Завершити" : "Далі"}
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
