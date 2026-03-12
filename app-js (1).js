/* ===== STRONGHOLD ROBOTICS · 영업관리시스템 ===== */

// ── STATE ──────────────────────────────────────────
let state = {
  activities: [],
  customers: [],
  reps: [],
  contracts: [],
  currentSection: 'dashboard',
  actFilter: 'all',
  custFilter: 'all',
  contractFilter: 'all',
  searchAct: '',
  searchCust: '',
};

function loadState() {
  try {
    const saved = localStorage.getItem('sr_sales_v2');
    if (saved) {
      const data = JSON.parse(saved);
      state.activities = data.activities || [];
      state.customers  = data.customers  || [];
      state.reps       = data.reps       || [];
      state.contracts  = data.contracts  || [];
    }
  } catch (e) {}
}

function saveState() {
  localStorage.setItem('sr_sales_v2', JSON.stringify({
    activities: state.activities,
    customers:  state.customers,
    reps:       state.reps,
    contracts:  state.contracts,
  }));
}

// ── UTILS ──────────────────────────────────────────
const uid    = () => Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
const fmt    = n  => n ? '₩' + Number(n).toLocaleString() : '₩0';
const today  = () => new Date().toISOString().slice(0, 10);
const fmtDate = d => {
  if (!d) return '-';
  const dt = new Date(d + 'T00:00:00');
  return `${dt.getMonth() + 1}/${dt.getDate()}`;
};

const TYPE_LABEL  = { call:'전화', visit:'방문', proposal:'제안', contract:'계약', followup:'팔로업', demo:'데모', email:'이메일' };
const TYPE_EMOJI  = { call:'📞', visit:'🚗', proposal:'📄', contract:'✍️', followup:'🔔', demo:'🤖', email:'📧' };
const STAGE_LABEL = { lead:'리드발굴', contact:'초기접촉', proposal:'제안중', negotiation:'협상중', close:'계약완료' };
const STAGE_COLOR = { lead:'tag-gray', contact:'tag-blue', proposal:'tag-yellow', negotiation:'tag-red', close:'tag-green' };
const CUST_LABEL  = { prospect:'잠재', active:'거래중', vip:'VIP', inactive:'휴면' };
const CUST_COLOR  = { prospect:'tag-blue', active:'tag-green', vip:'tag-yellow', inactive:'tag-gray' };
const CON_LABEL   = { active:'진행중', pending:'수금대기', completed:'완료', cancelled:'취소' };
const CON_COLOR   = { active:'tag-blue', pending:'tag-yellow', completed:'tag-green', cancelled:'tag-gray' };

function showToast(msg, color = 'var(--green)') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.style.background = color;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

// ── NAVIGATION ──────────────────────────────────────
function showSection(id) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('section-' + id).classList.add('active');
  const order = ['dashboard','activity','customers','pipeline','reps','contracts'];
  const idx = order.indexOf(id);
  if (idx >= 0) document.querySelectorAll('.nav-item')[idx].classList.add('active');
  state.currentSection = id;
  renderSection(id);
}

function renderSection(id) {
  const map = {
    dashboard: renderDashboard,
    activity:  renderActivities,
    customers: renderCustomers,
    pipeline:  renderPipeline,
    reps:      renderReps,
    contracts: renderContracts,
  };
  if (map[id]) map[id]();
}

// ── MODAL ──────────────────────────────────────────
function openModal(id) {
  populateSelects();
  document.getElementById(id).classList.add('open');
}
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}
function openActivityModal() {
  document.getElementById('act-date').value = today();
  document.getElementById('act-customer-input-wrap').style.display = 'none';
  openModal('activityModal');
}
function openActivityModalForRep(repId) {
  document.getElementById('act-date').value = today();
  openModal('activityModal');
  setTimeout(() => { document.getElementById('act-rep').value = repId; }, 100);
}

document.addEventListener('DOMContentLoaded', () => {
  // Close modal on backdrop click
  document.querySelectorAll('.modal-overlay').forEach(m => {
    m.addEventListener('click', e => { if (e.target === m) closeModal(m.id); });
  });
  // Customer select toggle
  document.addEventListener('change', e => {
    if (e.target.id === 'act-customer') {
      document.getElementById('act-customer-input-wrap').style.display =
        e.target.value === '__new__' ? 'block' : 'none';
    }
  });
});

