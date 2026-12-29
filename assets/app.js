/* 怪猫角落 · 交互层
   原则：JS 只做增强，不做承载。关掉 JS，内容、导航与内嵌演示必须照常可用。 */
(function () {
  'use strict';

  var root = document.documentElement;

  /* ---- 1. 明暗主题 ---- */
  var btn = document.getElementById('themeBtn');
  function current() {
    var set = root.getAttribute('data-theme');
    if (set) return set;
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function apply(mode) {
    root.setAttribute('data-theme', mode);
    try { localStorage.setItem('theme', mode); } catch (e) {}
    if (btn) btn.setAttribute('aria-pressed', mode === 'dark' ? 'true' : 'false');
  }
  if (btn) {
    btn.setAttribute('aria-pressed', current() === 'dark' ? 'true' : 'false');
    btn.addEventListener('click', function () {
      apply(current() === 'dark' ? 'light' : 'dark');
    });
  }

  /* ---- 2. 滚动进场 ---- */
  root.classList.add('js');

  var reveals = document.querySelectorAll('[data-reveal]');
  if (reveals.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '120px 0px', threshold: 0 });
    reveals.forEach(function (el) { io.observe(el); });

    setTimeout(function () {
      reveals.forEach(function (el) { el.classList.add('in'); });
    }, 1200);
  } else {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---- 3. 代码块复制 ---- */
  document.querySelectorAll('.prose pre').forEach(function (pre) {
    var wrap = document.createElement('div');
    wrap.className = 'pre-wrap';
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);

    var b = document.createElement('button');
    b.className = 'copy-btn';
    b.type = 'button';
    b.textContent = '复制';
    b.addEventListener('click', function () {
      var code = pre.querySelector('code');
      var text = code ? code.innerText : pre.innerText;
      navigator.clipboard.writeText(text).then(function () {
        b.textContent = '已复制';
        b.classList.add('done');
        setTimeout(function () {
          b.textContent = '复制';
          b.classList.remove('done');
        }, 1600);
      }).catch(function () { b.textContent = '复制失败'; });
    });
    wrap.appendChild(b);
  });

  /* ---- 4. 日历格悬停气泡 ---- */
  var tip = document.createElement('div');
  tip.className = 'cal-tip';
  tip.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tip);

  var calCells = document.querySelectorAll('.cal .cell[data-info]');
  calCells.forEach(function (c) {
    c.addEventListener('mouseenter', function () {
      var info = c.getAttribute('data-info');
      if (!info) return;
      tip.innerHTML = info;
      tip.classList.add('show');
    });
    c.addEventListener('mousemove', function (e) {
      var pad = 12;
      var r = tip.getBoundingClientRect();
      var x = e.clientX + pad;
      var y = e.clientY - r.height - pad;
      if (x + r.width > innerWidth - 8) x = e.clientX - r.width - pad;
      if (y < 8) y = e.clientY + pad;
      tip.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    });
    c.addEventListener('mouseleave', function () {
      tip.classList.remove('show');
    });
  });

  /* ---- 5. 栏目页筛选 ---- */
  var filterBar = document.getElementById('filterBar');
  if (filterBar) {
    var cards = [].slice.call(document.querySelectorAll('[data-tags]'));
    filterBar.addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (!chip) return;
      var tag = chip.getAttribute('data-tag');
      filterBar.querySelectorAll('.chip').forEach(function (c) {
        c.classList.toggle('on', c === chip);
      });
      cards.forEach(function (card) {
        var tags = (card.getAttribute('data-tags') || '').split('|');
        var show = !tag || tag === '*' || tags.indexOf(tag) !== -1;
        card.classList.toggle('hide', !show);
      });
      var visible = cards.filter(function (c) { return !c.classList.contains('hide'); }).length;
      var empty = document.getElementById('filterEmpty');
      if (empty) empty.classList.toggle('show', visible === 0);
    });
  }

  /* ---- 6. 交互展柜增强（液态玻璃标题栏 + 页内全屏/退出 + 3D 场景按需点击启动） ---- */
  function classifyEmbed(src) {
    if (/jiangnan-3d|suzhou-garden|clawd-island/.test(src)) {
      return {
        kind: 'WebGL 3D',
        clickLoad: true,
        hint: '含实时 3D 场景与着色器，点击后载入交互（可拖动视角、键鼠漫游，支持页内全屏或新标签打开）。'
      };
    }
    if (/shanxi-dioramas/.test(src)) return { kind: '3D 古建展馆', clickLoad: false };
    if (/queyikuai|pelican|particle-garden/.test(src)) return { kind: '可玩作品', clickLoad: false };
    if (/voice-lab/.test(src)) return { kind: '音频实验室', clickLoad: false };
    if (/shenjiji-canon/.test(src)) return { kind: '互动档案', clickLoad: false };
    if (/map\.html/.test(src)) return { kind: '交互图谱', clickLoad: false };
    if (/h3-reels|blender-ski|jiangnan\/|montage/.test(src)) return { kind: '视频放映', clickLoad: false };
    return { kind: '交互内嵌', clickLoad: false };
  }

  document.querySelectorAll('.prose iframe.slide-embed').forEach(function (frame) {
    var src = frame.getAttribute('src') || '';
    if (!src) return;
    var info = classifyEmbed(src);
    var title = frame.getAttribute('title') || '交互演示';
    var openHref = src + (src.indexOf('?') === -1 ? '?from=' : '&from=') + encodeURIComponent(location.pathname);

    var shell = document.createElement('div');
    shell.className = 'embed-shell';

    var bar = document.createElement('div');
    bar.className = 'embed-bar';
    bar.innerHTML =
      '<div class="embed-bar-l">' +
        '<span class="embed-dot" aria-hidden="true"></span>' +
        '<span class="embed-title"></span>' +
        '<span class="embed-kind"></span>' +
      '</div>' +
      '<div class="embed-actions">' +
        '<button class="embed-fs" type="button">全屏</button>' +
        '<a class="embed-open" target="_blank" rel="noopener">新标签打开 ↗</a>' +
      '</div>';
    bar.querySelector('.embed-title').textContent = title;
    bar.querySelector('.embed-kind').textContent = info.kind;
    bar.querySelector('.embed-open').setAttribute('href', openHref);

    var stage = document.createElement('div');
    stage.className = 'embed-stage';

    frame.parentNode.insertBefore(shell, frame);
    shell.appendChild(bar);
    shell.appendChild(stage);
    stage.appendChild(frame);

    var launchFn = null;

    // 较重的 WebGL 3D 场景采用按需点击载入，避免一页多个 WebGL 上下文抢占 GPU
    if (info.clickLoad) {
      var savedSrc = src;
      frame.removeAttribute('src');
      frame.setAttribute('data-src', savedSrc);

      var cover = document.createElement('div');
      cover.className = 'embed-cover';
      cover.innerHTML =
        '<div class="embed-cover-t"></div>' +
        '<div class="embed-cover-sub"></div>' +
        '<button class="embed-launch" type="button">载入 3D 交互体验</button>';
      cover.querySelector('.embed-cover-t').textContent = title;
      cover.querySelector('.embed-cover-sub').textContent = info.hint;
      launchFn = function () {
        if (!frame.getAttribute('src')) frame.setAttribute('src', savedSrc);
        if (cover.parentNode) cover.remove();
      };
      cover.querySelector('.embed-launch').addEventListener('click', launchFn);
      stage.appendChild(cover);
    }

    var fsBtn = bar.querySelector('.embed-fs');
    if (!shell.requestFullscreen) {
      fsBtn.style.display = 'none';
    } else {
      fsBtn.addEventListener('click', function () {
        if (document.fullscreenElement === shell) {
          if (document.exitFullscreen) document.exitFullscreen().catch(function () {});
        } else {
          if (launchFn) launchFn();
          shell.requestFullscreen().catch(function () {});
        }
      });
      document.addEventListener('fullscreenchange', function () {
        var active = document.fullscreenElement === shell;
        fsBtn.textContent = active ? '← 退出全屏' : '全屏';
        fsBtn.classList.toggle('is-fs', active);
      });
    }
  });

  /* ---- 7. 当前页高亮导航 ---- */
  var path = location.pathname.replace(/\/index\.html$/, '/');
  document.querySelectorAll('.nav a').forEach(function (a) {
    var href = a.getAttribute('href');
    if (href && href !== '/' && path.indexOf(href) === 0) a.classList.add('on');
  });
})();
