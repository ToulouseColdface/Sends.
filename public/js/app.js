(function () {
  const CATEGORIES = ['全部', '学科竞赛', '学术讲座', '社团活动', '交流分享', '文体演出'];
  const AUDIENCES = [
    '全部',
    '全校',
    '计算机科学与技术学院',
    '建筑学院',
    '新闻与传播学院',
    '经济与金融学院',
    '机电及自动化学院'
  ];
  const AVATAR_COLORS = [
    { hex: '#202124', name: '极简黑' },
    { hex: '#374151', name: '石墨灰' },
    { hex: '#1d4ed8', name: '学院蓝' },
    { hex: '#0f766e', name: '松石青' },
    { hex: '#15803d', name: '校园绿' },
    { hex: '#b45309', name: '琥珀金' },
    { hex: '#b91c1c', name: '绯红' },
    { hex: '#6d28d9', name: '暮光紫' }
  ];

  function getLocalTodayStr() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function addDaysStr(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  const TODAY_STR = getLocalTodayStr();

  // Pick default calendar month (if current date is in Nov/Dec 2026 use it, else default to Dec 2026 to showcase seeded data)
  function getInitialCalendarFocus() {
    const now = new Date();
    if (now.getFullYear() === 2026 && (now.getMonth() === 10 || now.getMonth() === 11)) {
      return { year: 2026, month: now.getMonth(), selectedDate: TODAY_STR };
    }
    return { year: 2026, month: 11, selectedDate: '2026-12-06' };
  }

  const initCal = getInitialCalendarFocus();

  const state = {
    profile: {
      nickname: '访客同学',
      avatarColor: '#202124',
      college: '计算机科学与技术学院',
      grade: '2025 级',
      bio: '大道至简，把零散的校园活动收进一条清晰的时间轴。',
      reminderEnabled: true
    },
    events: [],
    favorites: [],
    follows: [],
    history: []
  };

  function persistLocalUserState() {
    SendsApi.saveLocalUserCache({
      profile: state.profile,
      favorites: state.favorites,
      follows: state.follows,
      history: state.history
    });
  }

  const ui = {
    view: 'home', // 'home' | 'favorites' | 'history' | 'latest' | 'hot' | 'following' | 'timeline' | 'settings'
    searchQuery: '',
    showFilters: false,
    filterCategory: '全部',
    filterAudience: '全部',
    calYear: initCal.year,
    calMonth: initCal.month,
    selectedDate: initCal.selectedDate,
    timelineShowAllForDay: false,
    activeEventDetail: null,
    showDeleteConfirm: false,
    showResetConfirm: false,
    selectedAvatarColor: '#202124'
  };

  // ==================== Helpers ====================
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatShortDate(iso) {
    if (!iso) return '';
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    return `${parseInt(parts[1], 10)}.${parseInt(parts[2], 10)}`;
  }

  function formatEventRange(startDate, endDate) {
    if (!startDate) return '';
    if (!endDate || endDate === startDate) return formatShortDate(startDate);
    return `${formatShortDate(startDate)}-${formatShortDate(endDate)}`;
  }

  function getCardTimeText(evt) {
    const actRange = formatEventRange(evt.startDate, evt.endDate);
    if (evt.needsRegistration && evt.regEnd) {
      return `报名截止 ${formatShortDate(evt.regEnd)} · 活动 ${actRange}`;
    }
    return `活动 ${actRange}`;
  }

  function computeEventStatus(evt) {
    const today = TODAY_STR;
    if (evt.endDate && today > evt.endDate) {
      return { label: '已结束', cls: 'status-ended' };
    }
    if (evt.startDate && evt.endDate && today >= evt.startDate && today <= evt.endDate) {
      return { label: '进行中', cls: 'status-ongoing' };
    }
    if (evt.needsRegistration && evt.regEnd && today <= evt.regEnd) {
      return { label: '报名中', cls: 'status-reg' };
    }
    if (evt.needsRegistration && evt.regEnd && today > evt.regEnd && today < evt.startDate) {
      return { label: '待开展', cls: 'status-upcoming' };
    }
    return { label: '报名中', cls: 'status-reg' };
  }

  function getCardBorderClass(type) {
    if (type === 'official') return 'card-official';
    if (type === 'org') return 'card-org';
    return 'card-student';
  }

  function getPublisherLabel(type) {
    if (type === 'official') return '学院官方';
    if (type === 'org') return '学生组织';
    return '学生个人';
  }

  function linkifySafe(text) {
    const escaped = escapeHtml(text || '待通知');
    return escaped.replace(
      /(https?:\/\/[^\s<]+)/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'
    );
  }

  let toastTimer = null;
  function showToast(msg, variant = 'success') {
    const container = document.getElementById('toastContainer');
    const icon =
      variant === 'error'
        ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>'
        : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="20 6 9 17 4 12"></polyline></svg>';

    container.innerHTML = `<div class="toast-pill ${variant}">${icon}<span>${escapeHtml(msg)}</span></div>`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      const pill = container.firstElementChild;
      if (pill) {
        pill.style.opacity = '0';
        pill.style.transition = 'opacity 0.25s ease';
        setTimeout(() => {
          container.innerHTML = '';
        }, 260);
      }
    }, 2800);
  }

  // ==================== Card Renderer ====================
  function renderEventCard(evt, rankNumber = null) {
    const isFav = state.favorites.includes(evt.id);
    const borderClass = getCardBorderClass(evt.publisherType);
    const status = computeEventStatus(evt);
    const timeStr = getCardTimeText(evt);

    let rankHtml = '';
    if (rankNumber !== null) {
      const rCls = rankNumber <= 3 ? `rank-${rankNumber}` : 'rank-other';
      rankHtml = `<span class="rank-badge ${rCls}">${rankNumber}</span>`;
    }

    return `
      <article data-event-id="${escapeHtml(evt.id)}" class="event-card ${borderClass}">
        ${rankHtml}
        <!-- Row 1: Bold title + category capsule + auto status badge -->
        <div>
          <div class="card-row-top">
            <div class="card-title-block">
              <h3 class="card-title">${escapeHtml(evt.title)}</h3>
              <span class="category-pill">${escapeHtml(evt.category)}</span>
              <span class="status-badge ${status.cls}">${status.label}</span>
            </div>
            ${isFav ? `
              <span class="fav-star-indicator" title="${state.profile.reminderEnabled ? '已收藏（已开启日程提醒）' : '已收藏（已同步时间轴）'}">
                ${SendsIcons.getStarIconSvg(true, 15)}
                ${state.profile.reminderEnabled ? SendsIcons.getBellIconSvg(12) : ''}
              </span>
            ` : ''}
          </div>
        </div>

        <!-- Row 2 & Row 3 -->
        <div class="card-meta-stack">
          <div class="card-publisher-row">
            ${SendsIcons.getPublisherIconSvg(evt.publisherType)}
            <span>${escapeHtml(evt.publisherName)}</span>
          </div>
          <div class="card-bottom-row">
            <div class="card-views" title="真实累计浏览人数">
              ${SendsIcons.getFlameIconSvg()}
              <span>${Number(evt.views || 0).toLocaleString()}</span>
            </div>
            <div class="card-time" title="${evt.needsRegistration ? '报名截止日期与活动起止日期' : '活动起止日期'}">
              ${escapeHtml(timeStr)}
            </div>
          </div>
        </div>
      </article>
    `;
  }

  // ==================== Header & Sidebar ====================
  function syncHeaderUI() {
    const initial = (state.profile.nickname || '访').trim().charAt(0);
    const avatarBtn = document.getElementById('openProfileBtn');
    const avatarText = document.getElementById('headerAvatarText');
    avatarText.textContent = initial;
    avatarBtn.style.backgroundColor = state.profile.avatarColor || '#202124';

    const topBrandBtn = document.getElementById('topBrandBtn');
    if (ui.view === 'home') {
      topBrandBtn.classList.add('hidden');
    } else {
      topBrandBtn.classList.remove('hidden');
    }
  }

  function renderSidebarNav() {
    const navItems = [
      {
        id: 'home',
        label: '首页探索',
        icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>`
      },
      {
        id: 'favorites',
        label: '我收藏的活动',
        badge: state.favorites.length,
        reminder: state.profile.reminderEnabled && state.favorites.length > 0,
        icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`
      },
      {
        id: 'history',
        label: '我浏览的活动',
        badge: state.history.length || null,
        icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15.5 14"></polyline></svg>`
      },
      {
        id: 'latest',
        label: '最新发布',
        icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"></path></svg>`
      },
      {
        id: 'hot',
        label: '活动热度榜',
        badge: 'TOP 20',
        icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c.3 3-1.4 5-3 6.8C7.4 10.6 6 12.2 6 15a6 6 0 0 0 12 0c0-2.5-1.1-4.5-2.7-6.3-.2 1.5-.8 2.6-1.8 3.2.5-3 .9-6-.5-9.9z"></path></svg>`
      },
      {
        id: 'following',
        label: '关注',
        badge: state.follows.length || null,
        icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`
      },
      {
        id: 'timeline',
        label: '时间轴',
        badge: '月历',
        icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`
      }
    ];

    const navContainer = document.getElementById('sidebarNav');
    navContainer.innerHTML = navItems
      .map((item) => {
        const active = ui.view === item.id;
        return `
          <button data-nav="${item.id}" type="button" class="nav-item ${active ? 'active' : ''}">
            <span class="nav-item-left">
              ${item.icon}
              <span>${item.label}</span>
            </span>
            <span style="display:inline-flex;align-items:center;gap:5px;">
              ${item.reminder ? `<span class="nav-reminder-dot" title="已开启日程提醒">${SendsIcons.getBellIconSvg(10)}提醒</span>` : ''}
              ${item.badge !== undefined && item.badge !== null ? `<span class="nav-badge">${item.badge}</span>` : ''}
            </span>
          </button>
        `;
      })
      .join('');

    const settingsBtn = document.getElementById('sidebarSettingsBtn');
    if (settingsBtn) {
      settingsBtn.classList.toggle('active', ui.view === 'settings');
    }
  }

  function openDrawer() {
    const overlay = document.getElementById('drawerOverlay');
    overlay.classList.remove('hidden');
    overlay.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => overlay.classList.add('open'));
  }

  function closeDrawer() {
    const overlay = document.getElementById('drawerOverlay');
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    setTimeout(() => overlay.classList.add('hidden'), 240);
  }

  // ==================== Home View & Smooth Live Search ====================
  function isHomeFiltering() {
    return (
      ui.searchQuery.trim() !== '' ||
      ui.filterCategory !== '全部' ||
      ui.filterAudience !== '全部'
    );
  }

  function getHomeFilteredEvents() {
    const q = ui.searchQuery.trim().toLowerCase();
    return state.events
      .filter((evt) => {
        if (ui.filterCategory !== '全部' && evt.category !== ui.filterCategory) return false;
        if (ui.filterAudience !== '全部') {
          if (ui.filterAudience === '全校') {
            if (evt.audience !== '全校') return false;
          } else if (evt.audience !== ui.filterAudience && evt.audience !== '全校') {
            return false;
          }
        }
        if (!q) return true;
        return (
          evt.title.toLowerCase().includes(q) ||
          evt.publisherName.toLowerCase().includes(q) ||
          evt.category.toLowerCase().includes(q) ||
          evt.audience.toLowerCase().includes(q) ||
          evt.description.toLowerCase().includes(q) ||
          (evt.location || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.views - a.views);
  }

  function renderHomeFeedInner() {
    const filtering = isHomeFiltering();
    if (filtering) {
      const matched = getHomeFilteredEvents();
      return `
        <div class="search-results-panel">
          <div class="section-bar">
            <div class="section-bar-left">
              <span>找到 <strong style="color:#202124;">${matched.length}</strong> 个匹配活动</span>
            </div>
            <button id="resetHomeFilterBtn" type="button" class="text-link-btn">清除筛选 · 返回热门</button>
          </div>
          ${matched.length ? `
            <div class="cards-grid">
              ${matched.map((evt) => renderEventCard(evt)).join('')}
            </div>
          ` : `
            <div class="empty-state">
              <p class="empty-title">没有找到符合条件的活动</p>
              <p class="empty-hint">可以换个关键词、放宽筛选条件，或点击右上角「+ 发布活动」补充信息</p>
            </div>
          `}
        </div>
      `;
    }

    const top4 = [...state.events].sort((a, b) => b.views - a.views).slice(0, 4);
    return `
      <div>
        <div class="section-bar">
          <div class="section-bar-left">
            <span style="font-weight:500;">探索热门（Top 4）</span>
            <span class="section-tag">实时 SQLite 热度排序</span>
          </div>
          <button id="goHotBtn" type="button" class="text-link-btn">
            <span>查看热度榜 Top 20</span>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </button>
        </div>

        <div class="cards-grid">
          ${top4.map((evt) => renderEventCard(evt)).join('')}
        </div>

        <div class="border-legend">
          <span class="legend-dot-box"><span class="legend-swatch official"></span>学院官方（浅红描边）</span>
          <span class="legend-dot-box"><span class="legend-swatch org"></span>学生组织（浅蓝描边）</span>
          <span class="legend-dot-box"><span class="legend-swatch student"></span>学生个人（浅灰描边）</span>
        </div>
      </div>
    `;
  }

  function renderHomeView() {
    const activeFilterCount =
      (ui.filterCategory !== '全部' ? 1 : 0) + (ui.filterAudience !== '全部' ? 1 : 0);

    return `
      <section class="home-hero">
        <div class="hero-logo-wrap">${SendsIcons.getHeroLogoSvg()}</div>
        <p class="hero-greeting">
          嗨，<strong>${escapeHtml(state.profile.nickname)}</strong>，今天我们从哪里开始？
        </p>

        <div class="search-block">
          <div class="search-row">
            <div class="search-pill">
              <svg class="search-pill-icon" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input
                id="homeSearchInput"
                type="text"
                class="search-input"
                value="${escapeHtml(ui.searchQuery)}"
                placeholder="搜索校园活动、学科竞赛、学术讲座、社团或学院..."
                autocomplete="off"
              />
              <button id="clearSearchBtn" type="button" class="search-clear-btn ${ui.searchQuery ? '' : 'hidden'}" title="清除关键词" aria-label="清除关键词">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            <button
              id="toggleFilterBtn"
              type="button"
              class="filter-toggle-btn ${ui.showFilters || activeFilterCount > 0 ? 'active' : ''}"
              aria-expanded="${ui.showFilters ? 'true' : 'false'}"
              aria-controls="homeFilterPanel"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="4" y1="6" x2="20" y2="6"></line>
                <line x1="7" y1="12" x2="17" y2="12"></line>
                <line x1="10" y1="18" x2="14" y2="18"></line>
              </svg>
              <span>筛选</span>
              <span id="filterCountDot" class="filter-count-dot ${activeFilterCount > 0 ? '' : 'hidden'}">${activeFilterCount}</span>
            </button>
          </div>

          <!-- Collapsible Filter Panel toggled by "筛选" button -->
          <div id="homeFilterPanel" class="filter-panel ${ui.showFilters ? '' : 'hidden'}">
            <div class="filter-capsules-wrap">
              <div class="capsule-row" role="group" aria-label="按活动类型筛选">
                <span class="capsule-label">活动类型</span>
                ${CATEGORIES.map((cat) => `
                  <button type="button" data-filter-cat="${escapeHtml(cat)}" class="filter-pill ${ui.filterCategory === cat ? 'active' : ''}">
                    ${escapeHtml(cat)}
                  </button>
                `).join('')}
              </div>
              <div class="capsule-row" role="group" aria-label="按面向对象或学院筛选">
                <span class="capsule-label">面向对象</span>
                ${AUDIENCES.map((aud) => `
                  <button type="button" data-filter-aud="${escapeHtml(aud)}" class="filter-pill ${ui.filterAudience === aud ? 'active' : ''}">
                    ${escapeHtml(aud === '计算机科学与技术学院' ? '计算机学院' : aud === '机电及自动化学院' ? '机电学院' : aud === '经济与金融学院' ? '经金学院' : aud === '新闻与传播学院' ? '新传学院' : aud)}
                  </button>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="homeFeedContainer" class="feed-section">
        ${renderHomeFeedInner()}
      </section>
    `;
  }

  function updateHomeFeedOnly() {
    const container = document.getElementById('homeFeedContainer');
    if (!container) return;
    container.innerHTML = renderHomeFeedInner();

    const clearBtn = document.getElementById('clearSearchBtn');
    if (clearBtn) {
      clearBtn.classList.toggle('hidden', !ui.searchQuery);
    }

    const activeFilterCount =
      (ui.filterCategory !== '全部' ? 1 : 0) + (ui.filterAudience !== '全部' ? 1 : 0);
    const toggleBtn = document.getElementById('toggleFilterBtn');
    const countDot = document.getElementById('filterCountDot');
    if (toggleBtn) {
      toggleBtn.classList.toggle('active', ui.showFilters || activeFilterCount > 0);
      toggleBtn.setAttribute('aria-expanded', ui.showFilters ? 'true' : 'false');
    }
    if (countDot) {
      countDot.textContent = String(activeFilterCount);
      countDot.classList.toggle('hidden', activeFilterCount === 0);
    }

    document.querySelectorAll('[data-filter-cat]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-filter-cat') === ui.filterCategory);
    });
    document.querySelectorAll('[data-filter-aud]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-filter-aud') === ui.filterAudience);
    });

    bindFeedCardEvents();
  }

  // ==================== Subview Renderers ====================
  function renderListPage(title, subtitle, events, options = {}) {
    return `
      <section style="max-width:820px;margin:0 auto;">
        <div class="page-header">
          <div>
            <h1 class="page-title">${escapeHtml(title)}</h1>
            <p class="page-subtitle">${escapeHtml(subtitle)}</p>
          </div>
          ${options.actionHtml || ''}
        </div>
        ${options.extraTopHtml || ''}
        ${events.length ? `
          <div class="cards-grid">
            ${events.map((evt, idx) => renderEventCard(evt, options.ranked ? idx + 1 : null)).join('')}
          </div>
        ` : `
          <div class="empty-state">
            <p class="empty-title">${escapeHtml(options.emptyTitle || '暂时还没有活动')}</p>
            <p class="empty-hint">${escapeHtml(options.emptyHint || '去首页逛逛，发现感兴趣的校园活动吧')}</p>
            <button data-go-home="1" type="button" class="btn-outline-pill" style="margin-top:16px;">返回首页探索</button>
          </div>
        `}
      </section>
    `;
  }

  function renderSettingsView() {
    return `
      <section class="settings-stack">
        <div class="page-header" style="margin-bottom:8px;">
          <div>
            <h1 class="page-title">设置与关于</h1>
            <p class="page-subtitle">管理提醒偏好、演示数据与 SENDS 品牌设计说明</p>
          </div>
        </div>

        <div class="setting-card">
          <div>
            <div class="setting-title">收藏活动日程提醒</div>
            <div class="setting-desc">开启后，所有已收藏的活动将在侧边栏与卡片右上角展示提醒铃铛，并在时间轴中同步标记截止报名与举办周期（保存在本机浏览器缓存中）。</div>
          </div>
          <button id="toggleReminderBtn" type="button" class="toggle-switch ${state.profile.reminderEnabled ? 'on' : ''}" aria-label="切换提醒偏好">
            <span class="toggle-thumb"></span>
          </button>
        </div>

        <div class="setting-card">
          <div>
            <div class="setting-title">个人资料与头像配色</div>
            <div class="setting-desc">当前昵称：${escapeHtml(state.profile.nickname)} · 所属学院：${escapeHtml(state.profile.college)}</div>
          </div>
          <button id="settingsEditProfileBtn" type="button" class="btn-outline-pill">编辑资料</button>
        </div>

        <div class="setting-card" style="flex-direction:column;align-items:stretch;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
            <div style="flex:1;min-width:220px;">
              <div class="setting-title">一键重置演示数据</div>
              <div class="setting-desc">清空当前 SQLite 数据库中的测试记录，恢复 10 条覆盖 2026 年 11–12 月的标准校园活动与评论，并重置本机缓存（需验证管理员口令）。</div>
            </div>
            <button id="resetDataBtn" type="button" class="btn-danger-outline">重置演示数据</button>
          </div>
          ${ui.showResetConfirm ? `
            <div class="delete-box" style="margin:12px 0 0;">
              <div style="font-size:12px;color:#991b1b;">请输入管理员口令以确认重置全部演示数据</div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <input id="resetPasscodeInput" type="password" class="delete-input" placeholder="请输入管理员口令" />
                <button id="confirmResetBtn" type="button" class="btn-solid-pill" style="height:32px;background:#dc2626;font-size:12px;">确认重置</button>
                <button id="cancelResetBtn" type="button" class="btn-ghost-pill" style="height:32px;font-size:12px;">取消</button>
              </div>
            </div>
          ` : ''}
        </div>

        <!-- Brand Logo & Design Rationale Card -->
        <div class="brand-about-card">
          <div class="brand-about-top">
            <div>${SendsIcons.getHeroLogoSvg()}</div>
            <a href="/assets/sends-logo.svg" target="_blank" class="btn-outline-pill" style="text-decoration:none;height:32px;font-size:12px;">查看 SVG 源文件</a>
          </div>
          <div class="setting-title">原创品牌 Logo 设计思路</div>
          <p class="brand-rationale">${escapeHtml(SendsIcons.BRAND_RATIONALE)}</p>
          <div class="setting-desc" style="margin-top:0;">
            系统技术栈：Node.js (Express) + SQLite 单文件数据库 + 原生极简前端 · 桑梓实验室 2026 纳新作品
          </div>
        </div>
      </section>
    `;
  }

  // ==================== Main App Render ====================
  function renderApp() {
    syncHeaderUI();
    renderSidebarNav();

    const main = document.getElementById('mainContent');

    if (ui.view === 'home') {
      main.innerHTML = renderHomeView();
    } else if (ui.view === 'favorites') {
      const favList = state.favorites.map((id) => state.events.find((e) => e.id === id)).filter(Boolean);
      main.innerHTML = renderListPage(
        '我收藏的活动',
        state.profile.reminderEnabled
          ? '已开启日程提醒 · 所有收藏活动保存在本机缓存并同步至时间轴'
          : '收藏列表保存在本机浏览器缓存并同步至时间轴（可在设置中开启提醒标识）',
        favList,
        {
          emptyTitle: '还没有收藏任何活动',
          emptyHint: '点开任意活动卡片并点击「收藏（开启提醒）」，即可同步到此处和时间轴',
          actionHtml: `<button data-go-timeline="1" type="button" class="btn-solid-pill" style="height:34px;font-size:12px;">打开时间轴</button>`
        }
      );
    } else if (ui.view === 'history') {
      const histList = state.history.map((id) => state.events.find((e) => e.id === id)).filter(Boolean);
      main.innerHTML = renderListPage(
        '我浏览的活动',
        '按最近访问时间倒序记录，保存在本机浏览器本地缓存中',
        histList,
        {
          emptyTitle: '还没有浏览记录',
          emptyHint: '点击首页的活动卡片查看详情后，会自动累计真实浏览量并记录在此',
          actionHtml: histList.length
            ? `<button id="clearHistoryBtn" type="button" class="btn-ghost-pill" style="color:#dc2626;">清空浏览记录</button>`
            : ''
        }
      );
    } else if (ui.view === 'latest') {
      const latestList = [...state.events].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      main.innerHTML = renderListPage('最新发布', '按活动发布时间从新到旧排列，新发布的活动第一时间出现在这里', latestList);
    } else if (ui.view === 'hot') {
      const hotList = [...state.events].sort((a, b) => b.views - a.views).slice(0, 20);
      main.innerHTML = renderListPage('活动热度榜 · Top 20', '按全校真实累计浏览人数实时排序', hotList, { ranked: true });
    } else if (ui.view === 'following') {
      const followEvents = state.events.filter((e) => state.follows.includes(e.publisherName));
      const chipsHtml = state.follows.length
        ? `
          <div class="follow-chips-bar">
            <span style="font-size:12px;color:#80868b;">已关注账号：</span>
            ${state.follows
              .map(
                (name) => `
                  <span class="follow-chip">
                    <span>${escapeHtml(name)}</span>
                    <button data-unfollow="${escapeHtml(name)}" type="button" title="取消关注">×</button>
                  </span>
                `
              )
              .join('')}
          </div>
        `
        : '';
      main.innerHTML = renderListPage(
        '关注',
        '集中浏览你关注的学院、学生组织或同学发布的最新活动',
        followEvents,
        {
          extraTopHtml: chipsHtml,
          emptyTitle: '还没有关注任何发布者',
          emptyHint: '打开活动详情页点击「关注发布者」，即可在此追踪 ta 的全部活动'
        }
      );
    } else if (ui.view === 'timeline') {
      main.innerHTML = SendsTimeline.renderTimelineView({
        events: state.events,
        favorites: state.favorites,
        calYear: ui.calYear,
        calMonth: ui.calMonth,
        selectedDate: ui.selectedDate,
        showAllForDay: ui.timelineShowAllForDay,
        todayStr: TODAY_STR
      });
    } else if (ui.view === 'settings') {
      main.innerHTML = renderSettingsView();
    }

    bindMainEvents();
  }

  function bindFeedCardEvents() {
    document.querySelectorAll('#mainContent [data-event-id]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        openEventDetail(el.getAttribute('data-event-id'));
      });
    });

    const resetHomeBtn = document.getElementById('resetHomeFilterBtn');
    if (resetHomeBtn) {
      resetHomeBtn.addEventListener('click', () => {
        ui.searchQuery = '';
        ui.filterCategory = '全部';
        ui.filterAudience = '全部';
        const input = document.getElementById('homeSearchInput');
        if (input) input.value = '';
        updateHomeFeedOnly();
      });
    }

    const goHotBtn = document.getElementById('goHotBtn');
    if (goHotBtn) {
      goHotBtn.addEventListener('click', () => {
        ui.view = 'hot';
        renderApp();
      });
    }
  }

  function bindMainEvents() {
    bindFeedCardEvents();

    // Home search input (updates feed smoothly without losing focus or breaking Chinese IME!)
    const searchInput = document.getElementById('homeSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        ui.searchQuery = e.target.value;
        updateHomeFeedOnly();
      });
    }

    const clearSearchBtn = document.getElementById('clearSearchBtn');
    if (clearSearchBtn) {
      clearSearchBtn.addEventListener('click', () => {
        ui.searchQuery = '';
        const input = document.getElementById('homeSearchInput');
        if (input) {
          input.value = '';
          input.focus();
        }
        updateHomeFeedOnly();
      });
    }

    const toggleFilterBtn = document.getElementById('toggleFilterBtn');
    if (toggleFilterBtn) {
      toggleFilterBtn.addEventListener('click', () => {
        ui.showFilters = !ui.showFilters;
        const panel = document.getElementById('homeFilterPanel');
        if (panel) {
          panel.classList.toggle('hidden', !ui.showFilters);
        }
        const activeFilterCount =
          (ui.filterCategory !== '全部' ? 1 : 0) + (ui.filterAudience !== '全部' ? 1 : 0);
        toggleFilterBtn.classList.toggle('active', ui.showFilters || activeFilterCount > 0);
        toggleFilterBtn.setAttribute('aria-expanded', ui.showFilters ? 'true' : 'false');
      });
    }

    document.querySelectorAll('[data-filter-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.filterCategory = btn.getAttribute('data-filter-cat');
        updateHomeFeedOnly();
      });
    });

    document.querySelectorAll('[data-filter-aud]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.filterAudience = btn.getAttribute('data-filter-aud');
        updateHomeFeedOnly();
      });
    });

    // Navigation shortcuts
    document.querySelectorAll('[data-go-home]').forEach((el) => {
      el.addEventListener('click', () => {
        ui.view = 'home';
        renderApp();
      });
    });
    document.querySelectorAll('[data-go-timeline]').forEach((el) => {
      el.addEventListener('click', () => {
        ui.view = 'timeline';
        renderApp();
      });
    });

    // History clear
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');
    if (clearHistoryBtn) {
      clearHistoryBtn.addEventListener('click', () => {
        state.history = [];
        persistLocalUserState();
        renderApp();
        showToast('已清空本机浏览记录');
      });
    }

    // Unfollow chips
    document.querySelectorAll('[data-unfollow]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const name = btn.getAttribute('data-unfollow');
        state.follows = state.follows.filter((x) => x !== name);
        persistLocalUserState();
        renderApp();
        showToast(`已取消关注「${name}」`);
      });
    });

    // Timeline controls
    document.querySelectorAll('[data-cal-date]').forEach((cell) => {
      cell.addEventListener('click', () => {
        ui.selectedDate = cell.getAttribute('data-cal-date');
        ui.timelineShowAllForDay = false;
        renderApp();
      });
    });

    const prevMonthBtn = document.getElementById('prevMonthBtn');
    if (prevMonthBtn) {
      prevMonthBtn.addEventListener('click', () => {
        ui.calMonth -= 1;
        if (ui.calMonth < 0) {
          ui.calMonth = 11;
          ui.calYear -= 1;
        }
        renderApp();
      });
    }

    const nextMonthBtn = document.getElementById('nextMonthBtn');
    if (nextMonthBtn) {
      nextMonthBtn.addEventListener('click', () => {
        ui.calMonth += 1;
        if (ui.calMonth > 11) {
          ui.calMonth = 0;
          ui.calYear += 1;
        }
        renderApp();
      });
    }

    const todayMonthBtn = document.getElementById('todayMonthBtn');
    if (todayMonthBtn) {
      todayMonthBtn.addEventListener('click', () => {
        const focus = getInitialCalendarFocus();
        ui.calYear = focus.year;
        ui.calMonth = focus.month;
        ui.selectedDate = focus.selectedDate;
        ui.timelineShowAllForDay = false;
        renderApp();
      });
    }

    const toggleDayAllBtn = document.getElementById('toggleDayAllBtn');
    if (toggleDayAllBtn) {
      toggleDayAllBtn.addEventListener('click', () => {
        ui.timelineShowAllForDay = !ui.timelineShowAllForDay;
        renderApp();
      });
    }

    // Settings controls
    const toggleReminderBtn = document.getElementById('toggleReminderBtn');
    if (toggleReminderBtn) {
      toggleReminderBtn.addEventListener('click', () => {
        const nextVal = !state.profile.reminderEnabled;
        state.profile = { ...state.profile, reminderEnabled: nextVal };
        persistLocalUserState();
        renderApp();
        showToast(nextVal ? '已开启收藏日程提醒' : '已关闭收藏日程提醒');
      });
    }

    const settingsEditProfileBtn = document.getElementById('settingsEditProfileBtn');
    if (settingsEditProfileBtn) {
      settingsEditProfileBtn.addEventListener('click', openProfileModal);
    }

    const resetDataBtn = document.getElementById('resetDataBtn');
    if (resetDataBtn) {
      resetDataBtn.addEventListener('click', () => {
        ui.showResetConfirm = !ui.showResetConfirm;
        renderApp();
        const input = document.getElementById('resetPasscodeInput');
        if (input) input.focus();
      });
    }

    const cancelResetBtn = document.getElementById('cancelResetBtn');
    if (cancelResetBtn) {
      cancelResetBtn.addEventListener('click', () => {
        ui.showResetConfirm = false;
        renderApp();
      });
    }

    const confirmResetBtn = document.getElementById('confirmResetBtn');
    if (confirmResetBtn) {
      confirmResetBtn.addEventListener('click', async () => {
        const passInput = document.getElementById('resetPasscodeInput');
        const passcode = passInput ? passInput.value.trim() : '';
        if (!passcode) {
          showToast('请输入管理员口令', 'error');
          return;
        }
        try {
          const res = await SendsApi.resetDemoData(passcode);
          SendsApi.clearLocalUserCache();
          state.profile = res.profile;
          state.events = res.events;
          state.favorites = res.favorites;
          state.follows = res.follows;
          state.history = [];
          ui.showResetConfirm = false;
          persistLocalUserState();
          renderApp();
          showToast(res.message || '已重置为初始演示数据');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  // ==================== Event Detail Modal ====================
  async function openEventDetail(eventId, incrementView = true) {
    const modal = document.getElementById('detailModal');
    const container = document.getElementById('detailModalContent');
    ui.showDeleteConfirm = false;

    modal.classList.remove('hidden');
    container.innerHTML = `<div class="loading-shell" style="padding:56px 0;">正在加载活动详情...</div>`;

    try {
      const res = await SendsApi.getEventDetail(eventId, incrementView);
      const evt = res.event;
      ui.activeEventDetail = evt;

      // Sync updated views & history into local state
      const idx = state.events.findIndex((e) => e.id === evt.id);
      if (idx >= 0) {
        state.events[idx] = { ...state.events[idx], ...evt };
      }
      if (incrementView) {
        state.history = [evt.id, ...state.history.filter((id) => id !== evt.id)].slice(0, 40);
        persistLocalUserState();
      }

      renderApp();
      renderDetailModal(evt);
    } catch (err) {
      closeDetailModal();
      showToast(err.message, 'error');
    }
  }

  function renderDetailModal(evt) {
    const isFav = state.favorites.includes(evt.id);
    const isFollowed = state.follows.includes(evt.publisherName);
    const status = computeEventStatus(evt);
    const hasLocalToken = Boolean(SendsApi.getEventPublishToken(evt.id));
    const typeChipClass =
      evt.publisherType === 'official'
        ? 'chip-official'
        : evt.publisherType === 'org'
        ? 'chip-org'
        : 'chip-student';

    const container = document.getElementById('detailModalContent');
    container.innerHTML = `
      <div class="modal-header">
        <div style="min-width:0;">
          <div class="detail-chips">
            <span class="detail-chip ${typeChipClass}">${getPublisherLabel(evt.publisherType)}</span>
            <span class="detail-chip chip-neutral">${escapeHtml(evt.category)}</span>
            <span class="status-badge ${status.cls}">${status.label}</span>
            <span class="detail-chip chip-neutral">面向：${escapeHtml(evt.audience)}</span>
          </div>
          <h2 class="modal-title">${escapeHtml(evt.title)}</h2>
        </div>
        <button id="closeDetailBtn" type="button" class="icon-btn-sm" aria-label="关闭活动详情">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <div class="modal-body">
        <div class="detail-action-bar">
          <div class="detail-publisher-info">
            ${SendsIcons.getPublisherIconSvg(evt.publisherType)}
            <strong style="font-weight:600;">${escapeHtml(evt.publisherName)}</strong>
            <span class="card-views" style="margin-left:6px;">
              ${SendsIcons.getFlameIconSvg()}
              <span>${Number(evt.views || 0).toLocaleString()} 次浏览</span>
            </span>
          </div>

          <div class="detail-btn-group">
            <button id="modalFollowBtn" type="button" class="${isFollowed ? 'btn-follow-active' : 'btn-follow-idle'}">
              ${isFollowed ? '已关注发布者' : '+ 关注发布者'}
            </button>
            <button id="modalFavBtn" type="button" class="${isFav ? 'btn-fav-active' : 'btn-fav-idle'}">
              ${SendsIcons.getStarIconSvg(isFav, 13)}
              <span>${isFav ? '已收藏（已开启提醒）' : '收藏（开启提醒）'}</span>
            </button>
            <button id="toggleDeleteBtn" type="button" class="btn-danger-outline" title="删除活动">
              删除
            </button>
          </div>
        </div>

        ${ui.showDeleteConfirm ? `
          <div class="delete-box">
            <div style="font-size:12px;color:#991b1b;">
              ${hasLocalToken
                ? '本机发布的活动可直接删除，确认要删除吗？'
                : '请输入管理员口令'}
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              ${hasLocalToken ? '' : `<input id="deletePasscodeInput" type="password" class="delete-input" placeholder="请输入管理员口令" />`}
              <button id="confirmDeleteBtn" type="button" class="btn-solid-pill" style="height:32px;background:#dc2626;font-size:12px;">确认删除</button>
              <button id="cancelDeleteBtn" type="button" class="btn-ghost-pill" style="height:32px;font-size:12px;">取消</button>
            </div>
          </div>
        ` : ''}

        <div class="info-grid">
          <div class="info-box">
            <div class="info-label">活动举办日期</div>
            <div class="info-value">
              ${escapeHtml(evt.startDate)}${evt.endDate && evt.endDate !== evt.startDate ? ' 至 ' + escapeHtml(evt.endDate) : '（单日活动）'}
            </div>
          </div>
          <div class="info-box">
            <div class="info-label">报名时间与截止日期</div>
            <div class="info-value">
              ${evt.needsRegistration
                ? `${evt.regStart ? escapeHtml(evt.regStart) + ' 至 ' : '即日起至 '}<span style="color:#dc2626;">${escapeHtml(evt.regEnd)} 截止</span>`
                : '无需提前报名，直接参加'}
            </div>
          </div>
          <div class="info-box full">
            <div class="info-label">参与方式 / 地点 / 相关链接</div>
            <div class="info-value" style="font-weight:500;">${linkifySafe(evt.location)}</div>
          </div>
        </div>

        <h3 class="detail-desc-title">活动介绍</h3>
        <p class="detail-desc-body">${escapeHtml(evt.description)}</p>

        <!-- Comments & Experience Sharing -->
        <div class="comments-section">
          <h3 class="comments-heading">注意事项与经验交流（${(evt.comments || []).length}）</h3>
          <div class="comments-list">
            ${evt.comments && evt.comments.length ? evt.comments
              .map(
                (c) => `
                  <div class="comment-item">
                    <div class="comment-meta">
                      <span class="comment-author">${escapeHtml(c.nickname)}</span>
                      <span>${escapeHtml(c.createdAt)}</span>
                    </div>
                    <p class="comment-body">${escapeHtml(c.content)}</p>
                  </div>
                `
              )
              .join('') : `
              <p style="font-size:12.5px;color:#80868b;margin:4px 0 10px;">暂无同学留言，欢迎补充报名材料、时间提醒或踩坑经验~</p>
            `}
          </div>

          <form id="commentForm" class="comment-form" novalidate>
            <div class="comment-form-row">
              <input
                id="commentNickInput"
                type="text"
                class="comment-nick-input"
                maxlength="24"
                value="${escapeHtml(state.profile.nickname)}"
                placeholder="你的昵称"
              />
              <input
                id="commentContentInput"
                type="text"
                class="comment-text-input"
                maxlength="500"
                placeholder="补充报名经验、材料要求或注意事项..."
              />
              <button id="submitCommentBtn" type="submit" class="btn-solid-pill" style="height:38px;flex-shrink:0;">发送</button>
            </div>
          </form>
        </div>
      </div>
    `;

    document.getElementById('closeDetailBtn').addEventListener('click', closeDetailModal);

    document.getElementById('modalFavBtn').addEventListener('click', () => {
      const exists = state.favorites.includes(evt.id);
      if (exists) {
        state.favorites = state.favorites.filter((id) => id !== evt.id);
      } else {
        state.favorites = [evt.id, ...state.favorites];
      }
      persistLocalUserState();
      renderDetailModal(ui.activeEventDetail);
      renderApp();
      showToast(exists ? '已取消收藏并移出时间轴' : '收藏成功！已开启提醒并同步至时间轴');
    });

    document.getElementById('modalFollowBtn').addEventListener('click', () => {
      const exists = state.follows.includes(evt.publisherName);
      if (exists) {
        state.follows = state.follows.filter((name) => name !== evt.publisherName);
      } else {
        state.follows = [evt.publisherName, ...state.follows];
      }
      persistLocalUserState();
      renderDetailModal(ui.activeEventDetail);
      renderApp();
      showToast(exists ? `已取消关注「${evt.publisherName}」` : `已关注「${evt.publisherName}」`);
    });

    document.getElementById('toggleDeleteBtn').addEventListener('click', () => {
      ui.showDeleteConfirm = !ui.showDeleteConfirm;
      renderDetailModal(ui.activeEventDetail);
      const passInput = document.getElementById('deletePasscodeInput');
      if (passInput) passInput.focus();
    });

    const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
    if (cancelDeleteBtn) {
      cancelDeleteBtn.addEventListener('click', () => {
        ui.showDeleteConfirm = false;
        renderDetailModal(ui.activeEventDetail);
      });
    }

    const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
    if (confirmDeleteBtn) {
      confirmDeleteBtn.addEventListener('click', async () => {
        const passInput = document.getElementById('deletePasscodeInput');
        const passcode = passInput ? passInput.value.trim() : '';
        if (!hasLocalToken && !passcode) {
          showToast('请输入管理员口令', 'error');
          return;
        }
        try {
          const res = await SendsApi.deleteEvent(evt.id, passcode);
          state.events = state.events.filter((e) => e.id !== evt.id);
          state.favorites = state.favorites.filter((id) => id !== evt.id);
          state.history = state.history.filter((id) => id !== evt.id);
          persistLocalUserState();
          closeDetailModal();
          renderApp();
          showToast(res.message || '活动已删除');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    document.getElementById('commentForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const nickEl = document.getElementById('commentNickInput');
      const contentEl = document.getElementById('commentContentInput');
      const submitBtn = document.getElementById('submitCommentBtn');
      const nickname = nickEl.value.trim();
      const content = contentEl.value.trim();

      if (!nickname) {
        showToast('请填写昵称后再发表评论', 'error');
        nickEl.focus();
        return;
      }
      if (!content) {
        showToast('评论内容不能为空，请输入注意事项或经验', 'error');
        contentEl.focus();
        return;
      }

      submitBtn.disabled = true;
      try {
        const res = await SendsApi.addComment(evt.id, { nickname, content });
        ui.activeEventDetail.comments = [...(ui.activeEventDetail.comments || []), res.comment];
        renderDetailModal(ui.activeEventDetail);
        showToast('评论发表成功，已实时保存至数据库');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  function closeDetailModal() {
    document.getElementById('detailModal').classList.add('hidden');
    ui.activeEventDetail = null;
    ui.showDeleteConfirm = false;
  }

  // ==================== Publish Modal ====================
  function openPublishModal() {
    document.getElementById('publishError').classList.add('hidden');
    document.getElementById('pubRegStart').value = addDaysStr(0);
    document.getElementById('pubRegEnd').value = addDaysStr(5);
    document.getElementById('pubStart').value = addDaysStr(7);
    document.getElementById('pubEnd').value = addDaysStr(9);
    document.getElementById('publishModal').classList.remove('hidden');
    document.getElementById('pubTitle').focus();
  }

  function closePublishModal() {
    document.getElementById('publishModal').classList.add('hidden');
  }

  // ==================== Profile Modal ====================
  function renderAvatarSwatches() {
    const box = document.getElementById('avatarColorSwatches');
    box.innerHTML = AVATAR_COLORS.map(
      (c) => `
        <button
          type="button"
          data-avatar-color="${c.hex}"
          class="swatch-btn ${ui.selectedAvatarColor === c.hex ? 'active' : ''}"
          style="background:${c.hex};"
          title="${c.name}"
          aria-label="选择头像颜色 ${c.name}"
        ></button>
      `
    ).join('');

    box.querySelectorAll('[data-avatar-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.selectedAvatarColor = btn.getAttribute('data-avatar-color');
        document.getElementById('profilePreviewAvatar').style.backgroundColor = ui.selectedAvatarColor;
        renderAvatarSwatches();
      });
    });
  }

  function openProfileModal() {
    ui.selectedAvatarColor = state.profile.avatarColor || '#202124';
    document.getElementById('profNickname').value = state.profile.nickname;
    document.getElementById('profCollege').value = state.profile.college;
    document.getElementById('profGrade').value = state.profile.grade || '';
    document.getElementById('profBio').value = state.profile.bio || '';
    document.getElementById('profilePreviewName').textContent = state.profile.nickname;
    const previewAvatar = document.getElementById('profilePreviewAvatar');
    previewAvatar.textContent = (state.profile.nickname || '访').charAt(0);
    previewAvatar.style.backgroundColor = ui.selectedAvatarColor;
    renderAvatarSwatches();
    document.getElementById('profileModal').classList.remove('hidden');
  }

  function closeProfileModal() {
    document.getElementById('profileModal').classList.add('hidden');
  }

  // ==================== Global Init & Event Wiring ====================
  function bindGlobalListeners() {
    // Render compact monochrome brand logos into header & drawer
    document.getElementById('topBrandLogo').innerHTML = SendsIcons.getCompactLogoSvg();
    document.getElementById('drawerBrandLogo').innerHTML = SendsIcons.getCompactLogoSvg();

    document.getElementById('menuBtn').addEventListener('click', openDrawer);
    document.getElementById('closeDrawerBtn').addEventListener('click', closeDrawer);
    document.getElementById('drawerBackdrop').addEventListener('click', closeDrawer);

    document.getElementById('topBrandBtn').addEventListener('click', () => {
      ui.view = 'home';
      renderApp();
    });
    document.getElementById('drawerLogoBtn').addEventListener('click', () => {
      ui.view = 'home';
      closeDrawer();
      renderApp();
    });

    document.getElementById('drawerPanel').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-nav]');
      if (!btn) return;
      ui.view = btn.getAttribute('data-nav');
      closeDrawer();
      renderApp();
    });

    // Publish modal
    document.getElementById('openPublishBtn').addEventListener('click', openPublishModal);
    document.getElementById('closePublishBtn').addEventListener('click', closePublishModal);
    document.getElementById('cancelPublishBtn').addEventListener('click', closePublishModal);
    document.getElementById('publishModal').addEventListener('click', (e) => {
      if (e.target.id === 'publishModal') closePublishModal();
    });
    document.getElementById('pubNeedsReg').addEventListener('change', (e) => {
      document.getElementById('pubRegDatesRow').classList.toggle('hidden', !e.target.checked);
    });

    document.getElementById('publishForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('publishError');
      const submitBtn = document.getElementById('submitPublishBtn');
      const showFormError = (msg) => {
        errBox.textContent = msg;
        errBox.classList.remove('hidden');
        showToast(msg, 'error');
      };

      const payload = {
        title: document.getElementById('pubTitle').value.trim(),
        category: document.getElementById('pubCategory').value,
        audience: document.getElementById('pubAudience').value,
        publisherType: document.getElementById('pubPublisherType').value,
        publisherName: document.getElementById('pubPublisherName').value.trim(),
        needsRegistration: document.getElementById('pubNeedsReg').checked,
        regStart: document.getElementById('pubRegStart').value,
        regEnd: document.getElementById('pubRegEnd').value,
        startDate: document.getElementById('pubStart').value,
        endDate: document.getElementById('pubEnd').value,
        location: document.getElementById('pubLocation').value.trim(),
        description: document.getElementById('pubDesc').value.trim()
      };

      // Frontend validation (mirrors backend)
      if (!payload.title || !payload.publisherName || !payload.startDate || !payload.endDate || !payload.description) {
        return showFormError('请完整填写所有带 * 的必填项。');
      }
      if (payload.endDate < payload.startDate) {
        return showFormError('活动结束日期不能早于活动开始日期。');
      }
      if (payload.needsRegistration) {
        if (!payload.regEnd) {
          return showFormError('需要报名的活动必须填写报名截止日期。');
        }
        if (payload.regStart && payload.regEnd < payload.regStart) {
          return showFormError('报名截止日期不能早于报名开始日期。');
        }
        if (payload.regEnd > payload.endDate) {
          return showFormError('报名截止日期不能晚于活动结束日期。');
        }
      }

      errBox.classList.add('hidden');
      submitBtn.disabled = true;
      try {
        const res = await SendsApi.createEvent(payload);
        state.events.unshift(res.event);
        document.getElementById('publishForm').reset();
        document.getElementById('pubNeedsReg').checked = true;
        document.getElementById('pubRegDatesRow').classList.remove('hidden');
        closePublishModal();
        ui.view = 'latest';
        renderApp();
        showToast('活动发布成功！已持久化至数据库并同步至最新发布');
      } catch (err) {
        showFormError(err.message);
      } finally {
        submitBtn.disabled = false;
      }
    });

    // Profile modal
    document.getElementById('openProfileBtn').addEventListener('click', openProfileModal);
    document.getElementById('closeProfileBtn').addEventListener('click', closeProfileModal);
    document.getElementById('cancelProfileBtn').addEventListener('click', closeProfileModal);
    document.getElementById('profileModal').addEventListener('click', (e) => {
      if (e.target.id === 'profileModal') closeProfileModal();
    });
    document.getElementById('profNickname').addEventListener('input', (e) => {
      const val = e.target.value.trim() || '访';
      document.getElementById('profilePreviewName').textContent = val;
      document.getElementById('profilePreviewAvatar').textContent = val.charAt(0);
    });
    document.getElementById('profileForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const nickname = document.getElementById('profNickname').value.trim();
      if (!nickname) {
        showToast('个人昵称不能为空', 'error');
        return;
      }
      state.profile = {
        ...state.profile,
        nickname,
        avatarColor: ui.selectedAvatarColor,
        college: document.getElementById('profCollege').value,
        grade: document.getElementById('profGrade').value.trim(),
        bio: document.getElementById('profBio').value.trim()
      };
      persistLocalUserState();
      closeProfileModal();
      renderApp();
      showToast('个人资料已保存到本机浏览器');
    });

    // Detail modal backdrop & Escape
    document.getElementById('detailModal').addEventListener('click', (e) => {
      if (e.target.id === 'detailModal') closeDetailModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeDetailModal();
        closePublishModal();
        closeProfileModal();
        closeDrawer();
      }
    });
  }

  async function boot() {
    bindGlobalListeners();
    try {
      const data = await SendsApi.bootstrap();
      state.events = data.events || [];

      const validEventIds = new Set(state.events.map((e) => e.id));
      const cached = SendsApi.loadLocalUserCache();

      if (cached && cached.profile) {
        state.profile = {
          nickname: cached.profile.nickname || '访客同学',
          avatarColor: cached.profile.avatarColor || '#202124',
          college: cached.profile.college || '计算机科学与技术学院',
          grade: cached.profile.grade || '',
          bio: cached.profile.bio || '',
          reminderEnabled: cached.profile.reminderEnabled !== undefined ? Boolean(cached.profile.reminderEnabled) : true
        };
        state.favorites = Array.isArray(cached.favorites)
          ? cached.favorites.filter((id) => validEventIds.has(id))
          : [];
        state.follows = Array.isArray(cached.follows) ? cached.follows : [];
        state.history = Array.isArray(cached.history)
          ? cached.history.filter((id) => validEventIds.has(id))
          : [];
      } else {
        state.profile = {
          nickname: (data.profile && data.profile.nickname) || '访客同学',
          avatarColor: (data.profile && data.profile.avatarColor) || '#202124',
          college: (data.profile && data.profile.college) || '计算机科学与技术学院',
          grade: (data.profile && data.profile.grade) || '2025 级',
          bio: (data.profile && data.profile.bio) || '大道至简，把零散的校园活动收进一条清晰的时间轴。',
          reminderEnabled: data.profile ? Boolean(data.profile.reminderEnabled) : true
        };
        state.favorites = (data.favorites || []).filter((id) => validEventIds.has(id));
        state.follows = data.follows || [];
        state.history = [];
        persistLocalUserState();
      }

      renderApp();
    } catch (err) {
      document.getElementById('mainContent').innerHTML = `
        <div class="empty-state" style="margin-top:64px;">
          <p class="empty-title">无法连接到 SENDS 后端服务</p>
          <p class="empty-hint">${escapeHtml(err.message)}</p>
          <button id="retryBootBtn" type="button" class="btn-solid-pill" style="margin-top:16px;">重新加载</button>
        </div>
      `;
      const retry = document.getElementById('retryBootBtn');
      if (retry) retry.addEventListener('click', boot);
    }
  }

  boot();
})();
