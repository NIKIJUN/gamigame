// ─── Sidebar Toggle ──────────────────────────────────────────────────────────
const toggleBtn = document.getElementById("toggleSidebar");
const wrapper   = document.querySelector(".lencana-wrapper");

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

// ─── Data user ──────────────────────────────────────────────────────────────
const savedUser = localStorage.getItem("gamigame_user");
let student = { full_name: "Fahmira", username: "fahmira", role: "student" };

if (savedUser) {
  try { student = JSON.parse(savedUser); } catch (e) {}
}

const displayName = student.full_name || student.username || "Siswa";
document.getElementById("studentNameTop").textContent = displayName;
document.querySelector(".avatar").textContent = displayName.charAt(0).toUpperCase();

// ─── Filter Lencana ───────────────────────────────────────────────────────────
const filterButtons = document.querySelectorAll(".filter-btn");
const badgeCards = document.querySelectorAll("#badgeGrid .badge-card");

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    filterButtons.forEach((btn) => btn.classList.remove("active"));
    button.classList.add("active");

    const filter = button.dataset.filter;

    badgeCards.forEach((card) => {
      const show = filter === "all" || card.dataset.status === filter;
      card.classList.toggle("is-hidden", !show);
    });
  });
});
