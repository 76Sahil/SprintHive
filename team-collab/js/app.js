/**
 * Team Collaboration — API-backed shared state and utilities
 */
(function () {
  const API_BASE = 'http://localhost:8080/api';
  let mock = {
    currentUserId: null,
    users: [],
    projects: [],
    boards: [],
    tasks: [],
    conversations: [],
    chatMessages: [],
    notifications: [],
    templates: [
      { id: 'tmpl-1', name: 'Agile Sprint Board', columns: ['To-Do', 'In Progress', 'Under Review', 'Completed'], color: '#0ea5e9' },
      { id: 'tmpl-2', name: 'Bug Tracker', columns: ['Reported', 'Investigating', 'In Fix', 'Resolved'], color: '#ef4444' },
      { id: 'tmpl-3', name: 'Feature Roadmap', columns: ['Backlog', 'Planned', 'In Dev', 'Shipped'], color: '#14b8a6' },
    ],
  };

  async function api(path, options) {
    const res = await fetch(API_BASE + path, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || 'Request failed');
    }
    if (res.status === 204) return null;
    return await res.json();
  }

  async function refreshState() {
    let me = null;
    try { me = await api('/auth/me'); } catch (_) {}
    const data = await api('/dashboard');
    mock.projects = (data.projects || []).map(function (p) {
      return {
        id: String(p.id),
        name: p.name,
        description: p.description || '',
        managerId: p.managerId == null ? null : String(p.managerId),
        memberIds: (p.memberIds || []).map(function (id) { return String(id); }),
      };
    });
    mock.boards = (data.boards || []).map(function (b) {
      const project = mock.projects.find(function (p) { return String(p.id) === String(b.projectId); });
      return {
        ...b,
        id: String(b.id),
        projectId: String(b.projectId),
        columns: ['To-Do', 'In Progress', 'Under Review', 'Completed'],
        color: '#0ea5e9',
        description: project ? project.description : 'Project board',
        memberIds: project ? [project.managerId].concat(project.memberIds || []).filter(Boolean) : [],
      };
    });
    mock.tasks = (data.tasks || []).map(function (t) {
      return {
        ...t,
        id: String(t.id),
        boardId: String(t.boardId),
        projectId: String(t.projectId),
        assigneeId: t.assignedTo == null ? null : String(t.assignedTo),
        dueDate: t.dueDate,
        status: String(t.status || 'todo').toLowerCase(),
      };
    });
    mock.conversations = (data.conversations || []).map(function (c) {
      return { id: String(c.id), type: c.type, name: c.type === 'GROUP' ? 'Group' : (c.type === 'HELP' ? 'Ask for Help' : 'Direct Message') };
    });
    mock.chatMessages = (data.messages || []).map(function (m) {
      return { id: String(m.id), convId: String(m.conversationId), userId: String(m.senderId), text: m.message, at: m.createdAt };
    });
    mock.notifications = (data.notifications || []).map(function (n) {
      return { id: String(n.id), userId: String(n.userId), text: n.message, read: n.readStatus, at: n.createdAt || new Date().toISOString(), type: n.type || 'info' };
    });
    mock.users = (data.users || []).map(function (u) {
      var normalizedRole = String(u.role || '').toLowerCase();
      return {
        id: String(u.id),
        name: u.name,
        email: u.email,
        role: normalizedRole === 'admin' ? 'admin' : (normalizedRole === 'manager' ? 'manager' : 'member'),
        subRole: normalizedRole === 'manager' ? 'Project Manager' : (normalizedRole === 'admin' ? 'Admin' : 'Team Member'),
        avatar: u.avatar || (u.name || 'U').split(' ').map(function (x) { return x[0]; }).join('').slice(0, 2).toUpperCase(),
        title: u.title || '',
        department: u.department || '',
      };
    });
    if (me && me.id != null) mock.currentUserId = String(me.id);
  }

  function slugColumnOrStatus(v) {
    return String(v || '').toLowerCase().replace(/\s+/g, '-');
  }

  /** Which board column a task belongs to (same rules as analytics; read-only). */
  function taskStatusMatchesBoardColumn(taskStatus, columnName) {
    const key = slugColumnOrStatus(columnName);
    const s = slugColumnOrStatus(taskStatus);
    if (s === key) return true;
    if (key === 'to-do' && (s === 'todo' || s === 'to-do')) return true;
    if (key === 'under-review' && (s === 'review' || s === 'under-review')) return true;
    if (key === 'completed' && (s === 'done' || s === 'completed')) return true;
    return false;
  }

  function taskColumnIndexForProgress(task, board) {
    if (!board || !board.columns || !board.columns.length) return -1;
    for (let i = 0; i < board.columns.length; i++) {
      if (taskStatusMatchesBoardColumn(task.status, board.columns[i])) return i;
    }
    return -1;
  }

  /**
   * Stage weight by column index: 4-column boards use 0 / 40 / 80 / 100.
   * Other counts: linear 0% → 100% across columns.
   */
  function progressWeightForColumnIndex(columnIndex, columnCount) {
    if (columnCount <= 0 || columnIndex < 0) return 0;
    if (columnCount === 1) return 100;
    if (columnCount === 4) {
      const weights = [0, 40, 80, 100];
      return weights[Math.min(columnIndex, 3)];
    }
    return Math.round((columnIndex / (columnCount - 1)) * 100);
  }

  function computeWeightedProjectProgressPercent(tasks, board) {
    if (!tasks || !tasks.length || !board || !board.columns || !board.columns.length) return 0;
    let sum = 0;
    for (let i = 0; i < tasks.length; i++) {
      const idx = taskColumnIndexForProgress(tasks[i], board);
      sum += progressWeightForColumnIndex(idx, board.columns.length);
    }
    return Math.round(sum / tasks.length);
  }

  /** Main color for progress UI (0–30 red, 31–70 amber, 71–100 green). */
  function computeProgressColorForPercent(pct) {
    const p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    if (p <= 30) return { main: '#dc2626', soft: '#fecaca' };
    if (p <= 70) return { main: '#d97706', soft: '#fde68a' };
    return { main: '#16a34a', soft: '#bbf7d0' };
  }

  window.TeamCollab = {
    getMock() {
      return mock;
    },
    resetMock() {
      return this.refresh();
    },
    persist() {
      return Promise.resolve();
    },
    dmConversationId(userIdA, userIdB) {
      return 'dm-' + [userIdA, userIdB].sort().join('-');
    },
    ensureDmThreads() {
      return Promise.resolve();
    },
    userById(id) {
      return mock.users.find((u) => String(u.id) === String(id)) || null;
    },
    projectById(id) {
      return mock.projects.find((p) => String(p.id) === String(id)) || null;
    },
    tasksForProject(projectId) {
      return mock.tasks.filter((t) => String(t.projectId) === String(projectId));
    },
    setCurrentUserId(id) {
      mock.currentUserId = id;
    },
    getCurrentUser() {
      if (!mock.currentUserId && mock.users.length) mock.currentUserId = mock.users[0].id;
      return this.userById(mock.currentUserId);
    },
    maybeArchiveCompletedBoards() { return []; },
    roleLabel(role) {
      const map = { admin: 'Admin', manager: 'Project Manager', member: 'Member' };
      return map[role] || role;
    },
    apiBase() { return API_BASE; },
    async refresh() {
      await refreshState();
      return mock;
    },
    async api(path, options) {
      return api(path, options);
    },
    formatDate(iso) {
      if (!iso) return '—';
      const d = new Date(iso);
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    },
    formatDateTime(iso) {
      if (!iso) return '';
      return new Date(iso).toLocaleString();
    },
    weightedProjectProgressPercent(tasks, board) {
      return computeWeightedProjectProgressPercent(tasks, board);
    },
    progressColorForPercent(pct) {
      return computeProgressColorForPercent(pct);
    },
    
    initAppShell() {
      const user = this.getCurrentUser();
      if (!user) return;

      const nameEls = document.querySelectorAll('[data-user-name]');
      const roleEls = document.querySelectorAll('[data-user-role]');
      const avatarEls = document.querySelectorAll('[data-user-avatar]');
      nameEls.forEach((el) => {
        el.textContent = user.name;
      });
      roleEls.forEach((el) => {
        el.textContent = user.subRole || this.roleLabel(user.role);
      });
      avatarEls.forEach((el) => {
        el.textContent = user.avatar;
      });

      const managerPanels = document.querySelectorAll('[data-require-role="manager"]');
      managerPanels.forEach((el) => {
        const show = user.role === 'manager' || user.role === 'admin';
        el.classList.toggle('sidebar-hidden', !show);
      });

      const memberPanels = document.querySelectorAll('[data-require-role="member"]');
      memberPanels.forEach((el) => {
        const show = user.role === 'member' || user.role === 'manager' || user.role === 'admin';
        el.classList.toggle('sidebar-hidden', !show);
      });

      const notifBtn = document.getElementById('btn-notifications');
      const notifPanel = document.getElementById('notif-panel');
      const mock = this.getMock();
      const unread = mock.notifications.filter((n) => !n.read && n.userId === user.id).length;
      const badge = document.getElementById('notif-badge');
      if (badge) {
        badge.textContent = unread > 9 ? '9+' : String(unread);
        badge.style.display = unread ? 'flex' : 'none';
      }

      if (notifBtn && notifPanel) {
        notifBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          notifPanel.classList.toggle('open');
          this.renderNotificationList();
        });
      }

      document.addEventListener('click', () => {
        if (notifPanel) notifPanel.classList.remove('open');
      });
      if (notifPanel) {
        notifPanel.addEventListener('click', (e) => e.stopPropagation());
      }

      const sidebar = document.getElementById('sidebar');
      const overlay = document.getElementById('sidebar-overlay');
      const menuBtn = document.getElementById('mobile-menu-btn');
      const closeSidebar = () => {
        if (sidebar) sidebar.classList.remove('open');
        if (overlay) overlay.classList.remove('show');
      };
      if (menuBtn && sidebar) {
        menuBtn.addEventListener('click', () => {
          sidebar.classList.toggle('open');
          if (overlay) overlay.classList.toggle('show');
        });
      }
      if (overlay) overlay.addEventListener('click', closeSidebar);

      const logoutBtn = document.getElementById('btn-logout');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
          e.preventDefault();
          if (window.TeamCollabAuth) window.TeamCollabAuth.logout();
          window.location.href = 'login.html';
        });
      }
    },
    renderNotificationList() {
      const container = document.getElementById('notif-list');
      if (!container) return;
      const mock = this.getMock();
      const user = this.getCurrentUser();
      const notifications = mock.notifications.filter((n) => !user || n.userId === user.id);
      container.innerHTML = notifications
        .slice()
        .sort((a, b) => new Date(b.at) - new Date(a.at))
        .map(
          (n) => `
        <div class="notif-item ${n.read ? '' : 'unread'}">
          ${n.text}
          <time>${this.formatDateTime(n.at)}</time>
        </div>`
        )
        .join('');
    },
  };
})();
