const logoutButton = document.getElementById("logoutButton");
const materialForm = document.getElementById("materialForm");
const materialModalElement = document.getElementById("materialModal");
const materialModalTitle = document.getElementById("materialModalTitle");
const materialSubmitBtn = document.getElementById("materialSubmitBtn");
const materialSectionsList = document.getElementById("materialSectionsList");
const addMaterialSectionBtn = document.getElementById("addMaterialSectionBtn");
const materialSubjectSelect = document.getElementById("materialSubject");
const vocabSectionWrapper = document.getElementById("vocabSectionWrapper");
const vocabItemsList = document.getElementById("vocabItemsList");
const addVocabItemBtn = document.getElementById("addVocabItemBtn");
const quizForm = document.getElementById("quizForm");
const materialTableBody = document.getElementById("materialTableBody");
const quizListContainer = document.getElementById("quizListContainer");
const quizQuestionsList = document.getElementById("quizQuestionsList");
const addQuizQuestionBtn = document.getElementById("addQuizQuestionBtn");
const addQuizQuestionBtnBottom = document.getElementById("addQuizQuestionBtnBottom");

// ─── Sidebar Toggle ───────────────────────────────────────────────────────────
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
  if (!isMobile()) { overlay.classList.remove("visible"); openSidebar(); }
});

// Halaman ini butuh login; tanpa token langsung diarahkan ke /login
requireSessionToken();

const savedUser = localStorage.getItem("gamigame_user");

let teacher = {
  full_name: "Guru Gamigame",
  username: "guru",
  role: "teacher",
};

if (savedUser) {
  try {
    teacher = JSON.parse(savedUser);
  } catch (error) {
    console.log("Data user tidak valid");
  }
}

const displayName = teacher.full_name || teacher.username || "Guru";

document.getElementById("teacherName").textContent = displayName;
document.getElementById("teacherNameTop").textContent = displayName;

const avatar = document.querySelector(".avatar");
avatar.textContent = displayName.charAt(0).toUpperCase();

logoutButton.addEventListener("click", () => {
  localStorage.removeItem("gamigame_token");
  localStorage.removeItem("gamigame_user");

  window.location.href = "/login";
});

// ─── API Helper ───────────────────────────────────────────────────────────────
async function apiFetch(path, options = {}) {
  const token = localStorage.getItem("gamigame_token");

  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, { ...options, headers });
  handleUnauthorized(response);
  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Terjadi kesalahan saat menghubungi server.");
  }

  return result.data || {};
}

