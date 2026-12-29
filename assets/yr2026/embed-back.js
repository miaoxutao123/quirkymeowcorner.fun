/* Warm-glass "← 返回怪猫角落" navigation shown ONLY when an embed is opened standalone (top-level tab).
   Supports two non-overlapping modes:
   - body[data-back="bar"]: slim 44px Duet v4 top bar pushed cleanly above flex layouts (voice-lab, h3-reels, map, canon)
   - default floating pill (optional body[data-back-pos="bl|tr|tl"]): crisp floating glass pill for full-bleed 3D/video views */
(function () {
  'use strict';
  try {
    if (window.self !== window.top) return; // inside iframe: parent embed-shell bar already provides controls
  } catch (e) {
    return;
  }
  if (document.getElementById('qmBackPill') || document.getElementById('qmBackBar')) return;

  document.documentElement.classList.add('qm-standalone');

  var params = new URLSearchParams(location.search);
  var from = params.get('from');
  if (!from || from.charAt(0) !== '/' || from.indexOf('//') === 0) from = '/';

  function wireBack(a) {
    a.href = from;
    a.addEventListener('click', function (e) {
      if (from === '/' && document.referrer && document.referrer.indexOf(location.origin) === 0) {
        e.preventDefault();
        history.back();
      }
    });
  }

  var mode = (document.body && document.body.dataset.back) || 'pill';
  var style = document.createElement('style');

  if (mode === 'bar') {
    style.textContent =
      '#qmBackBar{flex-shrink:0;display:flex;align-items:center;justify-content:space-between;gap:12px;' +
      'padding:9px 16px;margin:-14px -16px 2px;border-bottom:1px solid var(--line,rgba(255,220,190,.22));' +
      'background:color-mix(in srgb,var(--surf,#271c16) 86%,transparent);backdrop-filter:blur(14px);' +
      'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;z-index:9999;}' +
      'body.qm-bar-flush #qmBackBar{margin:0;}' +
      '#qmBackBar a{display:inline-flex;align-items:center;gap:6px;padding:6px 13px;border-radius:999px;' +
      'text-decoration:none;font:600 12.5px/1 inherit;color:#fff;' +
      'background:linear-gradient(135deg,#ff5f6d,#ff8a00);box-shadow:0 6px 16px -6px rgba(255,95,109,.65);' +
      'transition:transform .2s cubic-bezier(.34,1.56,.64,1);}' +
      '#qmBackBar a:hover{transform:translateY(-1px);}' +
      '#qmBackBar span{font-size:12px;color:var(--ink2,#d8bba8);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}';
    document.head.appendChild(style);

    var bar = document.createElement('div');
    bar.id = 'qmBackBar';
    var a = document.createElement('a');
    a.textContent = '← 返回怪猫角落';
    wireBack(a);
    var title = document.createElement('span');
    title.textContent = document.title || '怪猫角落 · 交互展柜';
    bar.appendChild(a);
    bar.appendChild(title);
    document.body.insertBefore(bar, document.body.firstChild);
  } else {
    var pos = (document.body && document.body.dataset.backPos) || 'tl';
    var posCss = pos === 'bl'
      ? 'bottom:16px;left:16px;'
      : pos === 'tr'
        ? 'top:14px;right:14px;'
        : pos === 'tc'
          ? 'top:14px;left:50%;transform:translateX(-50%);'
          : 'top:14px;left:14px;';
    var hoverTransform = pos === 'tc' ? 'translateX(-50%) translateY(-2px)' : 'translateY(-2px)';
    style.textContent =
      '#qmBackPill{position:fixed;' + posCss + 'z-index:99999;display:inline-flex;align-items:center;gap:6px;' +
      'padding:8px 15px;border-radius:999px;text-decoration:none;font:600 13px/1 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;' +
      'color:#fff3e8;background:rgba(32,22,17,.80);border:1px solid rgba(255,220,190,.30);' +
      'backdrop-filter:blur(16px) saturate(180%);-webkit-backdrop-filter:blur(16px) saturate(180%);' +
      'box-shadow:0 10px 26px -10px rgba(0,0,0,.6);transition:transform .22s cubic-bezier(.34,1.56,.64,1),background .2s;}' +
      '#qmBackPill:hover{transform:' + hoverTransform + ';background:rgba(232,76,40,.92);border-color:rgba(255,220,190,.55);}';
    document.head.appendChild(style);

    var pill = document.createElement('a');
    pill.id = 'qmBackPill';
    pill.textContent = '← 返回怪猫角落';
    wireBack(pill);
    document.body.appendChild(pill);
  }
})();
