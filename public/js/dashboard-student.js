// ─── Data user ────────────────────────────────────────────────────────────────
const savedUser = localStorage.getItem("gamigame_user");
const token     = requireSessionToken();
let student = {};

if (savedUser) {
  try { student = JSON.parse(savedUser) || {}; } catch (e) {}
}

const displayName = (student.full_name || student.username || "").trim() || "Siswa";
const nameParts   = displayName.split(/\s+/);
const firstName   = nameParts[0];
const initials    = nameParts.length > 1
  ? nameParts[0].charAt(0) + nameParts[nameParts.length - 1].charAt(0)
  : nameParts[0].charAt(0);

document.getElementById("studentName").textContent     = firstName;
document.getElementById("studentNameTop").textContent  = displayName;
document.getElementById("studentInitials").textContent = initials.toUpperCase();
// Kelas hanya ditampilkan kalau datanya ada; tidak ada nilai pengganti.
function renderRole(studentClass) {
  document.getElementById("studentRole").textContent = studentClass ? `Siswa · ${studentClass}` : "Siswa";
}
renderRole(student.class);

// ─── Logout (sidebar desktop & bilah atas mobile) ─────────────────────────────
document.querySelectorAll(".tombol-keluar").forEach((button) => {
  button.addEventListener("click", () => {
    localStorage.removeItem("gamigame_token");
    localStorage.removeItem("gamigame_user");
    window.location.href = "/login";
  });
});

// ─── Pembantu ─────────────────────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);

async function apiGet(path) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const response = await fetch(path, { headers });
  handleUnauthorized(response);
  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Terjadi kesalahan saat menghubungi server.");
  }

  return result.data || {};
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}

const idOf = (value) => (value && typeof value === "object" ? String(value._id) : String(value));

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function showError(message) {
  const box = $("pesanGagal");
  box.textContent = message;
  box.hidden = false;
}

// ─── Sapaan ───────────────────────────────────────────────────────────────────
function renderGreeting(hasResults) {
  const today = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  if (hasResults) {
    $("tanggalHariIni").textContent = `${today} · `;
    $("subjudulTeks").textContent = "Ini posisi belajarmu hari ini.";
  } else {
    $("tanggalHariIni").textContent = "";
    $("subjudulTeks").textContent = "Selamat datang di GamiGame. Kemajuan belajarmu akan muncul di sini.";
  }
}

// ─── Ambang batas dari decision tree server ───────────────────────────────────
// Zona ditentukan dari nilai kuis memakai scoreRange di pohon keputusan.
function findZone(tree, score) {
  const zoneNode = (tree.children || []).find(
    (node) => score >= node.scoreRange[0] && score <= node.scoreRange[1]
  );
  if (!zoneNode) return null;

  return {
    id: zoneNode.id,                       // "zone_remedial" | "zone_practice"
    label: zoneNode.label,                 // "Zona Remedial" | "Zona Latihan"
    skillThreshold: zoneNode.skillThreshold,
    // Urutan prioritas aspek sama dengan urutan cabang di pohon
    skillOrder: zoneNode.children.map((child) => child.skillKey).filter(Boolean),
  };
}

// ─── Kartu: Nilai kuis terakhir ───────────────────────────────────────────────
function findFirstAttempt(latest, results) {
  // Hasil remedial menunjuk ke hasil kuis aslinya
  if (latest.is_remedial && latest.parent_result) {
    return results.find((r) => idOf(r) === idOf(latest.parent_result)) || null;
  }

  // Selain itu: percobaan paling awal pada kuis yang sama (results urut terbaru dulu)
  const sameQuiz = results.filter((r) => r.quiz && latest.quiz && idOf(r.quiz) === idOf(latest.quiz));
  return sameQuiz[sameQuiz.length - 1] || null;
}

