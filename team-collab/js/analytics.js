/**
 * Project Analytics — modal dashboard (percentages, charts). Dashboard only.
 */
(function () {
  let doughnut;
  let bar;

  function byId(id) {
    return document.getElementById(id);
  }

  function slug(v) {
    return String(v || '').toLowerCase().replace(/\s+/g, '-');
  }

  /** Map task.status to board column for counting (display-only; does not mutate tasks). */
  function statusMatchesColumn(taskStatus, columnName) {
    const key = slug(columnName);
    const s = slug(taskStatus);
    if (s === key) return true;
    if (key === 'to-do' && (s === 'todo' || s === 'to-do')) return true;
    if (key === 'under-review' && (s === 'review' || s === 'under-review')) return true;
    if (key === 'completed' && (s === 'done' || s === 'completed')) return true;
    return false;
  }

  function getBoardTasks(boardId) {
    return window.TeamCollab.getMock().tasks.filter(function (t) {
      return String(t.boardId) === String(boardId);
    });
  }

  function isAnalyticsDomReady() {
    return !!(byId('modal-analytics') && byId('analytics-doughnut') && window.Chart);
  }

  function onAnalyticsEscape(e) {
    if (e.key !== 'Escape') return;
    const modal = byId('modal-analytics');
    if (modal && modal.classList.contains('open')) {
      modal.classList.remove('open');
    }
  }
  document.addEventListener('keydown', onAnalyticsEscape);

  function refresh(boardId) {
    if (!boardId || !isAnalyticsDomReady()) return;
    const mock = window.TeamCollab.getMock();
    const board = mock.boards.find(function (b) {
      return String(b.id) === String(boardId);
    });
    if (!board) return;

    const tasks = getBoardTasks(boardId);
    const totalTasks = tasks.length;
    const lastCol = board.columns[board.columns.length - 1] || 'Completed';
    const completedTasks = tasks.filter(function (t) {
      return statusMatchesColumn(t.status, lastCol);
    }).length;
    const progressPercentage = window.TeamCollab.weightedProjectProgressPercent(tasks, board);
    const progressTone = window.TeamCollab.progressColorForPercent(progressPercentage);
    const remainderPct = Math.max(0, 100 - progressPercentage);

    const subtitle = byId('analytics-board-subtitle');
    if (subtitle) subtitle.textContent = board.name;

    const center = byId('analytics-progress-center');
    if (center) {
      center.innerHTML =
        '<strong style="color:' +
        progressTone.main +
        '">' +
        progressPercentage +
        '%</strong><span>Overall</span>';
    }

    const summary = byId('analytics-summary');
    if (summary) {
      summary.textContent =
        completedTasks +
        ' of ' +
        totalTasks +
        ' tasks completed · stage-weighted progress: ' +
        progressPercentage +
        '%';
    }

    if (doughnut) doughnut.destroy();
    if (bar) bar.destroy();

    const doughnutCanvas = byId('analytics-doughnut');
    const barCanvas = byId('analytics-bar');
    if (!doughnutCanvas || !barCanvas) return;

    doughnut = new Chart(doughnutCanvas, {
      type: 'doughnut',
      data: {
        labels: totalTasks ? ['Weighted progress', 'Remaining to full completion'] : ['No tasks'],
        datasets: [
          {
            data: totalTasks ? [progressPercentage, remainderPct] : [1],
            backgroundColor: totalTasks ? [progressTone.main, '#e2e8f0'] : ['#e2e8f0'],
            borderWidth: 0,
            hoverBackgroundColor: totalTasks ? [progressTone.main, '#cbd5e1'] : ['#e2e8f0'],
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        cutout: '72%',
        animation: { easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: !!totalTasks,
            callbacks: {
              label: function (ctx) {
                if (ctx.dataIndex === 0) return 'Overall progress: ' + (ctx.raw || 0) + '% (stage-weighted)';
                return 'Headroom toward 100%: ' + (ctx.raw || 0) + '%';
              },
            },
          },
        },
      },
    });

    const map = {};
    board.columns.forEach(function (c) {
      map[c] = 0;
    });
    tasks.forEach(function (t) {
      const col = board.columns.find(function (c) {
        return statusMatchesColumn(t.status, c);
      });
      if (col) map[col]++;
    });

    const statusColors = ['#94a3b8', '#0ea5e9', '#f97316', '#14b8a6'];
    const counts = board.columns.map(function (c) {
      return map[c];
    });

    bar = new Chart(barCanvas, {
      type: 'bar',
      data: {
        labels: board.columns,
        datasets: [
          {
            data: counts,
            backgroundColor: board.columns.map(function (_, i) {
              return statusColors[i % statusColors.length];
            }),
            borderRadius: 6,
            barThickness: 22,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: { easing: 'easeOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                const n = ctx.raw || 0;
                const pct = totalTasks ? Math.round((n / totalTasks) * 100) : 0;
                return n + ' tasks — ' + pct + '% of total';
              },
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            suggestedMax: totalTasks ? undefined : 1,
            ticks: { precision: 0 },
            grid: { color: 'rgba(148, 163, 184, 0.2)' },
          },
          y: {
            grid: { display: false },
          },
        },
      },
    });

    const legend = byId('analytics-status-legend');
    if (legend) {
      legend.innerHTML = board.columns
        .map(function (col) {
          const n = map[col] || 0;
          const pct = totalTasks ? Math.round((n / totalTasks) * 100) : 0;
          return (
            '<div class="analytics-status-row">' +
            '<span class="analytics-status-label">' +
            col +
            ' — <strong>' +
            pct +
            '%</strong></span>' +
            '<span class="analytics-status-count">(' +
            n +
            (n === 1 ? ' task' : ' tasks') +
            ')</span></div>'
          );
        })
        .join('');
    }

    const membersEl = byId('analytics-members');
    if (membersEl) {
      const users = mock.users.filter(function (u) {
        return board.memberIds.includes(u.id) && u.role !== 'manager' && u.role !== 'admin';
      });
      if (!users.length) {
        membersEl.innerHTML = '<p class="analytics-empty">No team members on this board yet.</p>';
      } else {
        membersEl.innerHTML = users
          .map(function (u) {
            const assigned = tasks.filter(function (t) {
              return t.assigneeId === u.id;
            });
            const totalAssignedTasks = assigned.length;
            const memberCompleted = assigned.filter(function (t) {
              return statusMatchesColumn(t.status, lastCol);
            }).length;
            const memberProgress = totalAssignedTasks ? Math.round((memberCompleted / totalAssignedTasks) * 100) : 0;
            const label = u.subRole || u.name;
            const stat =
              memberProgress +
              '% (' +
              memberCompleted +
              '/' +
              totalAssignedTasks +
              (totalAssignedTasks === 1 ? ' task' : ' tasks') +
              ')';
            return (
              '<div class="analytics-member-row">' +
              '<span class="avatar avatar-sm">' +
              u.avatar +
              '</span>' +
              '<div class="analytics-member-text">' +
              '<div class="analytics-member-name">' +
              label +
              '</div>' +
              '<div class="analytics-member-stat">' +
              stat +
              '</div>' +
              '<div class="progress-bar analytics-member-bar"><div class="progress-bar-fill" style="width:' +
              memberProgress +
              '%"></div></div>' +
              '</div></div>'
            );
          })
          .join('');
      }
    }
  }

  function toggle(boardId) {
    const modal = byId('modal-analytics');
    if (!modal) return;
    if (modal.classList.contains('open')) {
      modal.classList.remove('open');
    } else {
      modal.classList.add('open');
      refresh(boardId);
    }
  }

  window.TeamCollabAnalytics = { toggle: toggle, refresh: refresh };
})();
