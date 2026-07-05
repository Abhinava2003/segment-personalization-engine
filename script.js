/* =====================================================================
   SEGMENT — Ecommerce Personalization Rules Engine
   100% vanilla JS. No frameworks. No backend.
   ===================================================================== */

/* ---------------- Sample event data ---------------- */
const SAMPLE_STREAM = [
  { "event": "view_product",      "product": "Nike Air Max" },
  { "event": "view_product",      "product": "Adidas Ultraboost" },
  { "event": "view_product",      "product": "New Balance 990" },
  { "event": "compare_products" },
  { "event": "compare_products" },
  { "event": "apply_coupon",      "code": "SAVE15" },
  { "event": "add_to_cart",       "product": "Adidas Ultraboost" },
  { "event": "remove_from_cart",  "product": "Adidas Ultraboost" }
];

const PRODUCT_POOL = [
  "Nike Air Max", "Adidas Ultraboost", "New Balance 990", "On Cloud 5",
  "Hoka Clifton", "Salomon XT-6", "Asics Gel-Kayano", "Puma Suede",
  "Reebok Club C", "Converse Chuck 70", "Vans Old Skool", "Birkenstock Boston"
];

/* ==========================================================
   SAMPLE CUSTOMER SESSIONS
========================================================== */

const SAMPLE_SESSIONS = {

browser: [

{ event:"view_product", product:"Nike Air Max" },
{ event:"view_product", product:"Adidas Ultraboost" },
{ event:"view_product", product:"Puma RS-X" }

],

comparer: [

{ event:"view_product", product:"Nike Air Max" },
{ event:"compare_products" },
{ event:"view_product", product:"Adidas Ultraboost" },
{ event:"compare_products" }

],

discount: [

{ event:"view_product", product:"Nike Air Max" },
{ event:"compare_products" },
{ event:"apply_coupon", code:"SAVE20" },
{ event:"add_to_cart", product:"Nike Air Max" },
{ event:"remove_from_cart", product:"Nike Air Max" }

],

abandoner: [

{ event:"view_product", product:"Sony Headphones" },
{ event:"add_to_cart", product:"Sony Headphones" },
{ event:"remove_from_cart", product:"Sony Headphones" }

],

loyal: [

{ event:"purchase", product:"MacBook Air" },
{ event:"purchase", product:"AirPods Pro" },
{ event:"purchase", product:"Magic Keyboard" }

]

};

/* ==========================================================
   GEMINI API
========================================================== */

const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY";

/* ---------------- DOM refs ---------------- */
const $ = id => document.getElementById(id);
const streamEl    = $('eventStream');
const eventListEl = $('eventList');
const eventCountEl = $('eventCount');
const exportBtn = $('exportBtn');

/* ---------------- State ---------------- */
let events = [];

/* ==========================================================
   RULES ENGINE
========================================================== */

const DEFAULT_RULES = {

    browserViews: 3,
    comparisons: 2,
    coupons: 1,
    purchases: 2

};

let rules = { ...DEFAULT_RULES };

function loadRules() {

    const saved = localStorage.getItem("segment-rules");

    if (saved) {

        rules = JSON.parse(saved);

    }

    $("ruleBrowserViews").value = rules.browserViews;
    $("ruleComparisons").value = rules.comparisons;
    $("ruleCoupons").value = rules.coupons;
    $("rulePurchases").value = rules.purchases;

}

function saveRules() {

    rules.browserViews = Number($("ruleBrowserViews").value);

    rules.comparisons = Number($("ruleComparisons").value);

    rules.coupons = Number($("ruleCoupons").value);

    rules.purchases = Number($("rulePurchases").value);

    localStorage.setItem(
        "segment-rules",
        JSON.stringify(rules)
    );

    renderStream();
    runAnalysis();

}

function resetRules() {

    rules = { ...DEFAULT_RULES };

    localStorage.removeItem("segment-rules");

    loadRules();

}

let chart = null;

/* ---------------- Theme toggle ---------------- */
const themeBtn = $('themeToggle');
const iconSun  = $('iconSun');
const iconMoon = $('iconMoon');

function applyTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  iconSun.classList.toggle('hidden', dark);
  iconMoon.classList.toggle('hidden', !dark);
  localStorage.setItem('segment-theme', dark ? 'dark' : 'light');
  if (chart) updateChart(); // repaint chart colors for theme
}
(function initTheme(){
  const saved = localStorage.getItem('segment-theme');
  const dark = saved ? saved === 'dark'
                     : window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(dark);
})();
themeBtn.addEventListener('click', () => {
  applyTheme(!document.documentElement.classList.contains('dark'));
});

