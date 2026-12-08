// ─── material.js — Daftar Materi (+ mode detail lama) ─────────────────────────
// Sesi, kartu pengguna, apiGet, createEl, idOf, capitalize: lihat kerangka-siswa.js.

const startQuizButton = document.getElementById("startQuizButton");

const materialListSection = document.getElementById("materialListSection");
const materialDetailSection = document.getElementById("materialDetailSection");
const materialListGrid = document.getElementById("materialListGrid");

const params = new URLSearchParams(window.location.search);
const materialId = params.get("id");

function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ─── Daftar materi ────────────────────────────────────────────────────────────
// Urutan chip saringan: urutan prioritas aspek yang sama dengan Beranda.
const SKILL_ORDER = ["vocabulary", "reading", "grammar", "speaking", "listening", "writing"];

// Label tingkat; nilainya dari field level di model Material.
const LEVEL_LABELS = { beginner: "Pemula", intermediate: "Menengah", advanced: "Lanjutan" };

let allMaterials = [];
let activeSkill = null; // null = Semua

function showListError(message) {
  const box = $("pesanGagal");
  box.textContent = message;
  box.hidden = false;
}

// Hasil kuis terbaru per materi. results dari server sudah urut terbaru dulu.
function latestResultByMaterial(results) {
  const byMaterial = new Map();
  results.forEach((result) => {
    if (!result.material) return;
    const key = idOf(result.material);
    if (!byMaterial.has(key)) byMaterial.set(key, result);
  });
  return byMaterial;
}

function renderMaterialCard(material, latestResult, isRecommended) {
  const item = createEl("li");
  item.dataset.skill = material.category;

  const card = createEl("a", `kartu kartu-materi${isRecommended ? " disarankan" : ""}`);
  card.href = `/material?id=${encodeURIComponent(material._id)}`;

  // Kepala: ikon buku, aspek, chip rekomendasi
  const head = createEl("div", "kartu-materi-kepala");
  const iconBox = createEl("span", "kotak-ikon");
  const bookIcon = createEl("i", "bi bi-book");
  bookIcon.setAttribute("aria-hidden", "true");
  iconBox.append(bookIcon);
  head.append(iconBox, createEl("span", "teks-kecil kartu-materi-aspek", capitalize(material.category)));
  if (isRecommended) head.append(createEl("span", "chip chip-latihan", "Disarankan untukmu"));

  // Tingkat dan perkiraan waktu
  const meta = createEl("p", "teks-kecil kartu-materi-meta");
  const clock = createEl("i", "bi bi-stopwatch");
  clock.setAttribute("aria-hidden", "true");
  const metaParts = [LEVEL_LABELS[material.level] || capitalize(material.level)];
  if (material.estimated_time != null) metaParts.push(`${material.estimated_time} menit`);
  meta.append(clock, createEl("span", null, metaParts.filter(Boolean).join(" · ")));

  // Baris bawah: status kuis dan panah
  const bottom = createEl("div", "kartu-materi-bawah");
  const status = createEl("p", `teks-kecil kartu-materi-status${latestResult ? " sudah" : ""}`);
  if (latestResult) {
    const check = createEl("i", "bi bi-check-lg");
    check.setAttribute("aria-hidden", "true");
    status.append(check, createEl("span", null, `Kuis sudah dikerjakan · nilai ${latestResult.score}`));
  } else {
    status.textContent = "Kuis belum dikerjakan";
  }
  const arrow = createEl("i", "bi bi-arrow-right kartu-materi-panah");
  arrow.setAttribute("aria-hidden", "true");
  bottom.append(status, arrow);

  card.append(head, createEl("h2", "judul-bagian", material.title), meta, bottom);
  item.append(card);
  return item;
}

// Saringan bekerja di sisi klien: kartu disembunyikan, tidak ada muat ulang.
function applyFilter(skill) {
  activeSkill = skill;
  $("saringanMateri").querySelectorAll(".chip-saring").forEach((chip) => {
    chip.setAttribute("aria-pressed", String((chip.dataset.skill || null) === skill));
  });
  materialListGrid.querySelectorAll(":scope > li").forEach((item) => {
    item.hidden = skill !== null && item.dataset.skill !== skill;
  });
}

