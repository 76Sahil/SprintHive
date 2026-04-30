(function () {
  function currentUser() {
    return window.TeamCollab ? window.TeamCollab.getCurrentUser() : null;
  }

  function formatTimeAgo(isoString) {
    const diff = Date.now() - new Date(isoString).getTime();
    if (diff < 60000) return 'just now';
    if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
    if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
    return Math.floor(diff / 86400000) + 'd ago';
  }

  function ensureToastHost() {
    let host = document.getElementById('toast-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toast-host';
      host.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:3000;display:flex;flex-direction:column;gap:10px;';
      document.body.appendChild(host);
    }
    return host;
  }

  function showToast(message, type, duration) {
    const ttl = typeof duration === 'number' ? duration : 4000;
    const map = {
      success: { icon: '✅', color: '#10b981' },
      warning: { icon: '⚠️', color: '#f59e0b' },
      error: { icon: '❌', color: '#ef4444' },
      info: { icon: 'ℹ️', color: '#0ea5e9' },
    };
    const cfg = map[type] || map.info;
    const host = ensureToastHost();
    const toast = document.createElement('div');
    toast.className = 'animate-slideUp';
    toast.style.cssText = 'background:#fff;color:var(--text);border-radius:var(--radius-sm);box-shadow:var(--shadow-lg);border-left:4px solid ' + cfg.color + ';min-width:260px;max-width:340px;overflow:hidden;';
    toast.innerHTML = '<div style="display:flex;align-items:start;gap:10px;padding:12px 12px 10px;"><span>' + cfg.icon + '</span><div style="flex:1;font-size:0.88rem;">' + message + '</div><button aria-label="Close" style="border:none;background:none;cursor:pointer;color:var(--text-muted)">×</button></div><div style="height:3px;background:' + cfg.color + ';animation:progressShrink ' + ttl + 'ms linear forwards;"></div>';
    const closeBtn = toast.querySelector('button');
    const dismiss = function () {
      toast.style.animation = 'slideOutRight 0.25s ease forwards';
      setTimeout(function () { toast.remove(); }, 260);
    };
    closeBtn.addEventListener('click', dismiss);
    host.appendChild(toast);
    setTimeout(dismiss, ttl);
  }

  async function addNotification(type, message, userId, relatedTaskId) {
    await window.TeamCollab.api('/notifications', {
      method: 'POST',
      body: JSON.stringify({ userId: Number(userId), message: message, type: type || 'info', relatedTaskId: relatedTaskId || null }),
    });
    await window.TeamCollab.refresh();
    updateBadgeCount();
    renderNotificationDropdown();
  }

  function getBadgeCount() {
    const user = currentUser();
    if (!user) return 0;
    const mock = window.TeamCollab.getMock();
    return mock.notifications.filter(function (n) { return !n.read && n.userId === user.id; }).length;
  }

  function updateBadgeCount() {
    const count = getBadgeCount();
    const badge = document.getElementById('notif-badge');
    if (!badge) return;
    badge.textContent = count > 9 ? '9+' : String(count);
    badge.style.display = count ? 'flex' : 'none';
  }

  function renderNotificationDropdown() {
    const container = document.getElementById('notif-list');
    if (!container) return;
    const user = currentUser();
    if (!user) return;
    const mock = window.TeamCollab.getMock();
    const iconByType = {
      task_assigned: '📋',
      task_revision: '⚠️',
      task_approved: '✅',
      project_complete: '🎉',
      new_message: '💬',
    };
    const notes = mock.notifications.filter(function (n) { return n.userId === user.id; }).sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
    const unread = notes.filter(function (n) { return !n.read; }).length;
    if (!notes.length) {
      container.innerHTML = '<div style="padding:22px;text-align:center;color:var(--text-muted)"><svg width="78" height="78" viewBox="0 0 78 78" fill="none" stroke="currentColor"><path d="M39 15c-9 0-16 7-16 16v9l-5 8h42l-5-8v-9c0-9-7-16-16-16Z"/><path d="M33 56c0 3 3 6 6 6s6-3 6-6"/><path d="M28 27c2-4 6-7 11-7"/></svg><div>You\'re all caught up!</div></div>';
      return;
    }
    container.innerHTML = '<div style="padding:10px 12px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;"><strong>Notifications (' + unread + ')</strong><button id="notif-mark-all" class="btn btn-ghost" style="padding:4px 8px;font-size:.75rem">Mark all read</button></div>' + notes.map(function (n) {
      const isToday = new Date(n.at).toDateString() === new Date().toDateString();
      return '<div class="notif-item ' + (n.read ? '' : 'unread') + '" style="border-left:3px solid var(--primary)"><div style="display:flex;gap:8px;"><span>' + (iconByType[n.type] || 'ℹ️') + '</span><div><div>' + n.text + '</div><time>' + (isToday ? 'Today' : 'Earlier') + ' • ' + formatTimeAgo(n.at) + '</time></div></div></div>';
    }).join('');
    const markAll = document.getElementById('notif-mark-all');
    if (markAll) {
      markAll.addEventListener('click', async function () {
        await window.TeamCollab.api('/notifications/read-all', { method: 'PUT' });
        await window.TeamCollab.refresh();
        updateBadgeCount();
        renderNotificationDropdown();
      });
    }
  }

  function showFloatingTaskCard(task) {
    if (!task) return;
    const existing = document.getElementById('floating-task-card');
    if (existing) existing.remove();
    const assignee = window.TeamCollab.userById(task.assigneeId);
    const pm = window.TeamCollab.userById(task.assignedBy);
    if (!assignee) return;
    const card = document.createElement('div');
    card.id = 'floating-task-card';
    card.className = 'animate-slideUp';
    card.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);width:380px;background:#fff;border-top:4px solid var(--primary);border-radius:var(--radius);box-shadow:var(--shadow-lg);z-index:2800;padding:12px;';
    card.innerHTML = '<button aria-label="Close" id="ft-close" style="position:absolute;top:8px;right:8px;border:none;background:none;cursor:pointer">×</button><h4 style="margin:0 0 6px;">📋 New Task Assigned!</h4><div style="font-weight:600">' + task.title + '</div><div style="font-size:.8rem;color:var(--text-muted)">Assigned by: ' + (pm ? pm.name : 'Manager') + '</div><div style="margin:8px 0;"><span class="priority ' + (task.priority === 'high' ? 'priority-high' : task.priority === 'low' ? 'priority-low' : 'priority-medium') + '">' + task.priority + '</span></div><div style="display:flex;gap:8px;"><button id="ft-view" class="btn btn-ghost" style="flex:1">View Details</button><button id="ft-accept" class="btn btn-primary" style="flex:1">Accept Task ✓</button></div>';
    document.body.appendChild(card);
    card.querySelector('#ft-close').addEventListener('click', function () { card.remove(); });
    card.querySelector('#ft-view').addEventListener('click', function () {
      if (window.TeamCollabModals) window.TeamCollabModals.openTaskDetail(task.id);
    });
    card.querySelector('#ft-accept').addEventListener('click', function () {
      task.accepted = true;
      window.TeamCollab.persist();
      showToast('Task accepted! Check your kanban board.', 'success');
      card.remove();
      if (window.KanbanBoard && window.KanbanBoard.getSelectedBoard()) window.KanbanBoard.renderBoard(window.KanbanBoard.getSelectedBoard().id);
    });
  }

  window.TeamCollabNotifications = {
    showToast: showToast,
    addNotification: addNotification,
    renderNotificationDropdown: renderNotificationDropdown,
    formatTimeAgo: formatTimeAgo,
    getBadgeCount: getBadgeCount,
    updateBadgeCount: updateBadgeCount,
    showFloatingTaskCard: showFloatingTaskCard,
  };
})();
