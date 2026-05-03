/* ── State ─────────────────────────────────────────────────────── */
let currentMode = 'analyze';
let currentRawReport = '';
let history = JSON.parse(localStorage.getItem('ll_history') || '[]');
let profile = JSON.parse(localStorage.getItem('ll_profile') || '{}');
let loadingStepIdx = 0;
let loadingTimer = null;

/* ── Init ──────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  loadProfileFields();
  renderHistory();
  setupCharCount();
});

function setupCharCount() {
  const ta = document.getElementById('query-input');
  const cc = document.getElementById('char-count');
  ta.addEventListener('input', () => {
    cc.textContent = `${ta.value.length} / 2000`;
    if (ta.value.length > 1800) cc.style.color = 'var(--danger)';
    else cc.style.color = 'var(--text-dim)';
  });
}

/* ── Profile ───────────────────────────────────────────────────── */
function loadProfileFields() {
  if (!profile) return;
  const fields = ['name','role','skills','exp','goals'];
  fields.forEach(f => {
    const el = document.getElementById(`prof-${f}`);
    if (el && profile[f]) el.value = profile[f];
  });
}

function saveProfile() {
  profile = {
    name: document.getElementById('prof-name').value,
    role: document.getElementById('prof-role').value,
    skills: document.getElementById('prof-skills').value,
    experience: document.getElementById('prof-exp').value,
    goals: document.getElementById('prof-goals').value,
  };
  localStorage.setItem('ll_profile', JSON.stringify(profile));
  const saved = document.getElementById('profile-saved');
  saved.style.display = 'block';
  setTimeout(() => { saved.style.display = 'none'; }, 2000);
}

/* ── Mode ──────────────────────────────────────────────────────── */
function setMode(btn) {
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentMode = btn.dataset.mode;
  const ta = document.getElementById('query-input');
  const hints = {
    analyze: "Describe your decision or situation... e.g. 'Should I quit my job and start freelancing?'",
    compare: "What are you comparing? e.g. 'Compare Data Science vs Web Development for my career'",
    plan: "What do you want to plan? e.g. 'Help me plan a transition to product management in 6 months'",
    clarify: "What are you confused about? e.g. 'I don't know if I should take this job offer or not'"
  };
  ta.placeholder = hints[currentMode] || ta.placeholder;
}

/* ── Context ───────────────────────────────────────────────────── */
function toggleContext() {
  const body = document.getElementById('context-body');
  const chev = document.getElementById('context-chevron');
  const isOpen = body.style.display !== 'none';
  body.style.display = isOpen ? 'none' : 'flex';
  chev.textContent = isOpen ? '▼' : '▲';
}

function loadFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    document.getElementById('context-input').value = e.target.result;
  };
  reader.readAsText(file);
}

/* ── Sidebar ───────────────────────────────────────────────────── */
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

/* ── Loading Steps ─────────────────────────────────────────────── */
function startLoadingSteps() {
  loadingStepIdx = 0;
  const steps = ['ls-1','ls-2','ls-3','ls-4'];
  steps.forEach(id => document.getElementById(id).classList.remove('active'));
  document.getElementById('ls-1').classList.add('active');

  loadingTimer = setInterval(() => {
    loadingStepIdx++;
    if (loadingStepIdx < steps.length) {
      document.getElementById(steps[loadingStepIdx]).classList.add('active');
    }
  }, 2200);
}

function stopLoadingSteps() {
  clearInterval(loadingTimer);
  const steps = ['ls-1','ls-2','ls-3','ls-4'];
  steps.forEach(id => document.getElementById(id).classList.add('active'));
}