/* ---------------- Stream I/O ---------------- */
function renderStream() {
  streamEl.value = JSON.stringify(events, null, 2);
  eventCountEl.textContent = `${events.length} event${events.length === 1 ? '' : 's'}`;
  renderEventList();
  renderJourney();
  renderStats();
}

function renderEventList() {
  eventListEl.innerHTML = '';
  if (!events.length) {
    eventListEl.innerHTML = `<div class="text-xs" style="color: var(--text-muted); padding: 8px;">No events yet — simulate or paste JSON.</div>`;
    return;
  }
  // Show last 12, newest on top
  events.slice(-12).reverse().forEach((ev, i) => {
    const idx = events.length - i;
    const val = ev.product || ev.code || '';
    const row = document.createElement('div');
    row.className = 'ev-row';
    row.innerHTML = `
      <span class="ev-idx">#${String(idx).padStart(2,'0')}</span>
      <span class="ev-type">${ev.event}</span>
      ${val ? `<span class="ev-val">→ ${val}</span>` : ''}
    `;
    eventListEl.appendChild(row);
  });
}

/* ==========================================================
   CUSTOMER JOURNEY
========================================================== */

function renderJourney(){

const wrap = $("journeyTimeline");

wrap.innerHTML = "";

if(events.length===0){

wrap.innerHTML =
'<div style="color:var(--text-muted)">No events available.</div>';

return;

}

events.forEach((event,index)=>{

const row = document.createElement("div");

row.className =
"flex items-center gap-3";

row.innerHTML = `

<div class="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs"
style="background:var(--accent);color:white;">
${index+1}
</div>

<div class="flex-1">

<div class="font-medium">
${event.event.replaceAll("_"," ")}
</div>

<div style="font-size:12px;color:var(--text-muted);">
${event.product || event.code || ""}
</div>

</div>

`;

wrap.appendChild(row);

if(index < events.length-1){

const arrow = document.createElement("div");

arrow.className = "ml-4";

arrow.style.color = "var(--text-muted)";

arrow.innerHTML = "↓";

wrap.appendChild(arrow);

}

});

}

function renderStats() {
  const c = countEvents(events);
  $('statViews').textContent     = c.views;
  $('statCompares').textContent  = c.compares;
  $('statCoupons').textContent   = c.coupons;
  $('statCart').textContent      = c.adds + c.removes;
  $('statPurchases').textContent = c.purchases;
  $('statTotal').textContent     = events.length;
  updateSessionSummary(c);
}

/* ---------------- Event simulator ---------------- */
document.querySelectorAll('.sim-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const type = btn.dataset.event;
    const payload = { event: type };
    if (type === 'view_product' || type === 'add_to_cart' || type === 'remove_from_cart') {
      payload.product = PRODUCT_POOL[Math.floor(Math.random() * PRODUCT_POOL.length)];
    }
    if (type === 'apply_coupon') {
      const codes = ['SAVE15', 'WELCOME10', 'FREESHIP', 'VIP20', 'FLASH25'];
      payload.code = codes[Math.floor(Math.random() * codes.length)];
    }
    events.push(payload);
    renderStream();
    // Auto-run lightweight analysis for instant feedback
    runAnalysis(true);
  });
});

/* ==========================================================
   SAMPLE BUTTONS
========================================================== */

document.querySelectorAll(".sample-btn").forEach(btn => {

    btn.addEventListener("click", () => {

        const type = btn.dataset.sample;

        // Get the selected sample session
        const sample = SAMPLE_SESSIONS[type];

        // Safety check
        if (!sample) return;

        // Deep copy so the original sample isn't modified
        events = JSON.parse(JSON.stringify(sample));

        renderStream();
        runAnalysis();

    });

});

/* ---------------- Action buttons ---------------- */
$('loadSampleBtn').addEventListener('click', () => {
  events = JSON.parse(JSON.stringify(SAMPLE_STREAM));
  renderStream();
  runAnalysis();
});

$('resetBtn').addEventListener('click', () => {
  events = [];
  renderStream();
  resetResults();
});

