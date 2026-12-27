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
/* LED官网独立：彻底清除任何残留的返回工具首页按钮（含旧缓存注入） */(function () {
  function kill() {
    var els = document.querySelectorAll(".tool-home-btn,#tool-home-float-style,#tool-home-move,a[href='../'],a[href='/']");
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.classList && e.classList.contains("brand")) continue;
      if ((e.textContent || "").indexOf("返回工具首页") > -1 || e.className.indexOf("tool-home") > -1 || e.id.indexOf("tool-home") > -1) {
        if (e.parentNode) e.parentNode.removeChild(e);
      }
    }
  }
  kill();
  document.addEventListener("DOMContentLoaded", kill);
  setTimeout(kill, 300);
  setTimeout(kill, 1200);
})();
var KEY = "fanxstar_config_v1";
var cfg = JSON.parse(JSON.stringify(window.SITE_CONFIG));
try {
  var s = window.__LED_PUBLISHED__ ? JSON.stringify(window.__LED_PUBLISHED__) : (window.__LED_PREVIEW_DRAFT__ ? localStorage.getItem(KEY) : null);
  if (s) {
    var p = JSON.parse(s);
    if (p && p.site && Array.isArray(p.products)) {
      var d = cfg;
      cfg = p;
      cfg.solutions = cfg.solutions || d.solutions;
      cfg.highlights = cfg.highlights || d.highlights;
      cfg.gallery = cfg.gallery || d.gallery;
      cfg.contact = Object.assign({}, d.contact, cfg.contact || {});
      ["site", "about", "showcase", "nav", "headings", "sections", "marquee", "cta"].forEach(function (k) {
        cfg[k] = Object.assign({}, d[k] || {}, cfg[k] || {});
      });
      if (!Array.isArray(cfg.segments)) cfg.segments = d.segments;
      if (!Array.isArray(cfg.stats)) cfg.stats = d.stats;
      if (!Array.isArray(cfg.advantages)) cfg.advantages = d.advantages;
      if (!Array.isArray(cfg.applications)) cfg.applications = d.applications;
      cfg.footerPlus = Object.assign({}, d.footerPlus || {}, cfg.footerPlus || {});
      if (!Array.isArray(cfg.footerPlus.advantages)) cfg.footerPlus.advantages = d.footerPlus.advantages;
      if (!Array.isArray(cfg.footerPlus.columns)) cfg.footerPlus.columns = d.footerPlus.columns;
      if (!Array.isArray(cfg.footerPlus.qrs)) cfg.footerPlus.qrs = d.footerPlus.qrs;
      if (cfg.footerBrand == null) cfg.footerBrand = d.footerBrand;
      if (cfg.footerDesc == null) cfg.footerDesc = d.footerDesc;
    }
  }
} catch (e) {}
["phone", "email"].forEach(function (k) {
  if (/^请在后台填写/.test(cfg.contact[k] || "")) cfg.contact[k] = "";
});
var $ = function $(id) {
    return document.getElementById(id);
  },
  txt = function txt(id, v) {
    var e = $(id);
    if (e) e.textContent = v || "";
  };