// ── POPULATE SELECTS ───────────────────────────────
function populateSelects() {
  ['act-rep','cust-rep','con-rep','filter-rep'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const isFilter = id === 'filter-rep';
    el.innerHTML = isFilter ? '<option value="all">전체</option>' : '<option value="">선택하세요</option>';
    state.reps.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = r.name + (r.region ? ` (${r.region})` : '');
      el.appendChild(opt);
    });
  });

  ['act-customer','con-customer'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = '<option value="">선택하세요</option><option value="__new__">+ 신규 고객사 직접입력</option>';
    state.customers.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      el.appendChild(opt);
    });
  });
}

// ── SAVE: ACTIVITY ─────────────────────────────────
function saveActivity() {
  const type  = document.getElementById('act-type').value;
  const date  = document.getElementById('act-date').value;
  const repId = document.getElementById('act-rep').value;
  const note  = document.getElementById('act-note').value.trim();
  if (!type || !date || !repId || !note) { showToast('필수 항목을 입력해주세요', 'var(--red)'); return; }

  let customerName = '';
  const custSel = document.getElementById('act-customer').value;
  if (custSel === '__new__') {
    customerName = document.getElementById('act-customer-input').value.trim();
    if (customerName) {
      state.customers.push({ id: uid(), name: customerName, type: 'prospect', industry: 'other', repId, memo: '' });
    }
  } else if (custSel) {
    const c = state.customers.find(x => x.id === custSel);
    if (c) customerName = c.name;
  }

  const rep = state.reps.find(r => r.id === repId);
  state.activities.unshift({
    id: uid(), type, date, repId,
    repName: rep ? rep.name : '',
    customerId: custSel !== '__new__' ? custSel : '',
    customerName,
    contact:    document.getElementById('act-contact').value,
    stage:      document.getElementById('act-stage').value,
    amount:     Number(document.getElementById('act-amount').value) || 0,
    note,
    nextAction: document.getElementById('act-next').value,
    nextDate:   document.getElementById('act-next-date').value,
    createdAt:  new Date().toISOString(),
  });

  saveState();
  closeModal('activityModal');
  clearForm(['act-type','act-date','act-rep','act-customer','act-contact','act-stage','act-amount','act-note','act-next','act-next-date']);
  document.getElementById('act-customer-input').value = '';
  document.getElementById('act-customer-input-wrap').style.display = 'none';
  showToast('✅ 활동이 저장되었습니다');
  renderDashboard();
  if (state.currentSection === 'activity') renderActivities();
}

// ── SAVE: CUSTOMER ─────────────────────────────────
function saveCustomer() {
  const name = document.getElementById('cust-name').value.trim();
  if (!name) { showToast('회사명을 입력해주세요', 'var(--red)'); return; }
  state.customers.push({
    id: uid(), name,
    type:         document.getElementById('cust-type').value,
    industry:     document.getElementById('cust-industry').value,
    repId:        document.getElementById('cust-rep').value,
    contactName:  document.getElementById('cust-contact-name').value,
    contactTitle: document.getElementById('cust-contact-title').value,
    phone:        document.getElementById('cust-phone').value,
    email:        document.getElementById('cust-email').value,
    address:      document.getElementById('cust-address').value,
    memo:         document.getElementById('cust-memo').value,
    createdAt:    new Date().toISOString(),
  });
  saveState();
  closeModal('customerModal');
  clearForm(['cust-name','cust-contact-name','cust-contact-title','cust-phone','cust-email','cust-address','cust-memo']);
  showToast('✅ 고객사가 등록되었습니다');
  if (state.currentSection === 'customers') renderCustomers();
}

// ── SAVE: REP ──────────────────────────────────────
function saveRep() {
  const name = document.getElementById('rep-name').value.trim();
  if (!name) { showToast('이름을 입력해주세요', 'var(--red)'); return; }
  state.reps.push({
    id: uid(), name,
    title:     document.getElementById('rep-title').value,
    region:    document.getElementById('rep-region').value,
    phone:     document.getElementById('rep-phone').value,
    email:     document.getElementById('rep-email').value,
    target:    Number(document.getElementById('rep-target').value) || 0,
    createdAt: new Date().toISOString(),
  });
  saveState();
  closeModal('repModal');
  clearForm(['rep-name','rep-title','rep-phone','rep-email','rep-target']);
  showToast('✅ 담당자가 등록되었습니다');
  if (state.currentSection === 'reps') renderReps();
}

