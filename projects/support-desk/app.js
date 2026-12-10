const orders = [
  {
    id: 'SH-1042', buyer: '林小满', product: '折叠露营椅', subject: '包裹什么时候到？', status: 'open',
    orderStatus: '运输中 · 已到杭州转运中心', policy: '物流查询', knowledge: '优先引用最近一条扫描记录。没有承运商承诺时，说明物流进度。',
    question: '你好，露营椅发出两天了，周末前能送到吗？',
    draft: '你好，我查到订单 SH-1042 已到杭州转运中心，目前还在运输中。物流暂未给出确切送达时间，你可以在订单页查看最新进度。'
  },
  {
    id: 'SH-1056', buyer: '陈予禾', product: '通勤保温杯', subject: '想换一个颜色', status: 'open',
    orderStatus: '昨日下午签收', policy: '换货申请', knowledge: '示例规则：签收后 7 天内，商品未使用且配件齐全，可以提交换货申请。新款库存需确认。',
    question: '我收到杯子了，还没用，可以换成灰蓝色吗？',
    draft: '你好，这个订单昨天签收。如果杯子未使用、配件齐全，可以在订单页提交换货申请，备注希望换成灰蓝色。客服会先帮你确认库存。'
  },
  {
    id: 'SH-1061', buyer: '许柚', product: '桌面台灯', subject: '收到商品时灯罩破损', status: 'open',
    orderStatus: '已签收 · 破损待核实', policy: '运输破损', knowledge: '先收集包装、标签和破损处照片，再交售后专员复核，补发或退款以核实结果为准。',
    question: '拆箱的时候发现灯罩有条裂痕，能帮我处理一下吗？',
    draft: '你好，方便发一下外包装、快递标签和破损处的照片吗？资料齐全后，售后专员会尽快核实并跟你确认处理方式。'
  },
  {
    id: 'SH-1070', buyer: '周秋白', product: '收纳篮', subject: '退款进度查询', status: 'resolved',
    orderStatus: '已按原渠道退回', policy: '退款追踪', knowledge: '订单页可核对退款状态，到账时间以原支付渠道为准。',
    question: '请问退款处理完了吗？',
    prior: '你好，退款已按原支付渠道退回。可以在订单页核对退款状态。', draft: '你好，退款已按原支付渠道退回。可以在订单页核对退款状态。'
  }
];

const labels = { open: '待跟进', handoff: '已转人工', resolved: '已结单' };
const ui = Object.fromEntries([
  'search', 'filter', 'count', 'tickets', 'conversation-heading', 'messages', 'composer',
  'reply', 'draft', 'send', 'activity', 'context-body', 'workflow', 'handoff', 'resolve'
].map(id => [id, document.getElementById(id)]));
const key = 'hehaoran-support-desk-v1';
const drafts = new Map();
const history = loadHistory();
let activeId = orders[0].id;

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return Object.fromEntries(orders.map(order => {
      const previous = saved?.[order.id];
      const status = Object.hasOwn(labels, previous?.status) ? previous.status : order.status;
      const replies = Array.isArray(previous?.replies)
        ? previous.replies.filter(reply => typeof reply === 'string' && reply.length <= 500)
        : [];
      return [order.id, { status, replies }];
    }));
  } catch {
    return Object.fromEntries(orders.map(order => [order.id, { status: order.status, replies: [] }]));
  }
}

