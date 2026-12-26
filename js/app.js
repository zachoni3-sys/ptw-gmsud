/* ==========================================================================
   PTW GM SUD — Main Application Controller
   Exact GM SUD / HSE "PERMIS DE TRAVAIL" workflow:
   Arabic input -> Online/Offline FR translation -> Editable A4 Word (.docx)
   ========================================================================== */

(function () {
  const STORAGE_PERMITS = 'ptw_gmsud_permits_v1';
  const STORAGE_SETTINGS = 'ptw_gmsud_settings_v1';
  const STORAGE_SEQ = 'ptw_gmsud_seq_v1';

  const DEFAULT_SETTINGS = {
    docTitleFr: 'PERMIS DE TRAVAIL',
    prefix: 'GMS-PTW',
    defaultServiceAr: 'مصلحة الصيانة',
    preferOnline: true,
    logoLeft: '',
    logoRight: ''
  };

  let state = {
    view: 'home',
    step: 1,
    permits: [],
    settings: { ...DEFAULT_SETTINGS },
    currentId: null,
    filterStatus: 'all',
    searchQuery: '',
    autoTranslate: true,
    deferredPrompt: null,
    trBadges: {} // fieldKey -> 'online' | 'offline' | 'offline-name'
  };

  // Helpers
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const ic = name => window.PTW_ICONS[name] || '';

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function nowTime() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function formatDateFR(iso) {
    if (!iso) return '';
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getNested(obj, path) {
    return path.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : ''), obj);
  }

  function setNested(obj, path, val) {
    const keys = path.split('.');
    let cur = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!cur[keys[i]] || typeof cur[keys[i]] !== 'object') cur[keys[i]] = {};
      cur = cur[keys[i]];
    }
    cur[keys[keys.length - 1]] = val;
  }

  function showToast(msg, type = 'default') {
    const el = $('#toast');
    el.dir = 'rtl';
    el.textContent = msg;
    el.className = `toast show ${type === 'success' ? 'toast-success' : type === 'danger' ? 'toast-danger' : ''}`;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 2800);
  }

  function nextRef() {
    const seq = parseInt(localStorage.getItem(STORAGE_SEQ) || '1', 10);
    localStorage.setItem(STORAGE_SEQ, String(seq + 1));
    const yr = new Date().getFullYear();
    const prefix = (state.settings.prefix || 'GMS-PTW').trim();
    return `${prefix}-${yr}-${String(seq).padStart(4, '0')}`;
  }

  function createEmptyPermit(preset = null) {
    const today = todayISO();
    const serviceAr = state.settings.defaultServiceAr || 'مصلحة الصيانة';
    const serviceFr = window.PTW_TRANSLATOR.translateOffline(serviceAr);
    return {
      id: 'ptw_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      ref: nextRef(),
      presetId: preset ? preset.id : 'custom',
      status: 'draft',
      isSample: false,
      updatedAt: new Date().toISOString(),
      date: today,
      zoneAr: '',
      zoneFr: '',
      equipementAr: '',
      equipementFr: '',
      demandeurRole: 'maintenance', // 'maintenance' | 'production' | 'both'
      descriptionAr: '',
      descriptionFr: '',
      toolsAr: preset ? preset.defaultToolsAr : '',
      toolsFr: preset ? preset.defaultToolsFr : '',
      demandeur: { nomAr: '', nomFr: '', prenomAr: '', prenomFr: '', serviceAr, serviceFr, date: today },
      risks: preset ? [...preset.risks] : [],
      measures: preset ? [...preset.measures] : [],
      autresMesuresAr: '',
      autresMesuresFr: '',
      approbateur: { nomAr: '', nomFr: '', prenomAr: '', prenomFr: '', serviceAr, serviceFr, date: today },
      security: preset ? [...preset.security] : [],
      autresSecuriteAr: '',
      autresSecuriteFr: '',
      securite: { nomAr: '', nomFr: '', prenomAr: '', prenomFr: '', date: today, heure: nowTime() },
      chefTech: { nomAr: '', nomFr: '', prenomAr: '', prenomFr: '', date: today },
      respExec: { nomAr: '', nomFr: '', prenomAr: '', prenomFr: '', fonctionAr: '', fonctionFr: '' },
      executant: { nomAr: '', nomFr: '', prenomAr: '', prenomFr: '', fonctionAr: '', fonctionFr: '' },
      closeExec: { nomAr: '', nomFr: '', prenomAr: '', prenomFr: '' },
      closeMaint: { nomAr: '', nomFr: '', prenomAr: '', prenomFr: '' },
      signatures: {}
    };
  }

  function createSamplePermit() {
    const today = todayISO();
    return {
      id: 'sample_hot_001',
      ref: `${state.settings.prefix || 'GMS-PTW'}-${new Date().getFullYear()}-0001`,
      presetId: 'hot_work',
      status: 'active',
      isSample: true,
      updatedAt: new Date().toISOString(),
      date: today,
      zoneAr: 'قسم الطحن - الطابق الثاني',
      zoneFr: 'Section mouture - 2ème étage',
      equipementAr: 'ناقل حلزوني رقم 03',
      equipementFr: 'Vis sans fin N° 03',
      demandeurRole: 'maintenance',
      descriptionAr: 'لحام هيكل حامل للناقل الحلزوني وتجديد الصفيحة المعدنية',
      descriptionFr: 'Soudage du support de la vis sans fin et remise en état de la tôle métallique',
      toolsAr: 'آلة لحام، صاروخ تجليخ، مطفأة حريق، كابل كهربائي',
      toolsFr: 'Poste à souder, meuleuse, extincteur, câble électrique',
      demandeur: {
        nomAr: 'منصوري', nomFr: 'Mansouri',
        prenomAr: 'محمد', prenomFr: 'Mohamed',
        serviceAr: 'مصلحة الصيانة', serviceFr: 'Service maintenance',
        date: today
      },
      risks: ['flamme_nue', 'particule_etincelle', 'produit_inflammable', 'poussiere_dangereuse', 'bruit'],
      measures: ['protection_individuelle', 'nettoyage', 'depoussierage', 'ventilation', 'degager_inflammable', 'surveillance_travaux', 'issue_secours', 'machine_arret', 'pancarte_cadenas'],
      autresMesuresAr: 'إبعاد أكياس الدقيق لمسافة 10 أمتار',
      autresMesuresFr: 'Éloigner les sacs de farine dans un rayon de 10 mètres',
      approbateur: {
        nomAr: 'براهيمي', nomFr: 'Brahimi',
        prenomAr: 'كريم', prenomFr: 'Karim',
        serviceAr: 'مصلحة الصيانة', serviceFr: 'Service maintenance',
        date: today
      },
      security: ['extincteur', 'lance_eau', 'agent_intervention', 'balisage', 'epi_specifique', 'controle_atmosphere'],
      autresSecuriteAr: 'مراقبة الموقع 30 دقيقة بعد انتهاء اللحام',
      autresSecuriteFr: 'Surveillance de la zone 30 min après la fin du soudage',
      securite: {
        nomAr: 'بن علي', nomFr: 'Ben Ali',
        prenomAr: 'سعيد', prenomFr: 'Saïd',
        date: today, heure: '08:30'
      },
      chefTech: { nomAr: 'ساعد', nomFr: 'Saad', prenomAr: 'يوسف', prenomFr: 'Youssef', date: today },
      respExec: { nomAr: 'بوعلام', nomFr: 'Boualem', prenomAr: 'رشيد', prenomFr: 'Rachid', fonctionAr: 'رئيس فريق الصيانة', fonctionFr: "Chef d'équipe maintenance" },
      executant: { nomAr: 'خالد', nomFr: 'Khaled', prenomAr: 'أمين', prenomFr: 'Amine', fonctionAr: 'عامل لحام', fonctionFr: 'Soudeur' },
      closeExec: { nomAr: '', nomFr: '', prenomAr: '', prenomFr: '' },
      closeMaint: { nomAr: '', nomFr: '', prenomAr: '', prenomFr: '' },
      signatures: {}
    };
  }

  function loadStorage() {
    try {
      const savedSettings = JSON.parse(localStorage.getItem(STORAGE_SETTINGS) || 'null');
      if (savedSettings) state.settings = { ...DEFAULT_SETTINGS, ...savedSettings };
    } catch {}
    try {
      const savedPermits = JSON.parse(localStorage.getItem(STORAGE_PERMITS) || 'null');
      if (Array.isArray(savedPermits) && savedPermits.length > 0) {
        state.permits = savedPermits;
      } else {
        state.permits = [createSamplePermit()];
        localStorage.setItem(STORAGE_SEQ, '2');
        savePermits();
      }
    } catch {
      state.permits = [createSamplePermit()];
    }
  }

  function savePermits() {
    localStorage.setItem(STORAGE_PERMITS, JSON.stringify(state.permits));
    updateStatsAndBadges();
  }

  function saveSettings() {
    localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(state.settings));
  }

  function getCurrentPermit() {
    return state.permits.find(p => p.id === state.currentId) || null;
  }

  function updateOnlineStatus() {
    const isOnline = navigator.onLine;
    const pill = $('#online-pill');
    const lbl = $('#online-label');
    const hint = $('#tr-mode-hint');
    if (isOnline) {
      pill.classList.remove('is-offline');
      lbl.textContent = 'متصل';
      if (hint) hint.textContent = 'الإنترنت متوفر: ترجمة آلية ذكية (مع قاموس صناعي احتياطي)';
    } else {
      pill.classList.add('is-offline');
      lbl.textContent = 'دون إنترنت';
      if (hint) hint.textContent = 'وضع دون إنترنت: الترجمة تعمل بالقاموس الصناعي المدمج محلياً';
    }
  }

  function updateStatsAndBadges() {
    const total = state.permits.length;
    const active = state.permits.filter(p => p.status === 'active').length;
    const draft = state.permits.filter(p => p.status === 'draft').length;
    $('#stat-total').textContent = total;
    $('#stat-active').textContent = active;
    $('#stat-draft').textContent = draft;
    const badge = $('#nav-badge-count');
    if (total > 0) {
      badge.hidden = false;
      badge.textContent = total;
    } else {
      badge.hidden = true;
    }
  }

  function injectIcons() {
    $$('[data-icon]').forEach(el => {
      const name = el.getAttribute('data-icon');
      if (ic(name)) el.innerHTML = ic(name);
    });
  }

  // Navigation
  function go(viewName, opts = {}) {
    state.view = viewName;
    $$('.view').forEach(v => v.classList.toggle('active', v.id === `view-${viewName}`));
    $$('[data-nav]').forEach(btn => {
      if (btn.classList.contains('bottom-nav-btn') || btn.classList.contains('desktop-nav-btn')) {
        btn.classList.toggle('active', btn.getAttribute('data-nav') === viewName);
      }
    });
    if (opts.filterStatus) state.filterStatus = opts.filterStatus;

    if (viewName === 'home') renderHome();
    if (viewName === 'list') renderList();
    if (viewName === 'editor') renderEditor();
    if (viewName === 'preview') renderPreview();
    if (viewName === 'settings') renderSettings();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ==================== HOME ====================
  function renderHome() {
    updateStatsAndBadges();
    const grid = $('#preset-grid');
    grid.innerHTML = window.GM_FORM_SCHEMA.presets.map(p => `
      <button type="button" class="template-card" data-preset="${p.id}" style="--tpl-color:${p.color}; --tpl-bg:${p.bg};">
        <div class="template-icon">${ic(p.icon)}</div>
        <div class="template-body">
          <span class="template-code">GM SUD · HSE</span>
          <div class="template-title">${escHtml(p.ar)}</div>
          <div class="bi-sub">${escHtml(p.fr)}</div>
          <div class="template-desc">${escHtml(p.descAr)}</div>
        </div>
        <div class="template-arrow">${ic('chevron')}</div>
      </button>
    `).join('');

    $$('[data-preset]', grid).forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = window.GM_FORM_SCHEMA.presets.find(x => x.id === btn.dataset.preset);
        const p = createEmptyPermit(preset);
        state.permits.unshift(p);
        state.currentId = p.id;
        state.step = 1;
        state.trBadges = {};
        savePermits();
        go('editor');
      });
    });

    const recent = state.permits.slice(0, 3);
    const recentWrap = $('#recent-section');
    if (recent.length === 0) {
      recentWrap.hidden = true;
    } else {
      recentWrap.hidden = false;
      $('#recent-list').innerHTML = recent.map(permitCardHtml).join('');
      bindPermitCardActions($('#recent-list'));
    }
  }

  // ==================== REGISTER / LIST ====================
  function statusLabel(s) {
    if (s === 'active') return 'قيد التنفيذ';
    if (s === 'closed') return 'مغلق';
    return 'مسودة';
  }

  function permitCardHtml(p) {
    const preset = window.GM_FORM_SCHEMA.presets.find(x => x.id === p.presetId);
    const color = preset ? preset.color : '#0f2942';
    const title = p.descriptionAr || p.descriptionFr || (preset ? preset.ar : 'تصريح عمل بدون وصف');
    const subFr = p.descriptionFr || '';
    const loc = p.zoneAr || p.zoneFr || '—';
    const eq = p.equipementAr || p.equipementFr || '';
    return `
      <article class="permit-card" data-id="${p.id}">
        <div class="permit-card-top">
          <div class="permit-type-row">
            <span class="permit-dot" style="background:${color};"></span>
            <span class="permit-num">${escHtml(p.ref)}</span>
            ${p.isSample ? '<span class="permit-sample-tag">مثال</span>' : ''}
          </div>
          <span class="status-badge status-${p.status}">${statusLabel(p.status)}</span>
        </div>
        <div>
          <h3 class="permit-card-title">${escHtml(title)}</h3>
          ${subFr ? `<div class="bi-sub" style="margin-top:2px;">${escHtml(subFr)}</div>` : ''}
        </div>
        <div class="permit-meta">
          <span class="permit-meta-item">${ic('pin')} ${escHtml(loc)}${eq ? ' · ' + escHtml(eq) : ''}</span>
          <span class="permit-meta-item">${ic('calendar')} <span class="mono">${formatDateFR(p.date)}</span></span>
          ${(p.demandeur && (p.demandeur.nomAr || p.demandeur.nomFr)) ? `<span class="permit-meta-item">${ic('user')} ${escHtml([p.demandeur.prenomAr, p.demandeur.nomAr].filter(Boolean).join(' ') || [p.demandeur.prenomFr, p.demandeur.nomFr].filter(Boolean).join(' '))}</span>` : ''}
        </div>
        <div class="permit-card-actions">
          <button type="button" class="btn word-btn btn-sm" data-act="docx">${ic('download')} <span>Word</span></button>
          <button type="button" class="btn btn-primary btn-sm" data-act="preview">${ic('eye')} <span>معاينة</span></button>
          <button type="button" class="btn btn-secondary btn-sm" data-act="edit">${ic('edit')} <span>تعديل</span></button>
          <button type="button" class="btn btn-ghost btn-sm btn-icon" data-act="dup" title="نسخ">${ic('copy')}</button>
          <button type="button" class="btn btn-danger btn-sm btn-icon" data-act="del" title="حذف">${ic('trash')}</button>
        </div>
      </article>
    `;
  }

  function bindPermitCardActions(container) {
    $$('.permit-card', container).forEach(card => {
      const id = card.dataset.id;
      const p = state.permits.find(x => x.id === id);
      if (!p) return;
      card.addEventListener('click', async e => {
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        const act = btn.dataset.act;
        if (act === 'edit') {
          state.currentId = id;
          state.step = 1;
          go('editor');
        } else if (act === 'preview') {
          state.currentId = id;
          go('preview');
        } else if (act === 'docx') {
          await handleDownloadDocx(p, btn);
        } else if (act === 'dup') {
          const clone = JSON.parse(JSON.stringify(p));
          clone.id = 'ptw_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
          clone.ref = nextRef();
          clone.status = 'draft';
          clone.isSample = false;
          clone.date = todayISO();
          clone.updatedAt = new Date().toISOString();
          state.permits.unshift(clone);
          savePermits();
          showToast('تم إنشاء نسخة جديدة من التصريح', 'success');
          if (state.view === 'list') renderList(); else renderHome();
        } else if (act === 'del') {
          if (confirm('هل تريد حذف هذا التصريح نهائياً؟')) {
            state.permits = state.permits.filter(x => x.id !== id);
            savePermits();
            showToast('تم حذف التصريح', 'danger');
            if (state.view === 'list') renderList(); else renderHome();
          }
        }
      });
    });
  }

  function renderList() {
    $$('#status-chips .filter-chip').forEach(ch => {
      ch.classList.toggle('active', ch.dataset.status === state.filterStatus);
    });
    const q = (state.searchQuery || '').trim().toLowerCase();
    const filtered = state.permits.filter(p => {
      if (state.filterStatus !== 'all' && p.status !== state.filterStatus) return false;
      if (!q) return true;
      const hay = [
        p.ref, p.zoneAr, p.zoneFr, p.equipementAr, p.equipementFr,
        p.descriptionAr, p.descriptionFr,
        p.demandeur?.nomAr, p.demandeur?.nomFr, p.demandeur?.prenomAr, p.demandeur?.prenomFr
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });

    const listEl = $('#permit-list');
    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          ${ic('list')}
          <h3>لا توجد تصاريح مطابقة</h3>
          <p>أنشئ تصريح عمل جديداً من قوالب GM SUD الجاهزة</p>
          <button type="button" class="btn btn-primary" id="btn-empty-new">${ic('plus')} <span>تصريح جديد</span></button>
        </div>
      `;
      const btn = $('#btn-empty-new');
      if (btn) btn.addEventListener('click', () => go('home'));
      return;
    }
    listEl.innerHTML = filtered.map(permitCardHtml).join('');
    bindPermitCardActions(listEl);
  }

  // ==================== TRANSLATION PAIRED FIELD BUILDER ====================
  // All Arabic -> French paired fields registry for "Translate All"
  const PAIRED_FIELDS = [
    { ar: 'zoneAr', fr: 'zoneFr', mode: 'text' },
    { ar: 'equipementAr', fr: 'equipementFr', mode: 'text' },
    { ar: 'descriptionAr', fr: 'descriptionFr', mode: 'text' },
    { ar: 'toolsAr', fr: 'toolsFr', mode: 'text' },
    { ar: 'demandeur.nomAr', fr: 'demandeur.nomFr', mode: 'name' },
    { ar: 'demandeur.prenomAr', fr: 'demandeur.prenomFr', mode: 'name' },
    { ar: 'demandeur.serviceAr', fr: 'demandeur.serviceFr', mode: 'text' },
    { ar: 'autresMesuresAr', fr: 'autresMesuresFr', mode: 'text' },
    { ar: 'approbateur.nomAr', fr: 'approbateur.nomFr', mode: 'name' },
    { ar: 'approbateur.prenomAr', fr: 'approbateur.prenomFr', mode: 'name' },
    { ar: 'approbateur.serviceAr', fr: 'approbateur.serviceFr', mode: 'text' },
    { ar: 'autresSecuriteAr', fr: 'autresSecuriteFr', mode: 'text' },
    { ar: 'securite.nomAr', fr: 'securite.nomFr', mode: 'name' },
    { ar: 'securite.prenomAr', fr: 'securite.prenomFr', mode: 'name' },
    { ar: 'chefTech.nomAr', fr: 'chefTech.nomFr', mode: 'name' },
    { ar: 'chefTech.prenomAr', fr: 'chefTech.prenomFr', mode: 'name' },
    { ar: 'respExec.nomAr', fr: 'respExec.nomFr', mode: 'name' },
    { ar: 'respExec.prenomAr', fr: 'respExec.prenomFr', mode: 'name' },
    { ar: 'respExec.fonctionAr', fr: 'respExec.fonctionFr', mode: 'text' },
    { ar: 'executant.nomAr', fr: 'executant.nomFr', mode: 'name' },
    { ar: 'executant.prenomAr', fr: 'executant.prenomFr', mode: 'name' },
    { ar: 'executant.fonctionAr', fr: 'executant.fonctionFr', mode: 'text' },
    { ar: 'closeExec.nomAr', fr: 'closeExec.nomFr', mode: 'name' },
    { ar: 'closeExec.prenomAr', fr: 'closeExec.prenomFr', mode: 'name' },
    { ar: 'closeMaint.nomAr', fr: 'closeMaint.nomFr', mode: 'name' },
    { ar: 'closeMaint.prenomAr', fr: 'closeMaint.prenomFr', mode: 'name' }
  ];

  function biPairHtml(p, opts) {
    const arVal = getNested(p, opts.arPath) || '';
    const frVal = getNested(p, opts.frPath) || '';
    const mode = opts.mode || 'text';
    const src = state.trBadges[opts.frPath];
    const badgeHtml = src === 'online'
      ? '<span class="fr-badge is-online">FR · مترجم بالإنترنت</span>'
      : src && src.startsWith('offline')
        ? '<span class="fr-badge is-offline">FR · قاموس محلي</span>'
        : '<span class="fr-badge">FR · قابل للتعديل</span>';

    const arControl = opts.multiline
      ? `<textarea class="textarea" data-ar="${opts.arPath}" data-fr="${opts.frPath}" data-mode="${mode}" placeholder="${escHtml(opts.placeholderAr || '')}">${escHtml(arVal)}</textarea>`
      : `<input type="text" class="input" data-ar="${opts.arPath}" data-fr="${opts.frPath}" data-mode="${mode}" value="${escHtml(arVal)}" placeholder="${escHtml(opts.placeholderAr || '')}" />`;

    const frControl = opts.multiline
      ? `<textarea class="textarea fr-input" data-bind="${opts.frPath}" placeholder="${escHtml(opts.placeholderFr || 'Traduction française...')}" style="min-height:60px;">${escHtml(frVal)}</textarea>`
      : `<input type="text" class="input fr-input" data-bind="${opts.frPath}" value="${escHtml(frVal)}" placeholder="${escHtml(opts.placeholderFr || 'Traduction française...')}" />`;

    return `
      <div class="bi-pair">
        <div class="bi-pair-head">
          <span class="bi-pair-label">${escHtml(opts.labelAr)} <span class="fr-hint">${escHtml(opts.labelFr)}</span></span>
          <button type="button" class="translate-btn" data-tr-btn data-ar="${opts.arPath}" data-fr="${opts.frPath}" data-mode="${mode}">ترجمة ⟵ FR</button>
        </div>
        ${arControl}
        <div class="fr-output-wrap">
          <div data-badge-for="${opts.frPath}">${badgeHtml}</div>
          ${frControl}
        </div>
      </div>
    `;
  }

  function sigPadHtml(p, key, labelAr, labelFr) {
    const hasImg = p.signatures && p.signatures[key];
    return `
      <div class="sig-block" data-sig-key="${key}">
        <div class="sig-block-head">
          <span class="sig-role-title">${escHtml(labelAr)} <span class="bi-inline">${escHtml(labelFr)}</span></span>
          <button type="button" class="btn btn-ghost btn-sm" data-sig-clear="${key}">مسح</button>
        </div>
        <div class="sig-canvas-wrap">
          <canvas class="sig-canvas" id="sig-canvas-${key}"></canvas>
          <span class="sig-placeholder" id="sig-ph-${key}" ${hasImg ? 'style="display:none;"' : ''}>وقّع هنا بالإصبع أو الفأرة (اختياري — يُدرج في ملف Word)</span>
        </div>
      </div>
    `;
  }

  function checkGridHtml(columns, selectedList, groupName, isRisk) {
    const set = new Set(selectedList || []);
    const all = columns.flat();
    return `
      <div class="gm-check-grid">
        ${all.map(item => `
          <label class="gm-check-item ${isRisk ? 'is-risk' : ''} ${set.has(item.id) ? 'checked' : ''}">
            <input type="checkbox" data-check-group="${groupName}" value="${item.id}" ${set.has(item.id) ? 'checked' : ''} />
            <span class="lbl">
              <span class="lbl-ar">${escHtml(item.ar)}</span>
              <span class="lbl-fr">${escHtml(item.fr)}</span>
            </span>
            <span class="gm-check-box">${ic('check')}</span>
          </label>
        `).join('')}
      </div>
    `;
  }

  // ==================== EDITOR ====================
  function renderEditor() {
    const p = getCurrentPermit();
    if (!p) { go('home'); return; }

    $('#editor-ref-badge').textContent = p.ref;
    $('#editor-status').value = p.status;
    $('#toggle-auto-tr').checked = state.autoTranslate;

    $$('.step-tab').forEach(t => t.classList.toggle('active', Number(t.dataset.step) === state.step));

    const schema = window.GM_FORM_SCHEMA;
    const panels = $('#editor-panels');

    panels.innerHTML = `
      <!-- STEP 1: DEMANDEUR -->
      <div class="editor-panel ${state.step === 1 ? 'active' : ''}" data-panel="1">
        <div class="form-card">
          <h2 class="form-card-title">1. بيانات الطلب والموقع <span class="fr-hint mono">Demandeur</span></h2>
          <div class="form-grid form-grid-2">
            <div class="field">
              <label for="f-date">تاريخ التصريح <span class="bi-inline">Date</span></label>
              <input id="f-date" type="date" class="input mono" data-bind="date" value="${escHtml(p.date)}" />
            </div>
            <div class="field">
              <label for="f-ref">رقم التصريح المرجعي <span class="bi-inline">N°</span></label>
              <input id="f-ref" type="text" class="input mono" data-bind="ref" value="${escHtml(p.ref)}" />
            </div>
          </div>

          <div class="form-grid form-grid-2" style="margin-top:12px;">
            ${biPairHtml(p, {
              arPath: 'zoneAr', frPath: 'zoneFr',
              labelAr: 'المنطقة / الموقع', labelFr: 'Zone',
              placeholderAr: 'مثال: قسم الطحن - الطابق الثاني',
              placeholderFr: 'Ex: Section mouture - 2ème étage'
            })}
            ${biPairHtml(p, {
              arPath: 'equipementAr', frPath: 'equipementFr',
              labelAr: 'المعدة / الآلة', labelFr: 'Equipement',
              placeholderAr: 'مثال: ناقل حلزوني رقم 03',
              placeholderFr: 'Ex: Vis sans fin N° 03'
            })}
          </div>

          <div class="field" style="margin-top:12px;">
            <label>الجهة الطالبة (كما في النموذج)</label>
            <div class="role-toggle-row">
              <button type="button" class="role-pill ${p.demandeurRole === 'maintenance' ? 'active' : ''}" data-dem-role="maintenance">رئيس مصلحة الصيانة<br/><small class="mono" style="font-size:0.65rem;">MAINTENANCE</small></button>
              <button type="button" class="role-pill ${p.demandeurRole === 'production' ? 'active' : ''}" data-dem-role="production">مدير الإنتاج<br/><small class="mono" style="font-size:0.65rem;">PRODUCTION</small></button>
              <button type="button" class="role-pill ${p.demandeurRole === 'both' ? 'active' : ''}" data-dem-role="both">كلاهما معاً</button>
            </div>
          </div>

          <div class="form-grid" style="margin-top:12px;">
            ${biPairHtml(p, {
              arPath: 'descriptionAr', frPath: 'descriptionFr', multiline: true,
              labelAr: 'وصف العمل المطلوب', labelFr: 'Description du travail',
              placeholderAr: 'اكتب تفاصيل العمل بالعربية، مثال: لحام هيكل حامل للناقل وتغيير السير',
              placeholderFr: 'Ex: Soudage du support de convoyeur et changement de courroie'
            })}
            ${biPairHtml(p, {
              arPath: 'toolsAr', frPath: 'toolsFr', multiline: true,
              labelAr: 'المعدات والأدوات المستعملة', labelFr: 'Matériel à Utiliser',
              placeholderAr: 'مثال: آلة لحام، صاروخ تجليخ، مطفأة حريق',
              placeholderFr: 'Ex: Poste à souder, meuleuse, extincteur'
            })}
          </div>
        </div>

        <div class="form-card">
          <h2 class="form-card-title">توقيع الطالب <span class="fr-hint mono">Demandeur</span></h2>
          <div class="form-grid form-grid-2">
            ${biPairHtml(p, { arPath: 'demandeur.nomAr', frPath: 'demandeur.nomFr', mode: 'name', labelAr: 'اللقب', labelFr: 'Nom', placeholderAr: 'مثال: منصوري' })}
            ${biPairHtml(p, { arPath: 'demandeur.prenomAr', frPath: 'demandeur.prenomFr', mode: 'name', labelAr: 'الاسم', labelFr: 'Prénom', placeholderAr: 'مثال: محمد' })}
            ${biPairHtml(p, { arPath: 'demandeur.serviceAr', frPath: 'demandeur.serviceFr', labelAr: 'المصلحة', labelFr: 'Service', placeholderAr: 'مثال: مصلحة الصيانة' })}
            <div class="field">
              <label>تاريخ التوقيع <span class="bi-inline">Date</span></label>
              <input type="date" class="input mono" data-bind="demandeur.date" value="${escHtml(p.demandeur?.date || p.date)}" />
            </div>
          </div>
          <div style="margin-top:12px;">
            ${sigPadHtml(p, 'demandeur', 'التأشيرة / التوقيع', 'Visa Demandeur')}
          </div>
        </div>
      </div>

      <!-- STEP 2: APPROBATEUR -->
      <div class="editor-panel ${state.step === 2 ? 'active' : ''}" data-panel="2">
        <div class="form-card">
          <h2 class="form-card-title">المخاطر المحددة <span class="fr-hint mono">Les risques identifiés</span></h2>
          ${checkGridHtml(schema.risksColumns, p.risks, 'risks', true)}
        </div>

        <div class="form-card">
          <h2 class="form-card-title">الإجراءات الواجب اتخاذها <span class="fr-hint mono">Mesures à prendre</span></h2>
          ${checkGridHtml(schema.measuresColumns, p.measures, 'measures', false)}
          <div style="margin-top:12px;">
            ${biPairHtml(p, {
              arPath: 'autresMesuresAr', frPath: 'autresMesuresFr',
              labelAr: 'إجراءات أخرى (عند اختيار Autres)', labelFr: 'Autres',
              placeholderAr: 'مثال: إبعاد أكياس الدقيق 10 أمتار'
            })}
          </div>
        </div>

        <div class="form-card">
          <h2 class="form-card-title">اعتماد الموافق <span class="fr-hint mono">Approbateur</span></h2>
          <div class="form-grid form-grid-2">
            ${biPairHtml(p, { arPath: 'approbateur.nomAr', frPath: 'approbateur.nomFr', mode: 'name', labelAr: 'اللقب', labelFr: 'Nom' })}
            ${biPairHtml(p, { arPath: 'approbateur.prenomAr', frPath: 'approbateur.prenomFr', mode: 'name', labelAr: 'الاسم', labelFr: 'Prénom' })}
            ${biPairHtml(p, { arPath: 'approbateur.serviceAr', frPath: 'approbateur.serviceFr', labelAr: 'المصلحة', labelFr: 'Service' })}
            <div class="field">
              <label>تاريخ الاعتماد <span class="bi-inline">Date</span></label>
              <input type="date" class="input mono" data-bind="approbateur.date" value="${escHtml(p.approbateur?.date || '')}" />
            </div>
          </div>
          <div style="margin-top:12px;">
            ${sigPadHtml(p, 'approbateur', 'التأشيرة / التوقيع', 'Visa Approbateur')}
          </div>
        </div>
      </div>

      <!-- STEP 3: SÉCURITÉ -->
      <div class="editor-panel ${state.step === 3 ? 'active' : ''}" data-panel="3">
        <div class="form-card">
          <h2 class="form-card-title">إجراءات الأمن والوقاية <span class="fr-hint mono">Sécurité / HSE</span></h2>
          ${checkGridHtml(schema.securityColumns, p.security, 'security', false)}
          <div style="margin-top:12px;">
            ${biPairHtml(p, {
              arPath: 'autresSecuriteAr', frPath: 'autresSecuriteFr', multiline: true,
              labelAr: 'توصيات أمنية إضافية', labelFr: 'Autres',
              placeholderAr: 'مثال: مراقبة الموقع 30 دقيقة بعد انتهاء العمل'
            })}
          </div>
        </div>

        <div class="form-card">
          <h2 class="form-card-title">توقيع مسؤول الأمن <span class="fr-hint mono">Visa Sécurité</span></h2>
          <div class="form-grid form-grid-2">
            ${biPairHtml(p, { arPath: 'securite.nomAr', frPath: 'securite.nomFr', mode: 'name', labelAr: 'اللقب', labelFr: 'Nom' })}
            ${biPairHtml(p, { arPath: 'securite.prenomAr', frPath: 'securite.prenomFr', mode: 'name', labelAr: 'الاسم', labelFr: 'Prénom' })}
            <div class="field">
              <label>التاريخ <span class="bi-inline">Date</span></label>
              <input type="date" class="input mono" data-bind="securite.date" value="${escHtml(p.securite?.date || '')}" />
            </div>
            <div class="field">
              <label>الساعة <span class="bi-inline">Heure</span></label>
              <input type="time" class="input mono" data-bind="securite.heure" value="${escHtml(p.securite?.heure || '')}" />
            </div>
          </div>
          <div style="margin-top:12px;">
            ${sigPadHtml(p, 'securite', 'التأشيرة / التوقيع', 'Visa Sécurité')}
          </div>
        </div>
      </div>

      <!-- STEP 4: DÉBUT DU TRAVAIL & FERMETURE -->
      <div class="editor-panel ${state.step === 4 ? 'active' : ''}" data-panel="4">
        <div class="form-card">
          <h2 class="form-card-title">بداية العمل: رئيس القسم التقني <span class="fr-hint mono">C/ sec technique</span></h2>
          <div class="form-grid form-grid-2">
            ${biPairHtml(p, { arPath: 'chefTech.nomAr', frPath: 'chefTech.nomFr', mode: 'name', labelAr: 'اللقب', labelFr: 'Nom' })}
            ${biPairHtml(p, { arPath: 'chefTech.prenomAr', frPath: 'chefTech.prenomFr', mode: 'name', labelAr: 'الاسم', labelFr: 'Prénom' })}
            <div class="field">
              <label>التاريخ <span class="bi-inline">Date</span></label>
              <input type="date" class="input mono" data-bind="chefTech.date" value="${escHtml(p.chefTech?.date || '')}" />
            </div>
          </div>
          <div style="margin-top:12px;">
            ${sigPadHtml(p, 'chefTech', 'تأشيرة رئيس القسم التقني', 'Visa C/ sec technique')}
          </div>
        </div>

        <div class="form-card">
          <h2 class="form-card-title">مسؤول المنفّذ <span class="fr-hint mono">Responsable de l'exécutant</span></h2>
          <div class="form-grid form-grid-2">
            ${biPairHtml(p, { arPath: 'respExec.nomAr', frPath: 'respExec.nomFr', mode: 'name', labelAr: 'اللقب', labelFr: 'Nom' })}
            ${biPairHtml(p, { arPath: 'respExec.prenomAr', frPath: 'respExec.prenomFr', mode: 'name', labelAr: 'الاسم', labelFr: 'Prénom' })}
            ${biPairHtml(p, { arPath: 'respExec.fonctionAr', frPath: 'respExec.fonctionFr', labelAr: 'الوظيفة', labelFr: 'Fonction', placeholderAr: 'مثال: رئيس فريق الصيانة' })}
          </div>
          <div style="margin-top:12px;">
            ${sigPadHtml(p, 'respExec', 'تأشيرة مسؤول المنفّذ', 'Visa Resp. exécutant')}
          </div>
        </div>

        <div class="form-card">
          <h2 class="form-card-title">منفّذ العمل <span class="fr-hint mono">Exécutant du travail</span></h2>
          <div class="form-grid form-grid-2">
            ${biPairHtml(p, { arPath: 'executant.nomAr', frPath: 'executant.nomFr', mode: 'name', labelAr: 'اللقب', labelFr: 'Nom' })}
            ${biPairHtml(p, { arPath: 'executant.prenomAr', frPath: 'executant.prenomFr', mode: 'name', labelAr: 'الاسم', labelFr: 'Prénom' })}
            ${biPairHtml(p, { arPath: 'executant.fonctionAr', frPath: 'executant.fonctionFr', labelAr: 'الوظيفة', labelFr: 'Fonction', placeholderAr: 'مثال: عامل لحام' })}
          </div>
          <div style="margin-top:12px;">
            ${sigPadHtml(p, 'executant', 'تأشيرة منفّذ العمل', 'Visa Exécutant')}
          </div>
        </div>

        <div class="form-card">
          <h2 class="form-card-title">إغلاق التصريح (بعد إنهاء العمل) <span class="fr-hint mono">Fermeture</span></h2>
          <p class="field-hint" style="margin:0 0 10px;">يمكن ترك هذه الخانات فارغة لتوقيعها يدوياً بعد الطباعة أو تعبئتها الآن.</p>
          <div class="form-grid form-grid-2">
            ${biPairHtml(p, { arPath: 'closeExec.nomAr', frPath: 'closeExec.nomFr', mode: 'name', labelAr: 'منفّذ العمل — اللقب', labelFr: 'Exécutant · Nom' })}
            ${biPairHtml(p, { arPath: 'closeExec.prenomAr', frPath: 'closeExec.prenomFr', mode: 'name', labelAr: 'منفّذ العمل — الاسم', labelFr: 'Exécutant · Prénom' })}
            ${biPairHtml(p, { arPath: 'closeMaint.nomAr', frPath: 'closeMaint.nomFr', mode: 'name', labelAr: 'رئيس الصيانة — اللقب', labelFr: 'Chef maint. · Nom' })}
            ${biPairHtml(p, { arPath: 'closeMaint.prenomAr', frPath: 'closeMaint.prenomFr', mode: 'name', labelAr: 'رئيس الصيانة — الاسم', labelFr: 'Chef maint. · Prénom' })}
          </div>
          <div class="form-grid form-grid-2" style="margin-top:12px;">
            ${sigPadHtml(p, 'closeExec', 'توقيع الإغلاق — المنفّذ', 'Visa Exécutant')}
            ${sigPadHtml(p, 'closeMaint', 'توقيع الإغلاق — رئيس الصيانة', 'Visa Chef Maintenance')}
          </div>
        </div>
      </div>
    `;

    bindEditorEvents(p);
    initVisibleSignaturePads(p);
  }

  function updateFrBadge(frPath, source) {
    state.trBadges[frPath] = source;
    const wrap = $(`[data-badge-for="${frPath}"]`);
    if (!wrap) return;
    if (source === 'online') wrap.innerHTML = '<span class="fr-badge is-online">FR · مترجم بالإنترنت ✓</span>';
    else if (source && source.startsWith('offline')) wrap.innerHTML = '<span class="fr-badge is-offline">FR · قاموس محلي (دون إنترنت)</span>';
    else wrap.innerHTML = '<span class="fr-badge">FR · قابل للتعديل</span>';
  }

  async function runFieldTranslation(p, arPath, frPath, mode, btnEl) {
    const arText = (getNested(p, arPath) || '').trim();
    if (!arText) return;
    if (btnEl) btnEl.classList.add('is-busy');

    const res = await window.PTW_TRANSLATOR.translateArToFr(arText, {
      mode,
      preferOnline: state.settings.preferOnline !== false
    });

    if (btnEl) btnEl.classList.remove('is-busy');
    if (res && res.text !== undefined) {
      setNested(p, frPath, res.text);
      const frEl = $(`[data-bind="${frPath}"]`);
      if (frEl) frEl.value = res.text;
      updateFrBadge(frPath, res.source);
      p.updatedAt = new Date().toISOString();
      savePermits();
    }
  }

  function bindEditorEvents(p) {
    // Simple bound fields (date, ref, heure, French outputs)
    $$('[data-bind]').forEach(el => {
      const path = el.dataset.bind;
      el.addEventListener('input', () => {
        setNested(p, path, el.value);
        p.updatedAt = new Date().toISOString();
        if (path === 'ref') $('#editor-ref-badge').textContent = el.value;
        savePermits();
      });
    });

    // Arabic inputs with debounced auto-translation
    $$('[data-ar]').forEach(el => {
      if (el.tagName === 'BUTTON') return;
      const arPath = el.dataset.ar;
      const frPath = el.dataset.fr;
      const mode = el.dataset.mode || 'text';
      let timer;

      el.addEventListener('input', () => {
        setNested(p, arPath, el.value);
        p.updatedAt = new Date().toISOString();
        savePermits();
        if (state.autoTranslate) {
          clearTimeout(timer);
          // Instant offline preview for snappy UX, then refine online if connected
          const instant = window.PTW_TRANSLATOR.translateOffline(el.value, mode);
          setNested(p, frPath, instant);
          const frEl = $(`[data-bind="${frPath}"]`);
          if (frEl) frEl.value = instant;
          updateFrBadge(frPath, mode === 'name' ? 'offline-name' : 'offline');

          if (mode !== 'name' && navigator.onLine && state.settings.preferOnline !== false) {
            timer = setTimeout(() => {
              runFieldTranslation(p, arPath, frPath, mode, null);
            }, 850);
          }
        }
      });
    });

    // Per-field manual translate buttons
    $$('[data-tr-btn]').forEach(btn => {
      btn.addEventListener('click', () => {
        runFieldTranslation(p, btn.dataset.ar, btn.dataset.fr, btn.dataset.mode || 'text', btn);
      });
    });

    // Demandeur role toggle
    $$('[data-dem-role]').forEach(btn => {
      btn.addEventListener('click', () => {
        p.demandeurRole = btn.dataset.demRole;
        $$('[data-dem-role]').forEach(b => b.classList.toggle('active', b === btn));
        savePermits();
      });
    });

    // Checkboxes (risks, measures, security)
    $$('[data-check-group]').forEach(cb => {
      cb.addEventListener('change', () => {
        const grp = cb.dataset.checkGroup;
        if (!Array.isArray(p[grp])) p[grp] = [];
        if (cb.checked) {
          if (!p[grp].includes(cb.value)) p[grp].push(cb.value);
        } else {
          p[grp] = p[grp].filter(v => v !== cb.value);
        }
        cb.closest('.gm-check-item').classList.toggle('checked', cb.checked);
        savePermits();
      });
    });
  }

  function initVisibleSignaturePads(p) {
    $$('[data-sig-key]').forEach(block => {
      const key = block.dataset.sigKey;
      const canvas = $(`#sig-canvas-${key}`);
      const ph = $(`#sig-ph-${key}`);
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return; // hidden panel

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0f2942';

      // Restore saved signature if present
      if (p.signatures && p.signatures[key]) {
        const img = new Image();
        img.onload = () => ctx.drawImage(img, 0, 0, rect.width, rect.height);
        img.src = p.signatures[key];
      }

      let drawing = false;
      function getPos(e) {
        const r = canvas.getBoundingClientRect();
        const pt = e.touches ? e.touches[0] : e;
        return { x: pt.clientX - r.left, y: pt.clientY - r.top };
      }
      function start(e) {
        drawing = true;
        const pos = getPos(e);
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
        if (ph) ph.style.display = 'none';
        e.preventDefault();
      }
      function move(e) {
        if (!drawing) return;
        const pos = getPos(e);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
        e.preventDefault();
      }
      function end() {
        if (!drawing) return;
        drawing = false;
        if (!p.signatures) p.signatures = {};
        p.signatures[key] = canvas.toDataURL('image/png');
        savePermits();
      }

      canvas.addEventListener('mousedown', start);
      canvas.addEventListener('mousemove', move);
      window.addEventListener('mouseup', end);
      canvas.addEventListener('touchstart', start, { passive: false });
      canvas.addEventListener('touchmove', move, { passive: false });
      canvas.addEventListener('touchend', end);

      const clearBtn = $(`[data-sig-clear="${key}"]`);
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          ctx.clearRect(0, 0, rect.width, rect.height);
          if (p.signatures) delete p.signatures[key];
          if (ph) ph.style.display = '';
          savePermits();
        });
      }
    });
  }

  async function translateAllFields(p) {
    const btn = $('#btn-translate-all');
    btn.classList.add('is-busy');
    btn.textContent = 'جارٍ الترجمة...';
    let count = 0;
    for (const f of PAIRED_FIELDS) {
      const ar = (getNested(p, f.ar) || '').trim();
      if (!ar) continue;
      await runFieldTranslation(p, f.ar, f.fr, f.mode, null);
      count++;
    }
    btn.classList.remove('is-busy');
    btn.textContent = 'ترجمة كل الحقول الآن';
    showToast(count > 0 ? `تمت ترجمة ${count} حقول بنجاح` : 'لا توجد حقول عربية للترجمة', 'success');
  }

  // ==================== EXACT GM SUD A4 PREVIEW ====================
  function renderCheckColsHtml(columns, selectedList) {
    const set = new Set(selectedList || []);
    return `
      <div class="gm-check-cols">
        ${columns.map(col => `
          <div class="gm-check-col">
            ${col.map(item => `
              <div class="gm-check-line">
                <span>${escHtml(item.fr)}</span>
                <span class="gm-box ${set.has(item.id) ? 'checked' : ''}">${set.has(item.id) ? '✓' : ''}</span>
              </div>
            `).join('')}
          </div>
        `).join('')}
      </div>
    `;
  }

  function sigFieldHtml(label, value, sigUrl) {
    if (sigUrl) {
      return `<div class="gm-sig-field"><strong>${label}</strong> <img class="sig-img" src="${sigUrl}" alt="Visa" /></div>`;
    }
    return `<div class="gm-sig-field"><strong>${label}</strong> <span class="v">${escHtml(value || '')}</span></div>`;
  }

  function renderPreview() {
    const p = getCurrentPermit();
    if (!p) { go('home'); return; }
    $('#preview-ref-label').textContent = p.ref;

    const schema = window.GM_FORM_SCHEMA;
    const leftLogo = state.settings.logoLeft || (window.PTW_DEFAULT_LOGOS && window.PTW_DEFAULT_LOGOS.left) || './assets/gm-sud-logo.png';
    const rightLogo = state.settings.logoRight || (window.PTW_DEFAULT_LOGOS && window.PTW_DEFAULT_LOGOS.right) || './assets/hse-badge.png';
    const docTitle = state.settings.docTitleFr || 'PERMIS DE TRAVAIL';
    const isMaint = p.demandeurRole === 'maintenance' || p.demandeurRole === 'both';
    const isProd = p.demandeurRole === 'production' || p.demandeurRole === 'both';
    const sigs = p.signatures || {};

    $('#gm-a4-sheet').innerHTML = `
      <table class="gm-header-table">
        <tr>
          <td class="gm-header-logo-cell"><img src="${leftLogo}" alt="GM SUD" /></td>
          <td class="gm-header-title-cell">
            <div class="gm-header-title">${escHtml(docTitle)}</div>
            <div class="gm-header-ref">N° : ${escHtml(p.ref)}</div>
          </td>
          <td class="gm-header-logo-cell"><img src="${rightLogo}" alt="HSE" /></td>
        </tr>
      </table>

      <table class="gm-form-table">
        <tbody>
          <!-- DEMANDEUR -->
          <tr>
            <td class="gm-side-cell"><div class="gm-side-text">Demandeur</div></td>
            <td>
              <div class="gm-top-strip">
                <div><strong>Zone :</strong> <span class="gm-val">${escHtml(p.zoneFr || '')}</span></div>
                <div><strong>Equipement :</strong> <span class="gm-val">${escHtml(p.equipementFr || '')}</span></div>
                <div><strong>Date :</strong> <span class="gm-val">${escHtml(formatDateFR(p.date))}</span></div>
              </div>
              <div class="gm-pad">
                <div class="gm-role-row">
                  <span>CHEF DE SERVICE MAINTENANCE <span class="gm-box ${isMaint ? 'checked' : ''}">${isMaint ? '✓' : ''}</span></span>
                  <span>DIRECTEUR PRODUCTION <span class="gm-box ${isProd ? 'checked' : ''}">${isProd ? '✓' : ''}</span></span>
                </div>
                <div class="gm-dotted-line"><strong>Description du travail :</strong> <span class="gm-val">${escHtml(p.descriptionFr || '')}</span></div>
                <div class="gm-dotted-line">&nbsp;</div>
                <div class="gm-dotted-line" style="margin-top:4px;"><strong>Matériel à Utiliser :</strong> <span class="gm-val">${escHtml(p.toolsFr || '')}</span></div>
                <div class="gm-dotted-line">&nbsp;</div>
                <div class="gm-sig-line">
                  ${sigFieldHtml('Nom:', p.demandeur?.nomFr)}
                  ${sigFieldHtml('Prénom:', p.demandeur?.prenomFr)}
                  ${sigFieldHtml('Service:', p.demandeur?.serviceFr)}
                  ${sigFieldHtml('Visa:', '', sigs.demandeur)}
                  ${sigFieldHtml('Date:', formatDateFR(p.demandeur?.date || p.date))}
                </div>
              </div>
            </td>
          </tr>

          <!-- APPROBATEUR -->
          <tr>
            <td class="gm-side-cell"><div class="gm-side-text">Approbateur</div></td>
            <td>
              <div class="gm-pad" style="border-bottom:1px solid #333;">
                <div class="gm-sub-head">Les risques identifiés</div>
                ${renderCheckColsHtml(schema.risksColumns, p.risks)}
              </div>
              <div class="gm-pad">
                <div class="gm-sub-head">Mesures à prendre</div>
                ${renderCheckColsHtml(schema.measuresColumns, p.measures)}
                ${p.autresMesuresFr ? `<div style="margin-top:4px; font-size:7.9pt;"><strong>Autres :</strong> <span class="gm-val">${escHtml(p.autresMesuresFr)}</span></div>` : ''}
                <div class="gm-attest">L'équipement et le lieu de travail ont été inspecté, les mesures de sécurité spécifiées dans ce permis ont été prises</div>
                <div class="gm-sig-line">
                  ${sigFieldHtml('Nom:', p.approbateur?.nomFr)}
                  ${sigFieldHtml('Prénom:', p.approbateur?.prenomFr)}
                  ${sigFieldHtml('Service:', p.approbateur?.serviceFr)}
                  ${sigFieldHtml('Visa:', '', sigs.approbateur)}
                  ${sigFieldHtml('Date:', formatDateFR(p.approbateur?.date))}
                </div>
              </div>
            </td>
          </tr>

          <!-- SÉCURITÉ -->
          <tr>
            <td class="gm-side-cell"><div class="gm-side-text">Sécurité</div></td>
            <td class="gm-pad">
              ${renderCheckColsHtml(schema.securityColumns, p.security)}
              <div class="gm-dotted-line" style="margin-top:6px;"><strong>Autres :</strong> <span class="gm-val">${escHtml(p.autresSecuriteFr || '')}</span></div>
              <div class="gm-sig-line">
                ${sigFieldHtml('Nom:', p.securite?.nomFr)}
                ${sigFieldHtml('Prénom:', p.securite?.prenomFr)}
                ${sigFieldHtml('Visa:', '', sigs.securite)}
                ${sigFieldHtml('Date:', formatDateFR(p.securite?.date))}
                ${sigFieldHtml('Heure:', p.securite?.heure)}
              </div>
            </td>
          </tr>

          <!-- DÉBUT DU TRAVAIL -->
          <tr>
            <td class="gm-side-cell"><div class="gm-side-text">Début Du Travail</div></td>
            <td>
              <div class="gm-pad" style="border-bottom:1px solid #333;">
                <div class="gm-attest" style="margin-top:0;"><strong>C/ <sup>sec</sup> technique:</strong> l'équipement et les lieux du travail ont été inspectés les mesures spécifiées dans ce permis ont été prises</div>
                <div class="gm-sig-line">
                  ${sigFieldHtml('Nom:', p.chefTech?.nomFr)}
                  ${sigFieldHtml('Prénom:', p.chefTech?.prenomFr)}
                  ${sigFieldHtml('Visa:', '', sigs.chefTech)}
                  ${sigFieldHtml('Date:', formatDateFR(p.chefTech?.date))}
                </div>
              </div>
              <div class="gm-pad">
                <div class="gm-attest" style="margin-top:0;"><strong>Responsable de l'exécutant :</strong> je déclare avoir pris connaissance des mesures prises dans cette autorisation et je m'engage à les faire respecter par l'ensemble de mon personnel.</div>
                <div class="gm-sig-line">
                  ${sigFieldHtml('Nom:', p.respExec?.nomFr)}
                  ${sigFieldHtml('Prénom:', p.respExec?.prenomFr)}
                  ${sigFieldHtml('Fonction:', p.respExec?.fonctionFr)}
                  ${sigFieldHtml('Visa :', '', sigs.respExec)}
                </div>
                <div class="gm-sub-head" style="margin:6px 0 2px;">Exécutant du travail</div>
                <div class="gm-sig-line">
                  ${sigFieldHtml('Nom:', p.executant?.nomFr)}
                  ${sigFieldHtml('Prénom:', p.executant?.prenomFr)}
                  ${sigFieldHtml('Fonction:', p.executant?.fonctionFr)}
                  ${sigFieldHtml('Visa :', '', sigs.executant)}
                </div>
              </div>
            </td>
          </tr>

          <!-- FERMETURE -->
          <tr>
            <td class="gm-side-cell"><div class="gm-side-text">Fermeture</div></td>
            <td class="gm-pad">
              <div class="gm-attest" style="margin-top:0;"><strong>Fin de travail :</strong> nous confirmons que le travail est terminé et que le matériel utilisé est dégagé de la zone de travail.</div>
              <div class="gm-closure-row">
                <strong>Exécutant du travail</strong>
                ${sigFieldHtml('Nom :', p.closeExec?.nomFr)}
                ${sigFieldHtml('Prénom :', p.closeExec?.prenomFr)}
                ${sigFieldHtml('Visa :', '', sigs.closeExec)}
              </div>
              <div class="gm-closure-row" style="margin-bottom:8px;">
                <strong>Chef de service maintenance</strong>
                ${sigFieldHtml('Nom :', p.closeMaint?.nomFr)}
                ${sigFieldHtml('Prénom :', p.closeMaint?.prenomFr)}
                ${sigFieldHtml('Visa :', '', sigs.closeMaint)}
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    `;
  }

  // ==================== DOCX EXPORT HANDLER ====================
  async function handleDownloadDocx(permit, btnEl) {
    if (!permit) return;
    const origHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = 'جارٍ التجهيز...';
    }
    try {
      const fileName = await window.PTW_DOCX.downloadDocx(permit, state.settings);
      showToast(`تم تنزيل ملف Word بنجاح: \u2066${fileName}\u2069`, 'success');
    } catch (err) {
      console.error(err);
      showToast('حدث خطأ أثناء إنشاء ملف Word', 'danger');
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.innerHTML = origHtml;
      }
    }
  }

  // ==================== SETTINGS ====================
  function renderSettings() {
    $('#set-doc-title').value = state.settings.docTitleFr || 'PERMIS DE TRAVAIL';
    $('#set-prefix').value = state.settings.prefix || 'GMS-PTW';
    $('#set-default-service').value = state.settings.defaultServiceAr || 'مصلحة الصيانة';
    $('#set-prefer-online').value = String(state.settings.preferOnline !== false);

    const leftUrl = state.settings.logoLeft || (window.PTW_DEFAULT_LOGOS && window.PTW_DEFAULT_LOGOS.left) || './assets/gm-sud-logo.png';
    const rightUrl = state.settings.logoRight || (window.PTW_DEFAULT_LOGOS && window.PTW_DEFAULT_LOGOS.right) || './assets/hse-badge.png';
    $('#preview-logo-left').innerHTML = `<img src="${leftUrl}" alt="GM SUD" />`;
    $('#preview-logo-right').innerHTML = `<img src="${rightUrl}" alt="HSE" />`;
  }

  function handleLogoUpload(file, side) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (side === 'left') state.settings.logoLeft = reader.result;
      else state.settings.logoRight = reader.result;
      saveSettings();
      renderSettings();
      showToast('تم تحديث الشعار وحفظه محلياً', 'success');
    };
    reader.readAsDataURL(file);
  }

  // ==================== GLOBAL INIT & EVENTS ====================
  function bindGlobalEvents() {
    // Navigation buttons
    $$('[data-nav]').forEach(el => {
      el.addEventListener('click', () => {
        const target = el.getAttribute('data-nav');
        const fs = el.getAttribute('data-filter-status');
        go(target, fs ? { filterStatus: fs } : {});
      });
    });

    // Blank permit creation
    $('#btn-blank-permit').addEventListener('click', () => {
      const p = createEmptyPermit(null);
      state.permits.unshift(p);
      state.currentId = p.id;
      state.step = 1;
      state.trBadges = {};
      savePermits();
      go('editor');
    });

    $('#btn-list-new').addEventListener('click', () => go('home'));

    // Search & filter chips
    $('#search-input').addEventListener('input', e => {
      state.searchQuery = e.target.value;
      renderList();
    });
    $$('#status-chips .filter-chip').forEach(ch => {
      ch.addEventListener('click', () => {
        state.filterStatus = ch.dataset.status;
        renderList();
      });
    });

    // Editor navigation & actions
    $('#btn-editor-back').addEventListener('click', () => go('list'));
    $('#editor-status').addEventListener('change', e => {
      const p = getCurrentPermit();
      if (p) { p.status = e.target.value; savePermits(); }
    });
    $('#toggle-auto-tr').addEventListener('change', e => {
      state.autoTranslate = e.target.checked;
    });
    $('#btn-translate-all').addEventListener('click', () => {
      const p = getCurrentPermit();
      if (p) translateAllFields(p);
    });

    $$('.step-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        state.step = Number(tab.dataset.step);
        $$('.step-tab').forEach(t => t.classList.toggle('active', t === tab));
        $$('.editor-panel').forEach(pn => pn.classList.toggle('active', Number(pn.dataset.panel) === state.step));
        const p = getCurrentPermit();
        if (p) initVisibleSignaturePads(p);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    $('#btn-editor-save').addEventListener('click', () => {
      const p = getCurrentPermit();
      if (p) {
        p.isSample = false;
        p.updatedAt = new Date().toISOString();
        savePermits();
        showToast('تم حفظ التصريح بنجاح', 'success');
      }
    });
    $('#btn-editor-preview').addEventListener('click', () => go('preview'));
    $('#btn-editor-docx').addEventListener('click', function () {
      handleDownloadDocx(getCurrentPermit(), this);
    });

    // Preview toolbar
    $('#btn-preview-back').addEventListener('click', () => go('editor'));
    $('#btn-download-docx').addEventListener('click', function () {
      handleDownloadDocx(getCurrentPermit(), this);
    });
    $('#btn-print-pdf').addEventListener('click', () => {
      if (window.AndroidBridge && typeof window.AndroidBridge.printPage === 'function') {
        const p = getCurrentPermit();
        window.AndroidBridge.printPage((p && p.ref) ? `PERMIS_${p.ref}` : 'PERMIS_DE_TRAVAIL');
      } else {
        window.print();
      }
    });

    // Settings
    $('#btn-save-settings').addEventListener('click', () => {
      state.settings.docTitleFr = $('#set-doc-title').value.trim() || 'PERMIS DE TRAVAIL';
      state.settings.prefix = $('#set-prefix').value.trim() || 'GMS-PTW';
      state.settings.defaultServiceAr = $('#set-default-service').value.trim() || 'مصلحة الصيانة';
      state.settings.preferOnline = $('#set-prefer-online').value === 'true';
      saveSettings();
      showToast('تم حفظ الإعدادات بنجاح', 'success');
    });

    $('#btn-upload-left').addEventListener('click', () => $('#input-logo-left').click());
    $('#btn-upload-right').addEventListener('click', () => $('#input-logo-right').click());
    $('#input-logo-left').addEventListener('change', e => handleLogoUpload(e.target.files[0], 'left'));
    $('#input-logo-right').addEventListener('change', e => handleLogoUpload(e.target.files[0], 'right'));
    $('#btn-reset-left').addEventListener('click', () => {
      state.settings.logoLeft = ''; saveSettings(); renderSettings(); showToast('تمت استعادة شعار GM SUD');
    });
    $('#btn-reset-right').addEventListener('click', () => {
      state.settings.logoRight = ''; saveSettings(); renderSettings(); showToast('تمت استعادة شعار HSE');
    });

    // Backup export / import
    $('#btn-export-json').addEventListener('click', () => {
      const payload = JSON.stringify({ settings: state.settings, permits: state.permits }, null, 2);
      const fileName = `PTW_GMSUD_BACKUP_${todayISO()}.json`;
      if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
        const b64 = btoa(unescape(encodeURIComponent(payload)));
        window.AndroidBridge.saveFile(b64, fileName, 'application/json');
        showToast('تم حفظ النسخة الاحتياطية في مجلد التنزيلات', 'success');
        return;
      }
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      showToast('تم تصدير النسخة الاحتياطية', 'success');
    });

    $('#btn-import-json').addEventListener('click', () => $('#input-import-json').click());
    $('#input-import-json').addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const parsed = JSON.parse(r.result);
          if (parsed.permits && Array.isArray(parsed.permits)) state.permits = parsed.permits;
          if (parsed.settings) state.settings = { ...DEFAULT_SETTINGS, ...parsed.settings };
          savePermits();
          saveSettings();
          renderSettings();
          showToast('تم استيراد البيانات بنجاح', 'success');
        } catch {
          showToast('ملف JSON غير صالح', 'danger');
        }
      };
      r.readAsText(file);
      e.target.value = '';
    });

    $('#btn-reset-samples').addEventListener('click', () => {
      state.permits.unshift(createSamplePermit());
      savePermits();
      showToast('تمت إضافة مثال توضيحي جديد', 'success');
    });

    // Online / offline listeners
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);

    // PWA install prompt
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      state.deferredPrompt = e;
      const banner = $('#install-banner');
      if (banner) banner.hidden = false;
    });
    const installBtn = $('#btn-install-pwa');
    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!state.deferredPrompt) return;
        state.deferredPrompt.prompt();
        await state.deferredPrompt.userChoice;
        state.deferredPrompt = null;
        $('#install-banner').hidden = true;
      });
    }
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  window.PTW_HANDLE_BACK = function () {
    if (state.view === 'preview') { go('editor'); return true; }
    if (state.view === 'editor') { go('list'); return true; }
    if (state.view === 'list' || state.view === 'settings') { go('home'); return true; }
    return false;
  };

  function init() {
    loadStorage();
    injectIcons();
    updateOnlineStatus();
    bindGlobalEvents();
    renderHome();
    registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
