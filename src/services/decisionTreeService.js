// Priority order: foundational skills first for remedial/practice
const SKILL_PRIORITY_REMEDIAL = ["vocabulary", "reading", "grammar", "speaking", "listening", "writing"];

const SCORE_THRESHOLDS = { remedial: 70, achievement: 85 };
const SKILL_THRESHOLDS = { remedial: 70, practice: 80 };

// ─── Leaf Recommendation Templates ───────────────────────────────────────────

const LEAF = {
  remedial: {
    grammar: {
      type: "remedial", category: "grammar", recommended_material_type: "remedial",
      title: "Remedial Grammar",
      message: "Nilai grammar kamu masih di bawah standar. Pelajari kembali tata bahasa dasar: tenses, subject-verb agreement, dan struktur kalimat sederhana.",
    },
    vocabulary: {
      type: "remedial", category: "vocabulary", recommended_material_type: "remedial",
      title: "Remedial Vocabulary",
      message: "Penguasaan kosakata kamu perlu ditingkatkan. Ulangi materi kosakata dasar dan pelajari kata-kata yang sering digunakan dalam konteks sehari-hari.",
    },
    reading: {
      type: "remedial", category: "reading", recommended_material_type: "remedial",
      title: "Remedial Reading Comprehension",
      message: "Kemampuan membaca dan memahami teks masih perlu ditingkatkan. Pelajari strategi dasar: skimming, scanning, dan menemukan ide pokok.",
    },
    listening: {
      type: "remedial", category: "listening", recommended_material_type: "remedial",
      title: "Remedial Listening",
      message: "Kemampuan menyimak kamu perlu ditingkatkan. Mulailah dengan mendengarkan percakapan sederhana dan latih pemahaman kata kunci.",
    },
    writing: {
      type: "remedial", category: "writing", recommended_material_type: "remedial",
      title: "Remedial Writing",
      message: "Kemampuan menulis kamu perlu ditingkatkan. Pelajari kembali cara menyusun kalimat efektif dan paragraf yang kohesif.",
    },
    speaking: {
      type: "remedial", category: "speaking", recommended_material_type: "remedial",
      title: "Remedial Speaking",
      message: "Kemampuan berbicara kamu perlu ditingkatkan. Latih pengucapan dasar dan pola kalimat percakapan sederhana.",
    },
    general: {
      type: "remedial", category: null, recommended_material_type: "remedial",
      title: "Ulangi Materi Dasar",
      message: "Nilai keseluruhan kamu masih di bawah standar. Ulangi seluruh materi dasar sebelum melanjutkan ke topik berikutnya.",
    },
  },

  practice: {
    grammar: {
      type: "practice", category: "grammar", recommended_material_type: "basic",
      title: "Latihan Grammar",
      message: "Pemahaman grammar kamu sudah cukup, namun perlu lebih banyak latihan. Fokus pada penggunaan tenses yang tepat dan pola kalimat lebih kompleks.",
    },
    vocabulary: {
      type: "practice", category: "vocabulary", recommended_material_type: "basic",
      title: "Latihan Vocabulary",
      message: "Kosakata kamu perlu diperluas. Pelajari kata-kata baru dalam konteks kalimat dan latih penggunaannya secara aktif.",
    },
    reading: {
      type: "practice", category: "reading", recommended_material_type: "basic",
      title: "Latihan Reading",
      message: "Kemampuan membaca kamu perlu diasah. Latih pemahaman teks berbagai jenis dan tingkatkan kemampuan menganalisis isi bacaan.",
    },
    listening: {
      type: "practice", category: "listening", recommended_material_type: "basic",
      title: "Latihan Listening",
      message: "Kemampuan menyimak kamu perlu dilatih. Dengarkan berbagai percakapan dan latih kemampuan menangkap detail informasi.",
    },
    writing: {
      type: "practice", category: "writing", recommended_material_type: "basic",
      title: "Latihan Writing",
      message: "Kemampuan menulis kamu perlu dilatih. Tulis paragraf atau teks pendek secara rutin untuk meningkatkan kelancaran ekspresi.",
    },
    speaking: {
      type: "practice", category: "speaking", recommended_material_type: "basic",
      title: "Latihan Speaking",
      message: "Kemampuan berbicara kamu perlu lebih banyak latihan. Praktikkan percakapan sehari-hari untuk meningkatkan kelancaran dan kepercayaan diri.",
    },
    general: {
      type: "practice", category: null, recommended_material_type: "basic",
      title: "Latihan Tambahan Menyeluruh",
      message: "Nilai kamu sudah cukup baik. Lakukan latihan tambahan secara merata untuk meningkatkan kemampuan di semua aspek.",
    },
  },
};

// ─── Decision Tree Structure (for visualization) ─────────────────────────────

const buildZoneChildren = (zone, skillPriority, skillThreshold) =>
  [
    ...skillPriority.map((skill) => ({
      id: `${zone}_${skill}`,
      label: LEAF[zone][skill].title,
      type: "leaf",
      trigger: `${skill} < ${skillThreshold}`,
      skillKey: skill,
      recommendation: LEAF[zone][skill],
    })),
    {
      id: `${zone}_general`,
      label: LEAF[zone].general.title,
      type: "leaf",
      trigger: "fallback",
      skillKey: null,
      recommendation: LEAF[zone].general,
    },
  ];

