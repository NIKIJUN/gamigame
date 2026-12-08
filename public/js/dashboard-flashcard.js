// ─── Sidebar Toggle ──────────────────────────────────────────────────────────
const toggleBtn = document.getElementById("toggleSidebar");
const wrapper   = document.querySelector(".dashboard-wrapper");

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

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeSidebar();
});

window.addEventListener("resize", () => {
  if (!isMobile()) {
    overlay.classList.remove("visible");
    openSidebar();
  }
});

// ─── Data user ────────────────────────────────────────────────────────────────
const sessionToken = requireSessionToken();
const savedUser = localStorage.getItem("gamigame_user");
let student = { full_name: "NIKI", username: "NIKI", role: "student" };

if (savedUser) {
  try { student = JSON.parse(savedUser); } catch (e) {}
}

const displayName = student.full_name || student.username || "Siswa";
document.getElementById("studentNameTop").textContent = displayName;
document.querySelector(".avatar").textContent         = displayName.charAt(0).toUpperCase();

// ─── Logout ───────────────────────────────────────────────────────────────────
document.getElementById("logoutButton").addEventListener("click", () => {
  localStorage.removeItem("gamigame_token");
  localStorage.removeItem("gamigame_user");
  window.location.href = "/login";
});

// ─── Helpers ──────────────────────────────────────────────────────────────────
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
  // Endpoint data siswa (mis. vocab-review) wajib membawa token
  const headers = { Authorization: `Bearer ${sessionToken}` };
  const response = await fetch(path, { headers });
  handleUnauthorized(response);
  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Terjadi kesalahan saat menghubungi server.");
  }

  return result.data || {};
}

