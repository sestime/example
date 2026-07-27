/* ==========================================================================
   UChicago Medicine — M&A Strategy Console
   Vanilla JS. No frameworks, no build step, no backend — everything is
   held in memory + localStorage so the file can be opened directly in a
   browser.
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------------
   * 1. STATIC REFERENCE DATA
   * ------------------------------------------------------------------ */

  // The 8 recurring M&A failure archetypes, shown on the Strategic Map.
  const ARCHETYPES = [
    {
      title: "Liability Underwriting Error",
      desc: "Hidden liabilities — malpractice tail, pension obligations, regulatory exposure — are underwritten too optimistically and surface post-close.",
    },
    {
      title: "Perpetuity Error",
      desc: "The model assumes today's margins and volumes persist forever, ignoring reversion to the mean once a terminal value is applied.",
    },
    {
      title: "Peak Extrapolation",
      desc: "The deal is priced off a cyclical peak — elective volume boom, favorable reimbursement rates — then projected forward as the new normal.",
    },
    {
      title: "Structure Unchanged",
      desc: "Assumes the post-merger payer mix, referral patterns, and competitive structure stay identical to the pre-merger environment.",
    },
    {
      title: "Policy Bet",
      desc: "The thesis is quietly a wager on a specific regulatory or reimbursement outcome (a CMS rule, a subsidy) that may never materialize.",
    },
    {
      title: "Substitution Blindness",
      desc: "Misses that patients and services can be substituted — telehealth, urgent care, retail clinics — eroding the target's moat.",
    },
    {
      title: "Capability Illusion",
      desc: "The target's clinical or technical capability looks stronger than it is: it's tacit, physician-dependent, and doesn't survive integration.",
    },
    {
      title: "Closing Risk",
      desc: "Value is destroyed in the mechanics of closing and integrating — culture clash, EHR conversion, staff attrition, approval delays.",
    },
  ];

  // The 4 Basic Questions. `prompt` is a function of the editable strategic
  // context so the copy stays accurate as the user edits it.
  const BASIC_QUESTIONS = [
    {
      id: "coreCompetency",
      name: "Core Competency",
      prompt: (ctx) => `Does this target enhance our specific advantage of ${ctx.advantage}?`,
    },
    {
      id: "competition",
      name: "Competition",
      prompt: (ctx) => `Does this counter our primary competitors — ${ctx.competitors.join(", ")}?`,
    },
    {
      id: "data",
      name: "Fascinating Data",
      prompt: () => "Do the data anomalies (utilization, referral leakage, outcomes variance) support this move?",
    },
    {
      id: "patterns",
      name: "Patterns",
      prompt: () => "Are we buying at the right point in the healthcare consolidation cycle?",
    },
  ];

  // The 6 PESTLE dimensions, framed as macro *friction* (0 = negligible, 10 = severe).
  const PESTLE_DIMENSIONS = [
    { id: "political", name: "Political", prompt: () => "CMS reimbursement policy shifts & legislative risk." },
    { id: "economic", name: "Economic", prompt: () => "Capital costs, interest rates, and payer-mix margin pressure." },
    { id: "social", name: "Social", prompt: () => "Demographic shifts and rising patient consumerism / health equity expectations." },
    { id: "technological", name: "Technological", prompt: () => "AI diagnostics, EHR interoperability, and digital-health disruption." },
    { id: "legal", name: "Legal", prompt: () => "Antitrust/HSR review, Stark & Anti-Kickback exposure, malpractice risk." },
    { id: "environmental", name: "Environmental", prompt: () => "Facility climate resilience and ESG / community-benefit requirements." },
  ];

  const STORAGE_KEYS = {
    context: "ucm_ma_context",
    portfolio: "ucm_ma_portfolio",
  };

  const VERDICT_THRESHOLDS = { proceed: 75, review: 50 };

  /* ------------------------------------------------------------------
   * 2. APPLICATION STATE
   * ------------------------------------------------------------------ */

  const state = {
    context: loadContext(),
    current: {
      targetName: "",
      price: null,
      basic: { coreCompetency: 5, competition: 5, data: 5, patterns: 5 },
      pestle: { political: 5, economic: 5, social: 5, technological: 5, legal: 5, environmental: 5 },
      premortem: { reasons: [], confidence: 5 },
    },
  };

  function loadContext() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.context);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      /* corrupted storage — fall through to defaults */
    }
    return {
      advantage: "cutting-edge, subspecialized patient care and clinical innovation",
      competitors: ["Northwestern Medicine", "Rush University System for Health", "Advocate Health"],
    };
  }

  function saveContext() {
    localStorage.setItem(STORAGE_KEYS.context, JSON.stringify(state.context));
  }

  function loadPortfolio() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.portfolio);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function savePortfolio(deals) {
    localStorage.setItem(STORAGE_KEYS.portfolio, JSON.stringify(deals));
  }

  /* ------------------------------------------------------------------
   * 3. TAB NAVIGATION
   * ------------------------------------------------------------------ */

  function initTabs() {
    const buttons = document.querySelectorAll(".tab-btn");
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.target));
    });
  }

  function switchView(targetId) {
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.getElementById(targetId).classList.add("active");
    document.querySelector(`.tab-btn[data-target="${targetId}"]`).classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ------------------------------------------------------------------
   * 4. SLIDER BUILDER (shared by Evaluation Engine & Pre-Mortem)
   * ------------------------------------------------------------------ */

  // Builds one slider block and wires its live value + fill percentage.
  // `onChange(value)` is called on every input event.
  function buildSlider(container, { id, name, promptText, value, onChange }) {
    const block = document.createElement("div");
    block.className = "slider-block";
    block.innerHTML = `
      <div class="slider-label-row">
        <div>
          <div class="name">${name}</div>
          <div class="prompt">${promptText}</div>
        </div>
        <div class="slider-value" id="${id}Value">${value}</div>
      </div>
      <input type="range" min="0" max="10" step="1" value="${value}" id="${id}Range" />
      <div class="slider-scale"><span>0</span><span>5</span><span>10</span></div>
    `;
    container.appendChild(block);

    const range = block.querySelector(`#${id}Range`);
    const valueLabel = block.querySelector(`#${id}Value`);

    const setFill = (v) => {
      range.style.setProperty("--fill", `${(v / 10) * 100}%`);
    };
    setFill(value);

    range.addEventListener("input", (e) => {
      const v = Number(e.target.value);
      valueLabel.textContent = v;
      setFill(v);
      onChange(v);
    });
  }

  function renderBasicQuestionSliders() {
    const container = document.getElementById("basicQuestions");
    container.innerHTML = "";
    BASIC_QUESTIONS.forEach((q) => {
      buildSlider(container, {
        id: `basic_${q.id}`,
        name: q.name,
        promptText: q.prompt(state.context),
        value: state.current.basic[q.id],
        onChange: (v) => (state.current.basic[q.id] = v),
      });
    });
  }

  function renderPestleSliders() {
    const container = document.getElementById("pestleSliders");
    container.innerHTML = "";
    PESTLE_DIMENSIONS.forEach((d) => {
      buildSlider(container, {
        id: `pestle_${d.id}`,
        name: d.name,
        promptText: d.prompt(),
        value: state.current.pestle[d.id],
        onChange: (v) => (state.current.pestle[d.id] = v),
      });
    });
  }

  function renderConfidenceSlider() {
    const container = document.getElementById("confidenceSlider");
    container.innerHTML = "";
    buildSlider(container, {
      id: "confidence",
      name: "Mitigation Confidence",
      promptText: "How confident are we, today, that these specific risks can be managed?",
      value: state.current.premortem.confidence,
      onChange: (v) => (state.current.premortem.confidence = v),
    });
  }

  /* ------------------------------------------------------------------
   * 5. STRATEGIC MAP: context editor, archetype grid, portfolio
   * ------------------------------------------------------------------ */

  function initContextEditor() {
    const advInput = document.getElementById("ctxAdvantage");
    const compInput = document.getElementById("ctxCompetitors");
    advInput.value = state.context.advantage;
    compInput.value = state.context.competitors.join(", ");

    advInput.addEventListener("input", () => {
      state.context.advantage = advInput.value || "cutting-edge patient care";
      saveContext();
      renderBasicQuestionSliders();
    });

    compInput.addEventListener("input", () => {
      state.context.competitors = compInput.value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (state.context.competitors.length === 0) state.context.competitors = ["regional health systems"];
      saveContext();
      renderBasicQuestionSliders();
    });
  }

  function renderArchetypeGrid() {
    const grid = document.getElementById("archetypeGrid");
    grid.innerHTML = ARCHETYPES.map(
      (a, i) => `
      <div class="archetype-card">
        <div class="archetype-index">${i + 1}</div>
        <h3>${a.title}</h3>
        <p>${a.desc}</p>
      </div>`
    ).join("");
  }

  function verdictColorVar(verdict) {
    if (verdict === "Proceed") return "var(--status-good)";
    if (verdict === "Review") return "var(--status-warning)";
    return "var(--status-critical)";
  }

  function renderPortfolio() {
    const grid = document.getElementById("portfolioGrid");
    const deals = loadPortfolio();

    if (deals.length === 0) {
      grid.innerHTML = `<div class="empty-state">No deals evaluated yet. Complete the Evaluation Engine and Pre-Mortem Simulator to score a target.</div>`;
      return;
    }

    grid.innerHTML = deals
      .slice()
      .reverse()
      .map(
        (d) => `
        <div class="deal-card" style="--verdict-color:${verdictColorVar(d.verdict)}" data-id="${d.id}">
          <h3>${escapeHtml(d.targetName)}</h3>
          <div class="deal-price">${formatPrice(d.price)} &middot; ${new Date(d.date).toLocaleDateString()}</div>
          <div class="deal-score-row">
            <div class="deal-score">${d.score}</div>
            <div class="verdict-pill" style="--verdict-color:${verdictColorVar(d.verdict)}">${d.verdict}</div>
          </div>
        </div>`
      )
      .join("");
  }

  function initPortfolioControls() {
    document.getElementById("clearPortfolioBtn").addEventListener("click", () => {
      if (confirm("Clear all saved deals from the portfolio map? This cannot be undone.")) {
        savePortfolio([]);
        renderPortfolio();
      }
    });
  }

  /* ------------------------------------------------------------------
   * 6. PRE-MORTEM: reason parsing + validation
   * ------------------------------------------------------------------ */

  const ARCHETYPE_KEYWORDS = {
    "Capability Illusion": ["capability illusion", "physician", "surgeon", "tacit", "key staff", "talent"],
    "Substitution Blindness": ["substitution", "telehealth", "urgent care", "retail clinic", "virtual care"],
  };

  function parseReasons(text) {
    return text
      .split("\n")
      .map((line) => line.replace(/^\s*\d+[.)]\s*/, "").trim())
      .filter(Boolean);
  }

  function initPremortemForm() {
    const textarea = document.getElementById("premortemReasons");
    const counterText = document.getElementById("reasonCounterText");
    const matchText = document.getElementById("archetypeMatchText");
    const continueBtn = document.getElementById("toReportBtn");

    const evaluate = () => {
      const reasons = parseReasons(textarea.value);
      state.current.premortem.reasons = reasons;

      counterText.textContent = `${reasons.length} of 3 reasons entered`;
      counterText.className = reasons.length >= 3 ? "count-ok" : "count-bad";

      const lowerAll = textarea.value.toLowerCase();
      const matched = Object.keys(ARCHETYPE_KEYWORDS).filter((archetype) =>
        ARCHETYPE_KEYWORDS[archetype].some((kw) => lowerAll.includes(kw))
      );
      matchText.textContent = matched.length ? `Touches on: ${matched.join(", ")}` : "";

      continueBtn.disabled = reasons.length < 3;
    };

    textarea.addEventListener("input", evaluate);
    evaluate();

    document.getElementById("backToEvalBtn").addEventListener("click", () => switchView("view-eval"));
    document.getElementById("toPremortemBtn").addEventListener("click", () => switchView("view-premortem"));
    continueBtn.addEventListener("click", () => {
      renderReport();
      switchView("view-report");
    });
  }

  /* ------------------------------------------------------------------
   * 7. DEAL VIABILITY SCORE
   * ------------------------------------------------------------------ */

  function average(values) {
    return values.reduce((a, b) => a + b, 0) / values.length;
  }

  // Weighted 0-100 score:
  //   40% Strategic Fit  (avg of the 4 Basic Questions, 0-10, higher = better)
  //   30% Macro Resilience (inverse of avg PESTLE friction, 0-10, higher = better)
  //   30% Pre-Mortem Confidence (0-10, higher = better)
  // A shortfall below 3 pre-mortem reasons is penalized directly, since the
  // exercise is meaningless without genuine friction surfaced.
  function calculateDealScore(current) {
    const basicValues = BASIC_QUESTIONS.map((q) => current.basic[q.id]);
    const pestleValues = PESTLE_DIMENSIONS.map((d) => current.pestle[d.id]);

    const strategicFit = average(basicValues); // 0-10
    const avgFriction = average(pestleValues); // 0-10 (higher = worse)
    const macroResilience = 10 - avgFriction; // 0-10 (higher = better)
    const confidence = current.premortem.confidence; // 0-10

    const weighted = strategicFit * 0.4 + macroResilience * 0.3 + confidence * 0.3; // 0-10
    const reasonsShortfall = Math.max(0, 3 - current.premortem.reasons.length);
    const penalty = reasonsShortfall * 5; // up to 15 points off a 100 scale

    const rawScore = weighted * 10 - penalty;
    const score = Math.round(Math.max(0, Math.min(100, rawScore)));

    let verdict = "Reject";
    if (score >= VERDICT_THRESHOLDS.proceed) verdict = "Proceed";
    else if (score >= VERDICT_THRESHOLDS.review) verdict = "Review";

    return { score, verdict, strategicFit, avgFriction, macroResilience, confidence, penalty, reasonsShortfall };
  }

  /* ------------------------------------------------------------------
   * 8. MINI BAR CHARTS
   * ------------------------------------------------------------------ */

  // Banded status color for a 0-10 value. `invert=true` means a HIGH value
  // is good (e.g. confidence); default is a HIGH value is bad (risk/friction).
  function bandColor(value, invert) {
    const v = invert ? 10 - value : value;
    if (v <= 3) return "var(--status-good)";
    if (v <= 5) return "var(--status-warning)";
    if (v <= 7) return "var(--status-serious)";
    return "var(--status-critical)";
  }

  function renderBarChart(containerId, rows) {
    const container = document.getElementById(containerId);
    container.innerHTML = rows
      .map(
        (r) => `
        <div class="bar-row">
          <div class="bar-label">${r.label}</div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${(r.value / 10) * 100}%; background:${r.color};"></div>
          </div>
          <div class="bar-value">${r.value.toFixed(1)}/10</div>
        </div>`
      )
      .join("");
  }

  /* ------------------------------------------------------------------
   * 9. EXECUTIVE SYNTHESIS REPORT
   * ------------------------------------------------------------------ */

  function formatPrice(price) {
    if (price === null || price === undefined || price === "") return "Not specified";
    return `$${Number(price).toLocaleString()}M`;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function renderReport() {
    // Pull latest free-text fields into state.
    state.current.targetName = document.getElementById("targetName").value.trim() || "Unnamed Target";
    state.current.price = document.getElementById("targetPrice").value || null;

    const result = calculateDealScore(state.current);

    // Validation banner (non-blocking, informational).
    const banner = document.getElementById("validationBanner");
    if (result.reasonsShortfall > 0) {
      banner.innerHTML = `<div class="validation-banner">Only ${state.current.premortem.reasons.length} pre-mortem reason(s) were entered — the score below has been penalized ${result.penalty} points. Return to the Pre-Mortem Simulator to strengthen the analysis.</div>`;
    } else {
      banner.innerHTML = "";
    }

    document.getElementById("reportTargetName").textContent = state.current.targetName;
    document.getElementById("reportGeneratedDate").textContent = `Generated ${new Date().toLocaleString()}`;
    document.getElementById("reportScore").innerHTML = `${result.score}<span>/100</span>`;

    const verdictEl = document.getElementById("reportVerdict");
    verdictEl.textContent = result.verdict;
    verdictEl.style.setProperty("--verdict-color", verdictColorVar(result.verdict));

    document.getElementById("metaTarget").textContent = state.current.targetName;
    document.getElementById("metaPrice").textContent = formatPrice(state.current.price);
    document.getElementById("metaScore").textContent = `${result.score} / 100 — ${result.verdict}`;

    // Basic questions bar chart — sequential blue (strength, higher = better).
    renderBarChart(
      "chartBasic",
      BASIC_QUESTIONS.map((q) => ({
        label: q.name,
        value: state.current.basic[q.id],
        color: "var(--accent-blue)",
      }))
    );

    // PESTLE bar chart — status-banded (higher friction = worse).
    renderBarChart(
      "chartPestle",
      PESTLE_DIMENSIONS.map((d) => ({
        label: d.name,
        value: state.current.pestle[d.id],
        color: bandColor(state.current.pestle[d.id], false),
      }))
    );

    // Confidence bar — status-banded, inverted (higher confidence = better).
    renderBarChart("chartConfidence", [
      {
        label: "Mitigation Confidence",
        value: state.current.premortem.confidence,
        color: bandColor(state.current.premortem.confidence, true),
      },
    ]);

    // Pre-mortem reasons list.
    const reasonList = document.getElementById("reportReasonList");
    reasonList.innerHTML = state.current.premortem.reasons.map((r) => `<li>${escapeHtml(r)}</li>`).join("") || "<li>No reasons recorded.</li>";

    // Stash the latest computed result for the Save button.
    state.current._lastResult = result;
  }

  function initReportControls() {
    document.getElementById("saveToPortfolioBtn").addEventListener("click", () => {
      const result = state.current._lastResult || calculateDealScore(state.current);
      const deals = loadPortfolio();
      deals.push({
        id: `deal_${Date.now()}`,
        targetName: state.current.targetName,
        price: state.current.price,
        score: result.score,
        verdict: result.verdict,
        date: new Date().toISOString(),
      });
      savePortfolio(deals);
      renderPortfolio();
      switchView("view-map");
    });

    document.getElementById("printReportBtn").addEventListener("click", () => window.print());

    document.getElementById("newEvaluationBtn").addEventListener("click", () => {
      if (!confirm("Start a new evaluation? Current, unsaved inputs will be reset.")) return;
      resetCurrentEvaluation();
      switchView("view-eval");
    });
  }

  function resetCurrentEvaluation() {
    state.current = {
      targetName: "",
      price: null,
      basic: { coreCompetency: 5, competition: 5, data: 5, patterns: 5 },
      pestle: { political: 5, economic: 5, social: 5, technological: 5, legal: 5, environmental: 5 },
      premortem: { reasons: [], confidence: 5 },
    };
    document.getElementById("targetName").value = "";
    document.getElementById("targetPrice").value = "";
    document.getElementById("premortemReasons").value = "";
    renderBasicQuestionSliders();
    renderPestleSliders();
    renderConfidenceSlider();
    document.getElementById("toReportBtn").disabled = true;
    document.getElementById("reasonCounterText").textContent = "0 of 3 reasons entered";
  }

  /* ------------------------------------------------------------------
   * 10. INIT
   * ------------------------------------------------------------------ */

  function init() {
    initTabs();
    initContextEditor();
    renderArchetypeGrid();
    renderPortfolio();
    initPortfolioControls();
    renderBasicQuestionSliders();
    renderPestleSliders();
    renderConfidenceSlider();
    initPremortemForm();
    initReportControls();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
