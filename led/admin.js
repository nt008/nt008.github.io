/* 360兼容模式(IE11)垫片：缺这些接口脚本会中途停掉，悬浮二维码/产品展示排在后面就执行不到 */
(function(){
  if(!Object.assign){Object.assign=function(t){for(var i=1;i<arguments.length;i++){var s=arguments[i]||{};for(var k in s){if(Object.prototype.hasOwnProperty.call(s,k))t[k]=s[k]}}return t}}
  if(!Array.from){Array.from=function(a,f){var r=[];for(var i=0;i<a.length;i++)r.push(f?f(a[i],i):a[i]);return r}}
  function listForEach(f){for(var i=0;i<this.length;i++)f(this[i],i,this)}
  if(window.NodeList&&!NodeList.prototype.forEach)NodeList.prototype.forEach=listForEach;
  if(window.HTMLCollection&&!HTMLCollection.prototype.forEach)HTMLCollection.prototype.forEach=listForEach;
  function appendNodes(){for(var i=0;i<arguments.length;i++){var n=arguments[i];this.appendChild(typeof n==="string"?document.createTextNode(n):n)}}
  if(window.Element&&!Element.prototype.append)Element.prototype.append=appendNodes;
  if(window.DocumentFragment&&!DocumentFragment.prototype.append)DocumentFragment.prototype.append=appendNodes;
  try{var d=document.createElement("div");d.classList.toggle("x",true);
    if(!d.classList.contains("x"))throw 0;
  }catch(e){
    if(window.DOMTokenList){var oldToggle=DOMTokenList.prototype.toggle;
      DOMTokenList.prototype.toggle=function(name,force){
        if(arguments.length>1){if(force)this.add(name);else this.remove(name);return !!force}
        return oldToggle.call(this,name)}}
  }
})();
function _regenerator() { /*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */ var r, e, o = "function" == typeof Symbol ? Symbol : {}, n = o.iterator || "@@iterator", a = o.toStringTag || "@@toStringTag"; function i(o, n, a, i) { var u = n && n.prototype instanceof Generator ? n : Generator, f = Object.create(u.prototype); return _regeneratorDefine2(f, "_invoke", function (t, o, n) { var a, i, u, f = 0, p = n || [], y = !1, G = { p: 0, n: 0, v: r, a: l, f: l.bind(r, 4), d: function d(t, e) { return a = t, i = 0, u = r, G.n = e, c; } }; function l(t, o) { for (i = t, u = o, e = 0; !y && f && !n && e < p.length; e++) { var n, a = p[e], l = G.p, F = a[2]; t > 3 ? (n = F === o) && (u = a[(i = a[4]) ? 5 : (i = 3, 3)], a[4] = a[5] = r) : a[0] <= l && ((n = t < 2 && l < a[1]) ? (i = 0, G.v = o, G.n = a[1]) : l < F && (n = t < 3 || a[0] > o || o > F) && (a[4] = t, a[5] = o, G.n = F, i = 0)); } if (n || t > 1) return c; throw y = !0, o; } return function (n, p, F) { if (f > 1) throw TypeError("Generator is already running"); for (y && 1 === p && l(p, F), i = p, u = F; (e = i < 2 ? r : u) || !y;) { a || (i ? (i > 1 && (G.n = i < 3 ? -1 : u), l(i, u)) : G.v = u); try { if (f = 2, a) { if (i || (n = "next"), e = a[n]) { if (!(e = e.call(a, u))) throw TypeError("iterator result is not an object"); if (!e.done) return e; u = e.value, i < 2 && (i = 0); } else 1 === i && (e = a.return) && e.call(a), i < 2 && (u = TypeError("The iterator does not provide a '" + n + "' method"), i = 1); a = r; } else if ((e = (y = G.n < 0) ? u : t.call(o, G)) !== c) break; } catch (t) { a = r, i = 1, u = t; } finally { f = 1; } } return { value: e, done: y }; }; }(o, a, i), !0), f; } var c = {}; function Generator() {} function GeneratorFunction() {} function GeneratorFunctionPrototype() {} e = Object.getPrototypeOf; var u = [][n] ? e(e([][n]())) : (_regeneratorDefine2(e = {}, n, function () { return this; }), e), f = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(u); function p(r) { return Object.setPrototypeOf ? Object.setPrototypeOf(r, GeneratorFunctionPrototype) : (r.__proto__ = GeneratorFunctionPrototype, _regeneratorDefine2(r, a, "GeneratorFunction")), r.prototype = Object.create(f), r; } return GeneratorFunction.prototype = GeneratorFunctionPrototype, _regeneratorDefine2(f, "constructor", GeneratorFunctionPrototype), _regeneratorDefine2(GeneratorFunctionPrototype, "constructor", GeneratorFunction), GeneratorFunction.displayName = "GeneratorFunction", _regeneratorDefine2(GeneratorFunctionPrototype, a, "GeneratorFunction"), _regeneratorDefine2(f), _regeneratorDefine2(f, a, "Generator"), _regeneratorDefine2(f, n, function () { return this; }), _regeneratorDefine2(f, "toString", function () { return "[object Generator]"; }), (_regenerator = function _regenerator() { return { w: i, m: p }; })(); }
function _regeneratorDefine2(e, r, n, t) { var i = Object.defineProperty; try { i({}, "", {}); } catch (e) { i = 0; } _regeneratorDefine2 = function _regeneratorDefine(e, r, n, t) { function o(r, n) { _regeneratorDefine2(e, r, function (e) { return this._invoke(r, n, e); }); } r ? i ? i(e, r, { value: n, enumerable: !t, configurable: !t, writable: !t }) : e[r] = n : (o("next", 0), o("throw", 1), o("return", 2)); }, _regeneratorDefine2(e, r, n, t); }
function asyncGeneratorStep(n, t, e, r, o, a, c) { try { var i = n[a](c), u = i.value; } catch (n) { return void e(n); } i.done ? t(u) : Promise.resolve(u).then(r, o); }
function _asyncToGenerator(n) { return function () { var t = this, e = arguments; return new Promise(function (r, o) { var a = n.apply(t, e); function _next(n) { asyncGeneratorStep(a, r, o, _next, _throw, "next", n); } function _throw(n) { asyncGeneratorStep(a, r, o, _next, _throw, "throw", n); } _next(void 0); }); }; }
function _createForOfIteratorHelper(e, t) { var _n = "undefined" != typeof Symbol && e[Symbol.iterator] || e["@@iterator"]; if (!_n) { if (Array.isArray(e) || (_n = _unsupportedIterableToArray(e)) || t && e && "number" == typeof e.length) { _n && (e = _n); var o = 0, F = function F() {}; return { s: F, n: function n() { return o >= e.length ? { done: !0 } : { done: !1, value: e[o++] }; }, e: function e(r) { throw r; }, f: F }; } throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); } var a, i, u = !0; return { s: function s() { _n = _n.call(e); }, n: function n() { u = !0; var r = _n.next(); return r.done ? { done: !0 } : { value: r.value, done: u = !1 }; }, e: function e(r) { a = !0, i = r; }, f: function f() { try { if (!u) { var r = _n.return; if (null != r && (r = r.call(_n), Object(r) !== r)) throw TypeError("iterator result is not an object"); } } finally { if (a) throw i; } } }; }
function _unsupportedIterableToArray(t, e) { if (t) { if ("string" == typeof t) return _arrayLikeToArray(t, e); var o = {}.toString.call(t).slice(8, -1); return "Object" === o && t.constructor && (o = t.constructor.name), "Map" === o || "Set" === o ? Array.from(t) : "Arguments" === o || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(o) ? _arrayLikeToArray(t, e) : void 0; } }
function _arrayLikeToArray(r, a) { (null == a || a > r.length) && (a = r.length); for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e]; return n; }
function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
var KEY = "fanxstar_config_v1";
var cfg = JSON.parse(JSON.stringify(window.SITE_CONFIG));
try {
  var p = JSON.parse(localStorage.getItem(KEY));
  if (p && p.site) {
    var d = cfg;
    cfg = p;
    cfg.contact = Object.assign({}, d.contact, cfg.contact || {});
    cfg.gallery = cfg.gallery || d.gallery; cfg.showcase = Object.assign({}, d.showcase||{}, cfg.showcase||{});
    mergeNested(d);
    ["phone", "email"].forEach(function (k) {
      if (/^请在后台填写/.test(cfg.contact[k] || "")) cfg.contact[k] = "";
    });
  }
} catch (e) {}
function mergeNested(d) {
  ["site", "about", "contact", "showcase", "nav", "headings", "sections", "marquee", "cta"].forEach(function (k) {
    cfg[k] = Object.assign({}, d[k] || {}, cfg[k] || {});
  });
  if (!Array.isArray(cfg.segments)) cfg.segments = d.segments;
  if (!Array.isArray(cfg.stats)) cfg.stats = d.stats;
  if (!Array.isArray(cfg.highlights)) cfg.highlights = d.highlights;
  if (!Array.isArray(cfg.solutions)) cfg.solutions = d.solutions;
  if (!Array.isArray(cfg.advantages)) cfg.advantages = d.advantages;
  if (!Array.isArray(cfg.applications)) cfg.applications = d.applications;
  if (!Array.isArray(cfg.gallery)) cfg.gallery = d.gallery;
  cfg.footerPlus = Object.assign({}, d.footerPlus || {}, cfg.footerPlus || {});
  if (!Array.isArray(cfg.footerPlus.advantages)) cfg.footerPlus.advantages = d.footerPlus.advantages;
  if (!Array.isArray(cfg.footerPlus.columns)) cfg.footerPlus.columns = d.footerPlus.columns;
  if (!Array.isArray(cfg.footerPlus.qrs)) cfg.footerPlus.qrs = d.footerPlus.qrs;
  if (cfg.footerBrand == null) cfg.footerBrand = d.footerBrand;
  if (cfg.footerDesc == null) cfg.footerDesc = d.footerDesc;
}
var $ = function $(id) {
  return document.getElementById(id);
};
/* 后台图片点击放大预览:统一委托,覆盖 Logo/大图/关于/产品/场景/板块/二维码等全部缩略图 */
function openImgPreview(src, caption) {
  if (!src) return;
  var box = $("imgLightbox");
  if (!box) {
    box = document.createElement("div");
    box.id = "imgLightbox";
    box.innerHTML = '<button type="button" class="lb-close" title="关闭">×</button>' +
      '<div class="lb-wrap"><img alt="放大预览"><div class="lb-cap"></div>' +
      '<div class="lb-hint">点大图可按原尺寸放大/还原 · 点空白处或按 Esc 关闭</div></div>';
    document.body.appendChild(box);
    box.onclick = function (e) {
      var t = e.target || e.srcElement;
      if (t && t.tagName === "IMG") {
        t.className = t.className === "zoomed" ? "" : "zoomed";
        return;
      }
      closeImgPreview();
    };
  }
  var im = box.getElementsByTagName("img")[0];
  im.className = "";
  im.src = src;
  box.getElementsByClassName("lb-cap")[0].textContent = caption || "";
  box.style.display = "block";
  box.scrollTop = 0;
}
function closeImgPreview() {
  var box = $("imgLightbox");
  if (box) box.style.display = "none";
}
document.addEventListener("click", function (e) {
  var t = e.target || e.srcElement;
  if (!t || t.tagName !== "IMG") return;
  var box = $("imgLightbox");
  if (box && box.style.display === "block") return; /* 大图自身点击由灯箱处理 */
  var main = $("adminMain");
  if (!main || !main.contains(t)) return;
  var src = t.getAttribute("src") || "";
  if (!src) return;
  /* 产品列表小图在可展开的表头里:只放大,不触发展开/收起 */
  if (e.stopPropagation) e.stopPropagation();
  if (e.preventDefault) e.preventDefault();
  var cap = t.getAttribute("data-caption") || t.alt || "";
  if (/点击放大预览/.test(cap)) cap = cap.replace(/（点击放大预览）$/, "");
  openImgPreview(src, cap);
}, true);
document.addEventListener("keydown", function (e) {
  if ((e.keyCode || e.which) === 27) closeImgPreview();
});
function field(box, label, value, path, area) {
  var l = document.createElement("label");
  l.textContent = label;
  var i = document.createElement(area ? "textarea" : "input");
  i.value = value || "";
  i.maxLength = area ? 2000 : 300;
  i.oninput = function () {
    return setPath(path, i.value);
  };
  box.append(l, i);
}
function imgField(box, label, value, path, spec) {
  spec = spec || { w: 1000, h: 700 };
  field(box, label, value, path);
  var input = box.lastChild;
  var row = document.createElement("div");
  row.style.cssText = "overflow:hidden;margin:8px 0 4px";
  var prev = document.createElement("img");
  prev.alt = label;
  prev.title = label + "（点击放大预览）";
  prev.setAttribute("data-caption", label);
  var pw = spec.small ? 84 : 120;
  prev.style.cssText = "float:left;width:" + pw + "px;height:" + Math.max(34, Math.round(pw * spec.h / spec.w)) + "px;object-fit:cover;border-radius:10px;border:1px solid #ccd6e6;background:#eef2f8;margin-right:12px";
  var show = function show(v) {
    prev.src = /^(images\/|data:image\/)/.test(v || "") ? (document.documentMode ? v.replace(/\.webp$/, ".jpg") : v) : "";
  };
  show(value);
  var pick = document.createElement("label");
  pick.textContent = "📷 选择图片文件换这张";
  pick.style.cssText = "float:left;background:#e8eef7;border-radius:999px;padding:10px 18px;font-weight:800;cursor:pointer;margin:0 12px 6px 0";
  var file = document.createElement("input");
  file.type = "file";
  file.accept = "image/*";
  file.style.display = "none";
  pick.appendChild(file);
  var tip = document.createElement("span");
  tip.style.cssText = "display:block;overflow:hidden;color:#5a6b85;font-size:13px;line-height:1.6;padding-top:4px";
  tip.textContent = (spec.fit ? "上传后自动完整缩放为 " + spec.w + "×" + spec.h + "（不裁切），再点保存" : "上传后自动裁成前端尺寸 " + spec.w + "×" + spec.h + "，再点保存") + "；点左边缩略图可放大预览";
  file.onchange = function () {
    var f = file.files && file.files[0];
    if (!f) return;
    tip.textContent = "正在处理图片…";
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
          setPath(path, url);
          input.value = "（已选本地图片，保存后生效）";
          show(url);
          tip.textContent = spec.fit ? "✅ 已自动完整缩放为 " + spec.w + "×" + spec.h + "，记得点保存" : "✅ 已自动裁成前端尺寸 " + spec.w + "×" + spec.h + "，记得点保存";
        } catch (e) {
          tip.textContent = "这张图片处理失败，换一张试试";
        }
      };
      im.onerror = function () {
        tip.textContent = "这张图片打不开，换一张试试";
      };
      im.src = rd.result;
    };
    rd.onerror = function () {
      tip.textContent = "读取失败，再选一次";
    };
    rd.readAsDataURL(f);
  };
  input.addEventListener("input", function () {
    return show(input.value);
  });
  row.append(prev, pick, tip);
  box.append(row);
}
function setPath(p, v) {
  var a = p.split(".");
  var o = cfg;
  for (var i = 0; i < a.length - 1; i++) o = o[a[i]];
  o[a[a.length - 1]] = v;
}
function switchField(box, label, value, path) {
  var l = document.createElement("label");
  l.style.cssText = "display:flex;align-items:center;gap:12px;cursor:pointer;font-weight:800";
  var i = document.createElement("input");
  i.type = "checkbox";
  i.checked = value !== false && value !== "0" && value !== 0;
  i.style.cssText = "width:26px;height:26px;flex:0 0 auto;cursor:pointer;margin-right:12px";
  var t = document.createElement("span");
  t.textContent = label + (i.checked ? "（已开，官网显示）" : "（已关，官网不显示）");
  i.onchange = function () {
    setPath(path, i.checked);
    t.textContent = label + (i.checked ? "（已开，官网显示）" : "（已关，官网不显示）");
  };
  l.append(i, t);
  box.append(l);
}