const DECISION_TREE = {
  id: "root",
  label: "Evaluasi Nilai Keseluruhan",
  type: "decision",
  condition: "score",
  description: "Nilai akhir quiz siswa menentukan zona rekomendasi",
  children: [
    {
      id: "zone_remedial",
      label: "Zona Remedial",
      type: "decision",
      scoreRange: [0, SCORE_THRESHOLDS.remedial - 1],
      rangeLabel: `score < ${SCORE_THRESHOLDS.remedial}`,
      condition: "primary_weak_skill",
      skillThreshold: SKILL_THRESHOLDS.remedial,
      description: "Identifikasi skill paling lemah berdasarkan prioritas: vocabulary → reading → grammar → speaking → listening → writing",
      children: buildZoneChildren("remedial", SKILL_PRIORITY_REMEDIAL, SKILL_THRESHOLDS.remedial),
    },
    {
      id: "zone_practice",
      label: "Zona Latihan",
      type: "decision",
      scoreRange: [SCORE_THRESHOLDS.remedial, 100],
      rangeLabel: `score ≥ ${SCORE_THRESHOLDS.remedial}`,
      condition: "primary_weak_skill",
      skillThreshold: SKILL_THRESHOLDS.practice,
      description: "Identifikasi skill paling lemah berdasarkan prioritas: vocabulary → reading → grammar → speaking → listening → writing",
      children: buildZoneChildren("practice", SKILL_PRIORITY_REMEDIAL, SKILL_THRESHOLDS.practice),
    },
  ],
};

// ─── Tree Traversal ───────────────────────────────────────────────────────────

const normalizeScores = ({ vocabularyScore, grammarScore, readingScore, speakingScore, listeningScore, writingScore }) => ({
  grammar: grammarScore,
  vocabulary: vocabularyScore,
  reading: readingScore,
  listening: listeningScore,
  writing: writingScore,
  speaking: speakingScore,
});

// Skills without questions in the quiz have a null score and are skipped, not treated as weak
const isBelow = (value, threshold) => value != null && value < threshold;

const getWeakSkills = (skillMap, threshold) =>
  SKILL_PRIORITY_REMEDIAL.filter((skill) => isBelow(skillMap[skill], threshold));

const traverseTree = (node, score, skillMap) => {
  if (node.type === "leaf") return node.recommendation;

  if (node.condition === "score") {
    const zone = node.children.find(
      (c) => score >= c.scoreRange[0] && score <= c.scoreRange[1]
    );
    return zone ? traverseTree(zone, score, skillMap) : null;
  }

  if (node.condition === "primary_weak_skill") {
    const threshold = node.skillThreshold;
    const primarySkill = SKILL_PRIORITY_REMEDIAL.find((skill) => isBelow(skillMap[skill], threshold));
    const child = node.children.find((c) => c.skillKey === (primarySkill ?? null));
    // fall through to general if no match
    return child
      ? traverseTree(child, score, skillMap)
      : traverseTree(node.children[node.children.length - 1], score, skillMap);
  }

  return null;
};

// ─── Public API ───────────────────────────────────────────────────────────────

const getDecisionTreeRecommendation = ({
  score,
  vocabularyScore = null,
  grammarScore = null,
  readingScore = null,
  speakingScore = null,
  listeningScore = null,
  writingScore = null,
}) => {
  const skillMap = normalizeScores({ vocabularyScore, grammarScore, readingScore, speakingScore, listeningScore, writingScore });

  const zoneNode = DECISION_TREE.children.find(
    (c) => score >= c.scoreRange[0] && score <= c.scoreRange[1]
  );
  const skillThreshold = zoneNode ? zoneNode.skillThreshold : SKILL_THRESHOLDS.remedial;
  const weakSkills = getWeakSkills(skillMap, skillThreshold);

  const recommendation = traverseTree(DECISION_TREE, score, skillMap);
  const isHighAchiever = score >= SCORE_THRESHOLDS.achievement;

  const finalRecommendation = isHighAchiever
    ? {
        type: "practice",
        category: null,
        recommended_material_type: "basic",
        title: "Nilai Luar Biasa!",
        message: "Kerja luar biasa! Kamu menguasai materi ini dengan sangat baik. Lanjutkan ke materi/kuis berikutnya di level yang sama dan kamu mendapatkan lencana prestasi spesial.",
      }
    : recommendation;

  return {
    ...finalRecommendation,
    weak_skills: weakSkills,
    is_high_achiever: isHighAchiever,
  };
};

const calculateSkillScores = (answers) => {
  const skills = {
    vocabulary: { correct: 0, total: 0 },
    grammar: { correct: 0, total: 0 },
    reading: { correct: 0, total: 0 },
    speaking: { correct: 0, total: 0 },
    listening: { correct: 0, total: 0 },
    writing: { correct: 0, total: 0 },
  };

  answers.forEach((answer) => {
    const skill = answer.skill_focus;
    if (!skills[skill]) return;
    skills[skill].total += 1;
    if (answer.is_correct) skills[skill].correct += 1;
  });

  const result = {};
  Object.keys(skills).forEach((skill) => {
    const { correct, total } = skills[skill];
    // null = skill not tested in this quiz (kept as a key so callers can still read it)
    result[`${skill}Score`] = total > 0 ? Math.round((correct / total) * 100) : null;
  });

  return result;
};

const getDecisionTreeStructure = () => DECISION_TREE;

const getSkillThresholds = () => SKILL_THRESHOLDS;

const getScoreThresholds = () => SCORE_THRESHOLDS;

module.exports = {
  getDecisionTreeRecommendation,
  calculateSkillScores,
  getDecisionTreeStructure,
  getSkillThresholds,
  getScoreThresholds,
};
