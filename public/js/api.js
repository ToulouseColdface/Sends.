(function (global) {
  const TOKEN_STORE_KEY = 'sends_publish_tokens_v1';
  const USER_CACHE_KEY = 'sends_user_cache_v1';

  function loadLocalUserCache() {
    try {
      const raw = localStorage.getItem(USER_CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveLocalUserCache(data) {
    try {
      localStorage.setItem(USER_CACHE_KEY, JSON.stringify(data));
    } catch (e) {
      // ignore storage errors
    }
  }

  function clearLocalUserCache() {
    try {
      localStorage.removeItem(USER_CACHE_KEY);
    } catch (e) {
      // ignore
    }
  }

  function getPublishTokens() {
    try {
      const raw = localStorage.getItem(TOKEN_STORE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function savePublishToken(eventId, token) {
    if (!eventId || !token) return;
    try {
      const map = getPublishTokens();
      map[eventId] = token;
      localStorage.setItem(TOKEN_STORE_KEY, JSON.stringify(map));
    } catch (e) {
      // ignore storage quota errors
    }
  }

  function removePublishToken(eventId) {
    try {
      const map = getPublishTokens();
      delete map[eventId];
      localStorage.setItem(TOKEN_STORE_KEY, JSON.stringify(map));
    } catch (e) {
      // ignore
    }
  }

  function getEventPublishToken(eventId) {
    const map = getPublishTokens();
    return map[eventId] || '';
  }

  async function request(url, options = {}) {
    const fetchOpts = {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    };

    let res;
    try {
      res = await fetch(url, fetchOpts);
    } catch (err) {
      throw new Error('网络连接失败，请检查 SENDS 后端服务是否正常运行。');
    }

    let data = {};
    try {
      data = await res.json();
    } catch (e) {
      data = {};
    }

    if (!res.ok) {
      throw new Error(data.error || `请求失败（状态码 ${res.status}）`);
    }
    return data;
  }

  global.SendsApi = {
    loadLocalUserCache,
    saveLocalUserCache,
    clearLocalUserCache,
    getEventPublishToken,
    savePublishToken,
    removePublishToken,
    bootstrap: () => request('/api/bootstrap'),
    fetchEvents: (params = {}) => {
      const usp = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '' && v !== 'all') {
          usp.set(k, String(v));
        }
      });
      const qs = usp.toString();
      return request(`/api/events${qs ? '?' + qs : ''}`);
    },
    getEventDetail: (id, incrementView = true) =>
      request(`/api/events/${encodeURIComponent(id)}?view=${incrementView ? '1' : '0'}`),
    createEvent: async (payload) => {
      const result = await request('/api/events', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      if (result.event && result.publishToken) {
        savePublishToken(result.event.id, result.publishToken);
      }
      return result;
    },
    deleteEvent: async (id, passcode = '') => {
      const token = getEventPublishToken(id);
      const result = await request(`/api/events/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: token ? { 'x-publish-token': token } : {},
        body: JSON.stringify({ passcode, publishToken: token })
      });
      removePublishToken(id);
      return result;
    },
    addComment: (eventId, payload) =>
      request(`/api/events/${encodeURIComponent(eventId)}/comments`, {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    toggleFavorite: (eventId) =>
      request(`/api/favorites/${encodeURIComponent(eventId)}/toggle`, { method: 'POST' }),
    toggleFollow: (publisherName) =>
      request('/api/follows/toggle', {
        method: 'POST',
        body: JSON.stringify({ publisherName })
      }),
    clearHistory: () => request('/api/history', { method: 'DELETE' }),
    updateProfile: (payload) =>
      request('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(payload)
      }),
    resetDemoData: (passcode) =>
      request('/api/reset', {
        method: 'POST',
        body: JSON.stringify({ passcode })
      })
  };
})(window);