function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function capitalize(text) {
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// ─── Materi & Kuis: load dari database ────────────────────────────────────────
const MATERIAL_TYPE_LABELS = {
  basic: { label: "Dasar", cls: "active" },
  remedial: { label: "Remedial", cls: "draft" },
};

const QUIZ_ICON_CLASSES = ["purple-icon", "blue-icon", "orange-icon"];

let materialsCache = [];
let quizzesCache = [];
let materialsError = null;
let quizzesError = null;
let editingMaterialId = null;

async function fetchMaterials() {
  try {
    const data = await apiFetch("/api/materials");
    materialsCache = data.materials || [];
    materialsError = null;
  } catch (error) {
    materialsError = error.message;
  }
}

async function fetchQuizzes() {
  try {
    const data = await apiFetch("/api/quizzes");
    quizzesCache = data.quizzes || [];
    quizzesError = null;
  } catch (error) {
    quizzesError = error.message;
  }
}

function renderMaterialTable() {
  if (materialsError) {
    materialTableBody.innerHTML = `<tr><td colspan="6" class="text-center text-danger">Gagal memuat materi: ${escapeHtml(materialsError)}</td></tr>`;
    return;
  }

  if (!materialsCache.length) {
    materialTableBody.innerHTML = `<tr><td colspan="6" class="text-center text-muted">Belum ada materi. Tambahkan materi baru.</td></tr>`;
    return;
  }

  materialTableBody.innerHTML = materialsCache
    .map((material) => {
      const typeInfo = MATERIAL_TYPE_LABELS[material.material_type] || { label: capitalize(material.material_type), cls: "active" };
      const statusCls = material.is_active ? "active" : "draft";
      const statusLabel = material.is_active ? "Aktif" : "Draft";

      const relatedQuizzes = quizzesCache
        .filter((quiz) => quiz.material && quiz.material._id === material._id)
        .map((quiz) => quiz.title);

      const relatedText = relatedQuizzes.length ? relatedQuizzes.join(", ") : "Belum ada";

      return `
        <tr data-id="${material._id}">
          <td>
            <strong>${escapeHtml(material.title)}</strong>
            <small>${escapeHtml(material.description)}</small>
          </td>
          <td>${capitalize(material.category)}</td>
          <td><span class="status ${typeInfo.cls}">${typeInfo.label}</span></td>
          <td><span class="status ${statusCls}">${statusLabel}</span></td>
          <td>${escapeHtml(relatedText)}</td>
          <td>
            <button class="btn btn-sm btn-outline-primary action-btn edit-material" data-id="${material._id}">
              <i class="bi bi-pencil-square"></i>
            </button>
            <button class="btn btn-sm btn-outline-danger action-btn delete-material" data-id="${material._id}">
              <i class="bi bi-trash"></i>
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function renderQuizList() {
  if (quizzesError) {
    quizListContainer.innerHTML = `<p class="text-danger mb-0">Gagal memuat kuis: ${escapeHtml(quizzesError)}</p>`;
    return;
  }

  if (!quizzesCache.length) {
    quizListContainer.innerHTML = `<p class="text-muted mb-0">Belum ada kuis. Buat kuis baru.</p>`;
    return;
  }

  quizListContainer.innerHTML = quizzesCache
    .map((quiz, index) => {
      const iconClass = QUIZ_ICON_CLASSES[index % QUIZ_ICON_CLASSES.length];
      const materialTitle = quiz.material ? quiz.material.title : "Materi terhapus";
      const statusLabel = quiz.is_active ? "Aktif" : "Draft";

      return `
        <div class="quiz-item" data-id="${quiz._id}">
          <div class="quiz-icon ${iconClass}">
            <i class="bi bi-journal-check"></i>
          </div>

          <div class="quiz-info">
            <h6>${escapeHtml(quiz.title)}</h6>
            <p>Terhubung dengan materi: ${escapeHtml(materialTitle)}</p>
            <div class="quiz-meta">
              <span>${quiz.questions.length} Soal</span>
              <span>+${quiz.total_points} Poin</span>
              <span>${statusLabel}</span>
            </div>
          </div>

          <div class="quiz-actions">
            <button class="btn btn-sm btn-outline-primary edit-quiz">Edit</button>
            <button class="btn btn-sm btn-outline-danger delete-quiz" data-id="${quiz._id}">Hapus</button>
          </div>
        </div>
      `;
    })
    .join("");
}

async function refreshDashboardData() {
  await Promise.all([fetchMaterials(), fetchQuizzes()]);
  renderMaterialTable();
  renderQuizList();
  document.getElementById("totalMaterials").textContent = materialsCache.length;
  document.getElementById("totalQuizzes").textContent = quizzesCache.length;
}

async function populateMaterialSelect() {
  const quizMaterialSelect = document.getElementById("quizMaterial");
  quizMaterialSelect.innerHTML = `<option value="">Memuat materi...</option>`;

  try {
    const data = await apiFetch("/api/materials?is_active=true");
    const activeMaterials = data.materials || [];

    if (!activeMaterials.length) {
      quizMaterialSelect.innerHTML = `<option value="">Belum ada materi aktif</option>`;
      return;
    }

    quizMaterialSelect.innerHTML =
      `<option value="">Pilih materi</option>` +
      activeMaterials
        .map((material) => `<option value="${material._id}">${escapeHtml(material.title)}</option>`)
        .join("");
  } catch (error) {
    quizMaterialSelect.innerHTML = `<option value="">Gagal memuat materi</option>`;
  }
}

// ─── Quiz: builder soal dinamis ───────────────────────────────────────────────
const SKILL_FOCUS_OPTIONS = [
  { value: "vocabulary", label: "Vocabulary" },
  { value: "grammar", label: "Grammar" },
  { value: "reading", label: "Reading" },
  { value: "speaking", label: "Speaking" },
  { value: "listening", label: "Listening" },
  { value: "writing", label: "Writing" },
];

let questionBlockCounter = 0;

function addQuestionBlock() {
  const blockIndex = questionBlockCounter++;
  const block = document.createElement("div");
  block.className = "quiz-question-block border rounded-3 p-3 mb-3";
  block.dataset.blockIndex = String(blockIndex);

  block.innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-2">
      <strong class="question-number"></strong>
      <button type="button" class="btn btn-sm btn-outline-danger remove-question-btn">
        <i class="bi bi-x-lg"></i> Hapus
      </button>
    </div>

    <div class="mb-2">
      <label class="form-label">Pertanyaan</label>
      <textarea class="form-control question-text-input" rows="2" placeholder='Contoh: What is the meaning of "wake up"?' required></textarea>
    </div>

    <div class="mb-2">
      <label class="form-label">Fokus Skill</label>
      <select class="form-select question-skill-input" required>
        ${SKILL_FOCUS_OPTIONS.map((opt) => `<option value="${opt.value}">${opt.label}</option>`).join("")}
      </select>
    </div>

    <div class="mb-2">
      <label class="form-label">Pilihan Jawaban (pilih radio pada jawaban yang benar)</label>
      ${[0, 1, 2, 3]
        .map(
          (i) => `
        <div class="input-group mb-2">
          <span class="input-group-text">
            <input type="radio" name="correct-${blockIndex}" value="${i}" class="question-correct-input" required>
          </span>
          <input type="text" class="form-control question-option-input" placeholder="Pilihan ${String.fromCharCode(65 + i)}" required>
        </div>
      `
        )
        .join("")}
    </div>

    <div class="mb-1">
      <label class="form-label">Penjelasan (opsional)</label>
      <textarea class="form-control question-explanation-input" rows="2" placeholder="Penjelasan jawaban benar..."></textarea>
    </div>
  `;

  quizQuestionsList.appendChild(block);
  renumberQuestionBlocks();
  block.scrollIntoView({ behavior: "smooth", block: "center" });
}

function renumberQuestionBlocks() {
  const blocks = quizQuestionsList.querySelectorAll(".quiz-question-block");
  blocks.forEach((block, index) => {
    block.querySelector(".question-number").textContent = `Soal ${index + 1}`;
  });
}

function resetQuestionBlocks() {
  quizQuestionsList.innerHTML = "";
  questionBlockCounter = 0;
  addQuestionBlock();
}

addQuizQuestionBtn.addEventListener("click", () => addQuestionBlock());
addQuizQuestionBtnBottom.addEventListener("click", () => addQuestionBlock());

quizQuestionsList.addEventListener("click", (event) => {
  const removeBtn = event.target.closest(".remove-question-btn");
  if (!removeBtn) return;

  const blocks = quizQuestionsList.querySelectorAll(".quiz-question-block");

  if (blocks.length <= 1) {
    alert("Kuis harus memiliki minimal 1 soal.");
    return;
  }

  removeBtn.closest(".quiz-question-block").remove();
  renumberQuestionBlocks();
});

const quizModalElement = document.getElementById("quizModal");

quizModalElement.addEventListener("show.bs.modal", () => {
  populateMaterialSelect();
  if (!quizQuestionsList.children.length) {
    addQuestionBlock();
  }
});

quizModalElement.addEventListener("hidden.bs.modal", () => {
  quizForm.reset();
  resetQuestionBlocks();
});

// ─── Materi: sections dinamis ───────────────────────────────────────────────────
let materialSectionBlockCounter = 0;

function addMaterialSectionBlock(section) {
  const blockIndex = materialSectionBlockCounter++;
  const block = document.createElement("div");
  block.className = "material-section-block border rounded-3 p-3 mb-3";
  block.dataset.blockIndex = String(blockIndex);

  block.innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-2">
      <strong class="section-number"></strong>
      <button type="button" class="btn btn-sm btn-outline-danger remove-section-btn">
        <i class="bi bi-x-lg"></i> Hapus
      </button>
    </div>

    <div class="mb-2">
      <label class="form-label">Judul Section</label>
      <input type="text" class="form-control section-title-input" placeholder="Contoh: Key Vocabulary" required />
    </div>

    <div class="mb-2">
      <label class="form-label">Isi Section</label>
      <textarea class="form-control section-content-input" rows="4" placeholder="Tulis isi materi untuk bagian ini..." required></textarea>
    </div>

    <div class="mb-1">
      <label class="form-label">Terjemahan Indonesia (opsional)</label>
      <textarea class="form-control section-content-id-input" rows="3" placeholder="Tulis terjemahan bahasa Indonesia untuk bagian ini (boleh dikosongkan)..."></textarea>
    </div>
  `;

  if (section) {
    block.querySelector(".section-title-input").value = section.title || "";
    block.querySelector(".section-content-input").value = section.content || "";
    block.querySelector(".section-content-id-input").value = section.content_id || "";
  }

  materialSectionsList.appendChild(block);
  renumberMaterialSectionBlocks();
  block.scrollIntoView({ behavior: "smooth", block: "center" });
}

function renumberMaterialSectionBlocks() {
  const blocks = materialSectionsList.querySelectorAll(".material-section-block");
  blocks.forEach((block, index) => {
    block.querySelector(".section-number").textContent = `Section ${index + 1}`;
  });
}

function resetMaterialSectionBlocks(sections) {
  materialSectionsList.innerHTML = "";
  materialSectionBlockCounter = 0;

  if (sections && sections.length) {
    sections.forEach((section) => addMaterialSectionBlock(section));
  } else {
    addMaterialSectionBlock();
  }
}

addMaterialSectionBtn.addEventListener("click", () => addMaterialSectionBlock());

materialSectionsList.addEventListener("click", (event) => {
  const removeBtn = event.target.closest(".remove-section-btn");
  if (!removeBtn) return;

  const blocks = materialSectionsList.querySelectorAll(".material-section-block");

  if (blocks.length <= 1) {
    alert("Materi harus memiliki minimal 1 section.");
    return;
  }

  removeBtn.closest(".material-section-block").remove();
  renumberMaterialSectionBlocks();
});

materialModalElement.addEventListener("show.bs.modal", () => {
  if (!materialSectionsList.children.length) {
    resetMaterialSectionBlocks();
  }
  updateVocabSectionVisibility();
});

// ─── Materi: kosakata (flashcard) dinamis ────────────────────────────────────────
function addVocabItemBlock() {
  const block = document.createElement("div");
  block.className = "vocab-item-block border rounded-3 p-3 mb-2";

  block.innerHTML = `
    <div class="row g-2 align-items-end">
      <div class="col-md-3">
        <label class="form-label small">Kata (Inggris)</label>
        <input type="text" class="form-control form-control-sm vocab-word-input" placeholder="Contoh: apple" />
      </div>
      <div class="col-md-3">
        <label class="form-label small">Arti (Indonesia)</label>
        <input type="text" class="form-control form-control-sm vocab-translation-input" placeholder="Contoh: apel" />
      </div>
      <div class="col-md-5">
        <label class="form-label small">Contoh Kalimat</label>
        <input type="text" class="form-control form-control-sm vocab-example-input" placeholder="Opsional" />
      </div>
      <div class="col-md-1 text-end">
        <button type="button" class="btn btn-sm btn-outline-danger remove-vocab-item-btn">
          <i class="bi bi-trash"></i>
        </button>
      </div>
    </div>
  `;

  vocabItemsList.appendChild(block);
}

function resetVocabItemBlocks() {
  vocabItemsList.innerHTML = "";
}

function updateVocabSectionVisibility() {
  const isVocabulary = materialSubjectSelect.value === "vocabulary";
  vocabSectionWrapper.style.display = isVocabulary ? "" : "none";
}

addVocabItemBtn.addEventListener("click", () => addVocabItemBlock());

vocabItemsList.addEventListener("click", (event) => {
  const removeBtn = event.target.closest(".remove-vocab-item-btn");
  if (!removeBtn) return;
  removeBtn.closest(".vocab-item-block").remove();
});

materialSubjectSelect.addEventListener("change", updateVocabSectionVisibility);

async function submitVocabItems(materialId) {
  const rows = Array.from(vocabItemsList.querySelectorAll(".vocab-item-block"))
    .map((block) => ({
      word: block.querySelector(".vocab-word-input").value.trim(),
      translation: block.querySelector(".vocab-translation-input").value.trim(),
      example_sentence: block.querySelector(".vocab-example-input").value.trim(),
    }))
    .filter((item) => item.word && item.translation);

  let successCount = 0;
  let failCount = 0;

  for (const item of rows) {
    try {
      await apiFetch(`/api/materials/${materialId}/vocab`, {
        method: "POST",
        body: JSON.stringify(item),
      });
      successCount += 1;
    } catch (error) {
      failCount += 1;
    }
  }

  return { attempted: rows.length, successCount, failCount };
}

// ─── Materi: mode edit ──────────────────────────────────────────────────────────
function fillMaterialForm(material) {
  document.getElementById("materialTitle").value = material.title;
  document.getElementById("materialSubject").value = material.category;
  document.getElementById("materialType").value = material.material_type;
  document.getElementById("materialDescription").value = material.description;
  document.getElementById("materialLevel").value = material.level;
  document.getElementById("materialEstimatedTime").value = material.estimated_time;
  document.getElementById("materialPoints").value = material.points_reward;
  document.getElementById("materialStatus").value = String(material.is_active);
  resetMaterialSectionBlocks(material.sections);
}

function openMaterialModalForEdit(material) {
  editingMaterialId = material._id;
  fillMaterialForm(material);
  materialModalTitle.textContent = "Edit Materi English";
  materialSubmitBtn.textContent = "Update Materi";
  bootstrap.Modal.getOrCreateInstance(materialModalElement).show();
}

materialModalElement.addEventListener("hidden.bs.modal", () => {
  materialForm.reset();
  editingMaterialId = null;
  materialModalTitle.textContent = "Tambah Materi English";
  materialSubmitBtn.textContent = "Simpan Materi";
  resetMaterialSectionBlocks();
  resetVocabItemBlocks();
  updateVocabSectionVisibility();
});

// ─── Submit: Tambah / Edit Materi ───────────────────────────────────────────────
materialForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const title = document.getElementById("materialTitle").value.trim();
  const category = document.getElementById("materialSubject").value;
  const material_type = document.getElementById("materialType").value;
  const description = document.getElementById("materialDescription").value.trim();
  const level = document.getElementById("materialLevel").value;
  const estimated_time = Number(document.getElementById("materialEstimatedTime").value);
  const points_reward = Number(document.getElementById("materialPoints").value);
  const is_active = document.getElementById("materialStatus").value === "true";

  const sections = Array.from(materialSectionsList.querySelectorAll(".material-section-block")).map((block) => ({
    title: block.querySelector(".section-title-input").value.trim(),
    content: block.querySelector(".section-content-input").value.trim(),
    content_id: block.querySelector(".section-content-id-input").value.trim(),
  }));

  const hasEmptySection = sections.some((section) => !section.title || !section.content);

  if (!title || !category || !material_type || !description || !sections.length || hasEmptySection) {
    alert("Semua field materi wajib diisi, termasuk judul dan isi setiap section.");
    return;
  }

  const submitBtn = materialForm.querySelector("button[type=submit]");
  submitBtn.disabled = true;

  const payload = {
    title,
    description,
    sections,
    category,
    material_type,
    level,
    estimated_time,
    points_reward,
    is_active,
  };

  try {
    const data = editingMaterialId
      ? await apiFetch(`/api/materials/${editingMaterialId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        })
      : await apiFetch("/api/materials", {
          method: "POST",
          body: JSON.stringify({ ...payload, slug: `${slugify(title)}-${Date.now().toString(36)}` }),
        });

    const materialId = (data.material && data.material._id) || editingMaterialId;

    let vocabResult = null;
    if (materialId) {
      vocabResult = await submitVocabItems(materialId);
    }

    bootstrap.Modal.getInstance(materialModalElement).hide();
    await refreshDashboardData();
    await populateMaterialSelect();

    let message = data.message || "Materi berhasil disimpan.";
    if (vocabResult && vocabResult.attempted) {
      message += ` ${vocabResult.successCount} kata kosakata berhasil disimpan.`;
      if (vocabResult.failCount) {
        message += ` ${vocabResult.failCount} kata gagal disimpan.`;
      }
    }
    alert(message);
  } catch (error) {
    alert(`Gagal menyimpan materi: ${error.message}`);
  } finally {
    submitBtn.disabled = false;
  }
});

