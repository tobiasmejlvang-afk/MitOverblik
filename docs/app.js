(() => {
  'use strict';

  const STORAGE_KEY = 'mit-overblik-v1';
  const APP_VERSION = 1;
  const todayISO = () => new Date().toISOString().slice(0, 10);
  const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const clone = value => JSON.parse(JSON.stringify(value));

  const intervals = {
    once: { label: 'Én gang', monthly: 0 },
    weekly: { label: 'Ugentligt', monthly: 52 / 12 },
    biweekly: { label: 'Hver 14. dag', monthly: 26 / 12 },
    monthly: { label: 'Månedligt', monthly: 1 },
    quarterly: { label: 'Kvartalsvist', monthly: 1 / 3 },
    halfyear: { label: 'Halvårligt', monthly: 1 / 6 },
    yearly: { label: 'Årligt', monthly: 1 / 12 }
  };

  const schedules = {
    '3d': { label: '3-dages uge · 12,33 t.', days: 3, target: () => 12.33 },
    '4d': { label: '4-dages uge · 9,25 t.', days: 4, target: () => 9.25 },
    '5d': { label: '5-dages uge · 7,4 / 7,0 t.', days: 5, target: date => new Date(`${date}T12:00:00`).getDay() === 5 ? 7 : 7.4 }
  };

  const wasteTypes = ['Mad', 'Rest', 'Pap/Papir', 'Plast', 'Glas', 'Metal', 'Haveaffald', 'Storskrald'];
  const navGroups = [
    {
      title: 'Økonomi',
      items: [
        ['dashboard', '⌁', 'Overblik'],
        ['income', '◴', 'Indkomst'],
        ['budget', '◔', 'Budget & Udgifter'],
        ['debt', '▰', 'Gæld & Afdrag'],
        ['savings', '★', 'Opsparing & Ønsker'],
        ['spending', '▣', 'Indkøb & Fornøjelser'],
        ['gifts', '🎁', 'Gaver'],
        ['sales', '◇', 'Privat salg']
      ]
    },
    {
      title: 'Arbejde',
      items: [
        ['work-entry', '✓', 'Daglig registrering'],
        ['work-overview', '◫', 'Arbejds-overblik'],
        ['calendar', '▦', 'Kalender']
      ]
    },
    {
      title: 'System',
      items: [
        ['jobs', '▣', 'Job'],
        ['entities', '＋', 'Opret'],
        ['settings', '⚙', 'Indstillinger']
      ]
    }
  ];

  const pageInfo = {
    dashboard: ['ØKONOMI', 'Overblik'],
    income: ['ØKONOMI', 'Indkomst'],
    budget: ['ØKONOMI', 'Budget & Udgifter'],
    debt: ['ØKONOMI', 'Gæld & Afdrag'],
    savings: ['ØKONOMI', 'Opsparing & Ønsker'],
    spending: ['ØKONOMI', 'Indkøb & Fornøjelser'],
    gifts: ['ØKONOMI', 'Gaver'],
    sales: ['ØKONOMI', 'Privat salg'],
    'work-entry': ['ARBEJDE', 'Daglig registrering'],
    'work-overview': ['ARBEJDE', 'Arbejds-overblik'],
    calendar: ['ARBEJDE', 'Kalender'],
    jobs: ['SYSTEM', 'Job'],
    entities: ['SYSTEM', 'Opret grupper og kategorier'],
    settings: ['SYSTEM', 'Indstillinger']
  };

  const defaultState = () => ({
    version: APP_VERSION,
    createdAt: new Date().toISOString(),
    settings: {
      userName: 'Tobias',
      theme: 'dark',
      accent: '#00b8ff',
      currency: 'DKK',
      startPage: 'dashboard',
      compactMode: false
    },
    jobs: [
      {
        id: uid('job'),
        name: 'NVF Renovation',
        active: true,
        hourlyRate: 198,
        weeklyHours: 37,
        defaultSchedule: '5d',
        pieceRate: true,
        overtimePercent: 50,
        flexPercent: 16,
        taxPercent: 38,
        deductionMonthly: 5500,
        payFrequency: 'monthly',
        payDay: 31,
        payPeriodStart: todayISO(),
        pauseMinutes: 0,
        employmentType: 'Fastansat',
        vehicles: ['Scania', 'MAN'],
        notes: 'Startopsætning – alle værdier kan redigeres.'
      }
    ],
    finance: {
      incomes: [],
      expenses: [],
      debts: [],
      savings: [],
      wishes: [],
      spending: [],
      gifts: [],
      sales: []
    },
    work: {
      entries: [],
      plans: [],
      paydays: []
    },
    entities: {
      persons: [],
      stores: ['Dagligvarer', 'Tankstation'],
      webshops: [],
      categories: ['Bolig', 'Transport', 'Mad', 'Forsikring', 'Fritid', 'Arbejde']
    },
    ui: {
      workMonth: todayISO().slice(0, 7),
      spendingMonth: todayISO().slice(0, 7),
      calendarMonth: todayISO().slice(0, 7),
      settingsTab: 'appearance'
    }
  });

  let state = loadState();
  let currentPage = getInitialPage();
  let modalHandler = null;
  let confirmHandler = null;

  const el = {
    nav: document.getElementById('nav'),
    page: document.getElementById('page'),
    pageTitle: document.getElementById('pageTitle'),
    pageEyebrow: document.getElementById('pageEyebrow'),
    menuBtn: document.getElementById('menuBtn'),
    mobileOverlay: document.getElementById('mobileOverlay'),
    modal: document.getElementById('modal'),
    modalForm: document.getElementById('modalForm'),
    modalTitle: document.getElementById('modalTitle'),
    modalEyebrow: document.getElementById('modalEyebrow'),
    modalBody: document.getElementById('modalBody'),
    modalSaveBtn: document.getElementById('modalSaveBtn'),
    confirmDialog: document.getElementById('confirmDialog'),
    confirmTitle: document.getElementById('confirmTitle'),
    confirmText: document.getElementById('confirmText'),
    toastRegion: document.getElementById('toastRegion'),
    globalAddBtn: document.getElementById('globalAddBtn'),
    themeBtn: document.getElementById('themeBtn'),
    searchBtn: document.getElementById('searchBtn'),
    quickBackupBtn: document.getElementById('quickBackupBtn'),
    importInput: document.getElementById('importInput')
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return migrateState(JSON.parse(raw));
    } catch (error) {
      console.error('Kunne ikke læse gemte data', error);
      return defaultState();
    }
  }

  function migrateState(input) {
    const base = defaultState();
    const next = {
      ...base,
      ...input,
      settings: { ...base.settings, ...(input.settings || {}) },
      finance: { ...base.finance, ...(input.finance || {}) },
      work: { ...base.work, ...(input.work || {}) },
      entities: { ...base.entities, ...(input.entities || {}) },
      ui: { ...base.ui, ...(input.ui || {}) },
      jobs: Array.isArray(input.jobs) ? input.jobs : base.jobs
    };
    next.version = APP_VERSION;
    return next;
  }

  function saveState({ render = true } = {}) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    applyTheme();
    if (render) renderPage();
  }

  function getInitialPage() {
    const hash = location.hash.replace('#/', '');
    const valid = Object.prototype.hasOwnProperty.call(pageInfo, hash);
    return valid ? hash : state.settings.startPage || 'dashboard';
  }

  function navigate(page) {
    if (!pageInfo[page]) page = 'dashboard';
    currentPage = page;
    history.replaceState(null, '', `#/${page}`);
    document.body.classList.remove('nav-open');
    renderNav();
    renderPage();
    document.getElementById('main').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function applyTheme() {
    document.documentElement.dataset.theme = state.settings.theme || 'dark';
    document.documentElement.style.setProperty('--primary', state.settings.accent || '#00b8ff');
    document.querySelector('meta[name="theme-color"]').setAttribute('content', state.settings.accent || '#00b8ff');
  }

  function renderNav() {
    const counts = {
      income: state.finance.incomes.length,
      debt: state.finance.debts.filter(x => Number(x.remaining) > 0).length,
      gifts: state.finance.gifts.filter(x => x.status !== 'bought').length,
      sales: state.finance.sales.filter(x => x.status !== 'sold').length,
      'work-entry': state.work.entries.filter(x => x.date?.startsWith(todayISO().slice(0, 7))).length,
      jobs: state.jobs.length
    };
    el.nav.innerHTML = navGroups.map(group => `
      <div class="nav-section">${escapeHTML(group.title)}</div>
      ${group.items.map(([id, icon, label]) => `
        <button class="nav-item ${currentPage === id ? 'active' : ''}" type="button" data-page="${id}">
          <span class="nav-icon" aria-hidden="true">${icon}</span>
          <span class="nav-label">${escapeHTML(label)}</span>
          ${counts[id] ? `<span class="nav-badge">${counts[id]}</span>` : '<span></span>'}
        </button>
      `).join('')}
    `).join('');
  }

  function renderPage() {
    const [eyebrow, title] = pageInfo[currentPage];
    el.pageEyebrow.textContent = eyebrow;
    el.pageTitle.textContent = title;
    const renderer = renderers[currentPage] || renderDashboard;
    el.page.innerHTML = renderer();
  }

  const renderers = {
    dashboard: renderDashboard,
    income: renderIncome,
    budget: renderBudget,
    debt: renderDebt,
    savings: renderSavings,
    spending: renderSpending,
    gifts: renderGifts,
    sales: renderSales,
    'work-entry': renderWorkEntry,
    'work-overview': renderWorkOverview,
    calendar: renderCalendar,
    jobs: renderJobs,
    entities: renderEntities,
    settings: renderSettings
  };

  function pageHero(title, text, actions = '') {
    return `<section class="page-hero"><div><h2>${escapeHTML(title)}</h2><p>${escapeHTML(text)}</p></div><div class="hero-actions">${actions}</div></section>`;
  }

  function emptyState(icon, text, actionLabel = '', action = '') {
    return `<div class="card-empty"><div class="empty-icon">${icon}</div><p>${escapeHTML(text)}</p>${actionLabel ? `<button class="secondary-btn" data-action="${action}" type="button">${escapeHTML(actionLabel)}</button>` : ''}</div>`;
  }

  function renderDashboard() {
    const f = financeSummary();
    const monthEntries = getWorkEntriesForMonth(todayISO().slice(0, 7));
    const work = workSummary(monthEntries);
    const recentSpending = [...state.finance.spending].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 5);
    const recentWork = [...monthEntries].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 5);
    const savingsTotal = sum(state.finance.savings, x => num(x.current));
    const savingsTarget = sum(state.finance.savings, x => num(x.target));
    const savingsPct = savingsTarget ? Math.min(100, savingsTotal / savingsTarget * 100) : 0;
    const budgetUsedPct = f.availableBeforeVariable > 0 ? Math.min(100, (f.spending + f.enjoyment) / f.availableBeforeVariable * 100) : 0;

    return `
      ${pageHero('Ro i maven – samlet ét sted', 'Se økonomi, rådighedsbeløb, gæld, opsparing, arbejdstimer og forventet løn uden at hoppe rundt mellem regneark og løse noter.', `
        <button class="secondary-btn" data-action="export-data" type="button">⇩ Sikkerhedskopi</button>
        <button class="primary-btn" data-action="add-work" type="button">＋ Registrér arbejdsdag</button>
      `)}

      <section class="grid stats">
        ${statCard('Månedlig indkomst', money(f.income), 'Beregnet ud fra aktive indkomster', '↗', 'good')}
        ${statCard('Faste udgifter', money(f.fixedExpenses + f.debtPayments), 'Inkl. månedlige afdrag', '◔', 'warn')}
        ${statCard('Rådighedsbeløb', money(f.disposable), 'Efter udgifter, afdrag og opsparing', '✓', f.disposable >= 0 ? 'good' : 'danger')}
        ${statCard('Løn – denne måned', money(work.gross), `${hours(work.paidHours)} lønnede timer`, '▣', '')}
      </section>

      <section class="grid dashboard">
        <article class="card">
          <div class="card-header"><div><h3>Månedens økonomi</h3><p>Indtægter mod planlagte og faktiske udgifter</p></div><span class="badge ${f.disposable >= 0 ? 'good' : 'danger'}">${f.disposable >= 0 ? 'På rette spor' : 'Kræver blik'}</span></div>
          <div class="card-body">
            <div class="money-flow">
              ${flowRow('Indkomst', f.income, f.income, false)}
              ${flowRow('Faste udgifter', f.fixedExpenses, f.income, true)}
              ${flowRow('Afdrag', f.debtPayments, f.income, true)}
              ${flowRow('Opsparing', f.savingsContrib, f.income, true)}
              ${flowRow('Forbrug', f.spending + f.enjoyment, f.income, true)}
            </div>
            <div class="callout mt-2"><span class="callout-icon">✓</span><div><strong>${f.disposable >= 0 ? 'Der er luft i økonomien' : 'Budgettet er presset'}</strong><p>${f.disposable >= 0 ? `Du har cirka ${money(f.disposable)} tilbage efter de registrerede poster.` : `Der mangler cirka ${money(Math.abs(f.disposable))}. Ret beløb eller skær i variable udgifter.`}</p></div></div>
          </div>
        </article>

        <article class="card">
          <div class="card-header"><div><h3>Budgetforbrug</h3><p>Indkøb og fornøjelser i denne måned</p></div><button class="mini-btn" data-page="spending" type="button">→</button></div>
          <div class="card-body donut-wrap">
            <div class="donut-box"><div class="donut" style="--p:${budgetUsedPct.toFixed(1)}"></div><div class="donut-center"><strong>${Math.round(budgetUsedPct)}%</strong><small>brugt</small></div></div>
            <div class="legend">
              ${legendRow('Rådighed før forbrug', f.availableBeforeVariable, 'var(--primary)')}
              ${legendRow('Indkøb', f.spending, 'var(--warning)')}
              ${legendRow('Fornøjelser', f.enjoyment, 'var(--danger)')}
              ${legendRow('Tilbage', Math.max(0, f.disposable), 'var(--success)')}
            </div>
          </div>
        </article>
      </section>

      <section class="grid dashboard-lower">
        <article class="card">
          <div class="card-header"><div><h3>Seneste arbejdsdage</h3><p>Automatisk beregnede timer og overarbejde</p></div><button class="mini-btn" data-page="work-overview" type="button">→</button></div>
          <div class="card-body">
            ${recentWork.length ? `<div class="list">${recentWork.map(entry => {
              const e = enrichWorkEntries([entry])[0];
              return listItem('▣', formatDate(entry.date), `${entry.vehicle || 'Ingen vogn'} · ${entry.dayType === 'normal' ? 'Arbejdsdag' : dayTypeLabel(entry.dayType)}`, hours(e.actualHours), `${hours(e.overtimeHours)} overtid`);
            }).join('')}</div>` : emptyState('▣', 'Ingen arbejdsdage registreret endnu.', 'Registrér dag', 'add-work')}
          </div>
        </article>

        <article class="card">
          <div class="card-header"><div><h3>Opsparing</h3><p>${money(savingsTotal)} af ${money(savingsTarget)}</p></div><button class="mini-btn" data-page="savings" type="button">→</button></div>
          <div class="card-body">
            <div class="progress-label"><span>Samlet fremdrift</span><strong>${Math.round(savingsPct)}%</strong></div>
            <div class="progress"><span style="--progress:${savingsPct}%"></span></div>
            <div class="list mt-2">
              ${state.finance.savings.slice(0, 4).map(item => listItem('★', item.name, `${money(item.current)} / ${money(item.target)}`, `${Math.round(progressPct(item.current, item.target))}%`, item.targetDate ? formatDate(item.targetDate) : 'Intet måldato')).join('') || '<p class="muted small">Opret din første opsparing og se fremdriften her.</p>'}
            </div>
          </div>
        </article>
      </section>

      <section class="grid two mt-2">
        <article class="card">
          <div class="card-header"><div><h3>Seneste forbrug</h3><p>Indkøb og fornøjelser</p></div><button class="mini-btn" data-action="add-spending" type="button">＋</button></div>
          <div class="card-body">${recentSpending.length ? `<div class="list">${recentSpending.map(x => listItem(x.kind === 'enjoyment' ? '★' : '▣', x.name, formatDate(x.date), `− ${money(x.amount)}`, x.kind === 'enjoyment' ? 'Fornøjelse' : 'Indkøb')).join('')}</div>` : emptyState('▣', 'Ingen køb registreret i denne måned.', 'Tilføj køb', 'add-spending')}</div>
        </article>
        <article class="card">
          <div class="card-header"><div><h3>Gæld der falder</h3><p>Samlet restgæld og næste afdrag</p></div><button class="mini-btn" data-page="debt" type="button">→</button></div>
          <div class="card-body">
            ${state.finance.debts.length ? `<div class="list">${state.finance.debts.slice(0, 5).map(d => listItem('▰', d.name, `${estimatedDebtMonths(d)} betalinger tilbage`, money(d.remaining), `${money(d.monthlyPayment)} / md.`)).join('')}</div>` : emptyState('▰', 'Ingen gældsposter oprettet.', 'Opret gæld', 'add-debt')}
          </div>
        </article>
      </section>
    `;
  }

  function renderIncome() {
    const total = sum(state.finance.incomes.filter(x => x.active !== false), x => monthlyEquivalent(x.amount, x.interval, x.date));
    const annual = total * 12;
    const rows = state.finance.incomes;
    return `
      ${pageHero('Indkomster', 'Opret både løbende og enkelte indtægter. Intervallerne omregnes automatisk til et realistisk måneds- og årsbeløb.', `<button class="primary-btn" data-action="add-income" type="button">＋ Tilføj indkomst</button>`)}
      <section class="grid stats">
        ${statCard('Pr. måned', money(total), 'Aktive indkomster', '◴', 'good')}
        ${statCard('Pr. år', money(annual), 'Månedlig værdi × 12', '↗', '')}
        ${statCard('Faste indkomster', String(rows.filter(x => x.interval !== 'once').length), 'Gentagne betalinger', '⟳', '')}
        ${statCard('Enkelte indkomster', String(rows.filter(x => x.interval === 'once').length), 'Engangsbeløb', '＋', '')}
      </section>
      <article class="card">
        <div class="card-header"><div><h3>Alle indkomster</h3><p>Redigér, deaktivér eller slet poster</p></div></div>
        ${rows.length ? incomeTable(rows) : emptyState('◴', 'Du har endnu ikke oprettet en indkomst.', 'Tilføj indkomst', 'add-income')}
      </article>
    `;
  }

  function renderBudget() {
    const fixed = state.finance.expenses.filter(x => x.type === 'fixed');
    const unexpected = state.finance.expenses.filter(x => x.type === 'unexpected');
    const fixedMonthly = sum(fixed, x => monthlyEquivalent(x.amount, x.interval, x.date));
    const unexpectedMonth = sum(unexpected.filter(x => isInMonth(x.date, todayISO().slice(0, 7))), x => num(x.amount));
    return `
      ${pageHero('Budget & udgifter', 'Hold faste regninger adskilt fra de kedelige overraskelser. Så kan du se præcis, hvad der er planlagt – og hvad der kom flyvende fra siden.', `<button class="primary-btn" data-action="add-expense" type="button">＋ Tilføj udgift</button>`)}
      <section class="grid stats">
        ${statCard('Faste udgifter', money(fixedMonthly), 'Omregnet pr. måned', '◔', 'warn')}
        ${statCard('Uforudsete', money(unexpectedMonth), 'Denne måned', '!', unexpectedMonth ? 'danger' : '')}
        ${statCard('Faste poster', String(fixed.length), 'Aktive budgetposter', '▦', '')}
        ${statCard('Årlig budgetværdi', money(fixedMonthly * 12), 'Ekskl. uforudsete', '↗', '')}
      </section>
      <section class="grid two">
        <article class="card"><div class="card-header"><div><h3>Faste udgifter</h3><p>Regninger og abonnementer med interval</p></div><button class="mini-btn" data-action="add-fixed-expense" type="button">＋</button></div><div class="card-body">${fixed.length ? expenseList(fixed) : emptyState('▦', 'Ingen faste udgifter endnu.', 'Tilføj fast udgift', 'add-fixed-expense')}</div></article>
        <article class="card"><div class="card-header"><div><h3>Uforudsete udgifter</h3><p>Engangsudgifter, der ikke stod i planen</p></div><button class="mini-btn" data-action="add-unexpected-expense" type="button">＋</button></div><div class="card-body">${unexpected.length ? expenseList(unexpected) : emptyState('!', 'Ingen uforudsete udgifter registreret.', 'Tilføj udgift', 'add-unexpected-expense')}</div></article>
      </section>
    `;
  }

  function renderDebt() {
    const debts = state.finance.debts;
    const original = sum(debts, x => num(x.original));
    const remaining = sum(debts, x => num(x.remaining));
    const paid = Math.max(0, original - remaining);
    const monthly = sum(debts, x => num(x.monthlyPayment));
    return `
      ${pageHero('Gæld & afdrag', 'Se restgæld, renter, afdrag og forventet slutdato. Hver betaling flytter nålen den rigtige vej – også når det føles langsomt.', `<button class="primary-btn" data-action="add-debt" type="button">＋ Opret gældspost</button>`)}
      <section class="grid stats">
        ${statCard('Samlet restgæld', money(remaining), `${money(paid)} allerede betalt`, '▰', remaining ? 'warn' : 'good')}
        ${statCard('Månedlige afdrag', money(monthly), 'Samlet planlagt betaling', '↓', '')}
        ${statCard('Gældsposter', String(debts.length), 'Med og uden renter', '▣', '')}
        ${statCard('Afviklet', `${Math.round(progressPct(paid, original))}%`, 'Af oprindelig gæld', '✓', 'good')}
      </section>
      <section class="grid two">
        ${debts.map(d => debtCard(d)).join('') || `<article class="card">${emptyState('▰', 'Ingen gældsposter. Det er enten imponerende eller bare ikke tastet ind endnu.', 'Opret gæld', 'add-debt')}</article>`}
      </section>
    `;
  }

  function renderSavings() {
    const savings = state.finance.savings;
    const wishes = state.finance.wishes;
    const current = sum(savings, x => num(x.current));
    const target = sum(savings, x => num(x.target));
    const monthly = sum(savings, x => num(x.monthlyContribution));
    return `
      ${pageHero('Opsparing & ønsker', 'Giv hver drøm sin egen kasse. Følg opsparingen og hold ønskelisten realistisk, prioriteret og fri for “hvor blev pengene af?”.', `<button class="secondary-btn" data-action="add-wish" type="button">＋ Nyt ønske</button><button class="primary-btn" data-action="add-saving" type="button">＋ Ny opsparing</button>`)}
      <section class="grid stats">
        ${statCard('Opsparet', money(current), `Mål: ${money(target)}`, '★', 'good')}
        ${statCard('Månedlig opsparing', money(monthly), 'Planlagte indbetalinger', '↗', '')}
        ${statCard('Opsparinger', String(savings.length), 'Separate mål', '▣', '')}
        ${statCard('Ønsker', String(wishes.length), `${money(sum(wishes, x => num(x.price)))} samlet`, '◇', '')}
      </section>
      <section class="grid two">
        <article class="card"><div class="card-header"><div><h3>Opsparinger</h3><p>Fremdrift på hvert mål</p></div><button class="mini-btn" data-action="add-saving" type="button">＋</button></div><div class="card-body">${savings.length ? `<div class="list">${savings.map(savingListItem).join('')}</div>` : emptyState('★', 'Ingen opsparinger oprettet.', 'Opret opsparing', 'add-saving')}</div></article>
        <article class="card"><div class="card-header"><div><h3>Ønskeliste</h3><p>Det du gerne vil købe – uden impulspanik</p></div><button class="mini-btn" data-action="add-wish" type="button">＋</button></div><div class="card-body">${wishes.length ? `<div class="list">${wishes.map(wishListItem).join('')}</div>` : emptyState('◇', 'Ønskelisten er tom.', 'Tilføj ønske', 'add-wish')}</div></article>
      </section>
    `;
  }

  function renderSpending() {
    const month = state.ui.spendingMonth || todayISO().slice(0, 7);
    const items = state.finance.spending.filter(x => isInMonth(x.date, month));
    const purchases = items.filter(x => x.kind === 'purchase');
    const enjoyment = items.filter(x => x.kind === 'enjoyment');
    const f = financeSummary(month);
    return `
      ${pageHero('Indkøb & fornøjelser', 'Se hvad der er nødvendigt, hvad der er sjovt, og hvor meget rådighedsbeløb der stadig lever. Ingen løftede pegefingre – bare ærlige tal.', `<button class="primary-btn" data-action="add-spending" type="button">＋ Tilføj køb</button>`)}
      <div class="toolbar"><div class="toolbar-left"><label>Måned<input type="month" data-change="spending-month" value="${month}"></label></div><div class="toolbar-right"><span class="badge ${f.disposable >= 0 ? 'good' : 'danger'}">Tilbage: ${money(f.disposable)}</span></div></div>
      <section class="grid stats">
        ${statCard('Rådighed før forbrug', money(f.availableBeforeVariable), 'Efter faste poster', '▣', '')}
        ${statCard('Indkøb', money(sum(purchases, x => num(x.amount))), `${purchases.length} poster`, '▣', 'warn')}
        ${statCard('Fornøjelser', money(sum(enjoyment, x => num(x.amount))), `${enjoyment.length} poster`, '★', '')}
        ${statCard('Tilbage', money(f.disposable), 'Aktuelt rådighedsbeløb', '✓', f.disposable >= 0 ? 'good' : 'danger')}
      </section>
      <section class="grid two">
        <article class="card"><div class="card-header"><div><h3>Indkøb</h3><p>Nødvendige og praktiske køb</p></div><button class="mini-btn" data-action="add-purchase" type="button">＋</button></div><div class="card-body">${purchases.length ? spendingList(purchases) : emptyState('▣', 'Ingen indkøb i den valgte måned.', 'Tilføj indkøb', 'add-purchase')}</div></article>
        <article class="card"><div class="card-header"><div><h3>Fornøjelser</h3><p>Det der gør hverdagen lidt mindre beige</p></div><button class="mini-btn" data-action="add-enjoyment" type="button">＋</button></div><div class="card-body">${enjoyment.length ? spendingList(enjoyment) : emptyState('★', 'Ingen fornøjelser i den valgte måned.', 'Tilføj fornøjelse', 'add-enjoyment')}</div></article>
      </section>
    `;
  }

  function renderGifts() {
    const gifts = [...state.finance.gifts].sort((a, b) => (a.eventDate || '').localeCompare(b.eventDate || ''));
    const planned = gifts.filter(x => x.status !== 'bought');
    const totalBudget = sum(gifts, x => num(x.budget));
    const bought = gifts.filter(x => x.status === 'bought');
    return `
      ${pageHero('Gaver', 'Planlæg gaver gennem hele året, gem idéer, billeder og produktlinks, og undgå panikkøb den 23. december kl. 16:47.', `<button class="primary-btn" data-action="add-gift" type="button">＋ Tilføj gave</button>`)}
      <section class="grid stats">
        ${statCard('Planlagte gaver', String(planned.length), 'Mangler stadig at blive købt', '🎁', planned.length ? 'warn' : 'good')}
        ${statCard('Årsbudget', money(totalBudget), 'Alle gaveidéer samlet', '▣', '')}
        ${statCard('Købt', String(bought.length), 'Markeret som færdig', '✓', 'good')}
        ${statCard('Måske køb', String(gifts.filter(x => x.status === 'maybe').length), 'Idéer på bænken', '◇', '')}
      </section>
      <article class="card"><div class="card-header"><div><h3>Gaveoverblik</h3><p>Sorteret efter dato</p></div></div>${gifts.length ? giftTable(gifts) : emptyState('🎁', 'Ingen gaver eller idéer endnu.', 'Tilføj gave', 'add-gift')}</article>
    `;
  }

  function renderSales() {
    const sales = state.finance.sales;
    const active = sales.filter(x => ['draft', 'active', 'reserved'].includes(x.status));
    const sold = sales.filter(x => x.status === 'sold');
    const expected = sum(active, x => num(x.askingPrice));
    const earned = sum(sold, x => num(x.soldPrice || x.askingPrice));
    return `
      ${pageHero('Privat salg', 'Saml kladder, aktive annoncer, links, billeder, priser og solgte varer. Din egen lille salgscentral – uden slips og mellemleder.', `<button class="primary-btn" data-action="add-sale" type="button">＋ Tilføj salgsannonce</button>`)}
      <section class="grid stats">
        ${statCard('Aktive varer', String(active.length), 'Kladde, aktiv eller reserveret', '◇', '')}
        ${statCard('Forventet salg', money(expected), 'Udbudspriser', '↗', 'good')}
        ${statCard('Solgt', String(sold.length), 'Afsluttede handler', '✓', 'good')}
        ${statCard('Indtjent', money(earned), 'Faktiske salgspriser', '▰', 'good')}
      </section>
      <article class="card"><div class="card-header"><div><h3>Salgsvarer</h3><p>Alle annoncer og statuser</p></div></div>${sales.length ? salesTable(sales) : emptyState('◇', 'Ingen varer oprettet til privat salg.', 'Opret salgsannonce', 'add-sale')}</article>
    `;
  }

  function renderWorkEntry() {
    const entries = enrichWorkEntries(state.work.entries).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 14);
    const monthEntries = enrichWorkEntries(getWorkEntriesForMonth(todayISO().slice(0, 7)));
    const summary = workSummary(monthEntries, true);
    return `
      ${pageHero('Daglig registrering', 'Registrér start, slut, vogn, kollega, tømninger og affaldstyper. Timer, akkordgaranti og overarbejde beregnes automatisk.', `<button class="primary-btn" data-action="add-work" type="button">＋ Registrér arbejdsdag</button>`)}
      <section class="grid stats">
        ${statCard('Faktiske timer', hours(summary.actualHours), 'Denne måned', '◷', '')}
        ${statCard('Lønnede timer', hours(summary.paidHours), 'Inkl. akkordgaranti', '✓', 'good')}
        ${statCard('Overarbejde', hours(summary.overtimeHours), 'Automatisk beregnet', '＋', summary.overtimeHours ? 'warn' : '')}
        ${statCard('Tømninger', integer(summary.empties), 'Samlet denne måned', '▤', '')}
      </section>
      <article class="card">
        <div class="card-header"><div><h3>Seneste registreringer</h3><p>Klik redigér, hvis noget skal rettes</p></div></div>
        ${entries.length ? workTable(entries) : emptyState('▣', 'Ingen arbejdsdage registreret endnu.', 'Registrér første dag', 'add-work')}
      </article>
      <div class="callout mt-2"><span class="callout-icon">i</span><div><strong>Sådan regner appen</strong><p>Ved 3- og 4-dages akkord gives den planlagte dagsløn, selv hvis dagen slutter tidligere. Timer over dagsnormen – og alle timer på ekstra arbejdsdage – bliver overarbejde. Værdierne styres på det valgte job.</p></div></div>
    `;
  }

  function renderWorkOverview() {
    const month = state.ui.workMonth || todayISO().slice(0, 7);
    const entries = enrichWorkEntries(getWorkEntriesForMonth(month));
    const summary = workSummary(entries, true);
    const activeJob = state.jobs.find(x => x.active) || state.jobs[0];
    const period = currentPayPeriod(activeJob, new Date());
    const periodEntries = enrichWorkEntries(state.work.entries.filter(x => x.date >= period.start && x.date <= period.end));
    const periodSummary = workSummary(periodEntries, true);
    const byWeek = groupEntriesByWeek(entries);
    const maxHours = Math.max(1, ...Object.values(byWeek).map(x => workSummary(x, true).paidHours));
    return `
      ${pageHero('Arbejds-overblik', 'Se lønperiodens registreringer, månedens timer, overarbejde, tømninger og et brugbart lønestimat.', `<button class="secondary-btn" onclick="window.print()" type="button">⎙ Udskriv</button><button class="primary-btn" data-action="add-work" type="button">＋ Ny registrering</button>`)}
      <div class="toolbar"><div class="toolbar-left"><label>Måned<input type="month" data-change="work-month" value="${month}"></label></div><div class="toolbar-right"><span class="badge info">${entries.length} registreringer</span></div></div>
      <section class="grid stats">
        ${statCard('Faktiske timer', hours(summary.actualHours), 'Tid på arbejde efter pause', '◷', '')}
        ${statCard('Lønnede timer', hours(summary.paidHours), 'Akkord og ferie medregnet', '✓', 'good')}
        ${statCard('Overarbejde', hours(summary.overtimeHours), `${money(summary.overtimePay)} i overtidsværdi`, '＋', summary.overtimeHours ? 'warn' : '')}
        ${statCard('Forventet bruttoløn', money(summary.gross), `Netto ca. ${money(summary.estimatedNet)} · fritvalg ${money(summary.flexAccrued)}`, '▰', 'good')}
      </section>
      <div class="callout mb-0"><span class="callout-icon">▣</span><div><strong>Aktuel lønperiode: ${formatDate(period.start)} – ${formatDate(period.end)}</strong><p>${periodEntries.length} registreringer · ${hours(periodSummary.paidHours)} lønnede timer · forventet bruttoløn ${money(periodSummary.gross)}.</p></div></div>
      <div class="mt-2"></div>
      <section class="grid dashboard">
        <article class="card"><div class="card-header"><div><h3>Timer pr. uge</h3><p>Lønnede timer i den valgte måned</p></div></div><div class="card-body"><div class="bar-chart">${Object.entries(byWeek).map(([week, items]) => { const s = workSummary(items, true); return `<div class="bar-col" title="${hours(s.paidHours)}"><div class="bar" style="--h:${Math.max(4, s.paidHours / maxHours * 100)}%"></div><small>Uge ${week.split('-W')[1]}</small></div>`; }).join('') || '<p class="muted">Ingen data</p>'}</div></div></article>
        <article class="card"><div class="card-header"><div><h3>Lønfordeling</h3><p>Grundløn, overarbejde og fritvalg</p></div></div><div class="card-body"><div class="legend">${legendRow('Grundløn', summary.basePay, 'var(--primary)')}${legendRow('Overarbejde', summary.overtimePay, 'var(--warning)')}${legendRow('Fritvalg optjent', summary.flexAccrued, 'var(--success)')}</div><div class="callout mt-2"><span class="callout-icon">▰</span><div><strong>${money(summary.gross)} brutto</strong><p>Estimatet bruger timeløn og overtidsprocent fra jobbet. Fritvalg vises separat og lægges ikke oven i månedslønnen.</p></div></div></div></article>
      </section>
      <article class="card mt-2"><div class="card-header"><div><h3>Alle registreringer i perioden</h3><p>Detaljeret oversigt</p></div></div>${entries.length ? workTable([...entries].sort((a,b)=>(b.date||'').localeCompare(a.date||''))) : emptyState('◷', 'Ingen registreringer i den valgte måned.', 'Registrér arbejdsdag', 'add-work')}</article>
    `;
  }

  function renderCalendar() {
    const month = state.ui.calendarMonth || todayISO().slice(0, 7);
    const date = new Date(`${month}-01T12:00:00`);
    const title = new Intl.DateTimeFormat('da-DK', { month: 'long', year: 'numeric' }).format(date);
    return `
      ${pageHero('Kalender', 'Se arbejdsplaner, registrerede arbejdsdage og lønudbetalinger i samme kalender.', `<button class="secondary-btn" data-action="add-payday" type="button">＋ Lønudbetaling</button><button class="primary-btn" data-action="add-plan" type="button">＋ Arbejdsplan</button>`)}
      <article class="card">
        <div class="card-body">
          <div class="calendar-toolbar"><button class="secondary-btn" data-action="calendar-prev" type="button">‹ Forrige</button><div class="calendar-title">${capitalize(title)}</div><button class="secondary-btn" data-action="calendar-next" type="button">Næste ›</button></div>
          ${calendarGrid(month)}
        </div>
      </article>
      <div class="callout mt-2"><span class="callout-icon">＋</span><div><strong>Hurtig oprettelse</strong><p>Tryk på en dato i kalenderen for at lægge en arbejdsplan på netop den dag.</p></div></div>
    `;
  }

  function renderJobs() {
    const jobs = state.jobs;
    return `
      ${pageHero('Job og lønregler', 'Opret flere jobs med hver sin timeløn, lønperiode, pause, akkordmodel, overarbejdsprocent og vognliste.', `<button class="primary-btn" data-action="add-job" type="button">＋ Opret job</button>`)}
      <section class="grid two">
        ${jobs.map(jobCard).join('') || `<article class="card">${emptyState('▣', 'Opret et job før du registrerer arbejdstid.', 'Opret job', 'add-job')}</article>`}
      </section>
    `;
  }

  function renderEntities() {
    const sections = [
      ['persons', 'Personer', 'Familie, venner og kollegaer', '◉'],
      ['stores', 'Butikker', 'Fysiske butikker og leverandører', '▣'],
      ['webshops', 'Webshops', 'Online butikker og links', '⌁'],
      ['categories', 'Kategorier', 'Bruges på tværs af økonomien', '◇']
    ];
    return `
      ${pageHero('Grupper og kategorier', 'Opret genbrugelige personer, butikker, webshops og kategorier. Når de først er oprettet, dukker de op i formularerne på tværs af appen.', `<button class="primary-btn" data-action="add-entity" type="button">＋ Opret</button>`)}
      <section class="grid two">
        ${sections.map(([key, title, desc, icon]) => `<article class="card"><div class="card-header"><div><h3>${title}</h3><p>${desc}</p></div><button class="mini-btn" data-action="add-entity" data-type="${key}" type="button">＋</button></div><div class="card-body">${state.entities[key].length ? `<div class="list">${state.entities[key].map((item, index) => entityListItem(key, item, index, icon)).join('')}</div>` : emptyState(icon, `Ingen ${title.toLowerCase()} oprettet.`, 'Opret', 'add-entity')}</div></article>`).join('')}
      </section>
    `;
  }

  function renderSettings() {
    const tab = state.ui.settingsTab || 'appearance';
    const tabs = [['appearance','Udseende'],['data','Data & backup'],['general','Generelt'],['about','Om appen']];
    return `
      ${pageHero('Indstillinger', 'Tilpas udseendet, vælg startside, og tag sikkerhedskopi. Data gemmes lokalt i browseren på den enhed, du bruger.', '')}
      <section class="settings-grid">
        <aside class="card settings-menu">${tabs.map(([id,label]) => `<button class="${tab===id?'active':''}" data-action="settings-tab" data-tab="${id}" type="button">${label}</button>`).join('')}</aside>
        <article class="card"><div class="card-body">${settingsPanel(tab)}</div></article>
      </section>
    `;
  }

  function statCard(label, value, meta, icon, tone = '') {
    return `<article class="card stat-card"><div class="stat-top"><div class="stat-icon ${tone}">${icon}</div></div><div class="stat-label">${escapeHTML(label)}</div><div class="stat-value">${escapeHTML(String(value))}</div><div class="stat-meta">${escapeHTML(meta)}</div></article>`;
  }

  function flowRow(label, value, max, out) {
    const pct = max > 0 ? Math.min(100, value / max * 100) : 0;
    return `<div class="flow-row ${out ? 'out' : ''}"><div class="label">${escapeHTML(label)}</div><div class="flow-track"><span style="--w:${pct}%"></span></div><div class="value">${money(value)}</div></div>`;
  }

  function legendRow(label, value, color) {
    return `<div class="legend-row"><span class="legend-dot" style="--dot:${color}"></span><span>${escapeHTML(label)}</span><strong>${money(value)}</strong></div>`;
  }

  function listItem(icon, title, subtitle, value, valueSub) {
    return `<div class="list-item"><span class="list-icon">${icon}</span><span class="list-main"><strong>${escapeHTML(title)}</strong><small>${escapeHTML(subtitle || '')}</small></span><span class="list-value"><strong>${escapeHTML(String(value || ''))}</strong><small>${escapeHTML(valueSub || '')}</small></span></div>`;
  }

  function incomeTable(rows) {
    return `<div class="table-wrap"><table><thead><tr><th>Indkomst</th><th>Beløb</th><th>Interval</th><th>Månedsværdi</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(x => `<tr><td><strong>${escapeHTML(x.name)}</strong><br><span class="muted small">${escapeHTML(x.category || 'Ukategoriseret')}</span></td><td class="amount positive">${money(x.amount)}</td><td>${intervalLabel(x.interval)}</td><td class="amount">${money(monthlyEquivalent(x.amount,x.interval,x.date))}</td><td><span class="badge ${x.active!==false?'good':''}">${x.active!==false?'Aktiv':'Pauset'}</span></td><td>${rowActions('income',x.id)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function expenseList(rows) {
    return `<div class="list">${rows.map(x => `<div class="list-item"><span class="list-icon">${x.type === 'fixed' ? '▦' : '!'}</span><span class="list-main"><strong>${escapeHTML(x.name)}</strong><small>${escapeHTML(x.category || 'Ukategoriseret')} · ${intervalLabel(x.interval)}</small></span><span class="list-value"><strong>${money(x.amount)}</strong><small>${x.date ? formatDate(x.date) : 'Gentagende'}</small></span><span class="row-actions">${rowActions('expense',x.id,true)}</span></div>`).join('')}</div>`;
  }

  function debtCard(d) {
    const pct = progressPct(num(d.original)-num(d.remaining), num(d.original));
    const months = estimatedDebtMonths(d);
    return `<article class="card"><div class="card-header"><div><h3>${escapeHTML(d.name)}</h3><p>${escapeHTML(d.creditor || 'Ingen kreditor')}</p></div><div class="row-actions">${rowActions('debt',d.id,true)}</div></div><div class="card-body"><div class="kpi-strip"><div class="kpi"><small>Restgæld</small><strong>${money(d.remaining)}</strong></div><div class="kpi"><small>Afdrag</small><strong>${money(d.monthlyPayment)}</strong></div><div class="kpi"><small>Rente</small><strong>${num(d.interest).toLocaleString('da-DK')}%</strong></div><div class="kpi"><small>Tilbage</small><strong>${months} md.</strong></div></div><div class="progress-label"><span>Afviklet</span><strong>${Math.round(pct)}%</strong></div><div class="progress"><span style="--progress:${pct}%"></span></div><p class="muted small mb-0 mt-1">Forventet færdig: ${formatMonth(addMonths(new Date(), months))}</p></div></article>`;
  }

  function savingListItem(x) {
    const pct = progressPct(x.current, x.target);
    return `<div class="list-item"><span class="list-icon">★</span><span class="list-main"><strong>${escapeHTML(x.name)}</strong><small>${money(x.monthlyContribution)} / md. · ${x.targetDate ? formatDate(x.targetDate) : 'Intet måldato'}</small><div class="progress mt-1"><span style="--progress:${pct}%"></span></div></span><span class="list-value"><strong>${money(x.current)}</strong><small>${Math.round(pct)}% af ${money(x.target)}</small></span><span class="row-actions">${rowActions('saving',x.id,true)}</span></div>`;
  }

  function wishListItem(x) {
    const priority = {high:'Høj',medium:'Mellem',low:'Lav'}[x.priority] || 'Mellem';
    return `<div class="list-item"><span class="list-icon">◇</span><span class="list-main"><strong>${escapeHTML(x.name)}</strong><small>Prioritet: ${priority}${x.link ? ` · <a href="${safeURL(x.link)}" target="_blank" rel="noopener">Åbn link</a>` : ''}</small></span><span class="list-value"><strong>${money(x.price)}</strong><small>${escapeHTML(x.category || '')}</small></span><span class="row-actions">${rowActions('wish',x.id,true)}</span></div>`;
  }

  function spendingList(rows) {
    return `<div class="list">${[...rows].sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(x => `<div class="list-item"><span class="list-icon">${x.kind==='enjoyment'?'★':'▣'}</span><span class="list-main"><strong>${escapeHTML(x.name)}</strong><small>${formatDate(x.date)} · ${escapeHTML(x.store || x.category || 'Ukategoriseret')}</small></span><span class="list-value"><strong>− ${money(x.amount)}</strong><small>${x.kind==='enjoyment'?'Fornøjelse':'Indkøb'}</small></span><span class="row-actions">${rowActions('spending',x.id,true)}</span></div>`).join('')}</div>`;
  }

  function giftTable(rows) {
    return `<div class="table-wrap"><table><thead><tr><th>Person / gave</th><th>Anledning</th><th>Dato</th><th>Budget</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(x => `<tr><td><div style="display:flex;align-items:center;gap:10px">${x.image ? `<img class="image-thumb" src="${x.image}" alt="">` : '<span class="avatar-sm">🎁</span>'}<div><strong>${escapeHTML(x.recipient)}</strong><br><span class="muted small">${escapeHTML(x.item || 'Ingen gave valgt')}</span></div></div></td><td>${escapeHTML(x.occasion || '')}</td><td>${x.eventDate ? formatDate(x.eventDate) : '—'}</td><td class="amount">${money(x.budget)}</td><td>${giftStatusBadge(x.status)}</td><td>${rowActions('gift',x.id)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function salesTable(rows) {
    return `<div class="table-wrap"><table><thead><tr><th>Vare</th><th>Udbudspris</th><th>Salgspris</th><th>Platform</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(x => `<tr><td><div style="display:flex;align-items:center;gap:10px">${x.image ? `<img class="image-thumb" src="${x.image}" alt="">` : '<span class="avatar-sm">◇</span>'}<div><strong>${escapeHTML(x.name)}</strong><br><span class="muted small">${x.link ? `<a href="${safeURL(x.link)}" target="_blank" rel="noopener">Åbn annonce</a>` : escapeHTML(x.description || '')}</span></div></div></td><td class="amount">${money(x.askingPrice)}</td><td class="amount positive">${x.status==='sold'?money(x.soldPrice||x.askingPrice):'—'}</td><td>${escapeHTML(x.platform || '—')}</td><td>${saleStatusBadge(x.status)}</td><td>${rowActions('sale',x.id)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function workTable(rows) {
    return `<div class="table-wrap"><table><thead><tr><th>Dato</th><th>Job / vogn</th><th>Tid</th><th>Faktisk</th><th>Lønnet</th><th>Overtid</th><th>Tømninger</th><th></th></tr></thead><tbody>${rows.map(x => { const job = getJob(x.jobId); return `<tr><td><strong>${formatDate(x.date)}</strong><br>${workTypeBadge(x.dayType)}</td><td>${escapeHTML(job?.name || 'Ukendt job')}<br><span class="muted small">${escapeHTML(x.vehicle || 'Ingen vogn')} · ${escapeHTML(companionLabel(x))}</span></td><td>${x.start && x.end ? `${x.start}–${x.end}` : '—'}<br><span class="muted small">Pause ${integer(x.pauseMinutes)} min.</span></td><td class="amount">${hours(x.actualHours)}</td><td class="amount positive">${hours(x.paidHours)}</td><td class="amount ${x.overtimeHours>0?'negative':'neutral'}">${hours(x.overtimeHours)}</td><td>${integer(x.empties)}</td><td>${rowActions('work',x.id)}</td></tr>`; }).join('')}</tbody></table></div>`;
  }

  function jobCard(job) {
    const schedule = schedules[job.defaultSchedule]?.label || 'Ikke valgt';
    return `<article class="card"><div class="card-header"><div><h3>${escapeHTML(job.name)}</h3><p>${escapeHTML(job.employmentType || '')}</p></div><span class="badge ${job.active?'good':''}">${job.active?'Aktiv':'Inaktiv'}</span></div><div class="card-body"><div class="kpi-strip"><div class="kpi"><small>Timeløn</small><strong>${money(job.hourlyRate)}</strong></div><div class="kpi"><small>Ugentlig tid</small><strong>${num(job.weeklyHours).toLocaleString('da-DK')} t.</strong></div><div class="kpi"><small>Overtid</small><strong>+${num(job.overtimePercent)}%</strong></div><div class="kpi"><small>Fritvalg</small><strong>${num(job.flexPercent)}%</strong></div></div><div class="list mt-2">${listItem('◷','Standard arbejdstid',schedule,job.pieceRate?'Akkord':'Faktisk tid','Beregningsmodel')}${listItem('▣','Lønperiode',job.payFrequency==='biweekly'?'14 dage':'Månedlig',`Dag ${integer(job.payDay)}`,'Udbetaling')}${listItem('▤','Vogne',(job.vehicles||[]).join(', ')||'Ingen oprettet',`${integer(job.pauseMinutes)} min.`,'Daglig pause')}</div><div class="row-actions mt-2"><button class="secondary-btn" data-action="edit-job" data-id="${job.id}" type="button">Redigér job</button><button class="danger-btn" data-action="delete-job" data-id="${job.id}" type="button">Slet</button></div></div></article>`;
  }

  function entityListItem(type, item, index, icon) {
    const value = typeof item === 'string' ? item : item.name;
    return `<div class="list-item"><span class="list-icon">${icon}</span><span class="list-main"><strong>${escapeHTML(value)}</strong><small>${escapeHTML(typeof item === 'string' ? typeLabel(type) : item.notes || typeLabel(type))}</small></span><span class="row-actions"><button class="mini-btn" data-action="edit-entity" data-type="${type}" data-index="${index}" type="button">✎</button><button class="mini-btn danger" data-action="delete-entity" data-type="${type}" data-index="${index}" type="button">⌫</button></span></div>`;
  }

  function settingsPanel(tab) {
    if (tab === 'appearance') {
      const colors = ['#00b8ff','#14e0d1','#a6ff6a','#8b7cff','#ff7a59','#ff4fa3'];
      return `<h3>Udseende</h3><p class="muted">Vælg tema og accentfarve. Ændringer gemmes med det samme.</p><div class="form-grid mt-2"><label>Tema<select data-change="theme-setting"><option value="dark" ${selected(state.settings.theme,'dark')}>Mørkt</option><option value="light" ${selected(state.settings.theme,'light')}>Lyst</option></select></label><label>Startside<select data-change="start-page">${Object.entries(pageInfo).map(([id,info])=>`<option value="${id}" ${selected(state.settings.startPage,id)}>${escapeHTML(info[1])}</option>`).join('')}</select></label><div class="full"><label>Accentfarve</label><div class="color-swatches mt-1">${colors.map(c=>`<button class="color-swatch ${state.settings.accent===c?'active':''}" style="--swatch:${c}" data-action="accent-color" data-color="${c}" type="button" aria-label="Vælg ${c}"></button>`).join('')}</div></div></div>`;
    }
    if (tab === 'data') {
      const size = new Blob([JSON.stringify(state)]).size;
      return `<h3>Data & backup</h3><p class="muted">Appen bruger lokal lagring. Eksportér jævnligt en JSON-fil, især før browseren nulstilles eller du skifter enhed.</p><div class="grid two mt-2"><button class="primary-btn" data-action="export-data" type="button">⇩ Eksportér sikkerhedskopi</button><button class="secondary-btn" data-action="import-data" type="button">⇧ Importér sikkerhedskopi</button></div><div class="callout mt-2"><span class="callout-icon">i</span><div><strong>${formatBytes(size)} gemt lokalt</strong><p>Billeder kan gøre filen stor. Brug små billeder eller links, når det er muligt.</p></div></div><div class="mt-2"><button class="danger-btn" data-action="reset-data" type="button">Nulstil alle data</button></div>`;
    }
    if (tab === 'general') {
      return `<h3>Generelt</h3><div class="form-grid mt-2"><label>Navn<input data-change="user-name" value="${escapeAttr(state.settings.userName||'')}"></label><label>Valuta<select data-change="currency"><option value="DKK" ${selected(state.settings.currency,'DKK')}>DKK – danske kroner</option><option value="EUR" ${selected(state.settings.currency,'EUR')}>EUR – euro</option></select></label></div><div class="callout mt-2"><span class="callout-icon">☁</span><div><strong>Synkronisering er klargjort – men ikke tilsluttet</strong><p>Denne GitHub Pages-version virker uden server og login. Senere kan Supabase eller Firebase kobles på, så Windows og tablet synkroniserer automatisk.</p></div></div>`;
    }
    return `<h3>Om Mit Overblik</h3><p class="muted">Version ${APP_VERSION}. En responsiv, offline-klar webapp til privat økonomi og arbejdsregistrering.</p><div class="list mt-2">${listItem('✓','Offline-klar','Service worker og lokal lagring','PWA','Teknologi')}${listItem('⌁','GitHub Pages','Udgives direkte fra /docs på main','Klar','Udgivelse')}${listItem('▣','Redigérbar data','Alle oprettede poster kan rettes eller slettes','Fuld kontrol','Funktion')}</div>`;
  }

  function calendarGrid(month) {
    const [year, m] = month.split('-').map(Number);
    const first = new Date(year, m - 1, 1, 12);
    const firstWeekday = (first.getDay() + 6) % 7;
    const start = new Date(year, m - 1, 1 - firstWeekday, 12);
    const heads = ['Man','Tir','Ons','Tor','Fre','Lør','Søn'];
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const iso = localISO(d);
      const inMonth = d.getMonth() === m - 1;
      const events = calendarEventsForDate(iso);
      cells.push(`<div class="calendar-cell ${inMonth?'':'muted'} ${iso===todayISO()?'today':''}" data-action="calendar-day" data-date="${iso}"><div class="day-number">${d.getDate()}</div>${events.slice(0,4).map(e=>`<span class="calendar-event ${e.kind}">${escapeHTML(e.title)}</span>`).join('')}${events.length>4?`<span class="calendar-event">+${events.length-4} flere</span>`:''}</div>`);
    }
    return `<div class="calendar-grid">${heads.map(x=>`<div class="calendar-head">${x}</div>`).join('')}${cells.join('')}</div>`;
  }

  function calendarEventsForDate(date) {
    const events = [];
    state.work.plans.filter(x => x.date === date).forEach(x => events.push({ title: `${x.start ? `${x.start} ` : ''}${x.title}`, kind: x.type === 'absence' ? 'absence' : '' }));
    enrichWorkEntries(state.work.entries.filter(x => x.date === date)).forEach(x => events.push({ title: `${x.vehicle || 'Arbejde'} · ${hours(x.paidHours)}`, kind: x.dayType === 'normal' ? '' : 'absence' }));
    state.work.paydays.filter(x => x.date === date).forEach(x => events.push({ title: x.label || 'Lønudbetaling', kind: 'pay' }));
    generatedPaydaysForMonth(date.slice(0,7)).filter(x => x.date === date).forEach(x => events.push({ title: x.label, kind: 'pay' }));
    return events;
  }

  function generatedPaydaysForMonth(month) {
    const [year, m] = month.split('-').map(Number);
    const monthStart = new Date(year, m - 1, 1, 12);
    const monthEnd = new Date(year, m, 0, 12);
    const events = [];
    state.jobs.filter(x => x.active).forEach(job => {
      if (job.payFrequency === 'biweekly') {
        const anchor = new Date(`${job.payPeriodStart || todayISO()}T12:00:00`);
        if (Number.isNaN(anchor.getTime())) return;
        let payday = new Date(anchor);
        payday.setDate(payday.getDate() + 13);
        while (payday < monthStart) payday.setDate(payday.getDate() + 14);
        while (payday <= monthEnd) {
          events.push({ date: localISO(payday), label: `Løn · ${job.name}` });
          payday.setDate(payday.getDate() + 14);
        }
      } else {
        const last = new Date(year, m, 0).getDate();
        const day = Math.min(Math.max(1, integer(job.payDay) || last), last);
        events.push({ date: `${month}-${String(day).padStart(2,'0')}`, label: `Løn · ${job.name}` });
      }
    });
    return events;
  }

  function currentPayPeriod(job, reference = new Date()) {
    if (!job || job.payFrequency !== 'biweekly') {
      const start = new Date(reference.getFullYear(), reference.getMonth(), 1, 12);
      const end = new Date(reference.getFullYear(), reference.getMonth() + 1, 0, 12);
      return { start: localISO(start), end: localISO(end) };
    }
    const anchor = new Date(`${job.payPeriodStart || todayISO()}T12:00:00`);
    const ref = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate(), 12);
    const diffDays = Math.floor((ref - anchor) / 86400000);
    const cycle = Math.floor(diffDays / 14);
    const start = new Date(anchor);
    start.setDate(start.getDate() + cycle * 14);
    const end = new Date(start);
    end.setDate(end.getDate() + 13);
    return { start: localISO(start), end: localISO(end) };
  }

  function financeSummary(month = todayISO().slice(0, 7)) {
    const income = sum(state.finance.incomes.filter(x => x.active !== false), x => monthlyEquivalentForMonth(x, month));
    const fixedExpenses = sum(state.finance.expenses.filter(x => x.type === 'fixed' && x.active !== false), x => monthlyEquivalentForMonth(x, month));
    const unexpected = sum(state.finance.expenses.filter(x => x.type === 'unexpected' && isInMonth(x.date, month)), x => num(x.amount));
    const debtPayments = sum(state.finance.debts.filter(x => num(x.remaining) > 0), x => num(x.monthlyPayment));
    const savingsContrib = sum(state.finance.savings, x => num(x.monthlyContribution));
    const monthSpending = state.finance.spending.filter(x => isInMonth(x.date, month));
    const spending = sum(monthSpending.filter(x => x.kind === 'purchase'), x => num(x.amount));
    const enjoyment = sum(monthSpending.filter(x => x.kind === 'enjoyment'), x => num(x.amount));
    const availableBeforeVariable = income - fixedExpenses - unexpected - debtPayments - savingsContrib;
    return {
      income, fixedExpenses, unexpected, debtPayments, savingsContrib, spending, enjoyment,
      availableBeforeVariable,
      disposable: availableBeforeVariable - spending - enjoyment
    };
  }

  function monthlyEquivalentForMonth(item, month) {
    if (item.interval === 'once') return isInMonth(item.date || item.startDate, month) ? num(item.amount) : 0;
    return monthlyEquivalent(item.amount, item.interval, item.date || item.startDate);
  }

  function monthlyEquivalent(amount, interval, date) {
    if (interval === 'once') return isInMonth(date, todayISO().slice(0, 7)) ? num(amount) : 0;
    return num(amount) * (intervals[interval]?.monthly || 0);
  }

  function getWorkEntriesForMonth(month) {
    return state.work.entries.filter(x => isInMonth(x.date, month));
  }

  function enrichWorkEntries(entries, isolated = false) {
    const source = isolated ? entries : state.work.entries;
    const grouped = {};
    [...source].sort((a,b)=>`${a.date||''}${a.start||''}`.localeCompare(`${b.date||''}${b.start||''}`)).forEach(entry => {
      const key = `${entry.jobId || 'none'}:${isoWeekKey(entry.date)}:${entry.schedule || getJob(entry.jobId)?.defaultSchedule || '5d'}`;
      (grouped[key] ||= []).push(entry);
    });

    return entries.map(entry => {
      const job = getJob(entry.jobId) || state.jobs[0] || {};
      const scheduleId = entry.schedule || job.defaultSchedule || '5d';
      const schedule = schedules[scheduleId] || schedules['5d'];
      const target = schedule.target(entry.date);
      const actual = entry.dayType === 'normal' ? durationHours(entry.start, entry.end, entry.pauseMinutes) : 0;
      const key = `${entry.jobId || 'none'}:${isoWeekKey(entry.date)}:${scheduleId}`;
      const scheduledDays = (grouped[key] || []).filter(x => x.dayType !== 'dayoff');
      const index = scheduledDays.findIndex(x => x.id === entry.id);
      const isExtraDay = entry.dayType === 'normal' && index >= schedule.days;
      let baseHours = 0;
      let overtimeHours = 0;

      if (entry.dayType === 'normal') {
        if (isExtraDay) {
          overtimeHours = actual;
        } else if (job.pieceRate !== false) {
          baseHours = target;
          overtimeHours = Math.max(0, actual - target);
        } else {
          baseHours = Math.min(actual, target);
          overtimeHours = Math.max(0, actual - target);
        }
      } else if (entry.dayType === 'vacation' || (entry.dayType === 'absence' && entry.paidAbsence)) {
        baseHours = target;
      }

      const rate = num(job.hourlyRate);
      const overtimeFactor = 1 + num(job.overtimePercent) / 100;
      const basePay = baseHours * rate;
      const overtimePay = overtimeHours * rate * overtimeFactor;
      const gross = basePay + overtimePay;
      return {
        ...entry,
        targetHours: target,
        actualHours: actual,
        baseHours,
        overtimeHours,
        paidHours: baseHours + overtimeHours,
        basePay,
        overtimePay,
        gross,
        flexAccrued: gross * num(job.flexPercent) / 100,
        isExtraDay
      };
    });
  }

  function workSummary(entries, alreadyEnriched = false) {
    const data = alreadyEnriched ? entries : enrichWorkEntries(entries);
    const gross = sum(data, x => num(x.gross));
    const byJob = data.reduce((acc, item) => {
      (acc[item.jobId || 'none'] ||= []).push(item);
      return acc;
    }, {});
    const estimatedNet = Object.entries(byJob).reduce((total, [jobId, items]) => {
      const job = getJob(jobId) || {};
      const jobGross = sum(items, x => num(x.gross));
      const taxable = Math.max(0, jobGross - num(job.deductionMonthly));
      return total + jobGross - taxable * num(job.taxPercent) / 100;
    }, 0);
    return {
      actualHours: sum(data, x => num(x.actualHours)),
      baseHours: sum(data, x => num(x.baseHours)),
      overtimeHours: sum(data, x => num(x.overtimeHours)),
      paidHours: sum(data, x => num(x.paidHours)),
      basePay: sum(data, x => num(x.basePay)),
      overtimePay: sum(data, x => num(x.overtimePay)),
      gross,
      estimatedNet,
      flexAccrued: sum(data, x => num(x.flexAccrued)),
      empties: sum(data, x => integer(x.empties))
    };
  }

  function groupEntriesByWeek(entries) {
    return entries.reduce((acc, item) => {
      const key = isoWeekKey(item.date);
      (acc[key] ||= []).push(item);
      return acc;
    }, {});
  }

  function openModal({ title, eyebrow = 'OPRET', body, submitLabel = 'Gem', onSubmit }) {
    el.modalTitle.textContent = title;
    el.modalEyebrow.textContent = eyebrow;
    el.modalBody.innerHTML = body;
    el.modalSaveBtn.textContent = submitLabel;
    modalHandler = onSubmit;
    el.modal.showModal();
    requestAnimationFrame(() => el.modalBody.querySelector('input,select,textarea')?.focus());
  }

  function closeModal() {
    modalHandler = null;
    if (el.modal.open) el.modal.close();
  }

  function askConfirm(title, text) {
    return new Promise(resolve => {
      el.confirmTitle.textContent = title;
      el.confirmText.textContent = text;
      confirmHandler = resolve;
      el.confirmDialog.showModal();
    });
  }

  function toast(title, text = '') {
    const node = document.createElement('div');
    node.className = 'toast';
    node.innerHTML = `<strong>${escapeHTML(title)}</strong>${text ? `<small>${escapeHTML(text)}</small>` : ''}`;
    el.toastRegion.appendChild(node);
    setTimeout(() => node.remove(), 3400);
  }

  function formDataObject(form) {
    const fd = new FormData(form);
    return Object.fromEntries(fd.entries());
  }

  function field(label, name, value = '', type = 'text', options = {}) {
    const required = options.required ? 'required' : '';
    const min = options.min !== undefined ? `min="${options.min}"` : '';
    const max = options.max !== undefined ? `max="${options.max}"` : '';
    const step = options.step !== undefined ? `step="${options.step}"` : '';
    const placeholder = options.placeholder ? `placeholder="${escapeAttr(options.placeholder)}"` : '';
    const help = options.help ? `<small class="field-help">${escapeHTML(options.help)}</small>` : '';
    return `<label class="${options.full ? 'full' : ''}"><span class="${options.required ? 'required' : ''}">${escapeHTML(label)}</span><input type="${type}" name="${name}" value="${escapeAttr(value ?? '')}" ${required} ${min} ${max} ${step} ${placeholder}>${help}</label>`;
  }

  function selectField(label, name, value, opts, options = {}) {
    return `<label class="${options.full ? 'full' : ''}"><span class="${options.required ? 'required' : ''}">${escapeHTML(label)}</span><select name="${name}" ${options.required ? 'required' : ''}>${opts.map(([v,l]) => `<option value="${escapeAttr(v)}" ${selected(value,v)}>${escapeHTML(l)}</option>`).join('')}</select>${options.help ? `<small class="field-help">${escapeHTML(options.help)}</small>` : ''}</label>`;
  }

  function textareaField(label, name, value = '', options = {}) {
    return `<label class="${options.full ? 'full' : ''}"><span>${escapeHTML(label)}</span><textarea name="${name}" placeholder="${escapeAttr(options.placeholder || '')}">${escapeHTML(value || '')}</textarea></label>`;
  }

  function checkboxField(label, name, checked = false, options = {}) {
    return `<div class="checkbox-row ${options.full ? 'full' : ''}"><input type="checkbox" name="${name}" id="f_${name}" ${checked ? 'checked' : ''}><label for="f_${name}">${escapeHTML(label)}</label></div>`;
  }

  function intervalOptions(includeOnce = true) {
    return Object.entries(intervals).filter(([key]) => includeOnce || key !== 'once').map(([key, val]) => [key,val.label]);
  }

  function categoryOptions(value = '') {
    const cats = state.entities.categories.map(x => typeof x === 'string' ? x : x.name);
    return [['','Vælg kategori'], ...cats.map(x => [x,x])];
  }

  function storeOptions(value = '') {
    const stores = state.entities.stores.map(x => typeof x === 'string' ? x : x.name);
    return [['','Ingen valgt'], ...stores.map(x => [x,x])];
  }

  function openIncomeForm(item = null) {
    const x = item || { interval:'monthly', date:todayISO(), active:true };
    openModal({ title: item ? 'Redigér indkomst' : 'Ny indkomst', eyebrow:'ØKONOMI', body:`<div class="form-grid">${field('Navn','name',x.name,'text',{required:true})}${field('Beløb','amount',x.amount,'number',{required:true,min:0,step:.01})}${selectField('Interval','interval',x.interval,intervalOptions(true))}${field(x.interval==='once'?'Dato':'Startdato','date',x.date||todayISO(),'date')}${selectField('Kategori','category',x.category||'',categoryOptions())}${checkboxField('Aktiv indkomst','active',x.active!==false)}${textareaField('Noter','notes',x.notes,{full:true})}</div>`, onSubmit: data => {
      const payload = { ...x, ...data, amount:num(data.amount), active:Boolean(data.active), id:x.id||uid('inc') };
      upsert(state.finance.incomes,payload); saveState(); toast('Indkomst gemt');
    }});
  }

  function openExpenseForm(item = null, forcedType = null) {
    const x = item || { type:forcedType||'fixed', interval:forcedType==='unexpected'?'once':'monthly', date:todayISO(), active:true };
    openModal({ title:item?'Redigér udgift':'Ny udgift', eyebrow:'BUDGET', body:`<div class="form-grid">${field('Navn','name',x.name,'text',{required:true})}${field('Beløb','amount',x.amount,'number',{required:true,min:0,step:.01})}${selectField('Type','type',x.type,[['fixed','Fast udgift'],['unexpected','Uforudset udgift']])}${selectField('Betalingsinterval','interval',x.interval,intervalOptions(true))}${field('Dato / næste betaling','date',x.date||todayISO(),'date')}${selectField('Kategori','category',x.category||'',categoryOptions())}${checkboxField('Aktiv post','active',x.active!==false)}${textareaField('Noter','notes',x.notes,{full:true})}</div>`, onSubmit:data=>{ const payload={...x,...data,amount:num(data.amount),active:Boolean(data.active),id:x.id||uid('exp')}; upsert(state.finance.expenses,payload); saveState(); toast('Udgift gemt'); }});
  }

  function openDebtForm(item = null) {
    const x = item || { original:'', remaining:'', interest:0, monthlyPayment:'', nextPayment:todayISO() };
    openModal({ title:item?'Redigér gæld':'Ny gældspost', eyebrow:'GÆLD & AFDRAG', body:`<div class="form-grid">${field('Navn','name',x.name,'text',{required:true})}${field('Kreditor','creditor',x.creditor)}${field('Oprindelig gæld','original',x.original,'number',{required:true,min:0,step:.01})}${field('Restgæld','remaining',x.remaining,'number',{required:true,min:0,step:.01})}${field('Årlig rente i %','interest',x.interest,'number',{min:0,step:.01})}${field('Månedligt afdrag','monthlyPayment',x.monthlyPayment,'number',{required:true,min:.01,step:.01})}${field('Næste betaling','nextPayment',x.nextPayment||todayISO(),'date')}${textareaField('Noter','notes',x.notes,{full:true})}</div>`, onSubmit:data=>{ const payload={...x,...data,original:num(data.original),remaining:num(data.remaining),interest:num(data.interest),monthlyPayment:num(data.monthlyPayment),id:x.id||uid('debt')}; upsert(state.finance.debts,payload); saveState(); toast('Gældspost gemt'); }});
  }

  function openSavingForm(item = null) {
    const x = item || { current:0, target:'', monthlyContribution:0, targetDate:'' };
    openModal({ title:item?'Redigér opsparing':'Ny opsparing', eyebrow:'OPSPARING', body:`<div class="form-grid">${field('Navn','name',x.name,'text',{required:true})}${field('Målbeløb','target',x.target,'number',{required:true,min:0,step:.01})}${field('Opsparet nu','current',x.current,'number',{required:true,min:0,step:.01})}${field('Månedlig indbetaling','monthlyContribution',x.monthlyContribution,'number',{min:0,step:.01})}${field('Måldato','targetDate',x.targetDate,'date')}${textareaField('Noter','notes',x.notes,{full:true})}</div>`, onSubmit:data=>{ const payload={...x,...data,target:num(data.target),current:num(data.current),monthlyContribution:num(data.monthlyContribution),id:x.id||uid('sav')}; upsert(state.finance.savings,payload); saveState(); toast('Opsparing gemt'); }});
  }

  function openWishForm(item = null) {
    const x = item || { priority:'medium' };
    openModal({ title:item?'Redigér ønske':'Nyt ønske', eyebrow:'ØNSKELISTE', body:`<div class="form-grid">${field('Ønske','name',x.name,'text',{required:true})}${field('Pris','price',x.price,'number',{min:0,step:.01})}${selectField('Prioritet','priority',x.priority,[['high','Høj'],['medium','Mellem'],['low','Lav']])}${selectField('Kategori','category',x.category||'',categoryOptions())}${field('Produktlink','link',x.link,'url',{full:true})}${textareaField('Noter','notes',x.notes,{full:true})}</div>`, onSubmit:data=>{ const payload={...x,...data,price:num(data.price),id:x.id||uid('wish')}; upsert(state.finance.wishes,payload); saveState(); toast('Ønske gemt'); }});
  }

  function openSpendingForm(item = null, forcedKind = null) {
    const x = item || { kind:forcedKind||'purchase', date:todayISO() };
    openModal({ title:item?'Redigér køb':'Nyt køb', eyebrow:'FORBRUG', body:`<div class="form-grid">${field('Navn','name',x.name,'text',{required:true})}${field('Beløb','amount',x.amount,'number',{required:true,min:0,step:.01})}${selectField('Type','kind',x.kind,[['purchase','Indkøb'],['enjoyment','Fornøjelse']])}${field('Dato','date',x.date||todayISO(),'date',{required:true})}${selectField('Butik','store',x.store||'',storeOptions())}${selectField('Kategori','category',x.category||'',categoryOptions())}${textareaField('Noter','notes',x.notes,{full:true})}</div>`, onSubmit:data=>{ const payload={...x,...data,amount:num(data.amount),id:x.id||uid('spend')}; upsert(state.finance.spending,payload); saveState(); toast('Køb gemt'); }});
  }

  function openGiftForm(item = null) {
    const x = item || { status:'maybe', eventDate:'', budget:0 };
    openModal({ title:item?'Redigér gave':'Ny gaveidé', eyebrow:'GAVER', body:`<div class="form-grid">${field('Person','recipient',x.recipient,'text',{required:true})}${field('Gave / idé','item',x.item)}${field('Anledning','occasion',x.occasion)}${field('Dato','eventDate',x.eventDate,'date')}${field('Budget','budget',x.budget,'number',{min:0,step:.01})}${selectField('Status','status',x.status,[['maybe','Måske køb'],['planned','Planlagt'],['bought','Købt']])}${field('Produktlink','link',x.link,'url',{full:true})}${field('Billedlink','imageUrl',x.image?.startsWith('data:')?'':x.image||'','url',{full:true})}<label class="full"><span>Upload billede</span><input type="file" name="imageFile" accept="image/*"><small class="field-help">Gemmes i sikkerhedskopien. Brug gerne et lille billede.</small></label>${textareaField('Noter','notes',x.notes,{full:true})}</div>`, onSubmit:async(data,form)=>{ const file=form.elements.imageFile.files[0]; const image=file?await fileToDataURL(file):(data.imageUrl||x.image||''); const payload={...x,...data,budget:num(data.budget),image,id:x.id||uid('gift')}; delete payload.imageFile; delete payload.imageUrl; upsert(state.finance.gifts,payload); saveState(); toast('Gave gemt'); }});
  }

  function openSaleForm(item = null) {
    const x = item || { status:'draft', askingPrice:0 };
    openModal({ title:item?'Redigér salgsannonce':'Ny salgsannonce', eyebrow:'PRIVAT SALG', body:`<div class="form-grid">${field('Vare','name',x.name,'text',{required:true})}${field('Udbudspris','askingPrice',x.askingPrice,'number',{required:true,min:0,step:.01})}${field('Salgspris','soldPrice',x.soldPrice,'number',{min:0,step:.01})}${selectField('Status','status',x.status,[['draft','Kladde'],['active','Aktiv'],['reserved','Reserveret'],['sold','Solgt']])}${field('Platform','platform',x.platform)}${field('Link til annonce','link',x.link,'url')}${field('Billedlink','imageUrl',x.image?.startsWith('data:')?'':x.image||'','url',{full:true})}<label class="full"><span>Upload billede</span><input type="file" name="imageFile" accept="image/*"></label>${textareaField('Beskrivelse','description',x.description,{full:true})}</div>`, onSubmit:async(data,form)=>{ const file=form.elements.imageFile.files[0]; const image=file?await fileToDataURL(file):(data.imageUrl||x.image||''); const payload={...x,...data,askingPrice:num(data.askingPrice),soldPrice:num(data.soldPrice),image,id:x.id||uid('sale')}; delete payload.imageFile; delete payload.imageUrl; upsert(state.finance.sales,payload); saveState(); toast('Salgsannonce gemt'); }});
  }

  function openWorkForm(item = null, presetDate = null) {
    const defaultJob = state.jobs.find(x=>x.active) || state.jobs[0];
    if (!defaultJob) { toast('Opret et job først','Timer og lønregler skal have et job at regne ud fra.'); navigate('jobs'); return; }
    const x = item || { date:presetDate||todayISO(), jobId:defaultJob.id, schedule:defaultJob.defaultSchedule, dayType:'normal', start:'06:00', end:'14:00', pauseMinutes:defaultJob.pauseMinutes||0, companion:'alone', empties:0, waste:[] };
    const job = getJob(x.jobId) || defaultJob;
    const vehicles = job.vehicles || [];
    openModal({ title:item?'Redigér arbejdsdag':'Registrér arbejdsdag', eyebrow:'ARBEJDE', submitLabel:'Gem registrering', body:`<div class="form-grid">
      ${field('Dato','date',x.date,'date',{required:true})}
      ${selectField('Job','jobId',x.jobId,state.jobs.map(j=>[j.id,j.name]),{required:true})}
      ${selectField('Ugens arbejdstid','schedule',x.schedule,Object.entries(schedules).map(([id,s])=>[id,s.label]),{required:true})}
      ${selectField('Dagstype','dayType',x.dayType,[['normal','Arbejdsdag'],['absence','Fravær'],['dayoff','Fridag'],['vacation','Ferie']])}
      ${field('Start','start',x.start,'time')}${field('Slut','end',x.end,'time')}
      ${field('Selvbetalt pause (min.)','pauseMinutes',x.pauseMinutes,'number',{min:0,step:1})}
      ${selectField('Vogn nr.','vehicle',x.vehicle||'',[['','Vælg vogn'],...vehicles.map(v=>[v,v])])}
      ${selectField('Kørt med','companion',x.companion,[['alone','Alene'],['colleague','Kollega'],['relief','Afløser'],['temp','Vikar']])}
      ${field('Navn på makker','companionName',x.companionName)}
      ${field('Antal tømninger','empties',x.empties,'number',{min:0,step:1})}
      ${checkboxField('Fravær er lønnet efter dagsnorm','paidAbsence',Boolean(x.paidAbsence),{full:true})}
      <div class="full"><label>Affaldstyper</label><div class="chip-group mt-1">${wasteTypes.map(w=>`<label class="chip-check"><input type="checkbox" name="waste" value="${w}" ${(x.waste||[]).includes(w)?'checked':''}><span>${w}</span></label>`).join('')}</div></div>
      ${textareaField('Noter','notes',x.notes,{full:true})}
      </div>`, onSubmit:data=>{
        const waste=[...el.modalForm.querySelectorAll('input[name="waste"]:checked')].map(i=>i.value);
        const payload={...x,...data,pauseMinutes:integer(data.pauseMinutes),empties:integer(data.empties),paidAbsence:Boolean(data.paidAbsence),waste,id:x.id||uid('work')};
        upsert(state.work.entries,payload); saveState(); toast('Arbejdsdag gemt','Timer og overarbejde er genberegnet.');
      }});
  }

  function openPlanForm(item = null, presetDate = null) {
    const x = item || { date:presetDate||todayISO(), title:'Arbejdsplan', type:'work', start:'06:00', end:'14:00' };
    openModal({ title:item?'Redigér arbejdsplan':'Ny arbejdsplan', eyebrow:'KALENDER', body:`<div class="form-grid">${field('Dato','date',x.date,'date',{required:true})}${field('Titel','title',x.title,'text',{required:true})}${field('Start','start',x.start,'time')}${field('Slut','end',x.end,'time')}${selectField('Type','type',x.type,[['work','Arbejde'],['absence','Fravær'],['other','Andet']])}${textareaField('Noter','notes',x.notes,{full:true})}</div>`, onSubmit:data=>{ const payload={...x,...data,id:x.id||uid('plan')}; upsert(state.work.plans,payload); saveState(); toast('Arbejdsplan gemt'); }});
  }

  function openPaydayForm(item = null) {
    const x = item || { date:todayISO(), label:'Lønudbetaling', amount:'' };
    openModal({ title:item?'Redigér lønudbetaling':'Ny lønudbetaling', eyebrow:'KALENDER', body:`<div class="form-grid">${field('Dato','date',x.date,'date',{required:true})}${field('Titel','label',x.label,'text',{required:true})}${field('Forventet beløb','amount',x.amount,'number',{min:0,step:.01})}${textareaField('Noter','notes',x.notes,{full:true})}</div>`, onSubmit:data=>{ const payload={...x,...data,amount:num(data.amount),id:x.id||uid('pay')}; upsert(state.work.paydays,payload); saveState(); toast('Lønudbetaling gemt'); }});
  }

  function openJobForm(item = null) {
    const x = item || { active:true,hourlyRate:0,weeklyHours:37,defaultSchedule:'5d',pieceRate:true,overtimePercent:50,flexPercent:0,taxPercent:38,deductionMonthly:0,payFrequency:'monthly',payDay:31,payPeriodStart:todayISO(),pauseMinutes:0,employmentType:'Fastansat',vehicles:[] };
    openModal({ title:item?'Redigér job':'Nyt job', eyebrow:'SYSTEM', body:`<div class="form-grid">
      ${field('Jobnavn','name',x.name,'text',{required:true})}${field('Ansættelsesforhold','employmentType',x.employmentType)}
      ${field('Timeløn','hourlyRate',x.hourlyRate,'number',{required:true,min:0,step:.01})}${field('Timer pr. uge','weeklyHours',x.weeklyHours,'number',{min:0,step:.01})}
      ${selectField('Standard arbejdstid','defaultSchedule',x.defaultSchedule,Object.entries(schedules).map(([id,s])=>[id,s.label]))}${checkboxField('Brug akkordgaranti','pieceRate',x.pieceRate!==false)}
      ${field('Overarbejdstillæg i %','overtimePercent',x.overtimePercent,'number',{min:0,step:.01})}${field('Fritvalg i %','flexPercent',x.flexPercent,'number',{min:0,step:.01})}
      ${field('Trækprocent','taxPercent',x.taxPercent,'number',{min:0,max:100,step:.01})}${field('Månedligt fradrag','deductionMonthly',x.deductionMonthly,'number',{min:0,step:.01})}
      ${selectField('Lønperiode','payFrequency',x.payFrequency,[['monthly','Månedlig'],['biweekly','Hver 14. dag']])}${field('Lønudbetalingsdag (månedlig)','payDay',x.payDay,'number',{min:1,max:31,step:1})}
      ${field('Startdato for 14-dages rytme','payPeriodStart',x.payPeriodStart||todayISO(),'date',{help:'Brug første dag i en kendt lønperiode.'})}
      ${field('Daglig selvbetalt pause (min.)','pauseMinutes',x.pauseMinutes,'number',{min:0,step:1})}${field('Vogne – adskilt med komma','vehiclesText',(x.vehicles||[]).join(', '),'text',{placeholder:'Scania 1, MAN 2'})}
      ${checkboxField('Jobbet er aktivt','active',x.active!==false,{full:true})}${textareaField('Noter','notes',x.notes,{full:true})}
      </div>`, onSubmit:data=>{ const vehicles=(data.vehiclesText||'').split(',').map(v=>v.trim()).filter(Boolean); const payload={...x,...data,hourlyRate:num(data.hourlyRate),weeklyHours:num(data.weeklyHours),overtimePercent:num(data.overtimePercent),flexPercent:num(data.flexPercent),taxPercent:num(data.taxPercent),deductionMonthly:num(data.deductionMonthly),payDay:integer(data.payDay),pauseMinutes:integer(data.pauseMinutes),pieceRate:Boolean(data.pieceRate),active:Boolean(data.active),vehicles,id:x.id||uid('job')}; delete payload.vehiclesText; upsert(state.jobs,payload); saveState(); toast('Job gemt'); }});
  }

  function openEntityForm(type = 'categories', index = null) {
    const raw = index !== null ? state.entities[type][index] : null;
    const x = typeof raw === 'string' ? { name:raw, notes:'' } : raw || { name:'', notes:'' };
    openModal({ title:index!==null?'Redigér':'Opret', eyebrow:'GRUPPER & KATEGORIER', body:`<div class="form-grid">${selectField('Type','type',type,[['persons','Person'],['stores','Butik'],['webshops','Webshop'],['categories','Kategori']])}${field('Navn','name',x.name,'text',{required:true})}${field('Kontakt / link','contact',x.contact,'text',{full:true})}${textareaField('Noter','notes',x.notes,{full:true})}</div>`, onSubmit:data=>{ const targetType=data.type; const payload={name:data.name,contact:data.contact||'',notes:data.notes||''}; if(index!==null && targetType===type) state.entities[type][index]=payload; else { if(index!==null) state.entities[type].splice(index,1); state.entities[targetType].push(payload); } saveState(); toast('Oprettet'); }});
  }

  function openGlobalSearch() {
    openModal({ title:'Søg i Mit Overblik', eyebrow:'SØG', submitLabel:'Luk', body:`<label>Søgeord<input id="globalSearchInput" placeholder="Søg efter indkomst, vare, person, arbejdsdag …"></label><div id="globalSearchResults" class="list mt-2"><p class="muted small">Skriv mindst 2 tegn.</p></div>`, onSubmit:()=>{} });
    const input=document.getElementById('globalSearchInput');
    input.addEventListener('input',()=>{ const q=input.value.trim().toLowerCase(); const results=document.getElementById('globalSearchResults'); if(q.length<2){results.innerHTML='<p class="muted small">Skriv mindst 2 tegn.</p>';return;} const hits=searchAll(q).slice(0,20); results.innerHTML=hits.length?hits.map(h=>`<button class="list-item" style="width:100%;text-align:left;cursor:pointer" data-action="search-result" data-page="${h.page}" type="button"><span class="list-icon">${h.icon}</span><span class="list-main"><strong>${escapeHTML(h.title)}</strong><small>${escapeHTML(h.subtitle)}</small></span><span>→</span></button>`).join(''):'<p class="muted small">Ingen resultater.</p>'; });
  }

  function searchAll(q) {
    const hits=[];
    const add=(collection,page,icon,titleFn,subFn)=>collection.forEach(x=>{ const hay=JSON.stringify(x).toLowerCase(); if(hay.includes(q)) hits.push({page,icon,title:titleFn(x),subtitle:subFn(x)}); });
    add(state.finance.incomes,'income','◴',x=>x.name,x=>money(x.amount));
    add(state.finance.expenses,'budget','◔',x=>x.name,x=>money(x.amount));
    add(state.finance.debts,'debt','▰',x=>x.name,x=>money(x.remaining));
    add(state.finance.savings,'savings','★',x=>x.name,x=>money(x.current));
    add(state.finance.wishes,'savings','◇',x=>x.name,x=>money(x.price));
    add(state.finance.spending,'spending','▣',x=>x.name,x=>formatDate(x.date));
    add(state.finance.gifts,'gifts','🎁',x=>x.recipient,x=>x.item||'Gave');
    add(state.finance.sales,'sales','◇',x=>x.name,x=>x.status);
    add(state.work.entries,'work-entry','✓',x=>formatDate(x.date),x=>x.vehicle||'Arbejdsdag');
    add(state.jobs,'jobs','▣',x=>x.name,x=>money(x.hourlyRate));
    return hits;
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type:'application/json' });
    const url = URL.createObjectURL(blob);
    const a=document.createElement('a'); a.href=url; a.download=`mit-overblik-backup-${todayISO()}.json`; a.click(); URL.revokeObjectURL(url); toast('Sikkerhedskopi oprettet');
  }

  async function importData(file) {
    try { const text=await file.text(); const parsed=JSON.parse(text); state=migrateState(parsed); saveState(); renderNav(); toast('Sikkerhedskopi importeret'); }
    catch(error){ console.error(error); toast('Import mislykkedes','Filen er ikke en gyldig Mit Overblik-backup.'); }
  }

  async function deleteItem(type,id) {
    const map={income:state.finance.incomes,expense:state.finance.expenses,debt:state.finance.debts,saving:state.finance.savings,wish:state.finance.wishes,spending:state.finance.spending,gift:state.finance.gifts,sale:state.finance.sales,work:state.work.entries,job:state.jobs};
    const arr=map[type]; if(!arr) return;
    if(type==='job' && state.work.entries.some(x=>x.jobId===id)){ toast('Jobbet bruges stadig','Slet eller flyt arbejdsregistreringerne først.'); return; }
    if(await askConfirm('Slet post?','Handlingen kan ikke fortrydes. Tag eventuelt en sikkerhedskopi først.')){ const idx=arr.findIndex(x=>x.id===id); if(idx>=0) arr.splice(idx,1); saveState(); renderNav(); toast('Post slettet'); }
  }

  function editItem(type,id) {
    const map={income:[state.finance.incomes,openIncomeForm],expense:[state.finance.expenses,openExpenseForm],debt:[state.finance.debts,openDebtForm],saving:[state.finance.savings,openSavingForm],wish:[state.finance.wishes,openWishForm],spending:[state.finance.spending,openSpendingForm],gift:[state.finance.gifts,openGiftForm],sale:[state.finance.sales,openSaleForm],work:[state.work.entries,openWorkForm],job:[state.jobs,openJobForm]};
    const [arr,fn]=map[type]||[]; const item=arr?.find(x=>x.id===id); if(item) fn(item);
  }

  function handleAction(target) {
    const action=target.dataset.action;
    if(!action) return false;
    const id=target.dataset.id;
    const type=target.dataset.type;
    const actions={
      'add-income':()=>openIncomeForm(),
      'add-expense':()=>openExpenseForm(),
      'add-fixed-expense':()=>openExpenseForm(null,'fixed'),
      'add-unexpected-expense':()=>openExpenseForm(null,'unexpected'),
      'add-debt':()=>openDebtForm(),
      'add-saving':()=>openSavingForm(),
      'add-wish':()=>openWishForm(),
      'add-spending':()=>openSpendingForm(),
      'add-purchase':()=>openSpendingForm(null,'purchase'),
      'add-enjoyment':()=>openSpendingForm(null,'enjoyment'),
      'add-gift':()=>openGiftForm(),
      'add-sale':()=>openSaleForm(),
      'add-work':()=>openWorkForm(),
      'add-plan':()=>openPlanForm(),
      'add-payday':()=>openPaydayForm(),
      'add-job':()=>openJobForm(),
      'add-entity':()=>openEntityForm(type||'categories'),
      'edit-job':()=>editItem('job',id),
      'delete-job':()=>deleteItem('job',id),
      'edit-entity':()=>openEntityForm(type,Number(target.dataset.index)),
      'delete-entity':async()=>{ const index=Number(target.dataset.index); if(await askConfirm('Slet element?','Elementet fjernes fra listen, men eksisterende poster beholder deres tekst.')){ state.entities[type].splice(index,1); saveState(); toast('Element slettet'); } },
      'export-data':exportData,
      'import-data':()=>el.importInput.click(),
      'reset-data':async()=>{ if(await askConfirm('Nulstil alle data?','Alt slettes på denne enhed. Denne handling kan ikke fortrydes.')){ state=defaultState(); saveState(); renderNav(); toast('Appen er nulstillet'); } },
      'settings-tab':()=>{ state.ui.settingsTab=target.dataset.tab; saveState(); },
      'accent-color':()=>{ state.settings.accent=target.dataset.color; saveState(); },
      'calendar-prev':()=>changeCalendarMonth(-1),
      'calendar-next':()=>changeCalendarMonth(1),
      'calendar-day':()=>openPlanForm(null,target.dataset.date),
      'search-result':()=>{ closeModal(); navigate(target.dataset.page); }
    };
    if(action.startsWith('edit-')) editItem(action.replace('edit-',''),id);
    else if(action.startsWith('delete-') && !['delete-job','delete-entity'].includes(action)) deleteItem(action.replace('delete-',''),id);
    else actions[action]?.();
    return true;
  }

  function globalAdd() {
    const map={dashboard:openWorkForm,income:openIncomeForm,budget:openExpenseForm,debt:openDebtForm,savings:openSavingForm,spending:openSpendingForm,gifts:openGiftForm,sales:openSaleForm,'work-entry':openWorkForm,'work-overview':openWorkForm,calendar:openPlanForm,jobs:openJobForm,entities:()=>openEntityForm(),settings:openIncomeForm};
    (map[currentPage]||openIncomeForm)();
  }

  function changeCalendarMonth(delta) {
    const d=new Date(`${state.ui.calendarMonth}-01T12:00:00`); d.setMonth(d.getMonth()+delta); state.ui.calendarMonth=localISO(d).slice(0,7); saveState();
  }

  function rowActions(type,id,compact=false) {
    return `<span class="row-actions"><button class="mini-btn" data-action="edit-${type}" data-id="${id}" type="button" title="Redigér">✎</button><button class="mini-btn danger" data-action="delete-${type}" data-id="${id}" type="button" title="Slet">⌫</button></span>`;
  }

  function giftStatusBadge(status) {
    return status==='bought'?'<span class="badge good">Købt</span>':status==='planned'?'<span class="badge info">Planlagt</span>':'<span class="badge warn">Måske køb</span>';
  }
  function saleStatusBadge(status) {
    const labels={draft:'Kladde',active:'Aktiv',reserved:'Reserveret',sold:'Solgt'};
    const tone={draft:'',active:'info',reserved:'warn',sold:'good'}[status]||'';
    return `<span class="badge ${tone}">${labels[status]||status}</span>`;
  }
  function workTypeBadge(type) {
    const labels={normal:'Arbejde',absence:'Fravær',dayoff:'Fridag',vacation:'Ferie'};
    const tone={normal:'info',absence:'warn',dayoff:'',vacation:'good'}[type]||'';
    return `<span class="badge ${tone}">${labels[type]||'Arbejde'}</span>`;
  }
  function dayTypeLabel(type){ return {normal:'Arbejdsdag',absence:'Fravær',dayoff:'Fridag',vacation:'Ferie'}[type]||type; }
  function companionLabel(x){ return x.companion==='alone'?'Alene':x.companionName||({colleague:'Kollega',relief:'Afløser',temp:'Vikar'}[x.companion]||'Makker'); }
  function typeLabel(type){ return {persons:'Person',stores:'Butik',webshops:'Webshop',categories:'Kategori'}[type]||type; }
  function intervalLabel(key){ return intervals[key]?.label||'Én gang'; }
  function getJob(id){ return state.jobs.find(x=>x.id===id); }
  function upsert(arr,item){ const i=arr.findIndex(x=>x.id===item.id); if(i>=0) arr[i]=item; else arr.push(item); }
  function sum(arr,fn){ return arr.reduce((total,item)=>total+num(fn(item)),0); }
  function num(value){ const n=Number(value); return Number.isFinite(n)?n:0; }
  function round2(value){ return Math.round((num(value)+Number.EPSILON)*100)/100; }
  function integer(value){ return Math.round(num(value)); }
  function money(value){ return new Intl.NumberFormat('da-DK',{style:'currency',currency:state.settings.currency||'DKK',maximumFractionDigits:0}).format(num(value)); }
  function hours(value){ return `${num(value).toLocaleString('da-DK',{minimumFractionDigits:0,maximumFractionDigits:2})} t.`; }
  function formatDate(value){ if(!value) return '—'; const d=new Date(`${value}T12:00:00`); return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('da-DK',{day:'2-digit',month:'short',year:'numeric'}).format(d); }
  function formatMonth(value){ const d=value instanceof Date?value:new Date(value); return new Intl.DateTimeFormat('da-DK',{month:'long',year:'numeric'}).format(d); }
  function localISO(date){ const y=date.getFullYear(); const m=String(date.getMonth()+1).padStart(2,'0'); const d=String(date.getDate()).padStart(2,'0'); return `${y}-${m}-${d}`; }
  function isInMonth(date,month){ return Boolean(date && month && String(date).slice(0,7)===month); }
  function progressPct(current,target){ return num(target)>0?Math.max(0,Math.min(100,num(current)/num(target)*100)):0; }
  function addMonths(date,months){ const d=new Date(date); d.setMonth(d.getMonth()+Math.max(0,integer(months))); return d; }
  function estimatedDebtMonths(d){ const P=num(d.remaining), payment=num(d.monthlyPayment), annual=num(d.interest)/100; if(P<=0) return 0; if(payment<=0) return 999; const r=annual/12; if(r<=0) return Math.ceil(P/payment); if(payment<=P*r) return 999; return Math.max(1,Math.ceil(-Math.log(1-r*P/payment)/Math.log(1+r))); }
  function durationHours(start,end,pause=0){ if(!start||!end) return 0; const [sh,sm]=start.split(':').map(Number),[eh,em]=end.split(':').map(Number); let mins=(eh*60+em)-(sh*60+sm); if(mins<0) mins+=24*60; return round2(Math.max(0,(mins-num(pause))/60)); }
  function isoWeekKey(dateStr){ if(!dateStr) return 'unknown'; const date=new Date(`${dateStr}T12:00:00`); const d=new Date(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())); const day=d.getUTCDay()||7; d.setUTCDate(d.getUTCDate()+4-day); const yearStart=new Date(Date.UTC(d.getUTCFullYear(),0,1)); const week=Math.ceil((((d-yearStart)/86400000)+1)/7); return `${d.getUTCFullYear()}-W${String(week).padStart(2,'0')}`; }
  function selected(a,b){ return String(a)===String(b)?'selected':''; }
  function capitalize(s){ return s?s[0].toUpperCase()+s.slice(1):s; }
  function formatBytes(bytes){ if(bytes<1024) return `${bytes} bytes`; if(bytes<1024*1024) return `${(bytes/1024).toFixed(1)} KB`; return `${(bytes/1024/1024).toFixed(1)} MB`; }
  function safeURL(url){ if(!url) return '#'; try{ const u=new URL(url,location.href); return ['http:','https:'].includes(u.protocol)?u.href:'#'; }catch{return '#';} }
  function escapeHTML(value){ return String(value??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }
  function escapeAttr(value){ return escapeHTML(value); }
  function fileToDataURL(file){ return new Promise((resolve,reject)=>{ const reader=new FileReader(); reader.onload=()=>resolve(reader.result); reader.onerror=reject; reader.readAsDataURL(file); }); }

  el.nav.addEventListener('click',e=>{ const btn=e.target.closest('[data-page]'); if(btn) navigate(btn.dataset.page); });
  el.page.addEventListener('click',e=>{ const pageBtn=e.target.closest('[data-page]'); if(pageBtn){navigate(pageBtn.dataset.page);return;} const actionBtn=e.target.closest('[data-action]'); if(actionBtn) handleAction(actionBtn); });
  el.page.addEventListener('change',e=>{
    const key=e.target.dataset.change; if(!key) return;
    if(key==='work-month') state.ui.workMonth=e.target.value;
    if(key==='spending-month') state.ui.spendingMonth=e.target.value;
    if(key==='theme-setting') state.settings.theme=e.target.value;
    if(key==='start-page') state.settings.startPage=e.target.value;
    if(key==='user-name') state.settings.userName=e.target.value;
    if(key==='currency') state.settings.currency=e.target.value;
    saveState();
  });
  el.modalBody.addEventListener('click',e=>{ const actionBtn=e.target.closest('[data-action]'); if(actionBtn) handleAction(actionBtn); });
  el.modalForm.addEventListener('submit',async e=>{
    e.preventDefault();
    if(e.submitter?.value==='cancel'){ closeModal(); return; }
    if(!el.modalForm.reportValidity()) return;
    const handler=modalHandler;
    if(!handler){ closeModal(); return; }
    el.modalSaveBtn.disabled=true;
    try{ await handler(formDataObject(el.modalForm),el.modalForm); closeModal(); }
    catch(error){ console.error(error); toast('Kunne ikke gemme',error.message||'Prøv igen.'); }
    finally{ el.modalSaveBtn.disabled=false; }
  });
  el.confirmDialog.addEventListener('close',()=>{ const answer=el.confirmDialog.returnValue==='confirm'; confirmHandler?.(answer); confirmHandler=null; });
  el.menuBtn.addEventListener('click',()=>document.body.classList.toggle('nav-open'));
  el.mobileOverlay.addEventListener('click',()=>document.body.classList.remove('nav-open'));
  el.globalAddBtn.addEventListener('click',globalAdd);
  el.themeBtn.addEventListener('click',()=>{ state.settings.theme=state.settings.theme==='dark'?'light':'dark'; saveState(); toast(state.settings.theme==='dark'?'Mørkt tema':'Lyst tema'); });
  el.searchBtn.addEventListener('click',openGlobalSearch);
  el.quickBackupBtn.addEventListener('click',exportData);
  el.importInput.addEventListener('change',()=>{ const file=el.importInput.files[0]; if(file) importData(file); el.importInput.value=''; });
  window.addEventListener('hashchange',()=>{ const page=location.hash.replace('#/',''); if(pageInfo[page] && page!==currentPage){ currentPage=page; renderNav(); renderPage(); } });

  applyTheme();
  renderNav();
  navigate(currentPage);

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(error=>console.warn('Service worker kunne ikke registreres',error)));
  }
})();
