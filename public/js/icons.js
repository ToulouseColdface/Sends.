(function (global) {
  const BRAND_RATIONALE =
    '图形以极简黑白线条将「泉州地标西街钟楼」与「表盘指针」合二为一，象征校园活动的发生场域与精准的时间节点；底部贯穿的三节点「横向时间轴」将分散在各处的活动串联成清晰有序的日程脉络，呼应 SENDS 大道至简的产品理念。';

  function getHeroLogoSvg() {
    return `
      <svg width="236" height="64" viewBox="0 0 280 76" fill="none" role="img" aria-label="SENDS 极简黑白 Logo">
        <g transform="translate(8, 6)">
          <path d="M11 24L30 8L49 24" stroke="#18181B" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"></path>
          <circle cx="30" cy="33" r="12.5" stroke="#18181B" stroke-width="2.8" fill="#FFFFFF"></circle>
          <path d="M30 33V25M30 33L36.5 36.5" stroke="#18181B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"></path>
          <circle cx="30" cy="33" r="2.1" fill="#18181B"></circle>
          <line x1="30" y1="45.5" x2="30" y2="52" stroke="#18181B" stroke-width="2.2" stroke-linecap="round"></line>
          <line x1="7" y1="55" x2="53" y2="55" stroke="#18181B" stroke-width="2.6" stroke-linecap="round"></line>
          <circle cx="15" cy="55" r="3" fill="#FFFFFF" stroke="#18181B" stroke-width="2.2"></circle>
          <circle cx="30" cy="55" r="3.5" fill="#18181B"></circle>
          <circle cx="45" cy="55" r="3" fill="#FFFFFF" stroke="#18181B" stroke-width="2.2"></circle>
        </g>
        <text x="80" y="51" fill="#18181B" font-family="Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="42" font-weight="700" letter-spacing="-1.5">SENDS</text>
        <circle cx="232" cy="46.5" r="4" fill="#18181B"></circle>
        <line x1="82" y1="60" x2="236" y2="60" stroke="#E4E4E7" stroke-width="1.5" stroke-linecap="round"></line>
      </svg>
    `;
  }

  function getCompactLogoSvg() {
    return `
      <svg width="112" height="30" viewBox="0 0 280 76" fill="none" aria-label="SENDS">
        <g transform="translate(8, 6)">
          <path d="M11 24L30 8L49 24" stroke="#18181B" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"></path>
          <circle cx="30" cy="33" r="12.5" stroke="#18181B" stroke-width="3.2" fill="#FFFFFF"></circle>
          <path d="M30 33V25M30 33L36.5 36.5" stroke="#18181B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></path>
          <line x1="7" y1="55" x2="53" y2="55" stroke="#18181B" stroke-width="3" stroke-linecap="round"></line>
          <circle cx="30" cy="55" r="3.8" fill="#18181B"></circle>
        </g>
        <text x="80" y="52" fill="#18181B" font-family="Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="44" font-weight="700" letter-spacing="-1.5">SENDS</text>
        <circle cx="235" cy="47" r="4.5" fill="#18181B"></circle>
      </svg>
    `;
  }

  // Exact 3 publisher icons:
  // official -> one building; org -> three overlapping half-body people; student -> single half-body person
  function getPublisherIconSvg(type) {
    if (type === 'official') {
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9aa0a6" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0">
        <rect x="4" y="3" width="16" height="18" rx="1.5"></rect>
        <path d="M9 21v-4h6v4"></path>
        <line x1="8" y1="7.5" x2="10" y2="7.5"></line>
        <line x1="14" y1="7.5" x2="16" y2="7.5"></line>
        <line x1="8" y1="11.5" x2="10" y2="11.5"></line>
        <line x1="14" y1="11.5" x2="16" y2="11.5"></line>
      </svg>`;
    }
    if (type === 'org') {
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#9aa0a6" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0">
        <circle cx="12" cy="8" r="2.8"></circle>
        <path d="M7.5 19c0-2.5 2-4.2 4.5-4.2s4.5 1.7 4.5 4.2"></path>
        <circle cx="6.2" cy="9.5" r="2.1"></circle>
        <path d="M2.5 19c0-1.9 1.4-3.3 3.4-3.5"></path>
        <circle cx="17.8" cy="9.5" r="2.1"></circle>
        <path d="M21.5 19c0-1.9-1.4-3.3-3.4-3.5"></path>
      </svg>`;
    }
    return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9aa0a6" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0">
      <circle cx="12" cy="8" r="3.5"></circle>
      <path d="M5.5 19.5c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5"></path>
    </svg>`;
  }

  // Gray flame icon for real view count
  function getFlameIconSvg() {
    return `<svg width="13" height="13" viewBox="0 0 24 24" fill="#9aa0a6" aria-hidden="true" style="flex-shrink:0">
      <path d="M12.8 2.3c.2 2.4-1.1 4.1-2.5 5.6-1.4 1.5-2.8 3-2.8 5.4 0 2.5 2 4.7 4.6 4.7 2.8 0 4.9-2.2 4.9-5.1 0-2.1-.9-3.9-2.2-5.4-.1 1.3-.7 2.2-1.5 2.7.4-2.5.7-5.1-.5-7.9z"></path>
    </svg>`;
  }

  function getBellIconSvg(size = 12) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
      <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
    </svg>`;
  }

  function getStarIconSvg(filled = false, size = 14) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
    </svg>`;
  }

  global.SendsIcons = {
    BRAND_RATIONALE,
    getHeroLogoSvg,
    getCompactLogoSvg,
    getPublisherIconSvg,
    getFlameIconSvg,
    getBellIconSvg,
    getStarIconSvg
  };
})(window);
