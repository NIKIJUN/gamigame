const startQuizButton = document.getElementById("startQuizButton");

// ─── Sidebar Toggle ───────────────────────────────────────────────────────────
const toggleBtn = document.getElementById("toggleSidebar");
const wrapper   = document.querySelector(".material-wrapper");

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

const avatar = document.querySelector(".avatar");
avatar.textContent = displayName.charAt(0).toUpperCase();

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

function capitalize(text) {
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

async function apiGet(path) {
  const response = await fetch(path);
  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Terjadi kesalahan saat menghubungi server.");
  }

  return result.data || {};
}

// ─── Mode: daftar materi atau detail materi ───────────────────────────────────
const materialListSection = document.getElementById("materialListSection");
const materialDetailSection = document.getElementById("materialDetailSection");
const materialListGrid = document.getElementById("materialListGrid");

const params = new URLSearchParams(window.location.search);
const materialId = params.get("id");

function renderMaterialCard(material) {
  return `
    <div class="material-list-card">
      <h5>${escapeHtml(material.title)}</h5>
      <p>${escapeHtml(material.description)}</p>
      <div class="material-badges">
        <span>${capitalize(material.category)}</span>
        <span>${capitalize(material.level)}</span>
        <span>${material.estimated_time} menit</span>
        <span>+${material.points_reward} poin</span>
      </div>
      <a class="btn btn-primary btn-sm" href="/material?id=${material._id}">
        <i class="bi bi-book-fill"></i> Baca Materi
      </a>
    </div>
  `;
}

async function loadMaterialList() {
  try {
    const data = await apiGet("/api/materials?is_active=true");
    const materials = data.materials || [];

    if (!materials.length) {
      materialListGrid.innerHTML = `<p class="text-muted">Belum ada materi yang tersedia. Coba lagi nanti.</p>`;
      return;
    }

    materialListGrid.innerHTML = materials.map(renderMaterialCard).join("");
  } catch (error) {
    materialListGrid.innerHTML = `<p class="text-danger">Gagal memuat materi: ${escapeHtml(error.message)}</p>`;
  }
}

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
  materialListSection.style.display = "none";
  materialDetailSection.style.display = "";
  loadMaterialDetail(materialId);
} else {
  materialListSection.style.display = "";
  materialDetailSection.style.display = "none";
  loadMaterialList();
}