// ── SAVE: CONTRACT ─────────────────────────────────
function saveContract() {
  const custId  = document.getElementById('con-customer').value;
  const product = document.getElementById('con-product').value.trim();
  if (!custId || !product) { showToast('필수 항목을 입력해주세요', 'var(--red)'); return; }
  const cust   = state.customers.find(c => c.id === custId);
  const qty    = Number(document.getElementById('con-qty').value) || 1;
  const price  = Number(document.getElementById('con-price').value) || 0;
  const amount = Number(document.getElementById('con-amount').value) || (qty * price);
  const repId  = document.getElementById('con-rep').value;
  const rep    = state.reps.find(r => r.id === repId);
  state.contracts.push({
    id: uid(),
    customerId:   custId,
    customerName: cust ? cust.name : '',
    product, qty, price, amount,
    date:      document.getElementById('con-date').value,
    delivery:  document.getElementById('con-delivery').value,
    status:    document.getElementById('con-status').value,
    repId,
    repName:   rep ? rep.name : '',
    memo:      document.getElementById('con-memo').value,
    createdAt: new Date().toISOString(),
  });
  saveState();
  closeModal('contractModal');
  showToast('✅ 계약이 등록되었습니다');
  if (state.currentSection === 'contracts') renderContracts();
  renderDashboard();
}

function clearForm(ids) {
  ids.forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
}

// ── RENDER: DASHBOARD ──────────────────────────────
function renderDashboard() {
  const now       = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay());

  const monthActs      = state.activities.filter(a => a.date?.startsWith(thisMonth));
  const weekActs       = state.activities.filter(a => a.date && new Date(a.date) >= weekStart);
  const monthContracts = state.contracts.filter(c => c.date?.startsWith(thisMonth));
  const monthSales     = monthContracts.reduce((s, c) => s + (c.amount || 0), 0);
  const pendingCount   = state.contracts.filter(c => c.status === 'pending').length;
  const orderCount     = monthContracts.filter(c => c.status !== 'cancelled').length;

  document.getElementById('kpi-sales').textContent      = fmt(monthSales);
  document.getElementById('kpi-orders').textContent     = orderCount + '건';
  document.getElementById('kpi-activities').textContent = monthActs.length + '건';
  document.getElementById('kpi-week-act').textContent   = weekActs.length + '건';
  document.getElementById('kpi-pending').textContent    = pendingCount + '건';

  // Recent activities
  const recentEl = document.getElementById('recent-activities');
  const recent   = state.activities.slice(0, 5);
  recentEl.innerHTML = recent.length
    ? recent.map(activityItemHTML).join('')
    : emptyHTML('📝', '기록된 활동이 없습니다');

  // Rep summary
  const repSumEl = document.getElementById('rep-summary');
  if (!state.reps.length) {
    repSumEl.innerHTML = emptyHTML('👥', '등록된 담당자가 없습니다');
    return;
  }
  repSumEl.innerHTML = state.reps.map(r => {
    const rActs  = monthActs.filter(a => a.repId === r.id).length;
    const rSales = monthContracts.filter(c => c.repId === r.id).reduce((s, c) => s + (c.amount || 0), 0);
    const prog   = r.target > 0 ? Math.min(100, Math.round(rSales / r.target * 100)) : 0;
    return `<div style="margin-bottom:10px;padding:10px;background:var(--surface2);border-radius:var(--radius);border:1px solid var(--border);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span style="font-weight:600;font-size:13px;">${r.name} <span style="color:var(--text3);font-size:11px;">${r.title || ''}</span></span>
        <span style="font-family:var(--mono);font-size:11px;color:var(--accent);">${fmt(rSales)}</span>
      </div>
      <div style="display:flex;gap:12px;font-size:11px;color:var(--text3);margin-bottom:6px;">
        <span>활동 ${rActs}건</span>${r.target ? `<span>목표 ${prog}%</span>` : ''}
      </div>
      ${r.target ? `<div class="progress-bar"><div class="progress-fill" style="width:${prog}%"></div></div>` : ''}
    </div>`;
  }).join('');
}

