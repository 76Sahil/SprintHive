/**
 * Kanban: drag-drop, task rendering, completion %
 */
(function () {
  let selectedBoardId = null;
  function escapeHtml(s) { const d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }
  function slug(v) { return String(v || '').toLowerCase().replace(/\s+/g, '-'); }
  function priorityClass(p) { const map = { high: 'priority-high', medium: 'priority-medium', low: 'priority-low' }; return map[p] || 'priority-medium'; }
  function getBoard() { const mock = window.TeamCollab.getMock(); return (mock.boards || []).find((b) => b.id === selectedBoardId) || mock.boards[0] || null; }
  function mapUsers() { const m = {}; window.TeamCollab.getMock().users.forEach((u) => { m[u.id] = u; }); return m; }
  function getBoardTasks(boardId) { return window.TeamCollab.getMock().tasks.filter((t) => String(t.boardId) === String(boardId)); }
  function emptyColumn(pm) { return '<div class="empty-col"><svg width="72" height="72" viewBox="0 0 72 72" fill="none" stroke="currentColor"><rect x="18" y="20" width="36" height="32" rx="4"/><path d="M25 30h22M25 36h14"/></svg><strong>No tasks yet</strong><small>' + (pm ? '+ Add Card to get started' : '') + '</small></div>'; }
  function renderTask(task, users) {
    const u = users[task.assigneeId] || { name: 'Unassigned', avatar: '?' };
    return '<article class="task-card" draggable="true" data-task-id="' + task.id + '"><h3 class="task-card-title">' + escapeHtml(task.title) + '</h3><div class="task-card-meta"><span class="priority ' + priorityClass(task.priority) + '">' + escapeHtml(task.priority || 'medium') + '</span><span>Due ' + window.TeamCollab.formatDate(task.dueDate) + '</span></div><div class="task-card-meta"><span class="assignee"><span class="avatar avatar-sm">' + escapeHtml(u.avatar) + '</span>' + escapeHtml(u.name) + '</span></div></article>';
  }
  function renderBoardList() {
    const mock = window.TeamCollab.getMock();
    const list = document.getElementById('board-list');
    if (!list) return;
    if (!mock.boards || !mock.boards.length) {
      list.innerHTML = '<div style="color:var(--text-muted);font-size:.82rem;">No boards yet</div>';
      return;
    }
    list.innerHTML = mock.boards.map(function (b) {
      return '<button class="board-item ' + (b.id === selectedBoardId ? 'active' : '') + '" data-board-id="' + b.id + '"><span class="dot" style="background:' + b.color + '"></span><span>' + escapeHtml(b.name) + '</span></button>';
    }).join('');
    list.querySelectorAll('.board-item').forEach(function (btn) { btn.addEventListener('click', function () { selectBoard(btn.dataset.boardId); }); });
  }
  function renderTemplates() {
    const mock = window.TeamCollab.getMock();
    const box = document.getElementById('template-list');
    if (!box) return;
    box.innerHTML = (mock.templates || []).map(function (t, i) { const icon = ['🚀', '🐛', '🗺️'][i] || '📋'; return '<button class="template-item" data-template="' + t.id + '">' + icon + ' ' + escapeHtml(t.name) + '</button>'; }).join('');
    box.querySelectorAll('.template-item').forEach(function (el) { el.addEventListener('click', function () { if (window.TeamCollabModals) window.TeamCollabModals.openCreateBoard(el.dataset.template); }); });
  }
  function renderHeader(board, tasks) {
    const title = document.getElementById('board-title');
    const desc = document.getElementById('board-desc');
    const pct = document.getElementById('progress-pct');
    if (!board || !title || !desc || !pct) return;
    title.textContent = board.name;
    desc.textContent = board.description || 'No description';
    const weighted = window.TeamCollab.weightedProjectProgressPercent(tasks, board);
    pct.textContent = weighted + '%';
    const tone = window.TeamCollab.progressColorForPercent(weighted);
    pct.style.color = tone.main;
  }
  function renderKanban(boardId) {
    const board = getBoard();
    const wrap = document.getElementById('kanban-board');
    const user = window.TeamCollab.getCurrentUser();
    if (!wrap) return;
    if (!board) {
      wrap.innerHTML = '<div class="empty-board"><svg width="120" height="120" viewBox="0 0 120 120" fill="none" stroke="currentColor"><rect x="12" y="20" width="96" height="76" rx="8"/><path d="M40 36v44M78 36v44M22 48h86"/></svg><h3>No board selected</h3><p>Create a new board or select one from the sidebar</p><button class="btn btn-primary" id="empty-create-board">Create Board</button></div>';
      const c = document.getElementById('empty-create-board'); if (c) c.addEventListener('click', function () { window.TeamCollabModals.openCreateBoard(); });
      return;
    }
    wrap.innerHTML = '<div class="kanban-skeleton-row">' + Array(4).fill('<div class="skeleton" style="width:280px;height:400px"></div>').join('') + '</div>';
    setTimeout(function () {
      const tasks = getBoardTasks(boardId);
      const users = mapUsers();
      renderHeader(board, tasks);
      wrap.innerHTML = board.columns.map(function (col) {
        const key = slug(col);
        const colTasks = tasks.filter(function (t) { return (t.status || 'to-do') === key; });
        return '<div class="kanban-column"><div class="kanban-column-header">' + escapeHtml(col) + '<span class="count">' + colTasks.length + '</span></div><div class="kanban-column-body" data-column="' + key + '">' + (colTasks.length ? colTasks.map(function (t) { return renderTask(t, users); }).join('') : emptyColumn(user && (user.role === 'manager' || user.role === 'admin'))) + '</div></div>';
      }).join('');
      bindDrag(board);
      wrap.querySelectorAll('.task-card').forEach(function (card) {
        card.addEventListener('click', function () { if (window.TeamCollabModals) window.TeamCollabModals.openTaskDetail(card.dataset.taskId, board.id); });
      });
      if (window.TeamCollabAnalytics) window.TeamCollabAnalytics.refresh(board.id);
    }, 800);
  }
  function bindDrag(board) {
    document.querySelectorAll('.task-card').forEach(function (card) {
      card.addEventListener('dragstart', function (e) { e.dataTransfer.setData('text/plain', card.dataset.taskId); card.classList.add('dragging'); });
      card.addEventListener('dragend', function () { card.classList.remove('dragging'); });
    });
    document.querySelectorAll('.kanban-column-body').forEach(function (col) {
      col.addEventListener('dragover', function (e) { e.preventDefault(); col.classList.add('drag-over'); });
      col.addEventListener('dragleave', function () { col.classList.remove('drag-over'); });
      col.addEventListener('drop', async function (e) {
        e.preventDefault(); col.classList.remove('drag-over');
        const taskId = e.dataTransfer.getData('text/plain');
        await window.TeamCollab.api('/tasks/' + taskId + '/status', {
          method: 'PUT',
          body: JSON.stringify({ status: col.dataset.column }),
        });
        await window.TeamCollab.refresh();
        renderKanban(board.id);
      });
    });
  }
  function selectBoard(boardId) { selectedBoardId = boardId; renderBoardList(); renderKanban(boardId); }
  function applyDashboardRoleUi(user) {
    const isPm = user && (user.role === 'manager' || user.role === 'admin');
    const templatesWrap = document.getElementById('sidebar-templates-wrap');
    const createBtn = document.getElementById('btn-create-board');
    if (templatesWrap) templatesWrap.style.display = isPm ? '' : 'none';
    if (createBtn) createBtn.style.display = isPm ? '' : 'none';
  }
  function initDashboardPage() {
    const archived = window.TeamCollab.maybeArchiveCompletedBoards();
    if (archived.length && window.TeamCollabNotifications) archived.forEach(function (name) { window.TeamCollabNotifications.showToast("Board '" + name + "' has been archived.", 'info'); });
    const mock = window.TeamCollab.getMock();
    selectedBoardId = (mock.boards && mock.boards[0] && mock.boards[0].id) || null;
    const user = window.TeamCollab.getCurrentUser();
    renderBoardList();
    renderTemplates();
    renderKanban(selectedBoardId);
    applyDashboardRoleUi(user);
    document.querySelectorAll('.pm-only').forEach(function (el) { if (user && (user.role === 'manager' || user.role === 'admin')) el.classList.remove('pm-only-hidden'); });
    const createBtn = document.getElementById('btn-create-board'); if (createBtn) createBtn.addEventListener('click', function () { window.TeamCollabModals.openCreateBoard(); });
    const analyticsBtn = document.getElementById('btn-analytics'); if (analyticsBtn) analyticsBtn.addEventListener('click', function () { window.TeamCollabAnalytics.toggle(selectedBoardId); });
    const completeBtn = document.getElementById('btn-complete'); if (completeBtn) completeBtn.addEventListener('click', function () { window.TeamCollabModals.openCompleteProject(selectedBoardId); });
    if (user && user.role === 'member' && window.TeamCollabNotifications) {
      const pendingTask = window.TeamCollab.getMock().tasks.find(function (t) {
        return t.assigneeId === user.id && !t.accepted;
      });
      if (pendingTask) {
        setTimeout(function () { window.TeamCollabNotifications.showFloatingTaskCard(pendingTask); }, 2000);
      }
    }
  }
  window.KanbanBoard = {
    renderBoard: renderKanban,
    selectBoard: selectBoard,
    getSelectedBoard: getBoard,
    initDashboardPage,
  };
})();