async function apiPost(path, body) {
  const response = await fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${sessionToken}`,
    },
    body: JSON.stringify(body),
  });
  handleUnauthorized(response);
  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Terjadi kesalahan saat menghubungi server.");
  }

  return result.data || {};
}

function speakWord(word) {
  if (!("speechSynthesis" in window)) return;
  const utterance = new SpeechSynthesisUtterance(word);
  utterance.lang = "en-US";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

// ─── Flashcard Session ────────────────────────────────────────────────────────
const flashcardStage = document.getElementById("flashcardStage");
const flashcardProgressText = document.getElementById("flashcardProgressText");

let cardQueue = [];
let totalCardCount = 0;
let currentCardIndex = 0;
let isAnswerRevealed = false;
let isSubmittingAnswer = false;

function updateProgressText() {
  if (!totalCardCount) {
    flashcardProgressText.textContent = "";
    return;
  }
  flashcardProgressText.textContent = `Kartu ${currentCardIndex + 1} dari ${totalCardCount}`;
}

function renderNoMaterial() {
  flashcardProgressText.textContent = "";
  flashcardStage.innerHTML = `
    <div class="flashcard-empty">
      <i class="bi bi-journal-x"></i>
      <h5>Belum Ada Kosakata untuk Dipelajari</h5>
      <p>Materi vocabulary dengan kartu kosakata belum tersedia untukmu. Buka menu Materi English dulu, ya.</p>
      <a href="/material" class="btn btn-primary btn-sm">Buka Materi English</a>
    </div>
  `;
}

function renderSessionComplete() {
  flashcardProgressText.textContent = "";
  flashcardStage.innerHTML = `
    <div class="flashcard-empty">
      <i class="bi bi-check-circle"></i>
      <h5>Semua Kartu untuk Hari Ini Sudah Selesai!</h5>
      <p>Kembali lagi besok untuk melanjutkan latihan kosakatamu. 🎉</p>
      <a href="/dashboard-student" class="btn btn-outline-primary btn-sm">Kembali ke Beranda</a>
    </div>
  `;
}

function renderErrorState(message) {
  flashcardProgressText.textContent = "";
  flashcardStage.innerHTML = `
    <div class="flashcard-empty">
      <i class="bi bi-exclamation-triangle"></i>
      <h5>Gagal Memuat Kartu</h5>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

function renderCurrentCard() {
  const card = cardQueue[currentCardIndex];

  if (!card) {
    renderSessionComplete();
    return;
  }

  isAnswerRevealed = false;
  updateProgressText();

  const vocabItem = card.vocab_item || {};

  flashcardStage.innerHTML = `
    <div class="flashcard" id="flashcardEl">
      <div class="flashcard-front">
        <span class="flashcard-word" id="flashcardWord">${escapeHtml(vocabItem.word)}</span>
        <button type="button" class="flashcard-speak-btn" id="flashcardSpeakBtn" title="Dengar pelafalan">
          <i class="bi bi-volume-up-fill"></i>
        </button>
      </div>

      <button type="button" class="btn btn-outline-primary btn-sm flashcard-reveal-btn" id="flashcardRevealBtn">
        Tampilkan Arti
      </button>

      <div class="flashcard-answer hidden" id="flashcardAnswer">
        <p class="flashcard-translation">${escapeHtml(vocabItem.translation)}</p>
        ${
          vocabItem.example_sentence
            ? `<p class="flashcard-example">"${escapeHtml(vocabItem.example_sentence)}"</p>`
            : ""
        }
      </div>

      <div class="flashcard-actions">
        <button type="button" class="btn btn-outline-danger flashcard-btn-dontknow" id="flashcardDontKnowBtn" disabled>
          <i class="bi bi-x-lg"></i> Belum Tahu
        </button>
        <button type="button" class="btn btn-success flashcard-btn-know" id="flashcardKnowBtn" disabled>
          <i class="bi bi-check-lg"></i> Tahu
        </button>
      </div>
    </div>
  `;

  document.getElementById("flashcardSpeakBtn").addEventListener("click", () => {
    speakWord(vocabItem.word);
  });

  document.getElementById("flashcardRevealBtn").addEventListener("click", () => {
    isAnswerRevealed = true;
    document.getElementById("flashcardAnswer").classList.remove("hidden");
    document.getElementById("flashcardDontKnowBtn").disabled = false;
    document.getElementById("flashcardKnowBtn").disabled = false;
  });

  document.getElementById("flashcardDontKnowBtn").addEventListener("click", () => {
    submitAnswer(vocabItem._id, false);
  });

  document.getElementById("flashcardKnowBtn").addEventListener("click", () => {
    submitAnswer(vocabItem._id, true);
  });
}

async function submitAnswer(vocabItemId, isCorrect) {
  if (isSubmittingAnswer || !isAnswerRevealed) return;
  isSubmittingAnswer = true;

  const dontKnowBtn = document.getElementById("flashcardDontKnowBtn");
  const knowBtn = document.getElementById("flashcardKnowBtn");
  if (dontKnowBtn) dontKnowBtn.disabled = true;
  if (knowBtn) knowBtn.disabled = true;

  try {
    // Pemilik progres diambil server dari token
    await apiPost("/api/vocab-progress/answer", {
      vocab_item_id: vocabItemId,
      is_correct: isCorrect,
    });

    currentCardIndex += 1;
    renderCurrentCard();
  } catch (error) {
    if (dontKnowBtn) dontKnowBtn.disabled = false;
    if (knowBtn) knowBtn.disabled = false;
    isSubmittingAnswer = false;
    return;
  }

  isSubmittingAnswer = false;
}

async function loadFlashcardSession() {
  // Tanpa token atau data pengguna, sesi tidak lengkap: kembali ke /login
  if (!sessionToken) return;
  if (!student.id) {
    redirectToLogin();
    return;
  }

  try {
    const data = await apiGet(`/api/students/${student.id}/vocab-review`);
    const dueCards = data.due_cards || [];
    const newCards = data.new_cards || [];

    cardQueue = [...dueCards, ...newCards];
    totalCardCount = cardQueue.length;
    currentCardIndex = 0;

    if (!totalCardCount) {
      renderNoMaterial();
      return;
    }

    renderCurrentCard();
  } catch (error) {
    renderErrorState(error.message);
  }
}

loadFlashcardSession();
