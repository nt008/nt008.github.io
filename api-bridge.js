/* api-bridge: GitHub Pages(nt008.github.io)是纯静态、没有后端;
   在 github.io 上把真后端接口改走 pgj.pages.dev(试卷AI/百度/PDF AI/LED留言/统计),
   LED后台与统计后台走老域名(后台密码只配在老域名)。
   在 pages.dev 上完全不动作。试卷页本地模拟接口(/api/ai等)不改,照旧本地处理。 */
(function () {
  try {
    if (!/\.github\.io$/i.test(location.hostname)) return;
    var BASE = 'https://pgj.pages.dev';
    var ADMIN = 'https://pin-tu-gong-ju.pages.dev';
    var REAL = /^\/(api\/(exam-ai|exam-imgfix|baidu-proxy|pdf-ai|led-guard|led-message|led-site|stats-hit))(\?|$)/;
    var ADMINRE = /^\/(api\/(led-admin-check|led-admin-change|led-messages|led-site-admin|stats))(\?|$)/;
    function rw(u) {
      if (typeof u !== 'string') return u;
      if (ADMINRE.test(u)) return ADMIN + u;
      if (REAL.test(u)) return BASE + u;
      return u;
    }
    if (window.fetch) {
      var of = window.fetch;
      window.fetch = function (input, init) {
        try { if (typeof input === 'string') input = rw(input); } catch (e) {}
        return of.call(this, input, init);
      };
    }
    if (window.XMLHttpRequest && XMLHttpRequest.prototype.open) {
      var oo = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = function (m, u) {
        try { arguments[1] = rw(u); } catch (e) {}
        return oo.apply(this, arguments);
      };
    }
    if (navigator.sendBeacon) {
      var ob = navigator.sendBeacon.bind(navigator);
      navigator.sendBeacon = function (u, d) { return ob(rw(u), d); };
    }
    window.__API_BRIDGE__ = BASE;
  } catch (e) {}
})();