function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(history));
    return true;
  } catch {
    return false;
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

function statusText(message, saved = true) {
  ui.activity.textContent = message + (saved ? '' : ' 浏览器未能保存，操作仅在本次打开时有效。');
}

function filteredOrders() {
  const search = ui.search.value.trim().toLowerCase();
  return orders.filter(order => (!ui.filter.value || history[order.id].status === ui.filter.value)
    && [order.id, order.buyer, order.product, order.subject].join(' ').toLowerCase().includes(search));
}

function renderQueue(shown) {
  ui.count.textContent = shown.length + ' 单';
  ui.tickets.innerHTML = shown.map(order => `
    <button type="button" class="ticket" data-ticket="${order.id}" aria-pressed="${order.id === activeId}">
      <span class="avatar" aria-hidden="true">${order.buyer[0]}</span>
      <span><strong>${order.subject}</strong><small>${order.buyer} · ${order.product}</small><small>${labels[history[order.id].status]}</small></span>
    </button>`
  ).join('') || '<p class="empty">没有匹配的工单。</p>';
}

function bubble(text, name, isReply) {
  return `<div class="message${isReply ? ' reply' : ''}"><small>${name}</small><p>${escapeHtml(text)}</p></div>`;
}

function renderOrder(order) {
  const record = history[order.id];
  ui['conversation-heading'].innerHTML = `<div><h2>${order.buyer}</h2><p class="subtext">${order.subject}</p></div><span class="flag ${record.status}">${labels[record.status]}</span>`;
  const initial = order.prior ? [order.prior] : [];
  ui.messages.innerHTML = bubble(order.question, order.buyer, false) +
    initial.concat(record.replies).map(reply => bubble(reply, '客服 · 模拟消息', true)).join('');
  ui.messages.scrollTop = ui.messages.scrollHeight;

  ui.composer.hidden = false;
  ui.reply.value = drafts.get(order.id) || '';
  ui.reply.disabled = record.status === 'resolved';
  ui.draft.disabled = record.status === 'resolved';
  updateSend();

  ui['context-body'].innerHTML = `
    <dl class="order"><div><dt>订单编号</dt><dd>${order.id}</dd></div><div><dt>商品</dt><dd>${order.product}</dd></div><div><dt>订单状态</dt><dd>${order.orderStatus}</dd></div></dl>
    <details class="document" open><summary>${order.policy}</summary><p>${order.knowledge}</p></details>`;
  ui.workflow.hidden = false;
  ui.handoff.disabled = record.status !== 'open';
  ui.resolve.textContent = record.status === 'resolved' ? '重新打开' : '标记结单';
}

function updateSend() {
  ui.send.disabled = ui.reply.disabled || !ui.reply.value.trim();
}

function render() {
  const shown = filteredOrders();
  if (!shown.some(order => order.id === activeId)) activeId = shown[0]?.id;
  renderQueue(shown);
  const order = orders.find(item => item.id === activeId);
  if (order) {
    renderOrder(order);
    return;
  }
  ui['conversation-heading'].innerHTML = '<h2>当前会话</h2>';
  ui.messages.innerHTML = '<p class="empty">调整筛选条件后，选一张工单继续。</p>';
  ui.composer.hidden = true;
  ui['context-body'].textContent = '';
  ui.workflow.hidden = true;
}

function handleFilter() {
  statusText('');
  render();
}

function changeStatus(status) {
  const id = activeId;
  if (!id) return;
  history[id].status = status;
  const saved = persist();
  render();
  statusText(id + ' · ' + labels[status] + '。', saved);
  if (activeId !== id) ui.filter.focus();
}

ui.search.addEventListener('input', handleFilter);
ui.filter.addEventListener('change', handleFilter);
ui.tickets.addEventListener('click', event => {
  const button = event.target.closest('[data-ticket]');
  if (!button) return;
  activeId = button.dataset.ticket;
  statusText('');
  render();
  ui.tickets.querySelector('[aria-pressed="true"]').focus();
});
ui.reply.addEventListener('input', () => {
  drafts.set(activeId, ui.reply.value);
  updateSend();
});
ui.draft.addEventListener('click', () => {
  const order = orders.find(item => item.id === activeId);
  if (!order || history[order.id].status === 'resolved') return;
  if (ui.reply.value.trim()) {
    statusText('输入框已有草稿，清空后可以重新起草。');
    ui.reply.focus();
    return;
  }
  ui.reply.value = order.draft;
  drafts.set(activeId, order.draft);
  updateSend();
  statusText('草稿已填入，可编辑后模拟发送。');
  ui.reply.focus();
});
ui.composer.addEventListener('submit', event => {
  event.preventDefault();
  const reply = ui.reply.value.trim();
  if (!activeId || !reply || history[activeId].status === 'resolved') return;
  history[activeId].replies.push(reply);
  drafts.delete(activeId);
  const saved = persist();
  render();
  statusText('模拟消息已加入当前会话。', saved);
  ui.reply.focus();
});
ui.handoff.addEventListener('click', () => changeStatus('handoff'));
ui.resolve.addEventListener('click', () => {
  if (activeId) changeStatus(history[activeId].status === 'resolved' ? 'open' : 'resolved');
});
render();