function renderFilters(materials) {
  const filters = $("saringanMateri");
  const present = new Set(materials.map((material) => material.category));
  const skills = [
    ...SKILL_ORDER.filter((skill) => present.has(skill)),
    // Kategori di luar daftar urutan tetap mendapat chip, di bagian akhir
    ...[...present].filter((skill) => skill && !SKILL_ORDER.includes(skill)),
  ];

  const makeChip = (label, skill) => {
    const chip = createEl("button", "chip-saring", label);
    chip.type = "button";
    if (skill) chip.dataset.skill = skill;
    chip.addEventListener("click", () => applyFilter(skill));
    return chip;
  };

  filters.replaceChildren(makeChip("Semua", null), ...skills.map((skill) => makeChip(capitalize(skill), skill)));
  filters.hidden = false;
  applyFilter(activeSkill);
}

async function loadRecommendedMaterialId(latestResult) {
  if (!latestResult) return null;
  try {
    // Sumber yang sama dengan tombol rekomendasi di Beranda: materi pertama
    const data = await apiGet(`/api/recommendations/materials/${latestResult._id}`);
    const material = (data.materials || [])[0];
    return material ? idOf(material) : null;
  } catch (error) {
    return null; // tanpa rekomendasi, tidak ada kartu yang ditandai
  }
}

async function loadMaterialList() {
  if (!token || !student.id) return; // kerangka-siswa.js sudah mengarahkan ke /login

  try {
    const [materialsData, resultsData] = await Promise.all([
      apiGet("/api/materials?is_active=true"),
      apiGet(`/api/quiz-results/student/${student.id}`),
    ]);

    allMaterials = materialsData.materials || [];
    const results = resultsData.results || [];
    const latestByMaterial = latestResultByMaterial(results);
    const recommendedId = await loadRecommendedMaterialId(results[0]);

    if (!allMaterials.length) {
      // Tanpa materi, "0 dari 0" tidak berarti apa-apa: tampilkan keadaan kosong saja
      materialListGrid.hidden = true;
      $("materiKosong").hidden = false;
      return;
    }

    const doneCount = allMaterials.filter((material) => latestByMaterial.has(idOf(material))).length;
    $("ringkasanMateri").textContent = `${doneCount} dari ${allMaterials.length} materi sudah kamu kerjakan kuisnya.`;

    materialListGrid.replaceChildren(
      ...allMaterials.map((material) =>
        renderMaterialCard(material, latestByMaterial.get(idOf(material)), idOf(material) === recommendedId)
      )
    );
    renderFilters(allMaterials);
  } catch (error) {
    showListError(`Materi gagal dimuat: ${error.message}`);
  }
}

// ─── Mode detail (lama, dibangun ulang di tahap berikutnya) ───────────────────
function renderMaterialSection(section, index) {
  const hasTranslation = Boolean(section.content_id && section.content_id.trim());

  return `
    <div class="material-section" data-section-index="${index}">
      <div class="material-section-header">
        <span class="material-section-number">${index + 1}</span>
        <h3 class="material-section-title">${escapeHtml(section.title)}</h3>
      </div>

      <div class="material-section-content">${section.content}</div>

      ${
        hasTranslation
          ? `
        <button type="button" class="btn btn-sm section-translation-toggle">
          <i class="bi bi-translate"></i>
          Lihat Terjemahan
        </button>
        <div class="translation-box section-translation-box" style="display: none;">
          <div class="section-translation-label"><i class="bi bi-flag-fill"></i> Terjemahan Indonesia</div>
          ${section.content_id}
        </div>
      `
          : ""
      }
    </div>
  `;
}

