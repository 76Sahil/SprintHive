(function () {
  function closeAll() { document.querySelectorAll('.modal-backdrop.open').forEach(function (m) { m.classList.remove('open'); }); }
  function focusTrap(modal) {
    const f = modal.querySelectorAll('button,[href],input,select,textarea');
    if (!f.length) return;
    f[0].focus();
    modal.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') modal.classList.remove('open');
      if (e.key !== 'Tab') return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
  }
  function open(id) { const m = document.getElementById(id); if (m) { m.classList.add('open'); focusTrap(m); } }
  function ensureBoardShape(board) { return { ...board, memberIds: board.memberIds || [], columns: board.columns || ['To-Do', 'In Progress', 'Under Review', 'Completed'] }; }
  function openCreateBoard(templateId) {
    const mock = window.TeamCollab.getMock();
    const t = mock.templates.find((x) => x.id === templateId) || mock.templates[0];
    document.getElementById('board-name').value = t ? t.name : '';
    document.getElementById('board-description').value = '';
    document.getElementById('board-color').value = t ? t.color : '#0ea5e9';
    document.getElementById('board-columns').value = (t ? t.columns : ['To-Do', 'In Progress', 'Under Review', 'Completed']).join(',');
    open('modal-create-board');
  }
  async function submitCreateBoard(e) {
    e.preventDefault();
    const mock = window.TeamCollab.getMock();
    const user = window.TeamCollab.getCurrentUser();
    const name = document.getElementById('board-name').value.trim();
    const desc = document.getElementById('board-description').value.trim();
    const color = document.getElementById('board-color').value;
    const cols = document.getElementById('board-columns').value.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (!name || cols.length < 2) return window.TeamCollabNotifications.showToast('Board name and at least 2 columns are required.', 'warning');
    const projectId = (mock.projects[0] && mock.projects[0].id) ? Number(mock.projects[0].id) : null;
    if (!projectId) return window.TeamCollabNotifications.showToast('Create a project first.', 'warning');
    const created = await window.TeamCollab.api('/boards', {
      method: 'POST',
      body: JSON.stringify({ projectId: projectId, name: name }),
    });
    await window.TeamCollab.refresh();
    const board = ensureBoardShape({ id: String(created.id), name: name, description: desc, color: color, projectId: String(created.projectId), pmId: user.id, memberIds: [user.id], status: 'ACTIVE', createdAt: new Date().toISOString(), completedAt: null, columns: cols });
    const state = window.TeamCollab.getMock();
    const exists = state.boards.find(function (b) { return String(b.id) === String(created.id); });
    if (exists) {
      exists.description = desc;
      exists.color = color;
      exists.columns = cols;
    } else {
      state.boards.unshift(board);
    }
    closeAll();
    window.TeamCollabNotifications.showToast("Board '" + name + "' created!", 'success');
    if (window.KanbanBoard) window.KanbanBoard.selectBoard(String(created.id));
  }
  function randomPass() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    const specials = '!@#$%'; 
    let p = ''; 
    let length = Math.floor(Math.random()*5)+ 8;
    for (let i = 0; i < length; i++) p += chars[Math.floor(Math.random() * chars.length)];
    p += specials[Math.floor(Math.random() * specials.length)];
    return p;
  }
  async function submitAddMember(e) {
    e.preventDefault();
    const btn = document.getElementById('add-member-submit'); const prev = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Loading...';
    const name = document.getElementById('member-name').value.trim();
    const email = document.getElementById('member-email').value.trim();
    const role = document.getElementById('member-role').value;
    const board = window.KanbanBoard.getSelectedBoard();
    try {
      const result = await window.TeamCollab.api('/invite', {
        method: 'POST',
        body: JSON.stringify({ name: name, email: email, projectId: board ? Number(board.projectId) : null }),
      });
      const preview = document.getElementById('email-preview');
      preview.style.display = 'block';
      preview.innerHTML = '📧 Invitation sent to: ' + email + '<br />Name: ' + name + ' | Role: ' + role + '<br />Status: ' + (result.message || 'pending');
      window.TeamCollabNotifications.showToast('Invite sent to ' + name + '!', 'success');
      await window.TeamCollab.refresh();
    } catch (_) {
      window.TeamCollabNotifications.showToast('Failed to send invite.', 'error');
    }
    btn.disabled = false; btn.innerHTML = prev;
  }
  async function submitAssignTask(e) {
    e.preventDefault();
    const mock = window.TeamCollab.getMock();
    const board = window.KanbanBoard.getSelectedBoard();
    const t = document.getElementById('assign-title').value.trim();
    const assignee = document.getElementById('assign-to').value;
    if (!t || !assignee) return;
    await window.TeamCollab.api('/tasks', {
      method: 'POST',
      body: JSON.stringify({
        boardId: Number(board.id),
        title: t,
        description: document.getElementById('assign-desc').value.trim(),
        priority: document.getElementById('assign-priority').value,
        dueDate: document.getElementById('assign-due').value || null,
        assignedTo: Number(assignee),
        status: (document.getElementById('assign-column').value || board.columns[0]).toLowerCase().replace(/\s+/g, '-'),
      }),
    });
    await window.TeamCollab.refresh();
    window.TeamCollabNotifications.showToast("Task '" + t + "' assigned!", 'success');
    closeAll();
    window.KanbanBoard.renderBoard(board.id);
  }
  function openTaskDetail(taskId) {
    const task = window.TeamCollab.getMock().tasks.find(function (x) { return x.id === taskId; });
    if (!task) return;
    document.getElementById('detail-title').value = task.title;
    document.getElementById('detail-desc').value = task.description || '';
    document.getElementById('detail-priority').value = task.priority || 'medium';
    document.getElementById('detail-due').value = task.dueDate || '';
    document.getElementById('detail-id').value = task.id;
    const list = document.getElementById('detail-comments');
    list.innerHTML = (task.comments || []).map(function (c) { const u = window.TeamCollab.userById(c.userId); return '<div><strong>' + (u ? u.name : 'User') + '</strong> — ' + c.text + '</div>'; }).join('') || '<div>No activity yet.</div>';
    open('modal-task-detail');
  }
  function saveTaskDetail(e) {
    e.preventDefault();
    const task = window.TeamCollab.getMock().tasks.find(function (x) { return x.id === document.getElementById('detail-id').value; });
    if (!task) return;
    task.title = document.getElementById('detail-title').value;
    task.description = document.getElementById('detail-desc').value;
    task.priority = document.getElementById('detail-priority').value;
    task.dueDate = document.getElementById('detail-due').value;
    window.TeamCollab.persist();
    closeAll();
    window.KanbanBoard.renderBoard(window.KanbanBoard.getSelectedBoard().id);
  }
  function openAssignTask() {
    const board = window.KanbanBoard.getSelectedBoard();
    if (!board) return;
    const mock = window.TeamCollab.getMock();
    const assigneeSel = document.getElementById('assign-to');
    const colSel = document.getElementById('assign-column');
    assigneeSel.innerHTML = board.memberIds
      .filter(function (id) {
        const user = mock.users.find(function (u) { return u.id === id; });
        return user && user.role !== 'admin' && user.role !== 'manager';
      })
      .map(function (id) {
        const user = mock.users.find(function (u) { return u.id === id; });
        return user ? '<option value="' + user.id + '">' + user.name + ' (' + (user.subRole || user.role) + ')</option>' : '';
      }).join('');
    colSel.innerHTML = board.columns.map(function (col) {
      return '<option value="' + col + '">' + col + '</option>';
    }).join('');
    open('modal-assign-task');
  }
  function openCompleteProject() { open('modal-complete-project'); }
  function confirmCompleteProject() {
    const board = window.KanbanBoard.getSelectedBoard(); if (!board) return;
    board.status = 'COMPLETED'; board.completedAt = Date.now();
    const confettiHost = document.createElement('div');
    confettiHost.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2900;';
    const confettiColors = ['#0ea5e9', '#14b8a6', '#f97316', '#10b981', '#fbbf24'];
    for (let i = 0; i < 50; i++) {
      const node = document.createElement('div');
      node.style.cssText = 'position:absolute;top:-10px;width:8px;height:14px;opacity:.95;background:' + confettiColors[Math.floor(Math.random() * confettiColors.length)] + ';left:' + Math.random() * 100 + 'vw;transform:rotate(' + (Math.random() * 360) + 'deg);animation:confettiFall ' + (2 + Math.random() * 1.8) + 's linear ' + (Math.random() * 0.8) + 's forwards;';
      confettiHost.appendChild(node);
    }
    document.body.appendChild(confettiHost);
    setTimeout(function () { confettiHost.remove(); }, 4500);
    const tasks = window.TeamCollab.getMock().tasks.filter(function (t) { return t.boardId === board.id || t.projectId === board.projectId; });
    board.memberIds.forEach(function (uid) { window.TeamCollabNotifications.addNotification('project_complete', "🎉 Project '" + board.name + "' completed!", uid, null); });
    window.TeamCollab.persist();
    window.TeamCollabNotifications.showToast('Project declared complete! Team notified.', 'success');
    const main = document.getElementById('kanban-board');
    if (main) {
      const memberSummary = board.memberIds.map(function (id) {
        const u = window.TeamCollab.userById(id); if (!u) return '';
        const count = tasks.filter(function (t) { return t.assigneeId === id; }).length;
        return '<div class="member-chip"><span class="avatar avatar-sm">' + u.avatar + '</span>' + u.name + ' • ' + count + ' tasks</div>';
      }).join('');
      main.innerHTML = '<div class="empty-board"><svg width="140" height="140" viewBox="0 0 120 120" fill="none"><circle cx="60" cy="60" r="42" stroke="#10b981" stroke-width="6"/><path d="M40 60l13 13 27-27" stroke="#10b981" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" style="stroke-dasharray:200;stroke-dashoffset:200;animation:checkStroke .9s ease forwards"/></svg><h2 class="gradient-text">Project Completed! 🎉</h2><p>' + board.name + ' has been successfully delivered.</p><div class="member-chip-list">' + memberSummary + '</div><p id="archive-countdown">Board will be archived in 24:00:00</p></div>';
      let left = 86400;
      const tick = setInterval(function () {
        left -= 1;
        const target = document.getElementById('archive-countdown');
        if (!target || left < 0) return clearInterval(tick);
        const h = Math.floor(left / 3600); const m = Math.floor((left % 3600) / 60); const s = left % 60;
        target.textContent = 'Board will be archived in ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
      }, 1000);
    }
    closeAll();
  }
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-close-modal]').forEach(function (b) { b.addEventListener('click', closeAll); });
    document.querySelectorAll('.modal-backdrop').forEach(function (m) { m.addEventListener('click', function (e) { if (e.target === m) m.classList.remove('open'); }); });
    const f1 = document.getElementById('form-create-board'); if (f1) f1.addEventListener('submit', submitCreateBoard);
    const f2 = document.getElementById('form-add-member'); if (f2) f2.addEventListener('submit', submitAddMember);
    const f3 = document.getElementById('form-assign-task'); if (f3) f3.addEventListener('submit', submitAssignTask);
    const f4 = document.getElementById('form-task-detail'); if (f4) f4.addEventListener('submit', saveTaskDetail);
    const done = document.getElementById('confirm-complete'); if (done) done.addEventListener('click', confirmCompleteProject);
    const openAssign = document.querySelector('button[onclick*="modal-assign-task"]');
    if (openAssign) {
      openAssign.removeAttribute('onclick');
      openAssign.addEventListener('click', openAssignTask);
    }
  });
  window.TeamCollabModals = { openCreateBoard: openCreateBoard, openTaskDetail: openTaskDetail, openCompleteProject: openCompleteProject, openAssignTask: openAssignTask };
})();
