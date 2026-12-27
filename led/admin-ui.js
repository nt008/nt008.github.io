/* FANXSTAR 后台界面：栏目切换 + 左右布局（左边列表、右边编辑）。
   每栏先把字段/重复项分组，再排成左列表右编辑：点左边一项，右边只显示这一项，
   字段两列并排短框，不再一排横长条。老语法+浮动布局，360兼容模式可用。
   只搬动已有节点，不改字段/保存逻辑。 */
(function () {
  function show(id) {
    var panels = document.getElementsByClassName('panel');
    for (var i = 0; i < panels.length; i++) { panels[i].style.display = (panels[i].id === id ? 'block' : 'none'); }
    var btns = document.getElementsByClassName('navbtn');
    for (var j = 0; j < btns.length; j++) {
      btns[j].className = (btns[j].getAttribute('data-panel') === id ? 'navbtn on' : 'navbtn');
    }
    for (var k = 0; k < btns.length; k++) {
      if (btns[k].getAttribute('data-panel') === id) {
        var t = (btns[k].textContent || btns[k].innerText || '').replace(/^[\s\S]*?([\u4e00-\u9fa5])/, '$1').replace(/\s+\d+\s*$/, '').replace(/^\s+|\s+$/g, '');
        var c = document.getElementById('crumbNow'); if (c) c.innerHTML = t;
        var tb = document.getElementById('tabNow'); if (tb) tb.innerHTML = t;
      }
    }
    window.scrollTo(0, 0);
  }
  var navBtns = document.getElementsByClassName('navbtn');
  for (var i = 0; i < navBtns.length; i++) {
    (function (b) { b.onclick = function () { show(b.getAttribute('data-panel')); }; })(navBtns[i]);
  }
  var topSave = document.getElementById('saveTop');
  if (topSave) { topSave.onclick = function () { var s = document.getElementById('save'); if (s) { s.click(); } }; }

  /* ---------- 折叠通用 ---------- */
  var openKeys = {};   /* key -> true 表示展开，跨重新渲染保留 */
  var seenKeys = {};   /* 见过的 key；后来新出现的（刚添加的）默认展开 */
  var firstScan = true;

  function hasClass(el, c) { return (' ' + (el.className || '') + ' ').indexOf(' ' + c + ' ') >= 0; }
  function addClass(el, c) { if (!hasClass(el, c)) el.className = (el.className ? el.className + ' ' : '') + c; }
  function textOf(el) { return (el && (el.textContent || el.innerText) || '').replace(/\s+/g, ' ').replace(/^ | $/g, ''); }
  function panelOf(el) {
    var n = el;
    while (n && !(n.className && hasClass(n, 'panel'))) n = n.parentNode;
    return n ? n.id : '';
  }
  function cleanLabel(t) {
    return t.replace(/（已开，官网显示）|（已关，官网不显示）/g, '').replace(/（.*$/, '');
  }
  function firstInputVal(box) {
    var ins = box.getElementsByTagName('input');
    for (var i = 0; i < ins.length; i++) {
      var v=ins[i].value; if (ins[i].type !== 'checkbox' && ins[i].type !== 'file' && v && v.indexOf('images/')!==0 && v.indexOf('data:')!==0 && v.charAt(0)!=='#' && v.charAt(0)!=='（') return v;
    }
    return '';
  }
  function switchState(box) {
    var ins = box.getElementsByTagName('input');
    for (var i = 0; i < ins.length; i++) {
      if (ins[i].type === 'checkbox') return ins[i].checked ? '已开' : '已关';
    }
    return '';
  }

  /* 把 box 的现有内容（除标题节点 titleNode 外）收进折叠体，box 头部一行显示标题 */
  function makeFold(box, key, title, sub, titleNode) {
    if (hasClass(box, 'fold')) return;
    addClass(box, 'fold');
    var body = document.createElement('div');
    body.className = 'fold-body';
    var kids = [];
    for (var i = 0; i < box.childNodes.length; i++) kids.push(box.childNodes[i]);
    for (var j = 0; j < kids.length; j++) {
      if (kids[j] !== titleNode) body.appendChild(kids[j]);
    }
    if (titleNode && titleNode.parentNode === box) box.removeChild(titleNode);
    var head = document.createElement('div');
    head.className = 'fold-head';
    var tg = document.createElement('button');
    tg.type = 'button';
    tg.className = 'gray fold-toggle';
    var st = switchState(body);
    var stEl = null;
    if (st) {
      stEl = document.createElement('span');
      stEl.className = 'fold-st' + (st === '已关' ? ' off' : '');
      stEl.textContent = st;
    }
    var tx = document.createElement('div');
    tx.className = 'fold-tx';
    var b = document.createElement('b');
    b.textContent = title;
    tx.appendChild(b);
    if (sub) {
      var sp = document.createElement('span');
      sp.textContent = sub;
      tx.appendChild(sp);
    }
    head.appendChild(tg);
    if (stEl) head.appendChild(stEl);
    head.appendChild(tx);
    box.appendChild(head);
    box.appendChild(body);
    var open = !!openKeys[key] || (!firstScan && !seenKeys[key]);
    seenKeys[key] = true;
    body.style.display = open ? 'block' : 'none';
    tg.textContent = open ? '收起 ▲' : '展开编辑 ▼';
    if (open) openKeys[key] = true;
    head.onclick = function () {
      var willOpen = body.style.display === 'none';
      body.style.display = willOpen ? 'block' : 'none';
      tg.textContent = willOpen ? '收起 ▲' : '展开编辑 ▼';
      if (willOpen) openKeys[key] = true; else delete openKeys[key];
      var s2 = switchState(body);
      if (stEl && s2) { stEl.textContent = s2; stEl.className = 'fold-st' + (s2 === '已关' ? ' off' : ''); }
    };
    wrapUnits(body);
  }

  /* 折叠体内字段两列紧凑排：label+输入框包成一格；多行框/换图行占整行 */
  function wrapUnits(body) {
    var kids = [], i;
    for (i = 0; i < body.childNodes.length; i++) {
      if (body.childNodes[i].nodeType === 1) kids.push(body.childNodes[i]);
    }
    var unit = null;
    for (i = 0; i < kids.length; i++) {
      var el = kids[i], tag = el.tagName;
      if (hasClass(el, 'unit') || hasClass(el, 'fold') || hasClass(el, 'item') || hasClass(el, 'prod')) { unit = null; continue; }
      if (tag === 'LABEL') {
        unit = document.createElement('div');
        unit.className = 'unit';
        body.insertBefore(unit, el);
        unit.appendChild(el);
        /* 开关 label 自带勾选框，占半格即可 */
        if (el.getElementsByTagName('input').length) addClass(unit, 'sw');
      } else if (unit && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'DIV')) {
        unit.appendChild(el);
        if (tag === 'TEXTAREA' || tag === 'DIV') addClass(unit, 'wide');
        if (tag !== 'DIV') { /* 输入框后若跟换图行，下一轮 DIV 还会并入 */ }
      } else {
        unit = null;
        if (tag === 'BUTTON') addClass(el, 'fold-del');
      }
    }
  }

  /* 重复项（场景图/新闻/板块图/数字条/优势/栏目/二维码等 .item）逐个折叠 */
  function foldItems() {
    var items = document.getElementsByClassName('item');
    var list = [], i;
    for (i = 0; i < items.length; i++) {
      if (!hasClass(items[i], 'prod') && !hasClass(items[i], 'fold')) list.push(items[i]);
    }
    /* 深的先折（栏目里的链接在栏目之前） */
    list.sort(function (a, b2) {
      var da = 0, db = 0, n;
      for (n = a; n; n = n.parentNode) da++;
      for (n = b2; n; n = n.parentNode) db++;
      return db - da;
    });
    for (i = 0; i < list.length; i++) {
      var box = list[i];
      var titleNode = null, title = '';
      for (var j = 0; j < box.childNodes.length; j++) {
        var c = box.childNodes[j];
        if (c.nodeType === 1 && c.tagName === 'B') { titleNode = c; title = textOf(c); break; }
      }
      if (!title) title = '一项';
      var sub = firstInputVal(box);
      if (sub && title.indexOf(sub) < 0) sub = sub; else sub = '';
      makeFold(box, panelOf(box) + '|' + title, sub ? title + ' · ' + sub : title, '', titleNode);
    }
    /* 页脚栏目里的链接小框（虚线框）也折叠 */
    var ff = document.getElementById('footerForm');
    if (ff) {
      var divs = ff.getElementsByTagName('div'), links = [];
      for (i = 0; i < divs.length; i++) {
        if (!hasClass(divs[i], 'fold') && !hasClass(divs[i], 'fold-body') && !hasClass(divs[i], 'fold-head') &&
            !hasClass(divs[i], 'unit') && !hasClass(divs[i], 'item') &&
            (divs[i].style.cssText || '').indexOf('dashed') >= 0) links.push(divs[i]);
      }
      for (i = 0; i < links.length; i++) {
        var lb = links[i], lt = null, ltitle = '链接';
        for (var k = 0; k < lb.childNodes.length; k++) {
          var cc = lb.childNodes[k];
          if (cc.nodeType === 1 && cc.tagName === 'B') { lt = cc; ltitle = textOf(cc); break; }
        }
        var lsub = firstInputVal(lb);
        lb.style.cssText = '';
        addClass(lb, 'item');
        makeFold(lb, panelOf(lb) + '|link|' + ltitle + '|' + i, lsub ? ltitle + ' · ' + lsub : ltitle, '', lt);
      }
    }
  }

  /* 带 h3 小节标题的栏目（页面文字/页脚）：每小节折成一行 */
  function foldSections(containerId) {
    var box = document.getElementById(containerId);
    if (!box) return;
    var kids = [], i;
    for (i = 0; i < box.childNodes.length; i++) {
      if (box.childNodes[i].nodeType === 1) kids.push(box.childNodes[i]);
    }
    var cur = null;
    for (i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (el.tagName === 'H3' && !hasClass(el, 'folded-h')) {
        addClass(el, 'folded-h');
        cur = document.createElement('div');
        cur.className = 'item secfold';
        box.insertBefore(cur, el);
        cur.appendChild(el);
        cur._title = textOf(el);
        cur._titleNode = el;
      } else if (cur) {
        cur.appendChild(el);
      }
    }
    var secs = box.getElementsByClassName('secfold');
    for (i = 0; i < secs.length; i++) {
      if (!hasClass(secs[i], 'fold')) {
        var n = secs[i].getElementsByClassName('item').length;
        makeFold(secs[i], panelOf(secs[i]) + '|sec|' + secs[i]._title,
          secs[i]._title, n ? '共 ' + n + ' 项，点开逐项改' : '', secs[i]._titleNode);
      }
    }
  }

  /* 纯字段栏目（首页/关于/联系/产品展示设置）：每 3 个字段折成一行 */
  function foldChunks(containerId) {
    var box = document.getElementById(containerId);
    if (!box) return;
    var kids = [], i;
    for (i = 0; i < box.childNodes.length; i++) {
      if (box.childNodes[i].nodeType === 1) kids.push(box.childNodes[i]);
    }
    var units = [], cur = null;
    for (i = 0; i < kids.length; i++) {
      var el = kids[i], tag = el.tagName;
      if (tag === 'LABEL') { cur = [el]; units.push(cur); }
      else if (cur && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' ||
               (tag === 'DIV' && !hasClass(el, 'item') && !hasClass(el, 'prod') && !hasClass(el, 'fold')))) cur.push(el);
      else cur = null;
    }
    if (!units.length) return;
    var lastEl = units[units.length-1][units[units.length-1].length-1];
    var anchor = lastEl.nextSibling;
    for (i = 0; i < units.length; i += 3) {
      var group = units.slice(i, i + 3);
      var names = [];
      for (var j = 0; j < group.length; j++) names.push(cleanLabel(textOf(group[j][0])));
      var foldBox = document.createElement('div');
      foldBox.className = 'item';
      box.insertBefore(foldBox, anchor);
      for (j = 0; j < group.length; j++) {
        for (var k = 0; k < group[j].length; k++) foldBox.appendChild(group[j][k]);
      }
      makeFold(foldBox, panelOf(foldBox) + '|chunk|' + names[0], names[0],
        names.length > 1 ? '还有：' + names.slice(1).join('、') : '', null);
    }
  }

  /* 在线留言卡片折叠：头部一行看姓名/状态，点开编辑 */
  function foldMessages() {
    return; /* 留言已改表格一行一条，不再折叠成左列表右卡片 */
    var list = document.getElementById('msgList');
    if (!list) return;
    var cards = list.getElementsByClassName('msgcard');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (hasClass(card, 'fold')) continue;
      var head = null;
      for (var j = 0; j < card.childNodes.length; j++) {
        var c = card.childNodes[j];
        if (c.nodeType === 1 && hasClass(c, 'msghead')) { head = c; break; }
      }
      if (!head) continue;
      var sel = card.getElementsByTagName('select')[0];
      var status = sel ? sel.value : '';
      var tEl = head.getElementsByClassName('t')[0];
      var title = textOf(tEl || head);
      var metaEl = card.getElementsByClassName('msgmeta')[0];
      var sub = metaEl ? textOf(metaEl) : '';
      makeFold(card, 'msg|' + card.getAttribute('data-id'),
        (status ? '【' + status + '】' : '') + title, sub, head);
    }
  }

  /* 每栏顶部加全部展开/收起（产品栏已有自己的按钮，扩展为管全栏） */
  function addToolbars() {
    var panels = document.getElementsByClassName('panel');
    for (var i = 0; i < panels.length; i++) {
      var p = panels[i];
      if (p.id === 'panel-products' || p.id === 'panel-password' || p.id === 'panel-stats' || p.id === 'panel-backup' || p.id === 'panel-messages') continue;
      if (p.getElementsByClassName('foldbar').length) continue;
      if (!p.getElementsByClassName('fold').length && p.id !== 'panel-messages') continue;
      var bar = document.createElement('div');
      bar.className = 'prodbar foldbar';
      bar.innerHTML = '<span class="hint">默认收起，点一行展开编辑，页面不长。</span>';
      var bAll = document.createElement('button');
      bAll.type = 'button'; bAll.className = 'gray'; bAll.textContent = '全部展开';
      var bNone = document.createElement('button');
      bNone.type = 'button'; bNone.className = 'gray'; bNone.textContent = '全部收起';
      bar.appendChild(bNone);
      bar.appendChild(bAll);
      (function (panel) {
        bAll.onclick = function () { setPanelFolds(panel, true); };
        bNone.onclick = function () { setPanelFolds(panel, false); };
      })(p);
      var desc = p.getElementsByClassName('desc')[0];
      if (desc && desc.nextSibling) p.insertBefore(bar, desc.nextSibling);
      else p.appendChild(bar);
    }
  }
  function setPanelFolds(panel, open) {
    var bodies = panel.getElementsByClassName('fold-body');
    var toggles = panel.getElementsByClassName('fold-toggle');
    for (var i = 0; i < bodies.length; i++) {
      bodies[i].style.display = open ? 'block' : 'none';
      if (toggles[i]) toggles[i].textContent = open ? '收起 ▲' : '展开编辑 ▼';
    }
    var pb = panel.getElementsByClassName('prod-body');
    var pt = panel.getElementsByClassName('prod-toggle');
    for (i = 0; i < pb.length; i++) {
      pb[i].style.display = open ? 'block' : 'none';
      if (pt[i]) pt[i].textContent = open ? '收起 ▲' : '展开编辑 ▼';
    }
  }
  var ea = document.getElementById('prodExpandAll');
  if (ea) { ea.onclick = function () { setPanelFolds(document.getElementById('panel-products'), true); }; }
  var ca = document.getElementById('prodCollapseAll');
  if (ca) { ca.onclick = function () { setPanelFolds(document.getElementById('panel-products'), false); }; }


  /* ---------- 左右布局：左边列表，右边编辑 ---------- */
  var selKeys = {};   /* containerId -> 选中的标题，跨重新渲染保留 */
  var prevCount = {}; /* containerId -> 上次项数，变多说明刚添加，自动选中新项 */
  function itemTitle(box) {
    var heads = box.getElementsByClassName('fold-tx');
    if (heads.length && heads[0].getElementsByTagName('b').length) return textOf(heads[0].getElementsByTagName('b')[0]);
    var pt = box.getElementsByClassName('pt');
    if (pt.length && pt[0].getElementsByTagName('b').length) return textOf(pt[0].getElementsByTagName('b')[0]);
    return '一项';
  }
  function itemStatus(box) {
    var st = box.getElementsByClassName('fold-st');
    if (st.length) return textOf(st[0]);
    var ps = box.getElementsByClassName('st');
    if (ps.length) return textOf(ps[0]);
    return '';
  }
  function isSplitItem(el) {
    return el.nodeType === 1 && (hasClass(el, 'fold') || hasClass(el, 'prod'));
  }
  function splitContainer(id) {
    var box = document.getElementById(id);
    if (!box) return;
    var split = null, i, j;
    for (i = 0; i < box.childNodes.length; i++) {
      if (box.childNodes[i].nodeType === 1 && hasClass(box.childNodes[i], 'split')) split = box.childNodes[i];
    }
    /* 收集顶层项：不在 split 里的（新渲染的）和已在编辑区的 */
    var items = [];
    for (i = 0; i < box.childNodes.length; i++) {
      if (isSplitItem(box.childNodes[i])) items.push(box.childNodes[i]);
    }
    var listEl, editEl;
    if (!split) {
      if (!items.length) return;
      split = document.createElement('div');
      split.className = 'split';
      listEl = document.createElement('div');
      listEl.className = 'split-list';
      editEl = document.createElement('div');
      editEl.className = 'split-edit';
      split.appendChild(listEl);
      split.appendChild(editEl);
      box.insertBefore(split, items[0]);
    } else {
      listEl = split.childNodes[0];
      editEl = split.childNodes[1];
      for (i = 0; i < editEl.childNodes.length; i++) {
        if (isSplitItem(editEl.childNodes[i])) items.push(editEl.childNodes[i]);
      }
    }
    if (!items.length) { split.style.display = 'none'; return; }
    split.style.display = '';
    /* 全部项搬进编辑区 */
    for (i = 0; i < items.length; i++) editEl.appendChild(items[i]);
    /* 选哪一项：记住的选择 > 刚添加的新项 > 第一项 */
    var titles = [];
    for (i = 0; i < items.length; i++) titles.push(itemTitle(items[i]));
    var sel = -1;
    if (!firstScan && prevCount[id] != null && items.length > prevCount[id]) sel = items.length - 1;
    if (sel < 0) sel = titles.indexOf(selKeys[id]);
    if (sel < 0) {
      for (i = 0; i < items.length; i++) {
        var bodies = items[i].getElementsByClassName('fold-body');
        if (bodies.length && bodies[0].style.display !== 'none' && !firstScan) { sel = i; break; }
      }
    }
    if (sel < 0) sel = 0;
    selKeys[id] = titles[sel];
    prevCount[id] = items.length;
    /* 重建左列表 */
    listEl.innerHTML = '';
    var lh = document.createElement('div');
    lh.className = 'split-list-h';
    lh.textContent = '点一项，右边改（共 ' + items.length + ' 项）';
    listEl.appendChild(lh);
    for (i = 0; i < items.length; i++) {
      (function (idx) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'split-btn' + (idx === sel ? ' on' : '');
        var st = itemStatus(items[idx]);
        b.innerHTML = '';
        var tx = document.createElement('span');
        tx.className = 'split-btn-tx';
        tx.textContent = titles[idx];
        b.appendChild(tx);
        if (st) {
          var se = document.createElement('span');
          se.className = 'split-btn-st' + (st === '已关' ? ' off' : '');
          se.textContent = st;
          b.appendChild(se);
        }
        b.onclick = function () {
          selKeys[id] = titles[idx];
          selectItem(id, idx);
        };
        listEl.appendChild(b);
      })(i);
    }
    selectItem(id, sel);
  }
  function selectItem(id, sel) {
    var box = document.getElementById(id);
    if (!box) return;
    var split = null, i;
    for (i = 0; i < box.childNodes.length; i++) {
      if (box.childNodes[i].nodeType === 1 && hasClass(box.childNodes[i], 'split')) split = box.childNodes[i];
    }
    if (!split) return;
    var listEl = split.childNodes[0], editEl = split.childNodes[1];
    var items = [];
    for (i = 0; i < editEl.childNodes.length; i++) {
      if (isSplitItem(editEl.childNodes[i])) items.push(editEl.childNodes[i]);
    }
    var btns = listEl.getElementsByClassName('split-btn');
    for (i = 0; i < items.length; i++) {
      var on = (i === sel);
      items[i].style.display = on ? '' : 'none';
      if (btns[i]) btns[i].className = 'split-btn' + (on ? ' on' : '');
      if (on) {
        /* 选中项展开编辑体，头部行隐藏（标题在左列表） */
        var fb = items[i].getElementsByClassName('fold-body');
        if (fb.length) fb[0].style.display = 'block';
        var fh = items[i].getElementsByClassName('fold-head');
        if (fh.length) fh[0].style.display = 'none';
        var pb = items[i].getElementsByClassName('prod-body');
        if (pb.length) pb[0].style.display = 'block';
        var ph = items[i].getElementsByClassName('prod-head');
        if (ph.length) ph[0].style.display = 'none';
      }
    }
  }
  function splitAll() {
    var ids = ['siteForm', 'products', 'gallery', 'segmentsForm',
               'pageForm', 'news', 'contactForm', 'footerForm'];
    for (var i = 0; i < ids.length; i++) splitContainer(ids[i]);
  }

  var observer = null, busy = false;
  function transform() {
    if (busy) return;
    busy = true;
    if (observer) observer.disconnect();
    try {
      foldItems();
      foldSections('pageForm');
      foldSections('footerForm');
      foldChunks('siteForm');
      /* 关于页全部字段一页展开+实时预览,不折叠不左右列表 */
      foldChunks('contactForm');
      foldChunks('products');
      foldChunks('footerForm');
      foldMessages();
      splitAll();
    } catch (e) { /* 折叠失败也不能挡住后台使用 */ }
    firstScan = false;
    busy = false;
    if (observer) observer.observe(document.body, { childList: true, subtree: true });
  }
  transform();
  if (window.MutationObserver) {
    observer = new MutationObserver(function () { transform(); });
    observer.observe(document.body, { childList: true, subtree: true });
  }
  show('panel-site');
})();