async function loadMaterialDetail(id) {
  const heroTitle = document.getElementById("materialHeroTitle");
  const heroDescription = document.getElementById("materialHeroDescription");
  const heroTime = document.getElementById("materialHeroTime");
  const heroLevel = document.getElementById("materialHeroLevel");
  const heroPoints = document.getElementById("materialHeroPoints");
  const contentTitle = document.getElementById("materialContentTitle");
  const categoryBadge = document.getElementById("materialCategoryBadge");
  const sectionsContainer = document.getElementById("materialSectionsContainer");
  const rewardPoints = document.getElementById("materialRewardPoints");
  const relatedList = document.getElementById("relatedMaterialsList");

  try {
    const data = await apiGet(`/api/materials/${id}`);
    const material = data.material;

    heroTitle.textContent = material.title;
    heroDescription.textContent = material.description;
    heroTime.textContent = material.estimated_time;
    heroLevel.textContent = capitalize(material.level);
    heroPoints.textContent = material.points_reward;
    contentTitle.textContent = material.title;
    categoryBadge.textContent = capitalize(material.category);
    rewardPoints.textContent = `+${material.points_reward} Poin`;

    const sections = material.sections || [];
    sectionsContainer.innerHTML = sections.length
      ? sections.map(renderMaterialSection).join("")
      : `<p class="text-muted">Materi ini belum memiliki konten.</p>`;

    await loadRelatedQuizButton(material._id);
    await loadRelatedMaterials(material);
  } catch (error) {
    console.error("Gagal memuat detail materi:", error);
    heroTitle.textContent = "Materi tidak ditemukan";
    heroDescription.textContent = "";
    sectionsContainer.innerHTML = `<p class="text-danger">${escapeHtml(error.message)}</p>`;
    relatedList.innerHTML = "";
  }
}

async function loadRelatedQuizButton(id) {
  const quizCtaText = document.getElementById("quizCtaText");

  try {
    const data = await apiGet(`/api/quizzes?material=${id}&is_active=true`);
    const quizzes = data.quizzes || [];

    if (!quizzes.length) {
      startQuizButton.disabled = true;
      startQuizButton.innerHTML = `<i class="bi bi-slash-circle"></i> Belum Ada Kuis`;
      quizCtaText.textContent = "Belum ada kuis untuk materi ini. Coba lagi nanti.";
      return;
    }

    startQuizButton.disabled = false;
    startQuizButton.dataset.quizId = quizzes[0]._id;
  } catch (error) {
    startQuizButton.disabled = true;
    startQuizButton.innerHTML = `<i class="bi bi-slash-circle"></i> Kuis Tidak Tersedia`;
  }
}

async function loadRelatedMaterials(currentMaterial) {
  const relatedList = document.getElementById("relatedMaterialsList");

  try {
    const data = await apiGet(`/api/materials?category=${currentMaterial.category}&is_active=true`);
    const related = (data.materials || []).filter((material) => material._id !== currentMaterial._id);

    if (!related.length) {
      relatedList.innerHTML = `<li><span class="text-muted">Belum ada materi lain di kategori ini.</span></li>`;
      return;
    }

    relatedList.innerHTML = related
      .slice(0, 5)
      .map((material) => `<li><a href="/material?id=${material._id}">${escapeHtml(material.title)}</a></li>`)
      .join("");
  } catch (error) {
    relatedList.innerHTML = `<li><span class="text-danger">Gagal memuat materi terkait.</span></li>`;
  }
}

const materialSectionsContainer = document.getElementById("materialSectionsContainer");

materialSectionsContainer.addEventListener("click", (event) => {
  const toggleButton = event.target.closest(".section-translation-toggle");
  if (!toggleButton) return;

  const translationBox = toggleButton.nextElementSibling;
  const isVisible = translationBox.style.display !== "none";

  if (isVisible) {
    translationBox.style.display = "none";
    toggleButton.innerHTML = `<i class="bi bi-translate"></i> Lihat Terjemahan`;
  } else {
    translationBox.style.display = "";
    toggleButton.innerHTML = `<i class="bi bi-translate"></i> Sembunyikan Terjemahan`;
  }
});

startQuizButton.addEventListener("click", () => {
  const quizId = startQuizButton.dataset.quizId;

  if (!quizId) {
    alert("Belum ada kuis terkait untuk materi ini.");
    return;
  }

  window.location.href = `/quiz?id=${quizId}`;
});

if (materialId) {
  materialListSection.hidden = true;
  materialDetailSection.style.display = "";
  loadMaterialDetail(materialId);
} else {
  materialListSection.hidden = false;
  materialDetailSection.style.display = "none";
  loadMaterialList();
}
