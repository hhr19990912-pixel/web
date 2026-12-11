const clips = [
  { name: '先用一个问题验证方向', from: 134, to: 206, lines: ['先写下一个问题', '找一个真正遇到它的人', '请对方做一遍原来的操作'] },
  { name: '用一张流程图画出关键步骤', from: 398, to: 483, lines: ['画出现在的流程', '找出最费时间的那一步', '把第一版限制在这一步'] },
  { name: '做完以后用回访验收', from: 725, to: 804, lines: ['让试用者自己走一遍', '记录卡住的位置', '隔一天再问是否愿意使用'] }
];
const covers = {
  violet: { background: '#ded5ff', ink: '#332366', highlight: '#7861e5' },
  mint: { background: '#c7ede5', ink: '#163f35', highlight: '#2d8c72' },
  peach: { background: '#ffdfd3', ink: '#6b2e27', highlight: '#b94e39' }
};
const recordingLength = 1100;
const duration = 12;
const elements = Object.fromEntries([
  'frame', 'time', 'seek', 'cover', 'approve', 'segments', 'timeline', 'clip-count',
  'play', 'caption', 'schedule', 'download', 'schedule-state', 'schedule-form', 'when'
].map(id => [id, document.getElementById(id)]));
const editor = document.querySelector('.editor');
const ctx = elements.frame.getContext('2d');
let currentClip = 0;
let seconds = 0;
let startedAt = 0;
let animationFrame = 0;
let queued = null;

function timecode(value) {
  const minutes = String(Math.floor(value / 60)).padStart(2, '0');
  const remainder = String(Math.floor(value % 60)).padStart(2, '0');
  return minutes + ':' + remainder;
}

function drawFrame() {
  const { background, ink, highlight } = covers[elements.cover.value];
  const { width, height } = elements.frame;
  const clip = clips[currentClip];
  const subtitle = clip.lines[Math.min(clip.lines.length - 1, Math.floor(seconds / 4))];

  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = highlight + '45';
  ctx.lineWidth = 1;
  for (let y = 104; y <= 446; y += 24) {
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(width - 24, y);
    ctx.stroke();
  }
  for (let x = 24; x <= width - 24; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 104);
    ctx.lineTo(x, 446);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(180, 274);
  ctx.rotate(-Math.PI / 5 + seconds * .025);
  ctx.lineWidth = 3;
  ctx.strokeStyle = highlight;
  for (const radius of [47, 66, 85, 104]) {
    ctx.beginPath();
    if (elements.cover.value === 'mint') {
      ctx.rect(-radius, -radius, radius * 2, radius * 2);
    } else {
      const ratio = elements.cover.value === 'peach' ? 1 : .64;
      ctx.ellipse(0, 0, radius * 1.24, radius * ratio, 0, 0, Math.PI * 2);
    }
    ctx.stroke();
  }
  ctx.fillStyle = highlight;
  ctx.beginPath();
  ctx.arc(94, 2, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = ink;
  ctx.textAlign = 'left';
  ctx.font = '600 19px system-ui';
  ctx.fillText('从问题到原型', 24, 51);
  ctx.textAlign = 'right';
  ctx.font = '15px monospace';
  ctx.fillText('CLIP / 0' + (currentClip + 1), width - 24, 50);
  ctx.fillRect(24, 466, width - 48, 76);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(subtitle, width / 2, 512, width - 72);
  ctx.fillStyle = ink;
  ctx.font = '16px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(timecode(clip.from) + ' — ' + timecode(clip.to), 24, 580);
  ctx.fillStyle = highlight + '4d';
  ctx.fillRect(24, 606, width - 48, 4);
  ctx.fillStyle = highlight;
  ctx.fillRect(24, 606, (width - 48) * seconds / duration, 4);

  elements.time.textContent = timecode(seconds) + ' / ' + timecode(duration);
  elements.seek.value = seconds;
}

function stopPlayback() {
  cancelAnimationFrame(animationFrame);
  animationFrame = 0;
  elements.play.textContent = seconds === duration ? '重播样片' : '播放样片';
}

function tick(now) {
  seconds = Math.min(duration, (now - startedAt) / 1000);
  drawFrame();
  if (seconds < duration) {
    animationFrame = requestAnimationFrame(tick);
  } else {
    stopPlayback();
  }
}

function showStatus(text, state = 'pending') {
  elements['schedule-state'].textContent = text;
  elements['schedule-state'].dataset.state = state;
}

function pointToReview() {
  if (editor.dataset.next !== 'play') return;
  editor.dataset.next = 'approve';
  showStatus('选好封面，点「确认样片和封面」。');
}

function resetApproval() {
  queued = null;
  elements.approve.disabled = false;
  elements.approve.textContent = '确认样片和封面';
  elements.schedule.disabled = true;
  elements.download.disabled = true;
  editor.dataset.next = 'play';
  showStatus('先播放样片，选好封面再确认。');
}

function selectClip(index) {
  if (index === currentClip) return;
  currentClip = index;
  seconds = 0;
  stopPlayback();
  resetApproval();
  updateSelection();
}

function updateSelection() {
  for (const container of [elements.segments, elements.timeline]) {
    [...container.children].forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === currentClip));
    });
  }
  const clip = clips[currentClip];
  elements.caption.textContent = clip.name + ' · 12 秒字幕样片';
  elements.frame.setAttribute('aria-label', clip.lines.join('。'));
  drawFrame();
}