function renderScoreCard(latest, results, zone) {
  const chip = $("chipZona");
  if (zone) {
    chip.textContent = zone.label.replace(/^Zona\s+/i, "");
    chip.className = `chip ${zone.id === "zone_remedial" ? "chip-remedial" : "chip-latihan"}`;
  } else {
    chip.hidden = true;
  }

  $("nilaiKuis").textContent = latest.score;

  $("namaKuis").textContent = [latest.material?.title, latest.quiz?.title]
    .filter(Boolean)
    .join(" · ");

  const summary = [`${latest.total_correct} dari ${latest.total_questions} soal benar`];
  if (zone) summary.push(zone.label);
  $("ringkasanKuis").textContent = summary.join(" · ");

  const first = findFirstAttempt(latest, results);
  const line = $("selisihKuis");

  if (!first || idOf(first) === idOf(latest)) {
    line.hidden = true;
    return;
  }

  const delta = latest.score - first.score;
  const icon = line.querySelector(".bi");
  const text = line.querySelector("span");

  line.classList.toggle("naik", delta > 0);
  if (delta > 0) {
    icon.className = "bi bi-graph-up-arrow";
    text.textContent = `Naik ${delta} poin dari percobaan pertama`;
  } else if (delta < 0) {
    icon.className = "bi bi-graph-down-arrow";
    text.textContent = `Turun ${Math.abs(delta)} poin dari percobaan pertama`;
  } else {
    icon.className = "bi bi-dash";
    text.textContent = "Sama dengan percobaan pertama";
  }
  line.hidden = false;
}

// ─── Kartu: Rekomendasi ───────────────────────────────────────────────────────
function renderRecommendation(recommendation) {
  $("judulRekomendasi").textContent = recommendation?.title || "";
  $("pesanRekomendasi").textContent = recommendation?.message || "";
}

async function loadRecommendedMaterial(resultId) {
  const button = $("tombolRekomendasi");

  try {
    const data = await apiGet(`/api/recommendations/materials/${resultId}`);
    const material = (data.materials || [])[0];

    if (!material) return;

    button.href = `/material?id=${encodeURIComponent(material._id)}`;
    button.textContent = `Buka Materi: ${material.title}`;
    button.hidden = false;
  } catch (error) {
    // Tanpa materi rekomendasi, tombol tidak ditampilkan
  }
}

// ─── Kartu: Nilai per aspek keterampilan ──────────────────────────────────────
function renderSkills(latest, zone) {
  const list = $("daftarAspek");
  list.replaceChildren();

  // Aspek dianggap diujikan kalau ada soal dengan skill_focus tersebut dan nilainya tidak null.
  const testedSkills = new Set((latest.answers || []).map((answer) => answer.skill_focus));
  const order = zone?.skillOrder?.length
    ? zone.skillOrder
    : ["vocabulary", "reading", "grammar", "speaking", "listening", "writing"];

  const focus = latest.recommendation?.category || null;
  const threshold = zone?.skillThreshold;

  const skills = order.filter(
    (skill) => testedSkills.has(skill) && latest[`${skill}_score`] != null
  );

  if (!skills.length) return false;

  skills.forEach((skill) => {
    const score = latest[`${skill}_score`];
    let note = null;

    if (skill === focus) note = "Fokus rekomendasi";
    else if (threshold != null && score < threshold) note = `Di bawah batas ${threshold}`;

    const row = createEl("li", `baris-aspek${skill === focus ? " fokus" : ""}`);

    const name = createEl("div", "aspek-nama");
    name.append(createEl(note ? "strong" : "span", null, capitalize(skill)));
    if (note) name.append(createEl("span", "teks-kecil", note));

    const track = createEl("div", "aspek-jalur");
    const fill = createEl("div", "aspek-terisi");
    fill.style.width = `${Math.max(0, Math.min(100, score))}%`;
    track.append(fill);

    row.append(name, track, createEl("span", "aspek-nilai", score));
    list.append(row);
  });

  const notes = ["Hanya aspek yang diujikan pada kuis ini."];
  if (zone && threshold != null) {
    notes.push(`Batas aspek di ${zone.label.toLowerCase()} adalah ${threshold}.`);
  }
  $("catatanAspek").textContent = notes.join(" ");

  return true;
}