/* ── Analyze ───────────────────────────────────────────────────── */
async function analyzeDecision() {
  const query = document.getElementById('query-input').value.trim();
  if (!query) {
    document.getElementById('query-input').focus();
    return;
  }
  if (query.length > 2000) {
    alert('Query too long. Please keep it under 2000 characters.');
    return;
  }

  const context = document.getElementById('context-input').value.trim();
  const btn = document.getElementById('btn-analyze');
  const dot = document.getElementById('status-dot');
  const statusText = document.getElementById('status-text');

  // UI: loading state
  btn.disabled = true;
  btn.querySelector('.btn-text').textContent = 'Analyzing...';
  dot.className = 'status-dot loading';
  statusText.textContent = 'Processing';
  document.getElementById('hero-section').style.display = 'none';
  document.getElementById('report-container').style.display = 'none';
  document.getElementById('stream-container').style.display = 'block';
  document.getElementById('stream-text').textContent = '';
  document.getElementById('loading-state').style.display = 'block';
  startLoadingSteps();

  currentRawReport = '';

  try {
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, context, profile, mode: currentMode })
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || 'Server error');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    document.getElementById('loading-state').style.display = 'none';
    stopLoadingSteps();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = JSON.parse(line.slice(6));
        if (data.error) throw new Error(data.error);
        if (data.done) break;
        if (data.text) {
          currentRawReport += data.text;
          document.getElementById('stream-text').textContent = currentRawReport;
          document.getElementById('stream-text').scrollTop = document.getElementById('stream-text').scrollHeight;
        }
      }
    }

    // Render structured report
    document.getElementById('stream-container').style.display = 'none';
    renderReport(currentRawReport, query);
    saveToHistory(query, currentRawReport);

  } catch (err) {
    document.getElementById('loading-state').style.display = 'none';
    document.getElementById('stream-container').style.display = 'none';
    showError(err.message);
  } finally {
    btn.disabled = false;
    btn.querySelector('.btn-text').textContent = 'Analyze Decision';
    dot.className = 'status-dot';
    statusText.textContent = 'Ready';
  }
}

function showError(msg) {
  const rc = document.getElementById('report-container');
  rc.style.display = 'block';
  document.getElementById('report-body').innerHTML = `
    <div class="report-section" style="border-color: var(--danger)">
      <div class="section-header"><span class="section-emoji">❌</span><span class="section-title">Error</span></div>
      <div class="section-content"><p style="color:var(--danger)">${msg}</p><p style="color:var(--text-muted)">Please check your Groq API key in the .env file and try again.</p></div>
    </div>`;
}

/* ── Report Parser ─────────────────────────────────────────────── */
function renderReport(raw, query) {
  const rc = document.getElementById('report-container');
  const rb = document.getElementById('report-body');
  rc.style.display = 'block';
  rb.innerHTML = '';

  const sections = [
    { emoji: '🧾', title: 'Decision Summary',       key: 'Decision Summary' },
    { emoji: '🧠', title: 'Final Recommendation',   key: 'Final Recommendation' },
    { emoji: '🔍', title: 'Detailed Reasoning',     key: 'Detailed Reasoning' },
    { emoji: '⚠️',  title: 'Risk Analysis',          key: 'Risk Analysis' },
    { emoji: '🔄', title: 'Alternative Options',    key: 'Alternative Options' },
    { emoji: '📊', title: 'Decision Comparison Table', key: 'Decision Comparison Table' },
    { emoji: '📅', title: 'Action Plan',             key: 'Action Plan' },
    { emoji: '🧩', title: 'Personalization Layer',  key: 'Personalization Layer' },
    { emoji: '📈', title: 'Confidence Score',        key: 'Confidence Score' },
    { emoji: '❓', title: 'Missing Information',     key: 'Missing Information' },
  ];

  // Split raw text into sections
  const parsed = parseRawSections(raw, sections);

  sections.forEach((sec, i) => {
    const content = parsed[sec.key] || '';
    if (!content.trim()) return;
    const div = document.createElement('div');
    div.className = 'report-section';
    div.style.animationDelay = `${i * 0.06}s`;

    let bodyHTML = '';
    if (sec.key === 'Final Recommendation') {
      bodyHTML = renderRecommendation(content);
    } else if (sec.key === 'Risk Analysis') {
      bodyHTML = renderRisks(content);
    } else if (sec.key === 'Decision Comparison Table') {
      bodyHTML = renderTable(content);
    } else if (sec.key === 'Action Plan') {
      bodyHTML = renderActionPlan(content);
    } else if (sec.key === 'Confidence Score') {
      bodyHTML = renderConfidence(content);
    } else {
      bodyHTML = `<div class="section-content">${mdToHTML(content)}</div>`;
    }

    div.innerHTML = `
      <div class="section-header">
        <span class="section-emoji">${sec.emoji}</span>
        <span class="section-title">${sec.title}</span>
      </div>
      ${bodyHTML}`;
    rb.appendChild(div);
  });

  // Trigger confidence gauge animation
  requestAnimationFrame(() => {
    const fill = document.querySelector('.gauge-fill');
    if (fill) fill.style.width = fill.dataset.width + '%';
  });
}

