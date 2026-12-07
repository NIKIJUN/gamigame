// ─── Sidebar Toggle ──────────────────────────────────────────────────────────
const toggleBtn = document.getElementById("toggleSidebar");
const wrapper   = document.querySelector(".profil-wrapper");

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
const savedUser = localStorage.getItem("gamigame_user");

let student = {
  full_name: "Fahmira",
  username: "fahmira",
  email: "fahmira@email.com",
  role: "student",
};

if (savedUser) {
  try { student = JSON.parse(savedUser); } catch (e) {}
}

const displayName = student.full_name || student.username || "Siswa";
const roleLabel = student.role === "teacher" ? "Guru" : "Siswa";

document.getElementById("studentNameTop").textContent = displayName;
document.querySelector(".avatar").textContent = displayName.charAt(0).toUpperCase();

document.getElementById("profileAvatarLg").textContent = displayName.charAt(0).toUpperCase();
document.getElementById("profileName").textContent = displayName;
document.getElementById("profileUsername").textContent = `@${student.username || "siswa"}`;
document.getElementById("profileEmail").textContent = student.email || "-";
document.getElementById("profileRole").textContent = roleLabel;

document.getElementById("infoFullName").textContent = displayName;
document.getElementById("infoUsername").textContent = student.username || "-";
document.getElementById("infoEmail").textContent = student.email || "-";
document.getElementById("infoRole").textContent = roleLabel;

if (student.createdAt) {
  const joinedDate = new Date(student.createdAt);
  if (!Number.isNaN(joinedDate.getTime())) {
    document.getElementById("profileJoined").textContent = joinedDate.toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });
  }
}

// ─── Logout ───────────────────────────────────────────────────────────────────
document.getElementById("logoutButton").addEventListener("click", () => {
  localStorage.removeItem("gamigame_token");
  localStorage.removeItem("gamigame_user");
  window.location.href = "/login";
});
