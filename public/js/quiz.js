const questionCounter = document.getElementById("questionCounter");
const questionText = document.getElementById("questionText");
const answerList = document.getElementById("answerList");
const previousButton = document.getElementById("previousButton");
const nextButton = document.getElementById("nextButton");
const quizProgressBar = document.getElementById("quizProgressBar");
const progressPercent = document.getElementById("progressPercent");
const answeredQuestions = document.getElementById("answeredQuestions");
const unansweredQuestions = document.getElementById("unansweredQuestions");
const totalQuestions = document.getElementById("totalQuestions");
const timerText = document.getElementById("timerText");
const retryButton = document.getElementById("retryButton");

const finalScore = document.getElementById("finalScore");
const finalScorePercent = document.getElementById("finalScorePercent");
const earnedPoints = document.getElementById("earnedPoints");
const resultTitle = document.getElementById("resultTitle");
const resultMessage = document.getElementById("resultMessage");
const resultIcon = document.getElementById("resultIcon");
const resultIconGlyph = document.getElementById("resultIconGlyph");
const resultCategory = document.getElementById("resultCategory");
const resultCategoryIcon = document.getElementById("resultCategoryIcon");
const resultCategoryLabel = document.getElementById("resultCategoryLabel");

// ─── Sidebar Toggle ───────────────────────────────────────────────────────────
const toggleBtn = document.getElementById("toggleSidebar");
const wrapper   = document.querySelector(".quiz-wrapper");

const overlay = document.createElement("div");
overlay.className = "sidebar-overlay";
document.body.appendChild(overlay);

const isMobile = () => window.innerWidth <= 900;

const openSidebar = () => {
  wrapper.classList.add("sidebar-open");
  toggleBtn.querySelector("i").className = "bi bi-x-lg";
  if (isMobile()) overlay.classList.add("visible");
};

const closeSidebar = () => {
  wrapper.classList.remove("sidebar-open");
  toggleBtn.querySelector("i").className = "bi bi-list";
  overlay.classList.remove("visible");
};

isMobile() ? closeSidebar() : openSidebar();

toggleBtn.addEventListener("click", () => {
  wrapper.classList.contains("sidebar-open") ? closeSidebar() : openSidebar();
});
overlay.addEventListener("click", closeSidebar);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSidebar(); });
window.addEventListener("resize", () => { if (!isMobile()) { overlay.classList.remove("visible"); openSidebar(); } });

// Halaman ini butuh login; tanpa token langsung diarahkan ke /login
requireSessionToken();

const savedUser = localStorage.getItem("gamigame_user");

let student = {
  full_name: "Fahmira",
  username: "fahmira",
  role: "student",
};

if (savedUser) {
  try {
    student = JSON.parse(savedUser);
  } catch (error) {
    console.log("Data user tidak valid");
  }
}

const displayName = student.full_name || student.username || "Siswa";

document.getElementById("studentNameTop").textContent = displayName;
document.querySelector(".avatar").textContent = displayName.charAt(0).toUpperCase();

// ─── Helper ───────────────────────────────────────────────────────────────────
function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function apiGet(path) {
  const response = await fetch(path);
  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Terjadi kesalahan saat menghubungi server.");
  }

  return result.data || {};
}

async function submitQuizResult(quizId, selectedAnswers) {
  const token = localStorage.getItem("gamigame_token");

  const response = await fetch("/api/quiz-results", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ quiz_id: quizId, selected_answers: selectedAnswers }),
  });

  handleUnauthorized(response);

  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Gagal menyimpan hasil kuis.");
  }

  return result.data.result;
}

// ─── Mode: daftar kuis atau kerjakan kuis ─────────────────────────────────────
const quizListSection = document.getElementById("quizListSection");
const quizPlaySection = document.getElementById("quizPlaySection");
const quizListGrid = document.getElementById("quizListGrid");

const params = new URLSearchParams(window.location.search);
const quizId = params.get("id");

function renderQuizCard(quiz) {
  const materialTitle = quiz.material ? quiz.material.title : "Materi tidak tersedia";
  const minutes = Math.round((quiz.time_limit || 600) / 60);

  return `
    <div class="material-list-card">
      <h5>${escapeHtml(quiz.title)}</h5>
      <p>${escapeHtml(quiz.description)}</p>
      <p class="text-muted" style="font-size: 13px;">Materi: ${escapeHtml(materialTitle)}</p>
      <div class="material-badges">
        <span>${quiz.questions.length} Soal</span>
        <span>+${quiz.total_points} Poin</span>
        <span>${minutes} menit</span>
      </div>
      <a class="btn btn-primary btn-sm" href="/quiz?id=${quiz._id}">
        <i class="bi bi-play-circle-fill"></i> Mulai Kuis
      </a>
    </div>
  `;
}

