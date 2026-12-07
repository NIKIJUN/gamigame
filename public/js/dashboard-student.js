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

// State awal: desktop buka, mobile tutup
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
const savedUser = localStorage.getItem("gamigame_user");
let student = { full_name: "NIKI", username: "NIKI", role: "student" };

if (savedUser) {
  try { student = JSON.parse(savedUser); } catch (e) {}
}

const displayName = student.full_name || student.username || "Siswa";
document.getElementById("studentName").textContent    = displayName;
document.getElementById("studentNameTop").textContent = displayName;
document.querySelector(".avatar").textContent         = displayName.charAt(0).toUpperCase();

// ─── Logout ───────────────────────────────────────────────────────────────────
document.getElementById("logoutButton").addEventListener("click", () => {
  localStorage.removeItem("gamigame_token");
  localStorage.removeItem("gamigame_user");
  window.location.href = "/login";
});

// ─── Materi & Kuis Terbaru ──────────────────────────────────────────────────────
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

const QUICK_CARD_VARIANTS = [
  { cardClass: "purple-card", btnClass: "btn-primary" },
  { cardClass: "green-card", btnClass: "btn-success" },
  { cardClass: "blue-card", btnClass: "btn-info text-white" },
  { cardClass: "orange-card", btnClass: "btn-warning text-white" },
];

function renderQuickCard(item, index) {
  const variant = QUICK_CARD_VARIANTS[index % QUICK_CARD_VARIANTS.length];
  const isQuiz = item.type === "quiz";
  const icon = isQuiz ? "bi-journal-check" : "bi-book-fill";
  const label = isQuiz ? "Kuis Baru" : "Materi Baru";
  const link = isQuiz ? `/quiz?id=${item._id}` : `/material?id=${item._id}`;
  const buttonText = isQuiz ? "Kerjakan" : "Baca";

  return `
    <div class="quick-card ${variant.cardClass}">
      <i class="bi ${icon}"></i>
      <h6>${escapeHtml(item.title)}</h6>
      <p>${escapeHtml(label)}</p>
      <a href="${link}" class="btn btn-sm ${variant.btnClass}">${buttonText}</a>
    </div>
  `;
}

