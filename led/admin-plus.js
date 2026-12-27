/* LED 后台优化：工作台 / 服务器草稿发布回滚 / 未保存提醒 / 全局搜索 /
   发布前检查 / 产品复制排序批量 / 图片库 / SEO / 操作记录 / 退出登录。
   老语法浮动布局，360 兼容模式、谷歌、手机同一套。原后台栏目不动。 */
(function () {
  var inited = false, dirty = false, serverMeta = null, autoTimer = null, saveSeq = 0;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function pw() { try { return localStorage.getItem("led_admin_pw") || ""; } catch (e) { return ""; } }
  function fmt(iso) {
    if (!iso) return "还没有";
    var d = new Date(iso); if (isNaN(d.getTime())) return iso;
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function api(path, body, cb) {
    body.password = pw();
    var x = new XMLHttpRequest();
    x.open("POST", path, true);
    x.setRequestHeader("Content-Type", "application/json");
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var j = {}; try { j = JSON.parse(x.responseText); } catch (e) {}
      cb(j, x.status);
    };
    x.onerror = function () { cb({ ok: false, error: "网络不通" }, 0); };
    x.send(JSON.stringify(body));
  }
  function siteApi(body, cb) { api("/api/led-site-admin", body, cb); }
  function cleanCfg() {
    try { return window.clean ? clean(cfg) : JSON.parse(JSON.stringify(cfg)); }
    catch (e) { return JSON.parse(JSON.stringify(cfg)); }
  }
  function setMsg(t) { var m = $("msg"); if (m) m.textContent = t; var d = $("dashState"); if (d) d.textContent = t; }
  function setDirty(on, text) {
    dirty = !!on;
    var el = $("dirtyState");
    if (el) {
      el.textContent = text || (dirty ? "● 有未保存修改" : "✓ 已保存到草稿");
      el.style.color = dirty ? "#b54708" : "#12805c";
      el.style.fontWeight = "800";
    }
  }
  function markDirty() {
    if (!inited) return;
    setDirty(true);
    if (autoTimer) clearTimeout(autoTimer);
    autoTimer = setTimeout(function () { saveDraft(true); }, 4000);
  }
  function saveLocal() {
    try { localStorage.setItem(KEY, JSON.stringify(cleanCfg())); return true; }
    catch (e) { return false; }
  }
  function saveDraft(auto, cb) {
    var mySeq = ++saveSeq;
    var localOk = saveLocal();
    setDirty(true, auto ? "正在自动保存草稿…" : "正在保存草稿…");
    siteApi({ action: "saveDraft", config: cleanCfg() }, function (j) {
      if (mySeq !== saveSeq) { if (cb) cb(j); return; }
      if (j.ok) {
        serverMeta = j;
        try { localStorage.setItem("fanxstar_draft_updated", j.draft ? j.draft.updated : ""); } catch (e) {}
        setDirty(false, "✓ 草稿已保存到服务器 " + fmt(j.draft && j.draft.updated));
        setMsg("草稿已保存到服务器。点“预览草稿”先看，确认没问题再点“发布上线”，所有访客才能看到。");
        renderDashMeta();
      } else {
        setDirty(true, "⚠ 服务器草稿保存失败");
        setMsg("⚠ " + (j.error || "服务器保存失败") + (localOk ? "；本机已保存。" : "；本机也存不下，请少换几张大图。"));
      }
      if (cb) cb(j);
    });
  }
  function healthCheck() {
    var issues = [], c = cfg.contact || {};
    if (!c.phone && !c.mobile) issues.push({ t: "电话和手机号都是空的，访客没法直接打电话", panel: "panel-contact" });
    if (!c.email) issues.push({ t: "邮箱是空的", panel: "panel-contact" });
    var qrText = JSON.stringify(cfg);
    if (qrText.indexOf("images/contact-qr.png") >= 0) issues.push({ t: "还有二维码是默认图，建议换成微信/业务二维码", panel: "panel-footer" });
    var names = {}, dup = [];
    (cfg.products || []).forEach(function (p) {
      var n = (p.name || "").replace(/\s/g, "");
      if (n && names[n]) dup.push(p.name); names[n] = 1;
      if (!p.image) issues.push({ t: "产品「" + (p.name || "未命名") + "」没有图片", panel: "panel-products" });
    });
    if (dup.length) issues.push({ t: "产品重名：" + dup.join("、"), panel: "panel-products" });
    if ((cfg.site.heroTitle || "").length > 60) issues.push({ t: "首页大标题偏长，手机上可能挤", panel: "panel-site" });
    if ((cfg.about.text || "").length > 600) issues.push({ t: "关于介绍偏长，建议精简", panel: "panel-about" });
    (cfg.footerPlus && cfg.footerPlus.columns || []).forEach(function (col) {
      (col.links || []).forEach(function (l) {
        if (l.href && !/^(#[A-Za-z]|https?:\/\/|tel:|mailto:)/.test(l.href)) issues.push({ t: "页脚链接「" + (l.text || "") + "」地址格式不对：" + l.href, panel: "panel-footer" });
      });
    });
    var imgs = collectImages(), big = 0;
    imgs.forEach(function (x) { if (x.src.indexOf("data:") === 0 && x.src.length > 700000) big++; });
    if (big) issues.push({ t: "有 " + big + " 张图片偏大，打开官网会慢，建议换小一点", panel: "panel-products" });
    return issues;
  }
  function renderHealth() {
    var box = $("dashHealth"); if (!box) return;
    var issues = healthCheck();
    if (!issues.length) { box.innerHTML = "<b style='color:#12805c'>✓ 发布前检查通过</b>：电话、邮箱、二维码、产品图片和链接没发现明显问题。"; return; }
    var h = "<b style='color:#b54708'>发布前检查发现 " + issues.length + " 处提醒</b>（不影响发布，建议先改）：<ul style='margin:8px 0 0 18px;line-height:1.9'>";
    issues.forEach(function (x) { h += "<li>" + esc(x.t) + " <a href='#' data-gopanel='" + x.panel + "'>去修改</a></li>"; });
    box.innerHTML = h + "</ul>";
    bindGoPanel(box);
  }
  function publish() {
    var issues = healthCheck();
    var warn = issues.length ? "\n\n发布前检查有 " + issues.length + " 处提醒：\n- " + issues.map(function (x) { return x.t; }).join("\n- ") + "\n\n仍要发布吗？" : "";
    if (!confirm("确定发布上线？发布后所有访客刷新官网就能看到新内容。" + warn)) return;
    saveLocal();
    setDirty(true, "正在发布…");
    siteApi({ action: "publish", config: cleanCfg() }, function (j) {
      if (j.ok) {
        serverMeta = j;
        try { localStorage.setItem("fanxstar_draft_updated", j.draft ? j.draft.updated : ""); } catch (e) {}
        setDirty(false, "✓ 已发布上线 " + fmt(j.published && j.published.updated));
        setMsg("✅ 已发布上线，所有访客刷新官网即可看到。改错了可在工作台历史版本里回滚。");
        renderDashMeta();
      } else { setDirty(true, "⚠ 发布失败"); alert("发布失败：" + (j.error || "网络不通")); }
    });
  }
  function showPanel(id) {
    var btns = document.getElementsByClassName("navbtn");
    for (var i = 0; i < btns.length; i++) if (btns[i].getAttribute("data-panel") === id) { btns[i].click(); return; }
    var panels = document.getElementsByClassName("panel");
    for (var j = 0; j < panels.length; j++) panels[j].style.display = panels[j].id === id ? "block" : "none";
  }
  function bindGoPanel(root) {
    var links = root.getElementsByTagName("a");
    for (var i = 0; i < links.length; i++) (function (a) {
      var id = a.getAttribute("data-gopanel"); if (!id) return;
      a.onclick = function (e) { if (e && e.preventDefault) e.preventDefault(); showPanel(id); return false; };
    })(links[i]);
  }
  function collectImages() {
    var out = [], seen = {};
    function walk(v, path) {
      if (!v) return;
      if (typeof v === "string") {
        if (/^(images\/|data:image\/)/.test(v) && !seen[v]) { seen[v] = 1; out.push({ src: v, path: path }); }
        return;
      }
      if (typeof v === "object") for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) walk(v[k], path ? path + "." + k : k);
    }
    walk(cfg, "");
    return out;
  }
  function renderImages() {
    var box = $("dashImages"); if (!box) return;
    var imgs = collectImages();
    if (!imgs.length) { box.innerHTML = "还没有图片。"; return; }
    var h = "<div style='overflow:hidden'>";
    imgs.forEach(function (x, i) {
      var size = x.src.indexOf("data:") === 0 ? Math.round(x.src.length * 0.75 / 1024) + "KB" : "站内图";
      h += "<div style='float:left;width:150px;margin:0 12px 14px 0;text-align:center'>"
        + "<img src='" + esc(x.src) + "' alt='图片库图片' title='点击放大预览' style='width:150px;height:96px;object-fit:cover;border:1px solid #ccd6e6;border-radius:8px;background:#eef2f8'>"
        + "<div style='font-size:12px;color:#5a6b85;word-break:break-all'>" + esc(x.path) + "<br>" + size + "</div>"
        + "<button type='button' class='gray' data-copyimg='" + i + "'>复制图片地址</button></div>";
    });
    box.innerHTML = h + "</div><p class='hint'>复制后可粘贴到任意图片路径框重复使用，不用重新上传。</p>";
    var btns = box.getElementsByTagName("button");
    for (var i = 0; i < btns.length; i++) (function (b) {
      b.onclick = function () {
        var src = imgs[+b.getAttribute("data-copyimg")].src;
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(src).then(function () { b.textContent = "✓ 已复制"; }, function () { prompt("复制图片地址：", src); });
        else prompt("复制图片地址：", src);
      };
    })(btns[i]);
  }
  function renderDashMeta() {
    var box = $("dashMeta"); if (!box) return;
    var j = serverMeta || {};
    var h = "<div class='dashcards'>"
      + card("草稿", j.draft ? fmt(j.draft.updated) : "还没有服务器草稿", j.hasUnpublished ? "有未发布修改" : "与线上一致")
      + card("已发布", j.published ? fmt(j.published.updated) : "还没发布过", j.published ? "访客看到的是这一版" : "访客看到默认内容")
      + card("待跟进留言", "<span id='dashPending'>加载中…</span>", "<a href='#' data-gopanel='panel-messages'>去处理</a>")
      + card("今日访客", "<span id='dashToday'>加载中…</span>", "<a href='#' data-gopanel='panel-stats'>看统计</a>")
      + card("邮箱同步", "<span id='dashMail'>加载中…</span>", "<a href='#' data-gopanel='panel-messages'>去配置</a>")
      + "</div>";
    h += "<div id='dashOverdue' style='margin:10px 0'></div>";
    h += "<h3>历史版本（一键回滚）</h3>";
    if (j.history && j.history.length) {
      h += "<ul style='line-height:2;margin-left:18px'>";
      j.history.forEach(function (x) {
        h += "<li>" + esc(fmt(x.time)) + " " + esc(x.label || "") + " <button type='button' class='gray' data-rollback='" + esc(x.id) + "'>恢复这一版</button></li>";
      });
      h += "</ul>";
    } else h += "<p class='hint'>每次发布会自动保留上一版，最多 10 个版本，改错了可恢复。</p>";
    h += "<h3>最近操作记录</h3>";
    if (j.log && j.log.length) {
      h += "<ul style='line-height:1.9;margin-left:18px'>";
      j.log.slice(0, 10).forEach(function (x) { h += "<li>" + esc(fmt(x.time)) + "　" + esc(x.action) + (x.detail ? "（" + esc(x.detail) + "）" : "") + "</li>"; });
      h += "</ul>";
    } else h += "<p class='hint'>保存草稿、发布、回滚都会记录在这里。</p>";
    box.innerHTML = h;
    bindGoPanel(box);
    var btns = box.getElementsByTagName("button");
    for (var i = 0; i < btns.length; i++) (function (b) {
      var id = b.getAttribute("data-rollback"); if (!id) return;
      b.onclick = function () {
        if (!confirm("确定恢复这一版？恢复后立即发布上线，当前线上版会保留到历史版本里。")) return;
        siteApi({ action: "rollback", versionId: id }, function (r) {
          if (r.ok && r.config) {
            serverMeta = r; cfg = r.config;
            try { mergeNested(window.SITE_CONFIG); } catch (e) {}
            saveLocal(); if (window.render) render();
            setDirty(false, "✓ 已回滚并发布");
            setMsg("✅ 已恢复历史版本并发布上线。");
            renderDashMeta(); renderHealth(); renderImages(); loadDashData();
          } else alert("回滚失败：" + (r.error || "网络不通"));
        });
      };
    })(btns[i]);
    loadDashData();
  }
  function card(t, v, sub) {
    return "<div class='dashcard'><span>" + t + "</span><b>" + v + "</b><small>" + sub + "</small></div>";
  }
  function loadDashData() {
    api("/api/led-messages", { action: "list" }, function (j) {
      var p = $("dashPending"), od = $("dashOverdue");
      if (!j.ok) { if (p) p.textContent = "加载失败"; return; }
      var list = j.messages || [], pending = 0, today = 0, overdue = [];
      var now = new Date(), todayStr = now.getFullYear() + "-" + (now.getMonth() + 1) + "-" + now.getDate();
      list.forEach(function (m) {
        if (m.status === "待跟进") pending++;
        var d = new Date(m.time);
        if (!isNaN(d.getTime()) && d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate() === todayStr) today++;
        if ((m.status === "待跟进" || m.status === "联系中") && Date.now() - d.getTime() > 86400000) overdue.push(m);
      });
      if (p) p.innerHTML = pending + " 条（今日新增 " + today + "）";
      var badge = $("msgBadge");
      if (badge) { badge.style.display = pending ? "inline-block" : "none"; badge.textContent = pending || ""; }
      if (od) od.innerHTML = overdue.length
        ? "<b style='color:#b42318'>⚠ " + overdue.length + " 条留言超过 1 天未跟进</b>：" + overdue.slice(0, 5).map(function (m) { return esc(m.name) + "（" + esc(fmt(m.time)) + "）"; }).join("、") + " <a href='#' data-gopanel='panel-messages'>去处理</a>"
        : "<span style='color:#12805c;font-weight:700'>✓ 没有逾期未跟进留言</span>";
      if (od) bindGoPanel(od);
    });
    api("/api/led-messages", { action: "mailConfigGet" }, function (j) {
      var m = $("dashMail");
      if (m) m.textContent = j.ok && j.mail ? (j.mail.ready ? "已配置，可同步" : "还没配置完整") : "加载失败";
    });
    api("/api/stats", { scope: "led", days: 1 }, function (j) {
      var t = $("dashToday");
      if (t) t.textContent = j.ok && j.summary ? (j.summary.todayUv + " 人 / " + j.summary.todayPv + " 次浏览") : "加载失败";
    });
  }
  function productTools() {
    var bar = document.querySelector(".prodbar");
    if (!bar || $("prodBatchTools")) return;
    var box = document.createElement("div");
    box.id = "prodBatchTools";
    box.style.cssText = "margin:10px 0;padding:10px 12px;border:1px dashed #ccd6e6;border-radius:10px;line-height:2";
    box.innerHTML = "<b>产品批量：</b> "
      + "<label style='display:inline'><input type='checkbox' id='prodCheckAll' style='width:auto'> 全选</label> "
      + "<button type='button' class='gray' id='prodBatchShow'>批量显示</button> "
      + "<button type='button' class='gray' id='prodBatchHide'>批量隐藏</button> "
      + "<button type='button' class='red' id='prodBatchDel'>批量删除</button> "
      + "<span class='hint'>每个产品展开后可复制、上移、下移排序；删除会进回收站。</span>";
    bar.parentNode.insertBefore(box, bar.nextSibling);
    function checkedIdx() {
      var out = [], boxes = document.getElementsByClassName("prod-check");
      for (var i = 0; i < boxes.length; i++) if (boxes[i].checked) out.push(+boxes[i].getAttribute("data-i"));
      return out;
    }
    $("prodCheckAll").onchange = function () {
      var boxes = document.getElementsByClassName("prod-check");
      for (var i = 0; i < boxes.length; i++) boxes[i].checked = this.checked;
    };
    $("prodBatchShow").onclick = function () { checkedIdx().forEach(function (i) { cfg.products[i].enabled = true; }); render(); markDirty(); };
    $("prodBatchHide").onclick = function () { checkedIdx().forEach(function (i) { cfg.products[i].enabled = false; }); render(); markDirty(); };
    $("prodBatchDel").onclick = function () {
      var idx = checkedIdx();
      if (!idx.length) { alert("先勾选要删除的产品"); return; }
      if (!confirm("确定删除选中的 " + idx.length + " 个产品？会进回收站，可在工作台恢复。")) return;
      idx.sort(function (a, b) { return b - a; }).forEach(function (i) { trashPush("产品", cfg.products[i]); cfg.products.splice(i, 1); });
      render(); markDirty(); renderTrash();
    };
  }
  function trashPush(type, item) {
    if (!cfg._trash) cfg._trash = [];
    cfg._trash.unshift({ type: type, time: new Date().toISOString(), item: JSON.parse(JSON.stringify(item)) });
    cfg._trash = cfg._trash.slice(0, 30);
  }
  function renderTrash() {
    var box = $("dashTrash"); if (!box) return;
    var trash = cfg._trash || [];
    if (!trash.length) { box.innerHTML = "<p class='hint'>回收站是空的。删除的产品会先放这里，保存/发布后仍可恢复。</p>"; return; }
    var h = "<ul style='line-height:2;margin-left:18px'>";
    trash.forEach(function (x, i) {
      h += "<li>" + esc(x.type) + "「" + esc(x.item.name || x.item.title || "未命名") + "」 " + esc(fmt(x.time))
        + " <button type='button' class='gray' data-restore='" + i + "'>恢复</button>"
        + " <button type='button' class='red' data-purge='" + i + "'>彻底删除</button></li>";
    });
    box.innerHTML = h + "</ul>";
    var btns = box.getElementsByTagName("button");
    for (var i = 0; i < btns.length; i++) (function (b) {
      b.onclick = function () {
        if (b.getAttribute("data-restore") != null) {
          var x = cfg._trash.splice(+b.getAttribute("data-restore"), 1)[0];
          if (x.type === "产品") cfg.products.push(x.item);
          render(); markDirty(); renderTrash();
        } else if (confirm("彻底删除后找不回来，确定？")) {
          cfg._trash.splice(+b.getAttribute("data-purge"), 1); markDirty(); renderTrash();
        }
      };
    })(btns[i]);
  }
  function decorateProducts() {
    productTools();
    var heads = document.getElementsByClassName("prod-head");
    for (var i = 0; i < heads.length; i++) (function (head, idx) {
      if (head.getAttribute("data-plus")) return;
      head.setAttribute("data-plus", "1");
      var chk = document.createElement("input");
      chk.type = "checkbox"; chk.className = "prod-check"; chk.setAttribute("data-i", idx);
      chk.style.cssText = "width:auto;margin-right:8px";
      chk.onclick = function (e) { if (e && e.stopPropagation) e.stopPropagation(); };
      head.insertBefore(chk, head.firstChild);
      var body = head.nextSibling;
      if (!body) return;
      var row = document.createElement("div");
      row.style.cssText = "margin:10px 0";
      row.innerHTML = "<button type='button' class='gray'>复制这个产品</button> "
        + "<button type='button' class='gray'>↑ 上移</button> "
        + "<button type='button' class='gray'>↓ 下移</button>";
      body.insertBefore(row, body.firstChild);
      var bs = row.getElementsByTagName("button");
      bs[0].onclick = function () {
        var copy = JSON.parse(JSON.stringify(cfg.products[idx]));
        copy.name = (copy.name || "产品") + "（复制）";
        cfg.products.splice(idx + 1, 0, copy); render(); markDirty();
      };
      bs[1].onclick = function () {
        if (idx <= 0) return;
        var t = cfg.products[idx - 1]; cfg.products[idx - 1] = cfg.products[idx]; cfg.products[idx] = t;
        render(); markDirty();
      };
      bs[2].onclick = function () {
        if (idx >= cfg.products.length - 1) return;
        var t = cfg.products[idx + 1]; cfg.products[idx + 1] = cfg.products[idx]; cfg.products[idx] = t;
        render(); markDirty();
      };
      var delBtns = body.getElementsByTagName("button");
      for (var j = 0; j < delBtns.length; j++) if (delBtns[j].textContent.indexOf("删除这个产品") >= 0) {
        delBtns[j].onclick = function () {
          if (!confirm("确定删除这个产品？会进回收站，可在工作台恢复。")) return;
          trashPush("产品", cfg.products[idx]); cfg.products.splice(idx, 1); render(); markDirty(); renderTrash();
        };
      }
    })(heads[i], i);
  }
  function seoFields() {
    var box = $("dashSeo"); if (!box || box.getAttribute("data-done")) return;
    box.setAttribute("data-done", "1");
    if (!cfg.seo) cfg.seo = {};
    var fields = [
      ["title", "浏览器/搜索标题"], ["description", "搜索介绍"], ["keywords", "关键词（逗号隔开）"],
      ["shareTitle", "微信分享标题"], ["shareDesc", "微信分享介绍"], ["shareImage", "微信分享图（图片路径或复制图片库地址）"]
    ];
    fields.forEach(function (f) {
      var l = document.createElement("label"); l.textContent = f[1];
      var inp = document.createElement(f[0] === "description" || f[0] === "shareDesc" ? "textarea" : "input");
      inp.value = cfg.seo[f[0]] || "";
      inp.oninput = function () { cfg.seo[f[0]] = inp.value; markDirty(); };
      box.appendChild(l); box.appendChild(inp);
    });
  }
  function globalSearch() {
    var inp = $("adminSearch"), out = $("adminSearchOut");
    if (!inp || !out) return;
    var index = [
      ["电话 手机号 联系方式 地址 邮箱 微信 QQ 二维码", "panel-contact", "联系方式"],
      ["产品 型号 复制 排序 分类", "panel-products", "产品"],
      ["留言 客户 跟进 邮箱同步", "panel-messages", "在线留言"],
      ["访客 统计 在线 来源", "panel-stats", "访客统计"],
      ["标题 Logo 大图 首页", "panel-site", "首页标题"],
      ["关于 介绍 徽章", "panel-about", "关于公司"],
      ["新闻 动态", "panel-news", "新闻"],
      ["页脚 优势 链接 二维码", "panel-footer", "页脚优势与二维码"],
      ["密码 登录", "panel-password", "修改密码"],
      ["备份 恢复 导入 导出", "panel-backup", "备份与恢复"],
      ["发布 草稿 回滚 历史 SEO 图片库 回收站", "panel-dashboard", "工作台"]
    ];
    (cfg.products || []).forEach(function (p) { index.push([(p.name || "") + " " + (p.model || ""), "panel-products", "产品：" + (p.name || "")]); });
    (cfg.news || []).forEach(function (n) { index.push([n.title || "", "panel-news", "新闻：" + (n.title || "")]); });
    inp.onkeyup = function () {
      var q = inp.value.replace(/\s/g, "");
      if (!q) { out.innerHTML = ""; return; }
      var hits = index.filter(function (x) { return x[0].replace(/\s/g, "").indexOf(q) >= 0; }).slice(0, 8);
      out.innerHTML = hits.length ? hits.map(function (x) {
        return "<a href='#' data-gopanel='" + x[1] + "' style='display:block;padding:6px 10px'>" + esc(x[2]) + "</a>";
      }).join("") : "<span style='padding:6px 10px;display:block'>没找到，换个词试试</span>";
      bindGoPanel(out);
    };
  }
  function init() {
    if (inited) return;
    var main = $("adminMain");
    if (!main || main.style.display === "none" || !window.cfg) return;
    inited = true;
    var style = document.createElement("style");
    style.innerHTML = ".dashcards{overflow:hidden;margin:12px 0}.dashcard{float:left;width:18%;min-width:150px;box-sizing:border-box;margin:0 1% 12px 0;padding:14px;border:1px solid #dbe4f0;border-radius:12px;background:#f8fbff}.dashcard span{display:block;color:#5a6b85;font-size:13px}.dashcard b{display:block;font-size:18px;margin:6px 0}.dashcard small{color:#5a6b85}@media(max-width:900px){.dashcard{width:48%}}@media(max-width:560px){.dashcard{width:100%}}";
    document.head.appendChild(style);
    /* 工作台导航+面板 */
    var sidebar = document.getElementsByClassName("sidebar")[0];
    var firstNav = sidebar ? sidebar.getElementsByClassName("navbtn")[0] : null;
    var nav = document.createElement("button");
    nav.className = "navbtn"; nav.setAttribute("data-panel", "panel-dashboard");
    nav.textContent = "🧭 工作台";
    if (sidebar && firstNav) sidebar.insertBefore(nav, firstNav);
    var content = document.getElementsByClassName("mainpad")[0];
    var panel = document.createElement("section");
    panel.className = "panel"; panel.id = "panel-dashboard"; panel.style.display = "none";
    panel.innerHTML = "<h2>🧭 工作台</h2><p class='desc'>改内容先存草稿，预览没问题再发布上线；发布后所有访客都能看到，改错了可回滚。</p>"
      + "<div style='margin:12px 0'><button type='button' id='dashSave'>💾 保存草稿</button> "
      + "<button type='button' class='gray' id='dashPreview'>👀 预览草稿（电脑/手机）</button> "
      + "<button type='button' id='dashPublish' style='background:#12a150'>🚀 发布上线</button> "
      + "<a href='index.html?edit=1' target='_blank' style='display:inline-block;background:#e8eef7;border-radius:999px;padding:10px 18px;font-weight:800;text-decoration:none;color:#17365d'>🎨 可视化编辑</a></div>"
      + "<p id='dashState' class='hint'></p><div id='dashMeta'>正在加载服务器草稿…</div>"
      + "<h3>发布前健康检查</h3><div id='dashHealth'></div>"
      + "<h3>SEO 与微信分享</h3><div id='dashSeo'></div>"
      + "<h3>图片库（已用图片，可复制复用）</h3><div id='dashImages'></div>"
      + "<h3>回收站</h3><div id='dashTrash'></div>";
    if (content) content.insertBefore(panel, content.getElementsByClassName("panel")[0]);
    nav.onclick = function () {
      var panels = document.getElementsByClassName("panel");
      for (var i = 0; i < panels.length; i++) panels[i].style.display = panels[i].id === "panel-dashboard" ? "block" : "none";
      var btns = document.getElementsByClassName("navbtn");
      for (var j = 0; j < btns.length; j++) btns[j].className = btns[j] === nav ? "navbtn on" : "navbtn";
      if ($("crumbNow")) $("crumbNow").textContent = "工作台";
      if ($("tabNow")) $("tabNow").textContent = "工作台";
      renderHealth(); renderImages(); renderTrash(); seoFields(); loadDashData();
      window.scrollTo(0, 0);
    };
    /* 顶栏：搜索、未保存、预览、发布、退出 */
    var actions = document.getElementsByClassName("actions")[0];
    if (actions) {
      var extra = document.createElement("span");
      extra.innerHTML = "<span style='position:relative;display:inline-block;margin-right:10px;vertical-align:middle'>"
        + "<input id='adminSearch' placeholder='🔍 搜电话/产品/二维码…' style='width:190px;padding:8px 12px;border:1px solid #ccd6e6;border-radius:999px'>"
        + "<span id='adminSearchOut' style='position:absolute;left:0;top:42px;width:230px;background:#fff;border:1px solid #ccd6e6;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.14);z-index:99'></span></span>"
        + "<span id='dirtyState' style='margin-right:10px'></span>"
        + "<button type='button' class='gray' id='topPreview'>预览草稿</button> "
        + "<button type='button' id='topPublish' style='background:#12a150'>发布上线</button> "
        + "<button type='button' class='gray' id='topLogout'>退出登录</button> ";
      actions.insertBefore(extra, actions.firstChild);
    }
    setDirty(false, "✓ 草稿状态加载中…");
    function preview() { saveDraft(false, function (j) { if (j.ok) window.open("index.html?preview=1", "_blank"); }); }
    if ($("dashSave")) $("dashSave").onclick = function () { saveDraft(false); };
    if ($("dashPreview")) $("dashPreview").onclick = preview;
    if ($("topPreview")) $("topPreview").onclick = preview;
    if ($("dashPublish")) $("dashPublish").onclick = publish;
    if ($("topPublish")) $("topPublish").onclick = publish;
    if ($("topLogout")) $("topLogout").onclick = function () {
      if (dirty && !confirm("有未保存修改，确定退出登录？")) return;
      try { localStorage.removeItem("led_admin_pw"); } catch (e) {}
      location.reload();
    };
    /* 原保存按钮改成服务器草稿 */
    var saveBtn = $("save");
    if (saveBtn) saveBtn.onclick = function () { saveDraft(false); };
    var saveTop = $("saveTop");
    if (saveTop) { saveTop.textContent = "💾 保存草稿"; saveTop.onclick = function () { saveDraft(false); }; }
    var backupDesc = document.querySelector("#panel-backup .desc");
    if (backupDesc) backupDesc.textContent = "保存草稿会存到服务器，换电脑登录后台也能继续改；点“发布上线”后所有访客都能看到。导出备份可留一份在本机。";
    /* 未保存提醒 + 自动保存 */
    document.addEventListener("input", function (e) {
      var t = e.target || e.srcElement;
      if (t && t.id !== "adminSearch" && t.id !== "gatePw") markDirty();
    }, true);
    document.addEventListener("change", function (e) {
      var t = e.target || e.srcElement;
      if (t && t.type === "checkbox") markDirty();
    }, true);
    window.addEventListener("beforeunload", function (e) {
      if (!dirty) return;
      e.preventDefault(); e.returnValue = "有未保存修改，确定离开吗？";
      return e.returnValue;
    });
    /* 登录超时：2 小时无操作自动退出 */
    var lastActive = Date.now();
    ["click", "keyup"].forEach(function (ev) { document.addEventListener(ev, function () { lastActive = Date.now(); }, true); });
    setInterval(function () {
      if (Date.now() - lastActive > 2 * 3600 * 1000) {
        try { localStorage.removeItem("led_admin_pw"); } catch (e) {}
        alert("后台长时间没操作，已自动退出登录，请重新输入密码。");
        location.reload();
      }
    }, 60000);
    globalSearch();
    decorateProducts();
    setInterval(decorateProducts, 1200);
    /* 服务器草稿：比本机新就载入，换电脑也能接着改 */
    siteApi({ action: "get" }, function (j) {
      if (!j.ok) { setDirty(false, "⚠ 服务器草稿加载失败"); renderDashMeta(); renderHealth(); renderImages(); renderTrash(); seoFields(); return; }
      serverMeta = j;
      var localUpdated = "";
      try { localUpdated = localStorage.getItem("fanxstar_draft_updated") || ""; } catch (e) {}
      if (j.draft && j.draft.config && j.draft.updated && j.draft.updated > localUpdated) {
        cfg = j.draft.config;
        try { mergeNested(window.SITE_CONFIG); } catch (e) {}
        saveLocal();
        try { localStorage.setItem("fanxstar_draft_updated", j.draft.updated); } catch (e) {}
        if (window.render) render();
        setMsg("已载入服务器草稿（" + fmt(j.draft.updated) + "），换电脑也能接着改。");
      }
      setDirty(false, j.hasUnpublished ? "● 有未发布草稿" : "✓ 草稿与线上一致");
      renderDashMeta(); renderHealth(); renderImages(); renderTrash(); seoFields();
    });
    nav.click();
  }
  var timer = setInterval(function () { init(); if (inited) clearInterval(timer); }, 400);
  setTimeout(function () { clearInterval(timer); }, 60000);
})();