async function loadQuizList() {
  try {
    const data = await apiGet("/api/quizzes?is_active=true");
    const quizzes = data.quizzes || [];

    if (!quizzes.length) {
      quizListGrid.innerHTML = `<p class="text-muted">Belum ada kuis yang tersedia. Coba lagi nanti.</p>`;
      return;
    }

    quizListGrid.innerHTML = quizzes.map(renderQuizCard).join("");
  } catch (error) {
    quizListGrid.innerHTML = `<p class="text-danger">Gagal memuat kuis: ${escapeHtml(error.message)}</p>`;
  }
}

// ─── Pengerjaan kuis ───────────────────────────────────────────────────────────
let currentQuiz = null;
let questions = [];
let currentQuestionIndex = 0;
let userAnswers = [];
let timeLeft = 600;
let timerInterval;

const formatTime = (seconds) => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
};

const startTimer = () => {
  clearInterval(timerInterval);
  timerText.textContent = formatTime(timeLeft);

  timerInterval = setInterval(() => {
    timeLeft--;
    timerText.textContent = formatTime(timeLeft);

    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      finishQuiz();
    }
  }, 1000);
};

const updateSummary = () => {
  const answered = userAnswers.filter((answer) => answer !== null).length;
  const unanswered = questions.length - answered;
  const progress = Math.round(((currentQuestionIndex + 1) / questions.length) * 100);

  answeredQuestions.textContent = answered;
  unansweredQuestions.textContent = unanswered;

  quizProgressBar.style.width = `${progress}%`;
  progressPercent.textContent = `${progress}%`;

  const progressDegree = Math.round((progress / 100) * 360);

  document.querySelector(".progress-circle").style.background =
    `conic-gradient(#6366f1 0deg ${progressDegree}deg, #e5e7eb ${progressDegree}deg 360deg)`;
};

const renderQuestion = () => {
  const currentQuestion = questions[currentQuestionIndex];

  questionCounter.textContent = `Soal ${currentQuestionIndex + 1} dari ${questions.length}`;
  questionText.textContent = currentQuestion.question;
  answerList.innerHTML = "";

  currentQuestion.options.forEach((option, index) => {
    const optionElement = document.createElement("button");
    optionElement.type = "button";
    optionElement.className = "answer-option";

    if (userAnswers[currentQuestionIndex] === index) {
      optionElement.classList.add("selected");
    }

    optionElement.innerHTML = `
      <span class="answer-letter">${String.fromCharCode(65 + index)}</span>
      <span class="answer-text">${escapeHtml(option)}</span>
    `;

    optionElement.addEventListener("click", () => {
      userAnswers[currentQuestionIndex] = index;
      renderQuestion();
      updateSummary();
    });

    answerList.appendChild(optionElement);
  });

  previousButton.disabled = currentQuestionIndex === 0;

  if (currentQuestionIndex === questions.length - 1) {
    nextButton.innerHTML = `
      Selesai
      <i class="bi bi-check-circle"></i>
    `;
    nextButton.classList.remove("btn-primary");
    nextButton.classList.add("btn-success");
  } else {
    nextButton.innerHTML = `
      Selanjutnya
      <i class="bi bi-arrow-right"></i>
    `;
    nextButton.classList.remove("btn-success");
    nextButton.classList.add("btn-primary");
  }

  updateSummary();
};

previousButton.addEventListener("click", () => {
  if (currentQuestionIndex > 0) {
    currentQuestionIndex--;
    renderQuestion();
  }
});

nextButton.addEventListener("click", () => {
  const currentAnswer = userAnswers[currentQuestionIndex];

  if (currentAnswer === null || currentAnswer === undefined) {
    alert("Pilih salah satu jawaban terlebih dahulu.");
    return;
  }

  if (currentQuestionIndex < questions.length - 1) {
    currentQuestionIndex++;
    renderQuestion();
  } else {
    finishQuiz();
  }
});

