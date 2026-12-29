/* Unified Duet v4 Video Player Controller (supports smooth Range seeking, drag scrub, speed, mute, fullscreen) */
window.initDuetPlayer = function initDuetPlayer(opts) {
  'use strict';
  var root = typeof opts.root === 'string' ? document.querySelector(opts.root) : opts.root;
  var video = typeof opts.video === 'string' ? document.querySelector(opts.video) : opts.video;
  if (!root || !video) return null;

  video.removeAttribute('controls');
  root.classList.add('vp-root');

  var bigPlay = document.createElement('button');
  bigPlay.type = 'button';
  bigPlay.className = 'vp-bigplay';
  bigPlay.setAttribute('aria-label', '播放');
  bigPlay.textContent = '▶';

  var deck = document.createElement('div');
  deck.className = 'vp-deck';
  deck.innerHTML =
    '<div class="vp-scrub" role="slider" aria-label="播放进度" tabindex="0">' +
      '<div class="vp-track"><div class="vp-buf"></div><div class="vp-fill"></div></div>' +
      '<div class="vp-thumb"></div>' +
    '</div>' +
    '<div class="vp-row">' +
      '<button type="button" class="vp-btn primary" data-act="play" aria-label="播放或暂停">▶</button>' +
      '<span class="vp-time"><span data-t="cur">0:00</span> / <span data-t="dur">0:00</span></span>' +
      '<span class="vp-label" data-t="label"></span>' +
      '<div class="vp-right">' +
        '<button type="button" class="vp-btn" data-act="rate" title="切换倍速">1×</button>' +
        '<button type="button" class="vp-btn" data-act="mute" aria-label="静音或取消静音">🔊</button>' +
        '<button type="button" class="vp-btn" data-act="fs" aria-label="全屏">⛶</button>' +
      '</div>' +
    '</div>';

  root.appendChild(bigPlay);
  root.appendChild(deck);

  var scrub = deck.querySelector('.vp-scrub');
  var bufEl = deck.querySelector('.vp-buf');
  var fillEl = deck.querySelector('.vp-fill');
  var thumbEl = deck.querySelector('.vp-thumb');
  var btnPlay = deck.querySelector('[data-act="play"]');
  var btnRate = deck.querySelector('[data-act="rate"]');
  var btnMute = deck.querySelector('[data-act="mute"]');
  var btnFs = deck.querySelector('[data-act="fs"]');
  var tCur = deck.querySelector('[data-t="cur"]');
  var tDur = deck.querySelector('[data-t="dur"]');
  var tLabel = deck.querySelector('[data-t="label"]');

  if (opts.label) tLabel.textContent = opts.label;
  if (opts.extraButtons && Array.isArray(opts.extraButtons)) {
    var right = deck.querySelector('.vp-right');
    opts.extraButtons.forEach(function (el) { right.insertBefore(el, btnRate); });
  }

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) return '0:00';
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function togglePlay() {
    if (video.paused || video.ended) {
      video.play().catch(function () {});
    } else {
      video.pause();
    }
  }

  function syncPlayState() {
    var playing = !video.paused && !video.ended;
    root.classList.toggle('is-playing', playing);
    btnPlay.textContent = playing ? '❚❚' : '▶';
    bigPlay.textContent = playing ? '❚❚' : '▶';
  }

  function syncMute() {
    btnMute.textContent = (video.muted || video.volume === 0) ? '🔇' : '🔊';
  }

  function syncProgress() {
    var d = video.duration || 0;
    var c = video.currentTime || 0;
    tCur.textContent = fmt(c);
    tDur.textContent = fmt(d);
    var pct = d > 0 ? Math.max(0, Math.min(100, (c / d) * 100)) : 0;
    fillEl.style.width = pct + '%';
    thumbEl.style.left = pct + '%';
    if (d > 0 && video.buffered && video.buffered.length) {
      var bEnd = video.buffered.end(video.buffered.length - 1);
      bufEl.style.width = Math.min(100, (bEnd / d) * 100) + '%';
    }
  }

  // Smooth click + drag seeking
  var dragging = false;
  function seekAt(clientX) {
    var d = video.duration;
    if (!isFinite(d) || d <= 0) return;
    var r = scrub.getBoundingClientRect();
    var ratio = Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width)));
    video.currentTime = ratio * d;
    syncProgress();
    if (opts.onSeek) opts.onSeek(video.currentTime);
  }

  scrub.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    dragging = true;
    scrub.classList.add('dragging');
    try { scrub.setPointerCapture(e.pointerId); } catch (_) {}
    seekAt(e.clientX);
  });
  scrub.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    seekAt(e.clientX);
  });
  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    scrub.classList.remove('dragging');
    try { scrub.releasePointerCapture(e.pointerId); } catch (_) {}
  }
  scrub.addEventListener('pointerup', endDrag);
  scrub.addEventListener('pointercancel', endDrag);

  btnPlay.addEventListener('click', togglePlay);
  bigPlay.addEventListener('click', togglePlay);
  if (!opts.disableStageClick) {
    video.addEventListener('click', togglePlay);
  }

  var rates = [0.5, 1, 1.25, 1.5];
  var rIdx = 1;
  btnRate.addEventListener('click', function () {
    rIdx = (rIdx + 1) % rates.length;
    video.playbackRate = rates[rIdx];
    btnRate.textContent = rates[rIdx] + '×';
  });

  btnMute.addEventListener('click', function () {
    video.muted = !video.muted;
    syncMute();
  });

  function getParentShell() {
    try {
      if (window.self !== window.top && window.frameElement) {
        return window.frameElement.closest('.embed-shell');
      }
    } catch (_) {}
    return null;
  }

  function syncFsLabel() {
    var parentFs = false;
    try {
      if (window.self !== window.top && window.parent && window.parent.document) {
        parentFs = !!window.parent.document.fullscreenElement;
      }
    } catch (_) {}
    var active = !!document.fullscreenElement || parentFs;
    btnFs.textContent = active ? '退出' : '⛶';
    btnFs.setAttribute('aria-label', active ? '退出全屏' : '全屏');
  }

  btnFs.addEventListener('click', function () {
    var parentShell = getParentShell();
    if (parentShell && window.parent && window.parent.document) {
      var pDoc = window.parent.document;
      if (!pDoc.fullscreenElement) {
        if (parentShell.requestFullscreen) parentShell.requestFullscreen().catch(function () {});
      } else if (pDoc.exitFullscreen) {
        pDoc.exitFullscreen().catch(function () {});
      }
      return;
    }
    var target = opts.fsTarget || document.documentElement || root;
    if (!document.fullscreenElement) {
      if (target.requestFullscreen) target.requestFullscreen().catch(function () {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    }
  });

  document.addEventListener('fullscreenchange', syncFsLabel);
  try {
    if (window.self !== window.top && window.parent && window.parent.document) {
      window.parent.document.addEventListener('fullscreenchange', syncFsLabel);
    }
  } catch (_) {}
  syncFsLabel();

  // Auto-hide controls after 2.4s idle while playing
  var idleTimer = 0;
  function bumpIdle() {
    root.classList.remove('is-idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      if (!video.paused && !dragging) root.classList.add('is-idle');
    }, 2400);
  }
  root.addEventListener('pointermove', bumpIdle);
  root.addEventListener('pointerdown', bumpIdle);
  deck.addEventListener('pointerenter', function () { clearTimeout(idleTimer); root.classList.remove('is-idle'); });

  window.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); bumpIdle(); }
    else if (e.key === 'ArrowRight') { video.currentTime = Math.min(video.duration || 0, video.currentTime + 5); syncProgress(); bumpIdle(); }
    else if (e.key === 'ArrowLeft') { video.currentTime = Math.max(0, video.currentTime - 5); syncProgress(); bumpIdle(); }
    else if (e.key === 'm' || e.key === 'M') { video.muted = !video.muted; syncMute(); bumpIdle(); }
  });

  ['play', 'pause', 'ended'].forEach(function (ev) { video.addEventListener(ev, syncPlayState); });
  ['timeupdate', 'loadedmetadata', 'durationchange', 'progress', 'seeked'].forEach(function (ev) {
    video.addEventListener(ev, syncProgress);
  });
  video.addEventListener('volumechange', syncMute);

  syncPlayState();
  syncMute();
  syncProgress();

  return {
    setLabel: function (s) { tLabel.textContent = s || ''; },
    sync: function () { syncPlayState(); syncProgress(); syncMute(); },
    togglePlay: togglePlay,
  };
};
