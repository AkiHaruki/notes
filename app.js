/* 安天长 · 作品网页 前端 */
(function () {
  'use strict';

  var DATA = window.SITE_DATA;
  var books = DATA.books;
  var app = document.getElementById('app');
  var progress = document.getElementById('progress');
  var btnTheme = document.getElementById('btnTheme');
  var btnVert = document.getElementById('btnVert');

  // ---------- 索引（解锁后要重建）
  var bookById = {};
  var poemMap = {};   // id -> {book, poem, idx}
  var workMap = {};   // id -> {book, work, idx}
  books.forEach(function (b) { bookById[b.id] = b; });

  function applyPayload(b, payload) {
    if (b.kind === 'poems') {
      b.groups = payload.groups;
      b.poems = payload.poems;
    } else {
      b.works = payload.works;
      if (payload.outline) b.outline = payload.outline;
      if (payload.cosign) b.cosign = payload.cosign;
    }
    b.unlocked = true;
  }
  function buildIndex() {
    poemMap = {};
    workMap = {};
    books.forEach(function (b) {
      if (b.kind === 'poems') {
        if (b.poems) b.poems.forEach(function (p, i) { poemMap[p.id] = { book: b, poem: p, idx: i }; });
      } else if (b.works) {
        b.works.forEach(function (w, i) { workMap[w.id] = { book: b, work: w, idx: i }; });
      }
    });
  }
  // 本会话内已开过的锁：刷新页面不用重输，关掉标签页就失效
  books.forEach(function (b) {
    if (!b.locked) return;
    try {
      var saved = sessionStorage.getItem('at-lock-' + b.id);
      if (saved) applyPayload(b, JSON.parse(saved));
    } catch (e) {}
  });
  buildIndex();

  function isStillLocked(b) { return !!(b.locked && !b.unlocked); }
  function lockedBookFor(kind, id) {
    for (var i = 0; i < books.length; i++) {
      var b = books[i];
      if (!b.locked || b.unlocked || !b.ids) continue;
      var arr = kind === 'p' ? b.ids.poems : b.ids.works;
      if (arr && arr.indexOf(id) >= 0) return b;
    }
    return null;
  }

  // ---------- 小工具
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function inline(s) {
    return esc(s)
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }
  function numToCn(n) {
    var d = '〇一二三四五六七八九';
    if (n === 0) return '〇';
    var units = ['', '十', '百', '千'];
    var s = String(n), out = '', zero = false;
    for (var i = 0; i < s.length; i++) {
      var v = +s[i], pos = s.length - 1 - i;
      if (v === 0) { zero = true; continue; }
      if (zero && out) out += '〇';
      zero = false;
      out += d[v] + units[pos];
    }
    return (out || '〇').replace(/^一十/, '十');
  }
  function firstLine(poem) {
    for (var i = 0; i < poem.body.length; i++) if (poem.body[i]) return poem.body[i];
    return '';
  }
  function plainTitle(p) { return p.untitled ? '无题' : p.title; }

  // ---------- 设置（夜读 / 竖排）
  var root = document.documentElement;
  function setTheme(t) {
    root.setAttribute('data-theme', t);
    btnTheme.textContent = t === 'dark' ? '昼读' : '夜读';
    try { localStorage.setItem('at-theme', t); } catch (e) {}
  }
  var savedTheme = 'light';
  try { savedTheme = localStorage.getItem('at-theme') || 'light'; } catch (e) {}
  setTheme(savedTheme);
  btnTheme.addEventListener('click', function () {
    setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });

  function setVert(on) {
    document.body.classList.toggle('vertical', on);
    btnVert.setAttribute('aria-pressed', on ? 'true' : 'false');
    try { localStorage.setItem('at-vert', on ? '1' : '0'); } catch (e) {}
  }
  var savedVert = false;
  try { savedVert = localStorage.getItem('at-vert') === '1'; } catch (e) {}
  btnVert.setAttribute('aria-pressed', 'false');
  btnVert.addEventListener('click', function () {
    setVert(!document.body.classList.contains('vertical'));
  });

  // ---------- 顶栏底色随滚动
  var topbar = document.querySelector('.top');
  window.addEventListener('scroll', function () {
    topbar.classList.toggle('scrolled', window.scrollY > 20);
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var pct = max > 0 ? Math.min(1, window.scrollY / max) : 0;
    progress.style.width = (pct * 100) + '%';
  }, { passive: true });

  function outlineStats(b) {
    var done = 0, total = 0;
    b.outline.forEach(function (vol) {
      vol.groups.forEach(function (g) {
        g.items.forEach(function (it) { total++; if (it.status === 'done') done++; });
      });
    });
    return { done: done, total: total };
  }

  // ---------- 视图：首页
  function viewHome() {
    var rows = books.map(function (b) {
      var countText;
      if (b.stat) {
        countText = b.stat;
      } else if (b.outline) {
        var st = outlineStats(b);
        countText = '已成' + numToCn(st.done) + ' · 共' + numToCn(st.total) + '则';
      } else {
        var count = b.kind === 'poems' ? b.poems.length : b.works.length;
        countText = numToCn(count) + (b.kind === 'poems' ? '首' : '篇');
      }
      return '<a class="toc-row" href="#/s/' + b.id + '">' +
        '<span class="toc-no">' + esc(b.no) + '</span>' +
        '<span class="toc-name">' + esc(b.title) + (isStillLocked(b) ? '<span class="lockmark">锁</span>' : '') + '</span>' +
        '<span class="toc-count">' + countText + '</span>' +
        '<span class="toc-desc">' + esc(b.sub || '') + '</span>' +
        '</a>';
    }).join('');
    return '<section class="cover">' +
      '<div class="cover-inner">' +
        '<div class="cover-kicker">私人抄本</div>' +
        '<div class="cover-name-wrap">' +
          '<h1 class="cover-name">安天长</h1>' +
          '<span class="cover-seal" aria-hidden="true"><i>天</i><i>长</i></span>' +
        '</div>' +
        '<div class="cover-sub">词 · 诗 · 文 · 史</div>' +
        '<div class="cover-rule"></div>' +
        '<p class="cover-line">' + esc(DATA.site.tagline) +
          '<span class="src">《戚氏》序</span></p>' +
      '</div>' +
      '<button type="button" class="cover-scroll" id="toToc">卷目</button>' +
      '</section>' +
      '<section class="toc" id="toc">' +
        '<div class="toc-head">卷一　至　卷' + numToCn(books.length) + '</div>' +
        rows +
      '</section>';
  }

  // ---------- 视图：诗集目录
  var listState = { g: 'all', q: '' };

  function poemRow(p) {
    var title = p.untitled
      ? '<span class="nt">无题</span>'
      : esc(p.title);
    var badge = p.orig ? '<span class="badge">改定</span>' : '';
    var date = p.date ? esc(p.date) : '';
    return '<li class="poem-row" data-g="' + p.g + '">' +
      '<a href="#/p/' + p.id + '">' +
        '<span class="t">' + title + badge + '</span>' +
        '<span class="d">' + date + '</span>' +
        '<span class="pv">' + esc(firstLine(p)) + '</span>' +
      '</a></li>';
  }

  function renderPoemList() {
    var b = bookById['jingxi'];
    var q = listState.q.trim().toLowerCase();
    var html = '';
    var n = 0;
    b.poems.forEach(function (p) {
      if (listState.g !== 'all' && p.g !== listState.g) return;
      if (q) {
        var hay = (p.title + ' ' + p.body.join(' ') + ' ' + p.date).toLowerCase();
        if (hay.indexOf(q) === -1) return;
      }
      n++;
      html += poemRow(p);
    });
    var ul = document.getElementById('poemList');
    if (!ul) return;
    ul.innerHTML = html || '<li class="list-empty">此卷中未见此字。</li>';
    var countEl = document.getElementById('listCount');
    if (countEl) countEl.textContent = q || listState.g !== 'all' ? '见 ' + numToCn(n) + ' 首' : '';
  }

  function viewPoemBook(b) {
    var gs = b.groups || {};
    var order = ['duange', 'shi', 'ci', 'changdiao', 'zimingdiao'];
    var counts = { all: b.poems.length };
    b.poems.forEach(function (p) { counts[p.g] = (counts[p.g] || 0) + 1; });
    var chips = ['<button type="button" class="chip" data-g="all" aria-selected="' + (listState.g === 'all') + '">全部<span class="n">' + counts.all + '</span></button>'];
    order.forEach(function (g) {
      if (!counts[g]) return;
      chips.push('<button type="button" class="chip" data-g="' + g + '" aria-selected="' + (listState.g === g) + '">' +
        esc(gs[g]) + '<span class="n">' + counts[g] + '</span></button>');
    });
    return '<header class="page-head">' +
        '<div class="kicker">' + esc(b.no) + '</div>' +
        '<h1>' + esc(b.title) + '</h1>' +
        '<p class="lede">' + esc(b.sub) + '　·　己亥至丙午</p>' +
        '<div class="rule"></div>' +
      '</header>' +
      '<div class="filters"><div class="filters-in">' +
        chips.join('') +
        '<input class="filter-search" id="poemSearch" type="search" placeholder="搜题、搜句" value="' + esc(listState.q) + '" autocomplete="off">' +
        '<span id="listCount" style="font-size:12px;color:var(--ink-3);letter-spacing:.1em;margin-left:8px"></span>' +
      '</div></div>' +
      '<div class="list-wrap"><ol class="poem-list" id="poemList"></ol></div>';
  }

  // ---------- 视图：作品集（Works 列表）
  function workPreview(w) {
    var prev = '';
    for (var i = 0; i < w.blocks.length; i++) {
      var bl = w.blocks[i];
      if ((bl.k === 'p' || bl.k === 'verse') && bl.v) { prev = bl.v; break; }
    }
    return prev.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*/g, '');
  }
  function workRowHtml(w) {
    var prev = workPreview(w);
    var metaBits = [];
    if (w.sub && w.sub !== w.group) metaBits.push(esc(w.sub));
    if (w.date && w.date !== w.title) metaBits.push(esc(w.date));
    var title = w.title;
    // 已归入分类的作品，标题里重复的分类名前缀在分类页里省去
    if (w.group && title.indexOf(w.group + '·') === 0) title = title.slice(w.group.length + 1);
    return '<li class="work-row"><a href="#/w/' + w.id + '">' +
      '<div class="wt">' + esc(title) + '</div>' +
      (metaBits.length ? '<div class="wm">' + metaBits.join('　·　') + '</div>' : '') +
      (prev ? '<p class="wp">' + esc(prev.slice(0, 90)) + '</p>' : '') +
      '</a></li>';
  }
  function viewWorkBook(b) {
    if (b.outline) return viewOutlineBook(b);
    var head = '<header class="page-head">' +
      '<div class="kicker">' + esc(b.no) + '</div>' +
      '<h1>' + esc(b.title) + '</h1>' +
      '<p class="lede">' + esc(b.sub || '') + '</p>' +
      '<div class="rule"></div>' +
      '</header>';

    // 有分类的书（心了集）：按类分栏摆
    if (b.works.some(function (w) { return w.group; })) {
      var order = [], map = {};
      b.works.forEach(function (w) {
        var g = w.group || '其他';
        if (!map[g]) { map[g] = []; order.push(g); }
        map[g].push(w);
      });
      var units = { '随笔': '则', '惜夜笔录': '篇', '散文': '篇', '新诗': '首', '旧事': '篇', '长调': '首' };
      var groups = order.map(function (g) {
        var list = map[g];
        return '<section class="wgroup">' +
          '<div class="wgroup-head"><span class="wgroup-name">' + esc(g) + '</span>' +
          '<span class="wgroup-count">' + numToCn(list.length) + (units[g] || '篇') + '</span></div>' +
          '<ol class="wgroup-list">' + list.map(workRowHtml).join('') + '</ol></section>';
      }).join('');
      return head + '<div class="list-wrap">' + groups + '</div>';
    }

    var rows = b.works.map(workRowHtml).join('');
    return head +
      '<div class="list-wrap"><ol class="work-list" style="list-style:none;margin:0;padding:0">' + rows + '</ol></div>';
  }

  // 按卷目列大纲的书（梦久笔录）：已成者可点，待写者只挂题
  function viewOutlineBook(b) {
    var vols = b.outline.map(function (vol) {
      var all = [];
      vol.groups.forEach(function (g) { all = all.concat(g.items); });
      var done = all.filter(function (x) { return x.status === 'done'; }).length;
      var body = vol.groups.map(function (g) {
        var items = g.items.map(function (it) {
          var tt = esc(it.title).replace(/（可删）/g, '<span class="opt">（可删）</span>');
          var inner = '<span class="o-no">' + esc(it.no) + '</span>' +
            '<span class="o-ti">' + tt + '</span>' +
            '<span class="o-st">' + (it.status === 'done' ? '已成' : '待写') + '</span>';
          if (it.status === 'done' && it.id) {
            return '<a class="o-item done" href="#/w/' + it.id + '">' + inner + '</a>';
          }
          return '<div class="o-item pending">' + inner + '</div>';
        }).join('');
        return '<div class="o-group">' +
          (g.name ? '<div class="o-gname">' + esc(g.name) + '</div>' : '') +
          items + '</div>';
      }).join('');
      return '<section class="o-vol">' +
        '<div class="o-vol-head">' +
          '<span class="o-vol-no">' + esc(vol.no) + '</span>' +
          '<span class="o-vol-title">' + esc(vol.title) + '</span>' +
          '<span class="o-vol-stat">已成' + numToCn(done) + ' · 共' + numToCn(all.length) + '则</span>' +
        '</div>' + body + '</section>';
    }).join('');
    return '<header class="page-head">' +
        '<div class="kicker">' + esc(b.no) + '</div>' +
        '<h1>' + esc(b.title) + '</h1>' +
        '<p class="lede">' + esc(b.sub || '') + '</p>' +
        '<p class="outline-hint">下按卷目列全书大纲。已成者点入正文，待写者只先挂题。</p>' +
        '<div class="rule"></div>' +
      '</header>' +
      '<div class="outline">' + vols + '</div>';
  }

  // ---------- 视图：单首诗
  function poemBodyHtml(lines) {
    return lines.map(function (l) {
      return l === '' ? '<p class="gap"></p>' : '<p>' + esc(l) + '</p>';
    }).join('');
  }

  var poemVer = {}; // 记录当前看的是定稿还是初稿

  function viewPoem(b, p, idx) {
    var isDraft = !!(p.orig && poemVer[p.id] === 'draft');
    var d = isDraft ? p.orig : p;
    var prev = b.poems[idx - 1];
    var next = b.poems[idx + 1];
    var groups = b.groups || {};
    var titleCls = (!isDraft && p.untitled) ? ' poem-title untitled' : ' poem-title';

    var metaBits = [];
    if (d.date) metaBits.push('<span>' + esc(d.date) + '</span>');
    if (p.orig) {
      metaBits.push('<span class="ver-switch" role="group" aria-label="稿本">' +
        '<button type="button" data-ver="final" aria-pressed="' + (!isDraft) + '">定稿</button>' +
        '<button type="button" data-ver="draft" aria-pressed="' + isDraft + '">初稿</button>' +
        '</span>');
    }

    var pre = (d.pre && d.pre.length)
      ? '<div class="poem-pre">' + d.pre.map(function (x) { return '<p class="pl">' + esc(x) + '</p>'; }).join('') + '</div>' : '';

    var note = '';
    if (!isDraft) {
      if (p.note) {
        note = '<div class="poem-note"><span class="lbl">附记</span>' + esc(p.note) + '</div>';
      } else if (p.orig) {
        note = '<div class="poem-note"><span class="lbl">原稿</span>' + esc(p.orig.title) + (p.orig.date ? '　' + esc(p.orig.date) : '') + '</div>';
      }
    }

    var crumb = '<a href="#/s/' + b.id + '">' + esc(b.title) + '</a>' +
      '<span class="sep">/</span>' + esc(groups[p.g] || '');

    var pager = '<nav class="pager" aria-label="翻页">' +
      (prev ? '<a class="prev" href="#/p/' + prev.id + '"><span class="pv-lbl">上一首</span><span class="pv-t">' + esc(plainTitle(prev)) + '</span></a>' : '<span class="blank"></span>') +
      (next ? '<a class="next" href="#/p/' + next.id + '"><span class="pv-lbl">下一首</span><span class="pv-t">' + esc(plainTitle(next)) + '</span></a>' : '') +
      '</nav>';

    return '<article class="reader poem">' +
      '<div class="crumb">' + crumb + '</div>' +
      '<h1 class="poem-title' + (titleCls) + '">' + esc(isDraft ? p.orig.title : plainTitle(p)) + '</h1>' +
      '<div class="poem-meta">' + metaBits.join('') + '</div>' +
      pre +
      '<div class="poem-body">' + poemBodyHtml(d.body) + '</div>' +
      note + pager +
      '</article>';
  }

  // ---------- 视图：长文
  function blocksHtml(blocks) {
    var out = [];
    var hid = 0;
    blocks.forEach(function (bl) {
      if (bl.k === 'h2') {
        out.push('<h2 id="sec-' + (hid++) + '">' + inline(bl.v) + '</h2>');
      } else if (bl.k === 'h3') {
        out.push('<h3>' + inline(bl.v) + '</h3>');
      } else if (bl.k === 'p') {
        out.push('<p>' + inline(bl.v) + '</p>');
      } else if (bl.k === 'foot') {
        out.push('<p class="foot">' + inline(bl.v) + '</p>');
      } else if (bl.k === 'verse') {
        out.push('<p class="verse">' + inline(bl.v) + '</p>');
      } else if (bl.k === 'sub') {
        out.push('<p class="sub">' + inline(bl.v) + '</p>');
      } else if (bl.k === 'q') {
        out.push('<p class="q">' + inline(bl.v) + '</p>');
      } else if (bl.k === 'li') {
        out.push('<p class="li">' + inline(bl.v) + '</p>');
      } else if (bl.k === 'hr') {
        out.push('<div class="hr"></div>');
      } else if (bl.k === 'pre') {
        out.push('<pre class="vpre">' + esc(bl.v) + '</pre>');
      } else if (bl.k === 'img') {
        out.push('<figure><img loading="lazy" src="' + esc(bl.v) + '" alt="' + esc(bl.caption || '') + '">' +
          (bl.caption ? '<figcaption>' + esc(bl.caption) + '</figcaption>' : '') + '</figure>');
      }
    });
    return out.join('');
  }

  function viewWork(b, w, idx) {
    var isVerseHeavy = w.blocks.filter(function (x) { return x.k === 'verse'; }).length > w.blocks.length / 2;
    var metaBits = [];
    if (w.sub) metaBits.push(esc(w.sub));
    if (w.date && w.date !== w.title) metaBits.push(esc(w.date));
    var cosign = w.cosign || b.cosign;
    var html = '<div class="work-head">' +
      '<div class="crumb"><a href="#/s/' + b.id + '">' + esc(b.title) + '</a><span class="sep">/</span>' + esc(b.sub || '') + '</div>' +
      '<h1>' + esc(w.title) + '</h1>' +
      (metaBits.length ? '<div class="wmeta">' + metaBits.join('　·　') + '</div>' : '') +
      (cosign ? '<div><span class="cosign">合署　' + esc(cosign) + '</span></div>' : '') +
      '</div>' +
      '<div class="work-body' + (isVerseHeavy ? ' is-verse' : '') + '">' + blocksHtml(w.blocks) + '</div>';

    var prev = b.works[idx - 1], next = b.works[idx + 1];
    html += '<nav class="pager" aria-label="翻页">' +
      (prev ? '<a class="prev" href="#/w/' + prev.id + '"><span class="pv-lbl">上一篇</span><span class="pv-t">' + esc(prev.title) + '</span></a>' : '<span class="blank"></span>') +
      (next ? '<a class="next" href="#/w/' + next.id + '"><span class="pv-lbl">下一篇</span><span class="pv-t">' + esc(next.title) + '</span></a>' : '') +
      '</nav>';
    return html;
  }

  // ---------- 视图：搜检
  // 只返回结果区的 HTML：输入时只换结果区，不动输入框、不重渲染整页，免得打断中文输入法
  function searchResultsHtml(q) {
    q = (q || '').trim();
    if (!q) return '<div class="list-empty">输入一个字、一个词，或半句诗。</div>';
    var ql = q.toLowerCase();
    var res = [];
    books.forEach(function (b) {
      if (b.kind === 'poems') {
        if (!b.poems) return; // 上锁未开，不在攒检之列
        b.poems.forEach(function (p) {
          var hay = p.title + '\n' + p.body.join('\n');
          if (p.orig) hay += '\n' + p.orig.title + '\n' + p.orig.body.join('\n');
          var i = hay.toLowerCase().indexOf(ql);
          if (i >= 0) {
            var snip = hay.slice(Math.max(0, i - 12), i + q.length + 20).replace(/\n/g, ' ');
            res.push('<a class="sr-row" href="#/p/' + p.id + '"><span class="sr-k">' + esc(b.title) + ' · ' + esc((b.groups || {})[p.g] || '') + '</span>' +
              '<span class="sr-t">' + esc(plainTitle(p)) + '</span><span class="sr-s">' + esc(snip) + '</span></a>');
          }
        });
      } else {
        if (!b.works) return; // 上锁未开
        b.works.forEach(function (w) {
          var text = w.blocks.map(function (x) { return x.v || ''; }).join('\n');
          var hay = w.title + '\n' + text;
          var i = hay.toLowerCase().indexOf(ql);
          if (i >= 0) {
            var snip2 = hay.slice(Math.max(0, i - 12), i + q.length + 20).replace(/\n/g, ' ');
            res.push('<a class="sr-row" href="#/w/' + w.id + '"><span class="sr-k">' + esc(b.title) + '</span>' +
              '<span class="sr-t">' + esc(w.title) + '</span><span class="sr-s">' + esc(snip2) + '</span></a>');
          }
        });
      }
    });
    if (!res.length) return '<div class="list-empty">没有找到这个字。</div>';
    return '<div class="sr-count">得 ' + res.length + ' 条' + (res.length > 60 ? '（先列前六十条）' : '') + '</div>' + res.slice(0, 60).join('');
  }

  function viewSearch(q) {
    q = (q || '').trim();
    var lockedN = books.filter(isStillLocked).length;
    var note = lockedN ? '<p class="search-note">尚有 ' + numToCn(lockedN) + ' 卷上锁未开，不在搜检之内。</p>' : '';
    return '<div class="search-page">' +
      '<div class="search-box"><input id="searchInput" type="search" placeholder="搜检全书" value="' + esc(q) + '" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></div>' +
      note +
      '<div class="sr-list" id="searchResults">' + searchResultsHtml(q) + '</div></div>';
  }

  // ---------- 文字锁
  function b64ToBytes(s) {
    var bin = atob(s), len = bin.length, out = new Uint8Array(len);
    for (var i = 0; i < len; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function decryptPayload(b, answer) {
    return new Promise(function (resolve, reject) {
      if (!(window.crypto && window.crypto.subtle)) { reject(new Error('NOSUBTLE')); return; }
      var lk = b.lock;
      var enc = new TextEncoder();
      crypto.subtle.importKey('raw', enc.encode(answer.normalize('NFKC').trim()), 'PBKDF2', false, ['deriveKey'])
        .then(function (km) {
          return crypto.subtle.deriveKey(
            { name: 'PBKDF2', salt: b64ToBytes(lk.salt), iterations: lk.iter, hash: 'SHA-256' },
            km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
        })
        .then(function (key) {
          return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(lk.iv), tagLength: 128 }, key, b64ToBytes(lk.data));
        })
        .then(function (buf) { resolve(new TextDecoder().decode(buf)); })
        .catch(reject);
    });
  }

  function viewLock(b) {
    var lk = b.lock || {};
    return '<section class="lock-page">' +
      '<div class="lock-inner">' +
        '<div class="kicker">' + esc(b.no) + '</div>' +
        '<h1 class="lock-title">' + esc(b.title) + '</h1>' +
        (b.sub ? '<p class="lock-sub">' + esc(b.sub) + '</p>' : '') +
        '<div class="lock-box">' +
          '<div class="lock-seal" aria-hidden="true">锁</div>' +
          '<p class="lock-q">' + esc(lk.prompt || '此卷上锁。答对，门才开。') + '</p>' +
          '<form id="lockForm" class="lock-form" autocomplete="off">' +
            '<input id="lockInput" type="text" placeholder="写下答案" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">' +
            '<button type="submit">开卷</button>' +
          '</form>' +
          (lk.hint ? '<p class="lock-hint">提示：' + esc(lk.hint) + '</p>' : '') +
          '<p class="lock-msg" id="lockMsg" role="status" aria-live="polite"></p>' +
        '</div>' +
      '</div></section>';
  }

  var lockCtxBook = null;

  function tryUnlock(b) {
    var input = document.getElementById('lockInput');
    var msg = document.getElementById('lockMsg');
    var form = document.getElementById('lockForm');
    if (!input) return;
    var answer = input.value;
    if (!answer.trim()) { msg.textContent = '还没写答案。'; input.focus(); return; }
    msg.textContent = '……';
    decryptPayload(b, answer).then(function (json) {
      var payload = JSON.parse(json);
      applyPayload(b, payload);
      try { sessionStorage.setItem('at-lock-' + b.id, json); } catch (e) {}
      buildIndex();
      route();
    }, function (err) {
      var noSubtle = err && err.message === 'NOSUBTLE';
      msg.textContent = noSubtle ? '这个打开方式解不了锁：请在本机双击 index.html 打开，或挂到 https 网址后用。' : '不对。再想想。';
      if (form) { form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); }
      if (input) { input.focus(); input.select(); }
    });
  }

  // ---------- 路由
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, '');
    var qi = h.indexOf('?');
    var query = {};
    if (qi >= 0) {
      h.slice(qi + 1).split('&').forEach(function (kv) {
        var p = kv.split('=');
        if (p[0]) query[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
      });
      h = h.slice(0, qi);
    }
    var parts = h.split('/').filter(Boolean);
    return { parts: parts, query: query };
  }

  function route() {
    var oldPanel = document.getElementById('tocPanel'); if (oldPanel) oldPanel.remove();
    var oldFab = document.getElementById('tocFab'); if (oldFab) oldFab.remove();
    var r = parseHash();
    var html = '', title = DATA.site.title;
    document.body.classList.remove('vertical');
    btnVert.hidden = true;
    var isPoemPage = false;
    lockCtxBook = null;

    if (r.parts.length === 0) {
      html = viewHome();
    } else if (r.parts[0] === 's' && bookById[r.parts[1]]) {
      var b = bookById[r.parts[1]];
      title = b.title + ' · 安天长';
      if (isStillLocked(b)) {
        lockCtxBook = b;
        html = viewLock(b);
      } else if (b.kind === 'poems') {
        if (r.query.g) listState.g = r.query.g;
        html = viewPoemBook(b);
      } else html = viewWorkBook(b);
    } else if (r.parts[0] === 'p' && poemMap[r.parts[1]]) {
      var m = poemMap[r.parts[1]];
      isPoemPage = true;
      title = plainTitle(m.poem) + ' · 安天长';
      html = viewPoem(m.book, m.poem, m.idx);
      btnVert.hidden = false;
    } else if (r.parts[0] === 'p' && lockedBookFor('p', r.parts[1])) {
      // 深链：这首诗所在的卷还没开锁，先领到那卷的门前
      lockCtxBook = lockedBookFor('p', r.parts[1]);
      title = lockCtxBook.title + ' · 安天长';
      html = viewLock(lockCtxBook);
    } else if (r.parts[0] === 'w' && workMap[r.parts[1]]) {
      var w = workMap[r.parts[1]];
      title = w.work.title + ' · 安天长';
      html = viewWork(w.book, w.work, w.idx);
    } else if (r.parts[0] === 'w' && lockedBookFor('w', r.parts[1])) {
      lockCtxBook = lockedBookFor('w', r.parts[1]);
      title = lockCtxBook.title + ' · 安天长';
      html = viewLock(lockCtxBook);
    } else if (r.parts[0] === 'search') {
      title = '搜检 · 安天长';
      html = viewSearch(r.query.q || '');
    } else {
      html = '<div class="list-empty" style="padding-top:200px">这一页不存在。<a href="#/" style="color:var(--cinnabar)">回卷目</a></div>';
    }

    app.innerHTML = html;
    document.title = title;
    window.scrollTo(0, 0);
    progress.style.width = '0';

    // 竖排按钮状态（只在诗的页面生效）
    if (isPoemPage) {
      var on = false;
      try { on = localStorage.getItem('at-vert') === '1'; } catch (e) {}
      document.body.classList.toggle('vertical', on);
      btnVert.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    afterRender(r);
  }

  function afterRender(r) {
    // 目录筛选
    if (document.getElementById('poemList')) renderPoemList();

    // 文字锁：提交答案
    var lf = document.getElementById('lockForm');
    if (lf) {
      var li = document.getElementById('lockInput');
      if (li) li.focus();
      lf.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (lockCtxBook) tryUnlock(lockCtxBook);
      });
    }

    // 篇内目录
    var heads = app.querySelectorAll('.work-body h2');
    if (heads.length >= 2) {
      var panel = document.createElement('div');
      panel.className = 'toc-panel'; panel.id = 'tocPanel'; panel.hidden = true;
      var links = ['<h4>篇内目录</h4>'];
      heads.forEach(function (h, i) {
        links.push('<a href="#sec-' + i + '" data-sec="' + i + '">' + esc(h.textContent) + '</a>');
      });
      // h2 的 id 由 blocksHtml 生成：sec-0..，但 h3 未编号，h2 计数与 hid 一致（h2 才占号）
      panel.innerHTML = links.join('');
      var fab = document.createElement('button');
      fab.type = 'button'; fab.className = 'toc-fab'; fab.id = 'tocFab';
      fab.setAttribute('aria-label', '篇内目录'); fab.textContent = '目录';
      document.body.appendChild(panel);
      document.body.appendChild(fab);
      fab.addEventListener('click', function () { panel.hidden = !panel.hidden; });
      panel.addEventListener('click', function (e) {
        var a = e.target.closest('a'); if (!a) return;
        e.preventDefault();
        var el = document.getElementById('sec-' + a.getAttribute('data-sec'));
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        panel.hidden = true;
      });
    }

    // 搜索框：只更新结果区；避开中文输入法拼写中的实时输入，上屏后再搜
    var si = document.getElementById('searchInput');
    if (si) {
      si.focus();
      try { si.setSelectionRange(si.value.length, si.value.length); } catch (e) {}
      var sTimer = null, composing = false;
      var runSearch = function () {
        clearTimeout(sTimer);
        var q = si.value.trim();
        var box = document.getElementById('searchResults');
        if (box) box.innerHTML = searchResultsHtml(q);
        // 只换地址里的查询串，不触发 hashchange、不重渲染
        try { history.replaceState(null, '', q ? '#/search?q=' + encodeURIComponent(q) : '#/search'); } catch (e) {}
      };
      var scheduleSearch = function () {
        clearTimeout(sTimer);
        sTimer = setTimeout(runSearch, 240);
      };
      si.addEventListener('compositionstart', function () { composing = true; });
      si.addEventListener('compositionend', function () { composing = false; scheduleSearch(); });
      si.addEventListener('input', function (e) {
        if (composing || e.isComposing) return;
        scheduleSearch();
      });
      si.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); runSearch(); }
      });
    }
  }

  // ---------- 事件委托
  app.addEventListener('click', function (e) {
    var chip = e.target.closest('.chip');
    if (chip) {
      listState.g = chip.getAttribute('data-g');
      app.querySelectorAll('.chip').forEach(function (c) {
        c.setAttribute('aria-selected', c === chip ? 'true' : 'false');
      });
      renderPoemList();
      return;
    }
    var ver = e.target.closest('[data-ver]');
    if (ver) {
      var m = parseHash();
      var id = m.parts[1];
      poemVer[id] = ver.getAttribute('data-ver');
      route();
      return;
    }
    var toToc = e.target.closest('#toToc');
    if (toToc) {
      var t = document.getElementById('toc');
      if (t) t.scrollIntoView({ behavior: 'smooth' });
      return;
    }
  });

  app.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'poemSearch') {
      if (e.isComposing) return;
      listState.q = e.target.value;
      renderPoemList();
    }
  });
  app.addEventListener('compositionend', function (e) {
    if (e.target && e.target.id === 'poemSearch') {
      listState.q = e.target.value;
      renderPoemList();
    }
  });

  window.addEventListener('hashchange', route);

  // 键盘：诗页左右翻页
  document.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    var m = parseHash();
    if (m.parts[0] !== 'p') return;
    var pm = poemMap[m.parts[1]];
    if (!pm) return;
    var t = pm.book.poems[pm.idx + (e.key === 'ArrowRight' ? 1 : -1)];
    if (t) location.hash = '#/p/' + t.id;
  });

  route();
})();