// ─── Submit: Buat Kuis ──────────────────────────────────────────────────────────
quizForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const title = document.getElementById("quizTitle").value.trim();
  const material = document.getElementById("quizMaterial").value;
  const description = document.getElementById("quizDescription").value.trim();
  const total_points = Number(document.getElementById("quizPoints").value);
  const timeLimitMinutes = Number(document.getElementById("quizTimeLimit").value);
  const is_active = document.getElementById("quizStatus").value === "true";

  if (!title || !material || !description || !total_points || !timeLimitMinutes) {
    alert("Semua field kuis wajib diisi.");
    return;
  }

  const blocks = Array.from(quizQuestionsList.querySelectorAll(".quiz-question-block"));

  if (!blocks.length) {
    alert("Tambahkan minimal 1 soal.");
    return;
  }

  const questions = [];

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const question_text = block.querySelector(".question-text-input").value.trim();
    const skill_focus = block.querySelector(".question-skill-input").value;
    const explanation = block.querySelector(".question-explanation-input").value.trim();
    const options = Array.from(block.querySelectorAll(".question-option-input")).map((input) => input.value.trim());
    const correctRadio = block.querySelector(".question-correct-input:checked");

    if (!question_text || options.some((option) => !option) || !correctRadio) {
      alert(`Lengkapi soal ke-${i + 1}: pertanyaan, semua pilihan jawaban, dan tandai jawaban benar.`);
      return;
    }

    questions.push({
      question_text,
      options,
      correct_answer_index: Number(correctRadio.value),
      explanation,
      skill_focus,
    });
  }

  const submitBtn = quizForm.querySelector("button[type=submit]");
  submitBtn.disabled = true;

  try {
    const data = await apiFetch("/api/quizzes", {
      method: "POST",
      body: JSON.stringify({
        title,
        description,
        material,
        questions,
        total_points,
        time_limit: timeLimitMinutes * 60,
        is_active,
      }),
    });

    quizForm.reset();
    resetQuestionBlocks();
    bootstrap.Modal.getInstance(document.getElementById("quizModal")).hide();
    await refreshDashboardData();
    alert(data.message || "Kuis berhasil dibuat.");
  } catch (error) {
    alert(`Gagal menyimpan kuis: ${error.message}`);
  } finally {
    submitBtn.disabled = false;
  }
});