/* ── Section Parsers ───────────────────────────────────────────── */
function parseRawSections(raw, sections) {
  const result = {};
  const keys = sections.map(s => s.key);

  // Build regex to find section headers
  const headerPatterns = keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const splitRegex = new RegExp(
    `##?\\s*(?:${['🧾','🧠','🔍','⚠️','🔄','📊','📅','🧩','📈','❓'].join('|')})\\s*(${headerPatterns.join('|')})`,
    'gi'
  );

  const matches = [...raw.matchAll(splitRegex)];
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const key = keys.find(k => match[1].toLowerCase().includes(k.toLowerCase())) || match[1];
    const start = match.index + match[0].length;
    const end = matches[i + 1] ? matches[i + 1].index : raw.length;
    result[key] = raw.slice(start, end).trim();
  }

  // Fallback: if no structured match, put everything in summary
  if (Object.keys(result).length === 0) {
    result['Decision Summary'] = raw;
  }

  return result;
}

function mdToHTML(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^#{1,3}\s+.+$/gm, '')
    .replace(/^-\s+(.+)$/gm, '<li>$1</li>')
    .replace(/^(\d+)\.\s+(.+)$/gm, '<li>$2</li>')
    .replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>')
    .replace(/\n{2,}/g, '</p><p>')
    .replace(/^/, '<p>')
    .replace(/$/, '</p>')
    .replace(/<p><\/p>/g, '');
}

function renderRecommendation(content) {
  const upperContent = content.toUpperCase();
  let badgeClass = 'rec-conditional';
  let verdict = 'CONDITIONAL';
  if (upperContent.includes('→ YES') || upperContent.match(/\bYES\b/)) { badgeClass = 'rec-yes'; verdict = '✓ YES'; }
  else if (upperContent.includes('→ NO') || upperContent.match(/\bNO\b/)) { badgeClass = 'rec-no'; verdict = '✗ NO'; }
  else if (upperContent.includes('CONDITIONAL')) { badgeClass = 'rec-conditional'; verdict = '⚡ CONDITIONAL'; }

  return `<div class="section-content">
    <div class="rec-badge ${badgeClass}">${verdict}</div>
    ${mdToHTML(content)}
  </div>`;
}

function renderRisks(content) {
  const lines = content.split('\n').filter(l => l.trim());
  let html = '<div class="section-content"><div class="risk-items">';
  let currentRisk = '';
  let severity = 'medium';

  lines.forEach(line => {
    const lc = line.toLowerCase();
    if (lc.includes('high') || lc.includes('critical') || lc.includes('severe')) severity = 'high';
    else if (lc.includes('low') || lc.includes('minor')) severity = 'low';
    else severity = 'medium';

    if (line.match(/^[-•*]\s+|^\d+\.\s+/)) {
      const text = line.replace(/^[-•*\d.]\s+/, '').replace(/\*\*/g, '');
      html += `<div class="risk-item ${severity}">
        <span class="risk-badge ${severity}">${severity}</span>
        <span>${text}</span>
      </div>`;
    } else if (line.trim()) {
      html += `<p>${mdToHTML(line)}</p>`;
    }
  });

  html += '</div></div>';
  return html;
}

function renderTable(content) {
  const lines = content.split('\n').filter(l => l.trim() && l.includes('|'));
  if (lines.length < 2) return `<div class="section-content">${mdToHTML(content)}</div>`;

  let html = '<div class="section-content"><div style="overflow-x:auto"><table class="report-table"><thead>';
  let inBody = false;

  lines.forEach((line, i) => {
    if (line.replace(/[\|\s-]/g, '').length === 0) { return; } // separator
    const cells = line.split('|').filter((_, ci, arr) => ci > 0 && ci < arr.length - 1);
    if (!inBody && i === 0) {
      html += '<tr>' + cells.map(c => `<th>${c.trim()}</th>`).join('') + '</tr></thead><tbody>';
      inBody = true;
    } else if (inBody) {
      const risk = cells[3]?.trim().toLowerCase() || '';
      html += '<tr>' + cells.map((c, ci) => {
        let cls = '';
        if (ci === 3) {
          if (risk.includes('high')) cls = 'risk-high';
          else if (risk.includes('med')) cls = 'risk-medium';
          else if (risk.includes('low')) cls = 'risk-low';
        }
        return `<td class="${cls}">${c.trim()}</td>`;
      }).join('') + '</tr>';
    }
  });

  html += '</tbody></table></div></div>';
  return html;
}

