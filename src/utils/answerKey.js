// ─── Penyaring kunci jawaban ──────────────────────────────────────────────────
// Satu-satunya tempat aturan "siapa boleh melihat kunci jawaban".
// Guru dan kepala sekolah menerima data lengkap. Siswa dan tamu tidak menerima:
// - correct_answer_index dan explanation pada soal kuis
// - correct_answer_index di answers[] hasil kuis
// Siswa tetap menerima jawabannya sendiri (selected_answer_index) dan is_correct.

const HIDDEN_QUESTION_FIELDS = ["correct_answer_index", "explanation"];

const canSeeAnswerKey = (user) => !!user && ["teacher", "principal"].includes(user.role);

const toPlain = (doc) => (doc && typeof doc.toObject === "function" ? doc.toObject() : doc);

const isObject = (value) => value !== null && typeof value === "object";

const stripQuiz = (quiz) => {
  const plain = toPlain(quiz);
  // Kuis yang tidak di-populate (hanya ObjectId) atau tanpa soal dibiarkan apa adanya
  if (!isObject(plain) || !Array.isArray(plain.questions)) return plain;

  return {
    ...plain,
    questions: plain.questions.map((question) => {
      const copy = { ...toPlain(question) };
      HIDDEN_QUESTION_FIELDS.forEach((field) => delete copy[field]);
      return copy;
    }),
  };
};

const stripResult = (result) => {
  const plain = toPlain(result);
  if (!isObject(plain)) return plain;

  const copy = { ...plain };

  if (Array.isArray(copy.answers)) {
    copy.answers = copy.answers.map(({ correct_answer_index, ...answer }) => answer);
  }

  if (isObject(copy.quiz)) copy.quiz = stripQuiz(copy.quiz);
  if (isObject(copy.parent_result)) copy.parent_result = stripResult(copy.parent_result);

  return copy;
};

const quizForViewer = (quiz, user) => (canSeeAnswerKey(user) ? quiz : stripQuiz(quiz));

const resultForViewer = (result, user) => (canSeeAnswerKey(user) ? result : stripResult(result));

module.exports = { canSeeAnswerKey, quizForViewer, resultForViewer };
