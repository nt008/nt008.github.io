/* LED 官网内容同步：普通访客读服务器已发布版；可视化编辑/草稿预览读本机草稿。
   同步读取是为了首屏就显示正确内容、不闪一下旧内容；失败时自动用内置默认内容。老语法，360 兼容。 */
(function () {
  window.__LED_PUBLISHED__ = null;
  window.__LED_PREVIEW_DRAFT__ = false;
  var q = location.search || "";
  if (/[?&](edit|preview)=1(&|$)/.test(q)) { window.__LED_PREVIEW_DRAFT__ = true; return; }
  try {
    var x = new XMLHttpRequest();
    x.open("GET", "/api/led-site", false);
    x.setRequestHeader("Cache-Control", "no-cache");
    x.send(null);
    if (x.status >= 200 && x.status < 300) {
      var j = JSON.parse(x.responseText || "{}");
      if (j && j.config && j.config.site && j.config.products) window.__LED_PUBLISHED__ = j.config;
    }
  } catch (e) {}
})();