// ─── Hapus / Edit (delegated) ───────────────────────────────────────────────────
document.addEventListener("click", async (event) => {
  const deleteMaterialBtn = event.target.closest(".delete-material");

  if (deleteMaterialBtn) {
    const id = deleteMaterialBtn.dataset.id;

    if (confirm("Yakin ingin menghapus materi ini?")) {
      try {
        await apiFetch(`/api/materials/${id}`, { method: "DELETE" });
        await refreshDashboardData();
        await populateMaterialSelect();
      } catch (error) {
        alert(`Gagal menghapus materi: ${error.message}`);
      }
    }

    return;
  }

  const deleteQuizBtn = event.target.closest(".delete-quiz");

  if (deleteQuizBtn) {
    const id = deleteQuizBtn.dataset.id;

    if (confirm("Yakin ingin menghapus kuis ini?")) {
      try {
        await apiFetch(`/api/quizzes/${id}`, { method: "DELETE" });
        await refreshDashboardData();
      } catch (error) {
        alert(`Gagal menghapus kuis: ${error.message}`);
      }
    }

    return;
  }

  const editMaterialBtn = event.target.closest(".edit-material");

  if (editMaterialBtn) {
    const material = materialsCache.find((item) => item._id === editMaterialBtn.dataset.id);

    if (material) {
      openMaterialModalForEdit(material);
    } else {
      alert("Materi tidak ditemukan. Coba muat ulang halaman.");
    }

    return;
  }

  const editQuizBtn = event.target.closest(".edit-quiz");

  if (editQuizBtn) {
    alert("Fitur edit masih preview. Nanti bisa dibuat modal edit khusus.");
  }
});

// ─── Inisialisasi ───────────────────────────────────────────────────────────────
refreshDashboardData();
populateMaterialSelect();