const CATEGORY_ICONS = {
  practice: "bi-pencil-square",
  remedial: "bi-arrow-counterclockwise",
};

const CATEGORY_LABELS = {
  practice: "Latihan",
  remedial: "Remedial",
};

const finishQuiz = async () => {
  clearInterval(timerInterval);

  const totalCorrect = userAnswers.reduce((score, answer, index) => {
    if (answer === questions[index].correctAnswer) {
      return score + 1;
    }

    return score;
  }, 0);

  const scorePercent = Math.round((totalCorrect / questions.length) * 100);

  finalScore.textContent = `${totalCorrect}/${questions.length}`;
  finalScorePercent.textContent = `${scorePercent}%`;

  try {
    const result = await submitQuizResult(currentQuiz._id, userAnswers);
    const recommendation = result.recommendation;
    const isHighAchiever = !!recommendation.is_high_achiever;
    const icon = isHighAchiever ? "bi-stars" : CATEGORY_ICONS[recommendation.type] || "bi-award-fill";
    const categoryClass = isHighAchiever ? "category-achievement" : `category-${recommendation.type}`;

    earnedPoints.textContent = `+${result.earned_points} Poin`;
    resultTitle.textContent = recommendation.title;
    resultMessage.textContent = recommendation.message;
    resultCategoryLabel.textContent = isHighAchiever
      ? "Lencana Prestasi"
      : CATEGORY_LABELS[recommendation.type] || recommendation.type;

    resultIcon.className = `result-icon ${categoryClass}`;
    resultIconGlyph.className = `bi ${icon}`;
    resultCategory.className = `result-category ${categoryClass}`;
    resultCategoryIcon.className = `bi ${icon}`;

    const previousPoints = Number(localStorage.getItem("gamigame_points") || 0);
    localStorage.setItem("gamigame_points", previousPoints + result.earned_points);
  } catch (error) {
    earnedPoints.textContent = "+0 Poin";
    resultTitle.textContent = "Kuis Selesai";
    resultMessage.textContent = `Skor kamu ${scorePercent}%, tapi hasil gagal disimpan ke server: ${error.message}`;
    resultCategoryLabel.textContent = "-";
    resultIcon.className = "result-icon";
    resultCategory.className = "result-category";
  }

  const modalElement = document.getElementById("resultModal");
  const resultModal = new bootstrap.Modal(modalElement);
  resultModal.show();
};

retryButton.addEventListener("click", () => {
  currentQuestionIndex = 0;
  userAnswers = Array(questions.length).fill(null);
  timeLeft = currentQuiz ? currentQuiz.time_limit : 600;

  const modalElement = document.getElementById("resultModal");
  const resultModal = bootstrap.Modal.getInstance(modalElement);
  resultModal.hide();

  clearInterval(timerInterval);
  startTimer();
  renderQuestion();
});

async function loadQuizPlay(id) {
  try {
    const data = await apiGet(`/api/quizzes/${id}`);
    currentQuiz = data.quiz;

    document.getElementById("quizHeroTitle").textContent = currentQuiz.title;
    document.getElementById("quizHeroDescription").textContent = currentQuiz.description;
    document.getElementById("quizHeroQuestionCount").textContent = currentQuiz.questions.length;
    document.getElementById("quizHeroTimeLimit").textContent = Math.round(currentQuiz.time_limit / 60);
    document.getElementById("quizHeroPoints").textContent = currentQuiz.total_points;
    document.getElementById("quizRewardPoints").textContent = `+${currentQuiz.total_points} Poin`;

    questions = currentQuiz.questions.map((question) => ({
      question: question.question_text,
      options: question.options,
      correctAnswer: question.correct_answer_index,
    }));

    currentQuestionIndex = 0;
    userAnswers = Array(questions.length).fill(null);
    timeLeft = currentQuiz.time_limit;

    totalQuestions.textContent = questions.length;
    unansweredQuestions.textContent = questions.length;

    renderQuestion();
    startTimer();
  } catch (error) {
    questionText.textContent = "Kuis tidak ditemukan";
    answerList.innerHTML = `<p class="text-danger">${escapeHtml(error.message)}</p>`;
  }
}

if (quizId) {
  quizListSection.style.display = "none";
  quizPlaySection.style.display = "";
  loadQuizPlay(quizId);
} else {
  quizListSection.style.display = "";
  quizPlaySection.style.display = "none";
  loadQuizList();
}