$('analyzeBtn').addEventListener('click', () => {
  // Attempt to parse textarea (user might have edited JSON)
  try {
    const parsed = JSON.parse(streamEl.value);
    if (!Array.isArray(parsed)) throw new Error('not an array');
    events = parsed;
    renderStream();
  } catch (e) {
    flashError('Invalid JSON — please fix the event stream.');
    return;
  }
  runAnalysis();
});

$("saveRulesBtn").addEventListener("click", () => {

    saveRules();

    runAnalysis();

});

$("resetRulesBtn").addEventListener("click", () => {

    resetRules();

    runAnalysis();

});

exportBtn.addEventListener("click", exportReport);

/* ---------------- Error flash ---------------- */
function flashError(msg) {
  const btn = $('analyzeBtn');
  const original = btn.innerHTML;
  btn.style.background = 'linear-gradient(135deg, #ef4444, #b91c1c)';
  btn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>${msg}`;
  setTimeout(() => { btn.style.background = ''; btn.innerHTML = original; }, 2200);
}

/* ---------------- Rule engine ---------------- */
function countEvents(evts) {
  const c = { views: 0, compares: 0, coupons: 0, adds: 0, removes: 0, purchases: 0 };
  evts.forEach(e => {
    switch (e.event) {
      case 'view_product':      c.views++; break;
      case 'compare_products':  c.compares++; break;
      case 'apply_coupon':      c.coupons++; break;
      case 'add_to_cart':       c.adds++; break;
      case 'remove_from_cart':  c.removes++; break;
      case 'purchase':          c.purchases++; break;
    }
  });
  return c;
}

/* ==========================================================
   SESSION SUMMARY
========================================================== */

function updateSessionSummary(counts){

const uniqueProducts =
new Set(
events
.filter(e=>e.product)
.map(e=>e.product)
).size;

const engagement = Math.min(

100,

counts.views*8 +

counts.compares*15 +

counts.adds*20 +

counts.coupons*10 +

counts.purchases*30

);

$("summaryEvents").textContent = events.length;

$("summaryProducts").textContent = uniqueProducts;

$("summaryViews").textContent = counts.views;

$("summaryCart").textContent =
counts.adds + counts.removes;

$("summaryPurchases").textContent =
counts.purchases;

$("summaryEngagement").textContent =
engagement + "%";

}

function classify(evts) {
  const c = countEvents(evts);
  const signals = [];
  const scores = {
    Browser: 0, Comparer: 0, 'Discount Seeker': 0,
    'Cart Abandoner': 0, 'Loyal Customer': 0
  };

  // Signal: many views, no cart
  if (c.views >= rules.browserViews && c.adds === 0 && c.purchases === 0) {

      scores["Browser"] += 2;

      signals.push(
          `Viewed ${rules.browserViews}+ products without adding to cart`
      );

  }
  else if (
      c.views >= Math.max(1, rules.browserViews - 1) &&
      c.adds === 0
  ) {

      scores["Browser"] += 1;

      signals.push("Viewed several products");

  }

  // Signal: comparisons
  if (c.compares >= rules.comparisons) {
    scores['Comparer'] += 2;
    signals.push('Compared multiple products side-by-side');
  } else if (c.compares >= Math.max(1, rules.comparisons - 1)) {
    scores['Comparer'] += 1;
    signals.push('Compared products');
  }

  // Signal: coupon + cart removed
  if (c.coupons >= rules.coupons && c.removes > 0) {
    scores['Discount Seeker'] += 3;
    signals.push('Applied a coupon and then removed item from cart');
  } else if (c.coupons >= rules.coupons) {
    scores['Discount Seeker'] += 1;
    signals.push('Applied a discount coupon');
  }

  // Signal: add then remove cart
  if (c.adds > 0 && c.removes > 0) {
    scores['Cart Abandoner'] += 2;
    signals.push('Added item to cart and then removed it');
  } else if (c.adds > 0 && c.removes === 0 && c.purchases === 0) {
    signals.push('Added items to cart but has not purchased yet');
  }

  // Signal: multiple purchases
  if (c.purchases >= rules.purchases) {
    scores['Loyal Customer'] += 3;
    signals.push('Completed multiple purchases in this session');
  } else if (c.purchases >= Math.max(1, rules.purchases - 1)) {
    scores['Loyal Customer'] += 1;
    signals.push('Completed a purchase');
  }

  // Determine winner
  let state = 'Browser';
  let maxScore = -1;
  Object.entries(scores).forEach(([k, v]) => {
    if (v > maxScore) { maxScore = v; state = k; }
  });

  // Tie-breaker priority
  if (maxScore === 0) {
    state = c.views > 0 ? 'Browser' : 'Browser';
  }

  // Confidence based on distinct signal count
  const distinctSignals = signals.length;
  let confidence = 0;
  if (distinctSignals === 0) confidence = 0;
  else if (distinctSignals === 1) confidence = 55;
  else if (distinctSignals === 2) confidence = 75;
  else if (distinctSignals === 3) confidence = 90;
  else confidence = 98;

  return { state, confidence, signals, counts: c, scores };
}

/* ---------------- Content for each state ---------------- */
const STATE_META = {
  'Browser': {
    class: 'state-browser',
    sub: 'Casual window shopper — browsing without commitment.',
    rec: 'Recommend similar products',
    recSub: 'Surface trending items and personalized "you might also like" picks to spark interest.',
    rule: 'many_views ∧ ¬cart'
  },
  'Comparer': {
    class: 'state-comparer',
    sub: 'Researching options — weighing trade-offs between products.',
    rec: 'Show comparison guide & reviews',
    recSub: 'Highlight feature-by-feature differences, social proof, and expert reviews to reduce friction.',
    rule: 'many_comparisons'
  },
  'Discount Seeker': {
    class: 'state-discount',
    sub: 'Price-sensitive — hunting for the best deal before committing.',
    rec: 'Offer a limited-time discount',
    recSub: 'Trigger a time-bound coupon or bundle deal to nudge conversion before they bounce.',
    rule: 'coupon ∧ cart_removed'
  },
  'Cart Abandoner': {
    class: 'state-abandon',
    sub: 'High intent, last-minute hesitation — at risk of churning.',
    rec: 'Send a cart recovery reminder',
    recSub: 'Deploy a gentle email/SMS nudge with free shipping or a small incentive within the hour.',
    rule: 'add_cart ∧ remove_cart'
  },
  'Loyal Customer': {
    class: 'state-loyal',
    sub: 'High-value repeat buyer — your brand advocate.',
    rec: 'Reward with loyalty points & VIP perks',
    recSub: 'Grant bonus points, early access to drops, or a handwritten thank-you to deepen retention.',
    rule: 'purchases ≥ 2'
  }
};

const AI_EXPLANATIONS = {
  'Browser': (c) =>
    `This shopper is browsing broadly — they've viewed ${c.views} product${c.views===1?'':'s'} without adding anything to their cart or initiating checkout. This pattern suggests exploratory, low-commitment intent. Surface personalized recommendations, trending items, or "new arrivals" to convert curiosity into consideration.`,
  'Comparer': (c) =>
    `This shopper is actively comparing options — they triggered ${c.compares} comparison${c.compares===1?'':'s'} across products. They are likely weighing features, price, or reviews before committing. A well-placed comparison table, verified reviews, or a "best for you" badge can accelerate their decision.`,
  'Discount Seeker': (c) =>
    `This shopper appears to be highly price-sensitive — they applied ${c.coupons} coupon${c.coupons===1?'':'s'} and then removed ${c.removes} item${c.removes===1?'':'s'} from the cart before leaving. Offering a limited-time discount, free shipping, or a bundle deal would likely recover the sale and improve conversion.`,
  'Cart Abandoner': (c) =>
    `This shopper added items to their cart but removed them before checkout — a classic abandonment signal. They showed strong purchase intent (add) followed by hesitation (remove). A timely cart-recovery nudge with a small incentive, like free shipping or a 10% discount, often wins them back within 24 hours.`,
  'Loyal Customer': (c) =>
    `This shopper has completed ${c.purchases} purchase${c.purchases===1?'':'s'} in this session, demonstrating strong loyalty and trust. Reward them with loyalty points, early access to new products, or exclusive VIP perks to deepen the relationship and drive long-term lifetime value.`
};

