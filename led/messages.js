/* LED 在线留言后台：查看/编辑/状态/备注/删除/导出。老语法，360兼容模式可用。 */
(function () {
  var listEl = document.getElementById("msgList");
  if (!listEl) return;
  var all = [];
  var currentFiltered = [];
  var pageNo = 1;
  var pageSize = 20;
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function pw() {
    try { return localStorage.getItem("led_admin_pw") || ""; } catch (e) { return ""; }
  }
  /* 留言内容过长被省略时，鼠标悬浮弹出完整内容（手机点一下同样弹出） */
  var hoverTip = document.createElement("div");
  hoverTip.id = "msgHoverTip";
  document.body.appendChild(hoverTip);
  function ellCell(node) {
    while (node && node !== listEl) {
      if (node.className && (" " + node.className + " ").indexOf(" ell ") >= 0) return node;
      node = node.parentNode;
    }
    return null;
  }
  function placeTip(x, y) {
    var w = hoverTip.offsetWidth, h = hoverTip.offsetHeight;
    var vw = document.documentElement.clientWidth || window.innerWidth || 800;
    var vh = document.documentElement.clientHeight || window.innerHeight || 600;
    var left = x + 14, top = y + 18;
    if (left + w > vw - 8) left = vw - w - 8;
    if (left < 8) left = 8;
    if (top + h > vh - 8) top = y - h - 12;
    if (top < 8) top = 8;
    hoverTip.style.left = left + "px";
    hoverTip.style.top = top + "px";
  }
  function showTip(cell, x, y) {
    var full = cell.getAttribute("data-full") || "";
    if (!full || cell.scrollWidth <= cell.clientWidth + 1) { hoverTip.style.display = "none"; return; }
    hoverTip.textContent = full;
    hoverTip.style.display = "block";
    placeTip(x, y);
  }
  listEl.onmouseover = function (e) {
    e = e || window.event;
    var cell = ellCell(e.target || e.srcElement);
    if (cell) showTip(cell, e.clientX, e.clientY);
  };
  listEl.onmousemove = function (e) {
    e = e || window.event;
    if (hoverTip.style.display === "block") placeTip(e.clientX, e.clientY);
  };
  listEl.onmouseout = function (e) {
    e = e || window.event;
    if (ellCell(e.target || e.srcElement)) hoverTip.style.display = "none";
  };
  listEl.onclick = function (e) {
    e = e || window.event;
    var cell = ellCell(e.target || e.srcElement);
    if (cell && hoverTip.style.display !== "block") showTip(cell, e.clientX, e.clientY);
    else if (cell) hoverTip.style.display = "none";
  };
  function fmtTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso || "";
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function api(body, cb) {
    body.password = pw();
    var x = new XMLHttpRequest();
    x.open("POST", "/api/led-messages", true);
    x.setRequestHeader("Content-Type", "application/json");
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var j = {};
      try { j = JSON.parse(x.responseText); } catch (e) {}
      cb(j);
    };
    x.onerror = function () { cb({ ok: false, error: "网络不通" }); };
    x.send(JSON.stringify(body));
  }
  function setBadge(n) {
    var b = document.getElementById("msgBadge");
    if (!b) return;
    if (n > 0) { b.style.display = "inline-block"; b.textContent = n; }
    else { b.style.display = "none"; b.textContent = ""; }
  }
  var STATUSES = ["待跟进", "联系中", "有意向", "暂缓跟进", "已成交", "毫无意向", "无效留言", "已处理"];
  var TAGS = ["询价", "技术咨询", "样品需求", "需求明确", "需求模糊", "预算待定", "重复咨询"];
  var OLD_STATUS = { "未处理": "待跟进", "已联系": "联系中", "已完成": "已处理" };
  function normStatus(s) {
    if (OLD_STATUS[s]) return OLD_STATUS[s];
    for (var i = 0; i < STATUSES.length; i++) if (STATUSES[i] === s) return s;
    return "待跟进";
  }
  function isOverdue(m) {
    var st = normStatus(m.status);
    if (st !== "待跟进" && st !== "联系中") return false;
    var t = new Date(m.time).getTime();
    return !isNaN(t) && Date.now() - t > 86400000;
  }
  function statusClass(s) {
    s = normStatus(s);
    return s === "联系中" ? "st-contact" : s === "有意向" ? "st-intent" : s === "暂缓跟进" ? "st-hold"
      : s === "已成交" ? "st-deal" : s === "毫无意向" ? "st-none" : s === "无效留言" ? "st-invalid"
      : s === "已处理" ? "st-done" : "st-wait";
  }
  function hasTag(m, t) {
    var tags = m.tags || [];
    for (var i = 0; i < tags.length; i++) if (tags[i] === t) return true;
    return false;
  }

  function el(id) { return document.getElementById(id); }
  function dayStart(d) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return x.getTime(); }
  function parseDay(v) {
    if (!v) return null;
    var m = String(v).match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]).getTime();
  }
  function fmtDay(ts) {
    var d = new Date(ts);
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  function dateRange() {
    var q = el("msgDateQuick") ? el("msgDateQuick").value : "";
    var now = new Date(), today = dayStart(now), DAY = 86400000;
    if (q === "today") return { from: today, to: today + DAY, label: "今天" };
    if (q === "yesterday") return { from: today - DAY, to: today, label: "昨天" };
    if (q === "7d") return { from: today - 6 * DAY, to: today + DAY, label: "近7天" };
    if (q === "30d") return { from: today - 29 * DAY, to: today + DAY, label: "近30天" };
    if (q === "month") return { from: new Date(now.getFullYear(), now.getMonth(), 1).getTime(), to: today + DAY, label: "本月" };
    if (q === "lastmonth") return { from: new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime(), to: new Date(now.getFullYear(), now.getMonth(), 1).getTime(), label: "上月" };
    var f = parseDay(el("msgDateFrom") ? el("msgDateFrom").value : "");
    var t = parseDay(el("msgDateTo") ? el("msgDateTo").value : "");
    if (f == null && t == null) return null;
    if (f != null && t != null && f > t) { var tmp = f; f = t; t = tmp; }
    return { from: f, to: t == null ? null : t + DAY,
      label: (f == null ? "不限" : fmtDay(f)) + " 至 " + (t == null ? "不限" : fmtDay(t)) };
  }
  function refreshIspOptions() {
    var sel = el("msgIspFilter");
    if (!sel) return;
    var cur = sel.value, seen = {}, list = [], i, v;
    for (i = 0; i < all.length; i++) {
      v = all[i].isp || "";
      if (v && !seen[v]) { seen[v] = 1; list.push(v); }
    }
    list.sort();
    var h = '<option value="">全部运营商</option>';
    for (i = 0; i < list.length; i++) h += '<option value="' + esc(list[i]) + '">' + esc(list[i]) + "</option>";
    h += '<option value="__none">未记录（旧留言）</option>';
    sel.innerHTML = h;
    sel.value = cur;
    if (sel.value !== cur) sel.value = "";
  }

  function markFilterActive() {
    var defs = [["msgSearch",""],["msgFilter",""],["msgTagFilter",""],["msgDateQuick",""],
      ["msgDateFrom",""],["msgDateTo",""],["msgDeviceFilter",""],["msgIspFilter",""],["msgSort","new"]];
    var n = 0, i, c, box;
    for (i = 0; i < defs.length; i++) {
      c = el(defs[i][0]); if (!c) continue;
      box = c.parentNode;
      var active = String(c.value || "") !== defs[i][1];
      if (active) n++;
      if (box && (" " + box.className + " ").indexOf(" f ") >= 0) {
        box.className = box.className.replace(/\s+on\b/g, "") + (active ? " on" : "");
      }
    }
    var tip = el("msgFilterActive");
    if (tip) tip.innerHTML = n ? ("已启用 <b>" + n + "</b> 个筛选，点“重置筛选”看全部") : "未筛选，显示全部留言";
  }
  function render() {
    var filter = document.getElementById("msgFilter").value;
    var tagFilterEl = document.getElementById("msgTagFilter");
    var tagFilter = tagFilterEl ? tagFilterEl.value : "";
    var kw = document.getElementById("msgSearch").value.replace(/^\s+|\s+$/g, "").toLowerCase();
    var range = dateRange();
    var devFilter = el("msgDeviceFilter") ? el("msgDeviceFilter").value : "";
    refreshIspOptions();
    var ispFilter = el("msgIspFilter") ? el("msgIspFilter").value : "";
    var sortMode = el("msgSort") ? el("msgSort").value : "new";
    markFilterActive();
    var un = 0, i, m, j;
    var counts = {};
    for (i = 0; i < all.length; i++) {
      all[i].status = normStatus(all[i].status);
      counts[all[i].status] = (counts[all[i].status] || 0) + 1;
      if (all[i].status === "待跟进") un++;
    }
    setBadge(un);
    var parts = [];
    for (j = 0; j < STATUSES.length; j++) {
      if (counts[STATUSES[j]]) parts.push(STATUSES[j] + " " + counts[STATUSES[j]]);
    }
    var filtered = [];
    for (i = 0; i < all.length; i++) {
      m = all[i];
      if (filter && m.status !== filter) continue;
      if (tagFilter && !hasTag(m, tagFilter)) continue;
      if (range) {
        var ts = new Date(m.time).getTime();
        if (isNaN(ts)) continue;
        if (range.from != null && ts < range.from) continue;
        if (range.to != null && ts >= range.to) continue;
      }
      if (devFilter === "__none") { if (m.device) continue; }
      else if (devFilter && m.device !== devFilter) continue;
      if (ispFilter === "__none") { if (m.isp) continue; }
      else if (ispFilter && m.isp !== ispFilter) continue;
      if (kw && (String(m.name) + " " + m.contact + " " + (m.contact2 || "") + " " + m.msg + " " + (m.note || "")
        + " " + m.status + " " + (m.tags || []).join(" ") + " " + (m.needSummary || "") + " " + (m.followPlan || "")
        + " " + (m.ip || "") + " " + (m.isp || "") + " " + (m.region || "") + " " + (m.device || "") + " " + (m.os || "") + " " + (m.browser || "")
        + " " + (m.code || "") + " " + (m.needType || "") + " " + (m.product || "") + " " + (m.quantity || "") + " " + (m.budget || "") + " " + (m.contactTime || "") + " " + fmtTime(m.time)
        ).toLowerCase().indexOf(kw) < 0) continue;
      filtered.push(m);
    }
    filtered.sort(function (a, b) {
      var ta = new Date(a.time).getTime() || 0, tb = new Date(b.time).getTime() || 0;
      if (sortMode === "old") return ta - tb;
      if (sortMode === "status") {
        var d = STATUSES.indexOf(normStatus(a.status)) - STATUSES.indexOf(normStatus(b.status));
        return d !== 0 ? d : tb - ta;
      }
      if (sortMode === "name") return String(a.name).localeCompare(String(b.name));
      return tb - ta;
    });
    currentFiltered = filtered;
    var anyFilter = filter || tagFilter || kw || range || devFilter || ispFilter;
    document.getElementById("msgSummary").textContent =
      "共 " + all.length + " 条留言" + (parts.length ? "（" + parts.join(" · ") + "）" : "")
      + (anyFilter ? "；筛选后 " + filtered.length + " 条" + (range ? "（日期：" + range.label + "）" : "") : "");
    var totalPages = pageSize > 0 ? Math.max(1, Math.ceil(filtered.length / pageSize)) : 1;
    if (pageNo > totalPages) pageNo = totalPages;
    if (pageNo < 1) pageNo = 1;
    var pageItems = pageSize > 0 ? filtered.slice((pageNo - 1) * pageSize, pageNo * pageSize) : filtered;
    var h = "", shown = 0;
    if (pageItems.length) {
      h += '<div class="msgtablewrap"><table class="msgtable"><thead><tr>'
        + '<th style="width:34px"><input type="checkbox" id="msgCheckAll" title="全选本页"></th>'
        + '<th>状态</th><th>姓名</th><th>联系方式</th><th>留言内容</th><th>留言时间</th>'
        + '<th>设备 / IP / 归属</th><th>业务标签</th><th style="width:218px">操作</th>'
        + "</tr></thead><tbody>";
    }
    for (i = 0; i < pageItems.length; i++) {
      m = pageItems[i];
      shown++;
      var contactLink = "";
      if (/^1[3-9]\d{9}$/.test(String(m.contact).replace(/[\s-]/g, ""))) {
        contactLink = ' <a href="tel:' + esc(m.contact) + '">拨打</a>';
      } else if (String(m.contact).indexOf("@") > 0) {
        contactLink = ' <a href="mailto:' + esc(m.contact) + '">发邮件</a>';
      }
      var headTags = "";
      for (j = 0; j < TAGS.length; j++) if (hasTag(m, TAGS[j])) headTags += '<span class="msgtagchip">' + TAGS[j] + "</span>";
      var tagBoxes = "";
      for (j = 0; j < TAGS.length; j++) {
        var on = hasTag(m, TAGS[j]);
        tagBoxes += '<label class="tg' + (on ? " on" : "") + '"><input type="checkbox" data-tag="' + TAGS[j] + '"'
          + (on ? " checked" : "") + ">" + TAGS[j] + "</label>";
      }
      var statusOpts = "";
      for (j = 0; j < STATUSES.length; j++) {
        statusOpts += "<option" + (m.status === STATUSES[j] ? " selected" : "") + ">" + STATUSES[j] + "</option>";
      }
      var devTxt = m.device ? m.device + (m.os ? " · " + m.os : "") + (m.browser ? " · " + m.browser : "") : "未记录（旧留言）";
      h += '<tr class="msgrow1" data-rowid="' + esc(m.id) + '">'
        + '<td><input type="checkbox" class="msgcheck" data-id="' + esc(m.id) + '"></td>'
        + '<td><span class="msgpill clickable ' + statusClass(m.status) + '" data-statusid="' + esc(m.id) + '" tabindex="0" title="点一下直接改状态">' + esc(m.status) + ' ▾</span></td>'
        + '<td><b>' + esc(m.name) + "</b>"
        + (m.code ? '<span class="sub">' + esc(m.code) + "</span>" : "")
        + (m.repeatCount ? '<span class="sub" style="color:#b54708;font-weight:700">以前咨询过 ' + m.repeatCount + ' 次</span>' : "")
        + (isOverdue(m) ? '<span class="sub" style="color:#b42318;font-weight:800">⚠ 超过1天未跟进</span>' : "")
        + "</td>"
        + '<td>' + esc(m.contact) + (m.contactType ? '<span class="sub">' + esc(m.contactType) + "</span>" : "") + contactLink + "</td>"
        + '<td class="ell" data-full="' + esc(m.msg) + '">' + esc(m.msg) + "</td>"
        + '<td style="white-space:nowrap">' + esc(fmtTime(m.time)) + "</td>"
        + '<td>' + (m.device === "手机" || m.device === "平板" ? "📱 " : "💻 ") + esc(devTxt)
        + '<span class="sub">IP ' + esc(m.ip || "未记录") + (m.region ? " · " + esc(m.region) : "") + (m.isp ? " · " + esc(m.isp) : "") + "</span>"
        + (m.emailStatus ? '<span class="sub">📧 ' + esc(m.emailStatus) + "</span>" : "") + "</td>"
        + '<td>' + (headTags || '<span style="color:#c0c4cc">—</span>') + "</td>"
        + '<td style="white-space:nowrap">'
        + '<button type="button" class="opbtn op-detail" data-rowact="detail" data-id="' + esc(m.id) + '">▤ 详情</button>'
        + '<button type="button" class="opbtn op-follow" data-rowact="follow" data-id="' + esc(m.id) + '">✎ 跟进</button>'
        + '<button type="button" class="opbtn op-del" data-rowact="del" data-id="' + esc(m.id) + '">🗑 删除</button>'
        + "</td></tr>"
        + '<tr class="msgdetail" data-detailid="' + esc(m.id) + '" style="display:none"><td colspan="9">'
        + '<div class="msgcard ' + statusClass(m.status) + '" data-id="' + esc(m.id) + '">'
        + '<div class="msgmeta">🕐 留言时间：<b>' + esc(fmtTime(m.time) || "未记录") + "</b>"
        + "　" + (m.device === "手机" || m.device === "平板" ? "📱" : "💻") + " 设备：<b>" + esc(devTxt) + "</b>"
        + "　🌐 IP：<b>" + esc(m.ip || "未记录（旧留言）") + "</b>"
        + (m.region ? "　归属地：<b>" + esc(m.region) + "</b>" : "")
        + (m.isp ? "　运营商：<b>" + esc(m.isp) + "</b>" : "")
        + (m.code ? "　编号：<b>" + esc(m.code) + "</b>" : "")
        + (m.needType ? "　需求类型：<b>" + esc(m.needType) + "</b>" : "")
        + (m.product ? "　意向产品：<b>" + esc(m.product) + "</b>" : "")
        + (m.quantity ? "　数量：<b>" + esc(m.quantity) + "</b>" : "")
        + (m.budget ? "　预算：<b>" + esc(m.budget) + "</b>" : "")
        + (m.contactTime ? "　期望联系：<b>" + esc(m.contactTime) + "</b>" : "")
        + (m.repeatCount ? "　<b style='color:#b54708'>以前咨询过 " + m.repeatCount + " 次</b>" : "")
        + "</div>"
        + (m.hasAttachment ? '<div style="margin:8px 0"><button type="button" class="gray" data-act="attachment">🖼 查看附件图片' + (m.attachmentName ? "（" + esc(m.attachmentName) + "）" : "") + '</button><div data-role="attachmentBox"></div></div>' : "")
        + '<div class="msgcols"><div class="msgcol-l"><div class="msgrow"><div class="c1"><label>姓名（可编辑）<input data-f="name" maxlength="40" value="' + esc(m.name) + '"></label></div>'
        + '<div class="c2"><label>联系方式（可编辑）<input data-f="contact" maxlength="80" value="' + esc(m.contact) + '"></label></div></div>'
        + '<label>留言内容（可编辑）<textarea data-f="msg" maxlength="800">' + esc(m.msg) + "</textarea></label>"
        + '<div class="msgtags"><span class="msgtags-t">业务标签（可多选）</span>' + tagBoxes + "</div></div>"
        + '<div class="msgcol-r"><div class="msgrow"><div class="c1"><label>联系方式补充（手机号/QQ号等）<input data-f="contact2" maxlength="80" placeholder="例如 138xxxx / QQ 123456" value="' + esc(m.contact2 || "") + '"></label></div>'
        + '<div class="c2"><label>沟通时间（第一次联系）<input data-f="firstContact" maxlength="40" placeholder="例如 2026-12-26 下午" value="' + esc(m.firstContact || "") + '"></label></div></div>'
        + '<div class="msgrow"><div class="c1"><label>客户需求摘要<input data-f="needSummary" maxlength="200" placeholder="例如 厂房三防灯 200 支，要报价" value="' + esc(m.needSummary || "") + '"></label></div>'
        + '<div class="c2"><label>跟进计划<input data-f="followPlan" maxlength="200" placeholder="例如 下周回访 / 等客户确认数量" value="' + esc(m.followPlan || "") + '"></label></div></div>'
        + '<div class="msgrow"><div class="c1"><label>需求类型<input data-f="needType" maxlength="40" value="' + esc(m.needType || "") + '"></label></div>'
        + '<div class="c2"><label>意向产品<input data-f="product" maxlength="80" value="' + esc(m.product || "") + '"></label></div></div>'
        + '<div class="msgrow"><div class="c1"><label>预计数量<input data-f="quantity" maxlength="40" value="' + esc(m.quantity || "") + '"></label></div>'
        + '<div class="c2"><label>预算范围<input data-f="budget" maxlength="40" value="' + esc(m.budget || "") + '"></label></div></div>'
        + '<label>期望联系时间<input data-f="contactTime" maxlength="40" value="' + esc(m.contactTime || "") + '"></label>'
        + '<label>跟进记录备注（只有后台看得到）<textarea data-f="note" maxlength="500" placeholder="例如：已电话沟通，报价待确认；下周三再回访">' + esc(m.note || "") + "</textarea></label>"
        + '<div class="msgops"><label>跟进状态 <select data-f="status">' + statusOpts + "</select></label>"
        + '<button type="button" data-act="save">💾 保存这条</button>'
        + '<button type="button" class="red" data-act="del">删除</button>'
        + '<span data-role="tip" style="font-weight:700"></span></div></div></div></div>'
        + "</td></tr>";
    }
    if (pageItems.length) h += "</tbody></table></div>";
    if (!all.length) h = "<p>还没有留言。官网有人提交“业务咨询”后会出现在这里。</p>";
    else if (!shown) h = "<p>没有符合筛选的留言。可以点“清除全部筛选”看全部，或换个日期范围。</p>";
    listEl.innerHTML = h;
    bindCards();
    bindRows();
    bindStatusPills();
    renderPager(filtered.length, totalPages);
  }

  function detailRow(id) {
    var rows = listEl.getElementsByTagName("tr");
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].getAttribute("data-detailid") === String(id)) return rows[i];
    }
    return null;
  }
  /* 详情展开时上面那行同步变色(open类),和展开框同色系,看出详情属于哪条;详情按钮文字同步收起/详情 */
  function syncRowOpen(id, opening) {
    var rows = listEl.getElementsByTagName("tr"), i, j;
    for (i = 0; i < rows.length; i++) {
      if (rows[i].getAttribute("data-rowid") !== String(id)) continue;
      rows[i].className = opening ? "msgrow1 open" : "msgrow1";
      var btns = rows[i].getElementsByTagName("button");
      for (j = 0; j < btns.length; j++) {
        if (btns[j].getAttribute("data-rowact") === "detail") btns[j].textContent = opening ? "▤ 收起" : "▤ 详情";
      }
      return;
    }
  }
  function bindRows() {
    var btns = listEl.getElementsByTagName("button"), i;
    for (i = 0; i < btns.length; i++) {
      (function (btn) {
        var act = btn.getAttribute("data-rowact");
        if (!act) return;
        btn.onclick = function () {
          var id = btn.getAttribute("data-id");
          if (act === "del") {
            if (!confirm("确定删除这条留言？删了找不回来。")) return;
            btn.disabled = true;
            api({ action: "delete", id: id }, function (j) {
              if (j.ok) { all = j.messages || []; render(); }
              else { btn.disabled = false; alert("❌ " + (j.error || "删除失败")); }
            });
            return;
          }
          var row = detailRow(id);
          if (!row) return;
          var opening = row.style.display === "none";
          row.style.display = opening ? "" : "none";
          syncRowOpen(id, opening);
          if (opening && act === "follow") {
            var card = row.getElementsByClassName("msgcard")[0];
            var note = card ? field(card, "note") : null;
            if (note) { note.focus(); if (note.scrollIntoView) note.scrollIntoView(false); }
          }
        };
      })(btns[i]);
    }
    var allBox = el("msgCheckAll");
    if (allBox) allBox.onclick = function () {
      var checks = listEl.getElementsByClassName("msgcheck");
      for (var k = 0; k < checks.length; k++) checks[k].checked = allBox.checked;
    };
  }


  /* 状态徽章点一下直接选状态:弹出8个状态,选完立刻保存,不用进详情 */
  var statusMenu = document.createElement("div");
  statusMenu.id = "msgStatusMenu";
  document.body.appendChild(statusMenu);
  var statusMenuFor = null;
  function statusMenuClose() { statusMenu.style.display = "none"; statusMenuFor = null; }
  function snapshotDetails() {
    var snap = {}, cards = listEl.getElementsByClassName("msgcard"), i, j;
    for (i = 0; i < cards.length; i++) {
      var card = cards[i], id = card.getAttribute("data-id");
      var row = detailRow(id), item = { open: !!(row && row.style.display !== "none"), fields: {}, tags: [] };
      var els = card.getElementsByTagName("*");
      for (j = 0; j < els.length; j++) {
        var f = els[j].getAttribute && els[j].getAttribute("data-f");
        if (f) item.fields[f] = els[j].value;
        if (els[j].getAttribute && els[j].getAttribute("data-tag") && els[j].checked) item.tags.push(els[j].getAttribute("data-tag"));
      }
      snap[id] = item;
    }
    var checks = listEl.getElementsByClassName("msgcheck");
    snap.__checked = [];
    for (i = 0; i < checks.length; i++) if (checks[i].checked) snap.__checked.push(checks[i].getAttribute("data-id"));
    return snap;
  }
  function restoreDetails(snap, changedId) {
    if (!snap) return;
    var cards = listEl.getElementsByClassName("msgcard"), i, j;
    for (i = 0; i < cards.length; i++) {
      var card = cards[i], id = card.getAttribute("data-id"), item = snap[id];
      if (!item) continue;
      var row = detailRow(id);
      if (row && item.open) { row.style.display = ""; syncRowOpen(id, true); }
      var els = card.getElementsByTagName("*");
      for (j = 0; j < els.length; j++) {
        var f = els[j].getAttribute && els[j].getAttribute("data-f");
        if (f && item.fields[f] !== undefined && !(id === changedId && f === "status")) els[j].value = item.fields[f];
        var tg = els[j].getAttribute && els[j].getAttribute("data-tag");
        if (tg) {
          els[j].checked = item.tags.indexOf(tg) >= 0;
          if (els[j].parentNode) els[j].parentNode.className = "tg" + (els[j].checked ? " on" : "");
        }
      }
    }
    var checks = listEl.getElementsByClassName("msgcheck"), chosen = snap.__checked || [];
    for (i = 0; i < checks.length; i++) checks[i].checked = chosen.indexOf(checks[i].getAttribute("data-id")) >= 0;
  }
  function openStatusMenu(pill) {
    var id = pill.getAttribute("data-statusid"), cur = "";
    for (var i = 0; i < all.length; i++) if (String(all[i].id) === String(id)) cur = normStatus(all[i].status);
    var h = '<div class="sm-title">改成哪个状态？点一下就保存</div>';
    for (var j = 0; j < STATUSES.length; j++) {
      h += '<button type="button" class="sm-item' + (STATUSES[j] === cur ? " cur" : "") + '" data-newstatus="' + STATUSES[j] + '">'
        + '<span class="msgpill ' + statusClass(STATUSES[j]) + '">' + STATUSES[j] + "</span>"
        + (STATUSES[j] === cur ? '<span class="sm-check">✓ 当前</span>' : "") + "</button>";
    }
    statusMenu.innerHTML = h;
    statusMenuFor = pill;
    statusMenu.style.display = "block";
    var r = pill.getBoundingClientRect();
    var vw = document.documentElement.clientWidth || window.innerWidth || 800;
    var vh = document.documentElement.clientHeight || window.innerHeight || 600;
    var w = statusMenu.offsetWidth || 190, hh = statusMenu.offsetHeight || 330;
    var left = r.left, top = r.bottom + 6;
    if (left + w > vw - 8) left = vw - w - 8;
    if (left < 8) left = 8;
    if (top + hh > vh - 8) top = r.top - hh - 6;
    if (top < 8) top = 8;
    statusMenu.style.left = left + "px";
    statusMenu.style.top = top + "px";
    var items = statusMenu.getElementsByTagName("button");
    for (var k = 0; k < items.length; k++) {
      (function (btn) {
        btn.onclick = function () {
          var ns = btn.getAttribute("data-newstatus");
          statusMenuClose();
          if (ns === cur) return;
          var oldHtml = pill.innerHTML, oldClass = pill.className;
          pill.innerHTML = "保存中…";
          pill.className = oldClass + " saving";
          var snap = snapshotDetails();
          api({ action: "update", id: id, status: ns }, function (res) {
            if (res.ok) { all = res.messages || all; render(); restoreDetails(snap, id); }
            else { pill.innerHTML = oldHtml; pill.className = oldClass; alert("❌ 状态没改成：" + (res.error || "保存失败")); }
          });
        };
      })(items[k]);
    }
  }
  function bindStatusPills() {
    var pills = listEl.getElementsByTagName("span");
    for (var i = 0; i < pills.length; i++) {
      (function (pill) {
        if (!pill.getAttribute("data-statusid")) return;
        pill.onclick = function (e) {
          e = e || window.event;
          if (e.stopPropagation) e.stopPropagation();
          if (statusMenu.style.display === "block" && statusMenuFor === pill) statusMenuClose();
          else openStatusMenu(pill);
        };
        pill.onkeydown = function (e) {
          e = e || window.event;
          if (e.keyCode === 13 || e.keyCode === 32) { if (e.preventDefault) e.preventDefault(); openStatusMenu(pill); }
          else if (e.keyCode === 27) statusMenuClose();
        };
      })(pills[i]);
    }
  }
  if (document.addEventListener) {
    document.addEventListener("mousedown", function (e) {
      if (statusMenu.style.display !== "block") return;
      var node = e.target || e.srcElement;
      while (node) {
        if (node === statusMenu || node === statusMenuFor) return;
        node = node.parentNode;
      }
      statusMenuClose();
    });
    document.addEventListener("keydown", function (e) { if (e.keyCode === 27) statusMenuClose(); });
    window.addEventListener("resize", statusMenuClose);
    window.addEventListener("scroll", statusMenuClose, true);
  }

  function renderPager(total, totalPages) {
    var box = el("msgPager");
    if (!box) return;
    if (!total) { box.innerHTML = ""; return; }
    var sizeOpts = [20, 50, 100, 0], opts = "", i;
    for (i = 0; i < sizeOpts.length; i++) {
      opts += '<option value="' + sizeOpts[i] + '"' + (pageSize === sizeOpts[i] ? " selected" : "") + ">"
        + (sizeOpts[i] === 0 ? "全部显示" : "每页 " + sizeOpts[i] + " 条") + "</option>";
    }
    box.innerHTML = '<span class="pginfo">筛选结果 ' + total + " 条 · 第 " + pageNo + " / " + totalPages + " 页</span>"
      + '<button type="button" class="gray" id="msgPrevPage"' + (pageNo <= 1 ? " disabled" : "") + ">上一页</button>"
      + '<button type="button" class="gray" id="msgNextPage"' + (pageNo >= totalPages ? " disabled" : "") + ">下一页</button>"
      + '<select id="msgPageSize">' + opts + "</select>";
    var prev = el("msgPrevPage"), next = el("msgNextPage"), size = el("msgPageSize");
    if (prev) prev.onclick = function () { if (pageNo > 1) { pageNo--; render(); } };
    if (next) next.onclick = function () { pageNo++; render(); };
    if (size) size.onchange = function () { pageSize = parseInt(size.value, 10) || 0; pageNo = 1; render(); };
  }
  function field(card, name) {
    var els = card.getElementsByTagName("*");
    for (var i = 0; i < els.length; i++) {
      if (els[i].getAttribute && els[i].getAttribute("data-f") === name) return els[i];
    }
    return null;
  }
  function collectTags(card) {
    var out = [], els = card.getElementsByTagName("input");
    for (var i = 0; i < els.length; i++) {
      if (els[i].getAttribute("data-tag") && els[i].checked) out.push(els[i].getAttribute("data-tag"));
    }
    return out;
  }
  function bindCards() {
    var tagInputs = listEl.getElementsByTagName("input");
    for (var t = 0; t < tagInputs.length; t++) {
      (function (inp) {
        if (!inp.getAttribute("data-tag")) return;
        inp.onchange = function () {
          var lab = inp.parentNode;
          if (lab) lab.className = "tg" + (inp.checked ? " on" : "");
        };
      })(tagInputs[t]);
    }
    var cards = listEl.getElementsByClassName("msgcard");
    for (var i = 0; i < cards.length; i++) {
      (function (card) {
        var btns = card.getElementsByTagName("button");
        for (var j = 0; j < btns.length; j++) {
          (function (btn) {
            btn.onclick = function () {
              var id = card.getAttribute("data-id");
              var act = btn.getAttribute("data-act");
              var tip = null, spans = card.getElementsByTagName("span");
              for (var k = 0; k < spans.length; k++) {
                if (spans[k].getAttribute("data-role") === "tip") tip = spans[k];
              }
              if (act === "attachment") {
                btn.disabled = true; btn.textContent = "正在加载附件…";
                api({ action: "getAttachment", id: id }, function (j) {
                  btn.disabled = false; btn.textContent = "🖼 查看附件图片";
                  var box = null, divs = card.getElementsByTagName("div");
                  for (var q = 0; q < divs.length; q++) if (divs[q].getAttribute("data-role") === "attachmentBox") box = divs[q];
                  if (j.ok && box) box.innerHTML = '<img alt="留言附件图片" style="max-width:100%;max-height:520px;border:1px solid #ccd6e6;border-radius:8px;margin-top:8px" src="' + j.attachment + '">';
                  else if (tip) tip.textContent = "❌ " + (j.error || "附件加载失败");
                });
              } else if (act === "del") {
                if (!confirm("确定删除这条留言？删了找不回来。")) return;
                btn.disabled = true;
                api({ action: "delete", id: id }, function (j) {
                  if (j.ok) { all = j.messages || []; render(); }
                  else { btn.disabled = false; if (tip) tip.textContent = "❌ " + (j.error || "删除失败"); }
                });
              } else {
                btn.disabled = true;
                if (tip) tip.textContent = "保存中…";
                api({
                  action: "update", id: id,
                  name: field(card, "name").value,
                  contact: field(card, "contact").value,
                  msg: field(card, "msg").value,
                  note: field(card, "note").value,
                  contact2: field(card, "contact2").value,
                  firstContact: field(card, "firstContact").value,
                  needSummary: field(card, "needSummary").value,
                  followPlan: field(card, "followPlan").value,
                  needType: field(card, "needType").value,
                  product: field(card, "product").value,
                  quantity: field(card, "quantity").value,
                  budget: field(card, "budget").value,
                  contactTime: field(card, "contactTime").value,
                  tags: collectTags(card),
                  status: field(card, "status").value
                }, function (j) {
                  btn.disabled = false;
                  if (j.ok) { all = j.messages || []; render(); }
                  else if (tip) tip.textContent = "❌ " + (j.error || "保存失败");
                });
              }
            };
          })(btns[j]);
        }
      })(cards[i]);
    }
  }
  function load() {
    if (!pw()) { listEl.innerHTML = "<p>登录后台后点“刷新留言”查看。</p>"; return; }
    listEl.innerHTML = "<p>正在加载留言…</p>";
    api({ action: "list" }, function (j) {
      if (j.ok) { all = j.messages || []; render(); }
      else listEl.innerHTML = "<p>❌ " + esc(j.error || "加载失败") + "</p>";
    });
  }
  document.getElementById("msgRefresh").onclick = load;
  function refilter() { pageNo = 1; render(); }
  document.getElementById("msgFilter").onchange = refilter;
  var tagFilterBind = document.getElementById("msgTagFilter");
  if (tagFilterBind) tagFilterBind.onchange = refilter;
  document.getElementById("msgSearch").onkeyup = refilter;
  ["msgDateQuick", "msgDeviceFilter", "msgIspFilter", "msgSort"].forEach(function (id) {
    var c = el(id); if (c) c.onchange = refilter;
  });
  ["msgDateFrom", "msgDateTo"].forEach(function (id) {
    var c = el(id);
    if (!c) return;
    c.onchange = function () {
      var q = el("msgDateQuick");
      if (q && (el("msgDateFrom").value || el("msgDateTo").value)) q.value = "custom";
      refilter();
    };
    c.onkeyup = c.onchange;
  });

  /* 开始/结束日期:鼠标点击弹出日历选择。360兼容模式没有原生日期选择器,
     自带日历在360/谷歌/手机上一致;选完开始日期自动打开结束日期。 */
  var cal = document.createElement("div");
  cal.id = "msgDateCal";
  document.body.appendChild(cal);
  var calTarget = null, calYear = 0, calMonth = 0;
  function calClose() { cal.style.display = "none"; calTarget = null; }
  function calPos() {
    if (!calTarget) return;
    var r = calTarget.getBoundingClientRect();
    var vw = document.documentElement.clientWidth || window.innerWidth || 800;
    var vh = document.documentElement.clientHeight || window.innerHeight || 600;
    var w = cal.offsetWidth || 296, h = cal.offsetHeight || 340;
    var left = r.left, top = r.bottom + 6;
    if (left + w > vw - 8) left = vw - w - 8;
    if (left < 8) left = 8;
    if (top + h > vh - 8) top = r.top - h - 6;
    if (top < 8) top = 8;
    cal.style.left = left + "px";
    cal.style.top = top + "px";
  }
  function calRender() {
    if (!calTarget) return;
    var now = new Date(), todayTs = dayStart(now);
    var selTs = parseDay(calTarget.value);
    var fromTs = parseDay(el("msgDateFrom") ? el("msgDateFrom").value : "");
    var toTs = parseDay(el("msgDateTo") ? el("msgDateTo").value : "");
    var first = new Date(calYear, calMonth, 1);
    var startDay = new Date(calYear, calMonth, 1 - first.getDay());
    var yMin = Math.min(now.getFullYear() - 6, calYear), yMax = Math.max(now.getFullYear() + 2, calYear);
    var h = '<div class="cal-hint">' + (calTarget.id === "msgDateFrom"
      ? "📅 正在选开始日期，点哪天选哪天（选完自动选结束日期）"
      : "📅 正在选结束日期，点哪天选哪天") + "</div>";
    h += '<div class="cal-head"><button type="button" data-act="prev" title="上个月">‹</button>'
      + '<span class="cal-ym"><select id="calYearSel">';
    for (var y = yMin; y <= yMax; y++) {
      h += '<option value="' + y + '"' + (y === calYear ? " selected" : "") + ">" + y + " 年</option>";
    }
    h += '</select><select id="calMonthSel">';
    for (var mo = 0; mo < 12; mo++) {
      h += '<option value="' + mo + '"' + (mo === calMonth ? " selected" : "") + ">" + (mo + 1) + " 月</option>";
    }
    h += '</select></span><button type="button" class="cal-next" data-act="next" title="下个月">›</button></div>';
    h += "<table><tr><th>日</th><th>一</th><th>二</th><th>三</th><th>四</th><th>五</th><th>六</th></tr>";
    for (var row = 0; row < 6; row++) {
      h += "<tr>";
      for (var col = 0; col < 7; col++) {
        var d = new Date(startDay.getFullYear(), startDay.getMonth(), startDay.getDate() + row * 7 + col);
        var ts = d.getTime(), cls = "";
        if (d.getMonth() !== calMonth) cls += " other";
        if (fromTs != null && toTs != null && ts > fromTs && ts < toTs) cls += " inrange";
        if (ts === todayTs) cls += " today";
        if (selTs != null && ts === selTs) cls += " sel";
        h += '<td><button type="button" class="' + cls.replace(/^\s+/, "") + '" data-day="' + fmtDay(ts) + '">' + d.getDate() + "</button></td>";
      }
      h += "</tr>";
    }
    h += '</table><div class="cal-foot">'
      + '<button type="button" class="cal-today" data-act="today">今天</button>'
      + '<button type="button" data-act="clear">清空这个日期</button>'
      + '<button type="button" class="cal-close" data-act="close">关闭</button></div>';
    cal.innerHTML = h;
    var ys = el("calYearSel"), ms = el("calMonthSel");
    if (ys) ys.onchange = function () { calYear = parseInt(ys.value, 10); calRender(); calPos(); };
    if (ms) ms.onchange = function () { calMonth = parseInt(ms.value, 10); calRender(); calPos(); };
  }
  function calOpen(input) {
    calTarget = input;
    var base = parseDay(input.value);
    if (base == null) {
      var other = el(input.id === "msgDateFrom" ? "msgDateTo" : "msgDateFrom");
      base = other ? parseDay(other.value) : null;
    }
    var d = base == null ? new Date() : new Date(base);
    calYear = d.getFullYear(); calMonth = d.getMonth();
    cal.style.display = "block";
    calRender();
    calPos();
  }
  function calPick(value) {
    if (!calTarget) return;
    var targetId = calTarget.id;
    calTarget.value = value;
    var fromEl = el("msgDateFrom"), toEl = el("msgDateTo");
    var f = parseDay(fromEl ? fromEl.value : ""), t = parseDay(toEl ? toEl.value : "");
    if (f != null && t != null && f > t && fromEl && toEl) {
      var tmp = fromEl.value; fromEl.value = toEl.value; toEl.value = tmp;
    }
    var q = el("msgDateQuick");
    if (q) q.value = (fromEl && fromEl.value) || (toEl && toEl.value) ? "custom" : "";
    refilter();
    if (value && targetId === "msgDateFrom" && toEl) calOpen(toEl);
    else calClose();
  }
  cal.onclick = function (e) {
    e = e || window.event;
    var node = e.target || e.srcElement;
    while (node && node !== cal && !node.getAttribute("data-day") && !node.getAttribute("data-act")) node = node.parentNode;
    if (!node || node === cal) return;
    var day = node.getAttribute("data-day"), act = node.getAttribute("data-act");
    if (day) { calPick(day); return; }
    if (act === "prev") { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } calRender(); calPos(); }
    else if (act === "next") { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } calRender(); calPos(); }
    else if (act === "today") calPick(fmtDay(dayStart(new Date())));
    else if (act === "clear") calPick("");
    else if (act === "close") calClose();
  };
  ["msgDateFrom", "msgDateTo"].forEach(function (id) {
    var c = el(id);
    if (!c) return;
    c.onclick = function () { calOpen(c); };
    c.onfocus = function () { calOpen(c); };
    c.onkeydown = function (e) {
      e = e || window.event;
      if (e.keyCode === 13 || e.keyCode === 32) {
        if (e.preventDefault) e.preventDefault();
        calOpen(c);
      } else if (e.keyCode === 27) calClose();
    };
  });
  function calOutside(e) {
    if (cal.style.display !== "block") return;
    var node = e.target || e.srcElement;
    while (node) {
      if (node === cal || node.id === "msgDateFrom" || node.id === "msgDateTo") return;
      node = node.parentNode;
    }
    calClose();
  }
  if (document.addEventListener) {
    document.addEventListener("mousedown", calOutside);
    document.addEventListener("keydown", function (e) { if (e.keyCode === 27) calClose(); });
    window.addEventListener("resize", calClose);
  }
  var clearBtn = el("msgClearFilters");
  if (clearBtn) clearBtn.onclick = function () {
    el("msgFilter").value = "";
    if (el("msgTagFilter")) el("msgTagFilter").value = "";
    el("msgSearch").value = "";
    if (el("msgDateQuick")) el("msgDateQuick").value = "";
    if (el("msgDateFrom")) el("msgDateFrom").value = "";
    if (el("msgDateTo")) el("msgDateTo").value = "";
    if (el("msgDeviceFilter")) el("msgDeviceFilter").value = "";
    if (el("msgIspFilter")) el("msgIspFilter").value = "";
    if (el("msgSort")) el("msgSort").value = "new";
    calClose();
    refilter();
  };

  var delSelBtn = el("msgDelSelected");
  if (delSelBtn) delSelBtn.onclick = function () {
    var checks = listEl.getElementsByClassName("msgcheck"), ids = [], i;
    for (i = 0; i < checks.length; i++) if (checks[i].checked) ids.push(checks[i].getAttribute("data-id"));
    if (!ids.length) { alert("先勾选要删除的留言，再点“删除选中”。"); return; }
    if (!confirm("确定删除选中的 " + ids.length + " 条留言？删了找不回来。")) return;
    delSelBtn.disabled = true;
    (function next(idx) {
      if (idx >= ids.length) { delSelBtn.disabled = false; render(); return; }
      api({ action: "delete", id: ids[idx] }, function (j) {
        if (j.ok) all = j.messages || all;
        next(idx + 1);
      });
    })(0);
  };
  document.getElementById("msgClearDone").onclick = function () {
    if (!confirm("确定清空已收尾留言（已处理 / 毫无意向 / 无效留言）？已成交的不会清。")) return;
    api({ action: "clearDone" }, function (j) {
      if (j.ok) { all = j.messages || []; render(); }
      else alert("❌ " + (j.error || "清空失败"));
    });
  };
  document.getElementById("msgExport").onclick = function () {
    var exportList = currentFiltered.length || all.length ? currentFiltered : all;
    if (!exportList.length) { alert("当前筛选结果为空，没有可导出的留言。"); return; }
    function q(v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }
    var rows = ["时间,留言编号,姓名,联系方式,需求类型,意向产品,预计数量,预算范围,期望联系时间,附件,以前咨询次数,留言内容,跟进状态,业务标签,联系方式补充,沟通时间,客户需求摘要,跟进计划,跟进记录备注,地区,IP,运营商,设备,系统,浏览器"];
    for (var i = 0; i < exportList.length; i++) {
      var m = exportList[i];
      rows.push([fmtTime(m.time), m.code || "", m.name, m.contact, m.needType || "", m.product || "", m.quantity || "", m.budget || "", m.contactTime || "", m.hasAttachment ? (m.attachmentName || "有附件") : "", m.repeatCount || 0, m.msg, normStatus(m.status), (m.tags || []).join("、"),
        m.contact2 || "", m.firstContact || "", m.needSummary || "", m.followPlan || "", m.note || "", m.region || "", m.ip || "", m.isp || "", m.device || "", m.os || "", m.browser || ""].map(q).join(","));
    }
    var a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent("\ufeff" + rows.join("\r\n"));
    a.download = "LED在线留言.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // ---- 留言同步邮箱配置（QQ邮箱，服务器/端口/标题已预填）----
  function mailTip(t, ok) {
    var el = document.getElementById("mailTip");
    if (el) { el.textContent = t || ""; el.style.color = ok ? "#15803d" : "#b42318"; }
  }
  function fillMail(mail) {
    if (!mail) return;
    document.getElementById("mailEnabled").checked = !!mail.enabled;
    document.getElementById("mailTo").value = mail.to || "";
    document.getElementById("mailFrom").value = mail.from || "";
    document.getElementById("mailHost").value = mail.host || "smtp.qq.com";
    document.getElementById("mailPort").value = mail.port || 465;
    document.getElementById("mailSubject").value = mail.subjectPrefix || "【LED官网留言】";
    document.getElementById("mailAuthCode").value = "";
    document.getElementById("mailAuthCode").placeholder =
      mail.hasAuthCode ? "授权码已保存（留空不改，要换才填新的）" : "填QQ邮箱授权码";
    document.getElementById("mailState").textContent = mail.ready
      ? "当前状态：✅ 已配置好，官网新留言会自动同步到 " + mail.to
      : "当前状态：还没配置完整，填好收件邮箱、发件邮箱、授权码后点“保存邮箱配置”，再点“发送测试邮件”确认。";
  }
  function loadMail() {
    if (!document.getElementById("mailCfgBox") || !pw()) return;
    api({ action: "mailConfigGet" }, function (j) { if (j.ok) fillMail(j.mail); });
  }
  var mailSaveBtn = document.getElementById("mailSave");
  if (mailSaveBtn) mailSaveBtn.onclick = function () {
    var to = document.getElementById("mailTo").value.replace(/^\s+|\s+$/g, "");
    var from = document.getElementById("mailFrom").value.replace(/^\s+|\s+$/g, "");
    if (!from && to) { from = to; document.getElementById("mailFrom").value = to; }
    mailSaveBtn.disabled = true;
    mailTip("保存中…", true);
    api({
      action: "mailConfigSave",
      enabled: document.getElementById("mailEnabled").checked,
      to: to, from: from,
      authCode: document.getElementById("mailAuthCode").value.replace(/^\s+|\s+$/g, ""),
      host: document.getElementById("mailHost").value,
      port: parseInt(document.getElementById("mailPort").value, 10) || 465,
      subjectPrefix: document.getElementById("mailSubject").value
    }, function (j) {
      mailSaveBtn.disabled = false;
      if (j.ok) { fillMail(j.mail); mailTip("✅ " + (j.tip || "已保存"), true); }
      else mailTip("❌ " + (j.error || "保存失败"), false);
    });
  };
  var mailTestBtn = document.getElementById("mailTest");
  if (mailTestBtn) mailTestBtn.onclick = function () {
    mailTestBtn.disabled = true;
    mailTip("正在发送测试邮件…", true);
    api({ action: "mailTest" }, function (j) {
      mailTestBtn.disabled = false;
      if (j.mail) fillMail(j.mail);
      if (j.ok) mailTip("✅ " + (j.tip || "测试邮件已发送"), true);
      else mailTip("❌ " + (j.error || "发送失败"), false);
    });
  };
  var nav = document.getElementById("navMessages");
  if (nav && nav.addEventListener) nav.addEventListener("click", function () { load(); loadMail(); });
  if (pw()) { load(); loadMail(); }
})();