// ── RENDER: ACTIVITIES ─────────────────────────────
function activityItemHTML(a) {
  return `<div class="activity-item">
    <div class="activity-dot ${a.type}"></div>
    <div style="flex:1;">
      <div class="activity-title">${TYPE_EMOJI[a.type] || '📝'} ${TYPE_LABEL[a.type] || a.type} · ${a.customerName || '미지정'}</div>
      <div class="activity-meta">${fmtDate(a.date)} · ${a.repName || ''} ${a.contact ? '· ' + a.contact : ''}</div>
      ${a.note ? `<div class="activity-note">${a.note}</div>` : ''}
      ${a.nextAction ? `<div style="font-size:11px;color:var(--blue);margin-top:4px;">→ ${a.nextAction} ${a.nextDate ? fmtDate(a.nextDate) : ''}</div>` : ''}
    </div>
    ${a.amount ? `<div style="font-family:var(--mono);font-size:12px;color:var(--accent);white-space:nowrap;">${fmt(a.amount)}</div>` : ''}
  </div>`;
}

function renderActivities() {
  let list = [...state.activities];
  if (state.actFilter !== 'all') list = list.filter(a => a.type === state.actFilter);
  if (state.searchAct) {
    const q = state.searchAct.toLowerCase();
    list = list.filter(a =>
      (a.customerName || '').toLowerCase().includes(q) ||
      (a.repName      || '').toLowerCase().includes(q) ||
      (a.note         || '').toLowerCase().includes(q)
    );
  }
  document.getElementById('act-count-label').textContent = `총 ${list.length}건`;
  document.getElementById('activity-list').innerHTML = list.length
    ? list.map(a => `<div class="list-item">
        <div class="list-item-header">
          <div>
            <div class="list-item-title">${TYPE_EMOJI[a.type] || '📝'} ${a.customerName || '미지정'}</div>
            <div style="font-size:12px;color:var(--text3);margin-top:2px;">${a.date} · ${a.repName || '담당자미정'}</div>
          </div>
          ${a.amount ? `<div style="font-family:var(--mono);font-size:13px;color:var(--accent);">${fmt(a.amount)}</div>` : ''}
        </div>
        <div class="list-item-meta">
          <span class="meta-tag tag-blue">${TYPE_LABEL[a.type] || a.type}</span>
          <span class="meta-tag ${STAGE_COLOR[a.stage] || 'tag-gray'}">${STAGE_LABEL[a.stage] || a.stage}</span>
          ${a.contact ? `<span class="meta-tag tag-gray">${a.contact}</span>` : ''}
        </div>
        ${a.note ? `<div style="font-size:12px;color:var(--text2);margin-top:8px;padding:8px;background:var(--surface);border-radius:6px;">${a.note}</div>` : ''}
        ${a.nextAction ? `<div style="font-size:11px;color:var(--blue);margin-top:6px;">→ ${a.nextAction} ${a.nextDate ? '(' + a.nextDate + ')' : ''}</div>` : ''}
      </div>`).join('')
    : emptyHTML('📝', '활동 기록이 없습니다');
}

