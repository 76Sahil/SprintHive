/**
 * API authentication — JWT in HttpOnly cookie
 */
(function () {
  async function post(path, body) {
    const res = await fetch(window.TeamCollab.apiBase() + path, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    });
    let data = {};
    try { data = await res.json(); } catch (_) {}
    return { ok: res.ok, data: data };
  }

  async function getMe() {
    const res = await fetch(window.TeamCollab.apiBase() + '/auth/me', { credentials: 'include' });
    if (!res.ok) return null;
    try { return await res.json(); } catch (_) { return null; }
  }

  window.TeamCollabAuth = {
    async login(email, password) {
      const result = await post('/auth/login', { email: email, password: password });
      if (!result.ok || !result.data || !result.data.user) {
        return { ok: false, error: (result.data && result.data.message) || 'Invalid email or password.' };
      }
      await window.TeamCollab.refresh();
      const user = window.TeamCollab.getMock().users.find(function (u) { return String(u.id) === String(result.data.user.id); });
      if (user) window.TeamCollab.setCurrentUserId(user.id);
      return { ok: true, user: user || result.data.user };
    },
    async signup(name, email, password, role) {
      const result = await post('/auth/signup', { name: name, email: email, password: password, role: role });
      if (!result.ok) return { ok: false, error: (result.data && result.data.message) || 'Signup failed' };
      return { ok: true };
    },
    async logout() {
      await post('/auth/logout', {});
    },
    async isLoggedIn() {
      const me = await getMe();
      return !!me;
    },
    requireAuth(redirectTo) {
      return this.isLoggedIn().then(function (ok) {
        if (!ok) {
          window.location.href = redirectTo || 'login.html';
          return false;
        }
        return true;
      });
    },
    getSession: getMe,
  };
})();