clips.forEach((clip, index) => {
  const sequence = String(index + 1).padStart(2, '0');
  const segment = document.createElement('button');
  segment.className = 'segment';
  segment.type = 'button';
  const number = document.createElement('span');
  number.className = 'number';
  number.textContent = sequence;
  const title = document.createElement('strong');
  title.textContent = clip.name;
  const stamp = document.createElement('small');
  stamp.textContent = timecode(clip.from) + ' – ' + timecode(clip.to);
  segment.append(number, title, stamp);
  segment.addEventListener('click', () => selectClip(index));
  elements.segments.append(segment);

  const marker = document.createElement('button');
  marker.type = 'button';
  marker.className = 'timeline-clip';
  marker.textContent = sequence;
  marker.setAttribute('aria-label', clip.name + '，' + stamp.textContent);
  marker.style.setProperty('--offset', (clip.from / recordingLength * 100) + '%');
  marker.style.setProperty('--length', ((clip.to - clip.from) / recordingLength * 100) + '%');
  marker.addEventListener('click', () => selectClip(index));
  elements.timeline.append(marker);
});
elements['clip-count'].textContent = clips.length + ' 段';

elements.play.addEventListener('click', () => {
  if (animationFrame) {
    stopPlayback();
    return;
  }
  if (seconds === duration) seconds = 0;
  startedAt = performance.now() - seconds * 1000;
  elements.play.textContent = '暂停样片';
  pointToReview();
  animationFrame = requestAnimationFrame(tick);
});
elements.seek.addEventListener('input', () => {
  seconds = Number(elements.seek.value);
  stopPlayback();
  drawFrame();
  pointToReview();
});
elements.cover.addEventListener('change', () => {
  const playbackStarted = editor.dataset.next !== 'play';
  resetApproval();
  if (playbackStarted) pointToReview();
  drawFrame();
});
elements.approve.addEventListener('click', () => {
  elements.approve.disabled = true;
  elements.approve.textContent = '样片和封面已确认';
  elements.schedule.disabled = false;
  editor.dataset.next = 'schedule';
  showStatus('检查日期和时间，然后点「确认模拟排期」。', 'ready');
});

const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
elements.when.value = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
elements.when.addEventListener('input', () => {
  if (!queued && elements['schedule-state'].dataset.state !== 'error') return;
  queued = null;
  elements.download.disabled = true;
  editor.dataset.next = 'schedule';
  showStatus('发布时间已修改，请确认模拟排期。');
});
elements['schedule-form'].addEventListener('submit', event => {
  event.preventDefault();
  if (elements.schedule.disabled) return;
  const when = new Date(elements.when.value);
  if (!Number.isFinite(when.getTime()) || when.getTime() <= Date.now()) {
    editor.dataset.next = 'schedule';
    showStatus('请选择未来的时间。', 'error');
    return;
  }
  const clip = clips[currentClip];
  queued = {
    标题: clip.name,
    片段开始: timecode(clip.from),
    片段结束: timecode(clip.to),
    封面: elements.cover.selectedOptions[0].text,
    排期: elements.when.value,
    状态: '演示排期'
  };
  elements.download.disabled = false;
  editor.dataset.next = 'download';
  showStatus('模拟排期已记录：' + queued.排期.replace('T', ' '), 'ready');
});
elements.download.addEventListener('click', () => {
  if (!queued) return;
  const file = new Blob([JSON.stringify(queued, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = '全自动剪辑工作台-演示排期.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
updateSelection();