/* ==========================================================
   GEMINI AI EXPLANATION
========================================================== */

async function generateLLMExplanation(result) {

    const prompt = `
You are an ecommerce personalization assistant.

Analyze the following customer session.

Customer State:
${result.state}

Confidence:
${result.confidence}%

Signals:
${result.signals.join(", ")}

Statistics:
- Product Views: ${result.counts.views}
- Product Comparisons: ${result.counts.compares}
- Coupons Applied: ${result.counts.coupons}
- Cart Adds: ${result.counts.adds}
- Cart Removes: ${result.counts.removes}
- Purchases: ${result.counts.purchases}

Write a short explanation (80–120 words).

Explain:
1. Why the customer belongs to this segment.
2. What behaviors support the decision.
3. What action the ecommerce website should take.

Keep the tone professional.
`;

    try {

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    contents: [
                        {
                            parts: [
                                {
                                    text: prompt
                                }
                            ]
                        }
                    ]
                })
            }
        );

        const data = await response.json();

        if (data.candidates) {
            return data.candidates[0].content.parts[0].text;
        }

        return "Unable to generate AI explanation.";

    }
    catch (error) {

        console.error(error);

        return "AI explanation could not be generated.";

    }

}

/* ---------------- Run analysis (animated) ---------------- */
function runAnalysis(silent = false) {
  const start = performance.now();
  $('ringWrap').classList.add('analyzing');

  // Slight delay so the user perceives the engine "thinking"
  setTimeout(() => {
    const result = classify(events);
    const latency = (performance.now() - start).toFixed(1);

    // State badge
    const badge = $('stateBadge');
    badge.className = 'badge ' + STATE_META[result.state].class;
    $('stateText').textContent = result.state;
    $('stateSub').textContent  = STATE_META[result.state].sub;

    // Meta
    $('metaRule').textContent    = `rule: ${STATE_META[result.state].rule}`;
    $('metaSignals').textContent = `signals: ${result.signals.length}`;
    $('metaLatency').textContent = `latency: ${latency}ms`;

    // Confidence ring (animated)
    animateRing(result.confidence);

    // Evidence tags
    const evList = $('evidenceList');
    evList.innerHTML = '';
    if (!result.signals.length) {
      evList.innerHTML = `<span class="ev-tag"><span class="check">•</span> No decisive signals yet</span>`;
    } else {
      result.signals.forEach((s, i) => {
        const tag = document.createElement('span');
        tag.className = 'ev-tag';
        tag.style.animationDelay = (i * 0.08) + 's';
        tag.innerHTML = `<span class="check">✔</span> ${s}`;
        evList.appendChild(tag);
      });
    }
    $('evCount').textContent = `${result.signals.length} signal${result.signals.length===1?'':'s'}`;

    // Recommendation
    $('recTitle').textContent = STATE_META[result.state].rec;
    $('recSub').textContent   = STATE_META[result.state].recSub;

    // AI explanation (typing feel via fade)
    const aiEl = $("aiText");

      aiEl.style.opacity = "0";

      generateLLMExplanation(result)
      .then((text) => {

          aiEl.textContent = text;

          aiEl.style.transition = "opacity 0.6s ease";

          aiEl.style.opacity = "1";

      })
      .catch(() => {

          // Fallback to local explanation if API fails
          aiEl.textContent = AI_EXPLANATIONS[result.state](result.counts);

          aiEl.style.transition = "opacity 0.6s ease";

          aiEl.style.opacity = "1";

      });

    // Chart
    updateChart(result.counts);

    $('ringWrap').classList.remove('analyzing');
  }, silent ? 60 : 420);
}

