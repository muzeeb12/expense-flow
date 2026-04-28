/* ===== ExpenseFlow - App Logic ===== */
(function () {
  'use strict';

  // ===== DATA STORE =====
  const KEYS = { expenses: 'ef_expenses', incomes: 'ef_incomes', savings: 'ef_savings', budget: 'ef_budget' };

  function load(key) { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } }
  function save(key, data) { localStorage.setItem(key, JSON.stringify(data)); }
  function loadObj(key) { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } }
  function saveObj(key, data) { localStorage.setItem(key, JSON.stringify(data)); }

  let expenses = load(KEYS.expenses);
  let incomes = load(KEYS.incomes);
  let savings = load(KEYS.savings);
  let budget = loadObj(KEYS.budget);

  // ===== HELPERS =====
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const fmt = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const today = () => new Date().toISOString().split('T')[0];
  const currentMonth = () => new Date().toISOString().slice(0, 7);
  const catEmoji = { Food: '🍔', Transport: '🚗', Shopping: '🛍️', Bills: '💡', Entertainment: '🎬', Health: '🏥', Education: '📚', Other: '📦', Salary: '💼', Freelance: '💻', Investment: '📈', Business: '🏢', Gift: '🎁' };

  function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // ===== NAVIGATION =====
  const navLinks = $$('.nav-link');
  const pages = $$('.page');
  const sidebar = $('#sidebar');
  const hamburger = $('#hamburger');

  function navigateTo(pageName) {
    pages.forEach(p => p.classList.remove('active'));
    navLinks.forEach(l => l.classList.remove('active'));
    $(`#page-${pageName}`).classList.add('active');
    $(`[data-page="${pageName}"]`).classList.add('active');
    sidebar.classList.remove('open');
    refreshPage(pageName);
  }

  navLinks.forEach(link => {
    link.addEventListener('click', (e) => { e.preventDefault(); navigateTo(link.dataset.page); });
  });

  hamburger.addEventListener('click', () => sidebar.classList.toggle('open'));
  document.addEventListener('click', (e) => {
    if (window.innerWidth <= 768 && !sidebar.contains(e.target) && !hamburger.contains(e.target)) {
      sidebar.classList.remove('open');
    }
  });

  // ===== TOAST =====
  function toast(msg, type = 'success') {
    const container = $('#toast-container');
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.textContent = msg;
    container.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3000);
  }

  // ===== CONFIRM MODAL =====
  function confirmAction(title, message) {
    return new Promise((resolve) => {
      const modal = $('#confirm-modal');
      $('#confirm-title').textContent = title;
      $('#confirm-message').textContent = message;
      modal.classList.remove('hidden');
      const ok = () => { modal.classList.add('hidden'); cleanup(); resolve(true); };
      const cancel = () => { modal.classList.add('hidden'); cleanup(); resolve(false); };
      const cleanup = () => { $('#confirm-ok').removeEventListener('click', ok); $('#confirm-cancel').removeEventListener('click', cancel); };
      $('#confirm-ok').addEventListener('click', ok);
      $('#confirm-cancel').addEventListener('click', cancel);
    });
  }

  // ===== BUDGET ALERTS =====
  function checkBudgetAlerts() {
    const banner = $('#alert-banner');
    const alertText = $('#alert-text');
    if (!budget.amount || budget.amount <= 0) { banner.classList.add('hidden'); return; }

    const month = budget.month || currentMonth();
    const monthExpenses = expenses.filter(e => e.date && e.date.startsWith(month));
    const spent = monthExpenses.reduce((s, e) => s + Number(e.amount), 0);
    const pct = (spent / budget.amount) * 100;
    const threshold = budget.threshold || 75;

    banner.classList.remove('hidden', 'warning', 'danger', 'over');
    if (pct >= 100) {
      banner.classList.add('over');
      alertText.textContent = `🚨 Budget exceeded! You've spent ${fmt(spent)} of ${fmt(budget.amount)} (${pct.toFixed(0)}%)`;
    } else if (pct >= 90) {
      banner.classList.add('danger');
      alertText.textContent = `⚠️ Critical! ${pct.toFixed(0)}% of your budget used. Only ${fmt(budget.amount - spent)} remaining!`;
    } else if (pct >= threshold) {
      banner.classList.add('warning');
      alertText.textContent = `⚡ Heads up! You've used ${pct.toFixed(0)}% of your monthly budget.`;
    } else {
      banner.classList.add('hidden');
    }
  }

  $('#alert-close').addEventListener('click', () => $('#alert-banner').classList.add('hidden'));

  // ===== DASHBOARD =====
  let expenseChart, incomeExpenseChart, budgetRingChart;

  function refreshDashboard() {
    const month = currentMonth();
    const monthExp = expenses.filter(e => e.date && e.date.startsWith(month));
    const monthInc = incomes.filter(i => i.date && i.date.startsWith(month));
    const totalIncome = monthInc.reduce((s, i) => s + Number(i.amount), 0);
    const totalExpenses = monthExp.reduce((s, e) => s + Number(e.amount), 0);
    const totalSaved = savings.reduce((s, g) => s + Number(g.current || 0), 0);
    const budgetLeft = (budget.amount || 0) - totalExpenses;

    $('#total-income').textContent = fmt(totalIncome);
    $('#total-expenses').textContent = fmt(totalExpenses);
    $('#total-savings').textContent = fmt(totalSaved);
    $('#budget-remaining').textContent = fmt(Math.max(0, budgetLeft));
    $('#dashboard-date').textContent = new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    // Budget progress
    const budgetAmt = budget.amount || 0;
    const pct = budgetAmt > 0 ? Math.min(100, (totalExpenses / budgetAmt) * 100) : 0;
    const bar = $('#budget-progress-bar');
    bar.style.width = pct + '%';
    $('#budget-progress-text').textContent = pct.toFixed(0) + '%';
    bar.classList.remove('warning', 'danger');
    if (pct >= 90) bar.classList.add('danger');
    else if (pct >= 75) bar.classList.add('warning');
    $('#budget-spent').textContent = fmt(totalExpenses);
    $('#budget-total-display').textContent = fmt(budgetAmt);

    checkBudgetAlerts();
    renderExpenseChart(monthExp);
    renderIncomeExpenseChart(totalIncome, totalExpenses);
    renderRecentTransactions();
  }

  function renderExpenseChart(monthExp) {
    const catData = {};
    monthExp.forEach(e => { catData[e.category] = (catData[e.category] || 0) + Number(e.amount); });
    const labels = Object.keys(catData);
    const data = Object.values(catData);
    const colors = ['#7c3aed', '#a855f7', '#ec4899', '#6366f1', '#f59e0b', '#10b981', '#3b82f6', '#f43f5e'];

    if (expenseChart) expenseChart.destroy();
    const ctx = $('#chart-expenses');
    if (!ctx || !ctx.getContext) return;
    if (labels.length === 0) { ctx.style.display = 'none'; ctx.parentElement.setAttribute('data-empty', 'No expenses this month'); return; }
    ctx.style.display = ''; ctx.parentElement.removeAttribute('data-empty');
    expenseChart = new Chart(ctx, {
      type: 'doughnut',
      data: { labels, datasets: [{ data, backgroundColor: colors.slice(0, labels.length), borderWidth: 0, hoverOffset: 8 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: '#a0a0c0', padding: 16, usePointStyle: true, pointStyleWidth: 10, font: { family: 'Inter', size: 12 } } } }, cutout: '65%' }
    });
  }

  function renderIncomeExpenseChart(income, expense) {
    if (incomeExpenseChart) incomeExpenseChart.destroy();
    const ctx = $('#chart-income-expense');
    if (!ctx.getContext) return;
    incomeExpenseChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Income', 'Expenses', 'Net'],
        datasets: [{ data: [income, expense, income - expense], backgroundColor: ['rgba(16,185,129,0.6)', 'rgba(239,68,68,0.6)', income - expense >= 0 ? 'rgba(124,58,237,0.6)' : 'rgba(245,158,11,0.6)'], borderRadius: 8, borderWidth: 0 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#a0a0c0', font: { family: 'Inter' } } },
          x: { grid: { display: false }, ticks: { color: '#a0a0c0', font: { family: 'Inter' } } }
        }
      }
    });
  }

  function renderRecentTransactions() {
    const container = $('#recent-transactions');
    const all = [
      ...expenses.map(e => ({ ...e, type: 'expense' })),
      ...incomes.map(i => ({ ...i, type: 'income', category: i.category, title: i.source }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 8);

    if (all.length === 0) { container.innerHTML = '<div class="empty-state"><p>No transactions yet. Start tracking!</p></div>'; return; }
    container.innerHTML = all.map(t => `
      <div class="transaction-item">
        <div class="txn-icon ${t.type}">${catEmoji[t.category] || '📦'}</div>
        <div class="txn-details">
          <div class="txn-title">${t.title || t.source || 'Untitled'}</div>
          <div class="txn-meta">${t.category} • ${new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div>
        </div>
        <div class="txn-amount ${t.type === 'expense' ? 'negative' : 'positive'}">${t.type === 'expense' ? '-' : '+'}${fmt(t.amount)}</div>
      </div>
    `).join('');
  }

  // ===== DAILY TRACKER =====
  const formExpense = $('#form-expense');
  const filterDate = $('#filter-expense-date');
  filterDate.value = today();

  $('#expense-date').value = today();

  formExpense.addEventListener('submit', (e) => {
    e.preventDefault();
    const entry = {
      id: genId(),
      title: $('#expense-title').value.trim(),
      amount: parseFloat($('#expense-amount').value),
      category: $('#expense-category').value,
      date: $('#expense-date').value
    };
    expenses.push(entry);
    save(KEYS.expenses, expenses);
    formExpense.reset();
    $('#expense-date').value = today();
    toast('Expense added!');
    refreshDaily();
    checkBudgetAlerts();

    // Check if this triggers a budget alert
    if (budget.amount > 0) {
      const month = (budget.month || currentMonth());
      const monthExp = expenses.filter(ex => ex.date && ex.date.startsWith(month));
      const spent = monthExp.reduce((s, ex) => s + Number(ex.amount), 0);
      const pct = (spent / budget.amount) * 100;
      if (pct >= 100) toast('🚨 Budget exceeded!', 'error');
      else if (pct >= 90) toast('⚠️ 90% of budget used!', 'warning');
      else if (pct >= (budget.threshold || 75)) toast('⚡ Approaching budget limit!', 'warning');
    }
  });

  filterDate.addEventListener('change', refreshDaily);

  function refreshDaily() {
    const date = filterDate.value || today();
    const dayExp = expenses.filter(e => e.date === date).sort((a, b) => b.id.localeCompare(a.id));
    const container = $('#expense-list');
    const total = dayExp.reduce((s, e) => s + Number(e.amount), 0);
    $('#daily-total-amount').textContent = fmt(total);

    if (dayExp.length === 0) { container.innerHTML = '<div class="empty-state"><p>No expenses on this date.</p></div>'; return; }
    container.innerHTML = dayExp.map(e => `
      <div class="transaction-item">
        <div class="txn-icon expense">${catEmoji[e.category] || '📦'}</div>
        <div class="txn-details">
          <div class="txn-title">${e.title}</div>
          <div class="txn-meta">${e.category}</div>
        </div>
        <div class="txn-amount negative">-${fmt(e.amount)}</div>
        <button class="txn-delete" data-id="${e.id}" data-type="expense" title="Delete">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    `).join('');
  }

  // ===== BUDGET =====
  const formBudget = $('#form-budget');
  $('#budget-month').value = currentMonth();
  const thresholdSlider = $('#alert-threshold');
  thresholdSlider.addEventListener('input', () => { $('#threshold-value').textContent = thresholdSlider.value + '%'; });

  if (budget.amount) {
    $('#budget-amount').value = budget.amount;
    if (budget.month) $('#budget-month').value = budget.month;
    if (budget.threshold) { thresholdSlider.value = budget.threshold; $('#threshold-value').textContent = budget.threshold + '%'; }
  }

  formBudget.addEventListener('submit', (e) => {
    e.preventDefault();
    budget = { amount: parseFloat($('#budget-amount').value), month: $('#budget-month').value, threshold: parseInt(thresholdSlider.value) };
    saveObj(KEYS.budget, budget);
    toast('Budget saved!');
    refreshBudget();
  });

  function refreshBudget() {
    const month = budget.month || currentMonth();
    const monthExp = expenses.filter(e => e.date && e.date.startsWith(month));
    const spent = monthExp.reduce((s, e) => s + Number(e.amount), 0);
    const remaining = Math.max(0, (budget.amount || 0) - spent);

    $('#bo-budget').textContent = fmt(budget.amount || 0);
    $('#bo-spent').textContent = fmt(spent);
    $('#bo-remaining').textContent = fmt(remaining);
    $('#bo-alert').textContent = (budget.threshold || 75) + '%';

    // Ring chart
    if (budgetRingChart) budgetRingChart.destroy();
    const ctx = $('#chart-budget-ring');
    if (ctx && ctx.getContext) {
      const pct = budget.amount > 0 ? Math.min(100, (spent / budget.amount) * 100) : 0;
      const ringColor = pct >= 90 ? '#ef4444' : pct >= 75 ? '#f59e0b' : '#7c3aed';
      budgetRingChart = new Chart(ctx, {
        type: 'doughnut',
        data: { datasets: [{ data: [pct, 100 - pct], backgroundColor: [ringColor, 'rgba(255,255,255,0.05)'], borderWidth: 0 }] },
        options: {
          responsive: true, maintainAspectRatio: true, cutout: '78%',
          plugins: {
            legend: { display: false },
            tooltip: { enabled: false }
          }
        },
        plugins: [{
          id: 'centerText',
          afterDraw(chart) {
            const { ctx: c, width, height } = chart;
            c.save();
            c.font = '700 28px Inter';
            c.fillStyle = ringColor;
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillText(pct.toFixed(0) + '%', width / 2, height / 2 - 8);
            c.font = '500 12px Inter';
            c.fillStyle = '#a0a0c0';
            c.fillText('spent', width / 2, height / 2 + 16);
            c.restore();
          }
        }]
      });
    }

    // Category breakdown
    const catContainer = $('#category-budgets');
    const catData = {};
    monthExp.forEach(e => { catData[e.category] = (catData[e.category] || 0) + Number(e.amount); });
    const totalSpent = spent || 1;
    if (Object.keys(catData).length === 0) { catContainer.innerHTML = '<div class="empty-state" style="padding:20px"><p>No spending data yet</p></div>'; return; }
    catContainer.innerHTML = Object.entries(catData).sort((a, b) => b[1] - a[1]).map(([cat, amt]) => `
      <div class="cat-budget-item">
        <span>${catEmoji[cat] || '📦'} ${cat}</span>
        <div class="cat-progress"><div class="cat-progress-fill" style="width:${(amt / totalSpent * 100).toFixed(1)}%"></div></div>
        <span>${fmt(amt)}</span>
      </div>
    `).join('');
  }

  // ===== INCOME =====
  const formIncome = $('#form-income');
  $('#income-date').value = today();

  formIncome.addEventListener('submit', (e) => {
    e.preventDefault();
    const entry = {
      id: genId(),
      source: $('#income-source').value.trim(),
      amount: parseFloat($('#income-amount').value),
      category: $('#income-category').value,
      date: $('#income-date').value
    };
    incomes.push(entry);
    save(KEYS.incomes, incomes);
    formIncome.reset();
    $('#income-date').value = today();
    toast('Income added!');
    refreshIncome();
  });

  function refreshIncome() {
    const container = $('#income-list');
    const sorted = [...incomes].sort((a, b) => new Date(b.date) - new Date(a.date));
    const total = incomes.reduce((s, i) => s + Number(i.amount), 0);
    $('#income-total-amount').textContent = fmt(total);

    if (sorted.length === 0) { container.innerHTML = '<div class="empty-state"><p>No income recorded yet.</p></div>'; return; }
    container.innerHTML = sorted.map(i => `
      <div class="transaction-item">
        <div class="txn-icon income">${catEmoji[i.category] || '📦'}</div>
        <div class="txn-details">
          <div class="txn-title">${i.source}</div>
          <div class="txn-meta">
            ${i.category} • 
            <span class="txn-date-display" data-id="${i.id}">${new Date(i.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            <button class="txn-edit-date" data-id="${i.id}" title="Edit date">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <input type="date" class="txn-date-input hidden" data-id="${i.id}" value="${i.date}">
          </div>
        </div>
        <div class="txn-amount positive">+${fmt(i.amount)}</div>
        <button class="txn-delete" data-id="${i.id}" data-type="income" title="Delete">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    `).join('');
  }

  // ===== SAVINGS =====
  const formSavings = $('#form-savings');

  formSavings.addEventListener('submit', (e) => {
    e.preventDefault();
    const goal = {
      id: genId(),
      title: $('#savings-title').value.trim(),
      target: parseFloat($('#savings-target').value),
      current: parseFloat($('#savings-current').value),
      deadline: $('#savings-deadline').value
    };
    savings.push(goal);
    save(KEYS.savings, savings);
    formSavings.reset();
    toast('Savings goal added!');
    refreshSavings();
  });

  function refreshSavings() {
    const container = $('#savings-goals-list');
    if (savings.length === 0) { container.innerHTML = '<div class="empty-state"><p>No savings goals yet. Start saving!</p></div>'; return; }
    container.innerHTML = savings.map(g => {
      const pct = g.target > 0 ? Math.min(100, (g.current / g.target) * 100) : 0;
      const daysLeft = Math.max(0, Math.ceil((new Date(g.deadline) - new Date()) / 86400000));
      return `
        <div class="savings-goal-card">
          <div class="savings-goal-header">
            <div>
              <div class="savings-goal-title">${g.title}</div>
              <div class="savings-goal-deadline">${daysLeft} days left</div>
            </div>
            <button class="txn-delete" data-id="${g.id}" data-type="savings" title="Delete">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
          <div class="savings-progress"><div class="savings-progress-fill" style="width:${pct}%"></div></div>
          <div class="savings-amounts">
            <span>Saved <strong>${fmt(g.current)}</strong></span>
            <span><strong>${pct.toFixed(0)}%</strong></span>
            <span>Goal <strong>${fmt(g.target)}</strong></span>
          </div>
          <div class="savings-actions">
            <input type="number" placeholder="Add amount" min="0" step="100" id="add-savings-${g.id}">
            <button class="btn btn-primary btn-sm" onclick="window.addToSavings('${g.id}')">+ Add</button>
          </div>
        </div>
      `;
    }).join('');
  }

  window.addToSavings = function (id) {
    const input = $(`#add-savings-${id}`);
    const val = parseFloat(input.value);
    if (!val || val <= 0) return;
    const goal = savings.find(g => g.id === id);
    if (goal) {
      goal.current = (goal.current || 0) + val;
      save(KEYS.savings, savings);
      toast(`Added ${fmt(val)} to ${goal.title}!`);
      refreshSavings();
    }
  };

  // ===== INCOME DATE EDIT HANDLER =====
  document.addEventListener('click', (e) => {
    const editBtn = e.target.closest('.txn-edit-date');
    if (!editBtn) return;
    const id = editBtn.dataset.id;
    const dateDisplay = editBtn.parentElement.querySelector(`.txn-date-display[data-id="${id}"]`);
    const dateInput = editBtn.parentElement.querySelector(`.txn-date-input[data-id="${id}"]`);
    if (dateDisplay && dateInput) {
      dateDisplay.classList.add('hidden');
      editBtn.classList.add('hidden');
      dateInput.classList.remove('hidden');
      dateInput.focus();
    }
  });

  document.addEventListener('change', (e) => {
    if (!e.target.classList.contains('txn-date-input')) return;
    const id = e.target.dataset.id;
    const newDate = e.target.value;
    if (!newDate) return;
    const income = incomes.find(i => i.id === id);
    if (income) {
      income.date = newDate;
      save(KEYS.incomes, incomes);
      toast('Income date updated!');
      refreshIncome();
    }
  });

  // ===== DELETE HANDLER =====
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('.txn-delete');
    if (!btn) return;
    const { id, type } = btn.dataset;
    const confirmed = await confirmAction('Delete Entry', 'Are you sure you want to delete this entry?');
    if (!confirmed) return;

    if (type === 'expense') {
      expenses = expenses.filter(e => e.id !== id);
      save(KEYS.expenses, expenses);
      refreshDaily();
    } else if (type === 'income') {
      incomes = incomes.filter(i => i.id !== id);
      save(KEYS.incomes, incomes);
      refreshIncome();
    } else if (type === 'savings') {
      savings = savings.filter(s => s.id !== id);
      save(KEYS.savings, savings);
      refreshSavings();
    }
    toast('Deleted!', 'error');
  });

  // ===== RESET =====
  $('#btn-reset-all').addEventListener('click', async () => {
    const confirmed = await confirmAction('Reset All Data', 'This will permanently delete ALL your data. This cannot be undone.');
    if (!confirmed) return;
    localStorage.removeItem(KEYS.expenses);
    localStorage.removeItem(KEYS.incomes);
    localStorage.removeItem(KEYS.savings);
    localStorage.removeItem(KEYS.budget);
    expenses = []; incomes = []; savings = []; budget = {};
    toast('All data cleared!', 'error');
    navigateTo('dashboard');
  });

  // ===== REFRESH PAGE =====
  function refreshPage(page) {
    switch (page) {
      case 'dashboard': refreshDashboard(); break;
      case 'daily': refreshDaily(); break;
      case 'budget': refreshBudget(); break;
      case 'income': refreshIncome(); break;
      case 'savings': refreshSavings(); break;
    }
  }

  // ===== INIT =====
  refreshDashboard();
})();
