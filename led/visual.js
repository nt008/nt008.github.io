/* FANXSTAR 可视化编辑模式：官网原页点哪里编辑哪里。
   进入方式：后台右上角「🎨 可视化编辑」，或直接打开 index.html?edit=1（要输后台密码）。
   与原后台共用同一份配置（localStorage fanxstar_config_v1），原后台原样保留、照常能用。
   改文字/换图/开关/增删都自动保存到本机浏览器（和后台「保存并生效」同一效果），点错可撤销。
   背景层（粒子/光束/点阵/探照灯）不可编辑，和原后台一致。老语法，360 兼容模式可用。 */
(function () {
  if (!/[?&]edit=1(&|$)/.test(location.search)) return;
  var KEY = window.KEY || "fanxstar_config_v1";
  var undoStack = [];
  var saveDirty = false;
  var saveTimer = null, saveSeq = 0;
  var editingEl = null;
  var popPath = "", popLabel = "";
  var imgTarget = null;

  function $(id) { return document.getElementById(id); }
  function on(v) { return v !== false && v !== "0" && v !== 0; }
  function esc(s) { return String(s == null ? "" : s); }
  function getPath(p) {
    var a = p.split("."), o = window.cfg;
    for (var i = 0; i < a.length; i++) { if (o == null) return undefined; o = o[a[i]]; }
    return o;
  }
  function setPath(p, v) {
    var a = p.split("."), o = window.cfg;
    for (var i = 0; i < a.length - 1; i++) o = o[a[i]];
    o[a[a.length - 1]] = v;
  }
  function cleanCfg(v, d) {
    d = d || 0;
    if (d > 6) return null;
    if (typeof v === "boolean" || typeof v === "number") return v;
    if (typeof v === "string") return v.indexOf("data:image/") === 0 ? v.slice(0, 1500000) : v.slice(0, 2000);
    var i, o;
    if (Object.prototype.toString.call(v) === "[object Array]") {
      o = [];
      for (i = 0; i < Math.min(v.length, 100); i++) o.push(cleanCfg(v[i], d + 1));
      return o;
    }
    if (v && typeof v === "object") {
      o = {};
      for (var k in v) {
        if (Object.prototype.hasOwnProperty.call(v, k) && /^[a-zA-Z0-9_]+$/.test(k)) o[k] = cleanCfg(v[k], d + 1);
      }
      return o;
    }
    return null;
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(cleanCfg(window.cfg)));
      saveDirty = false;
      if (saveTimer) clearTimeout(saveTimer);
      var mySeq = ++saveSeq;
      saveTimer = setTimeout(function () {
        var pw = "";
        try { pw = localStorage.getItem("led_admin_pw") || ""; } catch (e) {}
        if (!pw) return;
        var x = new XMLHttpRequest();
        x.open("POST", "/api/led-site-admin", true);
        x.setRequestHeader("Content-Type", "application/json");
        x.onreadystatechange = function () {
          if (x.readyState !== 4) return;
          if (mySeq !== saveSeq) return;
          var j = {}; try { j = JSON.parse(x.responseText); } catch (e) {}
          if (j.ok) {
            try { localStorage.setItem("fanxstar_draft_updated", j.draft ? j.draft.updated : ""); } catch (e) {}
            setState("已自动保存到服务器草稿，点“发布上线”访客才能看到", false);
          } else setState("⚠️ 服务器草稿保存失败：" + (j.error || "网络不通") + "（本机已保存）", true);
        };
        x.onerror = function () { setState("⚠️ 服务器草稿保存失败：网络不通（本机已保存）", true); };
        x.send(JSON.stringify({ password: pw, action: "saveDraft", config: cleanCfg(window.cfg) }));
      }, 600);
      var t = new Date();
      function p2(n) { return (n < 10 ? "0" : "") + n; }
      setState("已自动保存 " + p2(t.getHours()) + ":" + p2(t.getMinutes()) + ":" + p2(t.getSeconds()), false);
      return true;
    } catch (e) {
      saveDirty = true;
      setState("⚠️ 图片太多太大了存不下，少换几张大图", true);
      return false;
    }
  }
  function setState(text, isErr) {
    var s = $("veState");
    if (!s) return;
    s.textContent = text;
    s.className = "ve-state" + (isErr ? " ve-err" : "");
  }
  function toast(text) {
    var t = $("veToast");
    if (!t) return;
    t.textContent = text;
    t.style.display = "block";
    if (t._timer) clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.style.display = "none"; }, 2600);
  }
  function snapshot() {
    try {
      undoStack.push(JSON.stringify(window.cfg));
      if (undoStack.length > 25) undoStack.shift();
      try { sessionStorage.setItem("ve_undo", JSON.stringify(undoStack.slice(-8))); } catch (e) {}
    } catch (e) {}
  }
  function reloadKeep(scrollToId) {
    try {
      sessionStorage.setItem("ve_scroll", String(window.pageYOffset || document.documentElement.scrollTop || 0));
      if (scrollToId) sessionStorage.setItem("ve_scroll_to", scrollToId);
      else sessionStorage.removeItem("ve_scroll_to");
    } catch (e) {}
    location.reload();
  }
  function doUndo() {
    if (!undoStack.length) { toast("没有可撤销的修改了"); return; }
    var prev = undoStack.pop();
    try { sessionStorage.setItem("ve_undo", JSON.stringify(undoStack.slice(-8))); } catch (e) {}
    try { window.cfg = JSON.parse(prev); } catch (e) { toast("撤销失败"); return; }
    if (save()) { toast("已撤销上一步"); reloadKeep(); }
  }

  /* ---------- 登录验证：和原后台同一个密码、同一个接口 ---------- */
  function loadCss() {
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "visual.css?v=20261226ve1";
    document.getElementsByTagName("head")[0].appendChild(l);
  }
  function checkPw(pw, cb) {
    if (location.protocol === "file:") { cb(true, ""); return; }
    var x = new XMLHttpRequest();
    x.open("POST", "/api/led-admin-check", true);
    x.setRequestHeader("Content-Type", "application/json");
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var j = {};
      try { j = JSON.parse(x.responseText); } catch (e) {}
      if (x.status >= 200 && x.status < 300 && j.ok) cb(true, "");
      else cb(false, j.error || (x.status === 401 ? "密码不对" : "验证失败，检查网络后再试"));
    };
    x.onerror = function () { cb(false, "网络不通，验证不了密码"); };
    x.send(JSON.stringify({ password: pw }));
  }
  function showGate(msg) {
    var g = document.createElement("div");
    g.className = "ve-gate";
    g.innerHTML = '<div class="ve-gate-box"><h2>🎨 可视化编辑</h2>' +
      '<p>输入后台密码进入。进去后就是官网原样，点文字改文字、点图片换图片，改完自动保存。</p>' +
      '<input id="vePw" type="password" placeholder="后台密码" autocomplete="current-password">' +
      '<p class="ve-gate-err" id="veGateErr"></p>' +
      '<button type="button" id="veGateBtn">进入可视化编辑</button>' +
      '<button type="button" id="veGateBack" style="background:#33506a">返回官网</button></div>';
    document.body.appendChild(g);
    if (msg) $("veGateErr").textContent = msg;
    function go() {
      var pw = $("vePw").value.replace(/^\s+|\s+$/g, "");
      if (!pw) { $("veGateErr").textContent = "请先输入密码"; return; }
      $("veGateErr").textContent = "正在验证…";
      checkPw(pw, function (ok, err) {
        if (!ok) { $("veGateErr").textContent = "❌ " + err; return; }
        try { localStorage.setItem("led_admin_pw", pw); } catch (e) {}
        g.parentNode.removeChild(g);
        init();
      });
    }
    $("veGateBtn").onclick = go;
    $("veGateBack").onclick = function () { location.href = "index.html"; };
    $("vePw").addEventListener("keydown", function (e) { if ((e.keyCode || e.which) === 13) go(); });
    setTimeout(function () { try { $("vePw").focus(); } catch (e) {} }, 60);
  }
  loadCss();
  var savedPw = "";
  try { savedPw = localStorage.getItem("led_admin_pw") || ""; } catch (e) {}
  if (savedPw) {
    checkPw(savedPw, function (ok) {
      if (ok) init();
      else { try { localStorage.removeItem("led_admin_pw"); } catch (e) {} showGate("登录已过期，请重新输入后台密码"); }
    });
  } else {
    showGate("");
  }

  /* ---------- 工具条 / 板块开关面板 / 长文编辑框 ---------- */
  function init() {
    document.body.className += " ve-on";
    var bar = document.createElement("div");
    bar.className = "ve-bar";
    bar.id = "veBar";
    bar.innerHTML = '<div class="ve-title">🎨 可视化编辑中<small>点文字改文字 · 点图片换图片 · 卡片右上角可删/隐藏 · 改完自动保存</small></div>' +
      '<div class="ve-btns">' +
      '<button type="button" id="vePanelBtn">🧩 板块开关</button>' +
      '<button type="button" id="veUndoBtn" class="ve-gray">↩ 撤销</button>' +
      '<button type="button" id="veAdminBtn" class="ve-gray">回原后台</button>' +
      '<button type="button" id="vePublishBtn">🚀 发布上线</button>' +
      '<button type="button" id="veExitBtn">✓ 完成，看官网</button></div>' +
      '<div class="ve-state" id="veState">改完自动保存</div>';
    document.body.appendChild(bar);
    var panel = document.createElement("div");
    panel.className = "ve-panel";
    panel.id = "vePanel";
    document.body.appendChild(panel);
    var pop = document.createElement("div");
    pop.className = "ve-pop";
    pop.id = "vePop";
    pop.innerHTML = '<h3 id="vePopTitle">编辑</h3><textarea id="vePopText"></textarea>' +
      '<div class="ve-pop-btns"><button type="button" class="ve-gray" id="vePopCancel">取消</button>' +
      '<button type="button" id="vePopOk">确定</button></div>';
    document.body.appendChild(pop);
    var toastEl = document.createElement("div");
    toastEl.className = "ve-toast";
    toastEl.id = "veToast";
    document.body.appendChild(toastEl);
    var inlineBar = document.createElement("div");
    inlineBar.className = "ve-inline-bar";
    inlineBar.id = "veInlineBar";
    inlineBar.innerHTML = '<button type="button" id="veInlineOk">✓ 确定</button><button type="button" class="ve-gray" id="veInlineCancel">取消</button>';
    document.body.appendChild(inlineBar);
    var file = document.createElement("input");
    file.type = "file";
    file.accept = "image/*";
    file.id = "veFile";
    file.style.display = "none";
    document.body.appendChild(file);
    file.addEventListener("change", onPickImage);
    try {
      var stack = JSON.parse(sessionStorage.getItem("ve_undo") || "[]");
      if (stack && stack.length) undoStack = stack;
    } catch (e) {}
    buildPanel();
    annotate();
    bindEvents();
    fitBar();
    if (window.addEventListener) window.addEventListener("resize", fitBar);
    restoreScroll();
    var pubBtn = $("vePublishBtn");
    if (pubBtn) pubBtn.onclick = function () {
      if (!confirm("确定发布上线？发布后所有访客刷新官网就能看到新内容。")) return;
      var pw = "";
      try { pw = localStorage.getItem("led_admin_pw") || ""; } catch (e) {}
      pubBtn.disabled = true; pubBtn.textContent = "正在发布…";
      var x = new XMLHttpRequest();
      x.open("POST", "/api/led-site-admin", true);
      x.setRequestHeader("Content-Type", "application/json");
      x.onreadystatechange = function () {
        if (x.readyState !== 4) return;
        pubBtn.disabled = false; pubBtn.textContent = "🚀 发布上线";
        var j = {}; try { j = JSON.parse(x.responseText); } catch (e) {}
        if (j.ok) { setState("✅ 已发布上线，所有访客刷新官网即可看到", false); toast("已发布上线"); }
        else setState("⚠️ 发布失败：" + (j.error || "网络不通"), true);
      };
      x.onerror = function () { pubBtn.disabled = false; pubBtn.textContent = "🚀 发布上线"; setState("⚠️ 发布失败：网络不通", true); };
      x.send(JSON.stringify({ password: pw, action: "publish", config: cleanCfg(window.cfg) }));
    };
    toast("可视化编辑：点哪里改哪里，改完自动保存到草稿，点发布上线访客才能看到");
  }
  function fitBar() {
    var bar = $("veBar");
    if (!bar) return;
    var h = bar.offsetHeight || 54;
    document.body.style.paddingTop = h + "px";
    var hd = $("header");
    if (hd) hd.style.top = h + "px";
    var panel = $("vePanel");
    if (panel) panel.style.top = (h + 8) + "px";
  }
  function restoreScroll() {
    var to = "", y = 0;
    try {
      to = sessionStorage.getItem("ve_scroll_to") || "";
      y = parseInt(sessionStorage.getItem("ve_scroll") || "0", 10) || 0;
      sessionStorage.removeItem("ve_scroll_to");
      sessionStorage.removeItem("ve_scroll");
    } catch (e) {}
    setTimeout(function () {
      var t = to && $(to);
      if (t) {
        var r = t.getBoundingClientRect();
        window.scrollTo(0, (window.pageYOffset || 0) + r.top - 130);
      } else if (y) window.scrollTo(0, y);
    }, 80);
  }
  var SECTION_SWITCHES = [
    ["sections.segments", "五大业务板块"], ["sections.products", "核心产品"], ["showcase.enabled", "产品展示"],
    ["sections.apps", "应用场景"], ["sections.about", "关于公司"], ["sections.news", "新闻动态"],
    ["sections.cta", "咨询横幅"], ["sections.contact", "联系区"], ["sections.footer", "页脚"],
    ["sections.stats", "首页数字条"], ["sections.highlights", "关于亮点"], ["sections.advantages", "优势卡片"],
    ["sections.solutions", "解决方案卡"], ["sections.gallery", "应用场景图"], ["sections.applications", "应用标签"],
    ["marquee.enabled", "首页滚动字条"], ["footerPlus.enabled", "页脚浅色区（优势/链接/多二维码）"],
    ["footerPlus.advantagesEnabled", "页脚优势条"], ["footerPlus.linksEnabled", "页脚链接栏目"],
    ["footerPlus.qrsEnabled", "页脚多二维码"]
  ];
  var IMAGE_SWITCHES = [
    ["site.logoEnabled", "左上角 Logo"], ["site.heroImageEnabled", "首页大图"],
    ["about.imageEnabled", "关于配图"], ["about.badgeEnabled", "关于年份徽章"],
    ["contact.floatQrEnabled", "右侧悬浮二维码"], ["contact.qrEnabled", "底部二维码"]
  ];
  var CONTACT_SWITCHES = [
    ["contact.addressEnabled", "地址"], ["contact.personEnabled", "联系人"], ["contact.phoneEnabled", "电话"],
    ["contact.mobileEnabled", "手机号"], ["contact.wechatEnabled", "微信号"], ["contact.qqEnabled", "QQ号"],
    ["contact.emailEnabled", "邮箱"], ["contact.zipEnabled", "邮编"], ["contact.hoursEnabled", "工作时间"]
  ];
  function buildPanel() {
    var panel = $("vePanel");
    var cfg = window.cfg;
    var html = "<h3>🧩 板块开关</h3><p class=\"ve-note\">关掉的板块官网不显示，在这里随时打开。隐藏后页面上看不到它，就靠这里恢复。</p>";
    html += "<h4>整块板块</h4>";
    var i;
    for (i = 0; i < SECTION_SWITCHES.length; i++) {
      html += '<label><input type="checkbox" data-ve-switch="' + SECTION_SWITCHES[i][0] + '"' +
        (on(getPath(SECTION_SWITCHES[i][0])) ? " checked" : "") + ">" + SECTION_SWITCHES[i][1] + "</label>";
    }
    html += "<h4>图片与二维码</h4>";
    for (i = 0; i < IMAGE_SWITCHES.length; i++) {
      html += '<label><input type="checkbox" data-ve-switch="' + IMAGE_SWITCHES[i][0] + '"' +
        (on(getPath(IMAGE_SWITCHES[i][0])) ? " checked" : "") + ">" + IMAGE_SWITCHES[i][1] + "</label>";
    }
    html += "<h4>联系方式每一项</h4>";
    for (i = 0; i < CONTACT_SWITCHES.length; i++) {
      html += '<label><input type="checkbox" data-ve-switch="' + CONTACT_SWITCHES[i][0] + '"' +
        (on(getPath(CONTACT_SWITCHES[i][0])) ? " checked" : "") + ">" + CONTACT_SWITCHES[i][1] + "</label>";
    }
    html += '<h4>浏览器页面标题</h4><input type="text" id="veSiteTitle" value="">' +
      '<p class="ve-note">留言、访客统计、改密码、备份恢复在原后台里，点工具条「回原后台」。</p>' +
      '<div style="text-align:right"><button type="button" id="vePanelClose">关闭</button></div>';
    panel.innerHTML = html;
    var titleInput = $("veSiteTitle");
    titleInput.value = cfg.site.title || "";
    titleInput.addEventListener("change", function () {
      snapshot();
      cfg.site.title = titleInput.value;
      document.title = titleInput.value;
      save();
      toast("页面标题已保存");
    });
    var boxes = panel.getElementsByTagName("input");
    for (i = 0; i < boxes.length; i++) {
      if (boxes[i].getAttribute("data-ve-switch")) {
        boxes[i].addEventListener("change", onSwitchChange);
      }
    }
    $("vePanelClose").onclick = function () { panel.style.display = "none"; };
  }
  function onSwitchChange() {
    var path = this.getAttribute("data-ve-switch");
    snapshot();
    setPath(path, this.checked);
    save();
    applyVisibility();
    toast(this.checked ? "已显示" : "已隐藏，可在「板块开关」里恢复");
  }
  function showEl(id, v) { var e = $(id); if (e) e.style.display = on(v) ? "" : "none"; }
  function applyVisibility() {
    var cfg = window.cfg, sec = cfg.sections || {};
    showEl("segmentsSec", sec.segments); showEl("products", sec.products);
    showEl("showcase", !cfg.showcase || cfg.showcase.enabled);
    showEl("apps", sec.apps); showEl("about", sec.about); showEl("news", sec.news);
    showEl("ctaBand", sec.cta); showEl("contact", sec.contact); showEl("footerSec", sec.footer);
    showEl("footPlus", cfg.footerPlus && cfg.footerPlus.enabled && on(sec.footer));
    showEl("stats", sec.stats); showEl("highlights", sec.highlights);
    showEl("advGrid", sec.advantages); showEl("solutionGrid", sec.solutions);
    showEl("appsBox", sec.applications); showEl("galleryBox", sec.gallery);
    showEl("marqueeBox", cfg.marquee && cfg.marquee.enabled);
    showEl("heroPhoto", cfg.site.heroImageEnabled);
    showEl("aboutPhoto", cfg.about.imageEnabled);
    showEl("aboutBadge", cfg.about.badgeEnabled);
    showEl("logoBox", cfg.site.logoEnabled);
    showEl("floatQr", cfg.contact.floatQrEnabled);
    showEl("navProducts", sec.products); showEl("footProducts", sec.products);
    showEl("navApps", sec.apps); showEl("footApps", sec.apps);
    showEl("navAbout", sec.about); showEl("footAbout", sec.about);
    showEl("navNews", sec.news); showEl("navCta", sec.contact);
    showEl("navShowcase", !cfg.showcase || cfg.showcase.enabled);
    refreshContactRows();
  }
  function refreshContactRows() {
    var ids = ["address", "person", "phone", "mobile", "wechat", "qq", "email", "zip", "hours"];
    for (var i = 0; i < ids.length; i++) {
      var e = $(ids[i]);
      if (!e || !e.parentNode) continue;
      var enabled = on(getPath("contact." + ids[i] + "Enabled"));
      e.parentNode.style.display = enabled ? "" : "none";
      if (enabled && !esc(getPath("contact." + ids[i]))) {
        e.textContent = "（点击填写）";
        if (e.className.indexOf("ve-empty") < 0) e.className += " ve-empty";
      }
    }
  }

  /* ---------- 标注可点选区域 ---------- */
  function markText(elm, path, label) {
    if (!elm) return;
    elm.setAttribute("data-ve-path", path);
    elm.setAttribute("data-ve-label", label);
    if (elm.className.indexOf("ve-text") < 0) elm.className += (elm.className ? " " : "") + "ve-text";
    elm.title = "点击编辑：" + label;
  }
  function markImg(elm, path, label, w, h, fit) {
    if (!elm) return;
    elm.setAttribute("data-ve-img", path);
    elm.setAttribute("data-ve-label", label);
    elm.setAttribute("data-ve-w", w);
    elm.setAttribute("data-ve-h", h);
    if (fit) elm.setAttribute("data-ve-fit", "1");
    if (elm.className.indexOf("ve-img") < 0) elm.className += (elm.className ? " " : "") + "ve-img";
    elm.title = "点击换图：" + label + "（自动裁成 " + w + "×" + h + "）";
  }
  function enabledIdx(arr) {
    var out = [];
    for (var i = 0; i < (arr || []).length; i++) if (on(arr[i].enabled)) out.push(i);
    return out;
  }
  function kids(elm, cls) {
    var out = [], all = elm ? elm.getElementsByClassName(cls) : [];
    for (var i = 0; i < all.length; i++) out.push(all[i]);
    return out;
  }
  function directKids(elm) {
    var out = [];
    if (!elm) return out;
    for (var i = 0; i < elm.childNodes.length; i++) {
      if (elm.childNodes[i].nodeType === 1) out.push(elm.childNodes[i]);
    }
    return out;
  }
  function addTools(card, arrPath, idx, name, canHide, canMove) {
    if (!card || card.getAttribute("data-ve-tools")) return;
    card.setAttribute("data-ve-tools", "1");
    if (card.className.indexOf("ve-card") < 0) card.className += " ve-card";
    var box = document.createElement("div");
    box.className = "ve-tools";
    function btn(text, cls, fn) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = text;
      if (cls) b.className = cls;
      b.onclick = function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        fn();
      };
      box.appendChild(b);
    }
    if (canMove) {
      btn("↑", "", function () { moveItem(arrPath, idx, -1); });
      btn("↓", "", function () { moveItem(arrPath, idx, 1); });
    }
    if (canHide) btn("隐藏", "", function () {
      snapshot();
      setPath(arrPath + "." + idx + ".enabled", false);
      save();
      toast("已隐藏「" + name + "」，在原后台可恢复显示");
      reloadKeep();
    });
    btn("删除", "ve-del", function () {
      if (!confirm("确定删除「" + name + "」？删错了点工具条「撤销」可恢复。")) return;
      snapshot();
      getPath(arrPath).splice(idx, 1);
      save();
      toast("已删除「" + name + "」");
      reloadKeep();
    });
    card.appendChild(box);
  }
  function moveItem(arrPath, idx, dir) {
    var arr = getPath(arrPath), j = idx + dir;
    if (j < 0 || j >= arr.length) { toast(dir < 0 ? "已经是第一个了" : "已经是最后一个了"); return; }
    snapshot();
    var tmp = arr[idx]; arr[idx] = arr[j]; arr[j] = tmp;
    save();
    reloadKeep();
  }
  function addTile(container, label, cls, fn) {
    if (!container) return;
    var d = document.createElement("div");
    d.className = "ve-add" + (cls ? " " + cls : "");
    d.textContent = "＋ " + label;
    d.title = "点击添加";
    d.onclick = function () { snapshot(); fn(); save(); toast("已添加，点它就能改"); };
    container.appendChild(d);
  }
  function sectionChip(elm, name, hidePath, btnText) {
    if (!elm || elm.getAttribute("data-ve-chip")) return;
    elm.setAttribute("data-ve-chip", "1");
    if (elm.className.indexOf("ve-sec") < 0) elm.className += " ve-sec";
    var chip = document.createElement("div");
    chip.className = "ve-chip";
    chip.innerHTML = "";
    chip.appendChild(document.createTextNode(name));
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = btnText || "隐藏整块";
    b.onclick = function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      snapshot();
      setPath(hidePath, false);
      save();
      applyVisibility();
      syncPanel();
      toast("已隐藏「" + name + "」，在「板块开关」里恢复");
    };
    chip.appendChild(b);
    elm.appendChild(chip);
  }
  function syncPanel() {
    var panel = $("vePanel");
    if (!panel) return;
    var boxes = panel.getElementsByTagName("input");
    for (var i = 0; i < boxes.length; i++) {
      var p = boxes[i].getAttribute("data-ve-switch");
      if (p) boxes[i].checked = on(getPath(p));
    }
  }
  function annotate() {
    var cfg = window.cfg;
    var idMap = {
      brand: ["site.brand", "左上角公司名"], brandSub: ["site.brandSub", "左上角英文小字"],
      slogan: ["site.slogan", "首页小标题"], heroText: ["site.heroText", "首页介绍"],
      heroButton: ["site.heroButton", "首页主按钮文字"], heroButton2: ["site.heroButton2", "首页副按钮文字"],
      heroCaption: ["site.heroCaption", "首页大图说明"], heroChip1: ["site.heroChip1", "大图标签1"],
      heroChip2: ["site.heroChip2", "大图标签2"], aboutTitle: ["about.title", "关于标题"],
      aboutText: ["about.text", "关于介绍"], aboutCaption: ["about.caption", "关于配图说明"],
      aboutBadgeValue: ["about.badgeValue", "徽章大字"], aboutBadgeLabel: ["about.badgeLabel", "徽章小字"],
      company: ["site.company", "公司全称"], address: ["contact.address", "地址"],
      person: ["contact.person", "联系人"], phone: ["contact.phone", "电话"],
      mobile: ["contact.mobile", "手机号"], wechat: ["contact.wechat", "微信号"],
      qq: ["contact.qq", "QQ号"], email: ["contact.email", "邮箱"],
      zip: ["contact.zip", "邮编"], hours: ["contact.hours", "工作时间"],
      footerBrand: ["footerBrand", "页脚品牌名"], footerDesc: ["footerDesc", "页脚介绍"],
      footer: ["footer", "页脚版权"], qrText: ["contact.qrText", "底部二维码文字"],
      floatQrText: ["contact.floatQrText", "悬浮二维码文字"],
      ctaTitle: ["cta.title", "咨询横幅标题"], ctaText: ["cta.text", "咨询横幅说明"],
      ctaButton: ["cta.button", "咨询横幅按钮"], showcaseTitle: ["showcase.title", "产品展示标题"],
      showcaseDesc: ["showcase.desc", "产品展示说明"]
    };
    var id;
    for (id in idMap) markText($(id), idMap[id][0], idMap[id][1]);
    var headIds = ["segEyebrow", "segTitle", "segDesc", "productsEyebrow", "productsTitle", "productsDesc",
      "appsEyebrow", "appsTitle", "appsDesc", "newsEyebrow", "newsTitle",
      "contactEyebrow", "contactTitle", "contactIntro", "formTitle", "formDesc"];
    for (var h = 0; h < headIds.length; h++) markText($(headIds[h]), "headings." + headIds[h], "栏目标题/说明");
    var navMap = { navProducts: "products", navShowcase: "showcase", navApps: "apps", navAbout: "about", navNews: "news", navCta: "cta", footProducts: "products", footApps: "apps", footAbout: "about", footContact: "cta" };
    for (id in navMap) markText($(id), "nav." + navMap[id], "导航文字");
    var ht = $("heroTitle");
    if (ht) {
      ht.setAttribute("data-ve-special", "heroTitle");
      ht.className += " ve-text";
      ht.title = "点击编辑：首页大标题";
    }
    var mq = $("marqueeBox");
    if (mq) {
      mq.setAttribute("data-ve-special", "marquee");
      mq.className += " ve-text";
      mq.title = "点击编辑：滚动字条内容";
    }
    markImg($("heroImage"), "site.heroImage", "首页大图", 1100, 1067, false);
    markImg($("aboutImage"), "about.image", "关于配图", 1100, 900, false);
    markImg($("logoImage"), "site.logoImage", "Logo 图片", 600, 600, true);
    var logoBox = $("logoBox");
    if (logoBox) {
      logoBox.setAttribute("data-ve-img", "site.logoImage");
      logoBox.setAttribute("data-ve-label", "Logo 图片");
      logoBox.setAttribute("data-ve-w", "600");
      logoBox.setAttribute("data-ve-h", "600");
      logoBox.setAttribute("data-ve-fit", "1");
      logoBox.className += " ve-img";
      logoBox.title = "点击换图：Logo 图片";
    }
    markImg($("qrImage"), "contact.qrImage", "底部二维码", 600, 600, true);
    markImg($("floatQrImage"), "contact.floatQrImage", "悬浮二维码", 600, 600, true);
    annotateLists();
    annotateShowcase();
    var chips = [
      ["segmentsSec", "五大业务板块", "sections.segments"], ["products", "核心产品", "sections.products"],
      ["showcase", "产品展示", "showcase.enabled"], ["apps", "应用场景", "sections.apps"],
      ["about", "关于公司", "sections.about"], ["news", "新闻动态", "sections.news"],
      ["ctaBand", "咨询横幅", "sections.cta"], ["contact", "联系区", "sections.contact"],
      ["footPlus", "页脚浅色区", "footerPlus.enabled"], ["footerSec", "页脚", "sections.footer"]
    ];
    for (var c = 0; c < chips.length; c++) sectionChip($(chips[c][0]), chips[c][1], chips[c][2]);
    var hero = document.getElementsByClassName("hero")[0];
    sectionChip(hero, "首页首屏", "site.heroImageEnabled", "隐藏大图");
    refreshContactRows();
    void cfg;
  }
  function annotateLists() {
    var cfg = window.cfg, i, j, cards, idxs;
    /* 首页数字条 */
    cards = directKids($("stats"));
    for (i = 0; i < cards.length && i < (cfg.stats || []).length; i++) {
      markText(cards[i].getElementsByTagName("b")[0], "stats." + i + ".value", "数字大字");
      markText(cards[i].getElementsByTagName("span")[0], "stats." + i + ".label", "数字小字");
      addTools(cards[i], "stats", i, cfg.stats[i].value || "数字条", false, true);
    }
    addTile($("stats"), "添加数字", "ve-add-small", function () {
      cfg.stats.push({ value: "新数字", label: "说明" }); reloadKeep("stats");
    });
    /* 业务板块图 */
    idxs = enabledIdx(cfg.segments);
    cards = kids($("segRow"), "segTile");
    for (i = 0; i < cards.length && i < idxs.length; i++) {
      j = idxs[i];
      markImg(cards[i].getElementsByTagName("img")[0], "segments." + j + ".image", "板块图片", 760, 980, false);
      markText(cards[i].getElementsByTagName("b")[0], "segments." + j + ".title", "板块标题");
      markText(cards[i].getElementsByTagName("small")[0], "segments." + j + ".small", "板块小字");
      addTools(cards[i], "segments", j, cfg.segments[j].title || "板块图", true, true);
    }
    addTile($("segRow"), "添加板块图", "", function () {
      cfg.segments.push({ image: "images/product-linear.webp", title: "新板块", small: "说明文字", href: "#products", enabled: true });
      reloadKeep("segmentsSec");
    });
    /* 核心产品 */
    idxs = enabledIdx(cfg.products);
    cards = kids($("productGrid"), "pcard");
    for (i = 0; i < cards.length && i < idxs.length; i++) {
      j = idxs[i];
      markImg(kids(cards[i], "pimg")[0], "products." + j + ".image", "产品图片", 916, 410, false);
      markText(kids(cards[i], "tag")[0], "products." + j + ".tag", "产品亮点");
      markText(cards[i].getElementsByTagName("h3")[0], "products." + j + ".name", "产品名");
      var ps = cards[i].getElementsByTagName("p");
      markText(ps[1], "products." + j + ".desc", "产品描述");
      markText(kids(cards[i], "spec")[0], "products." + j + ".spec", "产品规格");
      addTools(cards[i], "products", j, cfg.products[j].name || "产品", true, true);
    }
    addTile($("productGrid"), "添加产品", "", function () {
      cfg.products.push({ name: "新产品", cat: "工矿照明", model: "FX-001", image: "images/product-linear.webp", tag: "亮点", desc: "产品介绍", spec: "规格", enabled: true });
      reloadKeep("products");
    });
    /* 应用标签 */
    cards = directKids($("appsBox"));
    for (i = 0; i < cards.length && i < (cfg.applications || []).length; i++) {
      markText(cards[i], "applications." + i, "应用标签");
    }
    addTile($("appsBox"), "添加标签", "ve-add-small", function () {
      cfg.applications.push("新标签"); reloadKeep("apps");
    });
    /* 解决方案卡 */
    cards = kids($("solutionGrid"), "solution");
    for (i = 0; i < cards.length && i < (cfg.solutions || []).length; i++) {
      markText(cards[i].getElementsByTagName("h3")[0], "solutions." + i + ".title", "方案标题");
      markText(cards[i].getElementsByTagName("p")[0], "solutions." + i + ".desc", "方案介绍");
      var pts = directKids(kids(cards[i], "points")[0]);
      for (j = 0; j < pts.length; j++) markText(pts[j], "solutions." + i + ".points." + j, "方案标签");
      addTools(cards[i], "solutions", i, cfg.solutions[i].title || "解决方案", false, true);
    }
    addTile($("solutionGrid"), "添加方案卡", "", function () {
      cfg.solutions.push({ title: "新方案", desc: "介绍", points: ["标签"] }); reloadKeep("apps");
    });
    /* 应用场景图 */
    idxs = enabledIdx(cfg.gallery);
    cards = directKids($("galleryBox"));
    for (i = 0; i < cards.length && i < idxs.length; i++) {
      j = idxs[i];
      markImg(cards[i].getElementsByTagName("img")[0], "gallery." + j + ".image", "场景图片", 1136, 528, false);
      markText(cards[i].getElementsByTagName("figcaption")[0], "gallery." + j + ".caption", "场景图说明");
      addTools(cards[i], "gallery", j, cfg.gallery[j].caption || "场景图", true, true);
    }
    addTile($("galleryBox"), "添加场景图", "ve-add-wide", function () {
      cfg.gallery.push({ image: "images/app-warehouse.webp", caption: "新场景", enabled: true });
      reloadKeep("apps");
    });
    /* 优势卡片 */
    cards = kids($("advGrid"), "card");
    for (i = 0; i < cards.length && i < (cfg.advantages || []).length; i++) {
      markText(cards[i].getElementsByTagName("h3")[0], "advantages." + i + ".title", "优势标题");
      markText(cards[i].getElementsByTagName("p")[0], "advantages." + i + ".text", "优势说明");
      addTools(cards[i], "advantages", i, cfg.advantages[i].title || "优势卡片", false, true);
    }
    addTile($("advGrid"), "添加优势卡", "", function () {
      cfg.advantages.push({ title: "新优势", text: "说明" }); reloadKeep("apps");
    });
    /* 关于亮点 */
    cards = directKids($("highlights"));
    for (i = 0; i < cards.length && i < (cfg.highlights || []).length; i++) {
      markText(cards[i].getElementsByTagName("b")[0], "highlights." + i + ".title", "亮点标题");
      markText(cards[i].getElementsByTagName("span")[0], "highlights." + i + ".text", "亮点说明");
      addTools(cards[i], "highlights", i, cfg.highlights[i].title || "关于亮点", false, true);
    }
    addTile($("highlights"), "添加亮点", "ve-add-wide", function () {
      cfg.highlights.push({ title: "新亮点", text: "说明" }); reloadKeep("about");
    });
    /* 新闻 */
    cards = kids($("newsGrid"), "ncard");
    for (i = 0; i < cards.length && i < (cfg.news || []).length; i++) {
      markText(kids(cards[i], "tag")[0], "news." + i + ".date", "新闻日期");
      markText(cards[i].getElementsByTagName("h3")[0], "news." + i + ".title", "新闻标题");
      markText(cards[i].getElementsByTagName("p")[1], "news." + i + ".text", "新闻内容");
      addTools(cards[i], "news", i, cfg.news[i].title || "新闻", false, true);
    }
    addTile($("newsGrid"), "添加新闻", "", function () {
      cfg.news.unshift({ date: new Date().toISOString().slice(0, 10), title: "新标题", text: "新闻内容" });
      reloadKeep("news");
    });
    /* 页脚优势条 */
    if (cfg.footerPlus) {
      idxs = enabledIdx(cfg.footerPlus.advantages);
      cards = kids($("footAdv"), "footAdvItem");
      for (i = 0; i < cards.length && i < idxs.length; i++) {
        j = idxs[i];
        markText(kids(cards[i], "footAdvIcon")[0], "footerPlus.advantages." + j + ".icon", "优势图标字");
        markText(cards[i].getElementsByTagName("b")[0], "footerPlus.advantages." + j + ".title", "页脚优势标题");
        markText(cards[i].getElementsByTagName("span")[0], "footerPlus.advantages." + j + ".text", "页脚优势小字");
        addTools(cards[i], "footerPlus.advantages", j, cfg.footerPlus.advantages[j].title || "页脚优势", true, true);
      }
      addTile($("footAdv"), "添加优势", "ve-add-small", function () {
        cfg.footerPlus.advantages.push({ icon: "光", title: "新优势", text: "说明文字", enabled: true });
        reloadKeep("footPlus");
      });
      /* 页脚链接栏目 */
      idxs = enabledIdx(cfg.footerPlus.columns);
      cards = kids($("footCols"), "footCol");
      for (i = 0; i < cards.length && i < idxs.length; i++) {
        j = idxs[i];
        markText(cards[i].getElementsByTagName("h3")[0], "footerPlus.columns." + j + ".title", "栏目标题");
        var linkIdx = enabledIdx(cfg.footerPlus.columns[j].links);
        var links = cards[i].getElementsByTagName("a");
        for (var k = 0; k < links.length && k < linkIdx.length; k++) {
          markText(links[k], "footerPlus.columns." + j + ".links." + linkIdx[k] + ".text", "链接文字");
        }
        addTools(cards[i], "footerPlus.columns", j, cfg.footerPlus.columns[j].title || "链接栏目", true, true);
      }
      /* 页脚多二维码 */
      idxs = enabledIdx(cfg.footerPlus.qrs);
      cards = kids($("footCols"), "footQrItem");
      for (i = 0; i < cards.length && i < idxs.length; i++) {
        j = idxs[i];
        markText(cards[i].getElementsByTagName("h3")[0], "footerPlus.qrs." + j + ".title", "二维码标题");
        markImg(cards[i].getElementsByTagName("img")[0], "footerPlus.qrs." + j + ".image", "二维码图片", 600, 600, true);
        markText(cards[i].getElementsByTagName("p")[0], "footerPlus.qrs." + j + ".text", "二维码小字");
        addTools(cards[i], "footerPlus.qrs", j, cfg.footerPlus.qrs[j].title || "二维码", true, true);
      }
      var footCols = $("footCols");
      if (footCols) {
        var row = document.createElement("div");
        row.style.cssText = "clear:both;padding-top:8px";
        footCols.appendChild(row);
        addTile(row, "添加链接栏目", "ve-add-small", function () {
          cfg.footerPlus.columns.push({ title: "新栏目", enabled: true, links: [{ text: "新链接", href: "#contact", enabled: true }] });
          reloadKeep("footPlus");
        });
        addTile(row, "添加二维码", "ve-add-small", function () {
          cfg.footerPlus.qrs.push({ title: "新二维码", image: "images/contact-qr.png", text: "扫码联系我们", enabled: true });
          reloadKeep("footPlus");
        });
      }
    }
  }
  function annotateShowcase() {
    var cfg = window.cfg;
    var tabs = $("showTabs");
    var cat = "全部";
    if (tabs) {
      var btns = tabs.getElementsByTagName("button");
      for (var b = 0; b < btns.length; b++) if (btns[b].className === "on") cat = btns[b].textContent;
    }
    var list = [];
    for (var i = 0; i < (cfg.products || []).length; i++) {
      if (!on(cfg.products[i].enabled)) continue;
      if (cat !== "全部" && (cfg.products[i].cat || "其他") !== cat) continue;
      list.push(i);
    }
    var cards = kids($("showGrid"), "showCard");
    for (var k = 0; k < cards.length && k < list.length; k++) {
      var j = list[k];
      markImg(cards[k].getElementsByTagName("img")[0], "products." + j + ".image", "产品图片", 916, 410, false);
      markText(kids(cards[k], "scat")[0], "products." + j + ".cat", "展示分类");
      markText(cards[k].getElementsByTagName("h3")[0], "products." + j + ".name", "产品名");
      var model = kids(cards[k], "model")[0];
      if (!model) {
        model = document.createElement("p");
        model.className = "model ve-empty";
        model.textContent = "（点击填写型号）";
        var body = kids(cards[k], "showBody")[0];
        var desc = kids(cards[k], "sdesc")[0];
        if (body) body.insertBefore(model, desc || null);
      }
      markText(model, "products." + j + ".model", "产品型号");
      markText(kids(cards[k], "sdesc")[0], "products." + j + ".desc", "产品描述");
      addTools(cards[k], "products", j, cfg.products[j].name || "产品", true, true);
    }
  }

  /* ---------- 点击编辑 ---------- */
  function closestVe(node, attr) {
    var n = node;
    while (n && n.nodeType === 1) {
      if (n.getAttribute && n.getAttribute(attr)) return n;
      n = n.parentNode;
    }
    return null;
  }
  function insideVeUi(node) {
    var n = node;
    while (n && n.nodeType === 1) {
      var c = n.className || "";
      if (typeof c === "string" && /(^|\s)(ve-bar|ve-panel|ve-pop|ve-tools|ve-chip|ve-add|ve-toast|ve-gate|ve-inline-bar)(\s|$)/.test(c)) return true;
      n = n.parentNode;
    }
    return false;
  }
  function bindEvents() {
    $("vePanelBtn").onclick = function () {
      var p = $("vePanel");
      p.style.display = p.style.display === "block" ? "none" : "block";
      syncPanel();
    };
    $("veUndoBtn").onclick = doUndo;
    $("veAdminBtn").onclick = function () { location.href = "admin.html"; };
    $("veExitBtn").onclick = function () {
      if (saveDirty && !confirm("有修改没存下（图片太大），确定退出吗？")) return;
      location.href = "index.html";
    };
    $("veInlineOk").addEventListener("mousedown", function (e) { if (e.preventDefault) e.preventDefault(); });
    $("veInlineCancel").addEventListener("mousedown", function (e) { if (e.preventDefault) e.preventDefault(); });
    $("veInlineOk").onclick = function () { commitInline(); };
    $("veInlineCancel").onclick = function () { cancelInline(); };
    $("vePopCancel").onclick = closePop;
    $("vePopOk").onclick = confirmPop;
    document.addEventListener("click", onDocClick, true);
    document.addEventListener("keydown", function (e) {
      var code = e.keyCode || e.which;
      if (code === 27) {
        closePop();
        var p = $("vePanel");
        if (p) p.style.display = "none";
        if (editingEl) cancelInline();
      }
      if ((e.ctrlKey || e.metaKey) && code === 90 && !editingEl) {
        if (e.preventDefault) e.preventDefault();
        doUndo();
      }
    }, true);
    var form = $("inquiry");
    if (form) {
      form.addEventListener("submit", function (e) {
        if (e.preventDefault) e.preventDefault();
        toast("编辑模式下不能提交留言，点「完成，看官网」后可正常留言");
      }, true);
      var inputs = form.getElementsByTagName("input");
      for (var i = 0; i < inputs.length; i++) inputs[i].readOnly = true;
      var tas = form.getElementsByTagName("textarea");
      for (var j = 0; j < tas.length; j++) tas[j].readOnly = true;
    }
    window.onbeforeunload = function () {
      if (saveDirty) return "有修改没存下，确定离开吗？";
    };
  }
  function onDocClick(e) {
    var t = e.target || e.srcElement;
    if (!t || insideVeUi(t)) return;
    if (editingEl && (t === editingEl || editingEl.contains(t))) return;
    if (editingEl) commitInline();
    /* 产品展示分类页签和手机菜单照常能点 */
    if (t.parentNode && t.parentNode.id === "showTabs") {
      setTimeout(annotateShowcase, 60);
      return;
    }
    if (t.id === "menu" || (t.parentNode && t.parentNode.id === "menu")) return;
    var special = closestVe(t, "data-ve-special");
    var imgEl = closestVe(t, "data-ve-img");
    var textEl = closestVe(t, "data-ve-path");
    /* 图片优先：板块图里点图换图，点标题改字 */
    if (imgEl && (t.tagName === "IMG" || imgEl.id === "logoBox")) {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      pickImage(imgEl);
      return;
    }
    if (special) {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      if (special.getAttribute("data-ve-special") === "heroTitle") {
        openPop("site.heroTitle", "首页大标题（可换行，第二行是彩色字）", window.cfg.site.heroTitle || "", special);
      } else {
        openPop("marquee.words", "滚动字条内容（用逗号隔开）", (window.cfg.marquee || {}).words || "", special);
      }
      return;
    }
    if (textEl) {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      startEdit(textEl);
      return;
    }
    if (imgEl) {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      pickImage(imgEl);
      return;
    }
    /* 其它链接/按钮在编辑模式下不跳转，免得点错跑掉 */
    var a = t;
    while (a && a.nodeType === 1 && a.tagName !== "A" && a.tagName !== "BUTTON") a = a.parentNode;
    if (a && a.nodeType === 1) {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      toast("编辑模式下链接不跳转，点文字或图片就能改");
    }
    /* 点卡片空白处选中，手机上也能露出删除/隐藏按钮 */
    var card = t;
    while (card && card.nodeType === 1 && !(typeof card.className === "string" && /(^|\s)ve-card(\s|$)/.test(card.className))) card = card.parentNode;
    var all = document.getElementsByClassName("ve-selected");
    for (var i = all.length - 1; i >= 0; i--) all[i].className = all[i].className.replace(/\s*ve-selected/g, "");
    if (card && card.nodeType === 1) card.className += " ve-selected";
  }
  function isLong(path, value) {
    return esc(value).length > 55 || esc(value).indexOf("\n") > -1 ||
      /\.(desc|text)$/.test(path) && esc(value).length > 30;
  }
  function startEdit(elm) {
    var path = elm.getAttribute("data-ve-path");
    var label = elm.getAttribute("data-ve-label") || "文字";
    var value = esc(getPath(path));
    if (isLong(path, value)) { openPop(path, label, value, elm); return; }
    if (editingEl) cancelInline();
    editingEl = elm;
    elm._veOrig = elm.textContent;
    if (!value) elm.textContent = "";
    elm.contentEditable = "true";
    elm.className += " ve-editing";
    elm.focus();
    try {
      var range = document.createRange();
      range.selectNodeContents(elm);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (err) {}
    var bar = $("veInlineBar");
    if (bar) {
      var r = elm.getBoundingClientRect();
      bar.style.display = "block";
      bar.style.top = ((window.pageYOffset || 0) + r.bottom + 8) + "px";
      bar.style.left = Math.max(8, (window.pageXOffset || 0) + r.left) + "px";
    }
    elm.onblur = function () {
      setTimeout(function () { if (editingEl === elm) commitInline(); }, 180);
    };
    elm.onkeydown = function (e) {
      var code = e.keyCode || e.which;
      if (code === 13) {
        if (e.preventDefault) e.preventDefault();
        elm.blur();
      }
    };
  }
  function endInline(elm) {
    var bar = $("veInlineBar");
    if (bar) bar.style.display = "none";
    elm.contentEditable = "false";
    elm.className = elm.className.replace(/\s*ve-editing/g, "");
    elm.onblur = null;
    elm.onkeydown = null;
    if (editingEl === elm) editingEl = null;
  }
  function cancelInline() {
    if (!editingEl) return;
    var elm = editingEl;
    elm.textContent = elm._veOrig || "";
    endInline(elm);
  }
  function commitInline() {
    if (!editingEl) return;
    var elm = editingEl;
    var path = elm.getAttribute("data-ve-path");
    var value = esc(elm.textContent).replace(/^\s+|\s+$/g, "");
    endInline(elm);
    commitText(path, value, elm);
  }
  function commitText(path, value, elm) {
    var old = esc(getPath(path));
    if (value === old) { syncText(path); return; }
    snapshot();
    setPath(path, value);
    save();
    syncText(path);
    if (path.indexOf("contact.") === 0) { refreshContactRows(); syncContactHref(); }
    if (path === "site.heroChip1" || path === "site.heroChip2") {
      var chip = $(path === "site.heroChip1" ? "heroChip1" : "heroChip2");
      if (chip) chip.style.display = value ? "" : "none";
    }
    toast("已保存：" + (elm ? (elm.getAttribute("data-ve-label") || "文字") : "文字"));
  }
  function syncText(path) {
    var value = esc(getPath(path));
    var all = document.querySelectorAll("[data-ve-path]");
    for (var i = 0; i < all.length; i++) {
      if (all[i].getAttribute("data-ve-path") !== path) continue;
      if (value) {
        all[i].textContent = value;
        all[i].className = all[i].className.replace(/\s*ve-empty/g, "");
      } else {
        all[i].textContent = "（点击填写）";
        if (all[i].className.indexOf("ve-empty") < 0) all[i].className += " ve-empty";
      }
    }
  }
  function syncContactHref() {
    var c = window.cfg.contact || {};
    var ph = $("phone"), mb = $("mobile"), em = $("email"), qq = $("qq");
    if (ph) ph.href = c.phone ? "tel:" + String(c.phone).replace(/[^0-9+]/g, "") : "#contact";
    if (mb) mb.href = c.mobile ? "tel:" + String(c.mobile).replace(/[^0-9+]/g, "") : "#contact";
    if (em) em.href = c.email ? "mailto:" + c.email : "#contact";
    if (qq && c.qq && /^[0-9]{5,12}$/.test(String(c.qq).replace(/\s/g, ""))) {
      qq.href = "https://wpa.qq.com/msgrd?v=3&uin=" + String(c.qq).replace(/\s/g, "") + "&site=qq&menu=yes";
    }
  }
  function openPop(path, label, value, anchor) {
    popPath = path;
    popLabel = label;
    var pop = $("vePop");
    $("vePopTitle").textContent = "编辑：" + label;
    $("vePopText").value = value;
    pop.style.display = "block";
    var r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null;
    var top = r ? Math.min(r.bottom + 10, window.innerHeight - 300) : 120;
    var left = r ? Math.max(8, Math.min(r.left, window.innerWidth - 460)) : 40;
    pop.style.top = Math.max(70, top) + "px";
    pop.style.left = left + "px";
    setTimeout(function () { try { $("vePopText").focus(); } catch (e) {} }, 40);
  }
  function closePop() {
    var pop = $("vePop");
    if (pop) pop.style.display = "none";
    popPath = "";
  }
  function confirmPop() {
    if (!popPath) return;
    var value = $("vePopText").value.replace(/^\s+|\s+$/g, "");
    var path = popPath;
    closePop();
    if (path === "site.heroTitle") {
      if (value === esc(window.cfg.site.heroTitle)) return;
      snapshot();
      window.cfg.site.heroTitle = value;
      save();
      renderHeroTitle();
      toast("已保存：首页大标题");
      return;
    }
    if (path === "marquee.words") {
      snapshot();
      window.cfg.marquee.words = value;
      save();
      toast("已保存：滚动字条");
      reloadKeep();
      return;
    }
    commitText(path, value, null);
  }
  function renderHeroTitle() {
    var h = $("heroTitle");
    if (!h) return;
    var parts = esc(window.cfg.site.heroTitle).split("\n");
    h.innerHTML = "";
    for (var i = 0; i < parts.length; i++) {
      var s = document.createElement("span");
      if (i === parts.length - 1 && parts.length > 1) s.className = "accent";
      s.textContent = parts[i];
      h.appendChild(s);
      if (i < parts.length - 1) h.appendChild(document.createElement("br"));
    }
  }

  /* ---------- 点图片换图：和原后台同样的自动裁切尺寸 ---------- */
  function pickImage(elm) {
    imgTarget = {
      path: elm.getAttribute("data-ve-img"),
      label: elm.getAttribute("data-ve-label") || "图片",
      w: parseInt(elm.getAttribute("data-ve-w") || "1000", 10),
      h: parseInt(elm.getAttribute("data-ve-h") || "700", 10),
      fit: elm.getAttribute("data-ve-fit") === "1"
    };
    toast("选择一张图片换「" + imgTarget.label + "」，自动裁成 " + imgTarget.w + "×" + imgTarget.h);
    $("veFile").click();
  }
  function onPickImage() {
    var file = $("veFile");
    var f = file.files && file.files[0];
    file.value = "";
    if (!f || !imgTarget) return;
    var spec = imgTarget;
    toast("正在处理图片…");
    var rd = new FileReader();
    rd.onload = function () {
      var im = new Image();
      im.onload = function () {
        try {
          var targetRatio = spec.w / spec.h;
          var srcRatio = im.width / im.height;
          var sx = 0, sy = 0, sw = im.width, sh = im.height;
          if (srcRatio > targetRatio) { sw = Math.round(im.height * targetRatio); sx = Math.round((im.width - sw) / 2); }
          else if (srcRatio < targetRatio) { sh = Math.round(im.width / targetRatio); sy = Math.round((im.height - sh) / 2); }
          var cv = document.createElement("canvas");
          cv.width = spec.w;
          cv.height = spec.h;
          var ctx = cv.getContext("2d");
          ctx.fillStyle = spec.fit ? "#ffffff" : "#04101d";
          ctx.fillRect(0, 0, cv.width, cv.height);
          if ("imageSmoothingEnabled" in ctx) ctx.imageSmoothingEnabled = true;
          if ("imageSmoothingQuality" in ctx) ctx.imageSmoothingQuality = "high";
          if (spec.fit) {
            var sc = Math.min(cv.width / im.width, cv.height / im.height);
            var dw = Math.round(im.width * sc), dh = Math.round(im.height * sc);
            ctx.drawImage(im, Math.round((cv.width - dw) / 2), Math.round((cv.height - dh) / 2), dw, dh);
          } else {
            ctx.drawImage(im, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
          }
          var url = cv.toDataURL("image/webp", 0.84);
          if (url.indexOf("data:image/webp") !== 0) url = cv.toDataURL("image/jpeg", 0.86);
          var qualities = [0.76, 0.68, 0.6];
          for (var qi = 0; url.length > 1100000 && qi < qualities.length; qi++) {
            var qUrl = cv.toDataURL("image/webp", qualities[qi]);
            if (qUrl.indexOf("data:image/webp") !== 0) qUrl = cv.toDataURL("image/jpeg", qualities[qi]);
            url = qUrl;
          }
          var oldValue = getPath(spec.path);
          snapshot();
          setPath(spec.path, url);
          if (!save()) {
            setPath(spec.path, oldValue);
            undoStack.pop();
            toast("⚠️ 这张图太大了存不下，换一张小一点的照片");
            return;
          }
          syncImage(spec.path, url);
          toast("已换图并自动保存：" + spec.label);
        } catch (e) {
          toast("这张图片处理失败，换一张试试");
        }
      };
      im.onerror = function () { toast("这张图片打不开，换一张试试"); };
      im.src = rd.result;
    };
    rd.onerror = function () { toast("读取失败，再选一次"); };
    rd.readAsDataURL(f);
  }
  function syncImage(path, url) {
    var all = document.querySelectorAll("[data-ve-img]");
    for (var i = 0; i < all.length; i++) {
      if (all[i].getAttribute("data-ve-img") !== path) continue;
      if (all[i].tagName === "IMG") {
        all[i].src = url;
        all[i].style.display = "block";
      }
    }
    if (path === "site.logoImage") {
      var box = $("logoBox");
      if (box) {
        var dots = box.getElementsByTagName("i");
        for (var d = 0; d < dots.length; d++) dots[d].style.display = "none";
      }
    }
  }
})();
