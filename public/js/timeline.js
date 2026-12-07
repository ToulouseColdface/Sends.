(function (global) {
  // 7柔和色系：红、橙、黄、绿、青、蓝、紫
  const TIMELINE_COLORS = [
    { name: '红', bg: '#FEE2E2', border: '#FCA5A5', dot: '#EF4444', text: '#991B1B' },
    { name: '橙', bg: '#FFEDD5', border: '#FDBA74', dot: '#F97316', text: '#9A3412' },
    { name: '黄', bg: '#FEF9C3', border: '#FDE047', dot: '#CA8A04', text: '#854D0E' },
    { name: '绿', bg: '#DCFCE7', border: '#86EFAC', dot: '#16A34A', text: '#166534' },
    { name: '青', bg: '#CFFAFE', border: '#67E8F9', dot: '#0891B2', text: '#155E75' },
    { name: '蓝', bg: '#DBEAFE', border: '#93C5FD', dot: '#2563EB', text: '#1E40AF' },
    { name: '紫', bg: '#F3E8FF', border: '#D8B4FE', dot: '#9333EA', text: '#6B21A8' }
  ];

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

  function toDateStr(year, month, day) {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  function getFavoriteColorMap(events, favoriteIds) {
    const favEvents = favoriteIds
      .map((id) => events.find((e) => e.id === id))
      .filter(Boolean);
    const colorMap = new Map();
    favEvents.forEach((evt, idx) => {
      colorMap.set(evt.id, TIMELINE_COLORS[idx % TIMELINE_COLORS.length]);
    });
    return { favEvents, colorMap };
  }

  function getEventRolesOnDate(evt, dateStr) {
    const roles = [];
    if (evt.needsRegistration && evt.regEnd === dateStr) {
      roles.push({ type: 'deadline', label: '截止报名' });
    }
    if (evt.startDate && evt.endDate && dateStr >= evt.startDate && dateStr <= evt.endDate) {
      if (evt.startDate === evt.endDate) {
        roles.push({ type: 'active', label: '当日举办' });
      } else if (dateStr === evt.startDate) {
        roles.push({ type: 'active', label: '活动开始' });
      } else if (dateStr === evt.endDate) {
        roles.push({ type: 'active', label: '活动收官' });
      } else {
        roles.push({ type: 'active', label: '活动进行中' });
      }
    }
    return roles;
  }

  function buildMonthWeeks(year, month) {
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay(); // 0=Sun..6=Sat
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        dateStr: toDateStr(year, month, d)
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }

    const weeks = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }
    return weeks;
  }

  // Assign continuous horizontal bar tracks within a 7-day week row
  function layoutWeekSegments(weekCells, favEvents, colorMap) {
    const validIndices = [];
    weekCells.forEach((c, idx) => {
      if (c) validIndices.push(idx);
    });
    if (!validIndices.length) return { segments: [], trackCount: 0 };

    const firstDate = weekCells[validIndices[0]].dateStr;
    const lastDate = weekCells[validIndices[validIndices.length - 1]].dateStr;

    const rawSegments = [];
    favEvents.forEach((evt) => {
      if (!evt.startDate || !evt.endDate) return;
      if (evt.endDate < firstDate || evt.startDate > lastDate) return;

      let startCol = -1;
      let endCol = -1;
      for (let col = 0; col < 7; col++) {
        const cell = weekCells[col];
        if (!cell) continue;
        if (cell.dateStr >= evt.startDate && cell.dateStr <= evt.endDate) {
          if (startCol === -1) startCol = col;
          endCol = col;
        }
      }
      if (startCol === -1) return;

      rawSegments.push({
        evt,
        color: colorMap.get(evt.id),
        startCol,
        endCol,
        span: endCol - startCol + 1,
        isTrueStart: weekCells[startCol].dateStr === evt.startDate,
        isTrueEnd: weekCells[endCol].dateStr === evt.endDate
      });
    });

    // Sort: earlier start first, then longer span first for clean Gantt-like stacking
    rawSegments.sort((a, b) => {
      if (a.startCol !== b.startCol) return a.startCol - b.startCol;
      return b.span - a.span;
    });

    const tracks = [];
    const placed = [];
    rawSegments.forEach((seg) => {
      let trackIdx = tracks.findIndex((lastEnd) => lastEnd < seg.startCol);
      if (trackIdx === -1) {
        trackIdx = tracks.length;
        tracks.push(seg.endCol);
      } else {
        tracks[trackIdx] = seg.endCol;
      }
      placed.push({ ...seg, track: trackIdx });
    });

    return { segments: placed, trackCount: tracks.length };
  }

  function renderTimelineView({ events, favorites, calYear, calMonth, selectedDate, showAllForDay, todayStr }) {
    const { favEvents, colorMap } = getFavoriteColorMap(events, favorites);
    const weeks = buildMonthWeeks(calYear, calMonth);
    const weekLabels = ['日', '一', '二', '三', '四', '五', '六'];

    const weeksHtml = weeks
      .map((weekCells) => {
        const { segments, trackCount } = layoutWeekSegments(weekCells, favEvents, colorMap);

        // Collect dashed "截止报名" tags per day in this week
        let maxDeadlinesInWeek = 0;
        const deadlinesByCol = weekCells.map((cell) => {
          if (!cell) return [];
          const list = favEvents.filter((evt) => evt.needsRegistration && evt.regEnd === cell.dateStr);
          if (list.length > maxDeadlinesInWeek) maxDeadlinesInWeek = list.length;
          return list;
        });

        const minHeight = Math.max(108, 40 + trackCount * 25 + maxDeadlinesInWeek * 24 + 8);

        const dayCellsHtml = weekCells
          .map((cell, colIdx) => {
            if (!cell) {
              return `<div class="cal-day-cell empty" style="min-height:${minHeight}px"></div>`;
            }
            const isSelected = selectedDate === cell.dateStr;
            const isToday = todayStr === cell.dateStr;
            const deadlines = deadlinesByCol[colIdx];

            // Count total campus activities on this day for subtle hint
            const dayFavActiveCount = favEvents.filter((e) => getEventRolesOnDate(e, cell.dateStr).length > 0).length;

            return `
              <div
                role="button"
                tabindex="0"
                data-cal-date="${cell.dateStr}"
                class="cal-day-cell interactive ${isSelected ? 'selected' : ''}"
                style="min-height:${minHeight}px"
              >
                <div class="cal-day-header">
                  <span class="cal-day-num ${isToday ? 'today' : ''}">${cell.day}</span>
                  ${dayFavActiveCount > 0 ? `<span class="cal-day-count">${dayFavActiveCount}项</span>` : ''}
                </div>

                <div class="cal-deadlines-slot">
                  ${deadlines
                    .map((evt) => {
                      const c = colorMap.get(evt.id);
                      return `
                        <div
                          data-event-id="${escapeHtml(evt.id)}"
                          class="cal-deadline-tag"
                          style="border-color:${c.dot}; color:${c.text}; background:${c.bg}55;"
                          title="报名截止：${escapeHtml(evt.title)}（${evt.regEnd}）"
                        >
                          <span>截止报名</span>
                          <span style="font-weight:500;opacity:0.85;overflow:hidden;text-overflow:ellipsis;">· ${escapeHtml(evt.title)}</span>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              </div>
            `;
          })
          .join('');

        const barsHtml = segments
          .map((seg) => {
            const c = seg.color;
            const capLeft = seg.isTrueStart ? 'cap-start' : 'cont-left';
            const capRight = seg.isTrueEnd ? 'cap-end' : 'cont-right';
            const label = seg.isTrueStart ? seg.evt.title : `↳ ${seg.evt.title}`;
            return `
              <div
                data-event-id="${escapeHtml(seg.evt.id)}"
                class="cal-span-bar ${capLeft} ${capRight}"
                style="
                  grid-column: ${seg.startCol + 1} / span ${seg.span};
                  grid-row: ${seg.track + 1};
                  background-color: ${c.bg};
                  border-color: ${c.border};
                  color: ${c.text};
                "
                title="${escapeHtml(seg.evt.title)}（活动期：${seg.evt.startDate} 至 ${seg.evt.endDate}）"
              >
                ${escapeHtml(label)}
              </div>
            `;
          })
          .join('');

        return `
          <div class="cal-week">
            <div class="cal-week-days">${dayCellsHtml}</div>
            ${segments.length ? `<div class="cal-bars-layer">${barsHtml}</div>` : ''}
          </div>
        `;
      })
      .join('');

    // Selected date details
    const selectedFavItems = favEvents
      .map((evt) => ({ evt, roles: getEventRolesOnDate(evt, selectedDate) }))
      .filter((x) => x.roles.length > 0);

    const selectedAllItems = events
      .map((evt) => ({ evt, roles: getEventRolesOnDate(evt, selectedDate) }))
      .filter((x) => x.roles.length > 0);

    const displayItems = showAllForDay ? selectedAllItems : selectedFavItems;

    return `
      <section>
        <div class="page-header">
          <div>
            <h1 class="page-title">时间轴</h1>
            <p class="page-subtitle">收藏的活动以七彩连续色条横跨举办周期，报名截止日以虚线标签醒目标出</p>
          </div>
          <div class="cal-controls">
            <button id="prevMonthBtn" type="button" class="cal-nav-btn" aria-label="上个月">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"></polyline></svg>
            </button>
            <span class="cal-month-label">${calYear} 年 ${calMonth + 1} 月</span>
            <button id="nextMonthBtn" type="button" class="cal-nav-btn" aria-label="下个月">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg>
            </button>
            <button id="todayMonthBtn" type="button" class="btn-outline-pill" style="height:34px;padding:0 12px;font-size:12px;">回到今日</button>
          </div>
        </div>

        <div class="calendar-card">
          <div class="cal-mobile-hint" aria-hidden="true">
            <span>← 左右滑动查看完整七列月历 →</span>
          </div>
          <div class="cal-scroll-wrap">
            <div class="cal-grid-inner">
              <div class="cal-weekdays">
                ${weekLabels.map((w) => `<div class="cal-weekday">周${w}</div>`).join('')}
              </div>
              ${weeksHtml}
            </div>
          </div>

          <!-- 7-Color Legend -->
          <div class="cal-legend-box">
            <div class="cal-legend-header">
              <span class="cal-legend-title">七彩活动图例（共 ${favEvents.length} 项已收藏活动）</span>
              <div class="cal-legend-syntax">
                <span><span class="syntax-solid"></span>实心色条：活动举办期</span>
                <span><span class="syntax-dashed"></span>虚线标签：截止报名日</span>
              </div>
            </div>
            ${favEvents.length ? `
              <div class="cal-legend-pills">
                ${favEvents
                  .map((evt) => {
                    const c = colorMap.get(evt.id);
                    return `
                      <button
                        type="button"
                        data-event-id="${escapeHtml(evt.id)}"
                        class="cal-legend-pill"
                        style="background:${c.bg}; color:${c.text}; border:1px solid ${c.border};"
                        title="点击查看详情"
                      >
                        <span class="cal-legend-dot" style="background:${c.dot};"></span>
                        <span class="cal-legend-text">${escapeHtml(evt.title)}</span>
                        <span style="opacity:0.75;font-size:11px;">${formatShortDate(evt.startDate)}${evt.endDate !== evt.startDate ? '-' + formatShortDate(evt.endDate) : ''}</span>
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            ` : `
              <p class="empty-hint" style="text-align:left;">暂无已收藏活动，点击首页卡片并「收藏」即可同步生成七彩时间轴。</p>
            `}
          </div>
        </div>

        <!-- Selected Date Detail Panel -->
        <div class="day-panel">
          <div class="day-panel-head">
            <div>
              <h2 class="day-panel-title">
                ${escapeHtml(selectedDate)} · ${showAllForDay ? '当日全校活动' : '当日进行中的收藏活动'}
              </h2>
              <p class="day-panel-sub">
                ${showAllForDay
                  ? '展示当天全校正在进行或截止报名的全部活动'
                  : '展示你已收藏且当天正在举办或截止报名的活动'}
              </p>
            </div>
            <button
              id="toggleDayAllBtn"
              type="button"
              class="${showAllForDay ? 'btn-outline-pill' : 'btn-solid-pill'}"
              style="height:34px;font-size:12px;"
            >
              ${showAllForDay ? '切换为仅看我的收藏' : '查询当日全校活动'}
            </button>
          </div>

          ${displayItems.length ? `
            <div class="day-events-list">
              ${displayItems
                .map(({ evt, roles }) => {
                  const c = colorMap.get(evt.id);
                  return `
                    <div data-event-id="${escapeHtml(evt.id)}" class="day-event-item">
                      <div class="day-event-left">
                        <span class="cal-legend-dot" style="margin-top:5px;background:${c ? c.dot : '#9aa0a6'};"></span>
                        <div style="min-width:0;">
                          <div class="day-event-title">${escapeHtml(evt.title)}</div>
                          <div class="day-event-meta">
                            <span>${escapeHtml(evt.publisherName)}</span>
                            <span>活动：${formatShortDate(evt.startDate)}${evt.endDate !== evt.startDate ? '-' + formatShortDate(evt.endDate) : ''}</span>
                            ${evt.needsRegistration && evt.regEnd ? `<span>报名截止：${formatShortDate(evt.regEnd)}</span>` : '<span>无需报名</span>'}
                          </div>
                        </div>
                      </div>
                      <div class="day-event-tags">
                        ${roles
                          .map((r) => {
                            const cls = r.type === 'deadline' ? 'node-tag-deadline' : 'node-tag-active';
                            return `<span class="node-tag ${cls}">${r.label}</span>`;
                          })
                          .join('')}
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          ` : `
            <div style="padding:28px 0;text-align:center;font-size:12.5px;color:#80868b;">
              ${showAllForDay
                ? '这一天全校暂时没有正在进行或截止报名的活动。'
                : '这一天没有你收藏的活动或报名截止节点，可点击右侧「查询当日全校活动」查看全校安排。'}
            </div>
          `}
        </div>
      </section>
    `;
  }

  global.SendsTimeline = {
    TIMELINE_COLORS,
    renderTimelineView
  };
})(window);