/* ---------------- Ring animation ---------------- */
function animateRing(pct) {
  const ring = $('ringFg');
  const CIRC = 2 * Math.PI * 70; // ≈ 439.82
  ring.setAttribute('stroke-dasharray', CIRC);
  const targetOffset = CIRC * (1 - pct / 100);
  // Reset then animate
  ring.setAttribute('stroke-dashoffset', CIRC);
  requestAnimationFrame(() => {
    ring.setAttribute('stroke-dashoffset', targetOffset);
  });

  // Counter
  const pctEl = $('pctText');
  let cur = parseInt(pctEl.textContent) || 0;
  const step = Math.max(1, Math.round((pct - cur) / 30));
  clearInterval(window.__pctTimer);
  window.__pctTimer = setInterval(() => {
    cur += step;
    if ((step > 0 && cur >= pct) || (step < 0 && cur <= pct)) {
      cur = pct;
      clearInterval(window.__pctTimer);
    }
    pctEl.textContent = cur + '%';
  }, 28);
}

/* ---------------- Chart ---------------- */
const LABELS = ['Views', 'Comparisons', 'Coupons', 'Cart actions', 'Purchases'];

function chartColors() {
  const dark = document.documentElement.classList.contains('dark');
  return {
    palette: ['#6366f1', '#a78bfa', '#f59e0b', '#ec4899', '#10b981'],
    text: dark ? '#a5acc2' : '#4a5572',
    border: dark ? '#0f1119' : '#ffffff'
  };
}