/* 关于页官网效果实时预览:填满页面下方,改字/换图/开关立刻反映;亮点在"页面文字与开关"里改 */
var _aboutPrevSig = "";
function aboutPrevSrc(v) {
  v = v || "images/about-factory.webp";
  return /^(images\/|data:image\/)/.test(v) ? (document.documentMode ? v.replace(/\.webp$/, ".jpg") : v) : "";
}
function buildAboutPreview() {
  var box = $("aboutPreview");
  if (!box) return;
  box.innerHTML = "";
  var wrap = document.createElement("div"); wrap.className = "about-prev";
  var h = document.createElement("div"); h.className = "about-prev-h";
  h.textContent = "官网效果预览";
  var hs = document.createElement("span");
  hs.textContent = "和官网“关于”一栏同样的排版；亮点卡在“页面文字与开关 → 关于亮点”里改";
  h.appendChild(hs); wrap.appendChild(h);
  var imgBox = document.createElement("div"); imgBox.className = "about-prev-img"; imgBox.id = "aboutPrevImg";
  var txtBox = document.createElement("div"); txtBox.className = "about-prev-txt"; txtBox.id = "aboutPrevTxt";
  wrap.append(imgBox, txtBox);
  box.appendChild(wrap);
  _aboutPrevSig = "";
  updateAboutPreview();
  var form = $("aboutForm");
  if (form) { form.oninput = updateAboutPreview; form.onchange = updateAboutPreview; }
  if (!window._aboutPrevTimer) {
    window._aboutPrevTimer = setInterval(updateAboutPreview, 900);
  }
}
function updateAboutPreview() {
  var imgBox = $("aboutPrevImg"), txtBox = $("aboutPrevTxt");
  if (!imgBox || !txtBox || !cfg.about) return;
  var a = cfg.about;
  var sig = [a.title, a.text, a.image, a.imageEnabled, a.caption, a.badgeEnabled, a.badgeValue, a.badgeLabel,
             JSON.stringify(cfg.highlights || [])].join("|");
  if (sig === _aboutPrevSig) return;
  _aboutPrevSig = sig;
  imgBox.innerHTML = "";
  if (a.imageEnabled === false || a.imageEnabled === "0" || a.imageEnabled === 0) {
    var off = document.createElement("div"); off.className = "about-prev-off";
    off.textContent = "关于配图已关，官网不显示这张图";
    imgBox.appendChild(off);
  } else {
    var im = document.createElement("img");
    im.alt = "关于配图预览"; im.title = "关于配图（点击放大预览）";
    im.setAttribute("data-caption", "关于配图");
    im.src = aboutPrevSrc(a.image);
    imgBox.appendChild(im);
    if (!(a.badgeEnabled === false || a.badgeEnabled === "0" || a.badgeEnabled === 0)) {
      var bd = document.createElement("div"); bd.className = "about-prev-badge";
      var bv = document.createElement("b"); bv.textContent = a.badgeValue || "";
      var bl = document.createElement("span"); bl.textContent = a.badgeLabel || "";
      bd.append(bv, bl); imgBox.appendChild(bd);
    }
    if (a.caption) {
      var cap = document.createElement("div"); cap.className = "about-prev-cap";
      cap.textContent = a.caption; imgBox.appendChild(cap);
    }
  }
  txtBox.innerHTML = "";
  var t = document.createElement("h3"); t.textContent = a.title || "";
  var p = document.createElement("p"); p.textContent = a.text || "";
  txtBox.append(t, p);
  var hl = cfg.highlights || [];
  if (hl.length) {
    var hw = document.createElement("div"); hw.className = "about-prev-hl";
    hl.forEach(function (x) {
      var d = document.createElement("div");
      var b = document.createElement("b"); b.textContent = x.title || "";
      var s = document.createElement("span"); s.textContent = x.text || "";
      d.append(b, s); hw.appendChild(d);
    });
    txtBox.appendChild(hw);
  }
}
var _openProd = -1;
function render() {
  ["siteForm", "aboutForm", "products", "gallery", "news", "contactForm", "segmentsForm", "pageForm", "footerForm"].forEach(function (id) {
    return $(id).innerHTML = "";
  });
  field($("siteForm"), "浏览器页面标题", cfg.site.title, "site.title");
  field($("siteForm"), "公司全称", cfg.site.company, "site.company");
  field($("siteForm"), "首页小标题", cfg.site.slogan, "site.slogan");
  field($("siteForm"), "首页大标题（可换行）", cfg.site.heroTitle, "site.heroTitle", 1);
  field($("siteForm"), "首页介绍", cfg.site.heroText, "site.heroText", 1);
  field($("siteForm"), "左上角公司名（导航品牌）", cfg.site.brand, "site.brand");
  field($("siteForm"), "左上角英文小字", cfg.site.brandSub, "site.brandSub");
  switchField($("siteForm"), "左上角 Logo", cfg.site.logoEnabled, "site.logoEnabled");
  imgField($("siteForm"), "Logo 图片（不换就用默认四点标志）", cfg.site.logoImage || "", "site.logoImage", { w: 600, h: 600, fit: true });
  field($("siteForm"), "首页主按钮文字", cfg.site.heroButton, "site.heroButton");
  field($("siteForm"), "首页副按钮文字", cfg.site.heroButton2, "site.heroButton2");
  switchField($("siteForm"), "首页大图", cfg.site.heroImageEnabled, "site.heroImageEnabled");
  imgField($("siteForm"), "首页大图", cfg.site.heroImage || "images/hero-warehouse.webp", "site.heroImage", { w: 1100, h: 1067 });
  field($("siteForm"), "首页大图下面的说明", cfg.site.heroCaption, "site.heroCaption");
  field($("siteForm"), "首页大图标签1（清空不显示）", cfg.site.heroChip1, "site.heroChip1");
  field($("siteForm"), "首页大图标签2（清空不显示）", cfg.site.heroChip2, "site.heroChip2");
  /* 关于页:全部字段一页展开(左文字右大图),不再左列表只显一项留大片空白 */
  var aboutCols = document.createElement("div"); aboutCols.className = "about-cols";
  var aboutL = document.createElement("div"); aboutL.className = "about-left";
  var aboutR = document.createElement("div"); aboutR.className = "about-right";
  aboutCols.append(aboutL, aboutR); $("aboutForm").append(aboutCols);
  field(aboutL, "关于标题", cfg.about.title, "about.title");
  field(aboutL, "关于介绍", cfg.about.text, "about.text", 1);
  switchField(aboutL, "配图上的年份徽章", cfg.about.badgeEnabled, "about.badgeEnabled");
  field(aboutL, "徽章大字（如 2016）", cfg.about.badgeValue, "about.badgeValue");
  field(aboutL, "徽章小字", cfg.about.badgeLabel, "about.badgeLabel");
  switchField(aboutR, "关于配图", cfg.about.imageEnabled, "about.imageEnabled");
  imgField(aboutR, "关于配图", cfg.about.image || "images/about-factory.webp", "about.image", { w: 1100, h: 900 });
  field(aboutR, "关于配图下面的说明", cfg.about.caption, "about.caption");
  buildAboutPreview();
  switchField($("products"), "产品展示页面", !cfg.showcase || cfg.showcase.enabled, "showcase.enabled");
  field($("products"), "产品展示标题", cfg.showcase && cfg.showcase.title, "showcase.title");
  field($("products"), "产品展示说明", cfg.showcase && cfg.showcase.desc, "showcase.desc", 1);
  var pc = $("prodCount");
  if (pc) pc.textContent = cfg.products.length;
  cfg.products.forEach(function (p, i) {
    var d = document.createElement("div");
    d.className = "item prod";
    $("products").append(d);
    var on = p.enabled !== false && p.enabled !== "0" && p.enabled !== 0;
    var head = document.createElement("div");
    head.className = "prod-head";
    var thumb = document.createElement("img");
    thumb.alt = p.name || "产品图片";
    thumb.title = (p.name || "产品图片") + "（点击放大预览）";
    thumb.setAttribute("data-caption", p.name || "产品图片");
    if (/^(images\/|data:image\/)/.test(p.image || "")) thumb.src = document.documentMode ? p.image.replace(/\.webp$/, ".jpg") : p.image;
    var pt = document.createElement("div");
    pt.className = "pt";
    var ptn = document.createElement("b");
    ptn.textContent = "产品 " + (i + 1) + " · " + (p.name || "未命名");
    var pts = document.createElement("span");
    pts.textContent = (p.cat || "未分类") + (p.model ? " · " + p.model : "");
    pt.append(ptn, pts);
    var st = document.createElement("span");
    st.className = on ? "st" : "st off";
    st.textContent = on ? "已开" : "已关";
    var tg = document.createElement("button");
    tg.type = "button";
    tg.className = "gray prod-toggle";
    head.append(thumb, pt, tg, st);
    d.append(head);
    var body = document.createElement("div");
    body.className = "prod-body";
    d.append(body);
    var open = (_openProd === i);
    body.style.display = open ? "block" : "none";
    tg.textContent = open ? "收起 ▲" : "展开编辑 ▼";
    head.onclick = function () {
      var willOpen = body.style.display === "none";
      var bodies = document.getElementsByClassName("prod-body");
      var toggles = document.getElementsByClassName("prod-toggle");
      for (var k = 0; k < bodies.length; k++) {
        bodies[k].style.display = "none";
        if (toggles[k]) toggles[k].textContent = "展开编辑 ▼";
      }
      if (willOpen) {
        body.style.display = "block";
        tg.textContent = "收起 ▲";
        _openProd = i;
      } else {
        _openProd = -1;
      }
    };
    switchField(body, "这个产品在官网显示", p.enabled, "products.".concat(i, ".enabled"));
    function cols(a, b2) {
      var wrap = document.createElement("div");
      wrap.className = "cols";
      var c1 = document.createElement("div"); c1.className = "col";
      var c2 = document.createElement("div"); c2.className = "col r";
      wrap.append(c1, c2);
      body.append(wrap);
      a(c1); b2(c2);
    }
    cols(function (c) { field(c, "产品名", p.name, "products.".concat(i, ".name")); },
         function (c) { field(c, "展示分类（如 工矿照明/道路照明）", p.cat, "products.".concat(i, ".cat")); });
    cols(function (c) { field(c, "型号", p.model, "products.".concat(i, ".model")); },
         function (c) { field(c, "亮点", p.tag, "products.".concat(i, ".tag")); });
    var imgBox = document.createElement("div");
    imgBox.className = "imgbox";
    body.append(imgBox);
    imgField(imgBox, "产品图片", p.image || "", "products.".concat(i, ".image"), { w: 916, h: 410, small: 1 });
    field(body, "描述/介绍", p.desc, "products.".concat(i, ".desc"), 1);
    field(body, "规格", p.spec, "products.".concat(i, ".spec"));
    var b = document.createElement("button");
    b.className = "red";
    b.textContent = "删除这个产品";
    b.onclick = function () {
      if (confirm("确定删除？")) {
        cfg.products.splice(i, 1);
        if (_openProd >= cfg.products.length) _openProd = cfg.products.length - 1;
        render();
      }
    };
    body.append(b);
  });
  (cfg.gallery || []).forEach(function (p, i) {
    var d = document.createElement("div");
    d.className = "item";
    d.innerHTML = "<b>场景图 " + (i + 1) + "</b>";
    $("gallery").append(d);
    switchField(d, "这张场景图在官网显示", p.enabled, "gallery.".concat(i, ".enabled"));
    imgField(d, "场景图片", p.image || "", "gallery.".concat(i, ".image"), { w: 1136, h: 528 });
    field(d, "图片下面的说明文字", p.caption, "gallery.".concat(i, ".caption"));
    var gb = document.createElement("button");
    gb.className = "red"; gb.textContent = "删除这张场景图";
    gb.onclick = function () { if (confirm("确定删除？")) { cfg.gallery.splice(i, 1); render(); } };
    d.append(gb);
  });
  cfg.news.forEach(function (p, i) {
    var d = document.createElement("div");
    d.className = "item";
    d.innerHTML = "<b>新闻 " + (i + 1) + "</b>";
    $("news").append(d);
    field(d, "日期", p.date, "news.".concat(i, ".date"));
    field(d, "标题", p.title, "news.".concat(i, ".title"));
    field(d, "内容", p.text, "news.".concat(i, ".text"), 1);
    var b = document.createElement("button");
    b.className = "red";
    b.textContent = "删除这条新闻";
    b.onclick = function () {
      if (confirm("确定删除？")) {
        cfg.news.splice(i, 1);
        render();
      }
    };
    d.append(b);
  });
  field($("contactForm"), "地址", cfg.contact.address, "contact.address");
  field($("contactForm"), "联系人", cfg.contact.person, "contact.person");
  field($("contactForm"), "电话（选填，不填官网不显示）", cfg.contact.phone, "contact.phone");
  field($("contactForm"), "手机号（选填，不填官网不显示）", cfg.contact.mobile, "contact.mobile");
  field($("contactForm"), "微信号（选填，不填官网不显示）", cfg.contact.wechat, "contact.wechat");
  field($("contactForm"), "QQ号（选填，不填官网不显示）", cfg.contact.qq, "contact.qq");
  field($("contactForm"), "邮箱（选填，不填官网不显示）", cfg.contact.email, "contact.email");
  field($("contactForm"), "邮编", cfg.contact.zip, "contact.zip");
  field($("contactForm"), "工作时间", cfg.contact.hours, "contact.hours");
  switchField($("contactForm"), "地址在官网显示", cfg.contact.addressEnabled, "contact.addressEnabled");
  switchField($("contactForm"), "联系人在官网显示", cfg.contact.personEnabled, "contact.personEnabled");
  switchField($("contactForm"), "电话在官网显示", cfg.contact.phoneEnabled, "contact.phoneEnabled");
  switchField($("contactForm"), "手机号在官网显示", cfg.contact.mobileEnabled, "contact.mobileEnabled");
  switchField($("contactForm"), "微信号在官网显示", cfg.contact.wechatEnabled, "contact.wechatEnabled");
  switchField($("contactForm"), "QQ号在官网显示", cfg.contact.qqEnabled, "contact.qqEnabled");
  switchField($("contactForm"), "邮箱在官网显示", cfg.contact.emailEnabled, "contact.emailEnabled");
  switchField($("contactForm"), "邮编在官网显示", cfg.contact.zipEnabled, "contact.zipEnabled");
  switchField($("contactForm"), "工作时间在官网显示", cfg.contact.hoursEnabled, "contact.hoursEnabled");
  switchField($("contactForm"), "底部二维码在官网显示（前台不能关闭，只能在这里开关）", cfg.contact.qrEnabled, "contact.qrEnabled");
  imgField($("contactForm"), "底部二维码图片（可换成微信二维码）", cfg.contact.qrImage || "images/contact-qr.png", "contact.qrImage", { w: 600, h: 600, fit: true });
  field($("contactForm"), "二维码下面文字", cfg.contact.qrText || "扫码联系我们", "contact.qrText");
  switchField($("contactForm"), "右侧悬浮二维码在官网显示（前台没有关闭按钮，只能在这里开关）", cfg.contact.floatQrEnabled, "contact.floatQrEnabled");
  imgField($("contactForm"), "悬浮二维码图片（可换成微信二维码）", cfg.contact.floatQrImage || "images/contact-qr.png", "contact.floatQrImage", { w: 600, h: 600, fit: true });
  field($("contactForm"), "悬浮二维码下面文字", cfg.contact.floatQrText || "扫码咨询", "contact.floatQrText");
  field($("contactForm"), "页脚", cfg.footer, "footer");
  /* 业务板块图：可换图/改字/开关/增删 */
  (cfg.segments || []).forEach(function (p, i) {
    var d = document.createElement("div");
    d.className = "item";
    d.innerHTML = "<b>板块图 " + (i + 1) + "</b>";
    $("segmentsForm").append(d);
    switchField(d, "这张板块图在官网显示", p.enabled, "segments.".concat(i, ".enabled"));
    imgField(d, "板块图片", p.image || "", "segments.".concat(i, ".image"), { w: 760, h: 980 });
    field(d, "板块标题", p.title, "segments.".concat(i, ".title"));
    field(d, "板块小字说明", p.small, "segments.".concat(i, ".small"));
    field(d, "点开跳到（#showcase 产品展示 / #products 产品 / #apps 应用 / #about 关于 / #contact 联系）", p.href, "segments.".concat(i, ".href"));
    var b = document.createElement("button");
    b.className = "red"; b.textContent = "删除这张板块图";
    b.onclick = function () { if (confirm("确定删除？")) { cfg.segments.splice(i, 1); render(); } };
    d.append(b);
  });
  /* 页面文字与整块开关 */
  var pf = $("pageForm");
  function head(t) { var h = document.createElement("h3"); h.textContent = t; h.style.cssText = "margin:22px 0 4px;font-size:17px"; pf.append(h); }
  head("整块板块开 / 关（关掉官网不显示这一块）");
  [["segments","五大业务板块"],["products","核心产品"],["apps","应用场景"],["about","关于公司"],["news","新闻动态"],["cta","咨询横幅"],["contact","联系区"],["footer","页脚"],["stats","首页数字条"],["highlights","关于亮点"],["advantages","优势卡片"],["solutions","解决方案卡"],["gallery","应用场景图"],["applications","应用标签"]].forEach(function (x) {
    switchField(pf, x[1], cfg.sections[x[0]], "sections." + x[0]);
  });
  head("导航菜单文字");
  [["products","导航：产品"],["showcase","导航：产品展示"],["apps","导航：应用"],["about","导航：关于"],["news","导航：新闻"],["cta","导航：业务咨询按钮"]].forEach(function (x) {
    field(pf, x[1], cfg.nav[x[0]], "nav." + x[0]);
  });
  head("各栏目标题与说明");
  [["segEyebrow","业务板块英文小字"],["segTitle","业务板块标题"],["segDesc","业务板块说明"],["productsEyebrow","产品英文小字"],["productsTitle","产品标题"],["productsDesc","产品说明"],["appsEyebrow","应用英文小字"],["appsTitle","应用标题"],["appsDesc","应用说明"],["newsEyebrow","新闻英文小字"],["newsTitle","新闻标题"],["contactEyebrow","联系英文小字"],["contactTitle","联系标题"],["contactIntro","联系区介绍"],["formTitle","咨询表单标题"],["formDesc","咨询表单说明"]].forEach(function (x) {
    field(pf, x[1], cfg.headings[x[0]], "headings." + x[0], /Desc|Intro/.test(x[0]) ? 1 : 0);
  });
  head("首页滚动字条");
  switchField(pf, "滚动字条", cfg.marquee.enabled, "marquee.enabled");
  field(pf, "滚动字条内容（用逗号隔开）", cfg.marquee.words, "marquee.words", 1);
  head("咨询横幅");
  field(pf, "横幅大标题", cfg.cta.title, "cta.title");
  field(pf, "横幅说明", cfg.cta.text, "cta.text", 1);
  field(pf, "横幅按钮文字", cfg.cta.button, "cta.button");
  head("页脚文字");
  field(pf, "页脚品牌名", cfg.footerBrand, "footerBrand");
  field(pf, "页脚介绍", cfg.footerDesc, "footerDesc", 1);
  function listEditor(title, arr, fields, blank) {
    head(title);
    (arr || []).forEach(function (p, i) {
      var d = document.createElement("div");
      d.className = "item";
      d.innerHTML = "<b>" + title + " " + (i + 1) + "</b>";
      pf.append(d);
      fields.forEach(function (f) {
        var path = title === "首页数字条" ? "stats" : title === "关于亮点" ? "highlights" : title === "解决方案卡" ? "solutions" : "advantages";
        if (f[0] === "points") {
          var l = document.createElement("label"); l.textContent = f[1];
          var inp = document.createElement("input");
          inp.value = (p.points || []).join("，");
          inp.oninput = function () { p.points = inp.value.split(/[,，]/).map(function (x) { return x.trim(); }).filter(function (x) { return x; }); };
          d.append(l, inp);
        } else {
          field(d, f[1], p[f[0]], path + "." + i + "." + f[0], f[2] ? 1 : 0);
        }
      });
      var b = document.createElement("button");
      b.className = "red"; b.textContent = "删除这一条";
      b.onclick = function () { if (confirm("确定删除？")) { arr.splice(i, 1); render(); } };
      d.append(b);
    });
    var add = document.createElement("button");
    add.textContent = "＋ 添加一条";
    add.onclick = function () { arr.push(JSON.parse(JSON.stringify(blank))); render(); };
    pf.append(add);
  }
  listEditor("首页数字条", cfg.stats, [["value","大字"],["label","小字"]], { value: "新数字", label: "说明" });
  listEditor("关于亮点", cfg.highlights, [["title","标题"],["text","说明",1]], { title: "新亮点", text: "说明" });
  listEditor("解决方案卡", cfg.solutions, [["title","标题"],["desc","介绍",1],["points","标签（逗号隔开）"]], { title: "新方案", desc: "介绍", points: ["标签"] });
  listEditor("优势卡片", cfg.advantages, [["title","标题"],["text","说明",1]], { title: "新优势", text: "说明" });
  head("应用标签（一行一个）");
  var al = document.createElement("label"); al.textContent = "应用场景标签";
  var at = document.createElement("textarea");
  at.value = (cfg.applications || []).join("\n");
  at.oninput = function () { cfg.applications = at.value.split("\n").map(function (x) { return x.trim(); }).filter(function (x) { return x; }); };
  pf.append(al, at);

  /* 页脚优势条+链接栏目+多二维码：可开关/增删/换图 */
  (function () {
    var ff = $("footerForm"); if (!ff) return;
    if (!cfg.footerPlus) cfg.footerPlus = { enabled: true, advantagesEnabled: true, advantages: [], linksEnabled: true, columns: [], qrsEnabled: true, qrs: [] };
    var fp = cfg.footerPlus;
    function fhead(t) { var h = document.createElement("h3"); h.textContent = t; h.style.cssText = "margin:22px 0 4px;font-size:17px"; ff.append(h); }
    function delBtn(box, label, fn) { var b = document.createElement("button"); b.type = "button"; b.className = "red"; b.textContent = label; b.onclick = function () { if (confirm("确定删除？")) { fn(); render(); } }; box.append(b); }
    function addBtn(label, fn) { var b = document.createElement("button"); b.type = "button"; b.textContent = label; b.onclick = function () { fn(); render(); }; ff.append(b); }
    switchField(ff, "页脚浅色区（优势+链接+多二维码）", fp.enabled, "footerPlus.enabled");
    fhead("① 优势条（专 / 稳 / 好 / 省那种）");
    switchField(ff, "优势条整排显示", fp.advantagesEnabled, "footerPlus.advantagesEnabled");
    (fp.advantages || []).forEach(function (p, i) {
      var d = document.createElement("div"); d.className = "item";
      d.innerHTML = "<b>优势 " + (i + 1) + "</b>"; ff.append(d);
      switchField(d, "这一项在官网显示", p.enabled, "footerPlus.advantages." + i + ".enabled");
      field(d, "图标里的字（一个字，如 专/稳/好/省）", p.icon, "footerPlus.advantages." + i + ".icon");
      field(d, "标题", p.title, "footerPlus.advantages." + i + ".title");
      field(d, "小字说明", p.text, "footerPlus.advantages." + i + ".text");
      delBtn(d, "删除这一项优势", function () { fp.advantages.splice(i, 1); });
    });
    addBtn("＋ 添加一项优势", function () { fp.advantages.push({ icon: "光", title: "新优势", text: "说明文字", enabled: true }); });
    fhead("② 链接栏目（产品中心 / 公司介绍那种）");
    switchField(ff, "链接栏目整块显示", fp.linksEnabled, "footerPlus.linksEnabled");
    (fp.columns || []).forEach(function (c, i) {
      var d = document.createElement("div"); d.className = "item";
      d.innerHTML = "<b>栏目 " + (i + 1) + "</b>"; ff.append(d);
      switchField(d, "这个栏目在官网显示", c.enabled, "footerPlus.columns." + i + ".enabled");
      field(d, "栏目标题", c.title, "footerPlus.columns." + i + ".title");
      (c.links || []).forEach(function (l, j) {
        var ld = document.createElement("div");
        ld.style.cssText = "border:1px dashed #ccd6e6;border-radius:10px;padding:4px 14px 12px;margin:12px 0";
        ld.innerHTML = "<b>链接 " + (j + 1) + "</b>"; d.append(ld);
        switchField(ld, "这个链接在官网显示", l.enabled, "footerPlus.columns." + i + ".links." + j + ".enabled");
        field(ld, "链接文字", l.text, "footerPlus.columns." + i + ".links." + j + ".text");
        field(ld, "点开去哪（#products 产品 / #showcase 展示 / #apps 应用 / #about 关于 / #news 新闻 / #contact 联系，或完整 https:// 网址）", l.href, "footerPlus.columns." + i + ".links." + j + ".href");
        delBtn(ld, "删除这个链接", function () { c.links.splice(j, 1); });
      });
      var ab = document.createElement("button"); ab.type = "button"; ab.textContent = "＋ 给这个栏目加一个链接";
      ab.onclick = function () { c.links.push({ text: "新链接", href: "#contact", enabled: true }); render(); };
      d.append(ab);
      delBtn(d, "删除整个栏目", function () { fp.columns.splice(i, 1); });
    });
    addBtn("＋ 添加一个链接栏目", function () { fp.columns.push({ title: "新栏目", enabled: true, links: [{ text: "新链接", href: "#contact", enabled: true }] }); });
    fhead("③ 多个二维码（微信 / 业务 / 官网那种）");
    switchField(ff, "多二维码整块显示", fp.qrsEnabled, "footerPlus.qrsEnabled");
    (fp.qrs || []).forEach(function (p, i) {
      var d = document.createElement("div"); d.className = "item";
      d.innerHTML = "<b>二维码 " + (i + 1) + "</b>"; ff.append(d);
      switchField(d, "这个二维码在官网显示", p.enabled, "footerPlus.qrs." + i + ".enabled");
      field(d, "二维码上面的标题（如 微信咨询）", p.title, "footerPlus.qrs." + i + ".title");
      imgField(d, "二维码图片（可换成微信二维码）", p.image || "images/contact-qr.png", "footerPlus.qrs." + i + ".image", { w: 600, h: 600, fit: true });
      field(d, "二维码下面的小字", p.text, "footerPlus.qrs." + i + ".text");
      delBtn(d, "删除这个二维码", function () { fp.qrs.splice(i, 1); });
    });
    addBtn("＋ 添加一个二维码", function () { fp.qrs.push({ title: "新二维码", image: "images/contact-qr.png", text: "扫码联系我们", enabled: true }); });
  })();

}
function clean(v) {
  var d = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 0;
  if (d > 6) return null;
  if (typeof v === "boolean" || typeof v === "number") return v;
  if (typeof v === "string") return v.indexOf("data:image/") === 0 ? v.slice(0, 1500000) : v.slice(0, 2000);
  if (Array.isArray(v)) return v.slice(0, 100).map(function (x) {
    return clean(x, d + 1);
  });
  if (v && _typeof(v) === "object") {
    var o = {};
    var _iterator = _createForOfIteratorHelper(Object.keys(v).slice(0, 50)),
      _step;
    try {
      for (_iterator.s(); !(_step = _iterator.n()).done;) {
        var k = _step.value;
        if (/^[a-zA-Z0-9_]+$/.test(k)) o[k] = clean(v[k], d + 1);
      }
    } catch (err) {
      _iterator.e(err);
    } finally {
      _iterator.f();
    }
    return o;
  }
  return null;
}
$("addProduct").onclick = function () {
  cfg.products.push({
    name: "新产品", cat: "工矿照明", model: "FX-001",
    image: "images/product-linear.webp",
    tag: "亮点",
    desc: "产品介绍",
    spec: "规格"
  });
  _openProd = cfg.products.length - 1;
  render();
};
$("addGallery").onclick = function () {
  cfg.gallery.push({ image: "images/app-warehouse.webp", caption: "新场景", enabled: true });
  render();
};
$("addSegment").onclick = function () {
  cfg.segments.push({ image: "images/product-linear.webp", title: "新板块", small: "说明文字", href: "#products", enabled: true });
  render();
};
$("addNews").onclick = function () {
  cfg.news.unshift({
    date: new Date().toISOString().slice(0, 10),
    title: "新标题",
    text: "新闻内容"
  });
  render();
};
$("save").onclick = function () {
  try {
    localStorage.setItem(KEY, JSON.stringify(clean(cfg)));
    $("msg").textContent = "保存成功！打开官网刷新即可看到。";
  } catch (e) {
    $("msg").textContent = "⚠️ 图片太多太大了，这台浏览器存不下：少换几张大图，或换小一点的照片再保存。";
  }
};
$("export").onclick = function () {
  var a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(cfg, null, 2)], {
    type: "application/json"
  }));
  a.download = "FANXSTAR官网备份.json";
  a.click();
  URL.revokeObjectURL(a.href);
};
$("import").onchange = /*#__PURE__*/function () {
  var _ref = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee(e) {
    var _p, _t, _t2, _t3, _t4;
    return _regenerator().w(function (_context) {
      while (1) switch (_context.p = _context.n) {
        case 0:
          _context.p = 0;
          _t = clean;
          _t2 = JSON;
          _t3 = _t2.parse;
          _context.n = 1;
          return e.target.files[0].text();
        case 1:
          _p = _t(_t3.call(_t2, _context.v));
          if (!(!_p.site || !Array.isArray(_p.products))) {
            _context.n = 2;
            break;
          }
          throw 0;
        case 2:
          cfg = Object.assign(JSON.parse(JSON.stringify(window.SITE_CONFIG)), _p);
          mergeNested(window.SITE_CONFIG);
          render();
          $("msg").textContent = "导入成功，请点保存。";
          _context.n = 4;
          break;
        case 3:
          _context.p = 3;
          _t4 = _context.v;
          alert("备份文件不对，未导入。");
        case 4:
          return _context.a(2);
      }
    }, _callee, null, [[0, 3]]);
  }));
  return function (_x) {
    return _ref.apply(this, arguments);
  };
}();
$("reset").onclick = function () {
  if (confirm("恢复默认内容？")) {
    localStorage.removeItem(KEY);
    cfg = JSON.parse(JSON.stringify(window.SITE_CONFIG));
    render();
  }
};
render();
$("pwChange").onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee2() {
  var cur, n1, n2, m, r, j, _t5;
  return _regenerator().w(function (_context2) {
    while (1) switch (_context2.p = _context2.n) {
      case 0:
        cur = $("pwCur").value, n1 = $("pwNew").value, n2 = $("pwNew2").value, m = $("pwMsg");
        if (!(n1.length < 6)) {
          _context2.n = 1;
          break;
        }
        m.textContent = "❌ 新密码至少6位";
        return _context2.a(2);
      case 1:
        if (!(n1 !== n2)) {
          _context2.n = 2;
          break;
        }
        m.textContent = "❌ 两次新密码不一样";
        return _context2.a(2);
      case 2:
        m.textContent = "正在修改…";
        _context2.p = 3;
        _context2.n = 4;
        return fetch("/api/led-admin-change", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            current: cur,
            next: n1
          })
        });
      case 4:
        r = _context2.v;
        _context2.n = 5;
        return r.json().catch(function () {
          return {};
        });
      case 5:
        j = _context2.v;
        if (!(!r.ok || !j.ok)) {
          _context2.n = 6;
          break;
        }
        throw new Error(j.error || "修改失败");
      case 6:
        localStorage.setItem("led_admin_pw", n1);
        $("pwCur").value = "";
        $("pwNew").value = "";
        $("pwNew2").value = "";
        m.textContent = "✅ 密码已修改，下次登录用新密码。";
        _context2.n = 8;
        break;
      case 7:
        _context2.p = 7;
        _t5 = _context2.v;
        m.textContent = "❌ " + _t5.message;
      case 8:
        return _context2.a(2);
    }
  }, _callee2, null, [[3, 7]]);
}));