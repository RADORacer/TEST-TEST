import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import cors from "cors";
import multer from "multer";
import ExcelJS from "exceljs";

const upload = multer({ storage: multer.memoryStorage() });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(process.cwd(), "database.sqlite");
const db = new Database(dbPath);
db.pragma('foreign_keys = ON');

// Initialize database schema
db.exec(`
  CREATE TABLE IF NOT EXISTS quizzes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    timer_minutes INTEGER DEFAULT 5,
    question_count INTEGER DEFAULT 10,
    pass_percentage INTEGER DEFAULT 70,
    pass_grade INTEGER DEFAULT 10,
    is_visible BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Migration: Rename timer_seconds to timer_minutes if it exists
const columns = db.prepare("PRAGMA table_info(quizzes)").all() as any[];

// Migration: Add is_visible to quizzes if it doesn't exist
const hasIsVisible = columns.some(c => c.name === "is_visible");
if (!hasIsVisible) {
  db.exec("ALTER TABLE quizzes ADD COLUMN is_visible BOOLEAN DEFAULT 1");
}

const hasTimerSeconds = columns.some(c => c.name === "timer_seconds");
const hasTimerMinutes = columns.some(c => c.name === "timer_minutes");

if (hasTimerSeconds && !hasTimerMinutes) {
  db.exec("ALTER TABLE quizzes RENAME COLUMN timer_seconds TO timer_minutes");
  db.exec("UPDATE quizzes SET timer_minutes = timer_minutes / 60");
} else if (!hasTimerMinutes) {
  db.exec("ALTER TABLE quizzes ADD COLUMN timer_minutes INTEGER DEFAULT 5");
}

const hasPassGrade = columns.some(c => c.name === "pass_grade");
if (!hasPassGrade) {
  db.exec("ALTER TABLE quizzes ADD COLUMN pass_grade INTEGER DEFAULT 7");
}

db.exec(`
  CREATE TABLE IF NOT EXISTS grading_scales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER NOT NULL,
    grade INTEGER NOT NULL, -- 1 to 12
    max_errors INTEGER NOT NULL,
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER NOT NULL,
    type TEXT CHECK(type IN ('single', 'multiple', 'image')) NOT NULL,
    text TEXT NOT NULL,
    image_url TEXT,
    question_number TEXT,
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS options (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id INTEGER NOT NULL,
    text TEXT NOT NULL,
    is_correct BOOLEAN NOT NULL,
    FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS test_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER,
    quiz_title TEXT,
    user_name TEXT NOT NULL,
    score INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    percentage INTEGER NOT NULL,
    grade INTEGER NOT NULL,
    passed BOOLEAN NOT NULL,
    completed_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Migration: Add quiz_title to test_results if it doesn't exist
const resultColumns = db.prepare("PRAGMA table_info(test_results)").all() as any[];
const hasFirstName = resultColumns.some(c => c.name === "first_name");
const hasLastName = resultColumns.some(c => c.name === "last_name");
const hasQuizTitle = resultColumns.some(c => c.name === "quiz_title");

if (!hasFirstName) {
  db.exec("ALTER TABLE test_results ADD COLUMN first_name TEXT");
}
if (!hasLastName) {
  db.exec("ALTER TABLE test_results ADD COLUMN last_name TEXT");
}
if (!hasQuizTitle) {
  db.exec("ALTER TABLE test_results ADD COLUMN quiz_title TEXT");
}

// Migration: Add question_number to questions if it doesn't exist
const questionColumns = db.prepare("PRAGMA table_info(questions)").all() as any[];
const hasQuestionNumber = questionColumns.some(c => c.name === "question_number");
if (!hasQuestionNumber) {
  db.exec("ALTER TABLE questions ADD COLUMN question_number TEXT");
}

// Migration: Add max_errors and min_percentage to grading_scales if they don't exist
const gradingColumns = db.prepare("PRAGMA table_info(grading_scales)").all() as any[];
const hasMaxErrors = gradingColumns.some(c => c.name === "max_errors");
if (!hasMaxErrors) {
  db.exec("ALTER TABLE grading_scales ADD COLUMN max_errors INTEGER DEFAULT 0");
}
const hasMinPercentage = gradingColumns.some(c => c.name === "min_percentage");
if (!hasMinPercentage) {
  db.exec("ALTER TABLE grading_scales ADD COLUMN min_percentage INTEGER DEFAULT 0");
}

db.exec(`
  CREATE TABLE IF NOT EXISTS test_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    result_id INTEGER NOT NULL,
    question_text TEXT NOT NULL,
    user_answer TEXT NOT NULL,
    correct_answer TEXT NOT NULL,
    is_correct BOOLEAN NOT NULL,
    FOREIGN KEY (result_id) REFERENCES test_results(id) ON DELETE CASCADE
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // API Routes
  app.post("/api/quizzes/import", upload.single('file'), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(req.file.buffer);
      const worksheet = workbook.getWorksheet(1);
      if (!worksheet) return res.status(400).json({ error: "Worksheet not found" });

      // Fix Ukrainian filename encoding
      const originalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
      const quizTitle = originalName.replace('.xlsx', '');
      
      const questions: any[] = [];
      let currentQuestion: any = null;

      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // Skip header
        
        // Get values from 3 columns
        const numberValue = row.getCell(1).value;
        const questionValue = row.getCell(2).value;
        const optionValue = row.getCell(3).value;
        
        const questionNumber = numberValue ? String(numberValue).trim() : "";
        const questionText = questionValue ? String(questionValue).trim() : "";
        const optionText = optionValue ? String(optionValue).trim() : "";
        
        console.log(`Row ${rowNumber}: N="${questionNumber}", Q="${questionText}", A="${optionText}"`);
        
        if (questionText !== "" || questionNumber !== "") {
          // New question starts
          if (currentQuestion) {
            questions.push(currentQuestion);
          }
          currentQuestion = {
            number: questionNumber,
            text: questionText.replace(/^\d+\s+/, ''), // Remove leading numbers if any
            options: [],
            type: 'single'
          };
        }

        if (optionText !== "" && currentQuestion) {
          let isCorrect = false;
          
          // Check for green fill color in column 3
          const optionCell = row.getCell(3);
          if (optionCell.fill && optionCell.fill.type === 'pattern' && optionCell.fill.fgColor) {
            const argb = (optionCell.fill.fgColor as any).argb || '';
            const greenColors = [
              'FFC6EFCE', '00FF00', 'FF00FF00', 'FF92D050', '92D050', 
              'FF00B050', '00B050', 'FF008000', '008000', 'FF70AD47', '70AD47',
              'FF548235', '548235', 'FFA9D08E', 'A9D08E', 'FFE2EFDA', 'E2EFDA',
              'FF00FF00', '00FF00', 'FF34A853', '34A853', 'FF2ECC71', '2ECC71'
            ];
            if (greenColors.includes(argb.toUpperCase())) {
              isCorrect = true;
            }
          }
          currentQuestion.options.push({ text: optionText, is_correct: isCorrect ? 1 : 0 });
          
          // Update type if multiple correct answers
          if (isCorrect && currentQuestion.options.filter((o: any) => o.is_correct).length > 1) {
            currentQuestion.type = 'multiple';
          }
        }
      });

      if (currentQuestion) {
        questions.push(currentQuestion);
      }

      // Determine type for each question
      questions.forEach(q => {
        const correctCount = q.options.filter((o: any) => o.is_correct).length;
        q.type = correctCount > 1 ? 'multiple' : 'single';
      });

      if (questions.length === 0) return res.status(400).json({ error: "No questions found in file" });

      const importQuiz = db.transaction(() => {
        const info = db.prepare(
          "INSERT INTO quizzes (title, description, timer_minutes, question_count, pass_grade, is_visible) VALUES (?, ?, ?, ?, ?, ?)"
        ).run(quizTitle, "Імпортовано з Excel", 5, Math.min(10, questions.length), 10, 1);
        
        const quizId = info.lastInsertRowid;
        
        // Add default grading scale (1-12)
        // 12: 0 errors
        // 11: 1 error
        // 6: 50% of asked questions (basis 10)
        const N_basis = 10;
        const halfErrors = Math.floor(N_basis / 2);
        const insertGrade = db.prepare("INSERT INTO grading_scales (quiz_id, grade, max_errors, min_percentage) VALUES (?, ?, ?, ?)");
        
        const defaultScale = [];
        // Grade 12
        defaultScale.push({ grade: 12, errors: 0 });
        // Grade 11
        defaultScale.push({ grade: 11, errors: 1 });
        
        // Grades 7-10 (Interpolate between 1 error at grade 11 and halfErrors at grade 6)
        for (let g = 10; g >= 7; g--) {
          const ratio = (11 - g) / (11 - 6);
          const errors = 1 + Math.round(ratio * (halfErrors - 1));
          defaultScale.push({ grade: g, errors });
        }
        
        // Grade 6
        defaultScale.push({ grade: 6, errors: halfErrors });
        
        // Grades 1-5 (Interpolate between halfErrors at grade 6 and N_basis at grade 1)
        for (let g = 5; g >= 1; g--) {
          const ratio = (6 - g) / (6 - 1);
          const errors = halfErrors + Math.round(ratio * (N_basis - halfErrors));
          defaultScale.push({ grade: g, errors });
        }

        for (const s of defaultScale) {
          const minPercentage = Math.round(Math.max(0, (N_basis - s.errors) / N_basis * 100));
          insertGrade.run(quizId, s.grade, s.errors, minPercentage);
        }

        const insertQuestion = db.prepare("INSERT INTO questions (quiz_id, text, type, question_number) VALUES (?, ?, ?, ?)");
        const insertOption = db.prepare("INSERT INTO options (question_id, text, is_correct) VALUES (?, ?, ?)");

        for (const q of questions) {
          const qInfo = insertQuestion.run(quizId, q.text, q.type, q.number);
          const questionId = qInfo.lastInsertRowid;
          for (const opt of q.options) {
            insertOption.run(questionId, opt.text, opt.is_correct ? 1 : 0);
          }
        }
      });

      importQuiz();
      res.json({ success: true });
    } catch (error) {
      console.error("Error importing quiz:", error);
      res.status(500).json({ error: "Failed to parse Excel file" });
    }
  });

  app.get("/api/quizzes", (req, res) => {
    const quizzes = db.prepare("SELECT * FROM quizzes ORDER BY created_at DESC").all();
    res.json(quizzes);
  });

  app.get("/api/quizzes/:id", (req, res) => {
    const quiz = db.prepare("SELECT * FROM quizzes WHERE id = ?").get(req.params.id);
    if (!quiz) return res.status(404).json({ error: "Test not found" });
    
    const questions = db.prepare("SELECT * FROM questions WHERE quiz_id = ? ORDER BY id ASC").all(req.params.id);
    const questionsWithOptions = questions.map((q: any) => {
      const options = db.prepare("SELECT * FROM options WHERE question_id = ?").all(q.id);
      return { ...q, options };
    });

    const gradingScale = db.prepare("SELECT * FROM grading_scales WHERE quiz_id = ? ORDER BY grade ASC").all(req.params.id);

    res.json({ ...quiz, questions: questionsWithOptions, gradingScale });
  });

  app.post("/api/quizzes", (req, res) => {
    const { title, description, timer_minutes, question_count, pass_percentage, pass_grade, gradingScale } = req.body;
    
    const insertQuiz = db.transaction(() => {
      const info = db.prepare(
        "INSERT INTO quizzes (title, description, timer_minutes, question_count, pass_percentage, pass_grade) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(title, description, timer_minutes, question_count, pass_percentage, pass_grade || 7);
      
      const quizId = info.lastInsertRowid;
      
      if (gradingScale && Array.isArray(gradingScale)) {
        const insertGrade = db.prepare("INSERT INTO grading_scales (quiz_id, grade, max_errors, min_percentage) VALUES (?, ?, ?, ?)");
        for (const g of gradingScale) {
          insertGrade.run(quizId, g.grade, g.max_errors || 0, g.min_percentage || 0);
        }
      }
      return quizId;
    });

    const id = insertQuiz();
    res.json({ id });
  });

  app.put("/api/quizzes/:id", (req, res) => {
    const { title, description, timer_minutes, question_count, pass_percentage, pass_grade, is_visible, gradingScale } = req.body;
    const quizId = req.params.id;

    const updateQuiz = db.transaction(() => {
      db.prepare(
        "UPDATE quizzes SET title = ?, description = ?, timer_minutes = ?, question_count = ?, pass_percentage = ?, pass_grade = ?, is_visible = ? WHERE id = ?"
      ).run(title, description, timer_minutes, question_count, pass_percentage, pass_grade || 10, is_visible === undefined ? 1 : is_visible, quizId);
      
      db.prepare("DELETE FROM grading_scales WHERE quiz_id = ?").run(quizId);
      if (gradingScale && Array.isArray(gradingScale)) {
        const insertGrade = db.prepare("INSERT INTO grading_scales (quiz_id, grade, max_errors, min_percentage) VALUES (?, ?, ?, ?)");
        for (const g of gradingScale) {
          insertGrade.run(quizId, g.grade, g.max_errors || 0, g.min_percentage || 0);
        }
      }
    });

    updateQuiz();
    res.json({ success: true });
  });

  app.patch("/api/quizzes/:id/visibility", (req, res) => {
    const { is_visible } = req.body;
    db.prepare("UPDATE quizzes SET is_visible = ? WHERE id = ?").run(is_visible ? 1 : 0, req.params.id);
    res.json({ success: true });
  });

  app.get("/api/results", (req, res) => {
    const results = db.prepare(`
      SELECT r.*, COALESCE(q.title, r.quiz_title) as quiz_title,
      (SELECT COUNT(*) FROM test_results WHERE (user_name = r.user_name OR (first_name = r.first_name AND last_name = r.last_name)) AND quiz_id = r.quiz_id AND completed_at <= r.completed_at) as attempt_count
      FROM test_results r 
      LEFT JOIN quizzes q ON r.quiz_id = q.id 
      ORDER BY r.completed_at DESC
    `).all();
    res.json(results);
  });

  app.get("/api/results/:id", (req, res) => {
    const result = db.prepare("SELECT * FROM test_results WHERE id = ?").get(req.params.id);
    if (!result) return res.status(404).json({ error: "Result not found" });
    
    const answers = db.prepare("SELECT * FROM test_answers WHERE result_id = ?").all(req.params.id);
    res.json({ ...result, answers });
  });

  app.post("/api/results", (req, res) => {
    const { quiz_id, quiz_title, user_name, first_name, last_name, score, total_questions, percentage, grade, passed, answers } = req.body;
    
    const saveResult = db.transaction(() => {
      const info = db.prepare(
        "INSERT INTO test_results (quiz_id, quiz_title, user_name, first_name, last_name, score, total_questions, percentage, grade, passed) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).run(quiz_id, quiz_title, user_name || `${first_name} ${last_name}`, first_name, last_name, score, total_questions, percentage, grade, passed ? 1 : 0);
      
      const resultId = info.lastInsertRowid;
      const insertAnswer = db.prepare(
        "INSERT INTO test_answers (result_id, question_text, user_answer, correct_answer, is_correct) VALUES (?, ?, ?, ?, ?)"
      );
      
      for (const ans of answers) {
        insertAnswer.run(resultId, ans.question_text, ans.user_answer, ans.correct_answer, ans.is_correct ? 1 : 0);
      }
      return resultId;
    });

    const id = saveResult();
    res.json({ id });
  });

  app.delete("/api/results/:id", (req, res) => {
    db.prepare("DELETE FROM test_results WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.delete("/api/results/user", (req, res) => {
    const { quiz_id, first_name, last_name, user_name } = req.body;
    if (first_name !== undefined && last_name !== undefined) {
      db.prepare("DELETE FROM test_results WHERE quiz_id = ? AND first_name = ? AND last_name = ?").run(quiz_id, first_name, last_name);
    } else {
      db.prepare("DELETE FROM test_results WHERE quiz_id = ? AND user_name = ?").run(quiz_id, user_name);
    }
    res.json({ success: true });
  });

  app.put("/api/results/user/rename", (req, res) => {
    const { quiz_id, old_first_name, old_last_name, old_user_name, new_first_name, new_last_name } = req.body;
    const new_user_name = `${new_first_name} ${new_last_name}`;
    
    if (old_first_name !== undefined && old_last_name !== undefined) {
      db.prepare("UPDATE test_results SET first_name = ?, last_name = ?, user_name = ? WHERE quiz_id = ? AND first_name = ? AND last_name = ?")
        .run(new_first_name, new_last_name, new_user_name, quiz_id, old_first_name, old_last_name);
    } else {
      db.prepare("UPDATE test_results SET first_name = ?, last_name = ?, user_name = ? WHERE quiz_id = ? AND user_name = ?")
        .run(new_first_name, new_last_name, new_user_name, quiz_id, old_user_name);
    }
    res.json({ success: true });
  });

  app.delete("/api/results/quiz/:title", (req, res) => {
    db.prepare("DELETE FROM test_results WHERE quiz_title = ?").run(req.params.title);
    res.json({ success: true });
  });

  app.delete("/api/quizzes/:id", (req, res) => {
    // Delete results associated with this quiz to avoid NOT NULL constraint issues
    db.prepare("DELETE FROM test_results WHERE quiz_id = ?").run(req.params.id);
    db.prepare("DELETE FROM quizzes WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.post("/api/quizzes/:id/questions", (req, res) => {
    const { type, text, question_number, image_url, options } = req.body;
    const quizId = req.params.id;

    const insertQuestion = db.transaction((qData: any) => {
      const qInfo = db.prepare(
        "INSERT INTO questions (quiz_id, type, text, question_number, image_url) VALUES (?, ?, ?, ?, ?)"
      ).run(quizId, qData.type, qData.text, qData.question_number, qData.image_url);
      
      const qId = qInfo.lastInsertRowid;
      const insertOption = db.prepare("INSERT INTO options (question_id, text, is_correct) VALUES (?, ?, ?)");
      
      for (const opt of qData.options) {
        insertOption.run(qId, opt.text, opt.is_correct ? 1 : 0);
      }
      return qId;
    });

    const id = insertQuestion({ type, text, question_number, image_url, options });
    res.json({ id });
  });

  app.put("/api/questions/:id", (req, res) => {
    const { type, text, question_number, image_url, options } = req.body;
    const questionId = req.params.id;

    const updateQuestion = db.transaction((qData: any) => {
      db.prepare(
        "UPDATE questions SET type = ?, text = ?, question_number = ?, image_url = ? WHERE id = ?"
      ).run(qData.type, qData.text, qData.question_number, qData.image_url, questionId);
      
      db.prepare("DELETE FROM options WHERE question_id = ?").run(questionId);
      const insertOption = db.prepare("INSERT INTO options (question_id, text, is_correct) VALUES (?, ?, ?)");
      
      for (const opt of qData.options) {
        insertOption.run(questionId, opt.text, opt.is_correct ? 1 : 0);
      }
    });

    updateQuestion({ type, text, question_number, image_url, options });
    res.json({ success: true });
  });

  app.delete("/api/questions/:id", (req, res) => {
    db.prepare("DELETE FROM questions WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
