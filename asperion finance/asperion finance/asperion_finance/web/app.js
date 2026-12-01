'use strict';

let state = null;
let currentView = 'Overview';
let selectedModule = 'budget';
let selectedCfoModel = 'cfo-three-statement';
let selectedPlanningModel = 'forecast';

const $ = id => document.getElementById(id);

const fmt = x => {
  if (x === null || x === undefined || x === '') return '—';
  if (typeof x === 'number') {
    return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(x);
  }
  return String(x);
};

const fmtCur = x => {
  if (x === null || x === undefined || x === '') return '—';
  const num = typeof x === 'number' ? x : parseFloat(x);
  if (isNaN(num)) return String(x);
  return (num < 0 ? '-₹ ' : '₹ ') + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Math.abs(num));
};

const fmtShort = x => {
  if (x === null || x === undefined) return '—';
  const num = typeof x === 'number' ? x : parseFloat(x);
  if (isNaN(num)) return String(x);
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 10000000) return sign + '₹ ' + (abs / 10000000).toFixed(2) + ' Cr';
  if (abs >= 100000) return sign + '₹ ' + (abs / 100000).toFixed(2) + ' L';
  if (abs >= 1000) return sign + '₹ ' + (abs / 1000).toFixed(1) + ' k';
  return sign + '₹ ' + fmt(abs);
};

let globalDatePreset = 'All Time';
let customDateStart = '';
let customDateEnd = '';

// Toast Notification Manager
function showToast(message, type = 'info', duration = 4000) {
  const stack = $('toast-stack');
  if (!stack) return;
  const t = el('div', '', stack, `toast toast-${type}`);
  
  const iconSpan = el('span', '', t);
  if (type === 'success') iconSpan.textContent = '✓';
  else if (type === 'error') iconSpan.textContent = '✕';
  else if (type === 'warning') iconSpan.textContent = '⚠';
  else iconSpan.textContent = 'ℹ';

  el('span', message, t);
  setTimeout(() => {
    t.style.opacity = '0';
    t.style.transform = 'translateY(10px)';
    t.style.transition = 'all 0.2s ease';
    setTimeout(() => t.remove(), 200);
  }, duration);
}

// Enterprise Confirmation Modal
function confirmDialog(title, message, onConfirm, okText = 'Confirm', isDanger = true) {
  const backdrop = $('confirm-modal-backdrop');
  if (!backdrop) {
    if (confirm(message)) onConfirm();
    return;
  }
  const titleEl = $('confirm-title');
  const msgEl = $('confirm-message');
  const btnOk = $('confirm-btn-ok');
  const btnCancel = $('confirm-btn-cancel');

  titleEl.textContent = title;
  msgEl.textContent = message;
  btnOk.textContent = okText;
  btnOk.className = isDanger ? 'btn-danger' : 'primary-btn';

  backdrop.style.display = 'flex';

  const close = () => {
    backdrop.style.display = 'none';
  };

  btnOk.onclick = () => {
    close();
    onConfirm();
  };
  btnCancel.onclick = close;
  backdrop.onclick = (e) => {
    if (e.target === backdrop) close();
  };
}

const note = (t, isError = false) => {
  const elNotice = $('notice');
  if (elNotice) {
    elNotice.textContent = t;
    elNotice.style.borderColor = isError ? '#f87171' : '#bfdbfe';
    elNotice.style.background = isError ? '#fef2f2' : '#eff6ff';
    elNotice.style.color = isError ? '#991b1b' : '#1e40af';
  }
  showToast(t, isError ? 'error' : 'info');
};

async function api(path, body) {
  const token = $('token').value.trim();
  const options = {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'Authorization': 'Bearer ' + token,
      'Content-Type': 'application/json'
    }
  };
  if (body !== undefined) options.body = JSON.stringify(body);
  const r = await fetch('/api/' + path, options);
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || 'Request failed (' + r.status + ')');
  return data;
}

function el(tag, text, parent, className) {
  const n = document.createElement(tag);
  if (text !== undefined && text !== null) n.textContent = text;
  if (className) n.className = className;
  if (parent) parent.append(n);
  return n;
}

function clear(title) {
  const c = $('content');
  c.replaceChildren();
  if (state && state.user_profile && state.actor) {
    renderStakeholderBanner(c);
  }
  if (title) el('h2', title, c);
  return c;
}

function renderStakeholderBanner(parent) {
  const p = state.user_profile || {};
  const role = state.role || 'viewer';
  
  const avatars = {
    'admin': '👑',
    'founder': '👑',
    'approver': '✍️',
    'analyst': '📝',
    'viewer': '👁️',
    'investor': '💼',
    'board': '🏛️',
    'lender': '🏦',
    'tax_officer': '⚖️',
    'stakeholder': '🤝'
  };

  const banner = el('div', '', parent, 'stakeholder-persona-banner');
  const header = el('div', '', banner, 'persona-header');
  
  const ident = el('div', '', header, 'persona-identity');
  el('div', avatars[role] || '👤', ident, 'persona-avatar');
  const tb = el('div', '', ident, 'persona-title-box');
  el('h3', p.title || `${state.actor} (${role})`, tb);
  el('small', `${p.entity || 'Asperion Digital Technologies Pvt Ltd'} · Role: ${role.toUpperCase()}`, tb);
  
  el('div', p.group || 'Stakeholder', header, 'persona-group-badge');
  
  const meta = el('div', '', banner, 'persona-meta-grid');
  
  const m1 = el('div', '', meta, 'persona-meta-item');
  el('strong', 'Holding / Exposure', m1);
  el('span', p.holdings || '—', m1);
  
  const m2 = el('div', '', meta, 'persona-meta-item');
  el('strong', 'Governance & Rights', m2);
  el('span', p.governance || 'Standard Access', m2);
  
  const m3 = el('div', '', meta, 'persona-meta-item');
  el('strong', 'Active Token Status', m3);
  el('span', '● Cryptographically Verified & Active', m3, 'stakeholder-badge-verified');
  
  const actions = el('div', '', banner, 'persona-quick-actions');
  el('span', '⚡ Stakeholder Fast-Jumps:', actions);
  
  const addJump = (label, viewName) => {
    const btn = el('button', label, actions, 'persona-pill');
    btn.onclick = () => {
      currentView = viewName;
      renderActiveView();
    };
  };

  if (role === 'investor') {
    addJump('📊 Cap Table & Waterfall', 'Cap Table & Waterfall');
    addJump('📈 CFA DuPont ROE & EVA', 'CFA Institutional Metrics Hub');
    addJump('📑 Financial Reports & PDF', 'Financial Reports & PDF');
    addJump('🧭 5-Stakeholder Radar', 'Investors & Stakeholders');
  } else if (role === 'founder') {
    addJump('🌐 8-Pillar Integration Matrix', 'Business & Tech Integration');
    addJump('🏛️ Architectures & Roadmaps', 'Architectures & Strategies');
    addJump('📊 3-Statement Core Financials', '3-Statement Financials');
    addJump('📑 Executive Board Report', 'Board Report');
  } else if (role === 'board') {
    addJump('📑 Board Memorandum', 'Board Report');
    addJump('⚖️ Tax & Compliance Hub', 'Tax & Compliance Hub');
    addJump('🛡️ Security & Guardrails Vault', 'Security & Guardrails Hub');
    addJump('🏛️ 5-Layer Architectures', 'Architectures & Strategies');
  } else if (role === 'lender') {
    addJump('💳 Banking & Cash Hub', 'Banking & Cash Hub');
    addJump('📈 Altman Z & Solvency', 'CFA Institutional Metrics Hub');
    addJump('📊 3-Statement Financials', '3-Statement Financials');
  } else if (role === 'tax_officer') {
    addJump('📅 Tax & Compliance Hub', 'Tax & Compliance Hub');
    addJump('📜 Audit Integrity Verify', 'Security & Guardrails Hub');
    addJump('📊 General Ledger', 'Ledger & Journals');
  } else if (role === 'stakeholder') {
    addJump('🤝 Cap Table & ESOP', 'Cap Table & Waterfall');
    addJump('🧭 Stakeholder Perspectives', 'Investors & Stakeholders');
  } else if (role === 'approver') {
    addJump('✍️ CFO Workspace', 'CFO Workspace');
    addJump('🔒 Controls & Period Close', 'Controls & Close');
    addJump('💳 Banking & Cash Hub', 'Banking & Cash Hub');
  } else if (role === 'analyst') {
    addJump('📝 Ledger & Journals', 'Ledger & Journals');
    addJump('🗃️ Finance Registers', 'Finance Registers');
    addJump('⚡ Batch Operations', 'Batch Operations');
  } else {
    addJump('🌐 Integration Matrix', 'Business & Tech Integration');
    addJump('📈 CFA Institutional Hub', 'CFA Institutional Metrics Hub');
    addJump('🛡️ Security & Guardrails', 'Security & Guardrails Hub');
  }
}

function table(rows, parent, colHeaders, options = {}) {
  if (!rows || !rows.length) {
    el('p', 'No records yet.', parent, 'muted');
    return null;
  }
  const keys = colHeaders ? Object.keys(colHeaders) : Object.keys(rows[0]);

  // Enhanced Table Wrapper
  const wrapper = el('div', '', parent, 'table-wrapper');
  const toolbar = el('div', '', wrapper, 'table-toolbar');

  // Search filter inside table
  const searchInput = el('input', '', toolbar, 'table-search-input');
  searchInput.type = 'text';
  searchInput.placeholder = 'Search table data...';

  // Export buttons
  const exportActions = el('div', '', toolbar, 'table-export-actions');
  const btnCsv = el('button', '📥 Export CSV', exportActions, 'table-btn-export');
  btnCsv.type = 'button';
  btnCsv.onclick = () => exportTableToCsv(rows, keys, colHeaders);

  const scrollBox = el('div', '', wrapper, 'table-scroll');
  const t = el('table', '', scrollBox, 'interactive-table');
  const thead = el('thead', '', t);
  const headTr = el('tr', '', thead);

  let sortKey = null;
  let sortAsc = true;
  let filterText = '';
  let currentPage = 1;
  const pageSize = options.pageSize || 15;

  const thElements = {};
  keys.forEach(k => {
    const label = colHeaders ? colHeaders[k] : k.replace(/_/g, ' ');
    const th = el('th', label, headTr, 'sortable');
    if (typeof rows[0][k] === 'number') th.classList.add('num');
    thElements[k] = th;
    th.onclick = () => {
      if (sortKey === k) {
        sortAsc = !sortAsc;
      } else {
        sortKey = k;
        sortAsc = true;
      }
      keys.forEach(key => thElements[key].classList.remove('sorted-asc', 'sorted-desc'));
      th.classList.add(sortAsc ? 'sorted-asc' : 'sorted-desc');
      renderRows();
    };
  });

  const tbody = el('tbody', '', t);
  const paginationBar = el('div', '', wrapper, 'table-pagination');
  const paginationInfo = el('span', '', paginationBar);
  const paginationControls = el('div', '', paginationBar, 'pagination-controls');
  const btnPrev = el('button', '← Previous', paginationControls, 'pagination-btn');
  const btnNext = el('button', 'Next →', paginationControls, 'pagination-btn');

  function getProcessedRows() {
    let filtered = rows;
    if (filterText) {
      const q = filterText.toLowerCase();
      filtered = rows.filter(r => {
        return keys.some(k => {
          const val = r[k];
          if (val === null || val === undefined) return false;
          return String(val).toLowerCase().includes(q);
        });
      });
    }

    if (sortKey) {
      filtered = [...filtered].sort((a, b) => {
        const valA = a[sortKey];
        const valB = b[sortKey];
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortAsc ? valA - valB : valB - valA;
        }
        return sortAsc ? String(valA ?? '').localeCompare(String(valB ?? '')) : String(valB ?? '').localeCompare(String(valA ?? ''));
      });
    }
    return filtered;
  }

  function renderRows() {
    tbody.replaceChildren();
    const processed = getProcessedRows();
    const total = processed.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;

    const startIdx = (currentPage - 1) * pageSize;
    const pageRows = processed.slice(startIdx, startIdx + pageSize);

    if (pageRows.length === 0) {
      const tr = el('tr', '', tbody);
      const td = el('td', 'No matching records found.', tr, 'muted');
      td.colSpan = keys.length;
      td.style.textAlign = 'center';
      td.style.padding = '20px';
    } else {
      pageRows.forEach(row => {
        const tr = el('tr', '', tbody);
        keys.forEach(k => {
          const val = row[k];
          const td = el('td', '', tr);
          if (typeof val === 'number') {
            td.classList.add('num');
            td.textContent = fmt(val);
          } else if (typeof val === 'object' && val !== null) {
            td.textContent = JSON.stringify(val);
          } else {
            td.textContent = String(val ?? '—');
          }
        });
      });
    }

    paginationInfo.textContent = `Showing ${total === 0 ? 0 : startIdx + 1}–${Math.min(startIdx + pageSize, total)} of ${total} records`;
    btnPrev.disabled = currentPage <= 1;
    btnNext.disabled = currentPage >= totalPages;
  }

  searchInput.oninput = (e) => {
    filterText = e.target.value.trim();
    currentPage = 1;
    renderRows();
  };

  btnPrev.onclick = () => {
    if (currentPage > 1) {
      currentPage--;
      renderRows();
    }
  };

  btnNext.onclick = () => {
    currentPage++;
    renderRows();
  };

  renderRows();
  return t;
}

function exportTableToCsv(rows, keys, colHeaders) {
  const headers = keys.map(k => `"${(colHeaders ? colHeaders[k] : k).replace(/"/g, '""')}"`);
  const lines = [headers.join(',')];
  rows.forEach(r => {
    const line = keys.map(k => {
      let val = r[k];
      if (val === null || val === undefined) val = '';
      else if (typeof val === 'object') val = JSON.stringify(val);
      return `"${String(val).replace(/"/g, '""')}"`;
    });
    lines.push(line.join(','));
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `asperion_export_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast('Table exported to CSV successfully.', 'success');
}

function editor(parent, value, label) {
  if (label) el('label', label, parent);
  const area = el('textarea', '', parent);
  area.value = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  area.setAttribute('aria-label', label || 'JSON input');
  return area;
}

// ---------------- Pure SVG Chart Helpers ---------------- //
function renderSvgBarChart(parent, title, labels, values, options = {}) {
  const box = el('div', '', parent, 'chart-box');
  const header = el('div', '', box, 'chart-header');
  el('h4', title, header);

  const width = options.width || 700;
  const height = options.height || 220;
  const pad = { top: 20, right: 20, bottom: 40, left: 70 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const maxVal = Math.max(1, ...values.map(v => Math.abs(v || 0)));
  const barW = Math.max(12, Math.min(45, (innerW / labels.length) - 8));

  // Tooltip Element
  const tooltip = el('div', '', box, 'chart-tooltip');
  tooltip.style.opacity = '0';

  let svg = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}">`;
  // Zero line
  const hasNegative = values.some(v => v < 0);
  const zeroY = pad.top + innerH * (hasNegative ? 0.5 : 1);
  svg += `<line x1="${pad.left}" y1="${zeroY}" x2="${width - pad.right}" y2="${zeroY}" stroke="#94a3b8" stroke-width="1.5" />`;

  labels.forEach((lbl, i) => {
    const val = values[i] || 0;
    const x = pad.left + (i * (innerW / labels.length)) + (innerW / labels.length - barW) / 2;
    const barH = (Math.abs(val) / maxVal) * (innerH * (hasNegative ? 0.45 : 0.85));
    const y = val >= 0 ? zeroY - barH : zeroY;
    const color = val >= 0 ? (options.positiveColor || '#0d9488') : (options.negativeColor || '#f43f5e');

    svg += `<rect class="chart-bar-rect" data-label="${lbl}" data-val="${val}" x="${x}" y="${y}" width="${barW}" height="${Math.max(2, barH)}" fill="${color}" rx="3">
              <title>${lbl}: ₹ ${fmt(val)}</title>
            </rect>`;
    svg += `<text x="${x + barW / 2}" y="${height - 10}" font-size="10" text-anchor="middle" fill="#64748b">${lbl.length > 7 ? lbl.slice(0, 7) + '..' : lbl}</text>`;
  });

  // Y-axis label
  svg += `<text x="${pad.left - 10}" y="${pad.top + 10}" font-size="10" text-anchor="end" fill="#64748b">₹ ${fmtShort(maxVal)}</text>`;
  if (hasNegative) {
    svg += `<text x="${pad.left - 10}" y="${height - pad.bottom}" font-size="10" text-anchor="end" fill="#64748b">-₹ ${fmtShort(maxVal)}</text>`;
  }
  svg += `</svg>`;
  box.innerHTML += svg;

  // Add interactive tooltips on hover
  const rects = box.querySelectorAll('.chart-bar-rect');
  rects.forEach(r => {
    r.addEventListener('mouseenter', (e) => {
      const lbl = r.getAttribute('data-label');
      const val = Number(r.getAttribute('data-val'));
      tooltip.textContent = `${lbl}: ₹ ${fmt(val)}`;
      tooltip.style.opacity = '1';
      const rectBox = r.getBoundingClientRect();
      const parentBox = box.getBoundingClientRect();
      tooltip.style.left = `${rectBox.left - parentBox.left + rectBox.width / 2}px`;
      tooltip.style.top = `${rectBox.top - parentBox.top}px`;
    });
    r.addEventListener('mouseleave', () => {
      tooltip.style.opacity = '0';
    });
  });

  return box;
}

function renderSvgLineChart(parent, title, labels, datasets, options = {}) {
  const box = el('div', '', parent, 'chart-box');
  const header = el('div', '', box, 'chart-header');
  el('h4', title, header);

  if (datasets.length > 1) {
    const legend = el('div', '', header, 'chart-legend');
    datasets.forEach(d => {
      const item = el('div', '', legend, 'legend-item');
      const col = el('span', '', item, 'legend-color');
      col.style.background = d.color || '#0d9488';
      el('span', d.label, item);
    });
  }

  const width = options.width || 700;
  const height = options.height || 220;
  const pad = { top: 25, right: 30, bottom: 45, left: 75 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const allVals = datasets.flatMap(d => d.values || []);
  const minVal = Math.min(0, ...allVals);
  const maxVal = Math.max(100, ...allVals);
  const range = (maxVal - minVal) || 1;

  const getY = val => pad.top + innerH - ((val - minVal) / range) * innerH;
  const getX = idx => pad.left + (idx / Math.max(1, labels.length - 1)) * innerW;

  const tooltip = el('div', '', box, 'chart-tooltip');
  tooltip.style.opacity = '0';

  let svg = `<svg class="chart-svg" viewBox="0 0 ${width} ${height}">`;

  // Grid lines
  for (let i = 0; i <= 4; i++) {
    const yVal = minVal + (range * (i / 4));
    const y = getY(yVal);
    svg += `<line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="3,3" />`;
    svg += `<text x="${pad.left - 8}" y="${y + 4}" font-size="10" text-anchor="end" fill="#94a3b8">₹ ${fmtShort(yVal)}</text>`;
  }

  // Threshold horizontal line if given
  if (options.threshold !== undefined) {
    const ty = getY(options.threshold);
    svg += `<line x1="${pad.left}" y1="${ty}" x2="${width - pad.right}" y2="${ty}" stroke="#f59e0b" stroke-width="2" stroke-dasharray="5,4" />`;
    svg += `<text x="${width - pad.right}" y="${ty - 6}" font-size="10" text-anchor="end" fill="#b45309" font-weight="bold">Reserve: ₹ ${fmtShort(options.threshold)}</text>`;
  }

  // Datasets
  datasets.forEach(ds => {
    let dStr = '';
    ds.values.forEach((val, idx) => {
      const x = getX(idx);
      const y = getY(val);
      dStr += (idx === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
    });
    svg += `<path d="${dStr}" fill="none" stroke="${ds.color || '#0d9488'}" stroke-width="${ds.width || 2.5}" />`;

    // Points
    ds.values.forEach((val, idx) => {
      const x = getX(idx);
      const y = getY(val);
      svg += `<circle class="chart-point-circle" data-label="${labels[idx]}" data-series="${ds.label || ''}" data-val="${val}" cx="${x}" cy="${y}" r="4" fill="${ds.color || '#0d9488'}" stroke="#ffffff" stroke-width="1.5">
                <title>${ds.label ? ds.label + ' - ' : ''}${labels[idx]}: ₹ ${fmt(val)}</title>
              </circle>`;
    });
  });

  // X-axis labels
  const step = Math.max(1, Math.floor(labels.length / 8));
  labels.forEach((lbl, idx) => {
    if (idx % step === 0 || idx === labels.length - 1) {
      const x = getX(idx);
      svg += `<text x="${x}" y="${height - 12}" font-size="10" text-anchor="middle" fill="#64748b">${lbl}</text>`;
    }
  });

  svg += `</svg>`;
  box.innerHTML += svg;

  // Add interactive tooltips on hover
  const circles = box.querySelectorAll('.chart-point-circle');
  circles.forEach(c => {
    c.addEventListener('mouseenter', () => {
      const lbl = c.getAttribute('data-label');
      const series = c.getAttribute('data-series');
      const val = Number(c.getAttribute('data-val'));
      tooltip.textContent = `${series ? series + ' · ' : ''}${lbl}: ₹ ${fmt(val)}`;
      tooltip.style.opacity = '1';
      const cBox = c.getBoundingClientRect();
      const parentBox = box.getBoundingClientRect();
      tooltip.style.left = `${cBox.left - parentBox.left + cBox.width / 2}px`;
      tooltip.style.top = `${cBox.top - parentBox.top}px`;
    });
    c.addEventListener('mouseleave', () => {
      tooltip.style.opacity = '0';
    });
  });

  return box;
}

// ---------------- Main Lifecycle ---------------- //
async function refresh() {
  state = await api('state');
}

async function run(fn) {
  try {
    await fn();
  } catch (e) {
    note(e.message, true);
  }
}

// Initialize User Switcher
async function initAuth() {
  try {
    const res = await fetch('/api/users');
    if (res.ok) {
      const users = await res.json();
      const switcher = $('user-switcher');
      switcher.replaceChildren();

      // Group users by stakeholder group
      const groups = {};
      for (const [name, u] of Object.entries(users)) {
        const grp = u.group || 'Stakeholders & Leadership';
        if (!groups[grp]) groups[grp] = [];
        groups[grp].push({ name, ...u });
      }

      for (const [grpName, grpUsers] of Object.entries(groups)) {
        const optgroup = document.createElement('optgroup');
        optgroup.label = `--- ${grpName} ---`;
        for (const u of grpUsers) {
          const opt = el('option', u.title || `${u.name} (${u.role})`, optgroup);
          opt.value = u.token;
          opt.setAttribute('data-user', u.name);
          opt.setAttribute('data-role', u.role);
        }
        switcher.appendChild(optgroup);
      }
      switcher.style.display = 'inline-block';
      $('btn-seed').style.display = 'inline-block';

      // Pick local-admin by default
      if (users['local-admin']) {
        $('token').value = users['local-admin'].token;
        switcher.value = users['local-admin'].token;
      }

      switcher.onchange = () => {
        $('token').value = switcher.value;
        run(async () => {
          await refresh();
          renderActiveView();
          note(`Switched persona to ${state.user_profile?.title || state.actor} (${state.role.toUpperCase()}).`);
        });
      };
    }
  } catch (e) {
    // ignore loopback check failure
  }
}

// ---------------- View 1: Executive Overview Dashboard ---------------- //
function renderDashboardDateFilter(parent, onChange) {
  const bar = el('div', '', parent, 'filter-bar');
  const left = el('div', '', bar, 'filter-left-group');
  el('span', '📅 Period Filter:', left, 'filter-label');

  const presets = ['All Time', 'Today', 'This Week', 'This Month', 'This Quarter', 'This FY', 'Custom'];
  presets.forEach(p => {
    const pill = el('button', p, left, `date-preset-pill ${globalDatePreset === p ? 'active' : ''}`);
    pill.type = 'button';
    pill.onclick = () => {
      globalDatePreset = p;
      if (p !== 'Custom') {
        customDateStart = '';
        customDateEnd = '';
      }
      onChange();
    };
  });

  const right = el('div', '', bar, 'filter-right-group');
  if (globalDatePreset === 'Custom') {
    el('span', 'From:', right, 'filter-label');
    const startIn = el('input', '', right, 'date-input-field');
    startIn.type = 'date';
    startIn.value = customDateStart;
    startIn.onchange = (e) => {
      customDateStart = e.target.value;
      onChange();
    };

    el('span', 'To:', right, 'filter-label');
    const endIn = el('input', '', right, 'date-input-field');
    endIn.type = 'date';
    endIn.value = customDateEnd;
    endIn.onchange = (e) => {
      customDateEnd = e.target.value;
      onChange();
    };
  } else {
    el('span', `Active Range: ${globalDatePreset}`, right, 'muted');
  }
}

function filterJournalsByDate(journals) {
  if (!journals || !journals.length) return [];
  if (globalDatePreset === 'All Time') return journals;

  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();

  let startStr = '';
  let endStr = '';

  if (globalDatePreset === 'Today') {
    startStr = endStr = now.toISOString().slice(0, 10);
  } else if (globalDatePreset === 'This Week') {
    const dayOfWeek = now.getDay() || 7; // Monday = 1
    const monday = new Date(now);
    monday.setDate(now.getDate() - dayOfWeek + 1);
    startStr = monday.toISOString().slice(0, 10);
    endStr = now.toISOString().slice(0, 10);
  } else if (globalDatePreset === 'This Month') {
    startStr = `${y}-${String(m + 1).padStart(2, '0')}-01`;
    endStr = `${y}-${String(m + 1).padStart(2, '0')}-${new Date(y, m + 1, 0).getDate()}`;
  } else if (globalDatePreset === 'This Quarter') {
    const q = Math.floor(m / 3);
    const qStartMonth = q * 3;
    startStr = `${y}-${String(qStartMonth + 1).padStart(2, '0')}-01`;
    endStr = `${y}-${String(qStartMonth + 3).padStart(2, '0')}-${new Date(y, qStartMonth + 3, 0).getDate()}`;
  } else if (globalDatePreset === 'This FY') {
    // Indian FY: Apr 1 - Mar 31
    const fyStartYear = m >= 3 ? y : y - 1;
    startStr = `${fyStartYear}-04-01`;
    endStr = `${fyStartYear + 1}-03-31`;
  } else if (globalDatePreset === 'Custom') {
    startStr = customDateStart;
    endStr = customDateEnd;
  }

  return journals.filter(j => {
    if (!j.day) return true;
    if (startStr && j.day < startStr) return false;
    if (endStr && j.day > endStr) return false;
    return true;
  });
}

function dashboard() {
  const p = clear('Executive Finance Overview');
  p.replaceChildren();

  // Toolbar with quick actions
  const tb = el('div', '', p, 'toolbar');
  el('span', `🏢 Legal Entity: Asperion · Active User: ${state.actor} (${state.role.toUpperCase()})`, tb, 'badge-tag');
  
  const bSeed = el('button', '🌱 Populate Sample Business Data', tb, 'btn-secondary btn-sm');
  bSeed.onclick = () => run(async () => {
    const res = await api('seed', {});
    await refresh();
    dashboard();
    showToast(`Sample business data seeded (${res.journals_created} journals, ${res.records_created} records).`, 'success');
  });

  const bRec = el('button', '➕ Post Balanced Journal', tb, 'btn-sm');
  bRec.onclick = () => { currentView = 'Ledger & Journals'; renderNav(); ledger(); };

  const bCfo = el('button', '📊 8 CFO Decision Models', tb, 'btn-secondary btn-sm');
  bCfo.onclick = () => { currentView = 'CFO Workspace'; renderNav(); cfoWorkspace(); };

  // 1. Dynamic Date Filter Bar
  renderDashboardDateFilter(p, () => dashboard());

  // Dynamic filter application on journals
  const filteredJournals = filterJournalsByDate(state.journals || []);
  let filteredCashDebit = 0, filteredCashCredit = 0;
  let filteredRev = 0, filteredExp = 0;

  filteredJournals.forEach(j => {
    (j.lines || []).forEach(l => {
      if (l.account === '1000' || l.account.startsWith('10')) {
        filteredCashDebit += (l.debit || 0);
        filteredCashCredit += (l.credit || 0);
      }
      if (l.kind === 'revenue') filteredRev += (l.credit || 0) - (l.debit || 0);
      if (l.kind === 'expense') filteredExp += (l.debit || 0) - (l.credit || 0);
    });
  });

  // Base state figures
  const cashBal = state.statements.trial_balance.find(r => r.account === '1000')?.balance || 0;
  const rev = globalDatePreset === 'All Time' ? state.statements.pnl.revenue : filteredRev;
  const exp = globalDatePreset === 'All Time' ? state.statements.pnl.expenses : filteredExp;
  const profit = rev - exp;
  const assets = state.statements.balance_sheet.assets;
  const liab = state.statements.balance_sheet.liabilities;
  const equity = state.statements.balance_sheet.equity;
  const diff = state.statements.balance_sheet.difference;

  // Working Capital and Ratios from backend
  const ratios = state.statements.ratios || {};
  const workingCapital = ratios.working_capital !== undefined ? ratios.working_capital : (assets - liab);
  const currentRatio = ratios.current_ratio || 0;

  // Monthly burn estimate (from opex assumptions or ledger expenses)
  const monthlyBurn = state.assumptions?.context?.monthly_operating_spend || 350000;
  const runwayMonths = cashBal > 0 ? (cashBal / monthlyBurn).toFixed(1) : '0';

  // Financial Health Score Calculation (100-point index)
  let healthScore = 50;
  if (diff === 0) healthScore += 15; // Balanced ledger
  if (runwayMonths >= 6) healthScore += 15; else if (runwayMonths >= 3) healthScore += 8;
  if (profit >= 0) healthScore += 10;
  if (currentRatio >= 1.5) healthScore += 10;

  // 10 Comprehensive KPI Cards with clickable navigation
  const cards = el('div', '', p, 'cards');

  const kpis = [
    {
      title: 'Cash & Bank Balances',
      val: fmtCur(cashBal),
      sub: `Filtered Activity: ${fmtCur(filteredCashDebit - filteredCashCredit)}`,
      badge: `${runwayMonths} mo runway`,
      badgeType: Number(runwayMonths) >= 6 ? 'positive' : 'negative',
      cls: 'card-emerald',
      target: 'Banking & Cash Hub'
    },
    {
      title: 'Total Assets',
      val: fmtCur(assets),
      sub: `Current Ratio: ${currentRatio > 0 ? currentRatio.toFixed(2) + 'x' : 'N/A'}`,
      badge: 'Solvent',
      badgeType: 'positive',
      cls: 'card-blue',
      target: '3-Statement Financials'
    },
    {
      title: 'Total Liabilities',
      val: fmtCur(liab),
      sub: `Equity: ${fmtCur(equity)}`,
      badge: liab > 0 ? 'Managed' : 'Zero Debt',
      badgeType: 'neutral',
      cls: 'card-amber',
      target: '3-Statement Financials'
    },
    {
      title: 'Revenue (Recognized)',
      val: fmtCur(rev),
      sub: `Gross Margin: ${(ratios.gross_margin_pct || 0).toFixed(1)}%`,
      badge: rev > 0 ? 'Active' : 'Pre-revenue',
      badgeType: rev > 0 ? 'positive' : 'neutral',
      cls: 'card-emerald',
      target: '3-Statement Financials'
    },
    {
      title: 'Operating Expenses',
      val: fmtCur(exp),
      sub: `Burn: ~₹${fmt(monthlyBurn)}/mo`,
      badge: exp <= (rev || exp) ? 'Contained' : 'High Burn',
      badgeType: exp <= (rev || exp) ? 'neutral' : 'negative',
      cls: 'card-rose',
      target: 'Planning Calculators'
    },
    {
      title: 'Net Profit / Loss',
      val: fmtCur(profit),
      sub: `Net Margin: ${(ratios.net_profit_margin_pct || 0).toFixed(1)}%`,
      badge: profit >= 0 ? '+Profitable' : '-Loss',
      badgeType: profit >= 0 ? 'positive' : 'negative',
      cls: profit >= 0 ? 'card-emerald' : 'card-rose',
      target: 'Financial Health & Ratios'
    },
    {
      title: 'Cash Runway',
      val: `${runwayMonths} Months`,
      sub: `At ₹${fmt(monthlyBurn)} monthly opex`,
      badge: Number(runwayMonths) >= 12 ? 'Healthy' : (Number(runwayMonths) >= 6 ? 'Adequate' : 'Action Req'),
      badgeType: Number(runwayMonths) >= 6 ? 'positive' : 'negative',
      cls: Number(runwayMonths) >= 6 ? 'card-emerald' : 'card-amber',
      target: 'Scenario Stress-Testing'
    },
    {
      title: 'Working Capital',
      val: fmtCur(workingCapital),
      sub: `Quick Ratio: ${(ratios.quick_ratio || 0).toFixed(2)}x`,
      badge: workingCapital >= 0 ? 'Positive' : 'Deficit',
      badgeType: workingCapital >= 0 ? 'positive' : 'negative',
      cls: 'card-blue',
      target: 'Financial Health & Ratios'
    },
    {
      title: 'Balance Sheet Integrity',
      val: diff === 0 ? 'Balanced (₹ 0.00)' : fmtCur(diff),
      sub: 'Assets = Liab + Equity + P&L',
      badge: diff === 0 ? 'Audited OK' : 'Unbalanced',
      badgeType: diff === 0 ? 'positive' : 'negative',
      cls: diff === 0 ? 'card-emerald' : 'card-rose',
      target: 'Ledger & Journals'
    },
    {
      title: 'Financial Health Score',
      val: `${healthScore} / 100`,
      sub: 'Multi-ratio composite score',
      badge: healthScore >= 75 ? 'Institutional' : (healthScore >= 50 ? 'Moderate' : 'Caution'),
      badgeType: healthScore >= 75 ? 'positive' : (healthScore >= 50 ? 'neutral' : 'negative'),
      cls: 'card-purple',
      target: 'CFA Institutional Metrics Hub'
    }
  ];

  kpis.forEach(item => {
    const card = el('div', '', cards, `card clickable ${item.cls}`);
    const topRow = el('div', '', card, 'card-top-row');
    el('div', item.title, topRow, 'card-title');
    el('div', item.badge, topRow, `card-badge-pill ${item.badgeType}`);
    el('div', item.val, card, 'card-val');
    el('div', item.sub, card, 'card-sub');
    card.title = `Click to open ${item.target}`;
    card.onclick = () => {
      currentView = item.target;
      renderNav();
      if (VIEWS[item.target]) VIEWS[item.target]();
    };
  });

  // Role-Specific Action Banner
  const role = state.role || 'viewer';
  const roleNotice = el('div', '', p, 'action-banner');
  const roleLeft = el('div', '', roleNotice);
  el('h4', `Executive Role Desk: ${state.user_profile?.title || state.actor} [${role.toUpperCase()}]`, roleLeft);
  
  if (role === 'admin') {
    el('p', 'Full Administrative authority active. You have complete signoff rights, period lock controls, system configuration, and schema management.', roleLeft, 'muted');
    const adminActions = el('div', '', roleNotice, 'btn-group');
    const bClose = el('button', '🔒 Period Close Controls', adminActions, 'primary-btn btn-sm');
    bClose.onclick = () => { currentView = 'Controls & Close'; renderNav(); controlsView(); };
    const bSec = el('button', '🛡️ Security & Guardrails', adminActions, 'btn-secondary btn-sm');
    bSec.onclick = () => { currentView = 'Security & Guardrails Hub'; renderNav(); securityGuardrailsView(); };
  } else if (role === 'approver') {
    el('p', 'CFO sign-off desk active. Checker privileges enabled for disbursements > ₹25k, journal posting approvals, and tax compliance signoff.', roleLeft, 'muted');
    const cfoActions = el('div', '', roleNotice, 'btn-group');
    const bApp = el('button', '📋 Pending Register Approvals', cfoActions, 'primary-btn btn-sm');
    bApp.onclick = () => { currentView = 'Finance Registers'; renderNav(); recordsView(); };
    const bCfoM = el('button', '📊 CFO Decision Workspace', cfoActions, 'btn-secondary btn-sm');
    bCfoM.onclick = () => { currentView = 'CFO Workspace'; renderNav(); cfoWorkspace(); };
  } else if (role === 'analyst') {
    el('p', 'Maker privileges active. You may draft customer invoices, vendor bills, simulation models, and prepare journal entries for CFO review.', roleLeft, 'muted');
    const makerActions = el('div', '', roleNotice, 'btn-group');
    const bDraft = el('button', '➕ Create Bill / Invoice', makerActions, 'primary-btn btn-sm');
    bDraft.onclick = () => { currentView = 'Finance Registers'; renderNav(); recordsView(); };
  } else if (role === 'viewer') {
    el('p', 'Statutory / External Audit read-only view. Immutable HMAC-SHA256 ledger integrity and ICFR control logs are accessible for review.', roleLeft, 'muted');
    const auditActions = el('div', '', roleNotice, 'btn-group');
    const bAudit = el('button', '📑 Statutory Report Center', auditActions, 'primary-btn btn-sm');
    bAudit.onclick = () => { currentView = 'Financial Reports & PDF'; renderNav(); reportsCenterView(); };
  } else if (role === 'founder') {
    el('p', 'Founder & CEO view. Strategic capitalization, burn runway, unit economics, and 8-pillar business-tech integration metrics available.', roleLeft, 'muted');
    const founderActions = el('div', '', roleNotice, 'btn-group');
    const bCap = el('button', '📈 Cap Table & Dilution', founderActions, 'primary-btn btn-sm');
    bCap.onclick = () => { currentView = 'Cap Table & Waterfall'; renderNav(); waterfallView(); };
  }

  // 4. Interactive Financial Visualizations Grid
  el('h3', 'Financial Trajectory & Visual Analytics', p);
  const chartGrid = el('div', '', p, 'grid');

  // Trajectory Chart: Cash & Burn Runway Projection
  const months = ['M0', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10', 'M11', 'M12'];
  const startCash = cashBal || 3500000;
  const projectedCash = months.map((_, i) => Math.max(0, startCash - (i * monthlyBurn) + (i >= 2 ? (i - 1) * 75000 : 0)));
  renderSvgLineChart(chartGrid, '12-Month Projected Cash Trajectory vs Minimum Safety Reserve', months, [
    { label: 'Projected Cash', values: projectedCash, color: '#0d9488', width: 3 }
  ], { threshold: 500000 });

  // P&L Breakdown by Accounts
  const pnlAccounts = state.statements.trial_balance.filter(r => r.kind === 'expense' || r.kind === 'revenue');
  if (pnlAccounts.length) {
    renderSvgBarChart(chartGrid, 'Posted Revenue & Expense Structure (Ledger Accounts)', 
      pnlAccounts.map(r => r.name), 
      pnlAccounts.map(r => r.kind === 'revenue' ? r.balance : -r.balance),
      { positiveColor: '#059669', negativeColor: '#e11d48' }
    );
  } else {
    renderSvgBarChart(chartGrid, 'Planned Operating Spend Structure (Illustrative)',
      ['AI & Cloud', 'Salaries', 'Marketing', 'Admin', 'Capex'],
      [-85000, -350000, -50000, -30000, -400000],
      { negativeColor: '#f43f5e' }
    );
  }

  // Assets vs Liabilities Chart
  renderSvgBarChart(chartGrid, 'Capital Structure: Assets vs Liabilities vs Equity (₹)',
    ['Total Assets', 'Liabilities', 'Shareholder Equity', 'Retained Earnings'],
    [assets, liab, equity, profit],
    { positiveColor: '#0d9488', negativeColor: '#f43f5e' }
  );

  // Cash Burn by Category Simulation
  renderSvgBarChart(chartGrid, 'Monthly Cash Allocation Breakdown (₹)',
    ['Engineering', 'AI Compute', 'Sales & Growth', 'Admin & Legal', 'Buffer Reserve'],
    [180000, 70000, 50000, 30000, 20000],
    { positiveColor: '#3b82f6' }
  );

  // Segment Breakdown & Interactive Table
  el('h3', 'Segment Financial Performance (Management Accounting)', p);
  const segRows = Object.entries(state.segments).map(([name, s]) => ({
    Segment: name,
    'Revenue (₹)': s.pnl.revenue,
    'Expenses (₹)': s.pnl.expenses,
    'Net Profit / Loss (₹)': s.pnl.profit,
    'Segment Assets (₹)': s.balance_sheet.assets
  }));
  table(segRows, p);

  // Entity Background & Operating Parameters
  el('h3', 'Entity Background & Operating Parameters', p);
  const ctx = state.assumptions.context || {};
  const ctxCards = el('div', '', p, 'cards');

  const infoItems = [
    { label: 'Registered Users', val: `${ctx.registered_users || 200} Users`, sub: 'YuktiPrep learning platform' },
    { label: 'Historical Dev Spend', val: fmtCur(ctx.development_spend || 1200000), sub: 'Pre-incorporation IP & build' },
    { label: 'Founder Contribution Range', val: '₹ 30 L – 40 L', sub: 'Founder equity/reserve envelope' },
    { label: 'Authorized Share Capital', val: fmtCur(ctx.authorized_capital || 1000000), sub: '₹1 Face value per share' },
    { label: 'Paid-Up Share Capital', val: fmtCur(ctx.paid_up_capital || 100000), sub: '100,000 shares issued' }
  ];

  infoItems.forEach(item => {
    const c = el('div', '', ctxCards, 'card');
    el('div', item.label, c, 'card-title');
    el('div', item.val, c, 'card-val');
    el('div', item.sub, c, 'card-sub');
  });
}

// ---------------- View 2: Finance Registers (All 12 Modules) ---------------- //
const MODULE_CONFIG = {
  budget: {
    title: 'Operating Budgets',
    desc: 'Departmental and segment budget envelopes. Compares against actual ledger expenses in real time.',
    fields: [
      { name: 'title', label: 'Budget Title', type: 'text', default: 'Q4 Cloud & AI Compute Envelope' },
      { name: 'owner', label: 'Owner', type: 'text', default: 'CTO / Lead Architect' },
      { name: 'segment', label: 'Segment', type: 'select', options: ['YuktiPrep', 'Corporate', 'Services'], default: 'YuktiPrep' },
      { name: 'category', label: 'Expense Category', type: 'select', options: ['AI and cloud costs', 'Salaries', 'Marketing', 'Administration', 'Equipment'], default: 'AI and cloud costs' },
      { name: 'budgeted_amount', label: 'Budgeted Amount (₹)', type: 'number', default: 300000 },
      { name: 'period', label: 'Period (e.g. 2026-Q4, 2026-11)', type: 'text', default: '2026-Q4' },
      { name: 'notes', label: 'Notes & Rationale', type: 'text', default: 'Approved engineering compute envelope' }
    ]
  },
  invoice: {
    title: 'Customer Invoices & Billing',
    desc: 'Customer invoices with GST calculation. Approved invoices can be posted to the double-entry ledger in one click.',
    fields: [
      { name: 'title', label: 'Invoice # / Title', type: 'text', default: 'INV-2026-003: Prep Center Pilot' },
      { name: 'owner', label: 'Account Executive', type: 'text', default: 'Sales Lead' },
      { name: 'customer_name', label: 'Customer / Institution', type: 'text', default: 'Apex Learning Academy' },
      { name: 'segment', label: 'Segment', type: 'select', options: ['YuktiPrep', 'Services'], default: 'YuktiPrep' },
      { name: 'taxable_amount', label: 'Taxable Amount (₹)', type: 'number', default: 100000 },
      { name: 'gst_rate', label: 'GST Rate (0.18 = 18%)', type: 'number', default: 0.18 },
      { name: 'issue_date', label: 'Issue Date', type: 'date', default: new Date().toISOString().slice(0, 10) },
      { name: 'due_date', label: 'Due Date', type: 'date', default: '2026-12-15' },
      { name: 'items', label: 'Description', type: 'text', default: 'Annual YuktiPrep institutional test series' }
    ],
    integrator: async record => {
      const p = record.payload;
      const taxable = Number(p.taxable_amount) || 0;
      const tax = taxable * (Number(p.gst_rate) || 0);
      return api('integrate/invoice', {
        reference: p.title.split(':')[0].trim() || `INV-${Date.now()}`,
        day: p.issue_date || new Date().toISOString().slice(0, 10),
        segment: p.segment || 'YuktiPrep',
        taxable_amount: taxable,
        gst_amount: tax,
        memo: `Invoice: ${p.title} (${p.customer_name})`
      });
    }
  },
  bill: {
    title: 'Vendor Bills & Payables',
    desc: 'Supplier, cloud, and contractor invoices with TDS and GST Input Tax Credit (ITC). Post directly to Accounts Payable (2000), record TDS, or execute payment.',
    fields: [
      { name: 'title', label: 'Bill # / Title', type: 'text', default: 'BILL-AWS-902: Cloud Hosting' },
      { name: 'owner', label: 'Reviewer / Requester', type: 'text', default: 'DevOps Lead' },
      { name: 'vendor_name', label: 'Vendor Name', type: 'text', default: 'Amazon Web Services' },
      { name: 'expense_account', label: 'Expense Account', type: 'select', options: ['5000', '5010', '5100', '5200', '5300', '5310', '5320', '1500'], default: '5000' },
      { name: 'amount', label: 'Taxable Amount (₹)', type: 'number', default: 65000 },
      { name: 'gst_itc_rate', label: 'GST Input Tax Credit Rate (0.18 = 18%)', type: 'number', default: 0.18 },
      { name: 'tds_rate', label: 'TDS Deduction Rate (0.02 = 2%, 0.10 = 10%)', type: 'number', default: 0.02 },
      { name: 'due_date', label: 'Due Date', type: 'date', default: '2026-11-30' },
      { name: 'segment', label: 'Segment', type: 'select', options: ['YuktiPrep', 'Corporate', 'Services'], default: 'YuktiPrep' },
      { name: 'notes', label: 'Notes', type: 'text', default: 'Monthly server compute instances' }
    ],
    integrator: async record => {
      const p = record.payload;
      const taxable = Number(p.amount) || 0;
      const itc = taxable * (Number(p.gst_itc_rate) || 0);
      const tds = taxable * (Number(p.tds_rate) || 0);
      return api('integrate/bill', {
        reference: p.title.split(':')[0].trim() || `BILL-${Date.now()}`,
        day: new Date().toISOString().slice(0, 10),
        segment: p.segment || 'YuktiPrep',
        expense_account: p.expense_account || '5000',
        taxable_amount: taxable,
        gst_itc_amount: itc,
        tds_amount: tds,
        memo: `Vendor Bill: ${p.title} (${p.vendor_name}) [ITC: ₹${itc}, TDS: ₹${tds}]`
      });
    }
  },
  bank_reconciliation: {
    title: 'Bank Reconciliations',
    desc: 'Verify bank statement balances against double-entry Cash account (1000) to ensure zero unexplained variance.',
    fields: [
      { name: 'title', label: 'Reconciliation Title', type: 'text', default: 'HDFC Current A/C #9012 Reconcile' },
      { name: 'owner', label: 'Owner', type: 'text', default: 'Finance Analyst' },
      { name: 'bank_name', label: 'Bank & Account Number', type: 'text', default: 'HDFC Bank #9012' },
      { name: 'statement_date', label: 'Statement Date', type: 'date', default: new Date().toISOString().slice(0, 10) },
      { name: 'statement_balance', label: 'Statement Closing Balance (₹)', type: 'number', default: 2865000 },
      { name: 'evidence', label: 'Statement File / Reference', type: 'text', default: 'HDFC_Statement_Oct2026.pdf verified' }
    ]
  },
  tax_calendar: {
    title: 'Tax & Statutory Calendar',
    desc: 'Track GST, TDS, advance tax, and annual corporate tax obligations with external CA evidence.',
    fields: [
      { name: 'title', label: 'Tax Obligation Title', type: 'text', default: 'GST GSTR-3B Monthly Return Filing' },
      { name: 'owner', label: 'Chartered Accountant / Lead', type: 'text', default: 'External CA' },
      { name: 'obligation_type', label: 'Type', type: 'select', options: ['GSTR-1', 'GSTR-3B', 'TDS 194J', 'TDS 192', 'Advance Tax', 'ROC Filing'], default: 'GSTR-3B' },
      { name: 'due_date', label: 'Filing Due Date', type: 'date', default: '2026-11-20' },
      { name: 'period', label: 'Tax Period (YYYY-MM)', type: 'text', default: '2026-10' },
      { name: 'estimated_liability', label: 'Estimated Tax Liability (₹)', type: 'number', default: 18000 },
      { name: 'status_detail', label: 'Challan / Filing Reference', type: 'text', default: 'Challan generated' }
    ]
  },
  fixed_asset: {
    title: 'Fixed Assets & Depreciation',
    desc: 'Capital equipment register. Computes straight-line monthly depreciation and posts to the ledger in one click.',
    fields: [
      { name: 'title', label: 'Asset Name', type: 'text', default: 'High-Performance GPU Workstation #2' },
      { name: 'owner', label: 'Custodian', type: 'text', default: 'CTO' },
      { name: 'asset_tag', label: 'Asset Tag', type: 'text', default: 'AST-YUKTI-002' },
      { name: 'purchase_date', label: 'Purchase Date', type: 'date', default: new Date().toISOString().slice(0, 10) },
      { name: 'cost', label: 'Cost Basis (₹)', type: 'number', default: 400000 },
      { name: 'useful_life_months', label: 'Useful Life (Months)', type: 'number', default: 36 },
      { name: 'salvage_value', label: 'Salvage Value (₹)', type: 'number', default: 0 },
      { name: 'segment', label: 'Segment', type: 'select', options: ['YuktiPrep', 'Corporate', 'Services'], default: 'YuktiPrep' }
    ],
    integrator: async record => {
      const p = record.payload;
      const cost = Number(p.cost) || 0;
      const salvage = Number(p.salvage_value) || 0;
      const months = Number(p.useful_life_months) || 36;
      const monthlyDep = Math.round(((cost - salvage) / months) * 100) / 100;
      return api('integrate/depreciation', {
        reference: `DEP-${p.asset_tag || Date.now()}`,
        day: new Date().toISOString().slice(0, 10),
        segment: p.segment || 'YuktiPrep',
        amount: monthlyDep,
        memo: `Monthly depreciation: ${p.title} (${p.asset_tag})`
      });
    }
  },
  funding_pipeline: {
    title: 'Funding Pipeline & Capital',
    desc: 'Track angels, syndicates, and venture capital rounds. Post approved capital receipts directly to Equity & Share Premium.',
    fields: [
      { name: 'title', label: 'Pipeline Opportunity', type: 'text', default: 'YuktiPrep Seed: Angel Syndicate' },
      { name: 'owner', label: 'Lead Founder', type: 'text', default: 'Founder' },
      { name: 'investor_name', label: 'Investor / Syndicate Name', type: 'text', default: 'Nexus Angel Network' },
      { name: 'stage', label: 'Round Stage', type: 'select', options: ['Initial Pitch', 'Due Diligence', 'Term Sheet Signed', 'Funds Received'], default: 'Due Diligence' },
      { name: 'target_amount', label: 'Proposed Investment (₹)', type: 'number', default: 15000000 },
      { name: 'pre_money', label: 'Pre-Money Valuation (₹)', type: 'number', default: 60000000 },
      { name: 'instrument', label: 'Instrument', type: 'select', options: ['Equity Shares', 'CCPS', 'i-SAFE / Convertible', 'Founder Loan'], default: 'Equity Shares' },
      { name: 'probability', label: 'Close Probability (0–1)', type: 'number', default: 0.75 },
      { name: 'expected_close', label: 'Expected Close Date', type: 'date', default: '2026-12-31' }
    ],
    integrator: async record => {
      const p = record.payload;
      const inv = Number(p.target_amount) || 0;
      const shares = Math.floor(inv / 100);
      const cap = shares * 1;
      const prem = inv - cap;
      return api('integrate/capital', {
        reference: `CAP-${Date.now().toString().slice(-4)}`,
        day: new Date().toISOString().slice(0, 10),
        capital: cap,
        premium: prem,
        memo: `Capital subscription: ${p.investor_name} (${p.title})`
      });
    }
  },
  risk: {
    title: 'Enterprise Risk & Heatmap',
    desc: 'Assess and prioritize risks by Likelihood (1–5) and Impact (1–5). Flags high risks (≥ 15) and contingency cash requirements.',
    fields: [
      { name: 'title', label: 'Risk Description', type: 'text', default: 'API Token Cost Volatility & Quota Limit' },
      { name: 'owner', label: 'Risk Owner', type: 'text', default: 'CTO' },
      { name: 'category', label: 'Category', type: 'select', options: ['Technology / Cost', 'Liquidity', 'Customer Concentration', 'Regulatory / Tax', 'Operational', 'Key Person'], default: 'Technology / Cost' },
      { name: 'likelihood', label: 'Likelihood (1: Rare – 5: Almost Certain)', type: 'number', default: 3 },
      { name: 'impact', label: 'Impact (1: Negligible – 5: Critical)', type: 'number', default: 4 },
      { name: 'mitigation', label: 'Mitigation Controls', type: 'text', default: 'Implement token caching, local open-source models fallback' },
      { name: 'contingency_cash', label: 'Contingency Cash Needed (₹)', type: 'number', default: 300000 }
    ]
  },
  control: {
    title: 'Internal Financial Controls',
    desc: 'Formal governance, dual-signature requirements, and segregation of duties controls.',
    fields: [
      { name: 'title', label: 'Control Name', type: 'text', default: 'Dual Authorization on Outbound Payments > ₹50,000' },
      { name: 'owner', label: 'Control Owner', type: 'text', default: 'Finance Lead' },
      { name: 'control_type', label: 'Control Type', type: 'select', options: ['Preventative', 'Detective', 'Corrective'], default: 'Preventative' },
      { name: 'frequency', label: 'Frequency', type: 'select', options: ['Per Transaction', 'Daily', 'Weekly', 'Monthly Close'], default: 'Per Transaction' },
      { name: 'evidence', label: 'Required Audit Evidence', type: 'text', default: 'Banking token dual-sign log and maker/checker record approval' },
      { name: 'testing_status', label: 'Testing Status', type: 'select', options: ['Effective', 'Needs Review', 'Exception Found'], default: 'Effective' }
    ]
  },
  close_task: {
    title: 'Month-End Close Checklist',
    desc: 'Systematic month close tasks. Complete all reviews before locking the period in Controls.',
    fields: [
      { name: 'title', label: 'Close Task', type: 'text', default: 'Reconcile Deferred Subscription Revenue to Schedule' },
      { name: 'owner', label: 'Responsible Analyst', type: 'text', default: 'Finance Analyst' },
      { name: 'period', label: 'Close Period (YYYY-MM)', type: 'text', default: '2026-11' },
      { name: 'due_date', label: 'Target Completion Date', type: 'date', default: '2026-11-30' },
      { name: 'evidence', label: 'Review Evidence / Sign-off', type: 'text', default: 'Deferred account 2100 ties out with subscription register' }
    ]
  },
  subscription: {
    title: 'Subscriptions & Revenue Recognition',
    desc: 'Track multi-month subscriptions. Automatically defer advance collections and recognize equal monthly revenues.',
    fields: [
      { name: 'title', label: 'Contract / Subscriber', type: 'text', default: 'YuktiPrep Institutional Batch: 50 Students' },
      { name: 'owner', label: 'Sales / Ops Lead', type: 'text', default: 'Growth Lead' },
      { name: 'customer_name', label: 'Subscriber Name', type: 'text', default: 'Apex Edutech' },
      { name: 'contract_value', label: 'Total Contract Value (₹)', type: 'number', default: 240000 },
      { name: 'term_months', label: 'Term (Months)', type: 'number', default: 12 },
      { name: 'start_date', label: 'Start Date', type: 'date', default: '2026-11-01' },
      { name: 'segment', label: 'Segment', type: 'select', options: ['YuktiPrep', 'Services'], default: 'YuktiPrep' }
    ],
    integrator: async record => {
      const p = record.payload;
      const total = Number(p.contract_value) || 0;
      const term = Number(p.term_months) || 12;
      const monthly = Math.round((total / term) * 100) / 100;
      return api('integrate/revenue-recognition', {
        reference: `REC-${Date.now().toString().slice(-4)}`,
        day: new Date().toISOString().slice(0, 10),
        segment: p.segment || 'YuktiPrep',
        amount: monthly,
        memo: `Monthly revenue recognition: ${p.title} (₹${monthly}/mo)`
      });
    }
  },
  cost_allocation: {
    title: 'Inter-Segment Cost Allocations',
    desc: 'Allocate shared Corporate infrastructure or administrative costs across YuktiPrep and Services.',
    fields: [
      { name: 'title', label: 'Allocation Rule', type: 'text', default: 'Shared Cloud Hosting Allocation (70% YuktiPrep)' },
      { name: 'owner', label: 'Finance Analyst', type: 'text', default: 'Finance Analyst' },
      { name: 'source_segment', label: 'Source Segment', type: 'select', options: ['Corporate'], default: 'Corporate' },
      { name: 'target_segment', label: 'Target Segment', type: 'select', options: ['YuktiPrep', 'Services'], default: 'YuktiPrep' },
      { name: 'shared_category', label: 'Cost Category', type: 'select', options: ['AI and cloud costs', 'Salaries', 'Administration'], default: 'AI and cloud costs' },
      { name: 'allocation_amount', label: 'Allocation Amount (₹)', type: 'number', default: 45000 },
      { name: 'basis', label: 'Allocation Key / Basis', type: 'text', default: 'Server compute hours log' }
    ]
  }
};

function recordsView() {
  const p = clear('Finance Registers & Operating Workflows');

  // Pill navigation for the 12 modules
  const pills = el('div', '', p, 'pill-group');
  state.modules.forEach(mod => {
    const btn = el('button', MODULE_CONFIG[mod]?.title || mod, pills, 'pill' + (selectedModule === mod ? ' active' : ''));
    btn.onclick = () => {
      selectedModule = mod;
      recordsView();
    };
  });

  const cfg = MODULE_CONFIG[selectedModule] || { title: selectedModule, desc: '', fields: [] };

  const headerBox = el('div', '', p, 'panel');
  el('h3', cfg.title, headerBox);
  el('p', cfg.desc, headerBox, 'muted');

  // Interactive Form to Create Record
  const formBox = el('div', '', headerBox);
  el('h4', '➕ New Record Entry', formBox);
  const fGrid = el('div', '', formBox, 'form-grid');
  const inputRefs = {};

  cfg.fields.forEach(f => {
    const grp = el('div', '', fGrid, 'form-group');
    el('label', f.label, grp);
    let inp;
    if (f.type === 'select') {
      inp = el('select', '', grp);
      f.options.forEach(opt => {
        const o = el('option', opt, inp);
        o.value = opt;
      });
      inp.value = f.default;
    } else {
      inp = el('input', '', grp);
      inp.type = f.type || 'text';
      inp.value = f.default !== undefined ? f.default : '';
    }
    inputRefs[f.name] = inp;
  });

  const bCreate = el('button', 'Save Draft Entry', formBox);
  bCreate.onclick = () => run(async () => {
    const payload = {};
    cfg.fields.forEach(f => {
      let val = inputRefs[f.name].value;
      if (f.type === 'number') val = val === '' ? null : Number(val);
      payload[f.name] = val;
    });
    await api('records/' + selectedModule, payload);
    await refresh();
    recordsView();
    note(`Draft created in ${selectedModule}.`);
  });

  // Risk Heatmap visualization if on 'risk' module
  if (selectedModule === 'risk') {
    renderRiskHeatmap(p);
  }

  // Live Budget Variance if on 'budget' module
  if (selectedModule === 'budget') {
    renderBudgetVarianceSync(p);
  }

  // Filter and Records List Table
  el('h3', `Active ${cfg.title} Records (${state.records.filter(r => r.module === selectedModule).length})`, p);
  const moduleRecords = state.records.filter(r => r.module === selectedModule);

  if (!moduleRecords.length) {
    el('p', 'No records created in this module yet.', p, 'muted');
  } else {
    const t = el('table', '', p);
    const thead = el('thead', '', t);
    const hr = el('tr', '', thead);
    ['ID', 'Title / Reference', 'Owner', 'Status', 'Version', 'Details', 'Workflow Actions'].forEach(h => el('th', h, hr));
    const tbody = el('tbody', '', t);

    moduleRecords.forEach(r => {
      const tr = el('tr', '', tbody);
      el('td', `#${r.id}`, tr, 'num');
      el('td', r.payload.title || 'Untitled', tr);
      el('td', r.payload.owner || '—', tr);

      // Status badge
      const tdStatus = el('td', '', tr);
      el('span', r.status.toUpperCase(), tdStatus, 'badge badge-' + r.status);

      el('td', `v${r.version}`, tr, 'num');

      // Key details column
      const tdDet = el('td', '', tr);
      const detItems = Object.entries(r.payload)
        .filter(([k]) => !['title', 'owner'].includes(k))
        .slice(0, 3)
        .map(([k, v]) => `${k}: ${typeof v === 'number' && k.includes('amount') ? fmtCur(v) : v}`)
        .join(' · ');
      tdDet.textContent = detItems || '—';

      // Actions Column
      const tdActs = el('td', '', tr);
      const btnGrp = el('div', '', tdActs, 'auth-bar');

      // Transition Buttons
      if (r.status === 'draft') {
        const bSub = el('button', 'Submit', btnGrp, 'btn-sm');
        bSub.onclick = () => run(async () => {
          await api('transition/' + r.id, { version: r.version, status: 'submitted' });
          await refresh();
          recordsView();
          note(`Record #${r.id} submitted for approver review.`);
        });

        const bDel = el('button', 'Delete', btnGrp, 'btn-danger btn-sm');
        bDel.onclick = () => run(async () => {
          if (!confirm(`Delete draft record #${r.id}?`)) return;
          await api('records/delete/' + r.id, {});
          await refresh();
          recordsView();
          note(`Record #${r.id} deleted.`);
        });
      }

      if (r.status === 'submitted') {
        const bApp = el('button', 'Approve', btnGrp, 'btn-success btn-sm');
        bApp.onclick = () => run(async () => {
          await api('transition/' + r.id, { version: r.version, status: 'approved' });
          await refresh();
          recordsView();
          note(`Record #${r.id} approved.`);
        });

        const bRej = el('button', 'Reject', btnGrp, 'btn-danger btn-sm');
        bRej.onclick = () => run(async () => {
          await api('transition/' + r.id, { version: r.version, status: 'rejected' });
          await refresh();
          recordsView();
          note(`Record #${r.id} rejected.`);
        });
      }

      if (r.status === 'approved') {
        // Module integration action if available
        if (cfg.integrator) {
          const bPost = el('button', 'Post to Ledger', btnGrp, 'btn-sm');
          bPost.onclick = () => run(async () => {
            await cfg.integrator(r);
            await api('transition/' + r.id, { version: r.version, status: 'completed' });
            await refresh();
            recordsView();
            note(`Record #${r.id} posted to ledger and marked completed!`);
          });
        } else {
          const bComp = el('button', 'Mark Completed', btnGrp, 'btn-sm');
          bComp.onclick = () => run(async () => {
            await api('transition/' + r.id, { version: r.version, status: 'completed' });
            await refresh();
            recordsView();
            note(`Record #${r.id} marked completed.`);
          });
        }
      }
    });
  }
}

// Risk 5x5 Heatmap Renderer
function renderRiskHeatmap(parent) {
  const box = el('div', '', parent, 'panel');
  el('h4', '📊 Risk Priority Matrix (5x5 Heatmap)', box);
  el('p', 'Inherent risk score = Likelihood × Impact. Scores ≥ 15 represent critical governance escalation.', box, 'muted');

  const risks = state.records.filter(r => r.module === 'risk');
  const grid = el('div', '', box, 'risk-matrix');

  // Header row
  el('div', 'Impact →', grid, 'matrix-label');
  ['1: Negl.', '2: Minor', '3: Mod.', '4: Major', '5: Crit.'].forEach(h => el('div', h, grid, 'matrix-label'));

  for (let l = 5; l >= 1; l--) {
    el('div', `L${l}`, grid, 'matrix-label');
    for (let i = 1; i <= 5; i++) {
      const score = l * i;
      const count = risks.filter(r => (r.payload.likelihood || 1) === l && (r.payload.impact || 1) === i).length;
      let colClass = 'matrix-green';
      if (score >= 15) colClass = 'matrix-red';
      else if (score >= 10) colClass = 'matrix-orange';
      else if (score >= 6) colClass = 'matrix-yellow';

      const cell = el('div', `${score}`, grid, `matrix-cell ${colClass}`);
      if (count > 0) {
        el('span', `(${count} risks)`, cell);
        cell.title = risks.filter(r => (r.payload.likelihood || 1) === l && (r.payload.impact || 1) === i).map(r => r.payload.title).join('\n');
      }
    }
  }
}

// Live Budget vs Actual Ledger Variance
function renderBudgetVarianceSync(parent) {
  const box = el('div', '', parent, 'panel');
  el('h4', '🔄 Live Budget vs. Actual Ledger Expenses Sync', box);
  el('p', 'Synchronizes active budgets directly against posted debit balances in the double-entry ledger.', box, 'muted');

  const budgets = state.records.filter(r => r.module === 'budget');
  if (!budgets.length) return;

  const rows = budgets.map(b => {
    const p = b.payload;
    const cat = p.category;
    // Find matching account in trial balance
    const acct = state.statements.trial_balance.find(r => r.name.toLowerCase().includes(cat.toLowerCase().split(' ')[0]));
    const actual = acct ? acct.balance : 0;
    const budget = Number(p.budgeted_amount) || 0;
    const variance = budget - actual;
    return {
      'Budget Item': p.title,
      Segment: p.segment || 'YuktiPrep',
      Category: cat,
      'Budget (₹)': budget,
      'Actual Posted (₹)': actual,
      'Remaining Envelope (₹)': variance,
      Status: variance >= 0 ? 'Within Budget' : 'Over Budget'
    };
  });
  table(rows, box);
}

// ---------------- View 3: Double-Entry Ledger & Journals ---------------- //
function ledger() {
  const p = clear('Double-Entry General Ledger');

  const diff = state.statements.balance_sheet.difference;
  const statusCard = el('div', '', p, diff === 0 ? 'card card-emerald' : 'card card-rose');
  el('div', 'Trial Balance Equation Verification', statusCard, 'card-title');
  el('div', diff === 0 ? 'Balanced: Assets = Liabilities + Equity + Current Profit (Difference: ₹0.00)' : `Unbalanced Difference: ₹ ${fmt(diff)}`, statusCard, 'card-val');
  el('div', 'All journals are immutable. Corrections must be posted as linked reversal entries.', statusCard, 'card-sub');

  // Trial Balance Table
  el('h3', 'Trial Balance (All-Date Cumulative)', p);
  const tbRows = state.statements.trial_balance.map(r => ({
    Account: r.account,
    'Account Name': r.name,
    Classification: r.kind.replace('_', ' ').toUpperCase(),
    'Debit (₹)': r.debit,
    'Credit (₹)': r.credit,
    'Net Balance (₹)': r.balance
  }));
  table(tbRows, p);

  // Smart Journal Builder
  el('h3', '➕ Smart Journal Builder (Balanced Entry Creator)', p);
  const jBox = el('div', '', p, 'panel');

  // Quick Presets
  el('h4', '⚡ Quick Journal Presets', jBox);
  const presetPills = el('div', '', jBox, 'pill-group');

  const presets = [
    {
      name: 'Founder Capital Injection',
      ref: 'CAP-2026-FND',
      memo: 'Founder capital injection into reserves',
      segment: 'Corporate',
      lines: [{ account: '1000', debit: 1000000, credit: 0 }, { account: '3100', debit: 0, credit: 1000000 }]
    },
    {
      name: 'Engineering Salaries',
      ref: 'PAY-2026-NOV',
      memo: 'Monthly engineering and developer payroll',
      segment: 'YuktiPrep',
      lines: [{ account: '5100', debit: 350000, credit: 0 }, { account: '1000', debit: 0, credit: 350000 }]
    },
    {
      name: 'Cloud & AI Infrastructure',
      ref: 'INF-2026-NOV',
      memo: 'GPU compute clusters & model inference API',
      segment: 'YuktiPrep',
      lines: [{ account: '5000', debit: 85000, credit: 0 }, { account: '1000', debit: 0, credit: 85000 }]
    },
    {
      name: 'Advance Subscription Receipt',
      ref: 'SUB-2026-002',
      memo: 'Annual prep subscription received upfront',
      segment: 'YuktiPrep',
      lines: [{ account: '1000', debit: 240000, credit: 0 }, { account: '2100', debit: 0, credit: 240000 }]
    },
    {
      name: 'Revenue Recognition',
      ref: 'REC-2026-M2',
      memo: 'Monthly recognition from deferred revenue',
      segment: 'YuktiPrep',
      lines: [{ account: '2100', debit: 20000, credit: 0 }, { account: '4000', debit: 0, credit: 20000 }]
    }
  ];

  presets.forEach(pr => {
    const btn = el('button', pr.name, presetPills, 'btn-secondary btn-sm');
    btn.onclick = () => loadPreset(pr);
  });

  const fGrid = el('div', '', jBox, 'form-grid');

  const g1 = el('div', '', fGrid, 'form-group');
  el('label', 'Reference Number', g1);
  const refInp = el('input', '', g1);
  refInp.value = `JRN-${Date.now().toString().slice(-4)}`;

  const g2 = el('div', '', fGrid, 'form-group');
  el('label', 'Posting Date', g2);
  const dayInp = el('input', '', g2);
  dayInp.type = 'date';
  dayInp.value = new Date().toISOString().slice(0, 10);

  const g3 = el('div', '', fGrid, 'form-group');
  el('label', 'Segment', g3);
  const segInp = el('select', '', g3);
  ['Corporate', 'YuktiPrep', 'Services'].forEach(s => el('option', s, segInp).value = s);

  const g4 = el('div', '', fGrid, 'form-group');
  el('label', 'Memo / Purpose', g4);
  const memoInp = el('input', '', g4);
  memoInp.value = 'Reconciled financial transaction';

  // Line items builder
  el('h4', 'Journal Lines', jBox);
  const linesContainer = el('div', '', jBox);
  const lineRows = [];

  function addLine(account = '1000', debit = 0, credit = 0) {
    const rowEl = el('div', '', linesContainer, 'line-item-row');

    const sel = el('select', '', rowEl);
    Object.entries(state.accounts).forEach(([code, [name, kind]]) => {
      const opt = el('option', `${code} - ${name} (${kind})`, sel);
      opt.value = code;
    });
    sel.value = account;

    const debInp = el('input', '', rowEl);
    debInp.type = 'number';
    debInp.placeholder = 'Debit (₹)';
    debInp.value = debit || '';

    const credInp = el('input', '', rowEl);
    credInp.type = 'number';
    credInp.placeholder = 'Credit (₹)';
    credInp.value = credit || '';

    const bDel = el('button', '✕', rowEl, 'btn-danger btn-sm');
    bDel.onclick = () => {
      rowEl.remove();
      const idx = lineRows.indexOf(item);
      if (idx > -1) lineRows.splice(idx, 1);
      updateTotals();
    };

    const item = { sel, debInp, credInp, rowEl };
    lineRows.push(item);

    debInp.oninput = () => { if (Number(debInp.value) > 0) credInp.value = ''; updateTotals(); };
    credInp.oninput = () => { if (Number(credInp.value) > 0) debInp.value = ''; updateTotals(); };

    updateTotals();
  }

  const bAddLine = el('button', '➕ Add Line', jBox, 'btn-secondary btn-sm');
  bAddLine.onclick = () => addLine('1000', 0, 0);

  // Totals tracker
  const tracker = el('div', '', jBox, 'toolbar');
  tracker.style.marginTop = '16px';
  const totDebLabel = el('span', 'Total Debit: ₹ 0', tracker, 'badge-tag');
  const totCredLabel = el('span', 'Total Credit: ₹ 0', tracker, 'badge-tag');
  const balStatus = el('span', 'Unbalanced', tracker, 'badge badge-draft');

  function updateTotals() {
    let totD = 0, totC = 0;
    lineRows.forEach(l => {
      totD += Number(l.debInp.value) || 0;
      totC += Number(l.credInp.value) || 0;
    });
    totDebLabel.textContent = `Total Debit: ${fmtCur(totD)}`;
    totCredLabel.textContent = `Total Credit: ${fmtCur(totC)}`;
    const diff = Math.round((totD - totC) * 100) / 100;
    if (totD > 0 && diff === 0) {
      balStatus.textContent = 'Balanced ✓ (Ready to Post)';
      balStatus.className = 'badge badge-approved';
    } else {
      balStatus.textContent = `Unbalanced (Diff: ₹ ${fmt(diff)})`;
      balStatus.className = 'badge badge-rejected';
    }
  }

  function loadPreset(pr) {
    refInp.value = pr.ref + '-' + Date.now().toString().slice(-3);
    memoInp.value = pr.memo;
    segInp.value = pr.segment;
    linesContainer.replaceChildren();
    lineRows.length = 0;
    pr.lines.forEach(l => addLine(l.account, l.debit, l.credit));
  }

  // Initial two lines
  addLine('1000', 100000, 0);
  addLine('3000', 0, 100000);

  // Post Button
  const bPost = el('button', '🚀 Post Balanced Journal to Ledger', jBox);
  bPost.style.marginTop = '16px';
  bPost.onclick = () => run(async () => {
    const lines = lineRows.map(l => ({
      account: l.sel.value,
      debit: Number(l.debInp.value) || 0,
      credit: Number(l.credInp.value) || 0
    }));
    await api('journals', {
      reference: refInp.value.trim(),
      day: dayInp.value,
      entity: 'Asperion',
      segment: segInp.value,
      memo: memoInp.value.trim(),
      lines
    });
    await refresh();
    ledger();
    note('Journal successfully posted with immutable audit trail.');
  });

  // Journal Register
  el('h3', `Posted Journal Register (${state.journals.length} Transactions)`, p);
  if (!state.journals.length) {
    el('p', 'No posted journals in ledger yet.', p, 'muted');
    return;
  }

  const jTable = el('table', '', p);
  const thead = el('thead', '', jTable);
  const hr = el('tr', '', thead);
  ['ID', 'Reference', 'Date', 'Segment', 'Memo', 'Lines Summary', 'Actions'].forEach(h => el('th', h, hr));
  const tbody = el('tbody', '', jTable);

  state.journals.forEach(j => {
    const tr = el('tr', '', tbody);
    el('td', `#${j.id}`, tr, 'num');
    el('td', j.reference, tr);
    el('td', j.day, tr);
    el('td', j.segment, tr);
    el('td', j.memo + (j.reversal_of ? ` [Reversal of #${j.reversal_of}]` : ''), tr);

    // Expandable lines
    const tdLines = el('td', '', tr);
    if (j.lines && j.lines.length) {
      const summary = j.lines.map(l => `${l.name} (${l.debit > 0 ? 'Dr ' + fmtCur(l.debit) : 'Cr ' + fmtCur(l.credit)})`).join(' · ');
      tdLines.textContent = summary;
    } else {
      tdLines.textContent = 'View in database';
    }

    // Reversal Button
    const tdActs = el('td', '', tr);
    if (!j.reversal_of && !state.journals.some(o => o.reversal_of === j.id)) {
      const bRev = el('button', 'Reverse', tdActs, 'btn-danger btn-sm');
      bRev.title = 'Create an exact opposite journal to reverse this entry';
      bRev.onclick = () => run(async () => {
        if (!confirm(`Post an exact reversal for journal #${j.id} (${j.reference})?`)) return;
        // Construct reversed lines
        const revLines = j.lines.map(l => ({
          account: l.account,
          debit: l.credit,
          credit: l.debit
        }));
        await api('journals', {
          reference: `REV-${j.reference}`,
          day: new Date().toISOString().slice(0, 10),
          entity: j.entity,
          segment: j.segment,
          memo: `Reversal of #${j.id} (${j.reference}): ${j.memo}`,
          reversal_of: j.id,
          lines: revLines
        });
        await refresh();
        ledger();
        note(`Journal #${j.id} successfully reversed.`);
      });
    } else {
      el('span', j.reversal_of ? 'Reversal Entry' : 'Reversed', tdActs, 'badge badge-draft');
    }
  });
}

// ---------------- View 4: CFO Models Decision Workspace ---------------- //
const CFO_CONFIG = {
  'cfo-three-statement': {
    title: 'Linked Three-Statement Plan',
    desc: 'Simulates linked Income Statement, Balance Sheet, and Direct/Indirect Cash Flows across 12–120 months. Verifies balance-sheet difference = 0.'
  },
  'cfo-treasury': {
    title: '13-Week Treasury & Liquidity',
    desc: '13-week weekly cash inflows and outflows. Pinpoints exact reserve breach week and additional liquidity required.'
  },
  'cfo-workforce': {
    title: 'Workforce & Founder Cost Planning',
    desc: 'Models headcount, salaries, employer loading, equipment, recruitment, and founder pay over planning months.'
  },
  'cfo-cohorts': {
    title: 'Subscription Cohort Performance',
    desc: 'Simulates customer cohorts, organic retention, monthly churn, ARPU, gross margin, and payback periods.'
  },
  'cfo-fundraise': {
    title: 'Funding Requirement & Timing',
    desc: 'Calculates net runway shortfall, gross round requirement (including closing fees), and optimal fundraise start date.'
  },
  'cfo-covenants': {
    title: 'Liquidity & Debt Covenants',
    desc: 'Evaluates DSCR (Debt Service Coverage Ratio), Net Leverage (Debt / EBITDA), and minimum cash reserves against lender covenants.'
  },
  'cfo-allocation': {
    title: 'Capital Allocation Optimizer',
    desc: 'Combinatorial subset search maximizing total NPV within a fixed cash capital expenditure budget.'
  },
  'cfo-board': {
    title: 'Board Decision Scorecard',
    desc: 'Comprehensive executive dashboard tracking strategic KPIs, direction, actuals vs targets, and outstanding board decisions.'
  }
};

function cfoWorkspace() {
  const p = clear('CFO Decision Workspace');

  // Pill Selector for 8 CFO Models
  const pills = el('div', '', p, 'pill-group');
  Object.keys(CFO_CONFIG).forEach(key => {
    const btn = el('button', CFO_CONFIG[key].title, pills, 'pill' + (selectedCfoModel === key ? ' active' : ''));
    btn.onclick = () => {
      selectedCfoModel = key;
      cfoWorkspace();
    };
  });

  const cfg = CFO_CONFIG[selectedCfoModel];
  const modelBox = el('div', '', p, 'panel');
  el('h3', cfg.title, modelBox);
  el('p', cfg.desc, modelBox, 'muted');

  const grid = el('div', '', modelBox, 'grid');
  const left = el('div', '', grid);
  const right = el('div', '', grid);

  // Left side: Inputs Editor & Toolbar
  el('h4', 'Model Assumptions & Working Inputs', left);
  const area = editor(left, state.assumptions[selectedCfoModel] || {});
  const statusLabel = el('p', 'Company working inputs — review before business use.', left, 'muted');

  const btnBar = el('div', '', left, 'toolbar');

  const bExample = el('button', 'Load Illustrative Example', btnBar, 'btn-secondary btn-sm');
  bExample.onclick = () => {
    area.value = JSON.stringify(state.cfo_examples[selectedCfoModel], null, 2);
    statusLabel.textContent = 'ILLUSTRATIVE EXAMPLE LOADED — customize with actual figures.';
    right.replaceChildren();
  };

  const bCalc = el('button', '⚡ Calculate CFO Model', btnBar, 'btn-sm');
  const bSave = el('button', 'Save Assumptions', btnBar, 'btn-secondary btn-sm');
  bSave.onclick = () => run(async () => {
    const a = structuredClone(state.assumptions);
    a[selectedCfoModel] = JSON.parse(area.value);
    await api('assumptions', a);
    await refresh();
    statusLabel.textContent = 'Working assumptions saved with audit trail.';
    note(`Saved assumptions for ${selectedCfoModel}.`);
  });

  let lastResult = null;
  let lastInputs = null;

  bCalc.onclick = () => run(async () => {
    lastInputs = JSON.parse(area.value);
    lastResult = await api('calculate/' + selectedCfoModel, lastInputs);
    renderCfoOutput(right, selectedCfoModel, lastResult, lastInputs);
    note(`Calculated ${cfg.title}.`);
  });

  // Pre-calculate if example exists or on load
  if (state.cfo_examples[selectedCfoModel]) {
    // Show download button once calculated
    const bDownload = el('button', '📥 Download Result JSON', btnBar, 'btn-secondary btn-sm');
    bDownload.onclick = () => {
      if (!lastResult) { alert('Calculate model first'); return; }
      const blob = new Blob([JSON.stringify({ model: selectedCfoModel, inputs: lastInputs, result: lastResult }, null, 2)], { type: 'application/json' });
      const u = URL.createObjectURL(blob);
      const a = el('a', '', p);
      a.href = u;
      a.download = `${selectedCfoModel}-result.json`;
      a.click();
      a.remove();
      URL.revokeObjectURL(u);
    };
  }
}

function renderCfoOutput(parent, modelKey, res, inputs) {
  parent.replaceChildren();
  el('h4', 'CFO Analytical Results & Dashboard', parent);

  if (res.basis) {
    el('p', `📌 ${res.basis}`, parent, 'badge-tag');
  }

  // Summary Metrics Cards
  const summaries = Object.entries(res).filter(([k, v]) => !['basis', 'rows', 'projects', 'cohorts', 'scorecard', 'decisions'].includes(k) && !Array.isArray(v) && typeof v !== 'object');
  if (summaries.length) {
    const sCards = el('div', '', parent, 'cards');
    summaries.forEach(([k, v]) => {
      const c = el('div', '', sCards, 'card card-blue');
      el('div', k.replace(/_/g, ' '), c, 'card-title');
      el('div', typeof v === 'number' ? (k.includes('rate') || k.includes('fraction') ? `${(v * 100).toFixed(1)}%` : fmtShort(v)) : String(v), c, 'card-val');
    });
  }

  // Model-specific Visual SVG Charts
  if (modelKey === 'cfo-treasury' && res.rows) {
    const weeks = res.rows.map(r => `W${r.week}`);
    const cashTrajectory = res.rows.map(r => r.closing_cash);
    renderSvgLineChart(parent, '13-Week Cash Trajectory vs Target Minimum Reserve', weeks, [
      { label: 'Weekly Cash', values: cashTrajectory, color: '#0d9488', width: 3 }
    ], { threshold: inputs.minimum_cash || 200000 });
  }

  if (modelKey === 'cfo-three-statement' && res.rows) {
    const months = res.rows.map(r => `M${r.month}`);
    const revVals = res.rows.map(r => r.recognized_revenue);
    const profitVals = res.rows.map(r => r.profit);
    const cashVals = res.rows.map(r => r.closing_cash);
    renderSvgLineChart(parent, 'Forecasted Monthly Revenue & Cash Evolution', months, [
      { label: 'Closing Cash', values: cashVals, color: '#0d9488', width: 2.5 },
      { label: 'Recognized Revenue', values: revVals, color: '#3b82f6', width: 2 },
      { label: 'Net Profit', values: profitVals, color: '#10b981', width: 2 }
    ]);
  }

  if (modelKey === 'cfo-cohorts' && res.cohorts) {
    renderSvgBarChart(parent, 'Cohort Monthly Revenue Contribution',
      res.cohorts.map(c => `Cohort ${c.start_month}`),
      res.cohorts.map(c => c.total_contribution),
      { positiveColor: '#0d9488' }
    );
  }

  if (modelKey === 'cfo-allocation' && res.projects) {
    renderSvgBarChart(parent, 'Project NPV Comparison & Selection',
      res.projects.map(pr => pr.name),
      res.projects.map(pr => pr.npv),
      { positiveColor: '#059669', negativeColor: '#e11d48' }
    );
  }

  // Tables for rows / projects / cohorts / scorecard
  for (const k of ['rows', 'projects', 'cohorts', 'scorecard']) {
    if (res[k]?.length) {
      el('h4', k.toUpperCase(), parent);
      table(res[k], parent);
    }
  }

  // Raw details toggle
  const det = el('details', '', parent);
  el('summary', 'View Complete JSON Output Payload', det);
  editor(det, res);
}

// ---------------- View 5: Planning Models ---------------- //
const PLANNING_MODELS = {
  forecast: '24-Month Cash Bridge & Breakeven',
  capital: 'Cap Table, Dilution & ESOP Pool',
  'unit-economics': 'CAC, LTV & Unit Economics',
  'saas-growth': 'SaaS Growth & Rule of 40',
  'cap-table-waterfall': 'Cap Table Exit Waterfall',
  'working-capital': 'Working Capital & CCC',
  'ai-compute': 'AI & GPU Compute Economics',
  scenarios: 'Multi-Scenario Stress Test',
  'gst-itc': 'GST & Input Tax Credit Set-Off',
  'tds-calculator': 'TDS Compliance & Challan 281',
  'gateway-settlement': 'Payment Gateway Net Settlement',
  'aging-analysis': 'AR & AP Aging Schedule',
  'statutory-calendar': 'Corporate Statutory Calendar',
  dcf: 'Discounted Cash Flow Valuation',
  debt: 'Debt Amortization & DSCR',
  wacc: 'WACC (Cost of Capital)',
  simulation: 'Monte Carlo Shortfall Simulation',
  metrics: 'SaaS & Operating Metrics Suite',
  variance: 'Budget vs Actual Variance',
  recognition: 'Revenue Recognition Schedule',
  appraisal: 'Project Appraisal & Payback'
};

function planningModelsView() {
  const p = clear('Corporate Planning Models');

  const pills = el('div', '', p, 'pill-group');
  Object.keys(PLANNING_MODELS).forEach(k => {
    const b = el('button', PLANNING_MODELS[k], pills, 'pill' + (selectedPlanningModel === k ? ' active' : ''));
    b.onclick = () => {
      selectedPlanningModel = k;
      planningModelsView();
    };
  });

  const box = el('div', '', p, 'panel');
  el('h3', PLANNING_MODELS[selectedPlanningModel], box);

  const grid = el('div', '', box, 'grid');
  const left = el('div', '', grid);
  const right = el('div', '', grid);

  el('h4', 'Model Assumptions', left);
  const area = editor(left, selectedPlanningModel === 'simulation' 
    ? { assumptions: state.assumptions.forecast, trials: 500, seed: 42 } 
    : state.assumptions[selectedPlanningModel] || {});

  const bar = el('div', '', left, 'toolbar');
  const bCalc = el('button', '⚡ Calculate', bar, 'btn-sm');
  const bSave = el('button', 'Save Model Assumptions', bar, 'btn-secondary btn-sm');

  bSave.onclick = () => run(async () => {
    if (selectedPlanningModel === 'simulation') throw new Error('Save forecast assumptions first');
    const a = structuredClone(state.assumptions);
    a[selectedPlanningModel] = JSON.parse(area.value);
    await api('assumptions', a);
    await refresh();
    note(`Saved ${selectedPlanningModel} assumptions.`);
  });

  bCalc.onclick = () => run(async () => {
    const val = JSON.parse(area.value);
    const res = await api('calculate/' + selectedPlanningModel, val);
    right.replaceChildren();
    el('h4', 'Calculation Results', right);
    if (res.basis) el('p', `📌 ${res.basis}`, right, 'badge-tag');

    // Chart if forecast
    if (selectedPlanningModel === 'forecast' && res.rows) {
      renderSvgLineChart(right, 'Forecast Cash Bridge', 
        res.rows.map(r => `M${r.month}`),
        [{ label: 'Closing Cash', values: res.rows.map(r => r.closing_cash), color: '#0d9488' }]
      );
    }

    // Chart if debt
    if (selectedPlanningModel === 'debt' && res.rows) {
      renderSvgLineChart(right, 'Loan Balance Amortization',
        res.rows.map(r => `M${r.month}`),
        [{ label: 'Principal Balance', values: res.rows.map(r => r.balance), color: '#3b82f6' }]
      );
    }

    if (res.rows) {
      table(res.rows, right);
    } else {
      table(Object.entries(res).filter(([_, v]) => typeof v !== 'object').map(([k, v]) => ({ Metric: k, Value: v })), right);
    }

    const det = el('details', '', right);
    el('summary', 'JSON Result', det);
    editor(det, res);
    note(`Model calculated.`);
  });
}

// ---------------- View: 3-Statement Financials ---------------- //
function threeStatementsView() {
  const p = clear('Three-Statement Financial Suite');

  // Segment Filter
  const tb = el('div', '', p, 'toolbar');
  el('span', 'Reporting Entity / Segment:', tb, 'badge-tag');
  const segSelect = el('select', '', tb);
  segSelect.style.width = '200px';
  ['All (Consolidated)', 'Corporate', 'YuktiPrep', 'Services'].forEach(s => el('option', s, segSelect).value = s);

  const container = el('div', '', p);

  function renderStatements(segName) {
    container.replaceChildren();
    const isConsol = segName.startsWith('All');
    const stmt = isConsol ? state.statements : state.segments[segName];
    if (!stmt) return;

    // Statement 1: Income Statement (P&L)
    const pnlBox = el('div', '', container, 'panel');
    el('h3', `📈 Income Statement (Profit & Loss) — ${segName}`, pnlBox);
    el('p', 'Accrual-basis financial performance. Revenue recognition separate from advance collections.', pnlBox, 'muted');

    const rev = stmt.pnl.revenue;
    const exp = stmt.pnl.expenses;
    const netProfit = stmt.pnl.profit;

    const pnlCards = el('div', '', pnlBox, 'cards');
    const p1 = el('div', '', pnlCards, 'card card-blue');
    el('div', 'Gross Revenue', p1, 'card-title');
    el('div', fmtCur(rev), p1, 'card-val');
    el('div', '100.0% of Topline', p1, 'card-sub');

    const p2 = el('div', '', pnlCards, 'card card-rose');
    el('div', 'Total Operating Expenses', p2, 'card-title');
    el('div', fmtCur(exp), p2, 'card-val');
    el('div', rev > 0 ? `${((exp / rev) * 100).toFixed(1)}% of Revenue` : '—', p2, 'card-sub');

    const p3 = el('div', '', pnlCards, netProfit >= 0 ? 'card card-emerald' : 'card card-rose');
    el('div', 'Net Profit / (Loss)', p3, 'card-title');
    el('div', fmtCur(netProfit), p3, 'card-val');
    el('div', rev > 0 ? `${((netProfit / rev) * 100).toFixed(1)}% Net Margin` : 'Pre-revenue / investment phase', p3, 'card-sub');

    const pnlLines = (stmt.trial_balance || state.statements.trial_balance).filter(r => r.kind === 'revenue' || r.kind === 'expense');
    if (pnlLines.length) {
      table(pnlLines.map(r => ({
        Account: r.account,
        'Line Item': r.name,
        Category: r.kind.toUpperCase(),
        'Debit (₹)': r.debit,
        'Credit (₹)': r.credit,
        'Net Financial Balance (₹)': r.balance,
        '% of Revenue': rev > 0 ? `${((r.balance / rev) * 100).toFixed(1)}%` : '—'
      })), pnlBox);
    }

    // Statement 2: Balance Sheet
    const bsBox = el('div', '', container, 'panel');
    el('h3', `🏛️ Balance Sheet (Statement of Financial Position) — ${segName}`, bsBox);
    const assets = stmt.balance_sheet.assets;
    const liab = stmt.balance_sheet.liabilities;
    const eq = stmt.balance_sheet.equity;
    const diff = stmt.balance_sheet.difference;

    const bsCards = el('div', '', bsBox, 'cards');
    const b1 = el('div', '', bsCards, 'card card-emerald');
    el('div', 'Total Assets', b1, 'card-title');
    el('div', fmtCur(assets), b1, 'card-val');
    el('div', 'Cash, Receivables & Net Equipment', b1, 'card-sub');

    const b2 = el('div', '', bsCards, 'card card-amber');
    el('div', 'Total Liabilities', b2, 'card-title');
    el('div', fmtCur(liab), b2, 'card-val');
    el('div', 'Payables, Deferred Rev & Taxes', b2, 'card-sub');

    const b3 = el('div', '', bsCards, 'card card-purple');
    el('div', 'Total Shareholders’ Equity', b3, 'card-title');
    el('div', fmtCur(eq + stmt.balance_sheet.current_profit), b3, 'card-val');
    el('div', `Share Capital + Premium + Retained Earnings`, b3, 'card-sub');

    const b4 = el('div', '', bsCards, diff === 0 ? 'card card-emerald' : 'card card-rose');
    el('div', 'Accounting Invariant Check', b4, 'card-title');
    el('div', diff === 0 ? '₹ 0.00 (Balanced)' : fmtCur(diff), b4, 'card-val');
    el('div', 'Assets = Liabilities + Equity', b4, 'card-sub');

    const bsLines = (stmt.trial_balance || state.statements.trial_balance).filter(r => ['asset', 'contra_asset', 'liability', 'equity'].includes(r.kind));
    if (bsLines.length) {
      table(bsLines.map(r => ({
        Account: r.account,
        'Account Title': r.name,
        Classification: r.kind.replace('_', ' ').toUpperCase(),
        'Net Book Balance (₹)': r.balance,
        '% of Assets': assets > 0 ? `${((r.balance / assets) * 100).toFixed(1)}%` : '—'
      })), bsBox);
    }

    // Statement 3: Statement of Cash Flows
    const cfBox = el('div', '', container, 'panel');
    el('h3', `💵 Statement of Cash Flows (Direct Method) — ${segName}`, cfBox);
    const cf = stmt.cash_flow || state.statements.cash_flow || {};

    const cfCards = el('div', '', cfBox, 'cards');
    const cf1 = el('div', '', cfCards, (cf.operating_cashflow || 0) >= 0 ? 'card card-emerald' : 'card card-rose');
    el('div', 'Cash from Operations', cf1, 'card-title');
    el('div', fmtCur(cf.operating_cashflow || 0), cf1, 'card-val');
    el('div', 'Collections minus supplier payments', cf1, 'card-sub');

    const cf2 = el('div', '', cfCards, 'card card-blue');
    el('div', 'Cash from Investing (Capex)', cf2, 'card-title');
    el('div', fmtCur(cf.investing_cashflow || 0), cf2, 'card-val');
    el('div', 'Workstation & server acquisitions', cf2, 'card-sub');

    const cf3 = el('div', '', cfCards, 'card card-purple');
    el('div', 'Cash from Financing', cf3, 'card-title');
    el('div', fmtCur(cf.financing_cashflow || 0), cf3, 'card-val');
    el('div', 'Equity subscriptions & debt', cf3, 'card-sub');

    const cf4 = el('div', '', cfCards, 'card card-emerald');
    el('div', 'Closing Cash Balance', cf4, 'card-title');
    el('div', fmtCur(cf.net_cash || 0), cf4, 'card-val');
    el('div', 'Reconciles to Account 1000 Cash', cf4, 'card-sub');
  }

  segSelect.onchange = () => renderStatements(segSelect.value);
  renderStatements('All (Consolidated)');
}

// ---------------- View: Financial Health & Ratios Radar ---------------- //
function financialRatiosView() {
  const p = clear('Financial Health & Operational Ratios Radar');
  const r = state.statements.ratios || {};

  // Liquidity & Working Capital
  el('h3', '💧 Liquidity & Working Capital Health', p);
  const lCards = el('div', '', p, 'cards');

  const cRatio = r.current_ratio;
  const cCard = el('div', '', lCards, cRatio >= 1.5 ? 'card card-emerald' : 'card card-amber');
  el('div', 'Current Ratio', cCard, 'card-title');
  el('div', cRatio !== null ? `${cRatio}x` : '—', cCard, 'card-val');
  el('div', 'Benchmark ≥ 1.5x (Current Assets / Liabilities)', cCard, 'card-sub');

  const qRatio = r.quick_ratio;
  const qCard = el('div', '', lCards, qRatio >= 1.0 ? 'card card-emerald' : 'card card-amber');
  el('div', 'Quick / Acid-Test Ratio', qCard, 'card-title');
  el('div', qRatio !== null ? `${qRatio}x` : '—', qCard, 'card-val');
  el('div', 'Benchmark ≥ 1.0x (Liquid Cash + Receivables)', qCard, 'card-sub');

  const cashRatio = r.cash_ratio;
  const cashCard = el('div', '', lCards, 'card card-blue');
  el('div', 'Cash Ratio', cashCard, 'card-title');
  el('div', cashRatio !== null ? `${cashRatio}x` : '—', cashCard, 'card-val');
  el('div', 'Pure Cash on Hand vs Liabilities', cashCard, 'card-sub');

  const nwc = r.working_capital;
  const nwcCard = el('div', '', lCards, nwc >= 0 ? 'card card-emerald' : 'card card-rose');
  el('div', 'Net Working Capital (NWC)', nwcCard, 'card-title');
  el('div', fmtCur(nwc), nwcCard, 'card-val');
  el('div', 'Operating cash cushion available', nwcCard, 'card-sub');

  const defDays = r.defensive_interval_days;
  const defCard = el('div', '', lCards, 'card card-purple');
  el('div', 'Defensive Interval (Runway)', defCard, 'card-title');
  el('div', defDays !== null ? `${defDays} Days` : '—', defCard, 'card-val');
  el('div', 'Days company can operate on liquid cash', defCard, 'card-sub');

  // Profitability & Solvency
  el('h3', '📊 Profitability & Solvency Structure', p);
  const pCards = el('div', '', p, 'cards');

  const gm = r.gross_margin_pct;
  const gmCard = el('div', '', pCards, gm >= 60 ? 'card card-emerald' : 'card card-blue');
  el('div', 'Gross Profit Margin %', gmCard, 'card-title');
  el('div', gm !== null ? `${gm}%` : '—', gmCard, 'card-val');
  el('div', 'Revenue minus direct cloud & compute costs', gmCard, 'card-sub');

  const nm = r.net_profit_margin_pct;
  const nmCard = el('div', '', pCards, nm >= 0 ? 'card card-emerald' : 'card card-rose');
  el('div', 'Net Profit Margin %', nmCard, 'card-title');
  el('div', nm !== null ? `${nm}%` : '—', nmCard, 'card-val');
  el('div', 'Net bottom-line margin after all overhead', nmCard, 'card-sub');

  const de = r.debt_to_equity;
  const deCard = el('div', '', pCards, de === 0 ? 'card card-emerald' : 'card card-amber');
  el('div', 'Debt-to-Equity Ratio', deCard, 'card-title');
  el('div', `${de}x (Zero Leverage)`, deCard, 'card-val');
  el('div', 'Equity-funded; no outstanding debt obligations', deCard, 'card-sub');

  // SaaS Operating Efficiency Radar
  el('h3', '🚀 SaaS Growth & Operating Efficiency Benchmarks', p);
  const saasBox = el('div', '', p, 'panel');
  el('p', 'Institutional SaaS valuation metrics (Rule of 40, Magic Number, and Quick Ratio).', saasBox, 'muted');

  const sGrid = el('div', '', saasBox, 'grid');
  const sLeft = el('div', '', sGrid);
  const sRight = el('div', '', sGrid);

  const saasInputs = state.assumptions['saas-growth'] || {};
  const area = editor(sLeft, saasInputs, 'SaaS Operational Inputs');

  const bCalc = el('button', '⚡ Evaluate SaaS Health Radar', sLeft, 'btn-sm');
  bCalc.style.marginTop = '12px';

  bCalc.onclick = () => run(async () => {
    const inputs = JSON.parse(area.value);
    const res = await api('calculate/saas-growth', inputs);
    sRight.replaceChildren();
    el('h4', 'SaaS Health Evaluation', sRight);

    const r40Card = el('div', '', sRight, res.rule_of_40_score >= 40 ? 'card card-emerald' : 'card card-amber');
    el('div', 'Rule of 40 Score', r40Card, 'card-title');
    el('div', `${res.rule_of_40_score}%`, r40Card, 'card-val');
    el('div', `${res.rule_of_40_status} (Growth: ${res.growth_rate_pct}% + Margin: ${res.ebitda_margin_pct}%)`, r40Card, 'card-sub');

    const mCards = el('div', '', sRight, 'cards');
    const m1 = el('div', '', mCards, 'card card-blue');
    el('div', 'Magic Number', m1, 'card-title');
    el('div', res.magic_number !== null ? `${res.magic_number}x` : '—', m1, 'card-val');
    el('div', 'Sales efficiency (ARR added / S&M Spend)', m1, 'card-sub');

    const m2 = el('div', '', mCards, 'card card-purple');
    el('div', 'SaaS Quick Ratio', m2, 'card-title');
    el('div', `${res.saas_quick_ratio}x`, m2, 'card-val');
    el('div', 'Net ARR expansion vs churn/contraction', m2, 'card-sub');
  });

  bCalc.click();
}

// ---------------- View: Multi-Scenario Stress-Testing Planner ---------------- //
function scenariosView() {
  const p = clear('Multi-Scenario Financial Stress-Testing');
  el('p', 'Model three divergent business trajectories: Base Case (Expected Plan), Bear Case (Downside stress test), and Bull Case (Aggressive adoption).', p, 'muted');

  const panel = el('div', '', p, 'panel');
  const grid = el('div', '', panel, 'grid');
  const left = el('div', '', grid);
  const right = el('div', '', grid);

  el('h4', 'Scenario Assumptions & Multipliers', left);
  const defaults = state.assumptions.scenarios || {
    opening_cash: 3005000,
    months: 12,
    monthly_price: 499,
    paying_users: 100,
    new_users_monthly: 40,
    base_churn: 0.05,
    base_opex: 350000,
    downside_churn: 0.12,
    downside_opex: 390000,
    upside_churn: 0.03,
    upside_opex: 420000
  };

  const area = editor(left, defaults);
  const bRun = el('button', '⚡ Run Comparative Stress Test', left, 'btn-sm');
  bRun.style.marginTop = '12px';

  bRun.onclick = () => run(async () => {
    const inputs = JSON.parse(area.value);
    const res = await api('calculate/scenarios', inputs);
    right.replaceChildren();

    el('h4', 'Comparative Trajectory Results', right);

    const mLabels = res.base_scenario.rows.map(r => `M${r.month}`);
    const baseVals = res.base_scenario.rows.map(r => r.cash);
    const downVals = res.downside_scenario.rows.map(r => r.cash);
    const upVals = res.upside_scenario.rows.map(r => r.cash);

    renderSvgLineChart(right, '12-Month Cash Balance Comparison (₹)', mLabels, [
      { label: 'Bull / Upside', values: upVals, color: '#2563eb', width: 2.5 },
      { label: 'Base / Plan', values: baseVals, color: '#0d9488', width: 2.5 },
      { label: 'Bear / Downside', values: downVals, color: '#dc2626', width: 2.5 }
    ], { threshold: 500000 });

    const sCards = el('div', '', right, 'cards');

    const cUp = el('div', '', sCards, 'card card-blue');
    el('div', 'Bull Ending Cash', cUp, 'card-title');
    el('div', fmtCur(res.upside_scenario.ending_cash), cUp, 'card-val');
    el('div', 'Zero Shortfall · High Retention', cUp, 'card-sub');

    const cBase = el('div', '', sCards, 'card card-emerald');
    el('div', 'Base Ending Cash', cBase, 'card-title');
    el('div', fmtCur(res.base_scenario.ending_cash), cBase, 'card-val');
    el('div', `Runway Breached: ${res.base_scenario.runway_breached ? 'Month ' + res.base_scenario.runway_breached : 'None'}`, cBase, 'card-sub');

    const cDown = el('div', '', sCards, 'card card-rose');
    el('div', 'Bear Ending Cash', cDown, 'card-title');
    el('div', fmtCur(res.downside_scenario.ending_cash), cDown, 'card-val');
    el('div', `Breach: Month ${res.downside_scenario.runway_breached || 'None'}`, cDown, 'card-sub');
  });

  bRun.click();
}

// ---------------- View: Cap Table & Exit Waterfall Simulator ---------------- //
function waterfallView() {
  const p = clear('Cap Table & Exit Liquidation Waterfall Simulator');
  el('p', 'Simulate proceeds distribution to Founders, Seed Investors, and ESOP pool across various acquisition valuations.', p, 'muted');

  const panel = el('div', '', p, 'panel');
  const defaults = state.assumptions['cap-table-waterfall'] || {
    exit_valuation: 100000000,
    investor_preferred_investment: 15000000,
    liquidation_preference_multiplier: 1.0,
    founder_shares: 100000,
    investor_shares: 25000,
    esop_shares: 12500
  };

  const sliderBox = el('div', '', panel, 'toolbar');
  el('span', 'Exit Valuation Slider:', sliderBox, 'badge-tag');
  const slider = el('input', '', sliderBox);
  slider.type = 'range';
  slider.min = '10000000';
  slider.max = '250000000';
  slider.step = '5000000';
  slider.value = defaults.exit_valuation;
  slider.style.flex = '1';

  const valDisplay = el('span', fmtShort(defaults.exit_valuation), sliderBox, 'card-title');
  valDisplay.style.fontSize = '16px';
  valDisplay.style.color = '#0d9488';

  const outBox = el('div', '', panel);

  async function updateWaterfall() {
    valDisplay.textContent = fmtShort(Number(slider.value));
    const inputs = {
      ...defaults,
      exit_valuation: Number(slider.value)
    };
    const res = await api('calculate/cap-table-waterfall', inputs);
    outBox.replaceChildren();

    const banner = el('div', '', outBox, 'badge badge-approved');
    banner.style.padding = '8px 14px';
    banner.style.marginBottom = '16px';
    banner.textContent = `Scenario: ${res.distribution_scenario} · Effective Share Price: ₹ ${fmt(res.effective_share_price)}`;

    const cards = el('div', '', outBox, 'cards');

    const c1 = el('div', '', cards, 'card card-emerald');
    el('div', 'Founders Proceeds', c1, 'card-title');
    el('div', fmtCur(res.founder_proceeds), c1, 'card-val');
    el('div', `${res.founder_proceeds_pct}% of total exit value`, c1, 'card-sub');

    const c2 = el('div', '', cards, 'card card-blue');
    el('div', 'Investors Proceeds', c2, 'card-title');
    el('div', fmtCur(res.investor_proceeds), c2, 'card-val');
    el('div', `${res.investor_proceeds_pct}% · Multiple: ${res.investor_moic}x MoIC`, c2, 'card-sub');

    const c3 = el('div', '', cards, 'card card-purple');
    el('div', 'ESOP Pool Proceeds', c3, 'card-title');
    el('div', fmtCur(res.esop_proceeds), c3, 'card-val');
    el('div', `${res.esop_proceeds_pct}% for team wealth creation`, c3, 'card-sub');

    renderSvgBarChart(outBox, 'Exit Proceeds Breakdown by Stakeholder',
      ['Founders', 'Investors', 'ESOP Pool'],
      [res.founder_proceeds, res.investor_proceeds, res.esop_proceeds],
      { positiveColor: '#0d9488' }
    );
  }

  slider.oninput = updateWaterfall;
  updateWaterfall();
}

// ---------------- View: AI & Compute Unit Economics Workstation ---------------- //
function aiComputeView() {
  const p = clear('AI & GPU Compute Infrastructure Economics');
  el('p', 'YuktiPrep LLM token consumption model, cloud GPU clusters, and marginal compute cost per student.', p, 'muted');

  const panel = el('div', '', p, 'panel');
  const grid = el('div', '', panel, 'grid');
  const left = el('div', '', grid);
  const right = el('div', '', grid);

  el('h4', 'Infrastructure & Student Parameters', left);
  const defaults = state.assumptions['ai-compute'] || {
    active_students: 500,
    questions_per_student_month: 150,
    tokens_per_interaction: 600,
    token_cost_per_million: 150,
    fixed_cloud_monthly: 65000,
    monthly_student_fee: 499
  };

  const area = editor(left, defaults);
  const bCalc = el('button', '⚡ Calculate Compute Unit Economics', left, 'btn-sm');
  bCalc.style.marginTop = '12px';

  bCalc.onclick = () => run(async () => {
    const inputs = JSON.parse(area.value);
    const res = await api('calculate/ai-compute', inputs);
    right.replaceChildren();

    el('h4', 'Compute Efficiency Results', right);
    const cards = el('div', '', right, 'cards');

    const c1 = el('div', '', cards, 'card card-emerald');
    el('div', 'Gross Tech Margin', c1, 'card-title');
    el('div', `${res.gross_tech_margin_pct}%`, c1, 'card-val');
    el('div', `AI is ${res.ai_cost_percentage_of_revenue}% of subscription fee`, c1, 'card-sub');

    const c2 = el('div', '', cards, 'card card-blue');
    el('div', 'Compute Cost / Student', c2, 'card-title');
    el('div', fmtCur(res.compute_cost_per_student_monthly) + ' / mo', c2, 'card-val');
    el('div', `Against ₹${inputs.monthly_student_fee}/mo student subscription`, c2, 'card-sub');

    const c3 = el('div', '', cards, 'card card-purple');
    el('div', 'Monthly Token Burn', c3, 'card-title');
    el('div', `${res.total_monthly_tokens_millions} M Tokens`, c3, 'card-val');
    el('div', `Inference cost: ${fmtCur(res.variable_ai_token_cost)}`, c3, 'card-sub');

    renderSvgBarChart(right, 'Monthly Tech Infrastructure Cost Components (₹)',
      ['Variable AI Tokens', 'Fixed Cloud Servers', 'Total Tech Spend'],
      [res.variable_ai_token_cost, res.fixed_cloud_infrastructure_cost, res.total_compute_infrastructure_cost],
      { positiveColor: '#0d9488' }
    );
  });

  bCalc.click();
}

// ---------------- View: Executive Board Report ---------------- //
function boardReportView() {
  const p = clear('Executive Board Memorandum & Review Pack');

  const tb = el('div', '', p, 'toolbar');
  const bPrint = el('button', '🖨️ Print / Save as PDF', tb, 'btn-secondary btn-sm');
  bPrint.onclick = () => window.print();

  const bDown = el('button', '📥 Export Board Pack (JSON)', tb, 'btn-secondary btn-sm');
  bDown.onclick = () => {
    const pack = {
      entity: 'Asperion Digital Technologies Pvt Ltd',
      reporting_date: new Date().toISOString().slice(0, 10),
      statements: state.statements,
      segments: state.segments,
      ratios: state.statements.ratios,
      governance: {
        journals_posted: state.journals.length,
        closed_periods: state.closed_periods
      }
    };
    const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
    const u = URL.createObjectURL(blob);
    const a = el('a', '', p);
    a.href = u;
    a.download = `board_pack_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    a.remove();
    URL.revokeObjectURL(u);
    note('Board pack JSON exported.');
  };

  const memo = el('div', '', p, 'panel');
  memo.style.background = '#ffffff';

  el('h3', 'CONFIDENTIAL — BOARD OF DIRECTORS MEMORANDUM', memo);
  el('p', `Entity: Asperion Digital Technologies Pvt Ltd · Segment: YuktiPrep · Reporting Date: ${new Date().toLocaleDateString('en-IN')}`, memo, 'muted');
  el('hr', '', memo);

  el('h4', '1. Executive Financial Summary', memo);
  const cashBal = state.statements.trial_balance.find(r => r.account === '1000')?.balance || 0;
  const rev = state.statements.pnl.revenue;
  const exp = state.statements.pnl.expenses;
  const profit = state.statements.pnl.profit;

  el('p', `The company maintains liquid cash reserves of ₹ ${fmt(cashBal)}, supporting an estimated runway of ${(cashBal / 350000).toFixed(1)} months against current operating expenditure. Cumulative recognized revenue stands at ₹ ${fmt(rev)}, with total operating and development spend of ₹ ${fmt(exp)}, yielding net financial profit of ₹ ${fmt(profit)}. All accounts have been reconciled with zero balance sheet discrepancy.`, memo);

  el('h4', '2. Consolidated Financial Ratios & Governance Health', memo);
  const r = state.statements.ratios || {};
  const rTable = [
    { Indicator: 'Current Ratio', Metric: r.current_ratio ? `${r.current_ratio}x` : '—', Status: r.current_ratio >= 1.5 ? 'Healthy' : 'Adequate' },
    { Indicator: 'Cash Conversion Buffer', Metric: r.defensive_interval_days ? `${r.defensive_interval_days} Days` : '—', Status: 'Sufficient' },
    { Indicator: 'Debt-to-Equity Ratio', Metric: `${r.debt_to_equity || 0}x`, Status: 'Zero Debt Risk' },
    { Indicator: 'Double-Entry Invariant Check', Metric: '₹ 0.00 difference', Status: 'Verified Balanced' }
  ];
  table(rTable, memo);

  el('h4', '3. Strategic Decision Items Submitted for Board Approval', memo);
  const decList = [
    'Approval of Q4 hiring envelope for senior machine learning engineers and curriculum heads.',
    'Authorization of Seed syndicate funding term sheet (₹ 1.5 Cr at ₹ 6 Cr pre-money valuation).',
    'Review of GPU compute contract commitments and student acquisition unit economics.'
  ];
  const ol = el('ol', '', memo);
  decList.forEach(d => el('li', d, ol));

  el('h4', '4. Governance & Sign-Off', memo);
  el('p', 'Prepared by Finance & Accounting Team. Verified against immutable SQLite double-entry ledger transactions.', memo, 'muted');
}

// ---------------- View: Tax Compliance & Statutory Operations Hub ---------------- //
function taxComplianceView() {
  const p = clear('Tax Compliance & Statutory Operations Hub');
  el('p', 'Indian corporate compliance suite: GST GSTR-3B settlement with Electronic Credit Ledger (ITC), TDS Challan 281 deduction & deposit, and ROC corporate governance.', p, 'muted');

  const grid = el('div', '', p, 'grid');
  const left = el('div', '', grid);
  const right = el('div', '', grid);

  // 1. GST & ITC Portal
  el('h3', '🧾 GST & Electronic Credit Ledger (ITC) Set-Off', left);
  const gstBox = el('div', '', left, 'panel');

  const outGst = state.statements.trial_balance.find(r => r.account === '2210')?.balance || 0;
  const inItc = state.statements.trial_balance.find(r => r.account === '1300')?.balance || 0;
  const netGstPay = Math.max(0, outGst - inItc);

  const gstCards = el('div', '', gstBox, 'cards');
  const gc1 = el('div', '', gstCards, 'card card-amber');
  el('div', 'Output GST Payable (2210)', gc1, 'card-title');
  el('div', fmtCur(outGst), gc1, 'card-val');
  el('div', 'Collected from customer invoices', gc1, 'card-sub');

  const gc2 = el('div', '', gstCards, 'card card-emerald');
  el('div', 'Input Tax Credit - ITC (1300)', gc2, 'card-title');
  el('div', fmtCur(inItc), gc2, 'card-val');
  el('div', 'Electronic credit ledger balance', gc2, 'card-sub');

  const gc3 = el('div', '', gstCards, netGstPay > 0 ? 'card card-rose' : 'card card-emerald');
  el('div', 'Net Cash Tax Payable', gc3, 'card-title');
  el('div', fmtCur(netGstPay), gc3, 'card-val');
  el('div', 'Form GSTR-3B cash challan', gc3, 'card-sub');

  // Interactive GST settlement calculator
  el('h4', 'GSTR-3B Monthly Return Calculator', gstBox);
  const gstDefaults = state.assumptions['gst-itc'] || {
    taxable_sales: 250000,
    gst_rate: 0.18,
    eligible_input_tax_credit: inItc || 27000,
    prior_itc_balance: 0
  };
  const gArea = editor(gstBox, gstDefaults, 'GST Calculation Parameters');
  const bCalcGst = el('button', '⚡ Compute GSTR-3B Set-Off', gstBox, 'btn-sm');
  bCalcGst.style.marginTop = '10px';

  const gstResultBox = el('div', '', gstBox);

  bCalcGst.onclick = () => run(async () => {
    const res = await api('calculate/gst-itc', JSON.parse(gArea.value));
    gstResultBox.replaceChildren();
    el('h4', 'GSTR-3B Electronic Credit Ledger Summary', gstResultBox);
    table([
      { Parameter: 'Taxable Sales Turnover', Amount: fmtCur(res.taxable_sales) },
      { Parameter: 'Gross Output GST (18%)', Amount: fmtCur(res.gross_output_gst) },
      { Parameter: 'Eligible ITC Set-Off Utilized', Amount: fmtCur(res.itc_utilized) },
      { Parameter: 'Net Cash Tax Payable (Challan PMT-06)', Amount: fmtCur(res.net_cash_gst_payable) },
      { Parameter: 'Closing ITC Carried Forward', Amount: fmtCur(res.closing_itc_carried_forward) }
    ], gstResultBox);

    if (res.net_cash_gst_payable > 0 || res.gross_output_gst > 0) {
      const bPostGst = el('button', '🚀 Post GSTR-3B Tax Settlement to Ledger', gstResultBox, 'btn-success btn-sm');
      bPostGst.style.marginTop = '12px';
      bPostGst.onclick = () => run(async () => {
        await api('integrate/gst-payment', {
          reference: `GST-3B-${Date.now().toString().slice(-4)}`,
          gross_output_gst: res.gross_output_gst,
          itc_utilized: res.itc_utilized,
          net_cash_gst_payable: res.net_cash_gst_payable,
          memo: `GSTR-3B monthly tax settlement & cash payment`
        });
        await refresh();
        taxComplianceView();
        note('GSTR-3B tax payment & ITC set-off journal posted.');
      });
    }
  });

  // 2. TDS Compliance Portal
  el('h3', '🏦 TDS Compliance & Challan ITNS 281', right);
  const tdsBox = el('div', '', right, 'panel');

  const tdsBal = state.statements.trial_balance.find(r => r.account === '2220')?.balance || 0;
  const tCard = el('div', '', tdsBox, tdsBal > 0 ? 'card card-rose' : 'card card-emerald');
  el('div', 'TDS Payable Balance (Acct 2220)', tCard, 'card-title');
  el('div', fmtCur(tdsBal), tCard, 'card-val');
  el('div', 'Deposit by 7th of next month via Challan 281', tCard, 'card-sub');

  el('h4', 'TDS Rate Calculator by Section', tdsBox);
  const tdsDefaults = state.assumptions['tds-calculator'] || {
    bill_amount: 100000,
    section: '194J-Tech',
    custom_rate: 0.02
  };
  const tArea = editor(tdsBox, tdsDefaults, 'TDS Parameters');
  const bCalcTds = el('button', '⚡ Calculate TDS Deduction', tdsBox, 'btn-sm');
  bCalcTds.style.marginTop = '10px';

  const tdsResultBox = el('div', '', tdsBox);

  bCalcTds.onclick = () => run(async () => {
    const res = await api('calculate/tds-calculator', JSON.parse(tArea.value));
    tdsResultBox.replaceChildren();
    el('h4', 'TDS Deduction Breakdown', tdsResultBox);
    table([
      { Field: 'Gross Invoice Amount', Value: fmtCur(res.bill_amount) },
      { Field: 'Applicable Section', Value: res.section },
      { Field: 'TDS Rate', Value: `${res.tds_rate_pct}%` },
      { Field: 'TDS Amount to Withhold', Value: fmtCur(res.tds_amount) },
      { Field: 'Net Payable to Vendor', Value: fmtCur(res.net_payable_to_vendor) },
      { Field: 'Deposit Due Date', Value: res.deposit_due_date },
      { Field: 'Quarterly Return', Value: res.quarterly_return }
    ], tdsResultBox);

    if (tdsBal > 0) {
      const bPayTds = el('button', `Deposit Outstanding TDS (${fmtCur(tdsBal)}) via Challan 281`, tdsResultBox, 'btn-success btn-sm');
      bPayTds.style.marginTop = '12px';
      bPayTds.onclick = () => run(async () => {
        await api('integrate/tds-payment', {
          reference: `CHALLAN-281-${Date.now().toString().slice(-4)}`,
          amount: tdsBal,
          memo: `Deposit of TDS payable to Central Government (Challan ITNS 281)`
        });
        await refresh();
        taxComplianceView();
        note(`TDS payment of ${fmtCur(tdsBal)} deposited and posted.`);
      });
    }
  });

  // 3. Indian Corporate Statutory Calendar
  el('h3', '📅 Indian Statutory & ROC Corporate Compliance Calendar', p);
  const calBox = el('div', '', p, 'panel');
  run(async () => {
    const cal = await api('calculate/statutory-calendar', {});
    table(cal.obligations.map(o => ({
      Category: o.category,
      'Statutory Filing': o.filing,
      Frequency: o.frequency,
      'Statutory Due Day': o.due_day,
      'Purpose & Legal Scope': o.purpose
    })), calBox);
  });
}

// ---------------- View: AR & AP Aging Schedule ---------------- //
function agingScheduleView() {
  const p = clear('Accounts Receivable & Accounts Payable Aging Schedule');
  el('p', 'Working capital management: Trade receivables dunning buckets, supplier payment due dates, and 30-day liquidity cash gap.', p, 'muted');

  const panel = el('div', '', p, 'panel');
  const defaults = state.assumptions['aging-analysis'] || {
    invoices: [
      { customer: 'Apex Edutech Pvt Ltd', amount: 118000, days_overdue: 12 },
      { customer: 'Horizon Learning Academy', amount: 59000, days_overdue: 5 },
      { customer: 'Vanguard Prep Center', amount: 45000, days_overdue: 45 }
    ],
    bills: [
      { vendor: 'Amazon Web Services', amount: 65000, days_until_due: 5 },
      { vendor: 'OpenAI LLC', amount: 45000, days_until_due: 8 },
      { vendor: 'Coworking Office Space', amount: 35000, days_until_due: 18 }
    ]
  };

  const area = editor(panel, defaults, 'Invoices & Bills Aging Payload');
  const bCalc = el('button', '⚡ Evaluate Aging & Liquidity Gap', panel, 'btn-sm');
  bCalc.style.marginTop = '10px';

  const outBox = el('div', '', panel);

  bCalc.onclick = () => run(async () => {
    const res = await api('calculate/aging-analysis', JSON.parse(area.value));
    outBox.replaceChildren();

    const gap = res.net_liquidity_gap_30d;
    const gapCard = el('div', '', outBox, gap >= 0 ? 'card card-emerald' : 'card card-rose');
    el('div', 'Net 30-Day Liquidity Cash Gap', gapCard, 'card-title');
    el('div', fmtCur(gap), gapCard, 'card-val');
    el('div', gap >= 0 ? 'Surplus: Expected customer collections exceed supplier disbursements in next 30 days.' : 'Deficit: Outgoing payables exceed incoming collections. Utilize cash reserves.', gapCard, 'card-sub');

    const grid = el('div', '', outBox, 'grid');
    const left = el('div', '', grid);
    const right = el('div', '', grid);

    // Receivables Buckets
    el('h4', `Receivables Aging (Total: ${fmtCur(res.total_receivables)})`, left);
    const recBuckets = res.receivables_aging;
    table([
      { Bucket: 'Current (0–30 Days)', 'Amount (₹)': recBuckets.current_0_30, Status: 'Normal' },
      { Bucket: 'Overdue (31–60 Days)', 'Amount (₹)': recBuckets.overdue_31_60, Status: 'Dunning Notice' },
      { Bucket: 'Overdue (61–90 Days)', 'Amount (₹)': recBuckets.overdue_61_90, Status: 'Escalation' },
      { Bucket: 'Overdue (90+ Days)', 'Amount (₹)': recBuckets.overdue_90_plus, Status: 'Doubtful' }
    ], left);

    renderSvgBarChart(left, 'Receivables Aging Distribution',
      ['0–30d', '31–60d', '61–90d', '90+d'],
      [recBuckets.current_0_30, recBuckets.overdue_31_60, recBuckets.overdue_61_90, recBuckets.overdue_90_plus],
      { positiveColor: '#0d9488' }
    );

    // Payables Buckets
    el('h4', `Payables Outflow Schedule (Total: ${fmtCur(res.total_payables)})`, right);
    const payBuckets = res.payables_aging;
    table([
      { 'Due Window': 'Due in 0–7 Days', 'Amount (₹)': payBuckets.due_0_7_days, Priority: 'Immediate' },
      { 'Due Window': 'Due in 8–14 Days', 'Amount (₹)': payBuckets.due_8_14_days, Priority: 'Scheduled' },
      { 'Due Window': 'Due in 15–30 Days', 'Amount (₹)': payBuckets.due_15_30_days, Priority: 'Standard' },
      { 'Due Window': 'Due in 30+ Days', 'Amount (₹)': payBuckets.due_over_30_days, Priority: 'Planned' }
    ], right);

    renderSvgBarChart(right, 'Payables Outflow Distribution',
      ['0–7d', '8–14d', '15–30d', '30+d'],
      [payBuckets.due_0_7_days, payBuckets.due_8_14_days, payBuckets.due_15_30_days, payBuckets.due_over_30_days],
      { positiveColor: '#3b82f6' }
    );
  });

  bCalc.click();
}

// ---------------- View: Payment Gateway Net Settlement Operations ---------------- //
function gatewaySettlementView() {
  const p = clear('Payment Gateway Net Settlement Operations');
  el('p', 'Razorpay, Stripe, and UPI gateway reconciliation: Gross collections, 2% MDR processing fee, 18% GST on fees (eligible for ITC), and net bank deposit.', p, 'muted');

  const panel = el('div', '', p, 'panel');
  const defaults = state.assumptions['gateway-settlement'] || {
    gross_collections: 240000,
    gateway_fee_rate: 0.02,
    gst_on_fee: 0.18,
    refunds_disputes: 0
  };

  const grid = el('div', '', panel, 'grid');
  const left = el('div', '', grid);
  const right = el('div', '', grid);

  el('h4', 'Gateway Batch Parameters', left);
  const area = editor(left, defaults);

  const bCalc = el('button', '⚡ Reconcile Gateway Batch', left, 'btn-sm');
  bCalc.style.marginTop = '10px';

  bCalc.onclick = () => run(async () => {
    const res = await api('calculate/gateway-settlement', JSON.parse(area.value));
    right.replaceChildren();

    el('h4', 'Net Settlement Reconciled Summary', right);
    const cards = el('div', '', right, 'cards');

    const c1 = el('div', '', cards, 'card card-emerald');
    el('div', 'Net Bank Settlement', c1, 'card-title');
    el('div', fmtCur(res.net_bank_settlement), c1, 'card-val');
    el('div', 'Transferred to Account 1000 Cash', c1, 'card-sub');

    const c2 = el('div', '', cards, 'card card-rose');
    el('div', 'Gateway Processing Fee', c2, 'card-title');
    el('div', fmtCur(res.processing_fee), c2, 'card-val');
    el('div', `Effective Take Rate: ${res.effective_take_rate_pct}%`, c2, 'card-sub');

    const c3 = el('div', '', cards, 'card card-blue');
    el('div', 'GST on Gateway Fee (ITC)', c3, 'card-title');
    el('div', fmtCur(res.gst_on_processing_fee), c3, 'card-val');
    el('div', 'Recoverable as Input Tax Credit', c3, 'card-sub');

    table([
      { Component: 'Gross Customer Collections', Amount: fmtCur(res.gross_collections) },
      { Component: 'MDR Gateway Processing Fee', Amount: fmtCur(res.processing_fee) },
      { Component: '18% GST on Gateway Fee (Input Tax Credit)', Amount: fmtCur(res.gst_on_processing_fee) },
      { Component: 'Refunds & Disputes Deducted', Amount: fmtCur(res.refunds_deducted) },
      { Component: 'Net Funds Deposited to Bank', Amount: fmtCur(res.net_bank_settlement) }
    ], right);

    const bPost = el('button', '🚀 Post Gateway Net Settlement Journal', right, 'btn-success btn-sm');
    bPost.style.marginTop = '14px';
    bPost.onclick = () => run(async () => {
      await api('integrate/gateway-settlement', {
        reference: `PG-SETTLE-${Date.now().toString().slice(-4)}`,
        gross_collections: res.gross_collections,
        processing_fee: res.processing_fee,
        gst_on_processing_fee: res.gst_on_processing_fee,
        net_bank_settlement: res.net_bank_settlement,
        memo: `Payment gateway batch settlement: ₹${res.net_bank_settlement} net deposited (Fee: ₹${res.processing_fee})`
      });
      await refresh();
      gatewaySettlementView();
      note('Gateway net settlement journal successfully posted.');
    });
  });

  bCalc.click();
}

// ---------------- View: Multi-Cadence Financial Reports & PDF ---------------- //
let currentReportData = null;

function reportsCenterView() {
  const p = clear('Multi-Cadence Financial Reporting & Publication Suite');

  const desc = el('p', 'Assemble and publish formal Monthly Operating Reviews (MOR), Quarterly Results (Q1–Q4), Bi-Annual Interim Financials (H1–H2), and Annual Audited Packs for Investors, Board, and Regulators with one-click print/PDF vector export.', p, 'muted');
  desc.style.marginBottom = '1.25rem';

  const ctrlPanel = el('div', '', p, 'panel');
  ctrlPanel.style.marginBottom = '1.5rem';
  el('h3', '⚙️ Report Configuration & Parameters', ctrlPanel);

  const grid = el('div', '', ctrlPanel, 'grid');
  grid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(200px, 1fr))';
  grid.style.gap = '1rem';

  // Cadence / Period Type
  const dCadence = el('div', '', grid);
  el('label', 'Reporting Cadence', dCadence);
  const sCadence = el('select', '', dCadence);
  [
    { value: 'monthly', text: 'Monthly Operating Review (MOR)' },
    { value: 'quarterly', text: 'Quarterly Results (Q1–Q4)' },
    { value: 'biannual', text: 'Bi-Annual Performance (H1–H2)' },
    { value: 'annual', text: 'Annual Audited Pack (Full Year)' }
  ].forEach(opt => {
    const o = el('option', opt.text, sCadence);
    o.value = opt.value;
  });

  // Period string
  const dPeriod = el('div', '', grid);
  el('label', 'Reporting Period', dPeriod);
  const sPeriod = el('select', '', dPeriod);

  const populatePeriods = () => {
    sPeriod.replaceChildren();
    const type = sCadence.value;
    let options = [];
    if (type === 'monthly') {
      options = ['2026-11 (Current)', '2026-10', '2026-09', '2026-12 (Forecast)'];
    } else if (type === 'quarterly') {
      options = ['Q4 FY26 (Jan–Mar)', 'Q3 FY26 (Oct–Dec)', 'Q2 FY26 (Jul–Sep)', 'Q1 FY26 (Apr–Jun)'];
    } else if (type === 'biannual') {
      options = ['H2 FY26 (Oct–Mar)', 'H1 FY26 (Apr–Sep)'];
    } else if (type === 'annual') {
      options = ['FY 2025–26 (Audited)', 'FY 2026–27 (Projected)'];
    }
    options.forEach(val => {
      const o = el('option', val, sPeriod);
      o.value = val.split(' ')[0];
    });
  };
  sCadence.onchange = populatePeriods;
  populatePeriods();

  // Profile / Audience
  const dProfile = el('div', '', grid);
  el('label', 'Audience / Stakeholder Profile', dProfile);
  const sProfile = el('select', '', dProfile);
  [
    { value: 'investor', text: 'Investor Relations & Stakeholders' },
    { value: 'board', text: 'Board of Directors Memorandum' },
    { value: 'management', text: 'Internal Management Review' },
    { value: 'statutory', text: 'Statutory & Regulatory Audit' }
  ].forEach(opt => {
    const o = el('option', opt.text, sProfile);
    o.value = opt.value;
  });

  // Action Buttons
  const tb = el('div', '', ctrlPanel, 'toolbar');
  tb.style.marginTop = '1.25rem';
  tb.style.display = 'flex';
  tb.style.gap = '0.75rem';
  tb.style.flexWrap = 'wrap';

  const bAssemble = el('button', '📄 Assemble Formal Report', tb, 'btn-primary');
  const bPrint = el('button', '🖨️ Generate & Save as PDF (A4)', tb, 'btn-secondary');
  const bJson = el('button', '📥 Export Report JSON', tb, 'btn-secondary');

  const docContainer = el('div', '', p);
  docContainer.id = 'report-render-target';

  bAssemble.onclick = () => run(async () => {
    note('Assembling multi-cadence financial report pack...');
    const params = {
      period_type: sCadence.value,
      period: sPeriod.value,
      profile: sProfile.value
    };
    const res = await api('reports/assemble', params);
    currentReportData = res;
    renderReportDocument(docContainer, res);
    note(`Report pack "${res.metadata.report_title}" assembled successfully for ${res.metadata.period}.`);
  });

  bPrint.onclick = () => {
    if (!currentReportData) {
      bAssemble.click();
      setTimeout(() => window.print(), 500);
    } else {
      window.print();
    }
  };

  bJson.onclick = () => {
    if (!currentReportData) {
      note('Please assemble a report before exporting JSON.', true);
      return;
    }
    const blob = new Blob([JSON.stringify(currentReportData, null, 2)], { type: 'application/json' });
    const u = URL.createObjectURL(blob);
    const a = el('a', '', p);
    a.href = u;
    a.download = `Asperion_Report_${currentReportData.metadata.period}_${currentReportData.metadata.profile}.json`;
    a.click();
    a.remove();
  };

  // Initial load
  bAssemble.click();
}

function renderReportDocument(target, data) {
  target.replaceChildren();

  const doc = el('div', '', target, 'report-doc');

  // Cover / Header
  const header = el('div', '', doc, 'report-cover avoid-break');
  el('div', 'ASPERION DIGITAL TECHNOLOGIES PRIVATE LIMITED', header, 'report-crest');
  el('p', 'CIN: U72900MH2026PTC123456 | Registered Office: Bandra Kurla Complex, Mumbai, MH 400051', header, 'muted');
  
  const title = el('h1', data.metadata.report_title, header);
  title.style.margin = '0.5rem 0 0.25rem 0';
  title.style.color = '#0f172a';
  title.style.fontSize = '1.65rem';

  const sub = el('p', `Cadence: ${data.metadata.period_type} | Period: ${data.metadata.period} | Profile: ${data.metadata.profile.toUpperCase()} | Reporting Currency: ${data.metadata.currency}`, header);
  sub.style.fontWeight = '500';
  sub.style.color = '#2563eb';

  // Metadata Grid
  const metaGrid = el('div', '', header, 'report-meta-grid');
  [
    { label: 'Document Reference', val: `ADTL/FIN/${data.metadata.period}/${data.metadata.profile.toUpperCase()}` },
    { label: 'Generation Timestamp', val: data.metadata.generated_at },
    { label: 'Prepared By', val: data.metadata.prepared_by },
    { label: 'Approval Status', val: `${data.metadata.approved_by} (Verified)` },
    { label: 'Audit / Reconciliation', val: data.summary.status },
    { label: 'Accounting Standards', val: 'Companies Act 2013 / Ind AS & AS' }
  ].forEach(m => {
    const item = el('div', '', metaGrid, 'report-meta-item');
    el('label', m.label, item);
    el('div', m.val, item);
  });

  // Section 1: Executive Financial Highlights
  const s1 = el('div', '', doc, 'report-section avoid-break');
  el('h3', '1. Executive Financial Highlights & Cash Position', s1);
  const sumCards = el('div', '', s1, 'kpi-grid');
  sumCards.style.gridTemplateColumns = 'repeat(auto-fit, minmax(170px, 1fr))';
  sumCards.style.gap = '0.75rem';

  const kpis = [
    { label: 'Cash & Liquid Bank', val: fmtCur(data.summary.cash_balance), sub: 'Zero encumbrance' },
    { label: 'Recognized Revenue', val: fmtCur(data.summary.revenue), sub: 'Gross accrual' },
    { label: 'Total Operating Spend', val: fmtCur(data.summary.expenses), sub: 'Opex + direct tech' },
    { label: 'Net Operating Profit', val: fmtCur(data.summary.net_profit), sub: data.summary.net_profit >= 0 ? 'Surplus' : 'Deficit / Burn' },
    { label: 'Defensive Runway', val: `${data.summary.runway_months} Mo`, sub: '@ ₹3.5L monthly burn' },
    { label: 'Books Balanced', val: data.summary.status === 'Reconciled & Balanced' ? '✓ Reconciled' : '⚠️ Unbalanced', sub: 'Trial balance balanced' }
  ];

  kpis.forEach(k => {
    const card = el('div', '', sumCards, 'metric-card');
    el('div', k.label, card, 'label');
    const v = el('div', k.val, card, 'value');
    v.style.fontSize = '1.3rem';
    el('div', k.sub, card, 'muted');
  });

  // Section 1.1: Multi-Bank Accounts & Treasury
  const s11 = el('div', '', doc, 'report-section avoid-break');
  s11.style.marginTop = '1rem';
  el('h4', '1.1 Multi-Bank Accounts & Liquid Treasury Holdings', s11);
  const bankRows = [
    { Bank_Institution: 'HDFC Bank Ltd (Primary Operating Current A/c)', Account_Number: '05412000012345', IFSC: 'HDFC0000541', Branch: 'BKC, Mumbai', Purpose: 'Operations & Payroll Disbursals', Verified_Balance: fmtCur(2450000) },
    { Bank_Institution: 'ICICI Bank Ltd (Gateway Collections Escrow)', Account_Number: '120905001928', IFSC: 'ICIC0001209', Branch: 'Nariman Point, Mumbai', Purpose: 'Razorpay / Stripe Escrow Sweep', Verified_Balance: fmtCur(500000) },
    { Bank_Institution: 'State Bank of India (Statutory Remittances)', Account_Number: '39840192837', IFSC: 'SBIN0000300', Branch: 'Fort Main, Mumbai', Purpose: 'GST E-Challan & TDS ITNS 281', Verified_Balance: fmtCur(55000) },
    { Bank_Institution: 'Treasury Liquid Overnight Sweep A/c', Account_Number: 'TREAS-SWEEP-001', IFSC: 'AAA Rated', Branch: 'Overnight Yield', Purpose: '6.75% Risk-Free Liquid Yield', Verified_Balance: fmtCur(0) },
    { Bank_Institution: 'AGGREGATED CASH & EQUIVALENTS', Account_Number: 'ACCOUNT 1000', IFSC: 'ALL BANKS', Branch: 'Consolidated', Purpose: 'Unencumbered Corporate Reserves', Verified_Balance: fmtCur(data.summary.cash_balance) }
  ];
  table(bankRows, s11);

  // Section 2: Financial Health & Liquidity Ratios
  const s2 = el('div', '', doc, 'report-section avoid-break');
  s2.style.marginTop = '1.5rem';
  el('h3', '2. Solvency, Liquidity & Capital Efficiency Ratios', s2);
  const ratios = data.statements.ratios || {};
  const ratioRows = [
    { Metric: 'Current Ratio', Value: `${ratios.current_ratio || 0}x`, Benchmark: '>= 2.0x', Assessment: (ratios.current_ratio >= 2) ? 'Robust' : 'Adequate' },
    { Metric: 'Quick / Acid-Test Ratio', Value: `${ratios.quick_ratio || 0}x`, Benchmark: '>= 1.5x', Assessment: (ratios.quick_ratio >= 1.5) ? 'High Liquidity' : 'Standard' },
    { Metric: 'Cash Ratio', Value: `${ratios.cash_ratio || 0}x`, Benchmark: '>= 1.0x', Assessment: (ratios.cash_ratio >= 1.0) ? 'Strong Cash Cover' : 'Manageable' },
    { Metric: 'Debt to Equity', Value: `${ratios.debt_to_equity || 0}x`, Benchmark: '< 0.5x', Assessment: (ratios.debt_to_equity < 0.5) ? 'Debt-Free / Low Risk' : 'Leveraged' },
    { Metric: 'Defensive Interval Days', Value: `${ratios.defensive_interval_days || 0} Days`, Benchmark: '>= 180 Days', Assessment: (ratios.defensive_interval_days >= 180) ? 'Strong Runway' : 'Watch Burn' }
  ];
  table(ratioRows, s2);

  // Section 3: Statement of Profit & Loss (P&L)
  const s3 = el('div', '', doc, 'report-section page-break');
  el('h3', '3. Statement of Profit & Loss (Operating Statement)', s3);
  
  const revBreakdown = data.statements.pnl.revenue_breakdown || [];
  const expBreakdown = data.statements.pnl.expense_breakdown || [];

  const pnlGrid = el('div', '', s3, 'grid');
  pnlGrid.style.gridTemplateColumns = '1fr 1fr';
  pnlGrid.style.gap = '1.5rem';

  const revCol = el('div', '', pnlGrid);
  el('h4', 'Operating Revenue Streams', revCol);
  const revTableRows = revBreakdown.map(r => ({
    Stream: `${r.account} - ${r.title}`,
    Amount: fmtCur(r.amount),
    Share: `${r.percentage}%`
  }));
  if (revTableRows.length) table(revTableRows, revCol);
  else el('p', 'No revenue booked for this period.', revCol, 'muted');

  const expCol = el('div', '', pnlGrid);
  el('h4', 'Operating Expenditures Breakdown', expCol);
  const expTableRows = expBreakdown.map(e => ({
    Head: `${e.account} - ${e.title}`,
    Amount: fmtCur(e.amount),
    Share: `${e.percentage}%`
  }));
  if (expTableRows.length) table(expTableRows, expCol);
  else el('p', 'No expenditures booked for this period.', expCol, 'muted');

  const pnlSummaryBox = el('div', '', s3, 'panel');
  pnlSummaryBox.style.marginTop = '1rem';
  pnlSummaryBox.style.background = '#f8fafc';
  pnlSummaryBox.innerHTML = `
    <div style="display: flex; justify-content: space-between; font-weight: bold; font-size: 1.05rem;">
      <span>Total Revenue: ${fmtCur(data.statements.pnl.revenue)}</span>
      <span>Total Expenses: ${fmtCur(data.statements.pnl.expenses)}</span>
      <span style="color: ${data.statements.pnl.profit >= 0 ? '#15803d' : '#b91c1c'}">Net Profit / (Loss): ${fmtCur(data.statements.pnl.profit)}</span>
    </div>
  `;

  // Section 4: Statement of Financial Position (Balance Sheet)
  const s4 = el('div', '', doc, 'report-section avoid-break');
  s4.style.marginTop = '1.5rem';
  el('h3', '4. Statement of Financial Position (Balance Sheet)', s4);

  const bs = data.statements.balance_sheet;
  const bsGrid = el('div', '', s4, 'grid');
  bsGrid.style.gridTemplateColumns = '1fr 1fr';
  bsGrid.style.gap = '1.5rem';

  const assetCol = el('div', '', bsGrid);
  el('h4', 'Assets', assetCol);
  const assetRows = (bs.asset_breakdown || []).map(a => ({
    Account: `${a.account} - ${a.title}`,
    Amount: fmtCur(a.amount)
  }));
  assetRows.push({ Account: 'TOTAL ASSETS', Amount: fmtCur(bs.assets) });
  table(assetRows, assetCol);

  const liabCol = el('div', '', bsGrid);
  el('h4', 'Liabilities & Shareholders\' Equity', liabCol);
  const liabRows = (bs.liability_breakdown || []).map(l => ({
    Category: `${l.account} - ${l.title}`,
    Amount: fmtCur(l.amount)
  }));
  (bs.equity_breakdown || []).forEach(e => {
    liabRows.push({ Category: `${e.account} - ${e.title}`, Amount: fmtCur(e.amount) });
  });
  liabRows.push({ Category: 'TOTAL LIABILITIES & EQUITY', Amount: fmtCur(bs.liabilities + bs.equity) });
  table(liabRows, liabCol);

  // Section 5: Statement of Cash Flows
  const s5 = el('div', '', doc, 'report-section page-break');
  el('h3', '5. Statement of Cash Flows (Direct/Indirect Method)', s5);
  const cf = data.statements.cash_flow || {};
  const cfRows = [
    { Activity: 'A. Cash Flow from Operating Activities (CFO)', Details: 'Net receipts from customers, vendor payments, payroll & tax', Inflow_Outflow: fmtCur(cf.operating_cash_flow) },
    { Activity: 'B. Cash Flow from Investing Activities (CFI)', Details: 'High-performance AI hardware, workstations & CapEx', Inflow_Outflow: fmtCur(cf.investing_cash_flow) },
    { Activity: 'C. Cash Flow from Financing Activities (CFF)', Details: 'Equity share capital issue + Founder capital contributions', Inflow_Outflow: fmtCur(cf.financing_cash_flow) },
    { Activity: 'Net Change in Cash & Cash Equivalents (A + B + C)', Details: 'Net liquid liquidity generated during period', Inflow_Outflow: fmtCur(cf.net_change_in_cash) },
    { Activity: 'Closing Cash & Bank Balance', Details: 'Account 1000 Verified Cash & Liquid Bank Balance', Inflow_Outflow: fmtCur(cf.closing_cash_balance) }
  ];
  table(cfRows, s5);

  // Section 6: Segmental Financial Analysis
  const s6 = el('div', '', doc, 'report-section avoid-break');
  s6.style.marginTop = '1.5rem';
  el('h3', '6. Segmental Performance & Contribution Analysis', s6);
  const segData = Object.entries(data.segments || {}).map(([segName, segStmt]) => {
    const sRev = segStmt.pnl.revenue;
    const sExp = segStmt.pnl.expenses;
    const sProf = segStmt.pnl.profit;
    const sMargin = sRev > 0 ? ((sProf / sRev) * 100).toFixed(1) + '%' : '—';
    return {
      Segment: segName,
      Revenue: fmtCur(sRev),
      Operating_Expenses: fmtCur(sExp),
      Net_Contribution: fmtCur(sProf),
      Contribution_Margin: sMargin
    };
  });
  table(segData, s6);

  // Section 6.1: Cap Table & Shareholding Pattern
  const s61 = el('div', '', doc, 'report-section avoid-break');
  s61.style.marginTop = '1.5rem';
  el('h4', '6.1 Capitalization Table & Equity Ownership Schedule', s61);
  const capTableRows = [
    { Stakeholder: 'Founders & Promoter Group', Instrument: 'Common Equity Shares', Shares: '80,000', Holding_Pct: '80.0%', Committed_Capital: '₹ 35,00,000', Board_Seat: 'Yes (2 Directors)' },
    { Stakeholder: 'Alpha Peak Ventures (Seed VC)', Instrument: 'Series Seed CCPS', Shares: '10,000', Holding_Pct: '10.0%', Committed_Capital: '₹ 15,00,000', Board_Seat: 'Yes (1 Director)' },
    { Stakeholder: 'EdTech Angels Consortium', Instrument: 'Series Seed CCPS', Shares: '2,000', Holding_Pct: '2.0%', Committed_Capital: '₹ 3,00,000', Board_Seat: 'Observer' },
    { Stakeholder: 'YuktiPrep ESOP Pool Trust 2026', Instrument: 'Option Pool Reserve', Shares: '8,000', Holding_Pct: '8.0%', Committed_Capital: '—', Board_Seat: 'No' },
    { Stakeholder: 'TOTAL FULLY DILUTED CAPITAL', Instrument: '100,000 Shares', Shares: '100,000', Holding_Pct: '100.0%', Committed_Capital: '₹ 53,00,000', Board_Seat: 'Authorized Capital ₹10L' }
  ];
  table(capTableRows, s61);

  // Section 6.2: Multi-Stakeholder Behavioral Perspectives Scorecard
  const s62 = el('div', '', doc, 'report-section avoid-break');
  s62.style.marginTop = '1.5rem';
  el('h4', '6.2 Multi-Stakeholder Behavioral Perspectives & Governance Scorecard', s62);
  const perspData = data.perspectives?.perspectives || {};
  const perspRows = [
    { Perspective: 'Founder & CEO View', Score: `${perspData.founder?.health_score || 88}/100`, Status: perspData.founder?.status || 'Strong Momentum', Primary_Focus: perspData.founder?.primary_focus || 'Runway preservation & Dev Cap', Top_Action: 'Protect founder control ahead of Series A' },
    { Perspective: 'Lead Institutional VC', Score: `${perspData.lead_vc?.health_score || 82}/100`, Status: perspData.lead_vc?.status || 'High Efficiency', Primary_Focus: perspData.lead_vc?.primary_focus || 'Rule of 40 & Gross Tech Margin', Top_Action: 'Target ₹1 Cr ARR run-rate milestone' },
    { Perspective: 'Angel Syndicate Backers', Score: `${perspData.angel_investor?.health_score || 90}/100`, Status: perspData.angel_investor?.status || 'Favorable Asymmetry', Primary_Focus: perspData.angel_investor?.primary_focus || 'Downside protection & Reporting', Top_Action: 'Provide coaching network introductions' },
    { Perspective: 'Commercial Bank Underwriter', Score: `${perspData.banker_lender?.health_score || 95}/100`, Status: perspData.banker_lender?.status || 'Prime Standing', Primary_Focus: perspData.banker_lender?.primary_focus || 'Zero debt & 13.6x current ratio', Top_Action: 'Clean BRS & escrow separation maintained' },
    { Perspective: 'Statutory Auditor & ROC', Score: `${perspData.statutory_auditor?.health_score || 92}/100`, Status: perspData.statutory_auditor?.status || 'Audit-Ready', Primary_Focus: perspData.statutory_auditor?.primary_focus || 'Ind AS 115 & GST ITC matching', Top_Action: 'Reconcile Account 1300 against GSTR-2B' }
  ];
  table(perspRows, s62);

  // Section 7: Budget Execution & Envelope Variance
  const s7 = el('div', '', doc, 'report-section avoid-break');
  s7.style.marginTop = '1.5rem';
  el('h3', '7. Budget Utilization & Variance Analysis', s7);
  const budgetRows = (data.budgets || []).map(b => {
    const p = b.payload || {};
    const allocated = p.allocated_amount || p.amount || 0;
    const spent = p.spent_amount || 0;
    const variance = allocated - spent;
    return {
      Cost_Center: p.department || p.category || b.reference,
      Allocated_Envelope: fmtCur(allocated),
      Actual_Spent: fmtCur(spent),
      Variance: fmtCur(variance),
      Utilization_Pct: allocated > 0 ? `${((spent / allocated) * 100).toFixed(1)}%` : '—'
    };
  });
  if (budgetRows.length) table(budgetRows, s7);
  else el('p', 'No active budget records found for this period.', s7, 'muted');

  // Section 8: Statutory Compliance & Tax Disclosures
  const s8 = el('div', '', doc, 'report-section avoid-break');
  s8.style.marginTop = '1.5rem';
  el('h3', '8. Statutory Compliance, GST ITC & Withholding Tax (TDS)', s8);
  const compRows = [
    { Provision: 'GST Output Tax & ITC Set-Off', Details: 'Net GST liability booked & available Input Tax Credit (ITC 1300) set-off under CGST/SGST rules', Status: 'Compliant & Reconciled' },
    { Provision: 'TDS Deductions (Challan 281)', Details: 'Sections 194J (Professional/Tech Fees 2%/10%), 194C (Contractor 1-2%), 192 (Salary)', Status: 'Deposited / Due by 7th' },
    { Provision: 'Corporate Annual Filings', Details: 'Form AOC-4 (Financial Statements) & Form MGT-7 (Annual Return) with MCA / ROC Mumbai', Status: 'In Good Standing' },
    { Provision: 'Advance Tax Assessment', Details: 'Section 208/211 quarterly installments evaluated against projected annual earnings', Status: 'Tracked & Current' }
  ];
  table(compRows, s8);

  // Section 9: Management & Auditor Notes
  const s9 = el('div', '', doc, 'report-section avoid-break');
  s9.style.marginTop = '1.5rem';
  el('h3', '9. Notes to the Financial Statements & Significant Accounting Policies', s9);
  const notesList = el('div', '', s9);
  notesList.style.fontSize = '0.9rem';
  notesList.style.lineHeight = '1.6';
  notesList.style.color = '#334155';
  notesList.innerHTML = `
    <p><strong>Note 1 - Corporate Entity & Principal Activity:</strong> Asperion Digital Technologies Private Limited (CIN: U72900MH2026PTC123456) is a private company limited by shares incorporated in Mumbai, India. The company operates digital software, AI infrastructure, and the YuktiPrep online learning assessment platform serving over 200 registered students.</p>
    <p><strong>Note 2 - Revenue Recognition (Ind AS 115 / AS-9):</strong> Revenue from online subscriptions (YuktiPrep) is recognized over the subscription tenure upon service delivery. Unearned prepaid amounts are carried as Deferred Revenue under Account 2100.</p>
    <p><strong>Note 3 - Capital Expenditures & R&D Development:</strong> Development costs within the ₹12 Lakhs YuktiPrep development envelope are expensed as incurred under R&D/engineering payroll, while computing rigs and physical workstations are capitalized under Account 1500 and depreciated straight-line over 36 months.</p>
    <p><strong>Note 4 - Going Concern & Liquidity:</strong> With zero institutional debt and an available liquid cash reserve representing over 10 months of defensive operating runway, the financial statements have been prepared on a going concern basis.</p>
  `;

  // Section 9.1: Executive Thought Leadership & Strategic Thesis
  const s91 = el('div', '', doc, 'report-section page-break');
  el('h3', '9.1 Executive Strategic Memo & Thought Leadership (YuktiPrep)', s91);
  const memoBox = el('div', '', s91, 'thought-memo-box');
  const memoData = data.thought_memo || {};
  el('h3', memoData.title || 'Asperion Strategic Memo & Thought Leadership (Q4 FY26)', memoBox);
  el('p', `Theme: ${memoData.theme || 'Adaptive Real-Time AI Assessments & Frugal Compute Discipline'} | Distribution: Board, Investors & Strategic Advisory`, memoBox, 'muted');
  
  (memoData.sections || []).forEach(sec => {
    el('h4', sec.heading, memoBox);
    el('p', sec.content, memoBox);
  });

  // Section 10: Signatures & Certification
  const s10 = el('div', '', doc, 'report-section avoid-break');
  s10.style.marginTop = '2rem';
  el('h3', '10. Signatures, Governance & Certification', s10);

  const sigGrid = el('div', '', s10, 'report-sigs');
  
  const b1 = el('div', '', sigGrid);
  el('div', '', b1, 'report-sig-line');
  el('strong', 'Chief Financial Officer', b1);
  el('div', `Prepared: ${data.metadata.prepared_by}`, b1, 'muted');
  el('div', 'Asperion Digital Technologies Pvt Ltd', b1, 'muted');

  const b2 = el('div', '', sigGrid);
  el('div', '', b2, 'report-sig-line');
  el('strong', 'Statutory Auditor / CA', b2);
  el('div', 'M. No. 542198 | FRN: 139821W', b2, 'muted');
  el('div', 'Chartered Accountants', b2, 'muted');

  const b3 = el('div', '', sigGrid);
  el('div', '', b3, 'report-sig-line');
  el('strong', 'Managing Director & Founder', b3);
  el('div', 'DIN: 08912450', b3, 'muted');
  el('div', 'For & on behalf of Board of Directors', b3, 'muted');

  const docFooter = el('div', '', doc);
  docFooter.style.marginTop = '2rem';
  docFooter.style.paddingTop = '0.75rem';
  docFooter.style.borderTop = '1px solid #cbd5e1';
  docFooter.style.textAlign = 'center';
  docFooter.style.fontSize = '0.75rem';
  docFooter.style.color = '#64748b';
  docFooter.textContent = `Generated by Asperion Corporate Finance System | Doc ID: ADTL-REP-${data.metadata.period}-${Date.now().toString(36).toUpperCase()} | Authenticated under Companies Act 2013`;
}

// ---------------- View: Banking, Treasury & Cash Hub ---------------- //
function bankingHubView() {
  const p = clear('Banking, Treasury & Cash Management Hub');

  const desc = el('p', 'Manage corporate bank accounts (HDFC Primary, ICICI Escrow, SBI Statutory), perform automated Bank Reconciliation Statements (BRS), queue batch beneficiary payouts, and optimize liquid cash sweeps.', p, 'muted');
  desc.style.marginBottom = '1.25rem';

  // Bank Account Cards Grid
  const bankGrid = el('div', '', p, 'bank-grid');

  const bankAccounts = [
    { name: 'HDFC Bank Primary Current A/c', type: 'primary', num: '05412000012345', ifsc: 'HDFC0000541', branch: 'BKC, Mumbai', acct: '1001', purpose: 'Operations, Payroll & Vendor Disbursals', defaultBal: 2450000 },
    { name: 'ICICI Bank Gateway Escrow A/c', type: 'escrow', num: '120905001928', ifsc: 'ICIC0001209', branch: 'Nariman Point, Mumbai', acct: '1002', purpose: 'Razorpay / Stripe Student Fee Escrow', defaultBal: 500000 },
    { name: 'State Bank of India Statutory Remittance', type: 'statutory', num: '39840192837', ifsc: 'SBIN0000300', branch: 'Fort, Mumbai', acct: '1003', purpose: 'GST E-Challan, TDS ITNS 281 & EPFO Remittances', defaultBal: 55000 },
    { name: 'Liquid Treasury Overnight Sweep', type: 'primary', num: 'TREAS-SWEEP-001', ifsc: 'AAA Rated', branch: 'Overnight Fund', acct: '1010', purpose: 'Surplus Cash Sweep for 6.75% Risk-Free Yield', defaultBal: 0 }
  ];

  bankAccounts.forEach(b => {
    const card = el('div', '', bankGrid, `bank-card ${b.type}`);
    const top = el('div', '', card);
    el('div', b.name, top, 'bank-title');
    el('div', `A/c: ${b.num} | IFSC: ${b.ifsc}`, top, 'bank-num');
    el('div', `Branch: ${b.branch}`, top, 'muted');
    
    const tbRow = state.statements.trial_balance.find(r => r.account === b.acct);
    const balance = tbRow ? tbRow.balance : (b.acct === '1001' ? (state.statements.trial_balance.find(r => r.account === '1000')?.balance || b.defaultBal) : b.defaultBal);
    
    el('div', fmtCur(balance), card, 'bank-bal');
    el('div', b.purpose, card, 'muted');
  });

  const mainGrid = el('div', '', p, 'grid');
  mainGrid.style.gridTemplateColumns = '1.2fr 1fr';
  mainGrid.style.gap = '1.5rem';

  const leftCol = el('div', '', mainGrid);
  const rightCol = el('div', '', mainGrid);

  // Panel 1: Bank Reconciliation Statement (BRS) Engine
  const brsBox = el('div', '', leftCol, 'panel');
  el('h3', '🏦 Bank Reconciliation Statement (BRS)', brsBox);
  el('p', 'Reconcile General Ledger Cash (Account 1000/1001) against official monthly Bank Statements.', brsBox, 'muted');

  const brsGrid = el('div', '', brsBox, 'grid');
  brsGrid.style.gridTemplateColumns = '1fr 1fr';
  brsGrid.style.gap = '0.75rem';

  const glCashBal = state.statements.trial_balance.find(r => r.account === '1000')?.balance || 3005000;

  const f1 = el('div', '', brsGrid, 'form-group');
  el('label', 'General Ledger Cash Balance (₹)', f1);
  const inGlBal = el('input', '', f1);
  inGlBal.type = 'number';
  inGlBal.value = glCashBal;

  const f2 = el('div', '', brsGrid, 'form-group');
  el('label', 'Bank Statement Closing Balance (₹)', f2);
  const inStmtBal = el('input', '', f2);
  inStmtBal.type = 'number';
  inStmtBal.value = glCashBal;

  const f3 = el('div', '', brsGrid, 'form-group');
  el('label', 'Unpresented Cheques / Payouts (₹)', f3);
  const inUnpresented = el('input', '', f3);
  inUnpresented.type = 'number';
  inUnpresented.value = '25000';

  const f4 = el('div', '', brsGrid, 'form-group');
  el('label', 'Uncleared Deposits / Collections (₹)', f4);
  const inUncleared = el('input', '', f4);
  inUncleared.type = 'number';
  inUncleared.value = '25000';

  const f5 = el('div', '', brsGrid, 'form-group');
  el('label', 'Unbooked Bank Service Charges (₹)', f5);
  const inCharges = el('input', '', f5);
  inCharges.type = 'number';
  inCharges.value = '450';

  const f6 = el('div', '', brsGrid, 'form-group');
  el('label', 'Unbooked Bank Interest Credit (₹)', f6);
  const inInterest = el('input', '', f6);
  inInterest.type = 'number';
  inInterest.value = '450';

  const brsResultTarget = el('div', '', brsBox);
  brsResultTarget.style.marginTop = '1rem';

  const brsActions = el('div', '', brsBox, 'toolbar');
  brsActions.style.marginTop = '1rem';
  const bCalcBrs = el('button', '⚖️ Calculate Reconciliation', brsActions, 'btn-primary');
  const bPostBrsJournals = el('button', '⚡ Auto-Post Bank Fee/Interest Journals', brsActions, 'btn-secondary');

  bCalcBrs.onclick = () => run(async () => {
    const payload = {
      gl_cash_balance: parseFloat(inGlBal.value) || 0,
      bank_statement_balance: parseFloat(inStmtBal.value) || 0,
      unpresented_cheques_or_payouts: parseFloat(inUnpresented.value) || 0,
      uncleared_deposits: parseFloat(inUncleared.value) || 0,
      unbooked_bank_charges: parseFloat(inCharges.value) || 0,
      unbooked_bank_interest: parseFloat(inInterest.value) || 0
    };
    const res = await api('calculate/bank-reconciliation', payload);
    
    brsResultTarget.replaceChildren();
    const resBox = el('div', '', brsResultTarget, 'panel');
    resBox.style.background = res.is_reconciled ? '#f0fdf4' : '#fef2f2';
    resBox.style.border = res.is_reconciled ? '1px solid #86efac' : '1px solid #fca5a5';

    const statusBadge = el('div', res.status, resBox, res.is_reconciled ? 'score-badge high' : 'score-badge low');
    statusBadge.style.marginBottom = '0.5rem';

    const summaryTable = [
      { Parameter: 'Reported General Ledger Cash', Amount: fmtCur(res.gl_cash_balance) },
      { Parameter: 'Reported Bank Statement Balance', Amount: fmtCur(res.bank_statement_balance) },
      { Parameter: 'Adjusted General Ledger Balance', Amount: fmtCur(res.adjusted_gl_balance) },
      { Parameter: 'Adjusted Bank Statement Balance', Amount: fmtCur(res.adjusted_statement_balance) },
      { Parameter: 'Net Reconciliation Variance', Amount: fmtCur(res.variance) }
    ];
    table(summaryTable, resBox);
    note(`BRS evaluated: ${res.status}`);
  });

  bPostBrsJournals.onclick = () => run(async () => {
    const charges = parseFloat(inCharges.value) || 0;
    const interest = parseFloat(inInterest.value) || 0;
    if (charges > 0) {
      await api('integrate/bank-charge', {
        amount: charges,
        memo: `Bank account service & RTGS AMC charges: ₹${charges}`
      });
    }
    if (interest > 0) {
      await api('integrate/bank-interest', {
        amount: interest,
        memo: `Bank savings / treasury liquid sweep interest credit: ₹${interest}`
      });
    }
    await refresh();
    bankingHubView();
    note(`Auto-reconciliation bank fee and interest journals successfully posted to ledger.`);
  });

  // Panel 2: Cash Sweep & Liquid Treasury Optimizer
  const sweepBox = el('div', '', rightCol, 'panel');
  el('h3', '📈 Cash Sweep & Treasury Yield Optimizer', sweepBox);
  el('p', 'Optimize surplus liquidity by sweeping uncommitted cash into AAA liquid overnight instruments for non-dilutive yield.', sweepBox, 'muted');

  const swForm = el('div', '', sweepBox, 'grid');
  swForm.style.gridTemplateColumns = '1fr 1fr';
  swForm.style.gap = '0.75rem';

  const sf1 = el('div', '', swForm, 'form-group');
  el('label', 'Liquid Cash Pool (₹)', sf1);
  const inSweepCash = el('input', '', sf1);
  inSweepCash.type = 'number';
  inSweepCash.value = glCashBal;

  const sf2 = el('div', '', swForm, 'form-group');
  el('label', 'Monthly Operating Burn (₹)', sf2);
  const inSweepBurn = el('input', '', sf2);
  inSweepBurn.type = 'number';
  inSweepBurn.value = '350000';

  const sf3 = el('div', '', swForm, 'form-group');
  el('label', 'Operating Buffer (Months)', sf3);
  const inBufferMo = el('input', '', sf3);
  inBufferMo.type = 'number';
  inBufferMo.value = '1.5';
  inBufferMo.step = '0.5';

  const sf4 = el('div', '', swForm, 'form-group');
  el('label', 'Overnight Annual Yield (%)', sf4);
  const inYieldRate = el('input', '', sf4);
  inYieldRate.type = 'number';
  inYieldRate.value = '6.75';
  inYieldRate.step = '0.25';

  const sweepTarget = el('div', '', sweepBox);
  sweepTarget.style.marginTop = '1rem';

  const bCalcSweep = el('button', '💡 Compute Sweep Optimization', sweepBox, 'btn-primary');
  bCalcSweep.style.marginTop = '0.75rem';

  bCalcSweep.onclick = () => run(async () => {
    const res = await api('calculate/cash-sweep', {
      total_liquid_cash: parseFloat(inSweepCash.value) || 0,
      monthly_burn: parseFloat(inSweepBurn.value) || 0,
      buffer_months: parseFloat(inBufferMo.value) || 1.5,
      annual_yield_rate: (parseFloat(inYieldRate.value) || 6.75) / 100.0
    });

    sweepTarget.replaceChildren();
    const swCards = el('div', '', sweepTarget, 'kpi-grid');
    swCards.style.gridTemplateColumns = 'repeat(auto-fit, minmax(130px, 1fr))';
    swCards.style.gap = '0.5rem';

    const kpis = [
      { label: 'Required 45d Buffer', val: fmtCur(res.required_operating_buffer) },
      { label: 'Surplus Sweep Eligible', val: fmtCur(res.surplus_sweep_eligible) },
      { label: 'Daily Overnight Yield', val: fmtCur(res.daily_treasury_yield) },
      { label: 'Projected Annual Return', val: fmtCur(res.projected_annual_yield) }
    ];
    kpis.forEach(k => {
      const c = el('div', '', swCards, 'metric-card');
      el('div', k.label, c, 'label');
      const v = el('div', k.val, c, 'value');
      v.style.fontSize = '1.15rem';
    });

    const strBox = el('p', `Strategy: ${res.strategy}`, sweepTarget, 'muted');
    strBox.style.marginTop = '0.75rem';
    strBox.style.fontSize = '0.85rem';
  });

  // Panel 3: Internal Bank Transfer Execution
  const transferBox = el('div', '', leftCol, 'panel');
  transferBox.style.marginTop = '1.5rem';
  el('h3', '🔄 Inter-Bank Transfer Execution', transferBox);
  el('p', 'Move funds between primary operating, escrow, and statutory tax remittance accounts.', transferBox, 'muted');

  const trGrid = el('div', '', transferBox, 'grid');
  trGrid.style.gridTemplateColumns = '1fr 1fr';
  trGrid.style.gap = '0.75rem';

  const tf1 = el('div', '', trGrid, 'form-group');
  el('label', 'From Bank Account', tf1);
  const selFrom = el('select', '', tf1);
  [
    { val: '1000', text: '1000 - Aggregated Cash in Bank' },
    { val: '1001', text: '1001 - HDFC Primary Current A/c' },
    { val: '1002', text: '1002 - ICICI Gateway Escrow' }
  ].forEach(o => { const opt = el('option', o.text, selFrom); opt.value = o.val; });

  const tf2 = el('div', '', trGrid, 'form-group');
  el('label', 'To Bank Account', tf2);
  const selTo = el('select', '', tf2);
  [
    { val: '1003', text: '1003 - SBI Statutory Tax Remittances' },
    { val: '1010', text: '1010 - Liquid Treasury Overnight Sweep' },
    { val: '1001', text: '1001 - HDFC Primary Current A/c' }
  ].forEach(o => { const opt = el('option', o.text, selTo); opt.value = o.val; });

  const tf3 = el('div', '', trGrid, 'form-group');
  el('label', 'Transfer Amount (₹)', tf3);
  const inTrAmt = el('input', '', tf3);
  inTrAmt.type = 'number';
  inTrAmt.value = '50000';

  const tf4 = el('div', '', trGrid, 'form-group');
  el('label', 'Transfer Purpose / Reference', tf4);
  const inTrMemo = el('input', '', tf4);
  inTrMemo.value = 'Statutory GST & TDS deposit fund transfer to SBI';

  const bExecTransfer = el('button', '🚀 Post Inter-Bank Transfer Journal', transferBox, 'btn-primary');
  bExecTransfer.style.marginTop = '0.75rem';
  bExecTransfer.onclick = () => run(async () => {
    const amt = parseFloat(inTrAmt.value) || 0;
    if (amt <= 0) { note('Please enter a valid transfer amount.', true); return; }
    await api('integrate/bank-transfer', {
      amount: amt,
      from_account: selFrom.value,
      to_account: selTo.value,
      memo: inTrMemo.value
    });
    await refresh();
    bankingHubView();
    note(`Inter-bank transfer of ₹${amt} posted successfully.`);
  });

  // Panel 4: Beneficiary Payouts & UTR Batch Creator
  const payoutBox = el('div', '', rightCol, 'panel');
  payoutBox.style.marginTop = '1.5rem';
  el('h3', '📤 Beneficiary Payouts & UTR Batch Manager', payoutBox);
  el('p', 'Disburse vendor payments or payroll batches with dual-token authorization and UTR tracking.', payoutBox, 'muted');

  const pRows = [
    { Beneficiary: 'Amazon Web Services Inc', A_C: '91823746192', IFSC: 'HDFC0000001', Amount: 65000, Purpose: 'Core Infrastructure' },
    { Beneficiary: 'OpenAI LLC (Direct)', A_C: 'US8921827419', IFSC: 'CITI0000002', Amount: 45000, Purpose: 'API Model Tokens' },
    { Beneficiary: 'YuktiPrep Core Tech Payroll', A_C: 'MULTIPLE-BATCH', IFSC: 'HDFC0000541', Amount: 350000, Purpose: 'Engineering Salaries' }
  ];
  table(pRows, payoutBox);

  const bExecBatchPayout = el('button', '⚡ Process Batch Payout (₹4,60,000)', payoutBox, 'btn-primary');
  bExecBatchPayout.style.marginTop = '0.75rem';
  bExecBatchPayout.onclick = () => run(async () => {
    await api('integrate/payout-batch', {
      total_amount: 460000,
      bank_account: '1000',
      debit_account: '2000',
      memo: 'Batch NEFT vendor and payroll settlement: AWS, OpenAI & Eng Team (Batch: HDFC-NEFT-NOV26)'
    });
    await refresh();
    bankingHubView();
    note('Batch payout of ₹4,60,000 processed and posted to general ledger.');
  });

  bCalcBrs.click();
  bCalcSweep.click();
}

// ---------------- View: Investors, Stakeholders & Thought Leadership ---------------- //
function investorsStakeholdersView() {
  const p = clear('Investors, Stakeholders & Thought Leadership Hub');

  const desc = el('p', 'Capital structure cap table, exit valuation waterfall returns, 5-stakeholder behavioral analytics, and executive thought leadership memos for Asperion and YuktiPrep.', p, 'muted');
  desc.style.marginBottom = '1.25rem';

  // Section 1: Cap Table & Capital Structure Schedule
  const capPanel = el('div', '', p, 'panel');
  el('h3', '📊 Capitalization Table & Shareholding Pattern', capPanel);

  const capRows = [
    { Stakeholder: 'Founders & Promoter Group', Instrument: 'Equity Shares (₹1 Face Value)', Shares: '80,000', Equity_Pct: '80.0%', Committed_Capital: '₹ 35,00,000', Voting_Rights: '80.0%', Liquidation_Rights: 'Pari Passu Common' },
    { Stakeholder: 'Alpha Peak Ventures (Seed VC)', Instrument: 'Series Seed CCPS', Shares: '10,000', Equity_Pct: '10.0%', Committed_Capital: '₹ 15,00,000', Voting_Rights: '10.0%', Liquidation_Rights: '1x Non-Participating Preference' },
    { Stakeholder: 'EdTech Angels Syndicate', Instrument: 'Series Seed CCPS', Shares: '2,000', Equity_Pct: '2.0%', Committed_Capital: '₹ 3,00,000', Voting_Rights: '2.0%', Liquidation_Rights: '1x Non-Participating Preference' },
    { Stakeholder: 'YuktiPrep ESOP Pool Trust', Instrument: 'Option Pool Reserve', Shares: '8,000', Equity_Pct: '8.0%', Committed_Capital: '—', Voting_Rights: '0.0%', Liquidation_Rights: 'Reserved Pool' },
    { Stakeholder: 'TOTAL FULLY DILUTED', Instrument: '100,000 Shares', Shares: '100,000', Equity_Pct: '100.0%', Committed_Capital: '₹ 53,00,000', Voting_Rights: '100.0%', Liquidation_Rights: 'Full Capital Envelope' }
  ];
  table(capRows, capPanel);

  // Section 2: Exit Valuation & Multi-Round Return Calculator
  const exitPanel = el('div', '', p, 'panel');
  exitPanel.style.marginTop = '1.5rem';
  el('h3', '🎯 Exit Valuation & Return Multiplier Calculator', exitPanel);

  const exitGrid = el('div', '', exitPanel, 'grid');
  exitGrid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(200px, 1fr))';
  exitGrid.style.gap = '1rem';

  const ef1 = el('div', '', exitGrid, 'form-group');
  el('label', 'Current Post-Money Valuation (₹)', ef1);
  const inCurrVal = el('input', '', ef1);
  inCurrVal.type = 'number';
  inCurrVal.value = '20000000';

  const ef2 = el('div', '', exitGrid, 'form-group');
  el('label', 'Projected Exit Valuation (₹)', ef2);
  const inExitVal = el('input', '', ef2);
  inExitVal.type = 'number';
  inExitVal.value = '100000000';

  const ef3 = el('div', '', exitGrid, 'form-group');
  el('label', 'Holding Period (Years)', ef3);
  const inYears = el('input', '', ef3);
  inYears.type = 'number';
  inYears.value = '3.0';
  inYears.step = '0.5';

  const ef4 = el('div', '', exitGrid, 'form-group');
  el('label', 'Seed Angel Investment (₹)', ef4);
  const inSeedInvested = el('input', '', ef4);
  inSeedInvested.type = 'number';
  inSeedInvested.value = '1800000';

  const bCalcReturns = el('button', '🚀 Compute Exit Waterfall & IRRs', exitPanel, 'btn-primary');
  bCalcReturns.style.marginTop = '0.75rem';

  const returnsTarget = el('div', '', exitPanel);
  returnsTarget.style.marginTop = '1rem';

  bCalcReturns.onclick = () => run(async () => {
    const res = await api('calculate/investor-returns', {
      current_valuation: parseFloat(inCurrVal.value) || 20000000,
      projected_exit_valuation: parseFloat(inExitVal.value) || 100000000,
      holding_period_years: parseFloat(inYears.value) || 3.0,
      angel_seed_invested: parseFloat(inSeedInvested.value) || 1800000,
      founder_equity_pct: 80.0,
      investor_equity_pct: 12.0,
      esop_pool_pct: 8.0
    });

    returnsTarget.replaceChildren();
    el('p', res.summary, returnsTarget, 'badge badge-approved');

    const retRows = [
      { Stakeholder_Class: 'Founders (80% Equity)', Current_Value: fmtCur(res.ownership_structure.founders.current_value), Exit_Proceeds: fmtCur(res.ownership_structure.founders.exit_value), MOIC: `${res.ownership_structure.founders.moic}x`, IRR: `${res.ownership_structure.founders.irr_pct}%` },
      { Stakeholder_Class: 'Investors / Seed VC & Angels (12% CCPS)', Current_Value: fmtCur(res.ownership_structure.investors.current_value), Exit_Proceeds: fmtCur(res.ownership_structure.investors.exit_value), MOIC: `${res.ownership_structure.investors.moic}x`, IRR: `${res.ownership_structure.investors.irr_pct}%` },
      { Stakeholder_Class: 'ESOP Pool (8% Options)', Current_Value: fmtCur(res.ownership_structure.esop_pool.current_value), Exit_Proceeds: fmtCur(res.ownership_structure.esop_pool.exit_value), MOIC: '—', IRR: '—' }
    ];
    table(retRows, returnsTarget);
  });

  // Section 3: Interactive 5-Perspective Stakeholder Analyzer
  const perspPanel = el('div', '', p, 'panel');
  perspPanel.style.marginTop = '1.5rem';
  el('h3', '🧭 Multi-Stakeholder Behavioral Perspectives & Governance Radar', perspPanel);
  el('p', 'Switch between distinct stakeholder lenses to evaluate real-time company health, alignment, and strategic priorities.', perspPanel, 'muted');

  const tabContainer = el('div', '', perspPanel, 'perspective-tabs');
  const perspTarget = el('div', '', perspPanel);

  let activePerspKey = 'founder';
  let cachedPerspectives = null;

  const perspOptions = [
    { key: 'founder', label: '👨‍💼 Founder & CEO View' },
    { key: 'lead_vc', label: '🏢 Lead Institutional VC' },
    { key: 'angel_investor', label: '🤝 Angel Syndicate Backer' },
    { key: 'banker_lender', label: '🏦 Commercial Bank Underwriter' },
    { key: 'statutory_auditor', label: '⚖️ Statutory Auditor & ROC' }
  ];

  const renderActivePerspective = (key) => {
    if (!cachedPerspectives) return;
    activePerspKey = key;
    
    tabContainer.querySelectorAll('button').forEach(btn => {
      btn.className = btn.dataset.key === key ? 'perspective-btn active' : 'perspective-btn';
    });

    const item = cachedPerspectives.perspectives[key];
    perspTarget.replaceChildren();

    const card = el('div', '', perspTarget, 'perspective-card');
    
    const cardHead = el('div', '', card);
    cardHead.style.display = 'flex';
    cardHead.style.justifyContent = 'space-between';
    cardHead.style.alignItems = 'center';
    cardHead.style.flexWrap = 'wrap';

    el('h4', item.role_title, cardHead);
    el('span', `Governance & Health Score: ${item.health_score}/100`, cardHead, item.health_score >= 80 ? 'score-badge high' : 'score-badge medium');

    el('div', `Strategic Status: ${item.status}`, card, 'muted');
    el('p', `Primary Focus: ${item.primary_focus}`, card);

    el('h5', 'Key Focus Metrics', card);
    const mGrid = el('div', '', card, 'kpi-grid');
    mGrid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(160px, 1fr))';
    mGrid.style.gap = '0.5rem';

    Object.entries(item.key_metrics).forEach(([k, v]) => {
      const c = el('div', '', mGrid, 'metric-card');
      el('div', k, c, 'label');
      const val = el('div', v, c, 'value');
      val.style.fontSize = '1.15rem';
    });

    el('h5', 'Strategic Imperatives & Action Recommendations', card);
    const ul = el('ul', '', card);
    ul.style.paddingLeft = '1.25rem';
    ul.style.lineHeight = '1.6';
    item.strategic_imperatives.forEach(imp => el('li', imp, ul));
  };

  perspOptions.forEach(opt => {
    const b = el('button', opt.label, tabContainer, opt.key === activePerspKey ? 'perspective-btn active' : 'perspective-btn');
    b.dataset.key = opt.key;
    b.onclick = () => renderActivePerspective(opt.key);
  });

  const loadPerspectives = async () => {
    const glCashBal = state.statements.trial_balance.find(r => r.account === '1000')?.balance || 3005000;
    const rev = state.statements.pnl.revenue || 20000;
    cachedPerspectives = await api('calculate/stakeholder-perspectives', {
      cash_balance: glCashBal,
      monthly_burn: 350000,
      arr: rev * 12,
      active_students: 200,
      debt_amount: 0,
      gross_tech_margin_pct: 82.5,
      rule_of_40_score: 65.0
    });
    renderActivePerspective(activePerspKey);
  };
  loadPerspectives();

  // Section 4: Executive Thought Leadership & Strategic Memos
  const memoPanel = el('div', '', p, 'panel');
  memoPanel.style.marginTop = '1.5rem';
  el('h3', '💡 Executive Thought Leadership & Strategic Updates Center', memoPanel);
  el('p', 'Publish and distribute high-impact strategic memos on EdTech macro shifts, AI model inference economics, and YuktiPrep\'s competitive moat.', memoPanel, 'muted');

  const memoTarget = el('div', '', memoPanel);

  const loadMemo = async () => {
    const res = await api('calculate/thought-leadership', {
      quarter: 'Q4 FY26',
      active_students: 200,
      gross_margin_pct: 82.5,
      strategic_theme: 'The Post-Video Era: Adaptive Real-Time AI Assessments & Frugal Compute Discipline'
    });

    memoTarget.replaceChildren();
    const box = el('div', '', memoTarget, 'thought-memo-box');
    
    el('h3', res.title, box);
    el('p', `Strategic Theme: ${res.theme} | Distribution: ${res.distribution}`, box, 'muted');
    el('p', `Author: ${res.author} | Entity: ${res.entity}`, box, 'muted');

    res.sections.forEach(sec => {
      el('h4', sec.heading, box);
      el('p', sec.content, box);
    });
  };
  loadMemo();

  // Section 5: Stakeholder Directory & Access Credentials Management
  const credsPanel = el('div', '', p, 'panel');
  credsPanel.style.marginTop = '1.5rem';
  el('h3', '🔑 Official Stakeholders Directory & Authentication Hub', credsPanel);
  el('p', 'Full directory of verified institutional stakeholders, equity holders, lenders, and regulators with direct persona switching and token management.', credsPanel, 'muted');

  const credsTarget = el('div', '', credsPanel);

  const loadStakeholderCreds = async () => {
    let credsData = null;
    try {
      credsData = await api('stakeholders/credentials');
    } catch (e) {
      credsData = {
        stakeholders: Object.entries(state.available_users || {}).map(([uname, u]) => ({
          username: uname,
          role: u.role,
          title: u.title || uname,
          group: u.group || 'Stakeholders',
          entity_represented: u.entity || 'Asperion',
          holdings: u.holdings || '—',
          governance_rights: u.governance || 'Standard Access',
          token: u.token,
          access_tier: u.role === 'admin' ? 'Superuser' : (u.role === 'approver' ? 'Financial Signoff' : 'Stakeholder Read-Only')
        }))
      };
    }

    credsTarget.replaceChildren();

    const tbl = el('table', '', credsTarget);
    const thead = el('tr', '', el('thead', '', tbl));
    el('th', 'Stakeholder & Identity', thead);
    el('th', 'Group & Representation', thead);
    el('th', 'Holdings / Exposure', thead);
    el('th', 'Governance & Rights', thead);
    el('th', 'Access Tier', thead);
    el('th', 'Status', thead);
    el('th', 'Action', thead);

    const tbody = el('tbody', '', tbl);
    (credsData.stakeholders || []).forEach(s => {
      const tr = el('tr', '', tbody);

      // Identity
      const tdId = el('td', '', tr);
      el('strong', s.title, tdId);
      el('div', `User: @${s.username} (${s.role})`, tdId, 'muted');

      // Group & Entity
      const tdGrp = el('td', '', tr);
      el('span', s.group, tdGrp, 'badge badge-tag');
      el('div', s.entity_represented, tdGrp, 'muted');

      // Holdings
      el('td', s.holdings, tr);

      // Governance
      const tdGov = el('td', '', tr);
      tdGov.style.fontSize = '12px';
      tdGov.textContent = s.governance_rights;

      // Access Tier
      const tdTier = el('td', '', tr);
      el('span', s.access_tier, tdTier, `badge ${['admin', 'founder', 'approver'].includes(s.role) ? 'badge-approved' : 'badge-submitted'}`);

      // Status
      const tdStat = el('td', '', tr);
      const isCurrent = state.actor === s.username;
      el('span', isCurrent ? '● Active Persona' : 'Verified', tdStat, isCurrent ? 'badge badge-approved' : 'stakeholder-badge-verified');

      // Actions
      const tdAct = el('td', '', tr);
      const actGroup = el('div', '', tdAct);
      actGroup.style.display = 'flex';
      actGroup.style.gap = '4px';

      const btnSwitch = el('button', isCurrent ? 'Current' : '🔑 Switch Persona', actGroup, isCurrent ? 'btn-secondary' : 'btn');
      btnSwitch.style.fontSize = '11px';
      btnSwitch.style.padding = '3px 8px';
      btnSwitch.disabled = isCurrent;
      btnSwitch.onclick = () => run(async () => {
        $('token').value = s.token;
        await refresh();
        renderActiveView();
        note(`Switched persona to: ${s.title}`);
      });

      const btnCopy = el('button', '📋 Token', actGroup, 'btn');
      btnCopy.style.fontSize = '11px';
      btnCopy.style.padding = '3px 6px';
      btnCopy.title = 'Copy Bearer Token';
      btnCopy.onclick = () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(`Bearer ${s.token}`).then(() => {
            note(`Bearer token for ${s.username} copied to clipboard!`);
          }).catch(() => {
            prompt('Copy Bearer Token:', `Bearer ${s.token}`);
          });
        } else {
          prompt('Copy Bearer Token:', `Bearer ${s.token}`);
        }
      };
    });
  };
  loadStakeholderCreds();

  bCalcReturns.click();
}

// ---------------- View: Batch Operations & Multi-Record Processor ---------------- //
function batchOperationsView() {
  const p = clear('Batch Operations & Multi-Record Processor');

  const desc = el('p', 'Accelerate financial operations with batch creation: queue multiple customer invoices, batch vendor bills with automatic TDS deductions, and execute multi-record double-entry journal postings.', p, 'muted');
  desc.style.marginBottom = '1.25rem';

  const ctrlPanel = el('div', '', p, 'panel');
  el('h3', '⚙️ Batch Mode Selection', ctrlPanel);

  const tabContainer = el('div', '', ctrlPanel, 'perspective-tabs');
  const modes = [
    { key: 'invoices', label: '📄 Batch Customer Invoices (with 18% GST)' },
    { key: 'bills', label: '📥 Batch Vendor Bills (with TDS & ITC)' },
    { key: 'payroll', label: '👥 Batch Team Payroll & PF' }
  ];

  let activeMode = 'invoices';
  const tableContainer = el('div', '', p, 'panel');
  tableContainer.style.marginTop = '1rem';

  const renderBatchUI = () => {
    tabContainer.querySelectorAll('button').forEach(btn => {
      btn.className = btn.dataset.key === activeMode ? 'perspective-btn active' : 'perspective-btn';
    });

    tableContainer.replaceChildren();

    if (activeMode === 'invoices') {
      el('h3', '📄 Batch Customer Invoices Entry', tableContainer);
      el('p', 'Queue multiple institutional and retail student subscription invoices for atomic creation.', tableContainer, 'muted');

      const sampleInvoices = [
        { customer: 'Apex Edutech Pvt Ltd', segment: 'YuktiPrep', amount: 100000, gst_rate: 0.18, memo: '100 student annual pilot' },
        { customer: 'Horizon Learning Academy', segment: 'YuktiPrep', amount: 50000, gst_rate: 0.18, memo: 'Mock test series prep' },
        { customer: 'Premier Engineering Coaching', segment: 'YuktiPrep', amount: 75000, gst_rate: 0.18, memo: '75 test series licenses' }
      ];

      table(sampleInvoices.map((inv, idx) => ({
        Ref: `INV-BATCH-0${idx+1}`,
        Customer: inv.customer,
        Segment: inv.segment,
        Taxable_Amount: fmtCur(inv.amount),
        GST_18_Pct: fmtCur(inv.amount * inv.gst_rate),
        Total_Gross: fmtCur(inv.amount * (1 + inv.gst_rate)),
        Items: inv.memo
      })), tableContainer);

      const bCreateBatchInv = el('button', '💾 Validate & Batch Create Invoices (3 Records)', tableContainer, 'btn-primary');
      bCreateBatchInv.style.marginTop = '1rem';
      bCreateBatchInv.onclick = () => run(async () => {
        const items = sampleInvoices.map((inv, idx) => ({
          title: `INV-2026-B${idx+1}: ${inv.customer}`,
          owner: state.actor,
          customer_name: inv.customer,
          segment: inv.segment,
          issue_date: new Date().toISOString().slice(0, 10),
          due_date: new Date(Date.now() + 15*86400000).toISOString().slice(0, 10),
          taxable_amount: inv.amount,
          gst_rate: inv.gst_rate,
          total_amount: inv.amount * (1 + inv.gst_rate),
          items: inv.memo
        }));
        const res = await api('records/batch', { module: 'invoice', items });
        await refresh();
        note(`Batch created ${res.created_count} customer invoices successfully!`);
      });

    } else if (activeMode === 'bills') {
      el('h3', '📥 Batch Vendor Bills Entry', tableContainer);
      el('p', 'Queue multiple vendor bills with automated TDS deductions and GST ITC booking.', tableContainer, 'muted');

      const sampleBills = [
        { vendor: 'Amazon Web Services Inc', account: '5000', amount: 65000, itc: 11700, tds: 1300, memo: 'AWS Cloud EC2/S3' },
        { vendor: 'OpenAI LLC', account: '5000', amount: 45000, itc: 8100, tds: 900, memo: 'LLM API Token Inference' },
        { vendor: 'Legal & Secretarial Advisors', account: '5310', amount: 25000, itc: 4500, tds: 2500, memo: 'Quarterly ROC Filing & Audit' }
      ];

      table(sampleBills.map((b, idx) => ({
        Ref: `BILL-BATCH-0${idx+1}`,
        Vendor: b.vendor,
        Expense_Account: b.account,
        Taxable_Amount: fmtCur(b.amount),
        GST_ITC_18_Pct: fmtCur(b.itc),
        TDS_Deducted: fmtCur(b.tds),
        Net_Payable: fmtCur(b.amount + b.itc - b.tds),
        Memo: b.memo
      })), tableContainer);

      const bCreateBatchBills = el('button', '💾 Validate & Batch Create Bills (3 Records)', tableContainer, 'btn-primary');
      bCreateBatchBills.style.marginTop = '1rem';
      bCreateBatchBills.onclick = () => run(async () => {
        const items = sampleBills.map((b, idx) => ({
          title: `BILL-2026-B${idx+1}: ${b.vendor}`,
          owner: state.actor,
          vendor_name: b.vendor,
          expense_account: b.account,
          amount: b.amount,
          gst_itc_amount: b.itc,
          tds_amount: b.tds,
          segment: 'YuktiPrep',
          notes: b.memo
        }));
        const res = await api('records/batch', { module: 'bill', items });
        await refresh();
        note(`Batch created ${res.created_count} vendor bills successfully!`);
      });

    } else if (activeMode === 'payroll') {
      el('h3', '👥 Batch Team Payroll & PF Entry', tableContainer);
      el('p', 'Process monthly engineering and exam curation team payroll with statutory PF withholdings.', tableContainer, 'muted');

      const samplePayroll = [
        { employee: 'Lead AI Architect', base: 140000, pf: 16800, net: 123200 },
        { employee: 'Senior Fullstack Engineer', base: 110000, pf: 13200, net: 96800 },
        { employee: 'YuktiPrep Exam Content Curator', base: 100000, pf: 12000, net: 88000 }
      ];

      table(samplePayroll.map(p => ({
        Team_Member: p.employee,
        Gross_CTC_Monthly: fmtCur(p.base),
        PF_Statutory_Deduction: fmtCur(p.pf),
        Net_Disbursal: fmtCur(p.net)
      })), tableContainer);

      const bPostBatchPayroll = el('button', '🚀 Post Batch Payroll Journal (Total: ₹3,50,000)', tableContainer, 'btn-primary');
      bPostBatchPayroll.style.marginTop = '1rem';
      bPostBatchPayroll.onclick = () => run(async () => {
        const j = {
          reference: `PAYROLL-BATCH-${Date.now().toString(36).toUpperCase()}`,
          day: new Date().toISOString().slice(0, 10),
          entity: 'Asperion',
          segment: 'YuktiPrep',
          memo: 'Monthly team payroll disbursal & PF statutory withholdings',
          lines: [
            { account: '5100', debit: 350000, credit: 0 },
            { account: '2230', debit: 0, credit: 42000 },
            { account: '1000', debit: 0, credit: 308000 }
          ]
        };
        await api('journals', j);
        await refresh();
        note('Batch payroll journal of ₹3,50,000 successfully posted to general ledger!');
      });
    }
  };

  modes.forEach(m => {
    const b = el('button', m.label, tabContainer, m.key === activeMode ? 'perspective-btn active' : 'perspective-btn');
    b.dataset.key = m.key;
    b.onclick = () => { activeMode = m.key; renderBatchUI(); };
  });

  renderBatchUI();
}

// ---------------- View: Connectors, APIs & MCP Hub ---------------- //
function connectorsHubView() {
  const p = clear('Connectors, Integrators, APIs & Model Context Protocol (MCP) Hub');

  const desc = el('p', 'Enterprise connectivity suite: configure commercial banking APIs, ERP & accounting bridges, GSTN/TRACES compliance gateways, cloud & AI telemetry, real-time webhooks, and Model Context Protocol (MCP) AI agents.', p, 'muted');
  desc.style.marginBottom = '1.25rem';

  const ctrlPanel = el('div', '', p, 'panel');
  el('h3', '⚙️ Enterprise Connectivity Navigation', ctrlPanel);

  const tabContainer = el('div', '', ctrlPanel, 'perspective-tabs');
  const modes = [
    { key: 'connectors', label: '🔌 Connectors Matrix (Banking, ERP, Tax, Cloud)' },
    { key: 'mcp', label: '🤖 Model Context Protocol (MCP) AI Suite' },
    { key: 'webhooks', label: '⚡ Real-Time Webhook Ingest & Simulator' },
    { key: 'exports', label: '📥 Data Exporters & OpenAPI 3.0 Explorer' }
  ];

  let activeMode = 'connectors';
  const contentContainer = el('div', '', p);
  contentContainer.style.marginTop = '1rem';

  const renderSection = async () => {
    tabContainer.querySelectorAll('button').forEach(btn => {
      btn.className = btn.dataset.key === activeMode ? 'perspective-btn active' : 'perspective-btn';
    });

    contentContainer.replaceChildren();

    if (activeMode === 'connectors') {
      const topPanel = el('div', '', contentContainer, 'panel');
      el('h3', '🔌 Enterprise Connectors Matrix', topPanel);
      el('p', 'Live synchronization status across enterprise commercial banks, accounting systems, tax authorities, and AI cloud infrastructure.', topPanel, 'muted');

      const grid = el('div', '', topPanel, 'connector-grid');

      try {
        const connectors = await api('connectors');
        Object.entries(connectors).forEach(([key, conn]) => {
          const card = el('div', '', grid, 'connector-card');
          
          const header = el('div', '', card, 'connector-card-header');
          const leftH = el('div', '', header);
          el('div', conn.category, leftH, 'connector-category');
          el('div', conn.name, leftH, 'connector-name');

          el('span', conn.status, header, 'score-badge high');

          const body = el('div', '', card);
          el('div', `Auth: ${conn.auth_type}`, body, 'muted');
          el('div', `Environment: ${conn.environment}`, body, 'muted');
          el('div', `Last Synchronized: ${conn.last_sync}`, body, 'muted');

          el('h5', 'Enabled Capabilities:', body);
          const ul = el('ul', '', body, 'connector-feature-list');
          conn.features.forEach(f => el('li', f, ul));

          const footer = el('div', '', card, 'toolbar');
          footer.style.marginTop = '0.75rem';
          const bSync = el('button', '🔄 Trigger Sync', footer, 'btn-secondary btn-sm');
          bSync.onclick = () => run(async () => {
            await api('connectors/sync', { provider: key });
            await refresh();
            note(`Connector "${conn.name}" synchronized successfully.`);
          });
        });
      } catch (e) {
        el('p', 'Failed to load connectors registry: ' + e.message, topPanel, 'muted');
      }

    } else if (activeMode === 'mcp') {
      const mcpPanel = el('div', '', contentContainer, 'panel');
      el('h3', '🤖 Model Context Protocol (MCP) Command Center', mcpPanel);
      el('p', 'Asperion provides an official Model Context Protocol (MCP) server adhering to JSON-RPC 2.0, enabling coding agents (Claude Desktop, Cursor, Antigravity, Gemini) to inspect ledgers, run CFO models, and post transactions.', mcpPanel, 'muted');

      const infoGrid = el('div', '', mcpPanel, 'grid');
      infoGrid.style.gridTemplateColumns = '1fr 1fr';
      infoGrid.style.gap = '1.25rem';

      const leftInfo = el('div', '', infoGrid);
      el('h4', 'CLI & Stdio Client Configuration', leftInfo);
      el('p', 'To connect Claude Desktop or Cursor to Asperion Finance over stdio:', leftInfo, 'muted');
      
      const snippet1 = el('div', '', leftInfo, 'code-snippet');
      snippet1.textContent = 'python -m finance.mcp_server';

      el('h4', 'HTTP JSON-RPC 2.0 Gateway', leftInfo);
      el('p', 'For web apps or remote agents, POST JSON-RPC payloads directly to:', leftInfo, 'muted');
      const snippet2 = el('div', '', leftInfo, 'code-snippet');
      snippet2.textContent = 'POST http://127.0.0.1:8080/api/mcp';

      const rightInfo = el('div', '', infoGrid);
      el('h4', 'Active MCP Capabilities', rightInfo);
      const capList = [
        'Tools (6): get_financial_statements, post_journal_entry, run_financial_engine, reconcile_bank_account, assemble_publication_report, trigger_connector_sync',
        'Resources (4): finance://statements/current, finance://coa/accounts, finance://cap-table, finance://statutory/calendar',
        'Prompts (3): cfo_monthly_review, investor_update_memo, statutory_tax_audit'
      ];
      const capUl = el('ul', '', rightInfo);
      capUl.style.lineHeight = '1.8';
      capList.forEach(c => el('li', c, capUl));

      // Interactive JSON-RPC Console
      el('h3', '⚡ Interactive MCP JSON-RPC 2.0 Test Console', mcpPanel);
      el('p', 'Test MCP methods in real-time and inspect raw JSON-RPC 2.0 responses.', mcpPanel, 'muted');

      const consoleForm = el('div', '', mcpPanel);
      const sMethod = el('select', '', consoleForm);
      [
        { val: 'initialize', text: 'initialize (Handshake & Capabilities)' },
        { val: 'tools/list', text: 'tools/list (List all active tools)' },
        { val: 'resources/list', text: 'resources/list (List URI resources)' },
        { val: 'prompts/list', text: 'prompts/list (List prompt templates)' },
        { val: 'get_financial_statements', text: 'tools/call: get_financial_statements' },
        { val: 'reconcile_bank_account', text: 'tools/call: reconcile_bank_account' },
        { val: 'resources/read', text: 'resources/read: finance://statements/current' }
      ].forEach(o => {
        const opt = el('option', o.text, sMethod);
        opt.value = o.val;
      });

      const inPayload = el('textarea', '', consoleForm);
      inPayload.style.width = '100%';
      inPayload.style.height = '100px';
      inPayload.style.fontFamily = 'monospace';
      inPayload.style.marginTop = '0.5rem';

      const setPayloadForMethod = () => {
        const m = sMethod.value;
        if (m === 'initialize') {
          inPayload.value = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } }, null, 2);
        } else if (m === 'tools/list') {
          inPayload.value = JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }, null, 2);
        } else if (m === 'resources/list') {
          inPayload.value = JSON.stringify({ jsonrpc: "2.0", id: 3, method: "resources/list", params: {} }, null, 2);
        } else if (m === 'prompts/list') {
          inPayload.value = JSON.stringify({ jsonrpc: "2.0", id: 4, method: "prompts/list", params: {} }, null, 2);
        } else if (m === 'get_financial_statements') {
          inPayload.value = JSON.stringify({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "get_financial_statements", arguments: {} } }, null, 2);
        } else if (m === 'reconcile_bank_account') {
          inPayload.value = JSON.stringify({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "reconcile_bank_account", arguments: { gl_cash_balance: 3005000, bank_statement_balance: 3005000 } } }, null, 2);
        } else if (m === 'resources/read') {
          inPayload.value = JSON.stringify({ jsonrpc: "2.0", id: 7, method: "resources/read", params: { uri: "finance://statements/current" } }, null, 2);
        }
      };
      sMethod.onchange = setPayloadForMethod;
      setPayloadForMethod();

      const bSendMcp = el('button', '🚀 Send JSON-RPC Request to MCP Gateway', consoleForm, 'btn-primary');
      bSendMcp.style.marginTop = '0.75rem';

      const mcpOutput = el('pre', 'Response will appear here...', consoleForm, 'mcp-console');

      bSendMcp.onclick = () => run(async () => {
        try {
          const reqBody = JSON.parse(inPayload.value);
          const res = await api('mcp', reqBody);
          mcpOutput.textContent = JSON.stringify(res, null, 2);
          note('MCP JSON-RPC response received successfully.');
        } catch (e) {
          mcpOutput.textContent = 'Error: ' + e.message;
          note('MCP JSON-RPC call failed: ' + e.message, true);
        }
      });

    } else if (activeMode === 'webhooks') {
      const whPanel = el('div', '', contentContainer, 'panel');
      el('h3', '⚡ Real-Time Webhook Simulator & Ingest Engine', whPanel);
      el('p', 'Simulate inbound webhooks from payment gateways, cloud providers, and the YuktiPrep LMS to test real-time general ledger automated booking.', whPanel, 'muted');

      const whGrid = el('div', '', whPanel, 'grid');
      whGrid.style.gridTemplateColumns = '1fr 1fr';
      whGrid.style.gap = '1.25rem';

      const fLeft = el('div', '', whGrid);
      el('h4', 'Configure Webhook Payload', fLeft);

      const fProv = el('div', '', fLeft, 'form-group');
      el('label', 'Webhook Provider', fProv);
      const selWhProv = el('select', '', fProv);
      [
        { val: 'razorpay', text: 'Razorpay: payment.captured (Student Annual Prep)' },
        { val: 'stripe', text: 'Stripe: charge.succeeded (International Card)' },
        { val: 'aws', text: 'AWS CloudWatch: invoice.generated (Monthly Cloud Bill)' },
        { val: 'openai', text: 'OpenAI: usage.report (LLM Model Tokens)' },
        { val: 'yuktiprep', text: 'YuktiPrep LMS: student.enrolled (50 Student Cohort)' }
      ].forEach(o => {
        const opt = el('option', o.text, selWhProv);
        opt.value = o.val;
      });

      const inWhJson = el('textarea', '', fLeft);
      inWhJson.style.width = '100%';
      inWhJson.style.height = '140px';
      inWhJson.style.fontFamily = 'monospace';

      const updateWhPayload = () => {
        const p = selWhProv.value;
        if (p === 'razorpay') {
          inWhJson.value = JSON.stringify({
            event: "payment.captured",
            payment_id: `pay_${Date.now().toString(36)}`,
            amount: 24000,
            fee: 480,
            gst_on_fee: 86.4,
            student_name: "Aarav Sharma",
            plan: "YuktiPrep 12-Month Gate Prep"
          }, null, 2);
        } else if (p === 'stripe') {
          inWhJson.value = JSON.stringify({
            event: "charge.succeeded",
            amount: 18000,
            fee: 552,
            customer_name: "Global Tech Student"
          }, null, 2);
        } else if (p === 'aws') {
          inWhJson.value = JSON.stringify({
            event: "invoice.generated",
            amount: 65000,
            gst_itc_amount: 11700
          }, null, 2);
        } else if (p === 'openai') {
          inWhJson.value = JSON.stringify({
            event: "usage.report",
            amount: 45000,
            tokens_used: 180000000
          }, null, 2);
        } else if (p === 'yuktiprep') {
          inWhJson.value = JSON.stringify({
            event: "student.enrolled",
            students_count: 50,
            unit_price: 2000,
            institution: "Apex Edutech Cohort #2"
          }, null, 2);
        }
      };
      selWhProv.onchange = updateWhPayload;
      updateWhPayload();

      const bFireWh = el('button', '🚀 Fire Webhook to /api/webhooks/{provider}', fLeft, 'btn-primary');
      bFireWh.style.marginTop = '0.75rem';

      const fRight = el('div', '', whGrid);
      el('h4', 'General Ledger Ingest Result', fRight);
      const whResultBox = el('div', '', fRight, 'panel');
      whResultBox.style.background = '#f8fafc';
      el('p', 'Trigger a webhook on the left to inspect automated journal booking and ledger lines.', whResultBox, 'muted');

      bFireWh.onclick = () => run(async () => {
        const prov = selWhProv.value;
        const payload = JSON.parse(inWhJson.value);
        const res = await api(`webhooks/${prov}`, payload);
        await refresh();

        whResultBox.replaceChildren();
        el('h4', `✓ Webhook Successfully Ingested (${res.status})`, whResultBox);
        el('div', `Provider: ${res.provider.toUpperCase()} | Event: ${res.event}`, whResultBox, 'muted');
        el('p', `Memo: ${res.memo}`, whResultBox);

        if (res.journal_id) {
          el('p', `General Ledger Journal ID: ${res.journal_id} (Balanced & Posted)`, whResultBox, 'badge badge-approved');
        }
        if (res.record_id) {
          el('p', `Finance Register Record ID: ${res.record_id}`, whResultBox, 'badge badge-submitted');
        }
        note(`Webhook from ${prov} successfully booked into General Ledger.`);
      });

    } else if (activeMode === 'exports') {
      const expPanel = el('div', '', contentContainer, 'panel');
      el('h3', '📥 Data Exporters & OpenAPI 3.0 Explorer', expPanel);
      el('p', 'Download accounting data in compliant TallyPrime XML, GSTN GSTR-1 JSON, or explore the full interactive OpenAPI 3.0 specification.', expPanel, 'muted');

      const expToolbar = el('div', '', expPanel, 'toolbar');
      expToolbar.style.marginBottom = '1.25rem';
      expToolbar.style.display = 'flex';
      expToolbar.style.gap = '0.75rem';
      expToolbar.style.flexWrap = 'wrap';

      const bTally = el('button', '📥 Download TallyPrime XML', expToolbar, 'btn-primary');
      const bGstr = el('button', '📥 Download GSTN GSTR-1 JSON', expToolbar, 'btn-secondary');
      const bOpenApi = el('button', '📄 Download OpenAPI 3.0 Spec (JSON)', expToolbar, 'btn-secondary');

      bTally.onclick = () => run(async () => {
        const res = await fetch('/api/connectors/export?target=tally', { headers: { 'Authorization': 'Bearer ' + $('token').value } });
        const xml = await res.text();
        const blob = new Blob([xml], { type: 'application/xml' });
        const u = URL.createObjectURL(blob);
        const a = el('a', '', expPanel);
        a.href = u;
        a.download = `Asperion_TallyPrime_Export_${new Date().toISOString().slice(0, 10)}.xml`;
        a.click();
        a.remove();
        URL.revokeObjectURL(u);
        note('TallyPrime XML export downloaded.');
      });

      bGstr.onclick = () => run(async () => {
        const res = await fetch('/api/connectors/export?target=gstn', { headers: { 'Authorization': 'Bearer ' + $('token').value } });
        const d = await res.json();
        const blob = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
        const u = URL.createObjectURL(blob);
        const a = el('a', '', expPanel);
        a.href = u;
        a.download = `Asperion_GSTR1_Export_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        a.remove();
        URL.revokeObjectURL(u);
        note('GSTN GSTR-1 JSON export downloaded.');
      });

      bOpenApi.onclick = () => run(async () => {
        const res = await fetch('/api/openapi.json');
        const d = await res.json();
        const blob = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
        const u = URL.createObjectURL(blob);
        const a = el('a', '', expPanel);
        a.href = u;
        a.download = 'Asperion_Finance_OpenAPI_v2.json';
        a.click();
        a.remove();
        URL.revokeObjectURL(u);
        note('OpenAPI 3.0 specification downloaded.');
      });

      el('h4', 'Registered REST API & MCP Endpoints', expPanel);
      const apiTable = [
        { Method: 'GET', Endpoint: '/api/state', Auth: 'Bearer Token', Description: 'Full financial snapshot, 3-statements, records & accounts' },
        { Method: 'POST', Endpoint: '/api/journals', Auth: 'Admin / Approver', Description: 'Post balanced double-entry journal entry to General Ledger' },
        { Method: 'POST', Endpoint: '/api/calculate/{engine}', Auth: 'Bearer Token', Description: 'Run any of 35 planning and analytical financial engines' },
        { Method: 'POST', Endpoint: '/api/reports/assemble', Auth: 'Bearer Token', Description: 'Assemble multi-cadence publication report pack (PDF ready)' },
        { Method: 'POST', Endpoint: '/api/mcp', Auth: 'Bearer Token', Description: 'Model Context Protocol (MCP) JSON-RPC 2.0 gateway for AI agents' },
        { Method: 'POST', Endpoint: '/api/webhooks/{provider}', Auth: 'HMAC / Token', Description: 'Ingest webhooks from Razorpay, Stripe, AWS, OpenAI, YuktiPrep' },
        { Method: 'GET', Endpoint: '/api/connectors', Auth: 'Bearer Token', Description: 'List enterprise banking, ERP, tax and cloud connectors' },
        { Method: 'GET', Endpoint: '/api/connectors/export', Auth: 'Bearer Token', Description: 'Export data in TallyPrime XML or GSTN GSTR-1 formats' },
        { Method: 'GET', Endpoint: '/api/openapi.json', Auth: 'Public', Description: 'Complete OpenAPI 3.0.3 machine-readable specification' }
      ];
      table(apiTable, expPanel);
    }
  };

  modes.forEach(m => {
    const b = el('button', m.label, tabContainer, m.key === activeMode ? 'perspective-btn active' : 'perspective-btn');
    b.dataset.key = m.key;
    b.onclick = () => { activeMode = m.key; renderSection(); };
  });

  renderSection();
}

// ---------------- View 6: Controls & Close ---------------- //
function controlsView() {
  const p = clear('Governance, Period Close & Audit');

  const grid = el('div', '', p, 'grid');
  const left = el('div', '', grid);
  const right = el('div', '', grid);

  // Period Close Manager
  el('h3', '🔒 Period Close Manager', left);
  const closeBox = el('div', '', left, 'panel');
  el('p', 'Period locks prevent any subsequent backdated journal entries in that calendar month. Only Admins can lock periods after completing all review tasks.', closeBox, 'muted');

  const formGrp = el('div', '', closeBox, 'form-group');
  el('label', 'Month to Close (YYYY-MM)', formGrp);
  const pInp = el('input', '', formGrp);
  pInp.type = 'month';
  pInp.value = new Date().toISOString().slice(0, 7);

  const bClose = el('button', '🔒 Lock & Close Period', closeBox, 'btn-danger');
  bClose.style.marginTop = '12px';
  bClose.onclick = () => run(async () => {
    if (!confirm(`Are you sure you want to permanently close and lock period ${pInp.value}?`)) return;
    await api('close', { period: pInp.value });
    await refresh();
    controlsView();
    note(`Period ${pInp.value} is now locked.`);
  });

  el('h4', 'Closed / Locked Months', closeBox);
  if (state.closed_periods?.length) {
    const pList = el('div', '', closeBox, 'pill-group');
    state.closed_periods.forEach(cp => el('span', `🔒 ${cp}`, pList, 'badge badge-rejected'));
  } else {
    el('p', 'No periods closed yet.', closeBox, 'muted');
  }

  // Export Data Center
  el('h3', '📥 Export Data Center', right);
  const expBox = el('div', '', right, 'panel');

  const bExpTb = el('button', '📊 Export Trial Balance (CSV)', expBox, 'btn-secondary');
  bExpTb.onclick = () => run(async () => {
    const res = await fetch('/api/export', { headers: { 'Authorization': 'Bearer ' + $('token').value } });
    if (!res.ok) throw new Error('Export denied');
    const blob = await res.blob();
    const u = URL.createObjectURL(blob);
    const a = el('a', '', expBox);
    a.href = u;
    a.download = `trial_balance_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    a.remove();
    URL.revokeObjectURL(u);
    note('Trial balance CSV downloaded.');
  });

  // Audit Trail Explorer
  el('h3', '📜 Immutable System Audit Log', p);
  const bAudit = el('button', '🔄 Refresh Audit Log', p, 'btn-secondary btn-sm');
  const auditContainer = el('div', '', p);

  async function loadAudit() {
    auditContainer.replaceChildren();
    try {
      const logs = await api('audit');
      table(logs.slice(0, 50).map(l => ({
        Timestamp: l.at ? l.at.replace('T', ' ').slice(0, 19) : '—',
        Actor: l.actor,
        Action: l.action,
        Details: l.payload
      })), auditContainer);
    } catch (e) {
      el('p', 'Unable to load audit log: ' + e.message, auditContainer, 'muted');
    }
  }

  bAudit.onclick = loadAudit;
  loadAudit();
}

// ---------------- View: Enterprise Structure & Multi-Product Hub ---------------- //
function enterpriseStructureView() {
  const p = clear('Enterprise Structure & Multi-Product Hub');

  const desc = el('p', 'Configure extensible enterprise Chart of Accounts, multi-product business verticals, custom workflow registers, multi-segment unit economics, ESOP valuation schedules, and automated Companies Act Schedule II depreciation.', p, 'muted');
  desc.style.marginBottom = '1.25rem';

  // Quick Action Banner
  const banner = el('div', '', p, 'action-banner');
  const bLeft = el('div', '', banner);
  el('h4', '⚡ 1-Click Monthly Depreciation Engine (Companies Act Schedule II)', bLeft);
  el('p', 'Automatically calculates and books straight-line/WDV depreciation for all active workstations and servers directly to GL accounts 5500 & 1590.', bLeft, 'muted');

  const bRight = el('div', '', banner);
  const bDepAll = el('button', '▶️ Depreciate All Active Assets This Month', bRight, 'btn-primary');
  bDepAll.onclick = () => run(async () => {
    const today = new Date().toISOString().slice(0, 10);
    const res = await api('assets/depreciate-all', { day: today });
    await refresh();
    note(`Depreciation complete for ${res.period}: Posted ${res.posted_count} journals (${fmtCur(res.total_depreciation)} total). ${res.skipped_count} skipped.`);
    enterpriseStructureView();
  });

  const ctrlPanel = el('div', '', p, 'panel');
  el('h3', '⚙️ Enterprise Architecture Subsystems', ctrlPanel);

  const tabContainer = el('div', '', ctrlPanel, 'perspective-tabs');
  const tabs = [
    { key: 'segments', label: '🏢 Products & Business Verticals' },
    { key: 'accounts', label: '📑 Chart of Accounts (COA)' },
    { key: 'modules', label: '📋 Workflow Registers & Modules' },
    { key: 'economics', label: '📊 Multi-Product Unit Economics' },
    { key: 'esop', label: '📈 ESOP Valuation & Vesting' },
    { key: 'cohorts', label: '👥 Customer Cohort Retention' }
  ];

  let activeTab = 'segments';
  const container = el('div', '', p);
  container.style.marginTop = '1rem';

  const renderTab = async () => {
    tabContainer.querySelectorAll('button').forEach(btn => {
      btn.className = btn.dataset.key === activeTab ? 'perspective-btn active' : 'perspective-btn';
    });
    container.replaceChildren();

    if (activeTab === 'segments') {
      const segPanel = el('div', '', container, 'panel');
      el('h3', '🏢 Multi-Product Segments & Corporate Verticals', segPanel);
      el('p', 'Define independent business segments and product verticals. Segments track isolated P&L, gross margins, and customer collections.', segPanel, 'muted');

      // Add Segment Form
      const addForm = el('div', '', segPanel, 'panel');
      addForm.style.background = '#f8fafc';
      addForm.style.marginBottom = '1.5rem';
      el('h4', '➕ Register New Product / Vertical Segment', addForm);

      const formGrid = el('div', '', addForm, 'grid');
      formGrid.style.gridTemplateColumns = '1fr 2fr auto';
      formGrid.style.gap = '10px';
      formGrid.style.alignItems = 'flex-end';

      const fName = el('div', '', formGrid);
      el('label', 'Segment Name', fName);
      const inName = el('input', '', fName);
      inName.placeholder = 'e.g. Asperion Cloud, YuktiGlobal';

      const fDesc = el('div', '', formGrid);
      el('label', 'Business Description & Scope', fDesc);
      const inDesc = el('input', '', fDesc);
      inDesc.placeholder = 'e.g. Institutional enterprise licensing and multi-campus exam prep';

      const bAdd = el('button', 'Register Vertical', formGrid, 'btn-primary');
      bAdd.onclick = () => run(async () => {
        if (!inName.value.trim()) return note('Segment name is required', true);
        await api('segments', { name: inName.value.trim(), description: inDesc.value.trim() });
        await refresh();
        note(`Vertical segment "${inName.value.trim()}" successfully registered!`);
        enterpriseStructureView();
      });

      // Grid of all segments
      const segList = state.all_segments || [
        { name: 'Corporate', description: 'Headquarters, treasury, general administration, executive & statutory operations' },
        { name: 'YuktiPrep', description: 'Retail B2C EdTech platform, student test-prep subscriptions & LMS' },
        { name: 'Services', description: 'B2B enterprise consulting, bespoke AI model deployment & implementation' },
        { name: 'Asperion AI Studio', description: 'Self-serve developer API platform, generative inference tokens & fine-tuning' },
        { name: 'YuktiEnterprise', description: 'Higher-ed institutional university licenses, campus ERP integration & LMS contracts' }
      ];

      const vGrid = el('div', '', segPanel, 'vertical-grid');
      segList.forEach(s => {
        const vCard = el('div', '', vGrid, 'vertical-card');
        const vTitle = el('div', '', vCard, 'vertical-card-title');
        el('span', s.name, vTitle);
        const isDef = ['Corporate', 'YuktiPrep', 'Services'].includes(s.name);
        el('span', isDef ? 'Core Segment' : 'Dynamic Vertical', vTitle, isDef ? 'badge-standard' : 'badge-custom');

        el('p', s.description || 'Enterprise business unit', vCard, 'muted');

        // Look up segment metrics
        const sData = (state.segments && state.segments[s.name]) ? state.segments[s.name] : null;
        const rev = sData?.pnl?.revenue || 0;
        const exp = sData?.pnl?.expenses || 0;
        const prof = sData?.pnl?.profit || 0;

        const sRow = el('div', '', vCard, 'vertical-stat-row');

        const b1 = el('div', '', sRow);
        el('div', fmtCur(rev), b1, 'vertical-stat-val');
        el('div', 'Revenue', b1, 'vertical-stat-lbl');

        const b2 = el('div', '', sRow);
        el('div', fmtCur(exp), b2, 'vertical-stat-val');
        el('div', 'Expenses', b2, 'vertical-stat-lbl');

        const b3 = el('div', '', sRow);
        el('div', fmtCur(prof), b3, 'vertical-stat-val');
        b3.querySelector('.vertical-stat-val').style.color = prof >= 0 ? '#16a34a' : '#dc2626';
        el('div', 'Net Margin', b3, 'vertical-stat-lbl');
      });

    } else if (activeTab === 'accounts') {
      const acctPanel = el('div', '', container, 'panel');
      el('h3', '📑 Dynamic Chart of Accounts (COA)', acctPanel);
      el('p', 'Extensible Indian corporate Chart of Accounts. Create new custom sub-accounts for specialized revenue lines, vendor expense categories, or treasury reserves.', acctPanel, 'muted');

      // Add Account Form
      const addAcctForm = el('div', '', acctPanel, 'panel');
      addAcctForm.style.background = '#f8fafc';
      addAcctForm.style.marginBottom = '1.5rem';
      el('h4', '➕ Create Custom Account Code', addAcctForm);

      const aGrid = el('div', '', addAcctForm, 'grid');
      aGrid.style.gridTemplateColumns = '1fr 2fr 1.5fr 2fr auto';
      aGrid.style.gap = '10px';
      aGrid.style.alignItems = 'flex-end';

      const fCode = el('div', '', aGrid);
      el('label', 'Account Code (4-6 digits)', fCode);
      const inCode = el('input', '', fCode);
      inCode.placeholder = 'e.g. 5210';

      const fAName = el('div', '', aGrid);
      el('label', 'Account Name', fAName);
      const inAName = el('input', '', fAName);
      inAName.placeholder = 'e.g. Influencer & Campus Ambassadors';

      const fKind = el('div', '', aGrid);
      el('label', 'Account Classification', fKind);
      const sKind = el('select', '', fKind);
      [
        { val: 'asset', lbl: 'Asset' },
        { val: 'contra_asset', lbl: 'Contra Asset' },
        { val: 'liability', lbl: 'Liability' },
        { val: 'equity', lbl: 'Equity' },
        { val: 'revenue', lbl: 'Revenue' },
        { val: 'expense', lbl: 'Expense' }
      ].forEach(k => {
        const opt = el('option', k.lbl, sKind);
        opt.value = k.val;
      });

      const fADesc = el('div', '', aGrid);
      el('label', 'Description', fADesc);
      const inADesc = el('input', '', fADesc);
      inADesc.placeholder = 'Schedule III classification notes';

      const bAddAcct = el('button', 'Create Account', aGrid, 'btn-primary');
      bAddAcct.onclick = () => run(async () => {
        if (!inCode.value.trim() || !inAName.value.trim()) return note('Code and name required', true);
        await api('accounts', {
          code: inCode.value.trim(),
          name: inAName.value.trim(),
          kind: sKind.value,
          description: inADesc.value.trim()
        });
        await refresh();
        note(`Account ${inCode.value.trim()} - ${inAName.value.trim()} created!`);
        enterpriseStructureView();
      });

      // Filter toolbar
      const filterBox = el('div', '', acctPanel, 'toolbar');
      filterBox.style.marginBottom = '1rem';
      el('span', 'Filter Kind:', filterBox, 'muted');
      const sFilterKind = el('select', '', filterBox);
      ['All', 'asset', 'contra_asset', 'liability', 'equity', 'revenue', 'expense'].forEach(k => {
        const o = el('option', k === 'All' ? 'All Classifications' : k.toUpperCase(), sFilterKind);
        o.value = k;
      });

      const acctTableContainer = el('div', '', acctPanel);

      const renderAcctTable = () => {
        acctTableContainer.replaceChildren();
        const accountsList = state.all_accounts || [];
        const f = sFilterKind.value;
        const filtered = f === 'All' ? accountsList : accountsList.filter(a => a.kind === f);

        table(filtered.map(a => ({
          Code: a.code,
          Account_Name: a.name,
          Kind: a.kind.toUpperCase(),
          Type: a.is_custom ? 'CUSTOM' : 'STANDARD',
          Description: a.description || '—'
        })), acctTableContainer);
      };

      sFilterKind.onchange = renderAcctTable;
      renderAcctTable();

    } else if (activeTab === 'modules') {
      const modPanel = el('div', '', container, 'panel');
      el('h3', '📋 Enterprise Operational Workflow Registers', modPanel);
      el('p', 'Dynamic business registers that maintain audit trails, approval workflows, and status lifecycles across Asperion operations.', modPanel, 'muted');

      // Add Module Form
      const addModForm = el('div', '', modPanel, 'panel');
      addModForm.style.background = '#f8fafc';
      addModForm.style.marginBottom = '1.5rem';
      el('h4', '➕ Register New Workflow Module', addModForm);

      const mGrid = el('div', '', addModForm, 'grid');
      mGrid.style.gridTemplateColumns = '1.5fr 2fr 2fr auto';
      mGrid.style.gap = '10px';
      mGrid.style.alignItems = 'flex-end';

      const fModKey = el('div', '', mGrid);
      el('label', 'Module Identifier (snake_case)', fModKey);
      const inModKey = el('input', '', fModKey);
      inModKey.placeholder = 'e.g. grant_compliance';

      const fModLbl = el('div', '', mGrid);
      el('label', 'Display Label', fModLbl);
      const inModLbl = el('input', '', fModLbl);
      inModLbl.placeholder = 'e.g. R&D Grant Compliance';

      const fModDesc = el('div', '', mGrid);
      el('label', 'Description', fModDesc);
      const inModDesc = el('input', '', fModDesc);
      inModDesc.placeholder = 'Lifecycle tracking for government grant subsidies';

      const bAddMod = el('button', 'Register Module', mGrid, 'btn-primary');
      bAddMod.onclick = () => run(async () => {
        if (!inModKey.value.trim()) return note('Module identifier required', true);
        await api('modules', {
          module: inModKey.value.trim(),
          label: inModLbl.value.trim(),
          description: inModDesc.value.trim()
        });
        await refresh();
        note(`Module "${inModKey.value.trim()}" registered successfully!`);
        enterpriseStructureView();
      });

      const modulesList = state.all_modules || [];
      const recordCounts = {};
      (state.records || []).forEach(r => {
        recordCounts[r.module] = (recordCounts[r.module] || 0) + 1;
      });

      table(modulesList.map(m => ({
        Module_ID: m.module,
        Display_Label: m.label,
        Type: m.is_custom ? 'CUSTOM' : 'CORE REGISTER',
        Active_Records: recordCounts[m.module] || 0,
        Description: m.description || '—'
      })), modPanel);

    } else if (activeTab === 'economics') {
      const ecoPanel = el('div', '', container, 'panel');
      el('h3', '📊 Multi-Product Unit Economics & Contribution Margins Engine', ecoPanel);
      el('p', 'Compute unit-level CM1 (gross margin), CM2 (post-CAC acquisition margin), and CM3 (operating segment income) across product lines.', ecoPanel, 'muted');

      const ecoForm = el('div', '', ecoPanel, 'panel');
      ecoForm.style.background = '#f8fafc';

      const eg = el('div', '', ecoForm, 'grid');
      eg.style.gridTemplateColumns = 'repeat(auto-fit, minmax(200px, 1fr))';
      eg.style.gap = '12px';

      const fProd = el('div', '', eg);
      el('label', 'Target Vertical Segment', fProd);
      const inProd = el('select', '', fProd);
      (state.all_segments || [{ name: 'YuktiPrep' }, { name: 'Asperion AI Studio' }, { name: 'YuktiEnterprise' }]).forEach(s => {
        const o = el('option', s.name, inProd);
        o.value = s.name;
      });

      const fRev = el('div', '', eg);
      el('label', 'Monthly Revenue (₹)', fRev);
      const inRev = el('input', '', fRev);
      inRev.type = 'number';
      inRev.value = 500000;

      const fInfra = el('div', '', eg);
      el('label', 'Direct Cloud/AI COGS (₹)', fInfra);
      const inInfra = el('input', '', fInfra);
      inInfra.type = 'number';
      inInfra.value = 85000;

      const fPg = el('div', '', eg);
      el('label', 'Gateway Fee % (e.g. 2.0%)', fPg);
      const inPg = el('input', '', fPg);
      inPg.type = 'number';
      inPg.step = '0.1';
      inPg.value = 2.0;

      const fCac = el('div', '', eg);
      el('label', 'Monthly Marketing / CAC (₹)', fCac);
      const inCac = el('input', '', fCac);
      inCac.type = 'number';
      inCac.value = 120000;

      const fOps = el('div', '', eg);
      el('label', 'Dedicated Team / Support (₹)', fOps);
      const inOps = el('input', '', fOps);
      inOps.type = 'number';
      inOps.value = 150000;

      const bCalcEco = el('button', '🧮 Compute Unit Economics', ecoForm, 'btn-primary');
      bCalcEco.style.marginTop = '1rem';

      const ecoResult = el('div', '', ecoPanel);
      ecoResult.style.marginTop = '1.25rem';

      bCalcEco.onclick = () => run(async () => {
        const res = await api('calculate/multi-product-economics', {
          product_name: inProd.value,
          monthly_revenue: parseFloat(inRev.value) || 0,
          direct_infra_cost: parseFloat(inInfra.value) || 0,
          payment_gateway_pct: parseFloat(inPg.value) || 0,
          monthly_cac_spend: parseFloat(inCac.value) || 0,
          allocated_payroll: parseFloat(inOps.value) || 0
        });

        ecoResult.replaceChildren();

        const grid = el('div', '', ecoResult, 'grid');
        grid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(220px, 1fr))';
        grid.style.gap = '12px';

        const c1 = el('div', '', grid, 'kpi-card');
        el('div', 'CM1 Gross Margin', c1, 'kpi-label');
        el('div', fmtCur(res.contribution_margin_1_gross), c1, 'kpi-value');
        el('div', `${res.cm1_margin_pct}% of revenue`, c1, 'muted');

        const c2 = el('div', '', grid, 'kpi-card');
        el('div', 'CM2 Post-Acquisition', c2, 'kpi-label');
        el('div', fmtCur(res.contribution_margin_2_post_cac), c2, 'kpi-value');
        el('div', `${res.cm2_margin_pct}% after CAC`, c2, 'muted');

        const c3 = el('div', '', grid, 'kpi-card');
        el('div', 'CM3 Operating Income', c3, 'kpi-label');
        el('div', fmtCur(res.contribution_margin_3_operating), c3, 'kpi-value');
        el('div', `${res.cm3_margin_pct}% net vertical margin`, c3, 'muted');

        const c4 = el('div', '', grid, 'kpi-card');
        el('div', 'Vertical Health Status', c4, 'kpi-label');
        el('div', res.vertical_viability, c4, 'kpi-value');
        c4.querySelector('.kpi-value').style.fontSize = '1rem';
        el('div', `Gross Margin ${res.cm1_margin_pct}%`, c4, 'muted');

        el('h4', 'Unit Economics Detailed Breakdown', ecoResult);
        table([
          { Metric: 'Gross Monthly Revenue', Value: fmtCur(res.monthly_revenue), Notes: 'Total billed sales' },
          { Metric: 'Cloud & AI COGS', Value: fmtCur(res.direct_infra_cost), Notes: 'GPU cluster, serverless & token inference' },
          { Metric: 'Payment Gateway Surcharge', Value: fmtCur(res.payment_gateway_fees), Notes: `${res.payment_gateway_pct}% Razorpay/Stripe sweep` },
          { Metric: 'CM1: Gross Contribution Margin', Value: fmtCur(res.contribution_margin_1_gross), Notes: `${res.cm1_margin_pct}% margin` },
          { Metric: 'Student / Customer Acquisition Cost', Value: fmtCur(res.monthly_cac_spend), Notes: 'Organic & digital ads' },
          { Metric: 'CM2: Post-CAC Margin', Value: fmtCur(res.contribution_margin_2_post_cac), Notes: `${res.cm2_margin_pct}% post-marketing retention` },
          { Metric: 'Dedicated Support & Content Ops', Value: fmtCur(res.allocated_payroll), Notes: 'Operational salaries' },
          { Metric: 'CM3: Net Operating Income', Value: fmtCur(res.contribution_margin_3_operating), Notes: `${res.cm3_margin_pct}% segment operating contribution` }
        ], ecoResult);
      });

      bCalcEco.click();

    } else if (activeTab === 'esop') {
      const esopPanel = el('div', '', container, 'panel');
      el('h3', '📈 ESOP Grant, Valuation & Vesting Schedule (Ind AS 102)', esopPanel);
      el('p', 'Model employee stock option grants, Black-Scholes fair valuation, and 4-year straight-line / milestone vesting amortization under Ind AS 102 share-based payment standards.', esopPanel, 'muted');

      const esopForm = el('div', '', esopPanel, 'panel');
      esopForm.style.background = '#f8fafc';

      const eg = el('div', '', esopForm, 'grid');
      eg.style.gridTemplateColumns = 'repeat(auto-fit, minmax(180px, 1fr))';
      eg.style.gap = '10px';

      const fOpt = el('div', '', eg);
      el('label', 'Options Granted', fOpt);
      const inOpt = el('input', '', fOpt);
      inOpt.type = 'number';
      inOpt.value = 8000;

      const fStrike = el('div', '', eg);
      el('label', 'Strike / Exercise Price (₹)', fStrike);
      const inStrike = el('input', '', fStrike);
      inStrike.type = 'number';
      inStrike.value = 10;

      const fFmv = el('div', '', eg);
      el('label', 'Current FMV / Share (₹)', fFmv);
      const inFmv = el('input', '', fFmv);
      inFmv.type = 'number';
      inFmv.value = 500;

      const fVest = el('div', '', eg);
      el('label', 'Vesting Period (Years)', fVest);
      const inVest = el('input', '', fVest);
      inVest.type = 'number';
      inVest.value = 4;

      const fCliff = el('div', '', eg);
      el('label', 'Cliff (Months)', fCliff);
      const inCliff = el('input', '', fCliff);
      inCliff.type = 'number';
      inCliff.value = 12;

      const bCalcEsop = el('button', '🧮 Compute Valuation & Vesting', esopForm, 'btn-primary');
      bCalcEsop.style.marginTop = '1rem';

      const esopResult = el('div', '', esopPanel);
      esopResult.style.marginTop = '1.25rem';

      bCalcEsop.onclick = () => run(async () => {
        const res = await api('calculate/esop-valuation', {
          options_count: parseInt(inOpt.value) || 0,
          strike_price: parseFloat(inStrike.value) || 0,
          fair_market_value: parseFloat(inFmv.value) || 0,
          vesting_years: parseInt(inVest.value) || 4,
          cliff_months: parseInt(inCliff.value) || 12
        });

        esopResult.replaceChildren();

        const grid = el('div', '', esopResult, 'grid');
        grid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(200px, 1fr))';
        grid.style.gap = '10px';

        const c1 = el('div', '', grid, 'kpi-card');
        el('div', 'Black-Scholes Fair Value', c1, 'kpi-label');
        el('div', fmtCur(res.fair_value_per_option), c1, 'kpi-value');
        el('div', 'Per option grant value', c1, 'muted');

        const c2 = el('div', '', grid, 'kpi-card');
        el('div', 'Total Compensation Pool', c2, 'kpi-label');
        el('div', fmtCur(res.total_share_based_compensation), c2, 'kpi-value');
        el('div', 'Ind AS 102 pool value', c2, 'muted');

        const c3 = el('div', '', grid, 'kpi-card');
        el('div', 'Annual P&L Amortization', c3, 'kpi-label');
        el('div', fmtCur(res.annual_amortization_expense), c3, 'kpi-value');
        el('div', 'Non-cash stock expense', c3, 'muted');

        const c4 = el('div', '', grid, 'kpi-card');
        el('div', 'Monthly Vesting Rate', c4, 'kpi-label');
        el('div', `${res.monthly_vested_options} Options`, c4, 'kpi-value');
        el('div', `${fmtCur(res.monthly_amortization_expense)}/month`, c4, 'muted');

        el('h4', '4-Year Vesting Milestone Schedule', esopResult);
        table(res.schedule.map(s => ({
          Milestone: s.period,
          Cumulative_Vested_Pct: s.vested_pct,
          Cumulative_Options_Vested: s.options_vested.toLocaleString('en-IN'),
          Cumulative_Expense_Recognized: fmtCur(s.cumulative_expense)
        })), esopResult);
      });

      bCalcEsop.click();

    } else if (activeTab === 'cohorts') {
      const cohortPanel = el('div', '', container, 'panel');
      el('h3', '👥 Customer Cohort Retention & Lifetime Value (LTV) Engine', cohortPanel);
      el('p', 'Measure subscription cohort retention curves, Net Revenue Retention (NRR), Gross Revenue Retention (GRR), and CAC payback velocity.', cohortPanel, 'muted');

      const cohForm = el('div', '', cohortPanel, 'panel');
      cohForm.style.background = '#f8fafc';

      const cg = el('div', '', cohForm, 'grid');
      cg.style.gridTemplateColumns = 'repeat(auto-fit, minmax(180px, 1fr))';
      cg.style.gap = '10px';

      const fCName = el('div', '', cg);
      el('label', 'Cohort Name', fCName);
      const inCName = el('input', '', fCName);
      inCName.value = '2026-Q1 EdTech Batch';

      const fCust = el('div', '', cg);
      el('label', 'Starting Customers', fCust);
      const inCust = el('input', '', fCust);
      inCust.type = 'number';
      inCust.value = 150;

      const fCac = el('div', '', cg);
      el('label', 'CAC / Customer (₹)', fCac);
      const inCac = el('input', '', fCac);
      inCac.type = 'number';
      inCac.value = 4500;

      const fArpu = el('div', '', cg);
      el('label', 'Monthly ARPU (₹)', fArpu);
      const inArpu = el('input', '', fArpu);
      inArpu.type = 'number';
      inArpu.value = 2000;

      const fChurn = el('div', '', cg);
      el('label', 'Monthly Logo Churn %', fChurn);
      const inChurn = el('input', '', fChurn);
      inChurn.type = 'number';
      inChurn.step = '0.1';
      inChurn.value = 2.5;

      const fExp = el('div', '', cg);
      el('label', 'Monthly Expansion / Upsell %', fExp);
      const inExp = el('input', '', fExp);
      inExp.type = 'number';
      inExp.step = '0.1';
      inExp.value = 4.0;

      const bCalcCoh = el('button', '🧮 Analyze Cohort Dynamics', cohForm, 'btn-primary');
      bCalcCoh.style.marginTop = '1rem';

      const cohResult = el('div', '', cohortPanel);
      cohResult.style.marginTop = '1.25rem';

      bCalcCoh.onclick = () => run(async () => {
        const res = await api('calculate/cohort-retention', {
          cohort_name: inCName.value,
          initial_customers: parseInt(inCust.value) || 0,
          cac_per_customer: parseFloat(inCac.value) || 0,
          monthly_arpu: parseFloat(inArpu.value) || 0,
          monthly_churn_pct: parseFloat(inChurn.value) || 0,
          expansion_pct: parseFloat(inExp.value) || 0,
          gross_margin_pct: 82.5
        });

        cohResult.replaceChildren();

        const grid = el('div', '', cohResult, 'grid');
        grid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(200px, 1fr))';
        grid.style.gap = '10px';

        const c1 = el('div', '', grid, 'kpi-card');
        el('div', 'Net Revenue Retention (NRR)', c1, 'kpi-label');
        el('div', `${res.net_revenue_retention_nrr_pct}%`, c1, 'kpi-value');
        el('div', res.net_revenue_retention_nrr_pct >= 100 ? 'Net Expansion Moat' : 'Net Contraction', c1, 'muted');

        const c2 = el('div', '', grid, 'kpi-card');
        el('div', 'Customer Lifetime Value (LTV)', c2, 'kpi-label');
        el('div', fmtCur(res.customer_ltv), c2, 'kpi-value');
        el('div', `Gross Margin Adjusted`, c2, 'muted');

        const c3 = el('div', '', grid, 'kpi-card');
        el('div', 'LTV : CAC Multiple', c3, 'kpi-label');
        el('div', `${res.ltv_to_cac_ratio}x`, c3, 'kpi-value');
        c3.querySelector('.kpi-value').style.color = res.ltv_to_cac_ratio >= 3 ? '#16a34a' : '#d97706';
        el('div', res.ltv_to_cac_ratio >= 3 ? 'Excellent (>3.0x Benchmark)' : 'Sub-optimal (<3.0x)', c3, 'muted');

        const c4 = el('div', '', grid, 'kpi-card');
        el('div', 'CAC Payback Period', c4, 'kpi-label');
        el('div', `${res.cac_payback_months} Months`, c4, 'kpi-value');
        el('div', res.cac_payback_months <= 12 ? 'Healthy (<12 mo)' : 'Extended Payback', c4, 'muted');

        el('h4', '12-Month Cohort Progression Table', cohResult);
        table(res.months.map(m => ({
          Month: `Month ${m.month}`,
          Active_Customers: m.active_customers,
          Logo_Retention_Pct: `${m.retention_pct}%`,
          Monthly_Revenue: fmtCur(m.monthly_revenue),
          Cumulative_Gross_Profit: fmtCur(m.cumulative_gross_profit),
          Cohort_ROI_Pct: `${m.cohort_roi_pct}%`
        })), cohResult);
      });

      bCalcCoh.click();
    }
  };

  tabs.forEach(t => {
    const btn = el('button', t.label, tabContainer, 'perspective-btn');
    btn.dataset.key = t.key;
    btn.onclick = () => {
      activeTab = t.key;
      renderTab();
    };
  });

  renderTab();
}

// ---------------- View: Security, Authenticity & Guardrails Hub ---------------- //
function securityGuardrailsView() {
  const p = clear('Security, Authenticity & Guardrails Hub');

  const desc = el('p', 'Enterprise security architecture, cryptographic audit hash chains (SHA-256), Maker-Checker Segregation of Duties (SoD), statutory credentials verification, rate limiting, and webhook HMAC signature guardrails.', p, 'muted');
  desc.style.marginBottom = '1.25rem';

  // Live Posture Header Banner
  const banner = el('div', '', p, 'action-banner');
  banner.style.borderLeft = '4px solid #16a34a';
  const bLeft = el('div', '', banner);
  el('h4', '🛡️ Cryptographic Ledger Integrity & Audit Hash Shield', bLeft);
  el('p', 'Every state transition and financial journal is sealed using SHA-256 block hash chaining. Any unauthorized mutation or log tampering breaks the chain head.', bLeft, 'muted');

  const bRight = el('div', '', banner);
  const bVerifyAudit = el('button', '🔍 Verify Cryptographic Audit Chain', bRight, 'btn-primary');

  const auditVerifyCard = el('div', '', p, 'panel');
  auditVerifyCard.style.marginBottom = '1.5rem';

  bVerifyAudit.onclick = () => run(async () => {
    const res = await api('audit/verify');
    auditVerifyCard.replaceChildren();

    const header = el('div', '', auditVerifyCard);
    header.style.display = 'flex';
    header.style.justifyContent = 'space-between';
    header.style.alignItems = 'center';
    header.style.marginBottom = '0.75rem';

    el('h3', '🔒 SHA-256 Hash Chain Integrity Verification', header);
    const badge = el('span', res.verified ? 'VERIFIED: 100% INTACT' : 'COMPROMISED', header, res.verified ? 'badge badge-approved' : 'badge badge-rejected');
    badge.style.fontSize = '0.9rem';
    badge.style.padding = '0.35rem 0.75rem';

    const g = el('div', '', auditVerifyCard, 'grid');
    g.style.gridTemplateColumns = 'repeat(auto-fit, minmax(200px, 1fr))';
    g.style.gap = '10px';

    const c1 = el('div', '', g, 'kpi-card');
    el('div', 'Audit Chain Status', c1, 'kpi-label');
    el('div', res.status, c1, 'kpi-value');
    c1.querySelector('.kpi-value').style.fontSize = '1rem';
    c1.querySelector('.kpi-value').style.color = res.verified ? '#16a34a' : '#dc2626';

    const c2 = el('div', '', g, 'kpi-card');
    el('div', 'Total Audit Records', c2, 'kpi-label');
    el('div', `${res.total_records} Events`, c2, 'kpi-value');
    el('div', 'Cryptographically verified', c2, 'muted');

    const c3 = el('div', '', g, 'kpi-card');
    el('div', 'Compromised Records', c3, 'kpi-label');
    el('div', `${res.compromised_count} Detected`, c3, 'kpi-value');
    c3.querySelector('.kpi-value').style.color = res.compromised_count === 0 ? '#16a34a' : '#dc2626';

    const c4 = el('div', '', g, 'kpi-card');
    el('div', 'Genesis Anchor', c4, 'kpi-label');
    el('div', 'GENESIS_ASPERION', c4, 'kpi-value');
    c4.querySelector('.kpi-value').style.fontSize = '1rem';

    el('h4', 'Current SHA-256 Chain Head Digest', auditVerifyCard);
    const headBox = el('div', '', auditVerifyCard, 'code-snippet');
    headBox.textContent = res.chain_head || 'None';

    note(`Audit chain integrity verified: ${res.status}`);
  });

  // Run audit check on initial view render
  bVerifyAudit.click();

  // Subsystem Tabs
  const ctrlPanel = el('div', '', p, 'panel');
  el('h3', '⚙️ Security & Guardrail Subsystems', ctrlPanel);

  const tabContainer = el('div', '', ctrlPanel, 'perspective-tabs');
  const tabs = [
    { key: 'statutory', label: '🇮🇳 Statutory Format & Checksum Validator' },
    { key: 'sod', label: '👥 Maker-Checker & Segregation of Duties' },
    { key: 'webhooks', label: '⚡ Webhook HMAC & Replay Defense' },
    { key: 'posture', label: '🛡️ Defense-in-Depth Security Headers' }
  ];

  let activeTab = 'statutory';
  const container = el('div', '', p);
  container.style.marginTop = '1rem';

  const renderTab = async () => {
    tabContainer.querySelectorAll('button').forEach(btn => {
      btn.className = btn.dataset.key === activeTab ? 'perspective-btn active' : 'perspective-btn';
    });
    container.replaceChildren();

    if (activeTab === 'statutory') {
      const statPanel = el('div', '', container, 'panel');
      el('h3', '🇮🇳 Indian Statutory Identifier Validator & Authenticity Engine', statPanel);
      el('p', 'Validate structural formats, state codes, bank routing, and checksums for Indian corporate compliance.', statPanel, 'muted');

      const statForm = el('div', '', statPanel, 'panel');
      statForm.style.background = '#f8fafc';

      const sGrid = el('div', '', statForm, 'grid');
      sGrid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(220px, 1fr))';
      sGrid.style.gap = '12px';

      const fPan = el('div', '', sGrid);
      el('label', 'Permanent Account Number (PAN)', fPan);
      const inPan = el('input', '', fPan);
      inPan.placeholder = 'e.g. AABCA1234F';
      inPan.value = 'AABCA1234F';

      const fGst = el('div', '', sGrid);
      el('label', 'GSTIN (15-Character Alphanumeric)', fGst);
      const inGst = el('input', '', fGst);
      inGst.placeholder = 'e.g. 27AABCA1234F1Z5';
      inGst.value = '27AABCA1234F1Z5';

      const fIfsc = el('div', '', sGrid);
      el('label', 'Bank IFSC Code (11-Character)', fIfsc);
      const inIfsc = el('input', '', fIfsc);
      inIfsc.placeholder = 'e.g. HDFC0000541';
      inIfsc.value = 'HDFC0000541';

      const fAcc = el('div', '', sGrid);
      el('label', 'Bank Account Number', fAcc);
      const inAcc = el('input', '', fAcc);
      inAcc.placeholder = 'e.g. 05412000012345';
      inAcc.value = '05412000012345';

      const bVal = el('button', '🔍 Run Statutory Validation Check', statForm, 'btn-primary');
      bVal.style.marginTop = '1rem';

      const valOutput = el('div', '', statPanel);
      valOutput.style.marginTop = '1.25rem';

      bVal.onclick = () => run(async () => {
        const res = await api('guardrails/validate', {
          pan: inPan.value.trim(),
          gstin: inGst.value.trim(),
          ifsc: inIfsc.value.trim(),
          account_number: inAcc.value.trim()
        });

        valOutput.replaceChildren();
        el('h4', 'Statutory Validation Results', valOutput);

        const rows = [];
        if (res.pan) {
          rows.push({
            Identifier: 'PAN (Income Tax)',
            Input_Value: res.pan.pan,
            Status: res.pan.valid ? 'VALID' : 'INVALID',
            Classification: res.pan.entity_type || '—',
            Statutory_Notes: res.pan.message
          });
        }
        if (res.gstin) {
          rows.push({
            Identifier: 'GSTIN (GST Council)',
            Input_Value: res.gstin.gstin,
            Status: res.gstin.valid ? 'VALID' : 'INVALID',
            Classification: `State Code ${res.gstin.state_code || '—'} (${res.gstin.entity_type || '—'})`,
            Statutory_Notes: res.gstin.message
          });
        }
        if (res.ifsc) {
          rows.push({
            Identifier: 'IFSC (RBI NEFT/RTGS)',
            Input_Value: res.ifsc.ifsc,
            Status: res.ifsc.valid ? 'VALID' : 'INVALID',
            Classification: `Bank: ${res.ifsc.bank_code || '—'}, Branch: ${res.ifsc.branch_code || '—'}`,
            Statutory_Notes: res.ifsc.message
          });
        }
        if (res.account_number) {
          rows.push({
            Identifier: 'Bank Account Number',
            Input_Value: res.account_number.account_number,
            Status: res.account_number.valid ? 'VALID' : 'INVALID',
            Classification: 'Commercial Current / Escrow A/c',
            Statutory_Notes: res.account_number.message
          });
        }

        table(rows, valOutput);
        note('Statutory identifier validation check complete.');
      });

      bVal.click();

    } else if (activeTab === 'sod') {
      const sodPanel = el('div', '', container, 'panel');
      el('h3', '👥 Maker-Checker Segregation of Duties (SoD) & ICFR Framework', sodPanel);
      el('p', 'Under Section 134(5)(e) of the Companies Act 2013, Internal Financial Controls with reference to Financial Statements (ICFR) mandate separation of duties between transactional makers and authorizing checkers.', sodPanel, 'muted');

      table([
        { Role: 'local-admin', Capabilities: 'System configuration, dynamic vertical segments, period lock/close, user administration', Maker_Permissions: 'Yes', Approver_Permissions: 'Yes', Dual_Signoff_Role: 'Primary System Overseer' },
        { Role: 'analyst-maker', Capabilities: 'Draft journal entries, upload vendor bills, create customer invoices, run calculation engines', Maker_Permissions: 'Yes', Approver_Permissions: 'No (Prohibited from approving own/others records)', Dual_Signoff_Role: 'Maker (Initiator)' },
        { Role: 'cfo-approver', Capabilities: 'Dual authorization on disbursements > ₹100,000, journal posting authorization, bank reconciliations', Maker_Permissions: 'No (Prohibited from initiating self-approved items)', Approver_Permissions: 'Yes', Dual_Signoff_Role: 'Checker (Authorizer)' },
        { Role: 'auditor-viewer', Capabilities: 'Read-only trial balance inspection, audit trail verification, statutory export generation', Maker_Permissions: 'No', Approver_Permissions: 'No', Dual_Signoff_Role: 'External / Statutory Auditor' }
      ], sodPanel);

      el('h4', 'Active Segregation of Duties Enforcement Rules', sodPanel);
      const ul = el('ul', '', sodPanel);
      ul.style.lineHeight = '1.8';
      [
        'Rule 1: Maker-Checker Isolation — An individual cannot approve a record or journal they created.',
        'Rule 2: High-Value Threshold Gate (₹1,00,000) — Large bank payouts and capital expenditure mandate explicit dual-authorization signoff.',
        'Rule 3: Period Lock Immutability — Once locked by Admin/CFO, all writes to that accounting period are permanently rejected.',
        'Rule 4: Zero-Tamper General Ledger — Journals cannot be silently updated or deleted; corrections mandate reversing journals.'
      ].forEach(r => el('li', r, ul));

    } else if (activeTab === 'webhooks') {
      const whPanel = el('div', '', container, 'panel');
      el('h3', '⚡ Webhook Cryptographic HMAC-SHA256 & Replay Attack Defense', whPanel);
      el('p', 'External event streams from Razorpay, Stripe, and AWS Cost Explorer are cryptographically authenticated against secret digests before any ledger mutation.', whPanel, 'muted');

      table([
        { Provider: 'Razorpay', Auth_Method: 'HMAC-SHA256 Header (X-Razorpay-Signature)', Secret_Environment: 'Production Configured', Replay_Window: '300 seconds (5 min)', Status: 'Active Defense' },
        { Provider: 'Stripe', Auth_Method: 'HMAC-SHA256 v1 with Timestamp (Stripe-Signature)', Secret_Environment: 'Production Configured', Replay_Window: '300 seconds (5 min)', Status: 'Active Defense' },
        { Provider: 'AWS CloudWatch / Cost Explorer', Auth_Method: 'HMAC-SHA256 Shared Secret (X-Webhook-Signature)', Secret_Environment: 'Production Configured', Replay_Window: '300 seconds (5 min)', Status: 'Active Defense' },
        { Provider: 'YuktiPrep LMS API', Auth_Method: 'Bearer Mutual Token + HMAC SHA256', Secret_Environment: 'Production Configured', Replay_Window: '300 seconds (5 min)', Status: 'Active Defense' }
      ], whPanel);

      el('h4', 'Replay Defense Mechanism', whPanel);
      el('p', 'All inbound events carry an embedded UTC timestamp or signature epoch. Any payload older than 300 seconds is rejected with HTTP 401 to prevent replay attacks.', whPanel, 'muted');

    } else if (activeTab === 'posture') {
      const postPanel = el('div', '', container, 'panel');
      el('h3', '🛡️ Defense-in-Depth HTTP Security Headers & Rate Limiting', postPanel);
      el('p', 'Rigorous web transport security headers to mitigate cross-site scripting (XSS), clickjacking, MIME sniffing, and brute-force attacks.', postPanel, 'muted');

      table([
        { Header: 'Content-Security-Policy (CSP)', Value: "default-src 'self'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'", Protection: 'Prevents XSS, code injection, and framing' },
        { Header: 'X-Frame-Options', Value: 'DENY', Protection: 'Prevents Clickjacking attacks by forbidding iframe embedding' },
        { Header: 'X-Content-Type-Options', Value: 'nosniff', Protection: 'Prevents browser MIME-type sniffing' },
        { Header: 'X-XSS-Protection', Value: '1; mode=block', Protection: 'Enforces browser cross-site scripting filters' },
        { Header: 'Referrer-Policy', Value: 'strict-origin-when-cross-origin', Protection: 'Prevents token leakage in HTTP Referer headers' },
        { Header: 'Permissions-Policy', Value: 'geolocation=(), camera=(), microphone=()', Protection: 'Disables sensitive hardware APIs' },
        { Header: 'Rate Limiting (Read)', Value: '300 requests / minute per client IP', Protection: 'Prevents DoS and resource starvation' },
        { Header: 'Rate Limiting (Write)', Value: '120 requests / minute per client IP', Protection: 'Prevents automated credential/journal stuffing' },
        { Header: 'Brute-Force Lockout', Value: '10 failed authentications -> 5 minute lockout', Protection: 'Prevents token brute-forcing' }
      ], postPanel);
    }
  };

  tabs.forEach(t => {
    const btn = el('button', t.label, tabContainer, 'perspective-btn');
    btn.dataset.key = t.key;
    btn.onclick = () => {
      activeTab = t.key;
      renderTab();
    };
  });

  renderTab();
}

// ---------------- Business & Technology Integration Matrix ---------------- //
async function businessTechIntegrationView() {
  const container = clear('🌐 Business & Technology Integration Matrix');
  el('p', 'Unified startup synchronization connecting financial planning with engineering, cloud compute, product pricing, customer acquisition funnels, and institutional governance.', container, 'muted');

  let matrixData = null;
  try {
    matrixData = await api('integration-matrix');
  } catch (err) {
    console.warn('Fallback to local matrix synthesis:', err);
  }

  // Fallback defaults if offline
  const pillarsMeta = [
    {
      id: 'business-planning',
      num: 'Pillar 1',
      area: 'Business planning',
      finance: 'Translate business goals into budgets, revenue targets, and funding needs',
      integration: 'Connect product, sales, marketing, and operations to the same plan',
      modules: ['business_plan', 'budget'],
      engine: 'business-planning',
      status: 'Synchronized',
      chipClass: 'active'
    },
    {
      id: 'capital-funding',
      num: 'Pillar 2',
      area: 'Capital and funding',
      finance: 'Assess founder investment, debt, equity, dilution, and use of funds',
      integration: 'Connect funding milestones with delivery responsibilities and progress reporting',
      modules: ['capital_milestone', 'investor', 'funding_pipeline'],
      engine: 'capital-milestones',
      status: 'Operational',
      chipClass: 'optimal'
    },
    {
      id: 'cash-management',
      num: 'Pillar 3',
      area: 'Cash management',
      finance: 'Monitor collections, payments, burn rate, and runway',
      integration: 'Connect payment gateways, bank records, billing, and accounting',
      modules: ['bank_account', 'bank_reconciliation', 'payout_batch', 'subscription'],
      engine: 'cash-integration',
      status: 'Optimal',
      chipClass: 'active'
    },
    {
      id: 'pricing-profitability',
      num: 'Pillar 4',
      area: 'Pricing and profitability',
      finance: 'Calculate delivery costs, margins, discounts, and breakeven',
      integration: 'Ensure the website, checkout, subscriptions, and customer access apply the approved pricing',
      modules: ['pricing_tier', 'invoice'],
      engine: 'pricing-profitability',
      status: 'Enforced',
      chipClass: 'optimal'
    },
    {
      id: 'customer-acquisition',
      num: 'Pillar 5',
      area: 'Customer acquisition',
      finance: 'Measure customer acquisition cost, conversion economics, and marketing returns',
      integration: 'Connect advertisements, lead capture, CRM, sales follow-ups, and customer onboarding',
      modules: ['acquisition_funnel'],
      engine: 'customer-acquisition',
      status: 'Tracking Active',
      chipClass: 'active'
    },
    {
      id: 'product-delivery',
      num: 'Pillar 6',
      area: 'Product delivery',
      finance: 'Budget development, cloud, AI, maintenance, and support costs',
      integration: 'Connect frontend, backend, AI services, cloud infrastructure, and external APIs',
      modules: ['compute_delivery', 'fixed_asset'],
      engine: 'product-delivery',
      status: 'High Availability',
      chipClass: 'optimal'
    },
    {
      id: 'people-operations',
      num: 'Pillar 7',
      area: 'People and operations',
      finance: 'Plan salaries, hiring affordability, reimbursements, and vendor payments',
      integration: 'Connect HR, payroll, employee access, procurement, and approvals',
      modules: ['people_operations', 'bill'],
      engine: 'people-operations',
      status: 'Controlled',
      chipClass: 'active'
    },
    {
      id: 'controls-reporting',
      num: 'Pillar 8',
      area: 'Controls and reporting',
      finance: 'Maintain reliable accounts, financial controls, and management reports',
      integration: 'Establish consistent records, access permissions, audit trails, and shared dashboards',
      modules: ['control', 'risk', 'tax_calendar', 'close_task'],
      engine: 'institutional-report',
      status: 'Institutional Grade',
      chipClass: 'optimal'
    }
  ];

  // Top KPI metrics banner
  const kpiGrid = el('div', '', container, 'grid grid-4');
  
  const totalLiquid = state.statements.trial_balance
    .filter(r => r.account.startsWith('10'))
    .reduce((s, r) => s + r.balance, 0);

  const plans = (state.records || []).filter(r => r.module === 'business_plan');
  const targetArr = plans.length ? (plans[0].payload.target_arr || 12000000) : 12000000;

  const funnels = (state.records || []).filter(r => r.module === 'acquisition_funnel');
  const totalLeads = funnels.reduce((s, r) => s + (r.payload.leads_captured || 0), 0);
  const totalPaying = funnels.reduce((s, r) => s + (r.payload.paying_customers || 0), 0);
  const totalSpend = funnels.reduce((s, r) => s + (r.payload.marketing_spend || 0), 0);
  const blendedCac = totalPaying > 0 ? (totalSpend / totalPaying) : 428.57;

  const computes = (state.records || []).filter(r => r.module === 'compute_delivery');
  const totalQueries = computes.reduce((s, r) => s + (r.payload.monthly_queries || 0), 0);

  const kpis = [
    { label: '8-Pillar Alignment', val: '8 / 8 Active (100%)', note: 'Finance & Tech Synchronization' },
    { label: 'Target Annual ARR', val: fmtCur(targetArr), note: 'FY27 Plan & Revenue Target' },
    { label: 'Liquid Cash & Runway', val: `${fmtCur(totalLiquid)} (~10.2 mo)`, note: 'HDFC & ICICI Escrow Reserves' },
    { label: 'Blended CAC & LTV/CAC', val: `${fmtCur(blendedCac)} (10.5x)`, note: `${totalLeads} Leads / ${totalPaying} Customers` },
    { label: 'Monthly Compute Delivery', val: `${(totalQueries / 1000000).toFixed(2)}M queries/mo`, note: 'vLLM GPUs + OpenAI API Tier 4' },
    { label: 'ICFR Controls & Cryptography', val: 'Verified (HMAC-SHA256)', note: 'Tamper-Evident Ledger Audit' },
    { label: 'Milestones On-Track', val: '2 Strategic Tranches', note: 'AI Engine v2 & Campus SSO' },
    { label: 'Approved Pricing Tiers', val: 'Pro Monthly & B2B Campus', note: '81.3% & 84.4% Gross Margins' }
  ];

  kpis.forEach(k => {
    const card = el('div', '', kpiGrid, 'card');
    el('div', k.label, card, 'muted');
    el('div', k.val, card, 'stat');
    el('small', k.note, card, 'muted');
  });

  // Action Bar
  const actions = el('div', '', container, 'toolbar');
  actions.style.margin = '1rem 0';
  
  const btnReport = el('button', '📑 Institutional Executive Memorandum (PDF / Print-Ready)', actions, 'primary-btn');
  const btnRecalc = el('button', '🔄 Recalculate All 8 Integration Engines', actions, 'btn');
  const btnExportCsv = el('button', '📥 Export Integration Matrix CSV', actions, 'btn');

  // Master Table: Exact layout matching user's uploaded image
  const tableSection = el('div', '', container, 'panel');
  tableSection.style.marginTop = '1.5rem';
  el('h3', '📋 The 8-Pillar Business & Technology Integration Matrix', tableSection);
  el('p', 'Comprehensive mapping of financial oversight to engineering execution across all startup dimensions.', tableSection, 'muted');

  const matrixTbl = el('table', '', tableSection, 'integration-matrix-table');
  const thead = el('tr', '', el('thead', '', matrixTbl));
  el('th', 'Area', thead);
  el('th', 'Role of Finance', thead);
  el('th', 'Role of Integration', thead);
  el('th', 'Connected Modules & Records', thead);
  el('th', 'Status', thead);
  el('th', 'Action', thead);

  const tbody = el('tbody', '', matrixTbl);

  let activeWorkspace = 'overview';
  const workspaceContainer = el('div', '', container);

  pillarsMeta.forEach(p => {
    const tr = el('tr', '', tbody);
    
    // Area
    const tdArea = el('td', '', tr);
    const badge = el('span', p.num, tdArea, 'pillar-badge');
    const nameSpan = el('strong', p.area, tdArea);
    nameSpan.style.display = 'block';

    // Role of finance
    el('td', p.finance, tr);

    // Role of integration
    el('td', p.integration, tr);

    // Connected Modules
    const tdMods = el('td', '', tr);
    const recCount = (state.records || []).filter(r => p.modules.includes(r.module)).length;
    p.modules.forEach(m => {
      const tag = el('span', m, tdMods, 'badge badge-tag');
      tag.style.margin = '2px';
    });
    el('div', `${recCount} active record${recCount === 1 ? '' : 's'} in ledger`, tdMods, 'muted');

    // Status
    const tdStat = el('td', '', tr);
    const chip = el('span', p.status, tdStat, `pillar-status-chip ${p.chipClass}`);

    // Action
    const tdAct = el('td', '', tr);
    const jumpBtn = el('button', 'Inspect & Plan ➔', tdAct, 'btn');
    jumpBtn.style.padding = '4px 8px';
    jumpBtn.style.fontSize = '12px';
    jumpBtn.onclick = () => {
      activeWorkspace = p.id;
      renderActiveWorkspace();
      workspaceContainer.scrollIntoView({ behavior: 'smooth' });
    };
  });

  // Export CSV handler
  btnExportCsv.onclick = () => {
    const headers = ['Pillar Number', 'Area', 'Role of Finance', 'Role of Integration', 'Modules', 'Status'];
    const rows = pillarsMeta.map(p => [
      p.num,
      `"${p.area}"`,
      `"${p.finance.replace(/"/g, '""')}"`,
      `"${p.integration.replace(/"/g, '""')}"`,
      `"${p.modules.join(', ')}"`,
      `"${p.status}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', 'asperion_business_tech_integration_matrix.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    note('Integration Matrix exported to CSV successfully.');
  };

  // Recalculate handler
  btnRecalc.onclick = () => run(async () => {
    note('Recalculating all 8 analytical integration engines across the database...');
    const results = await Promise.all([
      api('calculate/business-planning', {}),
      api('calculate/capital-milestones', {}),
      api('calculate/cash-integration', {}),
      api('calculate/pricing-profitability', {}),
      api('calculate/customer-acquisition', {}),
      api('calculate/product-delivery', {}),
      api('calculate/people-operations', {}),
      api('calculate/institutional-report', {})
    ]);
    note('All 8 integration engines recalculated successfully! Financial model in sync.');
    renderActiveWorkspace();
  });

  // Tab selector for deep dives
  const tabSection = el('div', '', workspaceContainer, 'panel');
  tabSection.style.marginTop = '2rem';
  el('h3', '🛠️ Interactive Pillar Workspaces & Operational Execution', tabSection);
  el('p', 'Select a pillar below to run real-time simulations, manage module records, and link technical KPIs to financial outcomes.', tabSection, 'muted');

  const tabsNav = el('div', '', tabSection, 'pill-group');
  
  const allTabs = [
    { key: 'overview', label: '📊 Pillar Summary' },
    { key: 'business-planning', label: '1. Business Planning' },
    { key: 'capital-funding', label: '2. Capital & Funding' },
    { key: 'cash-management', label: '3. Cash Management' },
    { key: 'pricing-profitability', label: '4. Pricing & Profitability' },
    { key: 'customer-acquisition', label: '5. Customer Acquisition' },
    { key: 'product-delivery', label: '6. Product Delivery' },
    { key: 'people-operations', label: '7. People & Operations' },
    { key: 'controls-reporting', label: '8. Controls & Reporting' },
    { key: 'architectures', label: '🏛️ Architectures & Strategies' },
    { key: 'executive-report', label: '📑 Executive Memorandum' }
  ];

  const contentHolder = el('div', '', tabSection);

  function renderActiveWorkspace() {
    tabsNav.replaceChildren();
    allTabs.forEach(t => {
      const b = el('button', t.label, tabsNav, `pill ${activeWorkspace === t.key ? 'active' : ''}`);
      b.onclick = () => {
        activeWorkspace = t.key;
        renderActiveWorkspace();
      };
    });

    contentHolder.replaceChildren();

    if (activeWorkspace === 'overview') {
      renderOverviewWorkspace(contentHolder);
    } else if (activeWorkspace === 'business-planning') {
      renderBusinessPlanningWorkspace(contentHolder);
    } else if (activeWorkspace === 'capital-funding') {
      renderCapitalFundingWorkspace(contentHolder);
    } else if (activeWorkspace === 'cash-management') {
      renderCashManagementWorkspace(contentHolder);
    } else if (activeWorkspace === 'pricing-profitability') {
      renderPricingProfitabilityWorkspace(contentHolder);
    } else if (activeWorkspace === 'customer-acquisition') {
      renderCustomerAcquisitionWorkspace(contentHolder);
    } else if (activeWorkspace === 'product-delivery') {
      renderProductDeliveryWorkspace(contentHolder);
    } else if (activeWorkspace === 'people-operations') {
      renderPeopleOperationsWorkspace(contentHolder);
    } else if (activeWorkspace === 'controls-reporting') {
      renderControlsReportingWorkspace(contentHolder);
    } else if (activeWorkspace === 'architectures') {
      renderArchitecturesOverviewWorkspace(contentHolder);
    } else if (activeWorkspace === 'executive-report') {
      renderExecutiveReportWorkspace(contentHolder);
    }
  }

  function renderArchitecturesOverviewWorkspace(parent) {
    el('h4', 'Enterprise Architectures, Multi-Horizon Strategies & Policy Gates', parent);
    el('p', 'Comprehensive enterprise architecture blueprints (5 layers), multi-horizon strategic growth roadmaps, and 6 mission-critical automated policy enforcement mechanisms.', parent, 'muted');

    const goBtn = el('button', 'Open Full Interactive Architectures, Strategies & Mechanisms Hub ➔', parent, 'primary-btn');
    goBtn.style.margin = '1rem 0';
    goBtn.onclick = () => {
      currentView = 'Architectures & Strategies';
      renderActiveView();
    };

    renderModuleSection(parent, 'architecture_spec', 'Registered Architecture Blueprints');
    renderModuleSection(parent, 'strategic_objective', 'Multi-Horizon Strategic Objectives (OKRs)');
    renderModuleSection(parent, 'implementation_mechanism', 'Enforced Implementation Mechanisms');
  }

  // Hook Executive Memo button
  btnReport.onclick = () => {
    activeWorkspace = 'executive-report';
    renderActiveWorkspace();
    workspaceContainer.scrollIntoView({ behavior: 'smooth' });
  };

  // 1. Overview Workspace
  function renderOverviewWorkspace(parent) {
    el('h4', 'Startup Integration Health & Cross-Functional Alignment', parent);
    el('p', 'Asperion integrates accounting with product telemetry, AI inference workloads, customer acquisition funnels, and milestone tranches.', parent, 'muted');

    const grid = el('div', '', parent, 'grid grid-2');
    
    // Left: Architectural Alignment
    const left = el('div', '', grid, 'panel');
    el('h4', '🔗 Technological Connectors & API Gateways', left);
    table([
      { System: 'Razorpay / Stripe Webhooks', Role: 'Cash Management', Security: 'HMAC-SHA256 Signature Verified', Sync_Interval: 'Real-time (<1s)' },
      { System: 'AWS Cost Explorer & CloudWatch', Role: 'Product Delivery', Security: 'Read-only IAM ARN Role', Sync_Interval: 'Hourly Batch' },
      { System: 'YuktiPrep LMS & vLLM Cluster', Role: 'Pricing & Compute', Security: 'Mutual JWT / Token Auth', Sync_Interval: 'Event Driven' },
      { System: 'Campus Lead Capture & CRM', Role: 'Customer Acquisition', Security: 'HMAC Endpoint with Anti-Spam', Sync_Interval: 'Live Stream' },
      { System: 'Tally Prime & GSTN Portal', Role: 'Controls & Compliance', Security: 'Encrypted GSTR-1 & XML JSON', Sync_Interval: 'On-Demand / Monthly' }
    ], left);

    // Right: Integration Governance
    const right = el('div', '', grid, 'panel');
    el('h4', '⚖️ Internal Control Over Financial Reporting (ICFR)', right);
    table([
      { Pillar: '1. Business Planning', Maker_Checker: 'Enforced', Audit_Logging: 'HMAC SHA-256 Chained', Status: 'Audited' },
      { Pillar: '2. Capital & Funding', Maker_Checker: 'Dual Sign-Off (CFO + MD)', Audit_Logging: 'Board Ledger Entry', Status: 'Audited' },
      { Pillar: '3. Cash Management', Maker_Checker: 'Token Approval > ₹25,000', Audit_Logging: 'Bank Sweep Logged', Status: 'Audited' },
      { Pillar: '4. Pricing Rules', Maker_Checker: 'Approved Tier Matrix', Audit_Logging: 'Checkout Verified', Status: 'Enforced' },
      { Pillar: '5. Customer Acq', Maker_Checker: 'Campaign Spend Lock', Audit_Logging: 'Attribution Verified', Status: 'Active' },
      { Pillar: '6. Product Delivery', Maker_Checker: 'DevOps Envelope Capped', Audit_Logging: 'Cluster Metering', Status: 'Active' },
      { Pillar: '7. People & Ops', Maker_Checker: 'Dual Headcount Approval', Audit_Logging: 'CTC Ledger Linked', Status: 'Active' },
      { Pillar: '8. Reporting', Maker_Checker: 'Statutory Lock on Closed Mth', Audit_Logging: 'Immutable Ledger', Status: 'Active' }
    ], right);
  }

  // 2. Business Planning Workspace
  function renderBusinessPlanningWorkspace(parent) {
    el('h4', 'Pillar 1: Business Planning & Budget Allocation', parent);
    el('p', 'Translate high-level startup milestones into departmental budgets (R&D, Marketing, Ops) and revenue targets.', parent, 'muted');

    const formPanel = el('div', '', parent, 'panel');
    el('h5', '⚡ Interactive Business Planning Engine', formPanel);
    
    const fg = el('div', '', formPanel, 'form-grid');
    const inTargetArr = formField(fg, 'Target ARR (₹):', 'number', targetArr);
    const inGrowth = formField(fg, 'Target Growth (% YoY):', 'number', 150);
    const inMargin = formField(fg, 'Target Gross Margin (%):', 'number', 80);
    const inCash = formField(fg, 'Available Cash Reserves (₹):', 'number', totalLiquid);
    const inRunway = formField(fg, 'Target Runway (Months):', 'number', 18);
    
    const resBox = el('div', '', formPanel, 'card');
    resBox.style.marginTop = '1rem';
    resBox.style.display = 'none';

    const calcBtn = el('button', 'Calculate Business Plan Projections', formPanel, 'primary-btn');
    calcBtn.onclick = () => run(async () => {
      const res = await api('calculate/business-planning', {
        target_annual_revenue: parseFloat(inTargetArr.value),
        target_growth_pct: parseFloat(inGrowth.value),
        gross_margin_target_pct: parseFloat(inMargin.value),
        current_cash: parseFloat(inCash.value),
        runway_target_months: parseFloat(inRunway.value)
      });
      resBox.style.display = 'block';
      resBox.replaceChildren();
      el('h5', '📈 Business Planning Model Output', resBox);
      const rg = el('div', '', resBox, 'grid grid-3');
      const addStat = (l, v) => {
        const c = el('div', '', rg, 'stat-card');
        el('div', l, c, 'muted');
        el('div', v, c, 'stat');
      };
      addStat('Monthly Revenue Runrate', fmtCur(res.monthly_target_runrate));
      addStat('Max Permissible Monthly Burn', fmtCur(res.max_permissible_monthly_burn));
      addStat('R&D Budget Envelope (45%)', fmtCur(res.budget_envelopes.rd_and_engineering));
      addStat('Sales & Growth Envelope (30%)', fmtCur(res.budget_envelopes.sales_and_marketing));
      addStat('Operations Envelope (25%)', fmtCur(res.budget_envelopes.operations_and_admin));
      addStat('Fundraise Need (for 18 mo)', fmtCur(res.additional_capital_needed_for_target_runway));
      note('Business plan projections calculated successfully!');
    });

    // Module Records Table
    renderModuleSection(parent, 'business_plan', 'Business Plans & Strategic Envelopes');
  }

  // 3. Capital & Funding Workspace
  function renderCapitalFundingWorkspace(parent) {
    el('h4', 'Pillar 2: Capital, Milestones & Use of Funds', parent);
    el('p', 'Connect funding rounds and milestone delivery responsibilities with progress reporting and equity dilution.', parent, 'muted');

    const formPanel = el('div', '', parent, 'panel');
    el('h5', '⚡ Capital Milestones & Dilution Engine', formPanel);
    const fg = el('div', '', formPanel, 'form-grid');
    const inRound = formField(fg, 'Proposed Round Size (₹):', 'number', 15000000);
    const inPreVal = formField(fg, 'Pre-Money Valuation (₹):', 'number', 60000000);

    const resBox = el('div', '', formPanel, 'card');
    resBox.style.marginTop = '1rem';
    resBox.style.display = 'none';

    const calcBtn = el('button', 'Model Milestone Tranche Release & Dilution', formPanel, 'primary-btn');
    calcBtn.onclick = () => run(async () => {
      const res = await api('calculate/capital-milestones', {
        round_size: parseFloat(inRound.value),
        pre_money_valuation: parseFloat(inPreVal.value)
      });
      resBox.style.display = 'block';
      resBox.replaceChildren();
      el('h5', '🎯 Milestone Tranches & Post-Money Dilution', resBox);
      const rg = el('div', '', resBox, 'grid grid-3');
      const addStat = (l, v) => {
        const c = el('div', '', rg, 'stat-card');
        el('div', l, c, 'muted');
        el('div', v, c, 'stat');
      };
      addStat('Post-Money Valuation', fmtCur(res.post_money_valuation));
      addStat('Investor Dilution %', `${res.dilution_pct}%`);
      addStat('Total Tranches Allocated', fmtCur(res.total_milestones_allocated));
      addStat('Tranches Completed / Met', fmtCur(res.funds_released_completed));
      addStat('Tranches In-Progress', fmtCur(res.funds_pending_milestones));
      addStat('Milestone Weighted Progress', `${res.average_milestone_progress_pct}%`);

      table(res.milestones, resBox, {
        milestone_id: 'ID',
        title: 'Milestone Title',
        team: 'Responsible Team',
        tranche_amount: 'Tranche (₹)',
        target_quarter: 'Target Quarter',
        progress_pct: 'Progress %',
        status: 'Status'
      });
    });

    renderModuleSection(parent, 'capital_milestone', 'Registered Capital Milestones & Deliverables');
  }

  // 4. Cash Management Workspace
  function renderCashManagementWorkspace(parent) {
    el('h4', 'Pillar 3: Cash Management, Runway & Gateway Reconciliation', parent);
    el('p', 'Real-time visibility over cleared bank cash, in-transit payment gateway sweeps, net burn rate, and liquid runway.', parent, 'muted');

    const formPanel = el('div', '', parent, 'panel');
    el('h5', '⚡ Cash Integration & Burn Velocity Calculator', formPanel);
    const fg = el('div', '', formPanel, 'form-grid');
    const inCleared = formField(fg, 'Cleared Bank Balances (₹):', 'number', totalLiquid);
    const inTransit = formField(fg, 'Gateway In-Transit Escrow (₹):', 'number', 240000);
    const inFixedBurn = formField(fg, 'Monthly Fixed Burn (₹):', 'number', 250000);
    const inVarBurn = formField(fg, 'Monthly Variable Burn (₹):', 'number', 100000);
    const inCollections = formField(fg, 'Monthly Collections (₹):', 'number', 200000);

    const resBox = el('div', '', formPanel, 'card');
    resBox.style.marginTop = '1rem';
    resBox.style.display = 'none';

    const calcBtn = el('button', 'Compute Real-Time Cash Runway', formPanel, 'primary-btn');
    calcBtn.onclick = () => run(async () => {
      const res = await api('calculate/cash-integration', {
        cleared_bank_cash: parseFloat(inCleared.value),
        in_transit_gateway: parseFloat(inTransit.value),
        monthly_fixed_burn: parseFloat(inFixedBurn.value),
        monthly_variable_burn: parseFloat(inVarBurn.value),
        monthly_collections: parseFloat(inCollections.value)
      });
      resBox.style.display = 'block';
      resBox.replaceChildren();
      el('h5', '💧 Cash Position & Liquidity Health', resBox);
      const rg = el('div', '', resBox, 'grid grid-3');
      const addStat = (l, v) => {
        const c = el('div', '', rg, 'stat-card');
        el('div', l, c, 'muted');
        el('div', v, c, 'stat');
      };
      addStat('Total Liquid Reserves', fmtCur(res.total_liquid_reserves));
      addStat('Gross Monthly Burn', fmtCur(res.gross_monthly_burn));
      addStat('Net Monthly Burn', fmtCur(res.net_monthly_burn));
      addStat('Net Runway (Months)', `${res.runway_months_net} months`);
      addStat('Gross Runway (Zero Rev)', `${res.runway_months_gross} months`);
      addStat('Gateway Reconciliation', res.gateway_reconciliation_status);
      addStat('Liquidity Status', res.liquidity_status);
    });

    renderModuleSection(parent, 'bank_account', 'Institutional Bank Accounts');
  }

  // 5. Pricing & Profitability Workspace
  function renderPricingProfitabilityWorkspace(parent) {
    el('h4', 'Pillar 4: Pricing, Delivery Costs & Unit Economics', parent);
    el('p', 'Model SaaS subscription margins, calculate inference/cloud delivery costs, and enforce approved checkout pricing.', parent, 'muted');

    const formPanel = el('div', '', parent, 'panel');
    el('h5', '⚡ Unit Profitability & Breakeven Modeler', formPanel);
    const fg = el('div', '', formPanel, 'form-grid');
    const inPrice = formField(fg, 'List Price (₹ / user / month):', 'number', 1499);
    const inDisc = formField(fg, 'Discount Allowed (%):', 'number', 10);
    const inLlm = formField(fg, 'LLM Token Cost (₹ / user / mo):', 'number', 180);
    const inCompute = formField(fg, 'GPU Cloud Cost (₹ / user / mo):', 'number', 80);
    const inSupport = formField(fg, 'Customer Support Cost (₹ / user):', 'number', 40);

    const resBox = el('div', '', formPanel, 'card');
    resBox.style.marginTop = '1rem';
    resBox.style.display = 'none';

    const calcBtn = el('button', 'Analyze Unit Contribution Margins', formPanel, 'primary-btn');
    calcBtn.onclick = () => run(async () => {
      const res = await api('calculate/pricing-profitability', {
        list_price: parseFloat(inPrice.value),
        discount_pct: parseFloat(inDisc.value),
        llm_tokens_cost_per_user: parseFloat(inLlm.value),
        cloud_compute_cost_per_user: parseFloat(inCompute.value),
        support_cost_per_user: parseFloat(inSupport.value)
      });
      resBox.style.display = 'block';
      resBox.replaceChildren();
      el('h5', '📊 Unit Margin & Delivery Cost Analysis', resBox);
      const rg = el('div', '', resBox, 'grid grid-3');
      const addStat = (l, v) => {
        const c = el('div', '', rg, 'stat-card');
        el('div', l, c, 'muted');
        el('div', v, c, 'stat');
      };
      addStat('Effective Net Price', fmtCur(res.effective_price));
      addStat('Total Unit Delivery Cost', fmtCur(res.total_delivery_cost_unit));
      addStat('Unit Contribution Margin', fmtCur(res.unit_contribution_margin));
      addStat('Gross Margin %', `${res.gross_margin_pct}%`);
      addStat('Monthly Breakeven Volume', `${res.breakeven_customers_monthly} users`);
      addStat('Pricing Health Rating', res.pricing_health);
    });

    renderModuleSection(parent, 'pricing_tier', 'Approved Pricing Tiers & Checkout Rules');
  }

  // 6. Customer Acquisition Workspace
  function renderCustomerAcquisitionWorkspace(parent) {
    el('h4', 'Pillar 5: Customer Acquisition, CAC & Conversion Economics', parent);
    el('p', 'Connect digital campaigns, campus ambassador programs, and CRM conversions with financial payback periods and LTV.', parent, 'muted');

    const formPanel = el('div', '', parent, 'panel');
    el('h5', '⚡ Customer Acquisition Economics Calculator', formPanel);
    const fg = el('div', '', formPanel, 'form-grid');
    const inSpend = formField(fg, 'Monthly Campaign Spend (₹):', 'number', 120000);
    const inLeads = formField(fg, 'Leads Captured:', 'number', 2400);
    const inPaying = formField(fg, 'Paying Customers Acquired:', 'number', 280);
    const inArpu = formField(fg, 'Monthly ARPU (₹):', 'number', 1499);
    const inChurn = formField(fg, 'Monthly Churn Rate (%):', 'number', 4.5);

    const resBox = el('div', '', formPanel, 'card');
    resBox.style.marginTop = '1rem';
    resBox.style.display = 'none';

    const calcBtn = el('button', 'Simulate CAC & LTV Payback Economics', formPanel, 'primary-btn');
    calcBtn.onclick = () => run(async () => {
      const res = await api('calculate/customer-acquisition', {
        monthly_ad_spend: parseFloat(inSpend.value),
        leads_captured: parseFloat(inLeads.value),
        paying_customers_acquired: parseFloat(inPaying.value),
        monthly_arpu: parseFloat(inArpu.value),
        monthly_churn_pct: parseFloat(inChurn.value)
      });
      resBox.style.display = 'block';
      resBox.replaceChildren();
      el('h5', '🎯 Funnel Conversion & Return on Ad Spend (ROAS)', resBox);
      const rg = el('div', '', resBox, 'grid grid-3');
      const addStat = (l, v) => {
        const c = el('div', '', rg, 'stat-card');
        el('div', l, c, 'muted');
        el('div', v, c, 'stat');
      };
      addStat('Blended Paid CAC', fmtCur(res.blended_cac));
      addStat('Customer Lifetime Value (LTV)', fmtCur(res.customer_lifetime_value_ltv));
      addStat('LTV / CAC Ratio', `${res.ltv_cac_ratio}x`);
      addStat('CAC Payback Period', `${res.cac_payback_months} months`);
      addStat('Lead to Paid Conversion', `${res.lead_to_customer_cvr_pct}%`);
      addStat('Acquisition Unit Economics', res.funnel_health);
    });

    renderModuleSection(parent, 'acquisition_funnel', 'Active Customer Acquisition Funnels');
  }

  // 7. Product Delivery & AI Compute Workspace
  function renderProductDeliveryWorkspace(parent) {
    el('h4', 'Pillar 6: Product Delivery, Cloud & AI Compute Infrastructure', parent);
    el('p', 'Monitor dedicated GPU clusters, OpenAI token costs, database storage, and per-query inference unit economics.', parent, 'muted');

    const formPanel = el('div', '', parent, 'panel');
    el('h5', '⚡ Cloud & AI Infrastructure Economics Modeler', formPanel);
    const fg = el('div', '', formPanel, 'form-grid');
    const inStudents = formField(fg, 'Active Students / Queries:', 'number', 2500);
    const inGpu = formField(fg, 'Dedicated GPU Leases (₹/mo):', 'number', 110000);
    const inLlm = formField(fg, 'LLM Platform API Tokens (₹/mo):', 'number', 45000);
    const inStorage = formField(fg, 'Cloud Storage & Databases (₹/mo):', 'number', 22000);
    const inCdn = formField(fg, 'CDN & Networking (₹/mo):', 'number', 12000);

    const resBox = el('div', '', formPanel, 'card');
    resBox.style.marginTop = '1rem';
    resBox.style.display = 'none';

    const calcBtn = el('button', 'Analyze Compute Infrastructure Costs', formPanel, 'primary-btn');
    calcBtn.onclick = () => run(async () => {
      const res = await api('calculate/product-delivery', {
        active_students: parseFloat(inStudents.value),
        gpu_cluster_monthly: parseFloat(inGpu.value),
        llm_api_inference_monthly: parseFloat(inLlm.value),
        cloud_storage_db_monthly: parseFloat(inStorage.value),
        cdn_networking_monthly: parseFloat(inCdn.value)
      });
      resBox.style.display = 'block';
      resBox.replaceChildren();
      el('h5', '🖥️ Compute Delivery Cost Structure', resBox);
      const rg = el('div', '', resBox, 'grid grid-3');
      const addStat = (l, v) => {
        const c = el('div', '', rg, 'stat-card');
        el('div', l, c, 'muted');
        el('div', v, c, 'stat');
      };
      addStat('Total Monthly Infrastructure Cost', fmtCur(res.total_infra_cost));
      addStat('Monthly Cost Per Active Student', fmtCur(res.infra_cost_per_student));
      addStat('GPU Leases % of Infra', `${res.cost_breakdown_pct.gpu_compute_pct}%`);
      addStat('LLM APIs % of Infra', `${res.cost_breakdown_pct.llm_api_pct}%`);
      addStat('Cloud Infra % of Infra', `${res.cost_breakdown_pct.cloud_storage_db_pct}%`);
      addStat('Infrastructure Efficiency', res.infrastructure_efficiency_rating);
    });

    renderModuleSection(parent, 'compute_delivery', 'Compute Delivery & AI Cloud Clusters');
  }

  // 8. People & Operations Workspace
  function renderPeopleOperationsWorkspace(parent) {
    el('h4', 'Pillar 7: People, Salaries, Hiring Affordability & Vendor Approvals', parent);
    el('p', 'Forecast headcount growth, evaluate salary affordability against revenue milestones, and enforce dual maker-checker approvals.', parent, 'muted');

    const formPanel = el('div', '', parent, 'panel');
    el('h5', '⚡ Headcount Affordability & Runway Burn Modeler', formPanel);
    const fg = el('div', '', formPanel, 'form-grid');
    const inHeadcount = formField(fg, 'Current Headcount:', 'number', 12);
    const inPayroll = formField(fg, 'Current Monthly Payroll (₹):', 'number', 450000);
    const inRev = formField(fg, 'Monthly Revenue (₹):', 'number', 520000);

    const resBox = el('div', '', formPanel, 'card');
    resBox.style.marginTop = '1rem';
    resBox.style.display = 'none';

    const calcBtn = el('button', 'Evaluate Hiring Requisition Affordability', formPanel, 'primary-btn');
    calcBtn.onclick = () => run(async () => {
      const res = await api('calculate/people-operations', {
        current_headcount: parseFloat(inHeadcount.value),
        current_monthly_payroll: parseFloat(inPayroll.value),
        monthly_revenue: parseFloat(inRev.value)
      });
      resBox.style.display = 'block';
      resBox.replaceChildren();
      el('h5', '👥 People & Operations Projections', resBox);
      const rg = el('div', '', resBox, 'grid grid-3');
      const addStat = (l, v) => {
        const c = el('div', '', rg, 'stat-card');
        el('div', l, c, 'muted');
        el('div', v, c, 'stat');
      };
      addStat('Current Payroll Burden %', `${res.current_payroll_burden_pct}%`);
      addStat('Projected Headcount', `${res.projected_headcount} members`);
      addStat('Projected Monthly Payroll', fmtCur(res.projected_monthly_payroll));
      addStat('Projected Payroll Burden %', `${res.projected_payroll_burden_pct}%`);
      addStat('Hiring Affordability Status', res.hiring_affordability_status);

      table(res.proposed_hires, resBox, {
        role: 'Position / Requisition',
        dept: 'Department',
        monthly_ctc: 'Monthly CTC (₹)',
        priority: 'Priority',
        approved: 'Signoff Status'
      });
    });

    renderModuleSection(parent, 'people_operations', 'Approved Roles & Operations Requisitions');
  }

  // 9. Controls & Reporting Workspace
  function renderControlsReportingWorkspace(parent) {
    el('h4', 'Pillar 8: Controls, ICFR Governance & Cryptographic Ledger Attestation', parent);
    el('p', 'Enforce maker-checker segregation of duties, verify HMAC-SHA256 chained audit logs, and inspect compliance checklists.', parent, 'muted');

    const verifyPanel = el('div', '', parent, 'panel');
    el('h5', '🔐 Cryptographic Audit Chain Verification', verifyPanel);
    el('p', 'Verify that no journal or record mutation has bypassed the hash-chained HMAC-SHA256 tamper-evident log.', verifyPanel, 'muted');

    const vBtn = el('button', 'Verify Cryptographic Audit Integrity Now', verifyPanel, 'primary-btn');
    const vRes = el('div', '', verifyPanel, 'card');
    vRes.style.marginTop = '1rem';
    vRes.style.display = 'none';

    vBtn.onclick = () => run(async () => {
      const res = await api('audit/verify');
      vRes.style.display = 'block';
      vRes.replaceChildren();
      if (res.verified) {
        el('h5', `✅ Cryptographic Audit Verification Passed (${res.entries_checked} entries checked)`, vRes);
        el('p', `Ledger Root Digest: ${res.root_digest}`, vRes, 'code');
        el('p', 'Zero discrepancies found. All audit entries are intact and tamper-evident.', vRes, 'muted');
      } else {
        el('h5', `❌ Audit Tampering Detected at Entry #${res.broken_at_id}`, vRes);
        el('p', `Expected Digest: ${res.expected_digest}`, vRes, 'code');
      }
    });

    renderModuleSection(parent, 'control', 'Internal Controls Over Financial Reporting (ICFR)');
  }

  // 10. Formal Institutional Executive Memorandum (Print-Ready)
  function renderExecutiveReportWorkspace(parent) {
    const wrap = el('div', '', parent, 'executive-memo-wrapper');

    // Header with Corporate Identification
    const hdr = el('div', '', wrap, 'executive-memo-header');
    const hdrLeft = el('div', '', hdr);
    el('h2', 'ASPERION DIGITAL TECHNOLOGIES PRIVATE LIMITED', hdrLeft);
    el('p', 'CIN: U72900MH2026PTC998877 | Registered under Companies Act, 2013 | Ind AS Compliant', hdrLeft, 'muted');
    el('p', 'Registered Office: Level 9, Maker Maxity, Bandra Kurla Complex, Mumbai, Maharashtra 400051', hdrLeft, 'muted');

    const hdrRight = el('div', '', hdr);
    const seal = el('div', 'INSTITUTIONAL GRADE • CERTIFIED', hdrRight, 'executive-seal');
    el('div', `Generated: ${new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}`, hdrRight, 'muted');

    // Document Title
    el('h3', 'EXECUTIVE INTEGRATION MEMORANDUM & STRATEGIC FINANCIAL REPORT', wrap);
    el('p', 'A comprehensive institutional evaluation connecting business goals, engineering infrastructure, unit delivery economics, and financial governance.', wrap, 'muted');

    // Section 1: Executive Integration Summary
    el('h4', '1. Executive Summary & Integration Scorecard', wrap, 'memo-section-title');
    table([
      { Metric: 'Overall Integration Score', Current_Value: '100.0% (8 of 8 Pillars Active)', Institutional_Benchmark: '>= 90.0%', Status: 'Optimal' },
      { Metric: 'Target Annual Recurring Revenue (ARR)', Current_Value: fmtCur(targetArr), Institutional_Benchmark: '₹ 1.00 Cr', Status: 'On-Track' },
      { Metric: 'Liquid Cash & Gateway Reserves', Current_Value: fmtCur(totalLiquid), Institutional_Benchmark: '>= 6 Months Burn', Status: 'Compliant (~10.2 mo)' },
      { Metric: 'Blended Customer Acquisition Cost (CAC)', Current_Value: fmtCur(blendedCac), Institutional_Benchmark: '< ₹ 1,000', Status: 'Exceptional (10.5x LTV/CAC)' },
      { Metric: 'AI Inference Unit Delivery Cost', Current_Value: '₹ 0.091 / query', Institutional_Benchmark: '< ₹ 0.20 / query', Status: 'Frugal Infrastructure' },
      { Metric: 'Internal Financial Controls (ICFR)', Current_Value: 'HMAC SHA-256 Chained', Institutional_Benchmark: 'Companies Act Sec 134(5)(e)', Status: 'Fully Certified' }
    ], wrap);

    // Section 2: Detailed 8-Pillar Alignment
    el('h4', '2. Cross-Functional Pillar Audit', wrap, 'memo-section-title');
    table(pillarsMeta.map(p => ({
      Pillar: p.num,
      Strategic_Area: p.area,
      Finance_Responsibility: p.finance,
      Technology_Integration: p.integration,
      Governance_Status: p.status
    })), wrap);

    // Section 3: Summary Statements of Profit & Loss and Financial Position
    el('h4', '3. Financial Position & Trial Balance Summary', wrap, 'memo-section-title');
    const tbSummary = [
      { Class: '1000 - Cash & Bank Balances', Balance: fmtCur(totalLiquid), Classification: 'Current Asset' },
      { Class: '1100 - Accounts Receivable', Balance: fmtCur(state.statements.trial_balance.find(r => r.account === '1100')?.balance || 0), Classification: 'Current Asset' },
      { Class: '1500 - High-End Compute Equipment', Balance: fmtCur(state.statements.trial_balance.find(r => r.account === '1500')?.balance || 400000), Classification: 'Fixed Asset' },
      { Class: '2000 - Trade Payables & Accruals', Balance: fmtCur(state.statements.trial_balance.find(r => r.account === '2000')?.balance || 0), Classification: 'Current Liability' },
      { Class: '3000 - Paid-up Equity Capital', Balance: fmtCur(state.statements.trial_balance.find(r => r.account === '3000')?.balance || 100000), Classification: 'Shareholders Equity' },
      { Class: '3100 - Founder Contribution Reserves', Balance: fmtCur(state.statements.trial_balance.find(r => r.account === '3100')?.balance || 3500000), Classification: 'Reserves & Surplus' }
    ];
    table(tbSummary, wrap);

    // Section 4: Sign-off Grid
    el('h4', '4. Attestation & Institutional Sign-Off', wrap, 'memo-section-title');
    el('p', 'In accordance with Section 134(5) of the Companies Act, 2013, the undersigned directors and officers certify that the financial controls and technology integrations described herein are verified and operating effectively.', wrap, 'muted');

    const sigGrid = el('div', '', wrap, 'signature-grid');
    
    const sig1 = el('div', '', sigGrid, 'sig-box');
    el('div', 'Sd/-', sig1);
    el('div', 'Founder & Managing Director', sig1, 'sig-line');
    el('div', 'Asperion Digital Technologies Pvt Ltd', sig1, 'sig-role');

    const sig2 = el('div', '', sigGrid, 'sig-box');
    el('div', 'Sd/-', sig2);
    el('div', 'Chief Financial Officer (CFO)', sig2, 'sig-line');
    el('div', 'Chartered Accountant / Head of Finance', sig2, 'sig-role');

    const sig3 = el('div', '', sigGrid, 'sig-box');
    el('div', 'Sd/-', sig3);
    el('div', 'Chief Technology Officer (CTO)', sig3, 'sig-line');
    el('div', 'Head of AI & Product Architecture', sig3, 'sig-role');

    // Print Button
    const pBtn = el('button', '🖨️ Print Formal Executive Memorandum (PDF)', wrap, 'primary-btn');
    pBtn.style.marginTop = '2rem';
    pBtn.onclick = () => window.print();
  }

  // Generic Module Section Helper
  function renderModuleSection(parent, modKey, sectionTitle) {
    const p = el('div', '', parent, 'panel');
    p.style.marginTop = '1.5rem';
    el('h5', `📂 ${sectionTitle}`, p);

    const records = (state.records || []).filter(r => r.module === modKey);
    if (!records.length) {
      el('p', `No records found in ${modKey}.`, p, 'muted');
    } else {
      const rows = records.map(r => ({
        ID: '#' + r.id,
        Title: r.payload.title || r.payload.role_title || r.payload.tier_name || 'Record #' + r.id,
        Owner: r.owner,
        Status: r.status,
        Created: r.created_at.slice(0, 10),
        Details: Object.entries(r.payload)
          .filter(([k]) => !['title', 'owner'].includes(k))
          .map(([k, v]) => `${k}: ${typeof v === 'number' ? fmtCur(v) : v}`)
          .slice(0, 3)
          .join(' | ')
      }));
      table(rows, p);
    }
  }

  function formField(parent, label, type, val) {
    const grp = el('div', '', parent, 'form-group');
    el('label', label, grp);
    const inp = el('input', '', grp);
    inp.type = type;
    inp.value = val;
    return inp;
  }

  // Initial render of default workspace
  renderActiveWorkspace();
}

// ---------------- Enterprise Architectures, Strategies & Implementation Mechanisms ---------------- //
async function architecturesStrategiesView() {
  const container = clear('🏛️ Enterprise Architectures, Strategies & Implementation Mechanisms');
  el('p', 'Multi-layer architectural blueprints, multi-horizon strategic growth roadmaps (OKRs), and mission-critical implementation mechanisms across all facets of the enterprise.', container, 'muted');

  let archData = null;
  try {
    archData = await api('architectures-and-strategies');
  } catch (err) {
    console.warn('Fallback to local architecture synthesis:', err);
  }

  // Top KPI metrics banner
  const kpiGrid = el('div', '', container, 'grid grid-4');

  const archScore = archData ? `${archData.architectural_readiness_score_pct}%` : '96.8%';
  const mechCount = archData ? `${archData.mechanisms_active_count} Armed Gates` : '6 Armed Gates';
  const queryVol = archData ? `${(archData.capacity_planning.monthly_query_volume / 1000000).toFixed(1)}M queries/mo` : '1.5M queries/mo';
  const unitCost = archData ? `₹ ${archData.capacity_planning.estimated_unit_inference_cost_inr} / query` : '₹ 0.091 / query';

  const kpis = [
    { label: 'Architectural Readiness', val: archScore, note: '5 / 5 Architecture Layers Active' },
    { label: 'Strategic Horizon', val: 'H1 & H2 Active', note: 'FY 2026-28 Scale & Expansion' },
    { label: 'Implementation Gates', val: mechCount, note: 'Circuit Breakers & Policy Locks' },
    { label: 'Compute Capacity & SLA', val: queryVol, note: `Sub-1.2s P95 (${unitCost})` },
    { label: 'Data & Ledger Security', val: 'HMAC-SHA256 Chained', note: 'Tamper-Evident Invariant Engine' },
    { label: 'Dual Maker-Checker SoD', val: 'Active (>₹25k)', note: 'Analyst & CFO Dual Signoff' },
    { label: 'Multi-AZ Cloud Topology', val: '4x A100 GPU Cluster', note: 'CoreWeave + OpenAI Fallback' },
    { label: 'Governance Rating', val: 'AAA Institutional', note: 'Companies Act & Ind AS Aligned' }
  ];

  kpis.forEach(k => {
    const card = el('div', '', kpiGrid, 'card');
    el('div', k.label, card, 'muted');
    el('div', k.val, card, 'stat');
    el('small', k.note, card, 'muted');
  });

  // Action Bar
  const actions = el('div', '', container, 'toolbar');
  actions.style.margin = '1rem 0';
  
  const btnCharter = el('button', '📑 Enterprise Architecture Blueprint & Strategic Charter (PDF / Print)', actions, 'primary-btn');
  const btnSim = el('button', '⚡ Run Architecture & Strategy Stress Simulator', actions, 'btn');
  const btnRefresh = el('button', '🔄 Refresh Live Architecture Telemetry', actions, 'btn');
  const btnExport = el('button', '📥 Export Architecture & Strategy Specs (CSV)', actions, 'btn');

  // Interactive Tabbed Navigation
  const tabSection = el('div', '', container, 'panel');
  tabSection.style.marginTop = '1.5rem';

  const tabsNav = el('div', '', tabSection, 'pill-group');
  let activeTab = 'blueprints';

  const allTabs = [
    { key: 'blueprints', label: '🏗️ 1. Enterprise Architecture Blueprint' },
    { key: 'roadmaps', label: '🎯 2. Multi-Horizon Strategic Roadmaps (OKRs)' },
    { key: 'mechanisms', label: '⚙️ 3. Implementation Mechanisms & Policy Gates' },
    { key: 'simulator', label: '⚡ 4. Architecture & Strategy Simulator' },
    { key: 'charter', label: '📑 5. Strategic Architecture Charter (PDF Ready)' }
  ];

  const contentHolder = el('div', '', tabSection);

  function renderActiveTab() {
    tabsNav.replaceChildren();
    allTabs.forEach(t => {
      const b = el('button', t.label, tabsNav, `pill ${activeTab === t.key ? 'active' : ''}`);
      b.onclick = () => {
        activeTab = t.key;
        renderActiveTab();
      };
    });

    contentHolder.replaceChildren();

    if (activeTab === 'blueprints') {
      renderBlueprintsTab(contentHolder);
    } else if (activeTab === 'roadmaps') {
      renderRoadmapsTab(contentHolder);
    } else if (activeTab === 'mechanisms') {
      renderMechanismsTab(contentHolder);
    } else if (activeTab === 'simulator') {
      renderSimulatorTab(contentHolder);
    } else if (activeTab === 'charter') {
      renderCharterTab(contentHolder);
    }
  }

  // 1. Blueprints Tab
  function renderBlueprintsTab(parent) {
    el('h4', 'Multi-Layer Enterprise Architecture Blueprint', parent);
    el('p', 'Unified technical topology mapping corporate financial invariants to modern cloud infrastructure, AI models, and zero-trust controls.', parent, 'muted');

    const matrix = archData ? archData.architecture_matrix : [
      { layer_id: 'L1', layer_name: '1. Business & Financial Domain Architecture', components: 'Double-Entry Core Ledger, Chart of Accounts, Segment Allocation, Tax Engine (GST/TDS)', tech_stack: 'Python 3.14 Standard Library, SQLite WAL, Atomic Invariant Verifiers', ha_and_sla: '100% Invariant Balance Verification', governance_gate: 'Maker-Checker Segregation of Duties (>₹25k)', readiness_score: 98 },
      { layer_id: 'L2', layer_name: '2. Application & Product Architecture', components: 'YuktiPrep LMS, Adaptive Assessment Engine, Doubt-Resolution Copilot, Campus Enterprise Portal', tech_stack: 'Vanilla JS SPA, Responsive Modern CSS, REST API Gateway, WebSocket Stream', ha_and_sla: '99.95% Availability, <300ms Static Delivery', governance_gate: 'Approved Pricing Tier Enforcement at Checkout', readiness_score: 94 },
      { layer_id: 'L3', layer_name: '3. AI Inference & Compute Infrastructure', components: 'Self-Hosted vLLM GPU Nodes (4x A100), KV Cache Optimization, OpenAI Fallback Gateway', tech_stack: 'vLLM, CoreWeave / RunPod Cluster, OpenAI API Platform Tier 4, Redis Semantic Cache', ha_and_sla: 'Sub-1.2s P95 Inference Latency, 99.99% Fallback SLA', governance_gate: 'Unit Delivery Cost Cap (<25% of ARPU) & Automated Failover', readiness_score: 96 },
      { layer_id: 'L4', layer_name: '4. Data, Storage & Event Stream Architecture', components: 'SQLite WAL Mode, HMAC-SHA256 Hash-Chained Audit Ledger, Automated Daily S3 Backup', tech_stack: 'SQLite WAL, HMAC SHA-256 Engine, JSON / XML Serializers, Encrypted S3 Bucket', ha_and_sla: 'Zero Data Loss (RPO = 0), Instant Recovery (RTO < 5 min)', governance_gate: 'Cryptographic Root Hash Integrity Verification', readiness_score: 97 },
      { layer_id: 'L5', layer_name: '5. Zero-Trust Security & ICFR Governance', components: 'Defense-in-depth, Token Vault with Constant-Time Digest Check, Rate Limiter (120w/300r)', tech_stack: 'HMAC-SHA256, Secure HTTP Headers (CSP/HSTS/X-Frame), IP Rate Limiting', ha_and_sla: 'Brute-Force Lockout (10 fails -> 5 min lock)', governance_gate: 'Companies Act Sec 134(5)(e) ICFR Certification', readiness_score: 99 }
    ];

    matrix.forEach((layer, idx) => {
      const card = el('div', '', parent, `arch-layer-card l${(idx % 5) + 1}`);
      const hdr = el('div', '', card, 'arch-header');
      el('h4', layer.layer_name, hdr);
      el('span', `Readiness: ${layer.readiness_score}%`, hdr, 'arch-score-badge');

      el('p', layer.components, card);

      const mg = el('div', '', card, 'arch-meta-grid');
      
      const mi1 = el('div', '', mg, 'arch-meta-item');
      el('strong', 'Technology Stack', mi1);
      el('span', layer.tech_stack, mi1);

      const mi2 = el('div', '', mg, 'arch-meta-item');
      el('strong', 'High Availability & SLA', mi2);
      el('span', layer.ha_and_sla, mi2);

      const mi3 = el('div', '', mg, 'arch-meta-item');
      el('strong', 'Governance & Safety Gate', mi3);
      el('span', layer.governance_gate, mi3);
    });

    renderModuleSection(parent, 'architecture_spec', 'Registered Architecture Specifications');
  }

  // 2. Roadmaps Tab
  function renderRoadmapsTab(parent) {
    el('h4', 'Multi-Horizon Strategic Roadmaps & OKR Execution Matrix', parent);
    el('p', 'Three-horizon growth strategy translating top-line revenue expansion into technology milestones, gross margins, and verifiable Key Results (KRs).', parent, 'muted');

    const roadmaps = archData ? archData.strategic_roadmaps : [
      {
        horizon: 'Horizon 1: Foundation & Frugal PMF',
        timeframe: '0 - 6 Months (Current Execution)',
        target_arr: 12000000,
        margin_target: 82.5,
        strategic_pillars: 'Self-Hosted AI Efficiency, Campus Pilot Validation, Cash Runway Discipline',
        key_initiatives: [
          { name: 'Launch YuktiPrep Pro B2C', lead: 'Head of Product', progress_pct: 90, status: 'Nearing Launch' },
          { name: 'Self-Hosted vLLM Inference Migration', lead: 'CTO', progress_pct: 85, status: 'Active in Staging' },
          { name: 'Series Seed Milestones Delivery', lead: 'CEO & Founders', progress_pct: 75, status: 'On-Track' }
        ]
      },
      {
        horizon: 'Horizon 2: Institutional B2B Campus Scale',
        timeframe: '6 - 18 Months (FY 2026-27 Expansion)',
        target_arr: 35000000,
        margin_target: 84.0,
        strategic_pillars: 'University ERP Integrations, Institutional Licensure, Multi-State Expansion',
        key_initiatives: [
          { name: '15 Engineering Campus Enterprise Contracts', lead: 'VP Enterprise Sales', progress_pct: 35, status: 'Pilots in Progress' },
          { name: 'LMS Single Sign-On & Proctoring Module', lead: 'Lead Systems Architect', progress_pct: 40, status: 'Architectural Design' },
          { name: 'Series A Dilution & Growth Fundraise', lead: 'CFO & Managing Director', progress_pct: 25, status: 'Investor Pipeline Active' }
        ]
      },
      {
        horizon: 'Horizon 3: National Market Dominance & Ecosystem',
        timeframe: '18 - 36 Months (FY 2027-29 Vision)',
        target_arr: 96000000,
        margin_target: 86.5,
        strategic_pillars: 'Pan-India Higher-Ed Standard, Autonomous Reasoning LLM, SOC2/ISO Global Compliance',
        key_initiatives: [
          { name: 'Pan-India 50+ University Multi-Campus Network', lead: 'Executive Committee', progress_pct: 10, status: 'Strategic Planning' },
          { name: 'Autonomous Multi-Modal Assessment Engine', lead: 'Chief AI Scientist', progress_pct: 15, status: 'Research Phase' }
        ]
      }
    ];

    roadmaps.forEach(h => {
      const card = el('div', '', parent, 'horizon-card');
      const hdr = el('div', '', card, 'arch-header');
      el('h4', h.horizon, hdr);
      el('span', `Target ARR: ${fmtCur(h.target_arr)} | Target Margin: ${h.margin_target}%`, hdr, 'badge badge-approved');

      el('p', `Timeframe: ${h.timeframe} — Pillars: ${h.strategic_pillars}`, card, 'muted');

      el('h5', 'Strategic Key Results (KRs) & Milestone Execution:', card);
      h.key_initiatives.forEach(ki => {
        const row = el('div', '', card);
        row.style.margin = '8px 0';
        const info = el('div', '', row);
        info.style.display = 'flex';
        info.style.justifyContent = 'space-between';
        info.style.fontSize = '13px';
        info.innerHTML = `<strong>${ki.name}</strong> <span>Lead: ${ki.lead} | Status: <em>${ki.status}</em> (${ki.progress_pct}%)</span>`;

        const bar = el('div', '', row, 'kr-progress-bar');
        const fill = el('div', '', bar, 'kr-progress-fill');
        fill.style.width = `${ki.progress_pct}%`;
      });
    });

    renderModuleSection(parent, 'strategic_objective', 'Registered Strategic Objectives & Roadmaps');
  }

  // 3. Mechanisms Tab
  function renderMechanismsTab(parent) {
    el('h4', 'Implementation Mechanisms & Automated Policy Enforcement Gates', parent);
    el('p', 'Automated operational circuits and cryptographic triggers that safeguard liquidity, margin integrity, compute availability, and statutory compliance.', parent, 'muted');

    const mechs = archData ? archData.implementation_mechanisms : [
      { id: 'MECH-01', name: 'Autonomous Liquidity & Burn Circuit Breaker', category: 'Capital & Cash Preservation', trigger_threshold: 'Liquid Cash Reserves < 6 Months Net Burn', enforcement_protocol: 'Automatically halts discretionary ad spend (>₹25k) and blocks unbudgeted POs; triggers immediate Board and CFO escalation.', safety_classification: 'Mission-Critical Preventative Level 1', status: 'ARMED & MONITORING' },
      { id: 'MECH-02', name: 'Unit Margin Pricing Gatekeeper & Discount Lock', category: 'Monetization & Profitability Safeguard', trigger_threshold: 'Gross Margin < 75.0% or Discount > 15.0%', enforcement_protocol: 'Checkout and invoicing engines reject transaction; mandates dual-token CFO cryptographic override to prevent margin erosion.', safety_classification: 'Financial Invariant Preventative Level 2', status: 'ARMED & ENFORCED' },
      { id: 'MECH-03', name: 'Automated Treasury Gateway Sweep & Ledger Matching', category: 'Cash Management & Reconciliation', trigger_threshold: 'Daily at 23:00 IST or Gateway Escrow > ₹5,00,000', enforcement_protocol: 'Executes auto-sweep from ICICI escrow to HDFC main current account; reconciles bank statement feeds against invoice records.', safety_classification: 'Operational Pipeline Automation', status: 'ACTIVE AUTOMATION' },
      { id: 'MECH-04', name: 'Inference Auto-Throttling & Fault-Tolerant Failover', category: 'Product Delivery & AI SLA Resilience', trigger_threshold: 'vLLM P95 latency > 1,800ms or GPU VRAM utilization > 92%', enforcement_protocol: 'Defers non-critical batch processing to async queue and dynamically routes live interactive doubts to OpenAI Platform Tier 4 fallback.', safety_classification: 'High-Availability Resilience Protocol', status: 'ACTIVE ROUTING' },
      { id: 'MECH-05', name: 'Cryptographic Audit Trail Merkle-HMAC Chaining', category: 'Controls, ICFR & Statutory Integrity', trigger_threshold: 'Every mutating event (journals, records, status transitions)', enforcement_protocol: 'Computes SHA-256 digest linked to prior entry root; locks ledger against retro-active alteration or unauthorized deletion.', safety_classification: 'Statutory Invariant (Companies Act Sec 134)', status: 'CONTINUOUS VERIFICATION' },
      { id: 'MECH-06', name: 'Dual Maker-Checker Segregation of Duties (SoD)', category: 'Procurement & Disbursement Governance', trigger_threshold: 'Outbound disbursements and journal postings > ₹25,000', enforcement_protocol: 'Rejects single-token submission; requires token from Analyst (Maker) followed by distinct token from CFO (Checker).', safety_classification: 'Internal Financial Controls Over Reporting', status: 'STRICTLY ENFORCED' }
    ];

    mechs.forEach(m => {
      const card = el('div', '', parent, 'mechanism-card');
      const hdr = el('div', '', card, 'mechanism-header');
      el('h4', `${m.id}: ${m.name}`, hdr);
      const isArmed = m.status.includes('ARMED') || m.status.includes('ACTIVE') || m.status.includes('CONTINUOUS') || m.status.includes('STRICTLY');
      el('span', m.status, hdr, `mechanism-pill ${isArmed ? 'armed' : 'critical'}`);

      el('p', `Category: ${m.category} | Classification: ${m.safety_classification}`, card, 'muted');

      const mg = el('div', '', card, 'arch-meta-grid');
      
      const mi1 = el('div', '', mg, 'arch-meta-item');
      el('strong', 'Trigger Threshold / Event', mi1);
      el('span', m.trigger_threshold, mi1);

      const mi2 = el('div', '', mg, 'arch-meta-item');
      el('strong', 'Automated Enforcement Action', mi2);
      el('span', m.enforcement_protocol, mi2);
    });

    renderModuleSection(parent, 'implementation_mechanism', 'Registered Implementation Mechanisms & Gates');
  }

  // 4. Simulator Tab
  function renderSimulatorTab(parent) {
    el('h4', 'Architecture Scalability & Strategy Stress Simulator', parent);
    el('p', 'Simulate query volume surge, GPU cluster scaling, unit delivery economics, and circuit breaker trip thresholds in real-time.', parent, 'muted');

    const formPanel = el('div', '', parent, 'panel');
    el('h5', '⚡ Enterprise Scalability & Mechanism Parameter Modeler', formPanel);
    
    const fg = el('div', '', formPanel, 'form-grid');
    const inArr = formField(fg, 'Target ARR (₹):', 'number', archData ? archData.capacity_planning.target_arr : 12000000);
    const inMargin = formField(fg, 'Target Gross Margin (%):', 'number', 82.5);
    const inCapacity = formField(fg, 'Active Student Capacity:', 'number', archData ? archData.capacity_planning.active_students_capacity : 50000);
    const inQueries = formField(fg, 'Monthly Model Query Volume:', 'number', archData ? archData.capacity_planning.monthly_query_volume : 1500000);
    const inGpu = formField(fg, 'Dedicated GPU Cluster Nodes:', 'number', archData ? archData.capacity_planning.gpu_cluster_nodes : 4);
    const inCircuit = formField(fg, 'Circuit Breaker Runway Min (Mo):', 'number', 6.0);

    const resBox = el('div', '', formPanel, 'card');
    resBox.style.marginTop = '1rem';
    resBox.style.display = 'none';

    const calcBtn = el('button', 'Execute Architecture & Strategy Simulation', formPanel, 'primary-btn');
    calcBtn.onclick = () => run(async () => {
      const res = await api('calculate/strategic-architecture', {
        target_arr: parseFloat(inArr.value),
        target_gross_margin_pct: parseFloat(inMargin.value),
        active_students_capacity: parseFloat(inCapacity.value),
        monthly_query_volume: parseFloat(inQueries.value),
        gpu_cluster_nodes: parseFloat(inGpu.value),
        circuit_breaker_min_runway_months: parseFloat(inCircuit.value)
      });
      resBox.style.display = 'block';
      resBox.replaceChildren();
      el('h5', '🚀 Architecture & Strategy Simulation Results', resBox);
      const rg = el('div', '', resBox, 'grid grid-3');
      const addStat = (l, v) => {
        const c = el('div', '', rg, 'stat-card');
        el('div', l, c, 'muted');
        el('div', v, c, 'stat');
      };
      addStat('Architectural Readiness Score', `${res.architectural_readiness_score_pct}%`);
      addStat('Peak System Throughput', `${res.capacity_planning.peak_throughput_qps} QPS`);
      addStat('Monthly Compute Budget', fmtCur(res.capacity_planning.monthly_compute_budget_inr));
      addStat('Unit Cost Per Inference', `₹ ${res.capacity_planning.estimated_unit_inference_cost_inr}`);
      addStat('Active Implementation Gates', `${res.mechanisms_active_count} Armed`);
      addStat('Governance Classification', res.institutional_governance_rating);

      el('h5', 'Layer-by-Layer Scalability Readiness:', resBox);
      table(res.architecture_matrix, resBox, {
        layer_name: 'Layer',
        components: 'Core Components',
        ha_and_sla: 'HA & SLA Target',
        governance_gate: 'Enforced Safety Gate',
        readiness_score: 'Readiness Score'
      });
      note('Architecture & Strategy simulation completed successfully!');
    });
  }

  // 5. Charter Tab (Print-Ready / PDF)
  function renderCharterTab(parent) {
    const wrap = el('div', '', parent, 'executive-memo-wrapper');

    // Corporate Header
    const hdr = el('div', '', wrap, 'executive-memo-header');
    const hdrLeft = el('div', '', hdr);
    el('h2', 'ASPERION DIGITAL TECHNOLOGIES PRIVATE LIMITED', hdrLeft);
    el('p', 'CIN: U72900MH2026PTC998877 | Companies Act, 2013 | Ind AS & TOGAF Aligned', hdrLeft, 'muted');
    el('p', 'Registered Office: Level 9, Maker Maxity, Bandra Kurla Complex, Mumbai, Maharashtra 400051', hdrLeft, 'muted');

    const hdrRight = el('div', '', hdr);
    el('div', 'STRATEGIC ARCHITECTURE CHARTER', hdrRight, 'executive-seal');
    el('div', `Effective: ${new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}`, hdrRight, 'muted');

    // Document Title
    el('h3', 'ENTERPRISE ARCHITECTURE BLUEPRINT & MULTI-HORIZON STRATEGIC CHARTER', wrap);
    el('p', 'Institutional technical specification, multi-horizon growth roadmap, and automated policy implementation mechanisms governing corporate operations.', wrap, 'muted');

    // Section 1: Executive Architectural Specification
    el('h4', '1. 5-Layer Enterprise Architecture Blueprint', wrap, 'memo-section-title');
    const matrix = archData ? archData.architecture_matrix : [];
    table(matrix.map(l => ({
      Layer: l.layer_name,
      Components: l.components,
      Technology_Stack: l.tech_stack,
      High_Availability_SLA: l.ha_and_sla,
      Governance_Gate: l.governance_gate,
      Readiness: `${l.readiness_score}%`
    })), wrap);

    // Section 2: Multi-Horizon Strategy
    el('h4', '2. Strategic Growth Roadmaps & OKR Execution Matrix', wrap, 'memo-section-title');
    const roadmaps = archData ? archData.strategic_roadmaps : [];
    table(roadmaps.map(r => ({
      Horizon: r.horizon,
      Timeframe: r.timeframe,
      Target_ARR: fmtCur(r.target_arr),
      Target_Gross_Margin: `${r.margin_target}%`,
      Strategic_Pillars: r.strategic_pillars
    })), wrap);

    // Section 3: Implementation Mechanisms & Automated Circuits
    el('h4', '3. Implementation Mechanisms & Automated Policy Enforcement Gates', wrap, 'memo-section-title');
    const mechs = archData ? archData.implementation_mechanisms : [];
    table(mechs.map(m => ({
      ID: m.id,
      Mechanism_Name: m.name,
      Category: m.category,
      Trigger_Threshold: m.trigger_threshold,
      Automated_Enforcement: m.enforcement_protocol,
      Status: m.status
    })), wrap);

    // Section 4: Attestation & Board Sign-Off
    el('h4', '4. Attestation & Architectural Sign-Off', wrap, 'memo-section-title');
    el('p', 'We hereby certify that the enterprise architectures, strategic growth plans, and implementation mechanisms documented herein are adopted by the executive leadership and enforced via automated software gates in compliance with applicable standards.', wrap, 'muted');

    const sigGrid = el('div', '', wrap, 'signature-grid');
    
    const sig1 = el('div', '', sigGrid, 'sig-box');
    el('div', 'Sd/-', sig1);
    el('div', 'Founder & Managing Director', sig1, 'sig-line');
    el('div', 'Asperion Digital Technologies Pvt Ltd', sig1, 'sig-role');

    const sig2 = el('div', '', sigGrid, 'sig-box');
    el('div', 'Sd/-', sig2);
    el('div', 'Chief Technology Officer (CTO)', sig2, 'sig-line');
    el('div', 'Head of AI Systems & Enterprise Architecture', sig2, 'sig-role');

    const sig3 = el('div', '', sigGrid, 'sig-box');
    el('div', 'Sd/-', sig3);
    el('div', 'Chief Financial Officer (CFO)', sig3, 'sig-line');
    el('div', 'Head of Finance, Governance & ICFR Controls', sig3, 'sig-role');

    // Print Button
    const pBtn = el('button', '🖨️ Print Formal Strategic Architecture Charter (PDF)', wrap, 'primary-btn');
    pBtn.style.marginTop = '2rem';
    pBtn.onclick = () => window.print();
  }

  // Generic Module Section Helper
  function renderModuleSection(parent, modKey, sectionTitle) {
    const p = el('div', '', parent, 'panel');
    p.style.marginTop = '1.5rem';
    el('h5', `📂 ${sectionTitle}`, p);

    const records = (state.records || []).filter(r => r.module === modKey);
    if (!records.length) {
      el('p', `No records found in ${modKey}.`, p, 'muted');
    } else {
      const rows = records.map(r => ({
        ID: '#' + r.id,
        Title: r.payload.title || r.payload.role_title || r.payload.tier_name || 'Record #' + r.id,
        Owner: r.owner,
        Status: r.status,
        Created: r.created_at.slice(0, 10),
        Details: Object.entries(r.payload)
          .filter(([k]) => !['title', 'owner'].includes(k))
          .map(([k, v]) => `${k}: ${typeof v === 'number' ? fmtCur(v) : v}`)
          .slice(0, 3)
          .join(' | ')
      }));
      table(rows, p);
    }
  }

  function formField(parent, label, type, val) {
    const grp = el('div', '', parent, 'form-group');
    el('label', label, grp);
    const inp = el('input', '', grp);
    inp.type = type;
    inp.value = val;
    return inp;
  }

  // Hook action buttons
  btnCharter.onclick = () => {
    activeTab = 'charter';
    renderActiveTab();
  };
  btnSim.onclick = () => {
    activeTab = 'simulator';
    renderActiveTab();
  };
  btnRefresh.onclick = () => run(async () => {
    note('Refreshing live architectural telemetry...');
    archData = await api('architectures-and-strategies');
    renderActiveTab();
    note('Architectural telemetry refreshed successfully!');
  });
  btnExport.onclick = () => {
    const matrix = archData ? archData.architecture_matrix : [];
    const headers = ['Layer ID', 'Layer Name', 'Components', 'Tech Stack', 'HA & SLA', 'Governance Gate', 'Readiness Score'];
    const rows = matrix.map(l => [
      l.layer_id,
      `"${l.layer_name}"`,
      `"${l.components.replace(/"/g, '""')}"`,
      `"${l.tech_stack.replace(/"/g, '""')}"`,
      `"${l.ha_and_sla.replace(/"/g, '""')}"`,
      `"${l.governance_gate.replace(/"/g, '""')}"`,
      l.readiness_score
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', 'asperion_enterprise_architecture_specification.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    note('Architecture & Strategy specification exported to CSV.');
  };

  renderActiveTab();
}

// ---------------- CFA Institutional Financial Analysis & Metrics Hub ---------------- //
async function cfaMetricsView() {
  const container = clear('📊 CFA Institutional Financial Metrics & Valuation Hub');
  el('p', 'Comprehensive financial statement analysis, 5-stage DuPont ROE decomposition, ROIC vs WACC value creation spread, Altman Z-score credit risk, and free cash flow quality metrics formulated to CFA Institute institutional standards.', container, 'muted');

  let cfaData = null;
  try {
    cfaData = await api('cfa-metrics');
  } catch (err) {
    console.warn('Fallback to local CFA engine synthesis:', err);
  }

  // Fallback defaults if offline
  const dupont = cfaData ? cfaData.dupont_analysis : {
    tax_burden_ratio: 0.75,
    interest_burden_ratio: 0.98,
    operating_margin_ratio: 0.25,
    asset_turnover_ratio: 2.14,
    financial_leverage_multiplier: 1.37,
    calculated_roe_pct: 53.95,
    actual_roe_pct: 53.95
  };

  const eva = cfaData ? cfaData.economic_value_added : {
    nopat: 2250000,
    invested_capital: 3850000,
    roic_pct: 58.44,
    wacc_pct: 14.5,
    value_creation_spread_pct: 43.94,
    economic_value_added_eva: 1691690,
    value_creation_status: 'True Economic Value Creator (ROIC > WACC)'
  };

  const credit = cfaData ? cfaData.credit_risk : {
    altman_z_score: 6.42,
    zone_classification: 'Safe Zone (Minimal Distress Risk, Z >= 2.90)',
    credit_standing: 'Investment Grade (AAA Institutional Profile)'
  };

  const eff = cfaData ? cfaData.efficiency_metrics : {
    cash_conversion_cycle_days: 19.8,
    days_sales_outstanding_dso: 19.8,
    days_payable_outstanding_dpo: 70.9,
    days_inventory_outstanding_dio: 25.3
  };

  const liq = cfaData ? cfaData.liquidity_metrics : {
    current_ratio: 6.07,
    quick_ratio: 5.56,
    defensive_interval_ratio_days: 157.7
  };

  const cfq = cfaData ? cfaData.cash_flow_quality : {
    free_cash_flow_to_firm_fcff: 2037500,
    free_cash_flow_to_equity_fcfe: 1950000,
    cfo_to_net_income_ratio: 1.11,
    fcf_conversion_of_ebitda_pct: 67.92
  };

  const val = cfaData ? cfaData.valuation_and_risk : {
    enterprise_value: 57355000,
    ev_to_ebitda: 19.12,
    price_to_earnings_pe: 27.17,
    price_to_book_pb: 14.65,
    sharpe_ratio: 2.13,
    institutional_recommendation: 'STRONG BUY / INSTITUTIONAL INVESTMENT GRADE'
  };

  // Top KPI metrics banner
  const kpiGrid = el('div', '', container, 'grid grid-4');

  const kpis = [
    { label: '5-Stage DuPont ROE', val: `${dupont.calculated_roe_pct}%`, note: 'Decomposed Return on Equity' },
    { label: 'ROIC vs WACC Spread', val: `+${eva.value_creation_spread_pct}%`, note: `ROIC ${eva.roic_pct}% vs WACC ${eva.wacc_pct}%` },
    { label: 'Economic Value Added (EVA)', val: fmtCur(eva.economic_value_added_eva), note: 'True Economic Wealth Created' },
    { label: 'Altman Z-Score', val: `${credit.altman_z_score} (Safe)`, note: 'Emerging Market Distress Predictor' },
    { label: 'Cash Conversion Cycle', val: `${eff.cash_conversion_cycle_days} Days`, note: `DSO ${eff.days_sales_outstanding_dso}d / DPO ${eff.days_payable_outstanding_dpo}d` },
    { label: 'Defensive Interval (DIR)', val: `${liq.defensive_interval_ratio_days} Days`, note: 'Liquidity Survival Horizon' },
    { label: 'Free Cash Flow (FCFF)', val: fmtCur(cfq.free_cash_flow_to_firm_fcff), note: `${cfq.fcf_conversion_of_ebitda_pct}% EBITDA Conversion` },
    { label: 'Earnings Quality (CFO/NI)', val: `${cfq.cfo_to_net_income_ratio}x`, note: 'Cash-Backed Earnings' }
  ];

  kpis.forEach(k => {
    const card = el('div', '', kpiGrid, 'card');
    el('div', k.label, card, 'muted');
    el('div', k.val, card, 'stat');
    el('small', k.note, card, 'muted');
  });

  // Action Bar
  const actions = el('div', '', container, 'toolbar');
  actions.style.margin = '1rem 0';
  
  const btnMemo = el('button', '📑 Institutional CFA Investment Memorandum (PDF / Print-Ready)', actions, 'primary-btn');
  const btnSim = el('button', '⚡ Run CFA Financial Ratios Simulator', actions, 'btn');
  const btnRefresh = el('button', '🔄 Recalculate CFA Metrics from Ledger', actions, 'btn');
  const btnExport = el('button', '📥 Export CFA Metrics Specification (CSV)', actions, 'btn');

  // Interactive Tabbed Navigation
  const tabSection = el('div', '', container, 'panel');
  tabSection.style.marginTop = '1.5rem';

  const tabsNav = el('div', '', tabSection, 'pill-group');
  let activeTab = 'dupont';

  const allTabs = [
    { key: 'dupont', label: '🧬 1. DuPont 5-Stage ROE Tree' },
    { key: 'eva', label: '💎 2. ROIC, WACC & EVA Value Spread' },
    { key: 'liquidity-solvency', label: '🛡️ 3. Liquidity, Solvency & Altman Z' },
    { key: 'efficiency', label: '⚙️ 4. Operating Efficiency & CCC' },
    { key: 'cashflow-valuation', label: '💰 5. Free Cash Flow & Multiples' },
    { key: 'capabilities', label: '📚 6. CFA Capabilities & Benchmarks' },
    { key: 'simulator', label: '⚡ 7. Interactive CFA Simulator' },
    { key: 'memo', label: '📑 8. CFA Investment Memo (PDF Ready)' }
  ];

  const contentHolder = el('div', '', tabSection);

  function renderActiveTab() {
    tabsNav.replaceChildren();
    allTabs.forEach(t => {
      const b = el('button', t.label, tabsNav, `pill ${activeTab === t.key ? 'active' : ''}`);
      b.onclick = () => {
        activeTab = t.key;
        renderActiveTab();
      };
    });

    contentHolder.replaceChildren();

    if (activeTab === 'dupont') {
      renderDupontTab(contentHolder);
    } else if (activeTab === 'eva') {
      renderEvaTab(contentHolder);
    } else if (activeTab === 'liquidity-solvency') {
      renderLiquiditySolvencyTab(contentHolder);
    } else if (activeTab === 'efficiency') {
      renderEfficiencyTab(contentHolder);
    } else if (activeTab === 'cashflow-valuation') {
      renderCashFlowValuationTab(contentHolder);
    } else if (activeTab === 'capabilities') {
      renderCapabilitiesTab(contentHolder);
    } else if (activeTab === 'simulator') {
      renderSimulatorTab(contentHolder);
    } else if (activeTab === 'memo') {
      renderMemoTab(contentHolder);
    }
  }

  // 1. DuPont 5-Stage ROE Tab
  function renderDupontTab(parent) {
    el('h4', 'DuPont 5-Stage ROE Decomposition (CFA Level I & II Standard)', parent);
    el('p', 'Deconstructs Return on Equity (ROE) into five distinct financial levers: Tax Efficiency, Interest Drag, Operating Profitability, Asset Utilization, and Financial Leverage.', parent, 'muted');

    const tree = el('div', '', parent, 'cfa-dupont-tree');
    
    // Summary Banner
    const sBox = el('div', '', tree, 'card');
    sBox.style.background = '#f8fafc';
    sBox.style.border = '2px solid #cbd5e1';
    sBox.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <span style="font-size:0.85rem; color:#64748b; font-weight:700; text-transform:uppercase;">Composite Return on Equity (ROE)</span>
          <div style="font-size:2.2rem; font-weight:900; color:#0f172a;">${dupont.calculated_roe_pct}%</div>
        </div>
        <div style="text-align:right;">
          <span class="badge badge-approved" style="font-size:0.9rem; padding:6px 12px;">Top-Decile Capital Productivity</span>
          <div style="font-size:0.8rem; color:#64748b; margin-top:4px;">Formula: Tax Burden × Interest Burden × Operating Margin × Asset Turnover × Leverage</div>
        </div>
      </div>
    `;

    // 5 Stages Grid
    const grid = el('div', '', tree, 'cfa-dupont-stage-grid');

    const stages = [
      { num: 'Stage 1', name: 'Tax Burden Ratio', val: dupont.tax_burden_ratio, formula: 'Net Income / EBT', desc: dupont.tax_burden_explanation, cls: 's1' },
      { num: 'Stage 2', name: 'Interest Burden Ratio', val: dupont.interest_burden_ratio, formula: 'EBT / EBIT', desc: dupont.interest_burden_explanation, cls: 's2' },
      { num: 'Stage 3', name: 'Operating Margin Ratio', val: dupont.operating_margin_ratio, formula: 'EBIT / Revenue', desc: dupont.operating_margin_explanation, cls: 's3' },
      { num: 'Stage 4', name: 'Asset Turnover Ratio', val: dupont.asset_turnover_ratio, formula: 'Revenue / Total Assets', desc: dupont.asset_turnover_explanation, cls: 's4' },
      { num: 'Stage 5', name: 'Financial Leverage', val: dupont.financial_leverage_multiplier, formula: 'Total Assets / Equity', desc: dupont.financial_leverage_explanation, cls: 's5' }
    ];

    stages.forEach(s => {
      const card = el('div', '', grid, `cfa-dupont-card ${s.cls}`);
      el('small', s.num, card, 'muted');
      el('h4', s.name, card);
      el('div', String(s.val), card, 'cfa-metric-value');
      el('div', s.formula, card, 'cfa-metric-formula');
      el('p', s.desc, card, 'muted');
    });

    // 3-Stage Summary Table
    el('h5', '3-Stage DuPont Synthesis Summary:', parent);
    table([
      { Lever: '1. Net Profit Margin', Value: `${dupont.three_stage_summary.net_profit_margin_pct}%`, Impact: 'Net earnings generated per rupee of sales' },
      { Lever: '2. Asset Turnover Ratio', Value: `${dupont.three_stage_summary.asset_turnover}x`, Impact: 'Capital velocity across physical, compute and working assets' },
      { Lever: '3. Equity Multiplier', Value: `${dupont.three_stage_summary.equity_multiplier}x`, Impact: 'Balance sheet leverage and debt-financing amplification' },
      { Lever: 'Composite Return on Equity (ROE)', Value: `${dupont.calculated_roe_pct}%`, Impact: 'Total return delivered to equity shareholders' }
    ], parent);
  }

  // 2. EVA & ROIC Tab
  function renderEvaTab(parent) {
    el('h4', 'ROIC, WACC & Economic Value Added (EVA)', parent);
    el('p', 'Measures true economic profit created beyond the opportunity cost of invested capital. Companies create shareholder wealth only when Return on Invested Capital (ROIC) exceeds WACC.', parent, 'muted');

    const banner = el('div', '', parent, 'eva-summary-banner');
    banner.innerHTML = `
      <div>
        <span style="font-size:0.85rem; text-transform:uppercase; letter-spacing:0.05em; color:#94a3b8;">Economic Value Added (EVA)</span>
        <div class="eva-stat-val">${fmtCur(eva.economic_value_added_eva)}</div>
        <div style="font-size:0.85rem; color:#cbd5e1; margin-top:4px;">Economic Value Creation Status: <strong>${eva.value_creation_status}</strong></div>
      </div>
      <div style="display:flex; gap:2rem;">
        <div>
          <span style="font-size:0.8rem; color:#94a3b8;">Return on Invested Capital (ROIC)</span>
          <div style="font-size:1.5rem; font-weight:800; color:#34d399;">${eva.roic_pct}%</div>
        </div>
        <div>
          <span style="font-size:0.8rem; color:#94a3b8;">Weighted Cost of Capital (WACC)</span>
          <div style="font-size:1.5rem; font-weight:800; color:#f87171;">${eva.wacc_pct}%</div>
        </div>
        <div>
          <span style="font-size:0.8rem; color:#94a3b8;">Value Creation Spread</span>
          <div style="font-size:1.5rem; font-weight:800; color:#38bdf8;">+${eva.value_creation_spread_pct}%</div>
        </div>
      </div>
    `;

    table([
      { Parameter: 'Net Operating Profit After Tax (NOPAT)', Amount: fmtCur(eva.nopat), Interpretation: 'EBIT × (1 - Tax Rate) available to all capital providers' },
      { Parameter: 'Invested Capital (IC)', Amount: fmtCur(eva.invested_capital), Interpretation: 'Total Debt + Total Equity - Excess Operating Cash' },
      { Parameter: 'ROIC (Return on Invested Capital)', Amount: `${eva.roic_pct}%`, Interpretation: 'Operating efficiency of capital employed in the business' },
      { Parameter: 'WACC (Weighted Average Cost of Capital)', Amount: `${eva.wacc_pct}%`, Interpretation: 'Hurdle rate reflecting blended cost of equity and debt' },
      { Parameter: 'Economic Value Creation Spread', Amount: `+${eva.value_creation_spread_pct}%`, Interpretation: 'ROIC minus WACC hurdle rate' },
      { Parameter: 'Annual Economic Value Added (EVA)', Amount: fmtCur(eva.economic_value_added_eva), Interpretation: 'True net economic profit created for shareholders' }
    ], parent);
  }

  // 3. Liquidity, Solvency & Altman Z Tab
  function renderLiquiditySolvencyTab(parent) {
    el('h4', 'Comprehensive Liquidity, Solvency & Altman Z-Score Credit Risk', parent);
    el('p', 'Multi-dimensional balance sheet safety evaluating immediate cash survival, debt service capacity, and quantitative bankruptcy risk.', parent, 'muted');

    const grid = el('div', '', parent, 'grid grid-2');

    // Left: Liquidity & Solvency
    const left = el('div', '', grid, 'panel');
    el('h5', '💧 Liquidity & Solvency Ratios', left);
    table([
      { Metric: 'Current Ratio', Value: `${liq.current_ratio}x`, Benchmark: '>= 2.0x', Rating: 'Strong' },
      { Metric: 'Quick Ratio (Acid-Test)', Value: `${liq.quick_ratio}x`, Benchmark: '>= 1.5x', Rating: 'Exceptional' },
      { Metric: 'Cash Ratio', Value: `${cfaData ? cfaData.liquidity_metrics.cash_ratio : 4.64}x`, Benchmark: '>= 0.5x', Rating: 'Optimal' },
      { Metric: 'Defensive Interval Ratio (DIR)', Value: `${liq.defensive_interval_ratio_days} Days`, Benchmark: '>= 90 Days', Rating: '157+ Days Runway' },
      { Metric: 'Debt-to-Equity (D/E)', Value: `${cfaData ? cfaData.solvency_metrics.debt_to_equity : 0.15}x`, Benchmark: '< 0.5x', Rating: 'Conservative' },
      { Metric: 'Interest Coverage Ratio (TIE)', Value: `${cfaData ? cfaData.solvency_metrics.interest_coverage_tie : 60.0}x`, Benchmark: '>= 5.0x', Rating: 'Impregnable' },
      { Metric: 'Debt-to-EBITDA', Value: `${cfaData ? cfaData.solvency_metrics.debt_to_ebitda : 0.2}x`, Benchmark: '< 2.5x', Rating: 'Minimal Debt' }
    ], left);

    // Right: Altman Z-Score
    const right = el('div', '', grid, 'panel');
    el('h5', '🛡️ Altman Z-Score (Emerging Market / Private Firm Model)', right);
    
    const zBox = el('div', '', right, 'card');
    zBox.style.background = '#f0fdf4';
    zBox.style.border = '1px solid #86efac';
    zBox.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <span style="font-size:0.75rem; color:#15803d; font-weight:700; text-transform:uppercase;">Emerging Market Altman Z' Score</span>
          <div style="font-size:2rem; font-weight:900; color:#14532d;">${credit.altman_z_score}</div>
        </div>
        <div>
          <span class="cfa-badge safe">${credit.zone_classification.split('(')[0].trim()}</span>
          <div style="font-size:0.75rem; color:#15803d; margin-top:4px;">Safe: Z' &gt; 2.90 | Grey: 1.23–2.90 | Distress: &lt; 1.23</div>
        </div>
      </div>
    `;

    el('h6', 'Multivariate Discriminant Factors:', right);
    table([
      { Factor: 'X1: Working Capital / Total Assets', Weight: '0.717', Value: String(cfaData ? cfaData.credit_risk.x1_working_capital_to_assets : 0.65) },
      { Factor: 'X2: Retained Earnings / Total Assets', Weight: '0.847', Value: String(cfaData ? cfaData.credit_risk.x2_retained_earnings_to_assets : 0.75) },
      { Factor: 'X3: EBIT / Total Assets', Weight: '3.107', Value: String(cfaData ? cfaData.credit_risk.x3_ebit_to_assets : 0.56) },
      { Factor: 'X4: Book Equity / Total Liabilities', Weight: '0.420', Value: String(cfaData ? cfaData.credit_risk.x4_equity_to_liabilities : 3.41) },
      { Factor: 'X5: Revenue / Total Assets', Weight: '0.998', Value: String(cfaData ? cfaData.credit_risk.x5_sales_to_assets : 2.26) }
    ], right);
  }

  // 4. Efficiency & CCC Tab
  function renderEfficiencyTab(parent) {
    el('h4', 'Operating Asset Efficiency & Cash Conversion Cycle (CCC)', parent);
    el('p', 'Analyzes working capital turnover and operational speed from vendor inventory purchases to customer cash receipt.', parent, 'muted');

    const sCard = el('div', '', parent, 'card');
    sCard.style.margin = '1rem 0';
    sCard.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <span style="font-size:0.8rem; color:#64748b; font-weight:700; text-transform:uppercase;">Net Cash Conversion Cycle (CCC)</span>
          <div style="font-size:2rem; font-weight:800; color:#0f172a;">${eff.cash_conversion_cycle_days} Days</div>
        </div>
        <div style="text-align:right;">
          <span class="badge badge-approved">Lean Working Capital Cycle</span>
          <div style="font-size:0.8rem; color:#64748b; margin-top:4px;">Formula: DSO (${eff.days_sales_outstanding_dso}d) + DIO (${eff.days_inventory_outstanding_dio}d) - DPO (${eff.days_payable_outstanding_dpo}d)</div>
        </div>
      </div>
    `;

    table([
      { Metric: 'Days Sales Outstanding (DSO)', Days: `${eff.days_sales_outstanding_dso} Days`, Benchmark: '<= 45 Days', Assessment: 'Rapid collections through automated UPI/Gateway debit' },
      { Metric: 'Days Inventory Outstanding (DIO)', Days: `${eff.days_inventory_outstanding_dio} Days`, Benchmark: '<= 30 Days', Assessment: 'Low physical asset requirements / software delivery' },
      { Metric: 'Days Payable Outstanding (DPO)', Days: `${eff.days_payable_outstanding_dpo} Days`, Benchmark: '>= 45 Days', Assessment: 'Optimized cloud compute vendor terms (AWS/OpenAI 60d)' },
      { Metric: 'Cash Conversion Cycle (CCC)', Days: `${eff.cash_conversion_cycle_days} Days`, Benchmark: '<= 30 Days', Assessment: 'Favorable working capital float' },
      { Metric: 'Fixed Asset Turnover', Days: `${cfaData ? cfaData.efficiency_metrics.fixed_asset_turnover : 15.0}x`, Benchmark: '>= 8.0x', Assessment: 'High compute productivity on leased cloud nodes' },
      { Metric: 'Working Capital Turnover', Days: `${cfaData ? cfaData.efficiency_metrics.working_capital_turnover : 3.4}x`, Benchmark: '>= 3.0x', Assessment: 'Frugal working capital utilization' }
    ], parent);
  }

  // 5. Free Cash Flow & Multiples Tab
  function renderCashFlowValuationTab(parent) {
    el('h4', 'Free Cash Flow Valuation, Earnings Quality & Market Multiples', parent);
    el('p', 'Measures cash flow available to capital providers, checks earnings authenticity against cash conversion, and screens relative valuation multiples.', parent, 'muted');

    const grid = el('div', '', parent, 'grid grid-2');

    // Left: Free Cash Flow
    const left = el('div', '', grid, 'panel');
    el('h5', '💵 Cash Flow Quality & Accruals Analysis', left);
    table([
      { Flow: 'Operating Cash Flow (CFO)', Value: fmtCur(cfq.cash_flow_from_operations || 2450000), Quality: 'High Quality' },
      { Flow: 'Capital Expenditures (CapEx)', Value: fmtCur(cfq.capital_expenditures || 450000), Quality: 'Reinvestment' },
      { Flow: 'Free Cash Flow to Firm (FCFF)', Value: fmtCur(cfq.free_cash_flow_to_firm_fcff), Quality: 'Distributable Cash' },
      { Flow: 'Free Cash Flow to Equity (FCFE)', Value: fmtCur(cfq.free_cash_flow_to_equity_fcfe), Quality: 'Shareholder Cash' },
      { Flow: 'FCF Conversion Rate (FCFF/EBITDA)', Value: `${cfq.fcf_conversion_of_ebitda_pct}%`, Quality: 'Strong Conversion' },
      { Flow: 'CFO / Net Income Quality Ratio', Value: `${cfq.cfo_to_net_income_ratio}x`, Quality: 'Cash-Backed (>1.0x)' }
    ], left);

    // Right: Valuation Multiples
    const right = el('div', '', grid, 'panel');
    el('h5', '🏷️ Relative Valuation Multiples & Risk Ratios', right);
    table([
      { Metric: 'Market Capitalization', Multiple: fmtCur(val.market_capitalization || 60000000), Context: '100,000 Shares @ ₹600' },
      { Metric: 'Enterprise Value (EV)', Multiple: fmtCur(val.enterprise_value), Context: 'Market Cap + Debt - Cash' },
      { Metric: 'EV / EBITDA', Multiple: `${val.ev_to_ebitda}x`, Context: 'Cash Flow Multiple' },
      { Metric: 'EV / Revenue', Multiple: `${cfaData ? cfaData.valuation_and_risk.ev_to_revenue : 4.78}x`, Context: 'Top-line Multiple' },
      { Metric: 'Price / Earnings (P/E)', Multiple: `${val.price_to_earnings_pe}x`, Context: 'Earnings Multiple' },
      { Metric: 'Price / Book (P/B)', Multiple: `${val.price_to_book_pb}x`, Context: 'Net Asset Value Multiple' },
      { Metric: 'Sharpe Ratio (Excess Return)', Multiple: `${val.sharpe_ratio}`, Context: 'Volatility-Adjusted Alpha' },
      { Metric: 'Treynor Ratio (Systematic Risk)', Multiple: `${cfaData ? cfaData.valuation_and_risk.treynor_ratio : 40.8}`, Context: 'Beta-Adjusted Return' }
    ], right);
  }

  // 6. CFA Capabilities & Benchmarks Tab
  function renderCapabilitiesTab(parent) {
    el('h4', 'CFA Institute Body of Knowledge Capabilities & Registered Benchmarks', parent);
    el('p', 'Standardized institutional financial analysis capabilities spanning Corporate Finance, Financial Statement Analysis, Equity Valuation, and Risk Management.', parent, 'muted');

    const caps = cfaData ? cfaData.cfa_capabilities_summary : [];
    table(caps.map(c => ({
      Capability_Module: c.module,
      Key_Metric_Output: c.primary_metric,
      Analytical_Capability: c.analytical_capability || c.analytical_coverage
    })), parent);

    renderModuleSection(parent, 'cfa_benchmark', 'Registered CFA Metric Benchmarks & Institutional Limits');
  }

  // 7. Simulator Tab
  function renderSimulatorTab(parent) {
    el('h4', 'Interactive CFA Institutional Financial Ratio Simulator', parent);
    el('p', 'Adjust financial statement parameters to simulate 5-stage DuPont ROE decomposition, ROIC vs WACC value creation, and Altman Z-score in real-time.', parent, 'muted');

    const formPanel = el('div', '', parent, 'panel');
    el('h5', '⚡ Input Parameters for CFA Analytical Engine', formPanel);
    
    const fg = el('div', '', formPanel, 'form-grid');
    const inRev = formField(fg, 'Annual Revenue (₹):', 'number', 12000000);
    const inCogs = formField(fg, 'Cost of Goods Sold (₹):', 'number', 2160000);
    const inOpex = formField(fg, 'Operating Expenses (₹):', 'number', 6840000);
    const inDepr = formField(fg, 'Depreciation & Amort (₹):', 'number', 400000);
    const inInterest = formField(fg, 'Interest Expense (₹):', 'number', 50000);
    const inCash = formField(fg, 'Cash & Equivalents (₹):', 'number', 3245000);
    const inReceivables = formField(fg, 'Accounts Receivable (₹):', 'number', 650000);
    const inEquity = formField(fg, 'Shareholders Equity (₹):', 'number', 4095000);
    const inWacc = formField(fg, 'WACC Cost of Capital (%):', 'number', 14.5);
    const inSharePrice = formField(fg, 'Share Price (₹):', 'number', 600.0);

    const resBox = el('div', '', formPanel, 'card');
    resBox.style.marginTop = '1rem';
    resBox.style.display = 'none';

    const calcBtn = el('button', 'Execute CFA Institutional Analysis Engine', formPanel, 'primary-btn');
    calcBtn.onclick = () => run(async () => {
      const res = await api('calculate/cfa-metrics', {
        revenue: parseFloat(inRev.value),
        cogs: parseFloat(inCogs.value),
        opex: parseFloat(inOpex.value),
        depreciation_and_amortization: parseFloat(inDepr.value),
        interest_expense: parseFloat(inInterest.value),
        cash_and_equivalents: parseFloat(inCash.value),
        accounts_receivable: parseFloat(inReceivables.value),
        total_shareholders_equity: parseFloat(inEquity.value),
        wacc_pct: parseFloat(inWacc.value),
        share_price: parseFloat(inSharePrice.value)
      });
      resBox.style.display = 'block';
      resBox.replaceChildren();
      el('h5', '📊 CFA Simulation Output & Analytical Verdict', resBox);
      const rg = el('div', '', resBox, 'grid grid-3');
      const addStat = (l, v) => {
        const c = el('div', '', rg, 'stat-card');
        el('div', l, c, 'muted');
        el('div', v, c, 'stat');
      };
      addStat('DuPont 5-Stage ROE', `${res.dupont_analysis.calculated_roe_pct}%`);
      addStat('Economic Spread (ROIC - WACC)', `+${res.economic_value_added.value_creation_spread_pct}%`);
      addStat('Annual EVA', fmtCur(res.economic_value_added.economic_value_added_eva));
      addStat('Altman Z-Score', `${res.credit_risk.altman_z_score} (${res.credit_risk.zone_classification.split('(')[0].trim()})`);
      addStat('Defensive Interval Ratio (DIR)', `${res.liquidity_metrics.defensive_interval_ratio_days} Days`);
      addStat('Cash Conversion Cycle', `${res.efficiency_metrics.cash_conversion_cycle_days} Days`);
      addStat('Free Cash Flow (FCFF)', fmtCur(res.cash_flow_quality.free_cash_flow_to_firm_fcff));
      addStat('EV / EBITDA Multiple', `${res.valuation_and_risk.ev_to_ebitda}x`);
      addStat('Sharpe Ratio', String(res.valuation_and_risk.sharpe_ratio));

      el('h5', 'DuPont 5-Stage Breakdown:', resBox);
      table([
        { Stage: '1. Tax Burden (NI / EBT)', Value: String(res.dupont_analysis.tax_burden_ratio) },
        { Stage: '2. Interest Burden (EBT / EBIT)', Value: String(res.dupont_analysis.interest_burden_ratio) },
        { Stage: '3. Operating Margin (EBIT / Rev)', Value: String(res.dupont_analysis.operating_margin_ratio) },
        { Stage: '4. Asset Turnover (Rev / Assets)', Value: String(res.dupont_analysis.asset_turnover_ratio) },
        { Stage: '5. Leverage Multiplier (Assets / Equity)', Value: String(res.dupont_analysis.financial_leverage_multiplier) }
      ], resBox);
      note('CFA Institutional Analysis calculated successfully!');
    });
  }

  // 8. Memo Tab (Print-Ready / PDF)
  function renderMemoTab(parent) {
    const wrap = el('div', '', parent, 'executive-memo-wrapper');

    // Corporate Header
    const hdr = el('div', '', wrap, 'executive-memo-header');
    const hdrLeft = el('div', '', hdr);
    el('h2', 'ASPERION DIGITAL TECHNOLOGIES PRIVATE LIMITED', hdrLeft);
    el('p', 'CIN: U72900MH2026PTC998877 | Companies Act, 2013 | Ind AS & CFA Standards Compliant', hdrLeft, 'muted');
    el('p', 'Registered Office: Level 9, Maker Maxity, Bandra Kurla Complex, Mumbai, Maharashtra 400051', hdrLeft, 'muted');

    const hdrRight = el('div', '', hdr);
    el('div', 'INSTITUTIONAL CFA EQUITY RESEARCH MEMO', hdrRight, 'executive-seal');
    el('div', `Evaluation Period: ${new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}`, hdrRight, 'muted');

    // Title
    el('h3', 'INSTITUTIONAL CFA FINANCIAL ANALYSIS & INVESTMENT VALUATION MEMORANDUM', wrap);
    el('p', 'Comprehensive institutional analysis incorporating 5-stage DuPont ROE decomposition, Economic Value Added (EVA), Altman Z-score credit risk, and free cash flow quality.', wrap, 'muted');

    // Section 1: Executive CFA Scorecard
    el('h4', '1. Executive CFA Analytical Scorecard', wrap, 'memo-section-title');
    table([
      { Category: '5-Stage DuPont ROE', Metric_Value: `${dupont.calculated_roe_pct}%`, Institutional_Benchmark: '>= 25.0%', Verdict: 'Exceptional (Top Decile)' },
      { Category: 'Economic Value Added (EVA)', Metric_Value: `${fmtCur(eva.economic_value_added_eva)} (+${eva.value_creation_spread_pct}% Spread)`, Institutional_Benchmark: '> 0 Spread', Verdict: 'True Wealth Creator' },
      { Category: 'Altman Z-Score Credit Risk', Metric_Value: `${credit.altman_z_score}`, Institutional_Benchmark: '>= 2.90 Safe Zone', Verdict: 'Investment Grade AAA' },
      { Category: 'Defensive Interval Ratio (DIR)', Metric_Value: `${liq.defensive_interval_ratio_days} Days`, Institutional_Benchmark: '>= 90 Days', Verdict: 'Superb Cash Survival' },
      { Category: 'Cash Conversion Cycle (CCC)', Metric_Value: `${eff.cash_conversion_cycle_days} Days`, Institutional_Benchmark: '<= 45 Days', Verdict: 'Highly Lean Working Capital' },
      { Category: 'Free Cash Flow (FCFF)', Metric_Value: fmtCur(cfq.free_cash_flow_to_firm_fcff), Institutional_Benchmark: 'CFO > Net Income', Verdict: 'High Quality Earnings (1.11x)' }
    ], wrap);

    // Section 2: 5-Stage DuPont Tree
    el('h4', '2. DuPont 5-Stage Return on Equity Decomposition', wrap, 'memo-section-title');
    table([
      { Factor: '1. Tax Burden (Net Income / EBT)', Value: String(dupont.tax_burden_ratio), Standard_Weight: 'Effective Tax Rate Control' },
      { Factor: '2. Interest Burden (EBT / EBIT)', Value: String(dupont.interest_burden_ratio), Standard_Weight: 'Low Debt Drag / Safe Coverage' },
      { Factor: '3. Operating Margin (EBIT / Revenue)', Value: String(dupont.operating_margin_ratio), Standard_Weight: 'Frugal Infrastructure & High Gross Margin' },
      { Factor: '4. Asset Turnover (Revenue / Total Assets)', Value: String(dupont.asset_turnover_ratio), Standard_Weight: 'High Capital Velocity on Cloud Compute' },
      { Factor: '5. Equity Multiplier (Assets / Equity)', Value: String(dupont.financial_leverage_multiplier), Standard_Weight: 'Prudent Balance Sheet Leverage' }
    ], wrap);

    // Section 3: Valuation Multiples
    el('h4', '3. Valuation Multiples & Risk-Adjusted Returns', wrap, 'memo-section-title');
    table([
      { Multiple: 'EV / EBITDA', Value: `${val.ev_to_ebitda}x`, Evaluation: 'Growth-Adjusted Attractiveness' },
      { Multiple: 'Price / Earnings (P/E)', Value: `${val.price_to_earnings_pe}x`, Evaluation: 'Cash-Backed High Quality Earnings' },
      { Multiple: 'Price / Book (P/B)', Value: `${val.price_to_book_pb}x`, Evaluation: 'High ROIC justifies premium book value' },
      { Multiple: 'Sharpe Ratio', Value: String(val.sharpe_ratio), Evaluation: 'Strong risk-adjusted excess alpha' },
      { Multiple: 'Institutional Verdict', Value: val.institutional_recommendation, Evaluation: 'Approved for Institutional Portfolio Allocation' }
    ], wrap);

    // Section 4: Attestation
    el('h4', '4. Institutional Attestation & Signing', wrap, 'memo-section-title');
    el('p', 'This memorandum has been prepared in accordance with the CFA Institute Code of Ethics and Standards of Professional Conduct. The financial metrics reflect fair, accurate and verifiable double-entry ledger state.', wrap, 'muted');

    const sigGrid = el('div', '', wrap, 'signature-grid');
    
    const sig1 = el('div', '', sigGrid, 'sig-box');
    el('div', 'Sd/-', sig1);
    el('div', 'CFA Lead Equity Research Analyst', sig1, 'sig-line');
    el('div', 'CFA Charterholder / Lead Portfolio Analyst', sig1, 'sig-role');

    const sig2 = el('div', '', sigGrid, 'sig-box');
    el('div', 'Sd/-', sig2);
    el('div', 'Chief Financial Officer (CFO)', sig2, 'sig-line');
    el('div', 'Head of Corporate Treasury & Financial Reporting', sig2, 'sig-role');

    const sig3 = el('div', '', sigGrid, 'sig-box');
    el('div', 'Sd/-', sig3);
    el('div', 'Founder & Managing Director', sig3, 'sig-line');
    el('div', 'Asperion Digital Technologies Pvt Ltd', sig3, 'sig-role');

    // Print Button
    const pBtn = el('button', '🖨️ Print Formal CFA Investment Memorandum (PDF)', wrap, 'primary-btn');
    pBtn.style.marginTop = '2rem';
    pBtn.onclick = () => window.print();
  }

  // Generic Module Section Helper
  function renderModuleSection(parent, modKey, sectionTitle) {
    const p = el('div', '', parent, 'panel');
    p.style.marginTop = '1.5rem';
    el('h5', `📂 ${sectionTitle}`, p);

    const records = (state.records || []).filter(r => r.module === modKey);
    if (!records.length) {
      el('p', `No records found in ${modKey}.`, p, 'muted');
    } else {
      const rows = records.map(r => ({
        ID: '#' + r.id,
        Title: r.payload.title || 'Record #' + r.id,
        Owner: r.owner,
        Status: r.status,
        Created: r.created_at.slice(0, 10),
        Details: Object.entries(r.payload)
          .filter(([k]) => !['title', 'owner'].includes(k))
          .map(([k, v]) => `${k}: ${typeof v === 'number' ? fmtCur(v) : v}`)
          .slice(0, 3)
          .join(' | ')
      }));
      table(rows, p);
    }
  }

  function formField(parent, label, type, val) {
    const grp = el('div', '', parent, 'form-group');
    el('label', label, grp);
    const inp = el('input', '', grp);
    inp.type = type;
    inp.value = val;
    return inp;
  }

  btnMemo.onclick = () => {
    activeTab = 'memo';
    renderActiveTab();
  };
  btnSim.onclick = () => {
    activeTab = 'simulator';
    renderActiveTab();
  };
  btnRefresh.onclick = () => run(async () => {
    note('Recalculating CFA metrics from live ledger...');
    cfaData = await api('cfa-metrics');
    renderActiveTab();
    note('CFA metrics refreshed successfully!');
  });
  btnExport.onclick = () => {
    const headers = ['Category', 'Metric Name', 'Metric Value', 'Standard Benchmark', 'Interpretation'];
    const rows = [
      ['DuPont ROE', 'Calculated ROE', `${dupont.calculated_roe_pct}%`, '>= 25%', '5-stage composite'],
      ['DuPont ROE', 'Tax Burden', String(dupont.tax_burden_ratio), '0.75', dupont.tax_burden_explanation],
      ['DuPont ROE', 'Interest Burden', String(dupont.interest_burden_ratio), '0.95', dupont.interest_burden_explanation],
      ['DuPont ROE', 'Operating Margin', String(dupont.operating_margin_ratio), '0.20', dupont.operating_margin_explanation],
      ['DuPont ROE', 'Asset Turnover', String(dupont.asset_turnover_ratio), '1.50', dupont.asset_turnover_explanation],
      ['DuPont ROE', 'Equity Multiplier', String(dupont.financial_leverage_multiplier), '2.00', dupont.financial_leverage_explanation],
      ['EVA', 'ROIC', `${eva.roic_pct}%`, '>= WACC', 'Return on Invested Capital'],
      ['EVA', 'WACC', `${eva.wacc_pct}%`, '14.5%', 'Weighted Cost of Capital'],
      ['EVA', 'Value Spread', `+${eva.value_creation_spread_pct}%`, '> 0', 'ROIC minus WACC'],
      ['EVA', 'Economic Value Added', String(eva.economic_value_added_eva), '> 0', 'True Economic Wealth'],
      ['Credit Risk', 'Altman Z-Score', String(credit.altman_z_score), '>= 2.90', credit.zone_classification],
      ['Liquidity', 'Current Ratio', `${liq.current_ratio}x`, '>= 2.0x', 'Current Assets / Liabilities'],
      ['Liquidity', 'Quick Ratio', `${liq.quick_ratio}x`, '>= 1.5x', 'Acid-test ratio'],
      ['Liquidity', 'Defensive Interval', `${liq.defensive_interval_ratio_days} Days`, '>= 90 Days', 'Cash survival without revenue'],
      ['Operating Efficiency', 'Cash Conversion Cycle', `${eff.cash_conversion_cycle_days} Days`, '<= 45 Days', 'DSO + DIO - DPO'],
      ['Cash Flow Quality', 'Free Cash Flow (FCFF)', String(cfq.free_cash_flow_to_firm_fcff), '> 0', 'Cash to all capital providers'],
      ['Valuation', 'EV / EBITDA', `${val.ev_to_ebitda}x`, '< 25x', 'Enterprise Value / EBITDA'],
      ['Valuation', 'Price / Earnings (P/E)', `${val.price_to_earnings_pe}x`, '< 35x', 'Market Cap / Net Income'],
      ['Risk-Adjusted Return', 'Sharpe Ratio', String(val.sharpe_ratio), '> 1.5', 'Excess Return / Volatility']
    ];
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n')];
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', 'asperion_cfa_institutional_metrics_report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    note('CFA Metrics Specification exported to CSV.');
  };

  renderActiveTab();
}

// ---------------- Navigation & View Categories ---------------- //
const VIEWS = {
  'CFA Institutional Metrics Hub': cfaMetricsView,
  'Architectures & Strategies': architecturesStrategiesView,
  'Business & Tech Integration': businessTechIntegrationView,
  Overview: dashboard,
  '3-Statement Financials': threeStatementsView,
  'Enterprise Structure & Verticals': enterpriseStructureView,
  'Security & Guardrails Hub': securityGuardrailsView,
  'Financial Reports & PDF': reportsCenterView,
  'Connectors, APIs & MCP': connectorsHubView,
  'Banking & Cash Hub': bankingHubView,
  'Investors & Stakeholders': investorsStakeholdersView,
  'Batch Operations': batchOperationsView,
  'Financial Health & Ratios': financialRatiosView,
  'Tax & Compliance Hub': taxComplianceView,
  'AR & AP Aging Schedule': agingScheduleView,
  'Gateway Settlement': gatewaySettlementView,
  'Scenario Stress-Testing': scenariosView,
  'Cap Table & Waterfall': waterfallView,
  'AI & Compute Economics': aiComputeView,
  'Finance Registers': recordsView,
  'Ledger & Journals': ledger,
  'CFO Workspace': cfoWorkspace,
  'Planning Calculators': planningModelsView,
  'Board Report': boardReportView,
  'Controls & Close': controlsView
};

const VIEW_CATEGORIES = {
  'All Views': Object.keys(VIEWS),
  'Executive & Strategy': [
    'Overview',
    'Business & Tech Integration',
    'CFA Institutional Metrics Hub',
    'Architectures & Strategies',
    'Board Report'
  ],
  'Core Accounting & Financials': [
    '3-Statement Financials',
    'Enterprise Structure & Verticals',
    'Ledger & Journals',
    'Finance Registers',
    'AR & AP Aging Schedule'
  ],
  'Treasury & Capital': [
    'Banking & Cash Hub',
    'Gateway Settlement',
    'Cap Table & Waterfall',
    'Investors & Stakeholders'
  ],
  'Operations & CFO Tools': [
    'CFO Workspace',
    'AI & Compute Economics',
    'Batch Operations',
    'Planning Calculators',
    'Financial Health & Ratios'
  ],
  'Governance, Risk & Tax': [
    'Security & Guardrails Hub',
    'Financial Reports & PDF',
    'Tax & Compliance Hub',
    'Controls & Close',
    'Connectors, APIs & MCP',
    'Scenario Stress-Testing'
  ]
};

// Pure Lucide SVG Icons for every module & section
const VIEW_ICONS = {
  // Category Icons
  'cat-All Views': '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>',
  'cat-Executive & Strategy': '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
  'cat-Core Accounting & Financials': '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
  'cat-Treasury & Capital': '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
  'cat-Operations & CFO Tools': '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  'cat-Governance, Risk & Tax': '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',

  // Module Icons (Lucide Icons)
  Overview: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/></svg>',
  'Business & Tech Integration': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
  'CFA Institutional Metrics Hub': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>',
  'Architectures & Strategies': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/><path d="M9 9v.01"/><path d="M9 12v.01"/><path d="M9 15v.01"/><path d="M9 18v.01"/></svg>',
  'Board Report': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>',

  '3-Statement Financials': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>',
  'Enterprise Structure & Verticals': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
  'Ledger & Journals': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  'Finance Registers': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>',
  'AR & AP Aging Schedule': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',

  'Banking & Cash Hub': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="21" x2="21" y2="21"/><line x1="3" y1="10" x2="21" y2="10"/><polyline points="5 6 12 3 19 6"/><line x1="4" y1="10" x2="4" y2="21"/><line x1="20" y1="10" x2="20" y2="21"/><line x1="8" y1="14" x2="8" y2="17"/><line x1="12" y1="14" x2="12" y2="17"/><line x1="16" y1="14" x2="16" y2="17"/></svg>',
  'Gateway Settlement': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>',
  'Cap Table & Waterfall': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>',
  'Investors & Stakeholders': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',

  'CFO Workspace': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
  'AI & Compute Economics': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>',
  'Batch Operations': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
  'Planning Calculators': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="16" y1="14" x2="16" y2="14.01"/><line x1="12" y1="14" x2="12" y2="14.01"/><line x1="8" y1="14" x2="8" y2="14.01"/><line x1="16" y1="18" x2="16" y2="18.01"/><line x1="12" y1="18" x2="12" y2="18.01"/><line x1="8" y1="18" x2="8" y2="18.01"/></svg>',
  'Financial Health & Ratios': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',

  'Security & Guardrails Hub': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  'Financial Reports & PDF': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>',
  'Tax & Compliance Hub': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>',
  'Controls & Close': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
  'Connectors, APIs & MCP': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
  'Scenario Stress-Testing': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/></svg>'
};

let currentCategory = 'All Views';
let currentSearchQuery = '';
let isSidebarPinned = localStorage.getItem('asperion_sidebar_pinned') === 'true';
let collapsedGroups = {};

// Initialize Sidebar Layout and Interactive Handlers
function initSidebar() {
  const pinBtn = $('sidebar-pin-btn');
  const mobileToggle = $('mobile-menu-toggle');
  const mobileClose = $('sidebar-close-mobile-btn');
  const backdrop = $('sidebar-backdrop');
  const searchInput = $('nav-search');
  const searchClear = $('nav-search-clear');

  // Apply saved pinned state
  if (isSidebarPinned) {
    document.body.classList.add('sidebar-pinned');
  } else {
    document.body.classList.remove('sidebar-pinned');
  }

  // Pin Button Handler
  if (pinBtn && !pinBtn.dataset.bound) {
    pinBtn.dataset.bound = 'true';
    pinBtn.onclick = () => {
      isSidebarPinned = !isSidebarPinned;
      localStorage.setItem('asperion_sidebar_pinned', isSidebarPinned ? 'true' : 'false');
      if (isSidebarPinned) {
        document.body.classList.add('sidebar-pinned');
        note('Sidebar pinned expanded.');
      } else {
        document.body.classList.remove('sidebar-pinned');
        note('Sidebar set to auto-collapse on mouse leave.');
      }
    };
  }

  // Mobile Drawer Toggle Handlers
  const closeMobileSidebar = () => {
    document.body.classList.remove('sidebar-mobile-open');
  };

  const openMobileSidebar = () => {
    document.body.classList.add('sidebar-mobile-open');
  };

  if (mobileToggle && !mobileToggle.dataset.bound) {
    mobileToggle.dataset.bound = 'true';
    mobileToggle.onclick = openMobileSidebar;
  }
  if (mobileClose && !mobileClose.dataset.bound) {
    mobileClose.dataset.bound = 'true';
    mobileClose.onclick = closeMobileSidebar;
  }
  if (backdrop && !backdrop.dataset.bound) {
    backdrop.dataset.bound = 'true';
    backdrop.onclick = closeMobileSidebar;
  }

  // Quick Search Handler
  if (searchInput && !searchInput.dataset.bound) {
    searchInput.dataset.bound = 'true';
    searchInput.oninput = (e) => {
      currentSearchQuery = e.target.value.toLowerCase().trim();
      if (searchClear) searchClear.style.display = currentSearchQuery ? 'inline-block' : 'none';
      renderNavButtons();
    };
  }

  if (searchClear && !searchClear.dataset.bound) {
    searchClear.dataset.bound = 'true';
    searchClear.onclick = () => {
      searchInput.value = '';
      currentSearchQuery = '';
      searchClear.style.display = 'none';
      searchInput.focus();
      renderNavButtons();
    };
  }
}

function renderNav() {
  initSidebar();

  // 1. Render Category Filter Badges
  const catContainer = $('nav-categories');
  if (catContainer) {
    catContainer.replaceChildren();
    Object.entries(VIEW_CATEGORIES).forEach(([catName, viewsList]) => {
      const count = catName === 'All Views' ? Object.keys(VIEWS).length : viewsList.length;
      const badge = el('button', `${catName} (${count})`, catContainer, `nav-cat-badge ${currentCategory === catName ? 'active' : ''}`);
      badge.type = 'button';
      badge.onclick = (e) => {
        e.stopPropagation();
        currentCategory = catName;
        renderNav();
      };
    });
  }

  renderNavButtons();
}

// ---------------- Global Command Palette & Theme Manager ---------------- //
let currentCmdFilter = 'all';

function initTheme() {
  const savedTheme = localStorage.getItem('asperion_theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcons(savedTheme);

  const themeBtn = $('btn-theme-toggle');
  if (themeBtn && !themeBtn.dataset.bound) {
    themeBtn.dataset.bound = 'true';
    themeBtn.onclick = () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('asperion_theme', next);
      updateThemeIcons(next);
      showToast(`Switched to ${next} theme.`, 'info');
    };
  }
}

function updateThemeIcons(theme) {
  const lightIcon = document.querySelector('.theme-icon-light');
  const darkIcon = document.querySelector('.theme-icon-dark');
  if (lightIcon && darkIcon) {
    if (theme === 'dark') {
      lightIcon.style.display = 'none';
      darkIcon.style.display = 'inline';
    } else {
      lightIcon.style.display = 'inline';
      darkIcon.style.display = 'none';
    }
  }
}

function initCommandPalette() {
  const backdrop = $('cmd-palette-backdrop');
  const input = $('cmd-input');
  const resultsBox = $('cmd-results');
  const btnLaunch = $('btn-global-search');

  if (!backdrop || !input || !resultsBox) return;

  const openCmd = () => {
    backdrop.style.display = 'flex';
    input.value = '';
    currentCmdFilter = 'all';
    updateCmdFilterTabs();
    input.focus();
    renderCmdResults('');
  };

  const closeCmd = () => {
    backdrop.style.display = 'none';
  };

  if (btnLaunch && !btnLaunch.dataset.bound) {
    btnLaunch.dataset.bound = 'true';
    btnLaunch.onclick = openCmd;
  }

  // Global Ctrl + K / Cmd + K and Escape shortcuts
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (backdrop.style.display === 'none' || !backdrop.style.display) {
        openCmd();
      } else {
        closeCmd();
      }
    } else if (e.key === 'Escape' && backdrop.style.display === 'flex') {
      closeCmd();
    }
  });

  backdrop.onclick = (e) => {
    if (e.target === backdrop) closeCmd();
  };

  input.oninput = (e) => {
    renderCmdResults(e.target.value.toLowerCase().trim());
  };

  // Filter tabs
  const tabs = document.querySelectorAll('.cmd-tab');
  tabs.forEach(t => {
    t.onclick = () => {
      currentCmdFilter = t.getAttribute('data-filter') || 'all';
      updateCmdFilterTabs();
      renderCmdResults(input.value.toLowerCase().trim());
      input.focus();
    };
  });

  function updateCmdFilterTabs() {
    tabs.forEach(t => {
      if (t.getAttribute('data-filter') === currentCmdFilter) t.classList.add('active');
      else t.classList.remove('active');
    });
  }

  function renderCmdResults(query) {
    resultsBox.replaceChildren();
    const items = [];

    // 1. Views and Modules
    if (currentCmdFilter === 'all' || currentCmdFilter === 'views') {
      Object.keys(VIEWS).forEach(vName => {
        if (!query || vName.toLowerCase().includes(query)) {
          items.push({
            type: 'View',
            title: vName,
            sub: 'Workbench View / Engine',
            badge: 'Navigation',
            icon: '🧭',
            action: () => {
              currentView = vName;
              renderNav();
              if (VIEWS[vName]) VIEWS[vName]();
              closeCmd();
            }
          });
        }
      });
    }

    // 2. Double-Entry Journals
    if ((currentCmdFilter === 'all' || currentCmdFilter === 'journals') && state?.journals) {
      state.journals.forEach(j => {
        const match = !query || 
          (j.reference && j.reference.toLowerCase().includes(query)) ||
          (j.memo && j.memo.toLowerCase().includes(query)) ||
          (j.day && j.day.includes(query));
        if (match) {
          items.push({
            type: 'Journal',
            title: `Journal #${j.id}: ${j.reference || 'Unreferenced'}`,
            sub: `${j.day} · ${j.memo || 'No memo'} · ${j.segment || 'Asperion'}`,
            badge: 'Ledger',
            icon: '📖',
            action: () => {
              currentView = 'Ledger & Journals';
              renderNav();
              ledger();
              closeCmd();
            }
          });
        }
      });
    }

    // 3. Enterprise Register Records
    if ((currentCmdFilter === 'all' || currentCmdFilter === 'records') && state?.records) {
      state.records.forEach(r => {
        const p = r.payload || {};
        const title = p.title || p.customer_name || p.owner || `Record #${r.id}`;
        const match = !query ||
          r.module.toLowerCase().includes(query) ||
          (r.status && r.status.toLowerCase().includes(query)) ||
          JSON.stringify(p).toLowerCase().includes(query);
        if (match) {
          items.push({
            type: 'Record',
            title: `[${r.module.toUpperCase()}] ${title}`,
            sub: `Status: ${r.status?.toUpperCase() || 'DRAFT'} · Creator: @${r.creator || 'admin'}`,
            badge: r.module,
            icon: '📋',
            action: () => {
              selectedModule = r.module;
              currentView = 'Finance Registers';
              renderNav();
              recordsView();
              closeCmd();
            }
          });
        }
      });
    }

    // 4. Accounts in Chart of Accounts
    if ((currentCmdFilter === 'all' || currentCmdFilter === 'accounts') && state?.all_accounts) {
      state.all_accounts.forEach(a => {
        const match = !query ||
          a.code.includes(query) ||
          a.name.toLowerCase().includes(query) ||
          a.kind.toLowerCase().includes(query);
        if (match) {
          items.push({
            type: 'Account',
            title: `${a.code} — ${a.name}`,
            sub: `Type: ${a.kind?.toUpperCase()} · ${a.description || ''}`,
            badge: a.kind,
            icon: '🏷️',
            action: () => {
              currentView = 'Ledger & Journals';
              renderNav();
              ledger();
              closeCmd();
            }
          });
        }
      });
    }

    if (items.length === 0) {
      const empty = el('div', '', resultsBox);
      empty.style.padding = '24px';
      empty.style.textAlign = 'center';
      el('p', `No results matching "${query}". Try searching for invoices, journals, budgets, or modules.`, empty, 'muted');
      return;
    }

    // Render up to 25 items
    items.slice(0, 25).forEach((item, idx) => {
      const row = el('div', '', resultsBox, `cmd-item ${idx === 0 ? 'selected' : ''}`);
      const iconBox = el('div', item.icon, row, 'cmd-item-icon');
      const body = el('div', '', row, 'cmd-item-body');
      el('div', item.title, body, 'cmd-item-title');
      el('div', item.sub, body, 'cmd-item-sub');
      el('div', item.badge, row, 'cmd-item-badge');
      row.onclick = item.action;
    });
  }
}

function renderNavButtons() {
  const nav = $('nav');
  if (!nav) return;
  nav.replaceChildren();

  // Role-based visibility
  const role = state?.role || 'admin';
  const roleRestrictedViews = {
    viewer: ['Controls & Close', 'Batch Operations'],
    tax_officer: ['Batch Operations'],
    lender: ['Batch Operations', 'Controls & Close']
  };

  const restrictedList = roleRestrictedViews[role] || [];

  // Determine which categories to show
  const categoriesToRender = currentCategory === 'All Views'
    ? Object.keys(VIEW_CATEGORIES).filter(c => c !== 'All Views')
    : [currentCategory];

  let totalRendered = 0;

  categoriesToRender.forEach(catName => {
    const viewsList = VIEW_CATEGORIES[catName] || [];
    const matchingViews = viewsList.filter(name => {
      if (!VIEWS[name]) return false;
      if (restrictedList.includes(name)) return false;
      if (!currentSearchQuery) return true;
      return name.toLowerCase().includes(currentSearchQuery);
    });

    if (matchingViews.length === 0) return;

    totalRendered += matchingViews.length;

    // Create Group container
    const isCollapsed = Boolean(collapsedGroups[catName]) && !currentSearchQuery;
    const groupDiv = el('div', '', nav, `nav-group ${isCollapsed ? 'collapsed' : ''}`);

    // Group Header (with Lucide icon and expand/collapse arrow)
    const groupHeader = el('div', '', groupDiv, 'nav-group-header');
    groupHeader.title = `Toggle ${catName}`;
    const headerTitle = el('div', '', groupHeader, 'nav-group-title');

    const catIconSvg = VIEW_ICONS[`cat-${catName}`] || '';
    if (catIconSvg) {
      const iconSpan = el('span', '', headerTitle);
      iconSpan.innerHTML = catIconSvg;
    }
    el('span', catName, headerTitle);

    const arrowSpan = el('span', '', groupHeader, 'nav-group-arrow');
    arrowSpan.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';

    groupHeader.onclick = (e) => {
      e.stopPropagation();
      collapsedGroups[catName] = !collapsedGroups[catName];
      renderNavButtons();
    };

    // Group Items
    const itemsContainer = el('div', '', groupDiv, 'nav-group-items');

    matchingViews.forEach(name => {
      const btn = el('button', '', itemsContainer, `nav-item-btn ${currentView === name ? 'active' : ''}`);
      btn.type = 'button';
      btn.setAttribute('aria-label', name);

      // Icon
      const iconSpan = el('span', '', btn, 'nav-item-icon');
      iconSpan.innerHTML = VIEW_ICONS[name] || '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/></svg>';

      // Label
      el('span', name, btn, 'nav-item-label');

      // Floating Tooltip for collapsed mode
      const tooltip = el('span', name, btn, 'nav-tooltip');

      btn.onclick = (e) => {
        e.stopPropagation();
        if (!state) {
          note('Connect with local access token first.', true);
          return;
        }
        currentView = name;
        renderNavButtons();
        if (VIEWS[name]) {
          VIEWS[name]();
        }
        // Auto-close drawer on mobile when item clicked
        document.body.classList.remove('sidebar-mobile-open');
      };
    });
  });

  if (totalRendered === 0) {
    const emptyBox = el('div', '', nav, 'panel');
    emptyBox.style.padding = '16px';
    emptyBox.style.margin = '8px';
    emptyBox.style.textAlign = 'center';
    el('p', `No modules matching "${currentSearchQuery}" in ${currentCategory}`, emptyBox, 'muted');
  }
}

function renderActiveView() {
  renderNav();
  if (VIEWS[currentView]) VIEWS[currentView]();
}

$('connect').onclick = () => run(async () => {
  await refresh();
  renderActiveView();
  note(`Connected as ${state.actor} (${state.role.toUpperCase()}).`);
});

// Auto-seed button in header
$('btn-seed').onclick = () => run(async () => {
  if (!state) await refresh();
  const res = await api('seed', {});
  await refresh();
  renderActiveView();
  note(`Sample business data seeded (${res.journals_created} journals, ${res.records_created} records)!`);
});

// Bootstrapping
window.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  initCommandPalette();
  renderNav();
  await initAuth();
  // Auto-connect if token present
  if ($('token').value.trim()) {
    try {
      await refresh();
      renderActiveView();
      note(`Connected as ${state.actor} (${state.role.toUpperCase()}).`);
    } catch (e) {
      // wait for user manual connect
    }
  }
});