function filterActivities(type, el) {
  state.actFilter = type;
  document.querySelectorAll('#section-activity .sub-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  renderActivities();
}
function searchActivities(q) { state.searchAct = q; renderActivities(); }

// ── RENDER: CUSTOMERS ──────────────────────────────
function renderCustomers() {
  let list = [...state.customers];
  if (state.custFilter !== 'all') list = list.filter(c => c.type === state.custFilter);
  if (state.searchCust) {
    const q = state.searchCust.toLowerCase();
    list = list.filter(c =>
      (c.name        || '').toLowerCase().includes(q) ||
      (c.contactName || '').toLowerCase().includes(q)
    );
  }
  document.getElementById('cust-count-label').textContent = `총 ${list.length}개사`;
  document.getElementById('customer-list').innerHTML = list.length
    ? list.map(c => {
        const rep        = state.reps.find(r => r.id === c.repId);
        const actCount   = state.activities.filter(a => a.customerId === c.id || a.customerName === c.name).length;
        const contractAmt = state.contracts.filter(x => x.customerId === c.id).reduce((s, x) => s + (x.amount || 0), 0);
        return `<div class="list-item">
          <div class="list-item-header">
            <div>
              <div class="list-item-title">🏢 ${c.name}</div>
              <div style="font-size:12px;color:var(--text3);margin-top:2px;">${c.contactName || ''} ${c.contactTitle ? '· ' + c.contactTitle : ''}</div>
            </div>
            ${contractAmt ? `<div style="font-family:var(--mono);font-size:12px;color:var(--accent);">${fmt(contractAmt)}</div>` : ''}
          </div>
          <div class="list-item-meta">
            <span class="meta-tag ${CUST_COLOR[c.type] || 'tag-gray'}">${CUST_LABEL[c.type] || c.type}</span>
            ${rep ? `<span class="meta-tag tag-gray">담당: ${rep.name}</span>` : ''}
            <span class="meta-tag tag-gray">활동 ${actCount}건</span>
          </div>
          ${c.phone ? `<div style="font-size:12px;color:var(--text2);margin-top:6px;">📞 ${c.phone}</div>` : ''}
          ${c.memo  ? `<div style="font-size:11px;color:var(--text3);margin-top:4px;">${c.memo}</div>` : ''}
        </div>`;
      }).join('')
    : emptyHTML('🏢', '등록된 고객사가 없습니다');
}

function filterCustomers(type, el) {
  state.custFilter = type;
  document.querySelectorAll('#section-customers .sub-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  renderCustomers();
}
function searchCustomers(q) { state.searchCust = q; renderCustomers(); }

// ── RENDER: PIPELINE ───────────────────────────────
function renderPipeline() {
  const stages = [
    { key:'lead', label:'리드발굴' }, { key:'contact', label:'초기접촉' },
    { key:'proposal', label:'제안중' }, { key:'negotiation', label:'협상중' },
    { key:'close', label:'계약완료' },
  ];

  // Latest deal per customer+rep
  const pipelineMap = {};
  state.activities.filter(a => a.amount > 0).forEach(a => {
    const key = (a.customerId || a.customerName) + '_' + a.repId;
    if (!pipelineMap[key] || new Date(a.createdAt) > new Date(pipelineMap[key].createdAt))
      pipelineMap[key] = a;
  });
  const deals    = Object.values(pipelineMap);
  const totalAmt = deals.reduce((s, d) => s + (d.amount || 0), 0);

  document.getElementById('pipeline-total').textContent = `총 예상매출 ${fmt(totalAmt)}`;
  document.getElementById('pipeline-board').innerHTML = stages.map(s => {
    const sDeals = deals.filter(d => d.stage === s.key);
    return `<div class="pipeline-col">
      <div class="pipeline-header">${s.label}<span>${sDeals.length}</span></div>
      ${sDeals.map(d => `<div class="pipeline-card">
        <div class="pipeline-card-name">${d.customerName || '미지정'}</div>
        <div class="pipeline-card-amount">${fmt(d.amount)}</div>
        <div style="font-size:10px;color:var(--text3);margin-top:3px;">${d.repName || ''} · ${fmtDate(d.date)}</div>
      </div>`).join('')}
    </div>`;
  }).join('');

  document.getElementById('pipeline-list').innerHTML = deals.length
    ? deals.map(d => `<div class="list-item">
        <div class="list-item-header">
          <div>
            <div class="list-item-title">${d.customerName || '미지정'}</div>
            <div style="font-size:12px;color:var(--text3);margin-top:2px;">${d.repName || ''} · ${d.date || ''}</div>
          </div>
          <div style="font-family:var(--mono);font-size:13px;color:var(--accent);">${fmt(d.amount)}</div>
        </div>
        <div class="list-item-meta">
          <span class="meta-tag ${STAGE_COLOR[d.stage] || 'tag-gray'}">${STAGE_LABEL[d.stage] || d.stage}</span>
          <span class="meta-tag tag-blue">${TYPE_LABEL[d.type] || d.type}</span>
        </div>
      </div>`).join('')
    : emptyHTML('🔄', '예상금액이 입력된 활동이 없습니다');
}

// ── RENDER: REPS ───────────────────────────────────
function renderReps() {
  document.getElementById('rep-count-label').textContent = `총 ${state.reps.length}명`;
  const now       = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  document.getElementById('rep-list').innerHTML = state.reps.length
    ? state.reps.map(r => {
        const acts       = state.activities.filter(a => a.repId === r.id);
        const monthActs  = acts.filter(a => a.date?.startsWith(thisMonth));
        const monthSales = state.contracts.filter(c => c.repId === r.id && c.date?.startsWith(thisMonth)).reduce((s, c) => s + (c.amount || 0), 0);
        const custCount  = new Set(acts.map(a => a.customerId || a.customerName).filter(Boolean)).size;
        const prog       = r.target > 0 ? Math.min(100, Math.round(monthSales / r.target * 100)) : 0;
        return `<div class="rep-card">
          <div class="rep-header">
            <div class="rep-avatar">${r.name.charAt(0)}</div>
            <div class="rep-info">
              <div class="rep-name">${r.name} <span style="color:var(--text3);font-size:11px;font-family:var(--mono);">${r.title || ''}</span></div>
              <div class="rep-role">${r.region || ''} ${r.phone ? '· ' + r.phone : ''}</div>
            </div>
            <button class="btn btn-ghost btn-sm" onclick="openActivityModalForRep('${r.id}')">기록추가</button>
          </div>
          <div class="rep-stats">
            <div class="rep-stat"><div class="rep-stat-val">${monthActs.length}</div><div class="rep-stat-label">이달 활동</div></div>
            <div class="rep-stat"><div class="rep-stat-val">${custCount}</div><div class="rep-stat-label">담당 고객</div></div>
            <div class="rep-stat"><div class="rep-stat-val" style="font-size:12px;">${fmt(monthSales)}</div><div class="rep-stat-label">이달 매출</div></div>
          </div>
          ${r.target ? `<div style="margin-top:10px;">
            <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text3);margin-bottom:4px;">
              <span>목표 달성률</span><span>${prog}% / ${fmt(r.target)}</span>
            </div>
            <div class="progress-bar"><div class="progress-fill" style="width:${prog}%;background:${prog >= 100 ? 'var(--green)' : 'var(--accent)'}"></div></div>
          </div>` : ''}
        </div>`;
      }).join('')
    : emptyHTML('👥', '등록된 담당자가 없습니다');
}

// ── RENDER: CONTRACTS ──────────────────────────────
function renderContracts() {
  let list = [...state.contracts].sort((a, b) => (b.date || '') > (a.date || '') ? 1 : -1);
  if (state.contractFilter !== 'all') list = list.filter(c => c.status === state.contractFilter);
  document.getElementById('contract-count-label').textContent = `총 ${list.length}건`;
  document.getElementById('contract-list').innerHTML = list.length
    ? list.map(c => `<div class="list-item">
        <div class="list-item-header">
          <div>
            <div class="list-item-title">📋 ${c.customerName}</div>
            <div style="font-size:12px;color:var(--text3);margin-top:2px;">${c.product} · ${c.qty || 1}대 · ${c.date || ''}</div>
          </div>
          <div style="font-family:var(--mono);font-size:14px;color:var(--accent);font-weight:700;">${fmt(c.amount)}</div>
        </div>
        <div class="list-item-meta">
          <span class="meta-tag ${CON_COLOR[c.status] || 'tag-gray'}">${CON_LABEL[c.status] || c.status}</span>
          ${c.repName  ? `<span class="meta-tag tag-gray">담당: ${c.repName}</span>` : ''}
          ${c.delivery ? `<span class="meta-tag tag-gray">납기: ${c.delivery}</span>` : ''}
        </div>
        ${c.memo ? `<div style="font-size:11px;color:var(--text3);margin-top:6px;">${c.memo}</div>` : ''}
      </div>`).join('')
    : emptyHTML('📋', '등록된 계약이 없습니다');
}

function filterContracts(type, el) {
  state.contractFilter = type;
  document.querySelectorAll('#section-contracts .sub-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  renderContracts();
}

function applyFilter() { closeModal('filterModal'); showToast('필터가 적용되었습니다'); }

// ── HELPERS ────────────────────────────────────────
function emptyHTML(icon, text) {
  return `<div class="empty"><div class="empty-icon">${icon}</div><div class="empty-text">${text}</div></div>`;
}

function updateHeaderDate() {
  const now  = new Date();
  const days = ['일','월','화','수','목','금','토'];
  document.getElementById('headerDate').textContent =
    `${now.getMonth() + 1}/${now.getDate()}(${days[now.getDay()]})`;
}

// ── INIT ───────────────────────────────────────────
loadState();
updateHeaderDate();

// Demo reps if empty
if (!state.reps.length) {
  const demoReps = [
    { name:'이민우', title:'팀장' }, { name:'김일학', title:'프로' },
    { name:'이효길', title:'과장' }, { name:'한상우', title:'과장' },
    { name:'임우형', title:'과장' },
  ];
  demoReps.forEach(r => state.reps.push({ id: uid(), ...r, region:'', phone:'', email:'', target:0, createdAt: new Date().toISOString() }));
  saveState();
}

renderDashboard();
