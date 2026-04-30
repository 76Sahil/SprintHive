/**
 * Chat UI — Group/DM/Help messaging
 */
(function () {
  var EMOJI_PICKER_CHARS = [
    String.fromCodePoint(0x1f600), String.fromCodePoint(0x1f605), String.fromCodePoint(0x1f60d), String.fromCodePoint(0x1f44d),
    String.fromCodePoint(0x1f389), String.fromCodePoint(0x1f680), String.fromCodePoint(0x1f41d), String.fromCodePoint(0x2705),
    String.fromCodePoint(0x1f525), String.fromCodePoint(0x1f4a1), String.fromCodePoint(0x1f64c), String.fromCodePoint(0x1f91d),
    String.fromCodePoint(0x1f60e), String.fromCodePoint(0x1f9e0), String.fromCodePoint(0x1f4cc), String.fromCodePoint(0x1f198),
    String.fromCodePoint(0x1f604), String.fromCodePoint(0x1f601), String.fromCodePoint(0x1f602), String.fromCodePoint(0x1f609),
    String.fromCodePoint(0x1f60a), String.fromCodePoint(0x1f607), String.fromCodePoint(0x1f64f), String.fromCodePoint(0x1f62c),
    String.fromCodePoint(0x1f914), String.fromCodePoint(0x1f634), String.fromCodePoint(0x1f621), String.fromCodePoint(0x1f60d),
    String.fromCodePoint(0x1f929), String.fromCodePoint(0x1f973),
  ];
  function escapeHtml(s) { const d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }
  let activeConv = null;
  function currentUser() { return window.TeamCollab.getCurrentUser(); }
  function convById(id) { return window.TeamCollab.getMock().conversations.find(function (c) { return c.id === id; }); }
  function dmPeerUser(conv, me) {
    if (!conv || conv.type !== 'DM' || !me) return null;
    var otherId = (conv.participants || []).find(function (id) { return id !== me.id; });
    return otherId ? window.TeamCollab.userById(otherId) : null;
  }
  function conversationDisplayLabel(conv) {
    if (!conv) return '';
    if (conv.type !== 'DM') return conv.name || '';
    var me = currentUser();
    var u = dmPeerUser(conv, me);
    return (u && u.name) ? u.name : (conv.name || 'Direct message');
  }
  function directMessageSidebarRows(mock) {
    var me = currentUser();
    if (!me) return [];
    return (mock.users || []).filter(function (u) { return u.id !== me.id; }).map(function (peer) {
      var cid = window.TeamCollab.dmConversationId(me.id, peer.id);
      var conv = mock.conversations.find(function (c) { return c.id === cid; });
      return { peer: peer, conv: conv };
    }).filter(function (row) { return row.conv; });
  }
  function renderConversations(query) {
    const mock = window.TeamCollab.getMock();
    function mount(id, items) {
      const root = document.getElementById(id);
      root.innerHTML = items.filter(function (c) {
        if (!query) return true;
        var label = conversationDisplayLabel(c);
        return String(label).toLowerCase().includes(query.toLowerCase());
      }).map(function (c) {
        return '<button class="conv-item ' + (activeConv === c.id ? 'active' : '') + '" data-conv="' + c.id + '">' + (c.type === 'HELP' ? String.fromCodePoint(0x1f198) + ' ' : '') + escapeHtml(conversationDisplayLabel(c)) + '<small>' + escapeHtml(c.lastMessage || (c.type === 'HELP' ? 'Send urgent request to manager' : 'No messages yet')) + '</small></button>';
      }).join('');
      root.querySelectorAll('.conv-item').forEach(function (b) { b.addEventListener('click', function () { selectConversation(b.dataset.conv); }); });
    }
    function mountDmList(id) {
      const root = document.getElementById(id);
      const rows = directMessageSidebarRows(mock);
      root.innerHTML = rows.filter(function (row) {
        if (!query) return true;
        var q = query.toLowerCase();
        var peer = row.peer;
        var conv = row.conv;
        var blob = (peer.name + ' ' + (peer.subRole || '') + ' ' + (peer.email || '') + ' ' + (conv.lastMessage || '')).toLowerCase();
        return blob.includes(q);
      }).map(function (row) {
        var peer = row.peer;
        var conv = row.conv;
        var roleLine = peer.subRole || window.TeamCollab.roleLabel(peer.role);
        var preview = conv.lastMessage ? String(conv.lastMessage) : '';
        var smallText = preview ? roleLine + ' · ' + preview : roleLine + ' · No messages yet';
        return '<button class="conv-item ' + (activeConv === conv.id ? 'active' : '') + '" data-conv="' + conv.id + '">' + escapeHtml(peer.name) + '<small>' + escapeHtml(smallText) + '</small></button>';
      }).join('');
      root.querySelectorAll('.conv-item').forEach(function (b) { b.addEventListener('click', function () { selectConversation(b.dataset.conv); }); });
    }
    mount('group-list', mock.conversations.filter(function (c) { return c.type === 'GROUP'; }));
    mountDmList('dm-list');
    mount('help-list', mock.conversations.filter(function (c) { return c.type === 'HELP'; }));
  }
  async function renderMessages(convId) {
    const list = document.getElementById('chat-messages');
    const empty = document.getElementById('chat-empty');
    if (!list) return;
    if (!convId) { list.innerHTML = ''; empty.style.display = 'flex'; return; }
    empty.style.display = 'none';
    const mock = window.TeamCollab.getMock();
    const me = currentUser();
    const conv = convById(convId);
    if (!conv) { list.innerHTML = ''; empty.style.display = 'flex'; return; }
    var msgs = [];
    try {
      const apiMsgs = await window.TeamCollab.api('/chat/' + convId);
      msgs = (apiMsgs || []).map(function (m) { return { id: String(m.id), convId: String(m.conversationId), userId: String(m.senderId), text: m.message, at: m.createdAt }; });
    } catch (_) {
      msgs = mock.chatMessages.filter(function (m) { return String(m.convId) === String(convId); });
    }
    if (conv && conv.type === 'DM' && me) {
      var peer = dmPeerUser(conv, me);
      if (peer && peer.email) {
        var meE = (me.email || '').toLowerCase();
        var pE = (peer.email || '').toLowerCase();
        msgs = msgs.filter(function (m) {
          if (!m.senderEmail || !m.receiverEmail) return true;
          var s = (m.senderEmail || '').toLowerCase();
          var r = (m.receiverEmail || '').toLowerCase();
          return (s === meE && r === pE) || (s === pE && r === meE);
        });
      }
    }
    msgs.sort(function (a, b) { return new Date(a.at) - new Date(b.at); });
    const rows = [];
    msgs.forEach(function (m) {
      const u = window.TeamCollab.userById(m.userId) || { name: 'User', avatar: '?' };
      const mine = me && m.userId === me.id;
      rows.push('<div class="message-row ' + (mine ? 'mine' : '') + '"><div class="avatar avatar-sm">' + u.avatar + '</div><div><small>' + escapeHtml(u.name) + '</small><p class="bubble ' + (conv.type === 'HELP' ? 'urgent' : '') + '">' + escapeHtml(m.text) + '</p><small>' + new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + (mine ? ' \u2713\u2713' : '') + '</small></div></div>');
    });
    list.innerHTML = '<div class="date-pill">Today</div>' + rows.join('');
    list.scrollTop = list.scrollHeight;
    var headerLabel = conversationDisplayLabel(conv);
    document.getElementById('chat-title').textContent = headerLabel;
    document.getElementById('chat-subtitle').textContent = conv.type === 'GROUP' ? ((conv.memberIds || []).length + ' members') : (conv.type === 'HELP' ? 'URGENT CHANNEL' : 'Direct message');
    document.getElementById('chat-input').placeholder = conv.type === 'GROUP' ? 'Message Sprint Team...' : (conv.type === 'HELP' ? 'Describe your urgent issue...' : ('Message ' + headerLabel + '...'));
  }
  async function sendMessage(convId, text) {
    const t = String(text || '').trim(); 
    if (!t) return;
    const mock = window.TeamCollab.getMock();
    const me = currentUser(); const conv = convById(convId); if (!conv || !me) return;
    const value = conv.type === 'HELP' ? '[URGENT] ' + t : t;
    var entry = {
      id: 'cm-' + Date.now(),
      convId: convId,
      userId: me.id,
      text: value,
      at: new Date().toISOString(),
    };
    if (conv.type === 'DM') {
      var peer = dmPeerUser(conv, me);
      if (peer && peer.email && me.email) {
        entry.senderEmail = me.email;
        entry.receiverEmail = peer.email;
      }
    }
    await window.TeamCollab.api('/chat/send', {
      method: 'POST',
      body: JSON.stringify({ conversationId: Number(convId), message: value }),
    });
    await window.TeamCollab.refresh();
    conv.lastMessage = value; conv.lastAt = new Date().toISOString();
    if (conv.type === 'HELP') {
      const pm = mock.users.find(function (u) { return u.role === 'manager' || u.role === 'admin'; });
      if (pm && window.TeamCollabNotifications) window.TeamCollabNotifications.addNotification('new_message', String.fromCodePoint(0x1f198) + ' Urgent help message received', pm.id, null);
    }
    await renderMessages(convId);
  }
  function selectConversation(id) { activeConv = id; renderConversations(document.getElementById('conv-search').value); renderMessages(id); }
  function initChatPage() {
    window.TeamCollab.ensureDmThreads();
    const input = document.getElementById('chat-input'); const send = document.getElementById('chat-send');
    renderConversations('');
    selectConversation(window.TeamCollab.getMock().conversations[0]?.id || null);
    document.getElementById('conv-search').addEventListener('input', function (e) { renderConversations(e.target.value); });
    async function doSend() { await sendMessage(activeConv, input.value); input.value = ''; input.style.height = '40px'; }
    send.addEventListener('click', doSend);
    input.addEventListener('input', function () {
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        doSend();
      }
    });
    const emojiBtn = document.getElementById('emoji-btn');
    const picker = document.getElementById('emoji-grid');
    EMOJI_PICKER_CHARS.forEach(function (ch) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = ch;
      b.addEventListener('click', function () {
        input.value += ch;
        picker.classList.remove('open');
        input.focus();
      });
      picker.appendChild(b);
    });
    emojiBtn.addEventListener('click', function () { picker.classList.toggle('open'); });
  }

  window.TeamCollabChat = {
    initChatPage: initChatPage,
  };
})();