var NO_WEBP = !!document.documentMode;
var safeImg = function safeImg(v, f) {
  v = v || "";
  if (/^images\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$/.test(v)) return NO_WEBP ? v.replace(/\.webp$/, ".jpg") : v;
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) return v;
  return NO_WEBP && f ? f.replace(/\.webp$/, ".jpg") : f;
};
$("heroImage").src = safeImg(cfg.site.heroImage, "images/hero-warehouse.webp");
$("aboutImage").src = safeImg(cfg.about.image, "images/about-factory.webp");
document.title = (cfg.seo && cfg.seo.title) || cfg.site.title || document.title;
(function(){var seo=cfg.seo||{};function meta(name,val,prop){if(!val)return;var m=document.querySelector(prop?'meta[property="'+name+'"]':'meta[name="'+name+'"]');if(!m){m=document.createElement("meta");if(prop)m.setAttribute("property",name);else m.setAttribute("name",name);document.head.appendChild(m);}m.setAttribute("content",val);}meta("description",seo.description);meta("keywords",seo.keywords);meta("og:title",seo.shareTitle||seo.title||cfg.site.title,1);meta("og:description",seo.shareDesc||seo.description,1);meta("og:image",seo.shareImage?safeImg(seo.shareImage,""):"",1);})();
txt("brand", cfg.site.brand);
txt("slogan", cfg.site.slogan);
txt("heroButton", cfg.site.heroButton);
txt("aboutTitle", cfg.about.title);
txt("aboutText", cfg.about.text);
txt("company", cfg.site.company);
txt("address", cfg.contact.address);
txt("person", cfg.contact.person);
txt("phone", cfg.contact.phone);
txt("mobile", cfg.contact.mobile);
txt("wechat", cfg.contact.wechat);
txt("qq", cfg.contact.qq);
txt("email", cfg.contact.email);
txt("zip", cfg.contact.zip);
txt("hours", cfg.contact.hours);
txt("footer", cfg.footer);
/* 全部可换/可开关（背景层除外）：文字、电话、图片、板块 */
function isOn(v) { return v !== false && v !== "0" && v !== 0; }
function showEl(e, on) { if (e) e.style.display = isOn(on) ? "" : "none"; }
txt("heroText", cfg.site.heroText);
txt("brandSub", cfg.site.brandSub);
txt("heroButton2", cfg.site.heroButton2);
txt("heroCaption", cfg.site.heroCaption);
txt("heroChip1", cfg.site.heroChip1);
txt("heroChip2", cfg.site.heroChip2);
showEl($("heroChip1"), cfg.site.heroChip1);
showEl($("heroChip2"), cfg.site.heroChip2);
showEl($("heroPhoto"), cfg.site.heroImageEnabled);
showEl($("aboutPhoto"), cfg.about.imageEnabled);
txt("aboutCaption", cfg.about.caption);
txt("aboutBadgeValue", cfg.about.badgeValue);
txt("aboutBadgeLabel", cfg.about.badgeLabel);
showEl($("aboutBadge"), cfg.about.badgeEnabled);
(function () {
  var box = $("logoBox"), im = $("logoImage");
  showEl(box, cfg.site.logoEnabled);
  var src = cfg.site.logoImage ? safeImg(cfg.site.logoImage, "") : "";
  if (src && im) {
    im.src = src; im.style.display = "block";
    var dots = box.getElementsByTagName("i");
    for (var i = 0; i < dots.length; i++) dots[i].style.display = "none";
  }
})();
(function () {
  var nav = cfg.nav || {}, hd = cfg.headings || {}, sec = cfg.sections || {};
  txt("navProducts", nav.products); txt("navShowcase", nav.showcase); txt("navApps", nav.apps);
  txt("navAbout", nav.about); txt("navNews", nav.news); txt("navCta", nav.cta);
  txt("footProducts", nav.products); txt("footApps", nav.apps); txt("footAbout", nav.about);
  ["segEyebrow","segTitle","segDesc","productsEyebrow","productsTitle","productsDesc","appsEyebrow","appsTitle","appsDesc","newsEyebrow","newsTitle","contactEyebrow","contactTitle","contactIntro","formTitle","formDesc"].forEach(function (k) { txt(k, hd[k]); });
  txt("ctaTitle", cfg.cta && cfg.cta.title); txt("ctaText", cfg.cta && cfg.cta.text); txt("ctaButton", cfg.cta && cfg.cta.button);
  txt("footerBrand", cfg.footerBrand); txt("footerDesc", cfg.footerDesc);
  showEl($("segmentsSec"), sec.segments); showEl($("products"), sec.products);
  showEl($("apps"), sec.apps); showEl($("about"), sec.about); showEl($("news"), sec.news);
  showEl($("ctaBand"), sec.cta); showEl($("contact"), sec.contact); showEl($("footerSec"), sec.footer);
  showEl($("stats"), sec.stats); showEl($("highlights"), sec.highlights);
  showEl($("advGrid"), sec.advantages); showEl($("solutionGrid"), sec.solutions);
  showEl($("appsBox"), sec.applications); showEl($("galleryBox"), sec.gallery);
  showEl($("navProducts"), sec.products); showEl($("footProducts"), sec.products);
  showEl($("navApps"), sec.apps); showEl($("footApps"), sec.apps);
  showEl($("navAbout"), sec.about); showEl($("footAbout"), sec.about);
  showEl($("navNews"), sec.news); showEl($("navCta"), sec.contact);
  showEl($("navShowcase"), !cfg.showcase || cfg.showcase.enabled);
})();
(function () {
  var ph = $("phone"), em = $("email"), mb = $("mobile"), qq = $("qq");
  if (ph && cfg.contact.phone) ph.href = "tel:" + String(cfg.contact.phone).replace(/[^0-9+]/g, "");
  if (mb && cfg.contact.mobile) mb.href = "tel:" + String(cfg.contact.mobile).replace(/[^0-9+]/g, "");
  if (em && cfg.contact.email) em.href = "mailto:" + cfg.contact.email;
  if (qq && cfg.contact.qq && /^[0-9]{5,12}$/.test(String(cfg.contact.qq).replace(/\s/g, ""))) {
    qq.href = "https://wpa.qq.com/msgrd?v=3&uin=" + String(cfg.contact.qq).replace(/\s/g, "") + "&site=qq&menu=yes";
    qq.target = "_blank"; qq.rel = "noopener";
  }
})();
(function () {
  var box = $("footQr");
  if (!box) return;
  var on = cfg.contact.qrEnabled !== false && cfg.contact.qrEnabled !== "0" && cfg.contact.qrEnabled !== 0;
  var src = safeImg(cfg.contact.qrImage, "images/contact-qr.png");
  if (!on || !src) { box.style.display = "none"; return; }
  $("qrImage").src = src;
  txt("qrText", cfg.contact.qrText || "扫码联系我们");
})();
["address", "person", "phone", "mobile", "wechat", "qq", "email", "zip", "hours"].forEach(function (id) {
  var e = $(id);
  if (e && e.parentNode && (!e.textContent || cfg.contact[id + "Enabled"] === false || cfg.contact[id + "Enabled"] === "0")) e.parentNode.style.display = "none";
});
(function () {
  var h = $("heroTitle"),
    t = cfg.site.heroTitle || "";
  var parts = t.split("\n");
  h.textContent = "";
  parts.forEach(function (p, i) {
    var s = document.createElement("span");
    if (i === parts.length - 1 && parts.length > 1) s.className = "accent";
    s.textContent = p;
    h.appendChild(s);
    if (i < parts.length - 1) h.appendChild(document.createElement("br"));
  });
})();
function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
/* 页脚优势条+链接栏目+多二维码：后台可开关/增删/换图（背景层除外） */
(function () {
  var box = $("footPlus"); if (!box) return;
  var fp = cfg.footerPlus || {};
  var sec = cfg.sections || {};
  if (!isOn(fp.enabled) || !isOn(sec.footer)) { box.style.display = "none"; return; }
  var oldLinks = $("footLinks"), oldQr = $("footQr");
  if (oldLinks) oldLinks.style.display = "none";
  if (oldQr) oldQr.style.display = "none";
  var adv = $("footAdv"); adv.innerHTML = "";
  if (isOn(fp.advantagesEnabled)) {
    (fp.advantages || []).forEach(function (x) {
      if (!isOn(x.enabled)) return;
      var item = el("div", "footAdvItem");
      item.appendChild(el("div", "footAdvIcon", x.icon || "光"));
      var t = el("div", "footAdvTxt");
      t.appendChild(el("b", "", x.title || ""));
      t.appendChild(el("span", "", x.text || ""));
      item.appendChild(t); adv.appendChild(item);
    });
  }
  if (!adv.childNodes.length) adv.style.display = "none";
  var cols = $("footCols"); cols.innerHTML = "";
  function safeHref(v) {
    v = String(v || "");
    if (/^#[A-Za-z][A-Za-z0-9_-]*$/.test(v)) return v;
    if (/^(https?:\/\/|tel:|mailto:)/i.test(v)) return v;
    return "#contact";
  }
  if (isOn(fp.linksEnabled)) {
    (fp.columns || []).forEach(function (c) {
      if (!isOn(c.enabled)) return;
      var col = el("div", "footCol");
      col.appendChild(el("h3", "", c.title || ""));
      (c.links || []).forEach(function (l) {
        if (!isOn(l.enabled) || !l.text) return;
        var a = el("a", "", l.text); a.href = safeHref(l.href);
        if (/^https?:\/\//i.test(a.href)) { a.target = "_blank"; a.rel = "noopener"; }
        col.appendChild(a);
      });
      cols.appendChild(col);
    });
  }
  if (isOn(fp.qrsEnabled)) {
    var qrCol = el("div", "footQrCol");
    var any = false;
    (fp.qrs || []).forEach(function (q) {
      if (!isOn(q.enabled)) return;
      any = true;
      var item = el("div", "footQrItem");
      item.appendChild(el("h3", "", q.title || "扫码联系"));
      var im = document.createElement("img");
      im.loading = "lazy"; im.alt = q.title || "二维码";
      im.src = safeImg(q.image, "images/contact-qr.png");
      item.appendChild(im);
      item.appendChild(el("p", "", q.text || ""));
      qrCol.appendChild(item);
    });
    if (any) cols.appendChild(qrCol);
  }
  if (!cols.childNodes.length) cols.style.display = "none";
})();
/* 业务板块图：后台可换图/改字/开关/增删（背景层除外） */
(function () {
  var row = $("segRow");
  if (!row) return;
  row.innerHTML = "";
  var hrefs = ["#products", "#showcase", "#apps", "#about", "#news", "#contact", "#top"];
  (cfg.segments || []).forEach(function (x) {
    if (!isOn(x.enabled)) return;
    var a = el("a", "segTile");
    a.href = hrefs.indexOf(x.href) > -1 ? x.href : "#products";
    var im = document.createElement("img");
    im.loading = "lazy"; im.alt = x.title || "";
    im.src = safeImg(x.image, "images/product-linear.webp");
    a.appendChild(im);
    a.appendChild(el("span", "segShade"));
    a.appendChild(el("b", "", x.title || ""));
    a.appendChild(el("small", "", x.small || ""));
    row.appendChild(a);
  });
  if (!row.children.length) showEl($("segmentsSec"), false);
})();
/* 应用场景图：后台可换图/改说明/开关/增删 */
(function () {
  var box = $("galleryBox");
  if (!box) return;
  box.innerHTML = "";
  (cfg.gallery || []).forEach(function (x) {
    if (!isOn(x.enabled)) return;
    var f = document.createElement("figure");
    var im = document.createElement("img");
    im.loading = "lazy"; im.alt = x.caption || "应用场景图";
    im.src = safeImg(x.image, "images/app-warehouse.webp");
    f.appendChild(im);
    f.appendChild(el("figcaption", "", x.caption || ""));
    box.appendChild(f);
  });
  if (!box.children.length) box.style.display = "none";
})();
(cfg.stats || []).forEach(function (x) {
  var d = el("div");
  d.append(el("b", "", x.value), el("span", "", x.label));
  $("stats").append(d);
});
var defImgs = ["images/product-linear.webp", "images/product-triproof.webp", "images/product-custom.webp", "images/product-highbay.webp", "images/app-linear-ceiling.webp", "images/product-electronics-hardware.webp"];
cfg.products.forEach(function (x, i) {
  if (!isOn(x.enabled)) return;
  var d = el("article", "pcard");
  var im = document.createElement("img");
  im.className = "pimg";
  im.loading = "lazy";
  im.decoding = "async";
  im.alt = (x.name || "产品") + "场景示意图";
  im.src = safeImg(x.image, defImgs[i % defImgs.length]);
  var b = el("div", "pbody");
  b.append(el("p", "tag", x.tag), el("h3", "", x.name), el("p", "", x.desc), el("p", "spec", x.spec));
  d.append(im, b);
  $("productGrid").append(d);
});
(cfg.applications || []).forEach(function (x) {
  return $("appsBox").append(el("span", "", x));
});
(cfg.solutions || []).forEach(function (x) {
  var d = el("article", "solution");
  d.append(el("h3", "", x.title), el("p", "", x.desc));
  var pts = el("div", "points");
  (x.points || []).forEach(function (p) {
    return pts.append(el("span", "", p));
  });
  d.append(pts);
  $("solutionGrid").append(d);
});
(cfg.advantages || []).forEach(function (x) {
  var d = el("article", "card");
  d.append(el("h3", "", x.title), el("p", "", x.text));
  $("advGrid").append(d);
});
(cfg.highlights || []).forEach(function (x) {
  var d = el("div");
  d.append(el("b", "", x.title), el("span", "", x.text));
  $("highlights").append(d);
});
(cfg.news || []).forEach(function (x) {
  var d = el("article", "ncard");
  d.append(el("p", "tag", x.date), el("h3", "", x.title), el("p", "", x.text));
  $("newsGrid").append(d);
});
(function () {
  var mq = cfg.marquee || {};
  if (!isOn(mq.enabled)) { showEl($("marqueeBox"), false); return; }
  var words = String(mq.words || "").split(/[,，]/).map(function (w) { return w.trim(); }).filter(function (w) { return w; });
  if (!words.length) { showEl($("marqueeBox"), false); return; }
  var s = words.map(function (w) {
    return "<b>◆</b>" + w;
  }).join("");
  $("marquee").innerHTML = s + s;
})();
$("menu").onclick = function () {
  var n = $("nav"),
    open = n.classList.toggle("open");
  $("menu").setAttribute("aria-expanded", open);
};
document.querySelectorAll("#nav a").forEach(function (a) {
  return a.addEventListener("click", function () {
    return $("nav").classList.remove("open");
  });
});
/* ---- 留言姓名校验：必填、只收真实称呼，乱填不提交 ---- */
function validateName(raw) {
  var s = String(raw == null ? "" : raw)
    .replace(/[０-９Ａ-Ｚａ-ｚ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 65248); })
    .replace(/\s+/g, " ").trim();
  if (!s) return { ok: false, error: "请填写您的姓名" };
  if (s.length < 2) return { ok: false, error: "姓名至少填 2 个字，例如张伟、李经理" };
  if (s.length > 20) return { ok: false, error: "姓名太长，请控制在 20 个字以内" };
  if (/https?:|www\.|\.com|@/.test(s)) return { ok: false, error: "姓名里不能填网址或邮箱，请填真实姓名" };
  if (/\d/.test(s)) return { ok: false, error: "姓名里不能有数字，请填真实姓名，例如张伟、李经理" };
  if (!/^[\u3400-\u9fffA-Za-z·•.\-'’ ]+$/.test(s)) return { ok: false, error: "姓名只能填中文或英文字母，不能带符号表情" };
  var letters = s.replace(/[^\u3400-\u9fffA-Za-z]/g, "");
  if (letters.length < 2) return { ok: false, error: "姓名至少填 2 个字，例如张伟、李经理" };
  var compact = s.replace(/[\s·•.\-'’]/g, "");
  if (/^(.)\1+$/.test(compact) || /(.)\1{2,}/.test(compact) || /^(.{2})\1+$/.test(compact)) {
    return { ok: false, error: "这个姓名看起来是乱填的，请填真实姓名" };
  }
  var low = compact.toLowerCase();
  var blocked = ["test","testing","admin","user","name","abc","abcd","hello","姓名","名字","未填","暂无","没有","随便","客户","访客","路人","管理员","先生","女士","经理","老板","朋友","你好","无名","匿名"];
  if (blocked.indexOf(low) >= 0) return { ok: false, error: "请填真实姓名或称呼，例如张伟、李经理" };
  if (/(博彩|赌博|刷单|代开发票|色情|贷款|兼职|推广|加微信|加qq|代理|招商)/i.test(s)) {
    return { ok: false, error: "姓名里不能填广告内容，请填真实姓名" };
  }
  return { ok: true, normalized: s };
}
/* ---- 留言联系方式校验：手机号号段 / 固话区号 / QQ / 微信 / 邮箱 ----
   前端边填边提示，服务器提交时再复检，乱填的垃圾留言不入库。 */
var MOBILE_SEGMENTS = {
  "130":"中国联通","131":"中国联通","132":"中国联通","133":"中国电信","134":"中国移动","135":"中国移动","136":"中国移动","137":"中国移动","138":"中国移动","139":"中国移动",
  "145":"中国联通","146":"中国联通","147":"中国移动","148":"中国移动","149":"中国电信",
  "150":"中国移动","151":"中国移动","152":"中国移动","153":"中国电信","155":"中国联通","156":"中国联通","157":"中国移动","158":"中国移动","159":"中国移动",
  "162":"虚拟运营商","165":"虚拟运营商","166":"中国联通","167":"中国联通",
  "170":"虚拟运营商","171":"虚拟运营商","172":"中国移动","173":"中国电信","174":"中国电信","175":"中国联通","176":"中国联通","177":"中国电信","178":"中国移动",
  "180":"中国电信","181":"中国电信","182":"中国移动","183":"中国移动","184":"中国移动","185":"中国联通","186":"中国联通","187":"中国移动","188":"中国移动","189":"中国电信",
  "190":"中国电信","191":"中国电信","192":"中国广电","193":"中国电信","195":"中国移动","196":"中国联通","197":"中国移动","198":"中国移动","199":"中国电信"
};
function contactFail(error) { return { ok: false, error: error }; }
function fakeNumberTail(d) {
  var tail = d.slice(3);
  if (/^(\d)\1{6,}$/.test(tail)) return true;               // 13888888888 这类
  if (/^0{6,}$/.test(tail) || /^1234567/.test(tail) || /^7654321/.test(tail)) return true;
  var asc = 0, desc = 0, i;
  for (i = 1; i < d.length; i++) {
    if (+d[i] === +d[i - 1] + 1) { asc++; if (asc >= 6) return true; } else asc = 0;
    if (+d[i] === +d[i - 1] - 1) { desc++; if (desc >= 6) return true; } else desc = 0;
  }
  return false;
}
function classifyOneContact(s, hint) {
  if (!s) return contactFail("请填写联系方式");
  /* 邮箱 */
  if (s.indexOf("@") >= 0) {
    if (/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(s) && s.indexOf("..") < 0) {
      var qqMail = /@qq\.com$/i.test(s);
      return { ok: true, type: "email", label: qqMail ? "QQ邮箱" : "邮箱", normalized: s };
    }
    return contactFail("邮箱格式不对，请检查 @ 前后是否填完整");
  }
  var digits = s.replace(/[\s\-()（）]/g, "");
  /* 400 / 800 企业服务热线 */
  if (/^(400|800)\d{7}$/.test(digits)) return { ok: true, type: "hotline", label: "企业服务热线", normalized: digits };
  /* 固话：0 + 区号 + 7~8 位号码，可带分机 */
  if (/^0\d+$/.test(digits) || /^0\d+转\d{1,6}$/.test(digits)) {
    var ext = "", main = digits;
    var mExt = digits.match(/^(0\d+)转(\d{1,6})$/);
    if (mExt) { main = mExt[1]; ext = "转" + mExt[2]; }
    var area3 = ["010","020","021","022","023","024","025","027","028","029"];
    var area = area3.indexOf(main.slice(0, 3)) >= 0 ? main.slice(0, 3) : main.slice(0, 4);
    var sub = main.slice(area.length);
    if (area.length === 4 && !/^0[3-9]/.test(area)) return contactFail("固话区号不对，区号应是 010、021、0755 这种格式");
    if (!/^[2-9]\d{6,7}$/.test(sub)) return contactFail("固话号码不对：区号后面应是 7~8 位数字，例如 0755-83214567");
    if (fakeNumberTail("000" + sub)) return contactFail("这个固话号码看起来是乱填的，请填真实号码");
    return { ok: true, type: "landline", label: "固定电话（区号 " + area + "）", normalized: area + "-" + sub + ext };
  }
  /* 手机号：可带 +86 / 86，11 位，号段必须真实存在 */
  var mob = digits.replace(/^\+?86(?=1\d{10}$)/, "");
  if (hint !== "qq" && /^1\d*$/.test(mob) && mob.length >= 10) {
    if (mob.length !== 11) return contactFail("手机号应是 11 位数字，您填了 " + mob.length + " 位" + (mob.length === 10 ? "；如果是 QQ 号，请写成 QQ" + mob : ""));
    var seg = mob.slice(0, 3), carrier = MOBILE_SEGMENTS[seg];
    if (!carrier) return contactFail(seg + " 开头不是真实手机号段，请检查号码是否填错");
    if (fakeNumberTail(mob)) return contactFail("这个手机号看起来是乱填的，请填真实号码");
    return { ok: true, type: "mobile", label: carrier + "手机号", normalized: mob };
  }
  /* QQ 号：5~12 位纯数字，首位不是 0 */
  if (/^[1-9]\d{4,11}$/.test(digits) && (hint === "qq" || digits.length !== 11)) {
    if (/^(\d)\1+$/.test(digits)) return contactFail("这个 QQ 号看起来是乱填的");
    return { ok: true, type: "qq", label: "QQ号", normalized: digits };
  }
  if (/^\d+$/.test(digits)) {
    if (digits.length < 5) return contactFail("联系方式太短，请填手机号、固话、QQ、微信或邮箱");
    return contactFail("这个号码识别不了：手机号要 11 位，固话要带区号（如 0755-83214567），QQ 号 5~12 位");
  }
  /* 微信号：6~20 位，字母开头，字母/数字/下划线/减号；或 wxid_ 开头 */
  if (/^wxid_[A-Za-z0-9_-]{4,}$/.test(s)) return { ok: true, type: "wechat", label: "微信号", normalized: s };
  if (/^[A-Za-z][A-Za-z0-9_-]{5,19}$/.test(s)) {
    if (/^(test|admin|hello|wechat|weixin|abcdef|qwerty)/i.test(s)) return contactFail("这个微信号看起来是乱填的，请填真实微信号");
    return { ok: true, type: "wechat", label: "微信号", normalized: s };
  }
  return contactFail("联系方式识别不了，请填手机号、固话（带区号）、QQ号、微信号或邮箱");
}
function classifyContact(raw) {
  var s = String(raw == null ? "" : raw).trim()
    .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 65248); })
    .replace(/＋/g, "+");
  if (!s) return contactFail("请填写联系方式");
  /* 138 1234 5678 / 0755 8321 4567 这种分组写法当一个号码 */
  if (/^\+?[\d\s\-()（）]+$/.test(s) && s.replace(/\D/g, "").length >= 7) return classifyOneContact(s, "");
  /* 支持“手机138… 微信abc”这种组合填写，逐段校验 */
  var parts = s.split(/[，,；;、\s]+/).filter(function (p) { return p; });
  if (parts.length > 1) {
    var labels = [], norms = [];
    for (var i = 0; i < parts.length; i++) {
      var one = classifyContact(parts[i]);
      if (!one.ok) return contactFail("“" + parts[i] + "”不对：" + one.error);
      labels.push(one.label); norms.push(one.normalized);
    }
    return { ok: true, type: "multi", label: labels.join(" + "), normalized: norms.join(" ") };
  }
  var hint = "";
  var m = s.match(/^(手机号|手机|联系电话|电话|固话|微信号|微信|QQ号|QQ|qq|邮箱)[:：]?\s*(.+)$/);
  if (m) {
    hint = /微信/.test(m[1]) ? "wechat" : /QQ|qq/.test(m[1]) ? "qq" : "";
    s = m[2];
    var r = classifyOneContact(s, hint);
    if (r.ok && hint === "wechat" && r.type === "mobile") r.label = "微信（" + r.label + "）";
    if (r.ok && hint === "wechat" && r.type === "qq") return contactFail("微信号不能是纯数字，请填字母开头的微信号，或直接填手机号");
    return r;
  }
  return classifyOneContact(s, "");
}

(function () {
  var inp = $("inqName"); if (!inp) return;
  inp.setAttribute("maxlength", "20");
  inp.setAttribute("placeholder", "例：张伟 / 李经理（必填）");
  var tip = document.createElement("div");
  tip.style.cssText = "font-size:12px;margin-top:4px;min-height:16px";
  inp.parentNode.appendChild(tip);
  function check() {
    var v = inp.value.trim();
    if (!v) { tip.textContent = ""; return; }
    var r = validateName(v);
    tip.textContent = r.ok ? "✓ 姓名填写正确" : ("✗ " + r.error);
    tip.style.color = r.ok ? "#1a9e54" : "#d93a2b";
  }
  inp.addEventListener("input", check);
  inp.addEventListener("keyup", check);
  inp.addEventListener("change", check);
})();
(function () {
  var inp = $("inqContact"); if (!inp) return;
  inp.setAttribute("placeholder", "手机号 / 固话带区号 / QQ / 微信 / 邮箱");
  var tip = document.createElement("div");
  tip.style.cssText = "font-size:12px;margin-top:4px;min-height:16px";
  inp.parentNode.appendChild(tip);
  function check() {
    var v = inp.value.trim();
    if (!v) { tip.textContent = ""; return; }
    var r = classifyContact(v);
    tip.textContent = r.ok ? ("✓ 识别为：" + r.label) : ("✗ " + r.error);
    tip.style.color = r.ok ? "#1a9e54" : "#d93a2b";
  }
  inp.addEventListener("input", check);
  inp.addEventListener("keyup", check);
  inp.addEventListener("change", check);
})();
(function () {
  var desc = $("formDesc");
  if (desc && desc.textContent.indexOf("生成咨询内容") >= 0) desc.textContent = "在线留言：填写后点提交，我们收到后会尽快联系您。";
})();

/* ---- 留言无感验证：客户不用点、不用拖，服务器静默判断 ----
   页面打开时领取一次性签名令牌；只统计填表用时、碰过几个框、
   输入/点击/按键次数这类粗信号，不记录具体按键内容。 */
var guardToken = "", guardLoading = false, guardPageStart = new Date().getTime();
var guardFirstInput = 0, guardInputEvents = 0, guardFocusEvents = 0;
var guardPointerEvents = 0, guardKeyEvents = 0, guardPasteEvents = 0, guardTouched = {};
function loadGuard() {
  if (guardLoading) return;
  guardLoading = true; guardToken = "";
  var x = new XMLHttpRequest();
  x.open("POST", "/api/led-guard", true);
  x.setRequestHeader("Content-Type", "application/json");
  x.onreadystatechange = function () {
    if (x.readyState !== 4) return;
    guardLoading = false;
    var j = {}; try { j = JSON.parse(x.responseText); } catch (e) {}
    if (j.ok && j.token) guardToken = j.token;
  };
  x.onerror = function () { guardLoading = false; };
  x.send("{}");
}
(function bindGuard() {
  var ids = ["inqName", "inqContact", "inqNeedType", "inqContactTime", "inqMsg"];
  for (var i = 0; i < ids.length; i++) {
    (function (id) {
      var el = $(id); if (!el) return;
      function touch() { guardTouched[id] = 1; }
      el.addEventListener("focus", function () { guardFocusEvents++; touch(); }, false);
      el.addEventListener("input", function () {
        guardInputEvents++; touch();
        if (!guardFirstInput) guardFirstInput = new Date().getTime();
      }, false);
      el.addEventListener("change", function () { guardInputEvents++; touch(); }, false);
      el.addEventListener("keydown", function () { guardKeyEvents++; touch(); }, false);
      el.addEventListener("paste", function () { guardPasteEvents++; touch(); }, false);
    })(ids[i]);
  }
  document.addEventListener("mousedown", function () { if (guardPointerEvents < 99) guardPointerEvents++; }, false);
  document.addEventListener("touchstart", function () { if (guardPointerEvents < 99) guardPointerEvents++; }, false);
})();
function guardSignals() {
  var touched = 0, k;
  for (k in guardTouched) if (guardTouched.hasOwnProperty(k)) touched++;
  return {
    elapsed: new Date().getTime() - guardPageStart,
    firstInputDelay: guardFirstInput ? guardFirstInput - guardPageStart : -1,
    inputEvents: guardInputEvents, focusEvents: guardFocusEvents,
    pointerEvents: guardPointerEvents, keyEvents: guardKeyEvents,
    pasteEvents: guardPasteEvents, touchedFields: touched,
    webdriver: !!(window.navigator && navigator.webdriver)
  };
}
loadGuard();
setInterval(function () { if (!guardLoading) loadGuard(); }, 10 * 60 * 1000);

$("inquiry").addEventListener("submit", function (e) {
  e.preventDefault();
  var name = $("inqName").value.trim(),
    contact = $("inqContact").value.trim(),
    msg = $("inqMsg").value.trim(),
    out = $("inqOut"),
    btn = $("inqBtn");
  var nn = validateName(name);
  if (!nn.ok) {
    out.textContent = "❌ " + nn.error;
    if ($("inqName").focus) $("inqName").focus();
    return;
  }
  name = nn.normalized;
  if (!contact || !msg) {
    out.textContent = "请填写联系方式和需求说明。";
    return;
  }
  var cc = classifyContact(contact);
  if (!cc.ok) {
    out.textContent = "❌ " + cc.error;
    if ($("inqContact").focus) $("inqContact").focus();
    return;
  }
  if (!guardToken) {
    loadGuard();
    out.textContent = "网络刚才不通，正在重新连接，请等几秒再点一次提交。";
    return;
  }
  var guardTokenSnapshot = guardToken, guardSignalsSnapshot = guardSignals();
  var needType = $("inqNeedType") ? $("inqNeedType").value : "";
  var product = $("inqProduct") ? $("inqProduct").value.trim() : "";
  var quantity = $("inqQuantity") ? $("inqQuantity").value.trim() : "";
  var budget = $("inqBudget") ? $("inqBudget").value : "";
  var contactTime = $("inqContactTime") ? $("inqContactTime").value : "";
  var text = "【FANXSTAR 业务咨询】\n姓名：" + (name || "未填") + "\n联系方式：" + contact +
    (needType ? "\n需求类型：" + needType : "") + (product ? "\n意向产品：" + product : "") +
    (quantity ? "\n预计数量：" + quantity : "") + (budget ? "\n预算范围：" + budget : "") +
    (contactTime ? "\n期望联系时间：" + contactTime : "") + "\n需求：" + msg;
  if (btn) {
    btn.disabled = true;
    btn.textContent = "正在提交…";
  }
  out.textContent = "正在提交留言…";
  var x = new XMLHttpRequest();
  x.open("POST", "/api/led-message", true);
  x.setRequestHeader("Content-Type", "application/json");
  x.onreadystatechange = function () {
    if (x.readyState !== 4) return;
    var j = {};
    try {
      j = JSON.parse(x.responseText);
    } catch (err) {}
    if (btn) {
      btn.disabled = false;
      btn.textContent = "提交留言";
    }
    loadGuard();
    if (j.ok) {
      out.textContent = (j.duplicate ? "✅ 这条留言刚才已经提交成功，不用重复提交。" : "✅ 留言提交成功，我们收到后会尽快联系您。") +
        (j.code ? "\n留言编号：" + j.code + "（咨询时报这个编号，方便查询）" : "") +
        "\n预计回复：工作时间内通常当天联系；非工作时间顺延到下一个工作日。";
      ["inqName","inqContact","inqNeedType","inqProduct","inqQuantity","inqBudget","inqContactTime","inqMsg","inqFile"].forEach(function (id) { if ($(id)) $(id).value = ""; });
    } else {
      out.textContent = "❌ 提交失败：" + (j.error || "网络不通") + "\n\n下面是您的留言内容，可复制后通过电话/微信发给我们：\n" + text;
    }
  };
  x.onerror = function () {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "提交留言";
    }
    loadGuard();
    out.textContent = "❌ 提交失败：网络不通。\n\n下面是您的留言内容，可复制后通过电话/微信发给我们：\n" + text;
  };
  function doSend(attachment, attachmentName) {
    x.send(JSON.stringify({
      name: name, contact: contact, msg: msg,
      needType: needType, product: product, quantity: quantity, budget: budget, contactTime: contactTime,
      attachment: attachment || "", attachmentName: attachmentName || "",
      website: $("inqWebsite") ? $("inqWebsite").value : "",
      guardToken: guardTokenSnapshot, guardSignals: guardSignalsSnapshot
    }));
  }
  var fileInp = $("inqFile"), file = fileInp && fileInp.files && fileInp.files[0];
  if (!file) { doSend("", ""); return; }
  function fileFail(t) { out.textContent = t; if (btn) { btn.disabled = false; btn.textContent = "提交留言"; } }
  if (!/^image\//.test(file.type || "")) { fileFail("❌ 附件只能选图片，请重新选择或不选附件。"); return; }
  out.textContent = "正在压缩附件图片…";
  var rd = new FileReader();
  rd.onload = function () {
    var im = new Image();
    im.onload = function () {
      try {
        var scale = Math.min(1, 1400 / Math.max(im.width, im.height));
        var cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(im.width * scale)); cv.height = Math.max(1, Math.round(im.height * scale));
        var ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(im, 0, 0, cv.width, cv.height);
        var data = cv.toDataURL("image/jpeg", 0.82);
        if (data.length > 950000) data = cv.toDataURL("image/jpeg", 0.62);
        if (data.length > 950000) { fileFail("❌ 附件图片压缩后还是太大，请换一张小一点的图片。"); return; }
        doSend(data, file.name || "附件图片");
      } catch (err) { fileFail("❌ 附件图片处理失败，请换一张图片或不选附件。"); }
    };
    im.onerror = function () { fileFail("❌ 附件图片打不开，请换一张图片。"); };
    im.src = rd.result;
  };
  rd.onerror = function () { fileFail("❌ 附件读取失败，请重新选择。"); };
  rd.readAsDataURL(file);
});
var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
/* LED 点阵波浪动画 */
(function () {
  var m = $("matrix");
  if (!m) return;
  var dots = [];
  for (var i = 0; i < 81; i++) {
    var _d = document.createElement("i");
    m.append(_d);
    dots.push(_d);
  }
  if (reduced) {
    dots.forEach(function (d, i) {
      if (i % 3 === 0) d.className = "on";
    });
    return;
  }
  var t = 0;
  setInterval(function () {
    t += .55;
    dots.forEach(function (d, i) {
      var x = i % 9,
        y = i / 9 | 0;
      var v = Math.sin(x * .75 + t) + Math.cos(y * .8 - t * .8);
      d.className = v > 1.05 ? "on" : "";
    });
  }, 140);
})();
/* 粒子火花背景 */
(function () {
  var cv = $("spark");
  if (!cv || reduced) return;
  var ctx = cv.getContext("2d");
  var W,
    H,
    pts = [];
  function size() {
    W = cv.width = innerWidth;
    H = cv.height = innerHeight;
    var n = Math.min(90, Math.max(36, W / 16 | 0));
    pts = Array.from({
      length: n
    }, function () {
      return {
        x: Math.random() * W,
        y: Math.random() * H,
        r: Math.random() * 1.7 + .4,
        s: Math.random() * .35 + .08,
        o: Math.random() * .55 + .15,
        ph: Math.random() * 6.28
      };
    });
  }
  size();
  addEventListener("resize", size);
  (function loop(ts) {
    ctx.clearRect(0, 0, W, H);
    pts.forEach(function (p) {
      p.y -= p.s;
      p.x += Math.sin(ts / 1600 + p.ph) * .18;
      if (p.y < -4) {
        p.y = H + 4;
        p.x = Math.random() * W;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, 6.29);
      ctx.fillStyle = "rgba(0,229,195," + p.o + ")";
      ctx.shadowColor = "#00e5c3";
      ctx.shadowBlur = 8;
      ctx.fill();
    });
    requestAnimationFrame(loop);
  })(0);
})();
/* 卡片光晕跟随 + 滚动显现 + 顶栏 */
document.querySelectorAll(".pcard,.ncard,.card,.solution").forEach(function (c) {
  return c.addEventListener("pointermove", function (e) {
    var r = c.getBoundingClientRect();
    c.style.setProperty("--mx", (e.clientX - r.left) / r.width * 100 + "%");
    c.style.setProperty("--my", (e.clientY - r.top) / r.height * 100 + "%");
  });
});
document.querySelectorAll(".sechead,.pcard,.ncard,.card,.solution,.gallery figure,.split>div,.aboutPhoto,.contactGrid>div,.formBox").forEach(function (e) {
  return e.classList.add("reveal");
});
if ("IntersectionObserver" in window && !reduced) {
  var io = new IntersectionObserver(function (es) {
    return es.forEach(function (e, i) {
      if (e.isIntersecting) {
        e.target.style.transitionDelay = i % 3 * 80 + "ms";
        e.target.classList.add("in");
        io.unobserve(e.target);
      }
    });
  }, {
    threshold: .05,
    rootMargin: "0px 0px 60px 0px"
  });
  document.querySelectorAll(".reveal").forEach(function (e) {
    return io.observe(e);
  });
} else document.querySelectorAll(".reveal").forEach(function (e) {
  return e.classList.add("in");
});
setTimeout(function () {
  return document.querySelectorAll(".reveal:not(.in)").forEach(function (e) {
    var r = e.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) e.classList.add("in");
  });
}, 1800);
addEventListener("scroll", function () {
  $("header").classList.toggle("scrolled", scrollY > 30);
}, {
  passive: true
});
/* 隐藏后台入口在 entry.js（ES5 独立文件，整块 Logo/页脚连点 5 次，带计数提示） */
/* 悬浮二维码（只能后台开关显示/隐藏，前台没有关闭按钮、点二维码也不能关闭；可后台换图/改文字）+ 产品展示分类筛选 */
(function(){var box=$("floatQr");if(!box)return;var x=$("floatQrClose");if(x&&x.parentNode)x.parentNode.removeChild(x);var c=cfg.contact||{};var on=c.floatQrEnabled!==false&&c.floatQrEnabled!=="0"&&c.floatQrEnabled!==0;if(!on){box.style.display="none";return;}box.style.display="";$("floatQrImage").src=safeImg(c.floatQrImage,"images/contact-qr.png");txt("floatQrText",c.floatQrText||"扫码咨询");})();
(function(){var sec=$("showcase");if(!sec)return;var sc=cfg.showcase||{};if(sc.enabled===false||sc.enabled==="0"){sec.style.display="none";return;}txt("showcaseTitle",sc.title||"产品展示");txt("showcaseDesc",sc.desc||"");var cats=["全部"];cfg.products.forEach(function(x){if(!isOn(x.enabled))return;var c=x.cat||"其他";if(cats.indexOf(c)<0)cats.push(c);});var tabs=$("showTabs"),grid=$("showGrid");
function draw(cat){grid.innerHTML="";cfg.products.forEach(function(x,i){if(!isOn(x.enabled))return;if(cat!=="全部"&&(x.cat||"其他")!==cat)return;var d=el("article","showCard");var iw=el("div","showImg");var im=document.createElement("img");im.loading="lazy";im.alt=x.name||"产品";im.src=safeImg(x.image,defImgs[i%defImgs.length]);iw.appendChild(im);var b=el("div","showBody");b.appendChild(el("span","scat",x.cat||"其他"));b.appendChild(el("h3","",x.name||""));if(x.model)b.appendChild(el("p","model",x.model));b.appendChild(el("p","sdesc",x.desc||""));d.appendChild(iw);d.appendChild(b);grid.appendChild(d);});}
cats.forEach(function(c,idx){var btn=document.createElement("button");btn.type="button";btn.textContent=c;if(idx===0)btn.className="on";btn.onclick=function(){var bs=tabs.getElementsByTagName("button");for(var i=0;i<bs.length;i++)bs[i].className="";btn.className="on";draw(c);};tabs.appendChild(btn);});draw("全部");})();