async function fetchLatestContent() {
  const [materialsData, quizzesData] = await Promise.all([
    apiGet("/api/materials?is_active=true"),
    apiGet("/api/quizzes?is_active=true"),
  ]);

  const materials = (materialsData.materials || []).map((material) => ({ ...material, type: "material" }));
  const quizzes = (quizzesData.quizzes || []).map((quiz) => ({ ...quiz, type: "quiz" }));

  return [...materials, ...quizzes].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function loadQuickAccess() {
  const quickAccessGrid = document.getElementById("quickAccessGrid");

  try {
    const latest = (await fetchLatestContent()).slice(0, 4);

    if (!latest.length) {
      quickAccessGrid.innerHTML = `<p class="text-muted mb-0">Belum ada materi atau kuis yang tersedia.</p>`;
      return;
    }

    quickAccessGrid.innerHTML = latest.map(renderQuickCard).join("");
  } catch (error) {
    quickAccessGrid.innerHTML = `<p class="text-danger mb-0">Gagal memuat materi & kuis: ${escapeHtml(error.message)}</p>`;
  }
}

loadQuickAccess();

// ─── Notifikasi ───────────────────────────────────────────────────────────────
const notificationToggle = document.getElementById("notificationToggle");
const notificationBell = document.getElementById("notificationBell");
const notificationPanel = document.getElementById("notificationPanel");
const notificationList = document.getElementById("notificationList");
const notificationCount = document.getElementById("notificationCount");
const notificationMarkRead = document.getElementById("notificationMarkRead");

const NOTIF_SEEN_KEY = `gamigame_notif_seen_${student.id || student.username || "guest"}`;

const NOTIF_META = {
  material: { icon: "bi-book-fill", className: "blue-badge" },
  quiz: { icon: "bi-journal-check", className: "purple-badge" },
  result: { icon: "bi-check2-square", className: "green-badge" },
};

function timeAgo(dateValue) {
  const date = new Date(dateValue);
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (seconds < 60) return "Baru saja";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} menit yang lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam yang lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari yang lalu`;
  const weeks = Math.floor(days / 7);
  if (weeks < 4) return `${weeks} minggu yang lalu`;
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function buildContentNotifications(latestContent) {
  return latestContent.slice(0, 5).map((item) => {
    const isQuiz = item.type === "quiz";
    return {
      type: item.type,
      title: isQuiz ? `Kuis baru: ${item.title}` : `Materi baru: ${item.title}`,
      message: isQuiz ? "Kuis baru siap untuk dikerjakan." : "Materi baru siap untuk dipelajari.",
      date: item.createdAt,
      link: isQuiz ? `/quiz?id=${item._id}` : `/material?id=${item._id}`,
    };
  });
}

function buildResultNotifications(results) {
  return results.slice(0, 5).map((result) => ({
    type: "result",
    title: `Hasil Kuis: ${result.quiz ? result.quiz.title : "Kuis"}`,
    message: `Skor ${result.score} - ${result.recommendation ? result.recommendation.title : "Selesai"}`,
    date: result.createdAt,
    link: "/quiz",
  }));
}

function getLastSeen() {
  const stored = localStorage.getItem(NOTIF_SEEN_KEY);
  return stored ? new Date(stored) : new Date(0);
}

function renderNotifications(notifications, lastSeen) {
  if (!notifications.length) {
    notificationList.innerHTML = `<p class="notification-empty">Belum ada notifikasi.</p>`;
    return;
  }

  notificationList.innerHTML = notifications
    .map((item) => {
      const meta = NOTIF_META[item.type] || NOTIF_META.material;
      const isUnread = new Date(item.date) > lastSeen;

      return `
        <a href="${item.link}" class="notification-item ${isUnread ? "unread" : ""}">
          <div class="notification-icon ${meta.className}">
            <i class="bi ${meta.icon}"></i>
          </div>
          <div class="notification-body">
            <h6>${escapeHtml(item.title)}</h6>
            <p>${escapeHtml(item.message)}</p>
            <span>${timeAgo(item.date)}</span>
          </div>
        </a>
      `;
    })
    .join("");
}

function updateNotificationCount(notifications, lastSeen) {
  const unreadCount = notifications.filter((item) => new Date(item.date) > lastSeen).length;

  if (unreadCount > 0) {
    notificationCount.textContent = unreadCount > 9 ? "9+" : String(unreadCount);
    notificationCount.classList.remove("hidden");
  } else {
    notificationCount.classList.add("hidden");
  }
}

let allNotifications = [];

function refreshNotificationUI() {
  const lastSeen = getLastSeen();
  renderNotifications(allNotifications, lastSeen);
  updateNotificationCount(allNotifications, lastSeen);
}

async function loadNotifications() {
  try {
    const latestContent = await fetchLatestContent();
    const contentNotifications = buildContentNotifications(latestContent);

    let resultNotifications = [];
    if (student.id) {
      try {
        const resultsData = await apiGet(`/api/quiz-results/student/${student.id}`);
        resultNotifications = buildResultNotifications(resultsData.results || []);
      } catch (error) {}
    }

    allNotifications = [...contentNotifications, ...resultNotifications]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 8);

    refreshNotificationUI();
  } catch (error) {
    notificationList.innerHTML = `<p class="notification-empty">Gagal memuat notifikasi.</p>`;
  }
}

function openNotificationPanel() {
  notificationPanel.classList.add("open");
}

function closeNotificationPanel() {
  notificationPanel.classList.remove("open");
}

function markAllNotificationsRead() {
  localStorage.setItem(NOTIF_SEEN_KEY, new Date().toISOString());
  refreshNotificationUI();
}

notificationBell.addEventListener("click", (e) => {
  e.stopPropagation();
  const isOpen = notificationPanel.classList.contains("open");
  if (isOpen) {
    closeNotificationPanel();
  } else {
    openNotificationPanel();
    markAllNotificationsRead();
  }
});

notificationPanel.addEventListener("click", (e) => e.stopPropagation());

notificationMarkRead.addEventListener("click", () => markAllNotificationsRead());

document.addEventListener("click", (e) => {
  if (!notificationToggle.contains(e.target)) closeNotificationPanel();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeNotificationPanel();
});

loadNotifications();