function renderActionPlan(content) {
  const lines = content.split('\n').filter(l => l.trim());
  let html = '<div class="section-content"><div class="action-steps">';
  let stepNum = 0;

  lines.forEach(line => {
    const numbered = line.match(/^(\d+)\.\s+(.+)/) || line.match(/^[-•*]\s+(.+)/);
    if (numbered) {
      stepNum++;
      const text = (numbered[2] || numbered[1]).replace(/\*\*/g, '');
      // Extract time hint
      const timeMatch = text.match(/\(([^)]+(?:day|week|month|hour|min|year)[^)]*)\)/i);
      const timeLabel = timeMatch ? timeMatch[1] : `Step ${stepNum}`;
      const cleanText = text.replace(timeMatch ? timeMatch[0] : '', '').trim();

      html += `<div class="action-step">
        <div class="step-num">${stepNum}</div>
        <div class="step-content">
          <div class="step-time">⏱ ${timeLabel}</div>
          <div class="step-desc">${cleanText}</div>
        </div>
      </div>`;
    }
  });

  if (stepNum === 0) html += `<p>${mdToHTML(content)}</p>`;
  html += '</div></div>';
  return html;
}

function renderConfidence(content) {
  const scoreMatch = content.match(/(\d+(?:\.\d+)?)\s*\/\s*10/);
  const score = scoreMatch ? parseFloat(scoreMatch[1]) : 7;
  const pct = (score / 10) * 100;

  return `<div class="section-content">
    <div class="confidence-gauge">
      <div class="gauge-score">${score}/10</div>
      <div class="gauge-track">
        <div class="gauge-fill" data-width="${pct}" style="width:0%"></div>
      </div>
      <div class="gauge-labels"><span>0</span><span>5</span><span>10</span></div>
    </div>
    <p style="margin-top:14px">${mdToHTML(content.replace(scoreMatch?.[0] || '', ''))}</p>
  </div>`;
}

/* ── History ───────────────────────────────────────────────────── */
function saveToHistory(query, report) {
  const entry = {
    id: Date.now(),
    query: query.slice(0, 80),
    report,
    date: new Date().toLocaleString()
  };
  history.unshift(entry);
  if (history.length > 20) history = history.slice(0, 20);
  localStorage.setItem('ll_history', JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  const list = document.getElementById('history-list');
  if (!history.length) {
    list.innerHTML = '<div class="history-empty">No decisions yet</div>';
    return;
  }
  list.innerHTML = history.map(h => `
    <div class="history-item" onclick="loadHistory(${h.id})">
      <div class="history-item-query">${h.query}</div>
      <div class="history-item-date">${h.date}</div>
    </div>`).join('');
}

function loadHistory(id) {
  const entry = history.find(h => h.id === id);
  if (!entry) return;
  currentRawReport = entry.report;
  document.getElementById('query-input').value = entry.query;
  document.getElementById('hero-section').style.display = 'none';
  document.getElementById('stream-container').style.display = 'none';
  document.getElementById('loading-state').style.display = 'none';
  renderReport(entry.report, entry.query);
  requestAnimationFrame(() => {
    const fill = document.querySelector('.gauge-fill');
    if (fill) fill.style.width = fill.dataset.width + '%';
  });
}

function clearHistory() {
  if (!confirm('Clear all decision history?')) return;
  history = [];
  localStorage.removeItem('ll_history');
  renderHistory();
}

/* ── Actions ───────────────────────────────────────────────────── */
function copyReport() {
  if (!currentRawReport) return;
  navigator.clipboard.writeText(currentRawReport).then(() => {
    const btn = document.querySelector('.btn-action');
    const orig = btn.textContent;
    btn.textContent = '✓ Copied!';
    setTimeout(() => { btn.textContent = orig; }, 2000);
  });
}

function newDecision() {
  document.getElementById('report-container').style.display = 'none';
  document.getElementById('stream-container').style.display = 'none';
  document.getElementById('loading-state').style.display = 'none';
  document.getElementById('hero-section').style.display = 'block';
  document.getElementById('query-input').value = '';
  document.getElementById('char-count').textContent = '0 / 2000';
  currentRawReport = '';
}