// ─── Kartu: Lencana Prestasi ──────────────────────────────────────────────────
async function loadBadges(achievementScore) {
  try {
    const data = await apiGet(`/api/quiz-results/student/${student.id}/badges`);
    const badges = data.badges || [];
    const list = $("daftarLencana");

    $("jumlahLencana").textContent = `${data.total_badges ?? badges.length} diperoleh`;
    list.replaceChildren();

    // Endpoint mengurutkan terbaru dulu; tampilkan lencana terakhir saja
    const latestBadge = badges[0];
    if (latestBadge) {
      const item = createEl("li", "lencana");
      const circle = createEl("span", "lencana-lingkaran");
      const icon = createEl("i", "bi bi-award");
      icon.setAttribute("aria-hidden", "true");
      circle.append(icon);

      item.append(
        circle,
        createEl("strong", "teks-kecil", "Lencana Prestasi"),
        createEl(
          "span",
          "teks-kecil",
          [latestBadge.material_title, latestBadge.quiz_title].filter(Boolean).join(" · ")
        )
      );
      list.append(item);
    }

    $("aturanLencana").textContent = achievementScore != null
      ? `Diperoleh setiap kali nilai kuismu mencapai ${achievementScore}.`
      : "";

    $("kartuLencana").hidden = false;
  } catch (error) {
    // Kartu tetap tersembunyi kalau data lencana gagal dimuat
  }
}

// ─── Kelas dari server ────────────────────────────────────────────────────────
// Data login lama di localStorage belum membawa class; /api/auth/me selalu terbaru.
async function loadProfile() {
  if (!token) return;

  try {
    const data = await apiGet("/api/auth/me");
    renderRole(data.user?.class);
  } catch (error) {
    // Tetap memakai data dari localStorage
  }
}

// ─── Kartu: Latihan kosakata ──────────────────────────────────────────────────
// Jumlah terjadwal = kartu jatuh tempo + kartu baru, sama dengan antrean di
// halaman Latihan Kosakata.
async function loadVocab() {
  const label = $("kosakataTerjadwal");

  try {
    const data = await apiGet(`/api/students/${student.id}/vocab-review`);
    const count = (data.due_cards || []).length + (data.new_cards || []).length;
    label.textContent = `${count} kata dijadwalkan hari ini`;
  } catch (error) {
    label.textContent = "Jadwal kosakata gagal dimuat.";
  }
}

async function loadVocabBoxes() {
  const list = $("daftarKotak");

  try {
    const data = await apiGet(`/api/students/${student.id}/vocab-boxes`);
    list.replaceChildren(
      ...(data.boxes || []).map(({ box, count }) => {
        const item = createEl("li");
        item.append(
          createEl("strong", null, `${count} kata`),
          createEl("span", "teks-kecil", `Kotak ${box}`)
        );
        return item;
      })
    );
    list.hidden = !list.children.length;
  } catch (error) {
    // Kotak tetap tersembunyi kalau datanya gagal dimuat
  }
}

// ─── Muat beranda ─────────────────────────────────────────────────────────────
async function loadDashboard() {
  // Tanpa token atau data pengguna, sesi tidak lengkap: kembali ke /login
  if (!token) return;
  if (!student.id) {
    redirectToLogin();
    return;
  }

  loadProfile();
  loadVocab();
  loadVocabBoxes();

  try {
    const [resultsData, treeData] = await Promise.all([
      apiGet(`/api/quiz-results/student/${student.id}`),
      apiGet("/api/recommendations/tree"),
    ]);

    const results = resultsData.results || [];

    if (!results.length) {
      renderGreeting(false);
      $("kartuKosong").hidden = false;
      return;
    }

    const latest = results[0];
    const zone = findZone(treeData.tree || {}, latest.score);

    renderGreeting(true);
    renderScoreCard(latest, results, zone);
    renderRecommendation(latest.recommendation);
    $("barisAtas").hidden = false;

    $("kartuAspek").hidden = !renderSkills(latest, zone);

    loadRecommendedMaterial(latest._id);
    loadBadges(treeData.thresholds?.score?.achievement);
  } catch (error) {
    renderGreeting(false);
    showError(`Data belajar gagal dimuat: ${error.message}`);
  }
}

loadDashboard();
