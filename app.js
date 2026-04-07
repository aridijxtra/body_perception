/**
 * FEEL WHAT FOOD DOES — app.js
 * Single-page app, no backend, no framework.
 * All data stored in localStorage.
 *
 * Key objects:
 *   profile       → { healthScore, awarenessScore }
 *   dailyLogs     → array of { date, food, energy, mood, body }
 */

const App = (() => {

  // ── Constants ─────────────────────────────────────────────────────────────

  const MICRO_INTERVENTIONS = [
    "Pause for 10 seconds. Close your eyes and feel your body right now.",
    "Recall how you felt after the last time you ate something nourishing.",
    "Imagine your body two hours from now. What does it need today?",
    "Take three slow breaths and notice where your body holds tension.",
    "What one small food choice today would your body thank you for tomorrow?",
    "Notice your hunger — is it in your stomach, or is it somewhere else?",
    "Eating slower gives your brain time to hear your body. Try it at your next meal.",
    "Your body keeps score. What story has it been telling you lately?"
  ];

  // Food keywords mapped to insights (rule-based, no AI needed)
  const FOOD_INSIGHTS = [
    {
      keywords: ["sugar", "sweets", "candy", "chocolate", "soda", "cola", "juice", "cake", "biscuit", "cookie"],
      message: "You mentioned something sweet. Notice your energy over the next 1–2 hours — sugar often gives a quick lift followed by a dip."
    },
    {
      keywords: ["coffee", "espresso", "latte", "tea", "caffeine"],
      message: "Caffeine can mask genuine fatigue. Notice what your body feels like underneath the boost."
    },
    {
      keywords: ["vegetables", "salad", "broccoli", "spinach", "kale", "carrot", "greens", "fruit"],
      message: "Nourishing choice. Plant foods tend to support steadier energy. Notice how your body feels in a few hours."
    },
    {
      keywords: ["pizza", "burger", "fries", "chips", "fast food", "fried", "takeaway", "takeout"],
      message: "Heavy or processed meals can make the body work harder. Notice any heaviness, fogginess, or sluggishness later."
    },
    {
      keywords: ["pasta", "bread", "rice", "noodles", "cereal", "oats"],
      message: "Carbs affect blood sugar differently based on portion and pairing. Did you eat them with protein or fibre? That changes everything."
    }
  ];

  // ── State ─────────────────────────────────────────────────────────────────

  let state = {
    step1: {},   // { sugar, processed, vegetables }
    step2: {},   // { q1, q2, q3, q4 }
    step3: {},   // { a1, a2, a3 }
  };

  // ── Init ──────────────────────────────────────────────────────────────────

  function init() {
    // Wire up radio and likert buttons via delegation
    document.querySelectorAll('.radio-group').forEach(group => {
      group.addEventListener('click', e => {
        const btn = e.target.closest('.radio-btn');
        if (!btn) return;
        group.querySelectorAll('.radio-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
      });
    });

    document.querySelectorAll('.likert-row').forEach(row => {
      row.addEventListener('click', e => {
        const btn = e.target.closest('.likert-btn');
        if (!btn) return;
        row.querySelectorAll('.likert-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
      });
    });

    // Show "continue" link if user has a saved profile
    const profile = loadProfile();
    if (profile) {
      document.getElementById('js-already-started').style.display = 'block';
    }
  }

  // ── Navigation ────────────────────────────────────────────────────────────

  function goTo(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const target = document.getElementById(screenId);
    if (target) target.classList.add('active');

    // Screen-specific init
    if (screenId === 'screen-dashboard') renderDashboard();
    if (screenId === 'screen-progress') renderProgress();
  }

  // ── Step 1: Food Intake ───────────────────────────────────────────────────

  function saveStep1() {
    const sugar      = getRadioValue('sugar');
    const processed  = getRadioValue('processed');
    const vegetables = getRadioValue('vegetables');
    const err = document.getElementById('step1-error');

    if (sugar === null || processed === null || vegetables === null) {
      err.textContent = 'Please answer all questions to continue.';
      return;
    }
    err.textContent = '';
    state.step1 = { sugar, processed, vegetables };
    goTo('screen-step2');
  }

  // ── Step 2: Knowledge ─────────────────────────────────────────────────────

  function saveStep2() {
    const q1 = getRadioValue('q1');
    const q2 = getRadioValue('q2');
    const q3 = getRadioValue('q3');
    const q4 = getRadioValue('q4');
    const err = document.getElementById('step2-error');

    if (q1 === null || q2 === null || q3 === null || q4 === null) {
      err.textContent = 'Please answer all questions to continue.';
      return;
    }
    err.textContent = '';
    state.step2 = { q1, q2, q3, q4 };
    goTo('screen-step3');
  }

  // ── Step 3: Awareness → compute scores → save ────────────────────────────

  function saveStep3() {
    const a1 = getLikertValue('a1');
    const a2 = getLikertValue('a2');
    const a3 = getLikertValue('a3');
    const err = document.getElementById('step3-error');

    if (a1 === null || a2 === null || a3 === null) {
      err.textContent = 'Please rate all three statements to continue.';
      return;
    }
    err.textContent = '';
    state.step3 = { a1, a2, a3 };

    const healthScore    = computeHealthScore();
    const awarenessScore = computeAwarenessScore();

    saveProfile({ healthScore, awarenessScore });
    goTo('screen-dashboard');
  }

  // ── Scores ────────────────────────────────────────────────────────────────

  /**
   * Health score (0–100):
   *   Low sugar   → good  (0 = daily = −20, 3 = almost never = +0 raw penalty)
   *   Low process → good
   *   High vegs   → good
   *   Knowledge   → bonus
   */
  function computeHealthScore() {
    const { sugar, processed, vegetables } = state.step1;
    const { q1, q2, q3, q4 } = state.step2;

    // Diet sub-score (0–60)
    // sugar/processed: 0 (best) to 3 (worst) — invert
    const dietRaw = ((3 - sugar) + (3 - processed) + vegetables); // 0–9
    const dietScore = (dietRaw / 9) * 60;

    // Knowledge sub-score (0–40)
    const knowledgeRaw = q1 + q2 + q3 + q4; // 0–4
    const knowledgeScore = (knowledgeRaw / 4) * 40;

    return Math.round(dietScore + knowledgeScore);
  }

  /**
   * Awareness score (0–100): average of 3 likert answers (1–5) mapped to 0–100
   */
  function computeAwarenessScore() {
    const { a1, a2, a3 } = state.step3;
    const avg = (a1 + a2 + a3) / 3; // 1–5
    return Math.round(((avg - 1) / 4) * 100);
  }

  // ── Daily Check-In ────────────────────────────────────────────────────────

  function saveCheckin() {
    const food   = document.getElementById('ci-food').value.trim();
    const energy = parseInt(document.getElementById('ci-energy').value, 10);
    const mood   = parseInt(document.getElementById('ci-mood').value, 10);
    const body   = document.getElementById('ci-body').value.trim();

    const logs = loadLogs();
    const entry = {
      date:   new Date().toISOString(),
      food,
      energy,
      mood,
      body
    };
    logs.push(entry);
    saveLogs(logs);

    // Detect insight
    const insight = detectInsight(food, energy);

    // Reset form
    document.getElementById('ci-food').value   = '';
    document.getElementById('ci-energy').value = 5;
    document.getElementById('ci-mood').value   = 5;
    document.getElementById('ci-body').value   = '';
    document.getElementById('ci-energy-val').textContent = 5;
    document.getElementById('ci-mood-val').textContent   = 5;

    // Show micro-intervention modal (with insight prepended if any)
    const micro     = MICRO_INTERVENTIONS[Math.floor(Math.random() * MICRO_INTERVENTIONS.length)];
    const modalText = insight ? insight + '\n\n— ' + micro : micro;
    showModal(modalText);
  }

  /**
   * Rule-based pattern detection:
   * Match food description against keyword lists → return insight string or null.
   * Also triggers low-energy reflection.
   */
  function detectInsight(food, energy) {
    const lower = food.toLowerCase();

    for (const rule of FOOD_INSIGHTS) {
      if (rule.keywords.some(kw => lower.includes(kw))) {
        return rule.message;
      }
    }

    if (energy < 5) {
      return "Your energy is low today. What did your body actually need?";
    }

    return null;
  }

  // ── Dashboard Render ──────────────────────────────────────────────────────

  function renderDashboard() {
    const profile = loadProfile();
    const logs    = loadLogs();

    if (!profile) return;

    const { healthScore, awarenessScore } = profile;

    // Scores
    document.getElementById('js-health-score').textContent = healthScore;
    document.getElementById('js-aware-score').textContent  = awarenessScore;

    // Animate rings
    animateRing('js-health-arc', healthScore);
    animateRing('js-aware-arc',  awarenessScore);

    // Message based on scores
    let msg = "Start noticing the patterns between food and how you feel.";
    if (awarenessScore >= 70) {
      msg = "You already have strong body awareness. Keep refining it with daily check-ins.";
    } else if (healthScore < 40) {
      msg = "Small changes compound. Even one more vegetable a day shifts your energy over weeks.";
    } else if (healthScore >= 70 && awarenessScore < 40) {
      msg = "You're eating well — now deepen the connection between food and how your body responds.";
    }
    document.getElementById('js-dash-message').textContent = msg;

    // Entry count
    const el = document.getElementById('js-entries-count');
    el.textContent = logs.length === 0
      ? 'No check-ins yet.'
      : `${logs.length} check-in${logs.length === 1 ? '' : 's'} recorded.`;
  }

  /**
   * Animate an SVG ring to a given percentage (0–100).
   * Ring circumference = 2π × 32 ≈ 201
   */
  function animateRing(id, score) {
    const arc   = document.getElementById(id);
    const circ  = 201;
    const offset = circ - (score / 100) * circ;
    // Use rAF so the transition fires after paint
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        arc.style.strokeDashoffset = offset;
      });
    });
  }

  // ── Progress Render ───────────────────────────────────────────────────────

  function renderProgress() {
    const logs = loadLogs();
    const list = document.getElementById('js-progress-list');
    list.innerHTML = '';

    if (logs.length === 0) {
      list.innerHTML = '<p class="progress-empty">No check-ins yet. Start your first one from the dashboard.</p>';
      document.getElementById('js-insight-block').style.display = 'none';
      return;
    }

    // Show entries newest-first
    [...logs].reverse().forEach(entry => {
      const d     = new Date(entry.date);
      const label = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      const time  = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

      const div = document.createElement('div');
      div.className = 'progress-entry';
      div.innerHTML = `
        <p class="entry-date">${label} · ${time}</p>
        ${entry.food ? `<p class="entry-food">"${escapeHTML(entry.food)}"</p>` : ''}
        <div class="entry-scores">
          <span class="entry-pill">⚡ Energy ${entry.energy}/10</span>
          <span class="entry-pill">☀️ Mood ${entry.mood}/10</span>
        </div>
        ${entry.body ? `<p style="font-size:.78rem;color:var(--text-muted);margin-top:.4rem">${escapeHTML(entry.body)}</p>` : ''}
      `;
      list.appendChild(div);
    });

    // Pattern insight across all entries
    const insightBlock = document.getElementById('js-insight-block');
    const patternText  = computePatternInsight(logs);
    if (patternText) {
      insightBlock.style.display = 'block';
      insightBlock.innerHTML = `<h3>Pattern noticed</h3><p>${patternText}</p>`;
    } else {
      insightBlock.style.display = 'none';
    }
  }

  /**
   * Simple pattern detection across multiple logs:
   * - If avg energy < 5 → suggest reflection
   * - If sugar/processed keywords appear often with low energy → note correlation
   * - If veggie keywords appear with high energy → positive reinforcement
   */
  function computePatternInsight(logs) {
    if (logs.length < 3) return null;

    const avgEnergy = logs.reduce((s, l) => s + l.energy, 0) / logs.length;
    const avgMood   = logs.reduce((s, l) => s + l.mood, 0)   / logs.length;

    const lowEnergyLogs = logs.filter(l => l.energy <= 4);
    const highEnergyLogs = logs.filter(l => l.energy >= 7);

    const sugarPattern = lowEnergyLogs.filter(l =>
      /sugar|sweets|candy|chocolate|soda|juice|cake|cookie/i.test(l.food)
    ).length;

    const vegPattern = highEnergyLogs.filter(l =>
      /vegetable|salad|broccoli|spinach|fruit|greens|carrot/i.test(l.food)
    ).length;

    if (sugarPattern >= 2) {
      return `Across your check-ins, sweet foods seem to coincide with lower energy days. This pattern is worth watching.`;
    }
    if (vegPattern >= 2) {
      return `Your higher-energy days often include vegetables or whole foods. Your body may be telling you something.`;
    }
    if (avgEnergy < 5) {
      return `Your average energy across check-ins is ${avgEnergy.toFixed(1)}/10. What patterns do you notice in what you eat on low-energy days?`;
    }
    if (avgMood >= 7 && avgEnergy >= 7) {
      return `Great signs — your average mood (${avgMood.toFixed(1)}) and energy (${avgEnergy.toFixed(1)}) are both strong. Notice what you're doing differently on those days.`;
    }

    return null;
  }

  // ── Modal ─────────────────────────────────────────────────────────────────

  function showModal(text) {
    // Replace newlines with <br> for display
    document.getElementById('js-modal-text').innerHTML = text.replace(/\n/g, '<br/>');
    document.getElementById('modal-overlay').style.display = 'flex';
  }

  function closeModal() {
    document.getElementById('modal-overlay').style.display = 'none';
    goTo('screen-dashboard');
  }

  // ── LocalStorage helpers ──────────────────────────────────────────────────

  function saveProfile(profile) {
    localStorage.setItem('fwfd_profile', JSON.stringify(profile));
  }
  function loadProfile() {
    try { return JSON.parse(localStorage.getItem('fwfd_profile')); }
    catch { return null; }
  }

  function saveLogs(logs) {
    localStorage.setItem('fwfd_logs', JSON.stringify(logs));
  }
  function loadLogs() {
    try { return JSON.parse(localStorage.getItem('fwfd_logs')) || []; }
    catch { return []; }
  }

  // ── UI helpers ────────────────────────────────────────────────────────────

  /** Get selected value from a radio-group by its data-name attribute */
  function getRadioValue(name) {
    const group = document.querySelector(`.radio-group[data-name="${name}"]`);
    if (!group) return null;
    const selected = group.querySelector('.radio-btn.selected');
    return selected ? parseInt(selected.dataset.value, 10) : null;
  }

  /** Get selected value from a likert-row by its data-name attribute */
  function getLikertValue(name) {
    const row = document.querySelector(`.likert-row[data-name="${name}"]`);
    if (!row) return null;
    const selected = row.querySelector('.likert-btn.selected');
    return selected ? parseInt(selected.dataset.value, 10) : null;
  }

  /** Escape HTML to prevent XSS when rendering user-entered text */
  function escapeHTML(str) {
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
              .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  // ── Public API ────────────────────────────────────────────────────────────

  return { init, goTo, saveStep1, saveStep2, saveStep3, saveCheckin, closeModal };

})();

// Boot
document.addEventListener('DOMContentLoaded', App.init);
