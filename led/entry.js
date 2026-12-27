/* LED 后台入口（老浏览器兼容 ES5，独立文件，最先加载，页面其它脚本出错也不影响入口）
   点法：连点左上角 Logo 区域（图标+公司名整块）5 次，或连点页脚任意位置 5 次。
   4 秒内点满 5 次进后台；点到第 2 次起底部出计数提示，不再"点了没反应"。 */
(function () {
  var clicks = 0,
    timer = null,
    toast = null;
  function showToast(text) {
    if (!toast) {
      toast = document.createElement("div");
      toast.setAttribute("style", "position:fixed;left:50%;bottom:34px;margin-left:-130px;width:260px;padding:12px 0;text-align:center;background:#ff7a18;color:#fff;font-size:16px;font-weight:bold;border-radius:999px;z-index:9999;box-shadow:0 6px 24px rgba(0,0,0,.45);pointer-events:none");
      document.body.appendChild(toast);
    }
    toast.textContent = text;
    toast.style.display = "block";
  }
  function hideToast() {
    if (toast) toast.style.display = "none";
  }
  function tap() {
    clicks++;
    if (timer) clearTimeout(timer);
    if (clicks >= 5) {
      showToast("正在打开后台…");
      window.location.href = "admin.html";
      return;
    }
    if (clicks >= 2) showToast("再连点 " + (5 - clicks) + " 次打开后台");
    timer = setTimeout(function () {
      clicks = 0;
      hideToast();
    }, 4000);
  }
  function bind() {
    var brand = document.querySelector(".brand");
    if (brand) {
      brand.style.cursor = "pointer";
      brand.addEventListener("click", function (e) {
        /* 第 1 次照常回顶部；连点时阻止跳动，专心计数 */
        if (clicks >= 1 && e.preventDefault) e.preventDefault();
        tap();
      });
    }
    var footer = document.querySelector("footer");
    if (footer) {
      footer.style.cursor = "pointer";
      footer.addEventListener("click", function (e) {
        var t = e.target;
        /* 页脚里的导航链接照常跳转，不计数 */
        while (t && t !== footer) {
          if (t.tagName === "A") return;
          t = t.parentNode;
        }
        tap();
      });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);else bind();
})();