function initChart() {
  const ctx = $('doughnut').getContext('2d');
  const cc = chartColors();
  chart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: LABELS,
      datasets: [{
        data: [1, 1, 1, 1, 1],
        backgroundColor: cc.palette,
        borderColor: cc.border,
        borderWidth: 3,
        hoverOffset: 12
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '68%',
      animation: {
        animateRotate: true,
        animateScale: true,
        duration: 1100,
        easing: 'easeOutQuart'
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(15,17,25,0.95)',
          titleColor: '#fff',
          bodyColor: '#cbd5e1',
          borderColor: 'rgba(255,255,255,0.08)',
          borderWidth: 1,
          padding: 12,
          cornerRadius: 10,
          titleFont: { family: 'Inter', weight: '600' },
          bodyFont:  { family: 'Inter' }
        }
      }
    }
  });
  renderLegend([1,1,1,1,1]);
}

function updateChart(counts) {
  if (!chart) return;
  const cc = chartColors();
  const data = counts
    ? [counts.views, counts.compares, counts.coupons, counts.adds + counts.removes, counts.purchases]
    : [1, 1, 1, 1, 1];
  chart.data.datasets[0].data = data;
  chart.data.datasets[0].borderColor = cc.border;
  chart.update();
  renderLegend(data);
}

function renderLegend(data) {
  const cc = chartColors();
  const total = data.reduce((a,b)=>a+b, 0) || 1;
  const wrap = $('legendList');
  wrap.innerHTML = '';
  LABELS.forEach((lbl, i) => {
    const v = data[i];
    const pct = Math.round((v / total) * 100);
    const row = document.createElement('div');
    row.className = 'flex items-center justify-between gap-3 text-sm';
    row.innerHTML = `
      <div class="flex items-center gap-2.5">
        <span class="w-3 h-3 rounded-sm" style="background: ${cc.palette[i]};"></span>
        <span style="color: var(--text-soft);">${lbl}</span>
      </div>
      <div class="flex items-center gap-2 mono">
        <span class="text-xs" style="color: var(--text-muted);">${pct}%</span>
        <span class="font-semibold">${v}</span>
      </div>
    `;
    wrap.appendChild(row);
  });
}

/* ---------------- Reset ---------------- */
function resetResults() {
  $('stateBadge').className = 'badge state-browser';
  $('stateText').textContent = 'Awaiting analysis';
  $('stateSub').textContent = 'Press Analyze Session to classify this shopper.';
  $('metaRule').textContent = 'rule: —';
  $('metaSignals').textContent = 'signals: 0';
  $('metaLatency').textContent = 'latency: —';
  animateRing(0);
  $('evidenceList').innerHTML = `<span class="ev-tag"><span class="check">•</span> No signals yet — analyze a session to begin</span>`;
  $('evCount').textContent = '0 signals';
  $('recTitle').textContent = 'Awaiting classification';
  $('recSub').textContent = 'Run the engine to unlock a high-impact next-best action for this shopper.';
  $('aiText').textContent = "Once you analyze a session, Segment will generate a plain-English rationale explaining why this shopper was placed into their segment, which signals were decisive, and what behavior pattern was detected.";
  updateChart(null);
  updateSessionSummary({
  views:0,
  compares:0,
  coupons:0,
  adds:0,
  removes:0,
  purchases:0
  });
}

function exportReport() {

    const report = {
        generatedAt: new Date().toLocaleString(),

        customerState: $("stateText").textContent,

        confidence: $("pctText").textContent,

        recommendation: $("recTitle").textContent,

        recommendationDetails: $("recSub").textContent,

        evidence: Array.from(
            document.querySelectorAll("#evidenceList .ev-tag")
        ).map(tag => tag.innerText),

        events: events
    };

    const blob = new Blob(
        [JSON.stringify(report, null, 4)],
        {
            type: "application/json"
        }
    );

    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");

    a.href = url;

    a.download = "customer-analysis-report.json";

    document.body.appendChild(a);

    a.click();

    document.body.removeChild(a);

    URL.revokeObjectURL(url);

}

/* ---------------- Boot ---------------- */
(function init(){

  loadRules();

  events = JSON.parse(JSON.stringify(SAMPLE_STREAM));

  renderStream();

  initChart();

  setTimeout(() => runAnalysis(), 350);

})();