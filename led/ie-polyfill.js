/* ie360-polyfill: 360兼容模式(IE11)缺失接口垫片,现代浏览器全部跳过 */
(function(){var W=window,D=document;
if(!W.Promise){var P=function(fn){this._s=0;this._v=null;this._h=[];var self=this;function res(v){if(self._s)return;if(v&&typeof v.then==='function'){v.then(res,rej);return}self._s=1;self._v=v;flush()}function rej(e){if(self._s)return;self._s=2;self._v=e;flush()}function flush(){var h=self._h;self._h=[];for(var i=0;i<h.length;i++)run(h[i])}function run(h){setTimeout(function(){var cb=self._s===1?h[0]:h[1];if(typeof cb!=='function'){(self._s===1?h[2]:h[3])(self._v);return}try{h[2](cb(self._v))}catch(e){h[3](e)}},0)}this._run=run;try{fn(res,rej)}catch(e){rej(e)}};
P.prototype.then=function(a,b){var self=this;return new P(function(res,rej){var h=[a,b,res,rej];if(self._s)self._run(h);else self._h.push(h)})};
P.prototype['catch']=function(b){return this.then(null,b)};
P.prototype['finally']=function(cb){return this.then(function(v){cb&&cb();return v},function(e){cb&&cb();throw e})};
P.resolve=function(v){return new P(function(r){r(v)})};P.reject=function(e){return new P(function(r,j){j(e)})};
P.all=function(arr){return new P(function(res,rej){var out=[],left=arr.length;if(!left)res(out);for(var i=0;i<arr.length;i++)(function(i){P.resolve(arr[i]).then(function(v){out[i]=v;if(--left===0)res(out)},rej)})(i)})};
P.race=function(arr){return new P(function(res,rej){for(var i=0;i<arr.length;i++)P.resolve(arr[i]).then(res,rej)})};
W.Promise=P}
if(!W.fetch){W.fetch=function(url,opt){opt=opt||{};return new W.Promise(function(res,rej){var x=new XMLHttpRequest();x.open(opt.method||'GET',url,true);var hd=opt.headers||{};for(var k in hd)try{x.setRequestHeader(k,hd[k])}catch(e){}
x.onload=function(){var txt=x.responseText;res({ok:x.status>=200&&x.status<300,status:x.status,statusText:x.statusText,headers:{get:function(n){return x.getResponseHeader(n)}},text:function(){return W.Promise.resolve(txt)},json:function(){return W.Promise.resolve(JSON.parse(txt))},blob:function(){return W.Promise.resolve(new Blob([txt]))},arrayBuffer:function(){return W.Promise.resolve(new ArrayBuffer(0))}})};
x.onerror=function(){rej(new Error('网络请求失败'))};x.send(opt.body||null)})}}
if(!Object.assign)Object.assign=function(t){for(var i=1;i<arguments.length;i++){var s=arguments[i];if(s)for(var k in s)if(Object.prototype.hasOwnProperty.call(s,k))t[k]=s[k]}return t};
if(!Array.from)Array.from=function(a,fn){var out=[];if(a==null)return out;var len=a.length>>>0;for(var i=0;i<len;i++)out.push(fn?fn(a[i],i):a[i]);return out};
if(!Array.of)Array.of=function(){return Array.prototype.slice.call(arguments)};
var AP=Array.prototype,SP=String.prototype;
if(!AP.includes)AP.includes=function(v){return this.indexOf(v)>-1};
if(!AP.find)AP.find=function(fn){for(var i=0;i<this.length;i++)if(fn(this[i],i,this))return this[i]};
if(!AP.findIndex)AP.findIndex=function(fn){for(var i=0;i<this.length;i++)if(fn(this[i],i,this))return i;return -1};
if(!AP.fill)AP.fill=function(v,s,e){s=s||0;e=e===undefined?this.length:e;for(var i=s;i<e;i++)this[i]=v;return this};
if(!SP.includes)SP.includes=function(v){return this.indexOf(v)>-1};
if(!SP.startsWith)SP.startsWith=function(v){return this.indexOf(v)===0};
if(!SP.endsWith)SP.endsWith=function(v){return this.slice(-v.length)===v};
if(!SP.repeat)SP.repeat=function(n){var s='';for(var i=0;i<n;i++)s+=this;return s};
if(!SP.padStart)SP.padStart=function(n,c){var s=String(this);c=c||' ';while(s.length<n)s=c+s;return s};
if(!SP.padEnd)SP.padEnd=function(n,c){var s=String(this);c=c||' ';while(s.length<n)s+=c;return s};
if(!SP.replaceAll)SP.replaceAll=function(a,b){return this.split(a).join(b)};
if(!Number.isNaN)Number.isNaN=function(v){return v!==v};
if(!Number.isFinite)Number.isFinite=function(v){return typeof v==='number'&&isFinite(v)};
if(!Math.trunc)Math.trunc=function(v){return v<0?Math.ceil(v):Math.floor(v)};
if(!Math.sign)Math.sign=function(v){return v>0?1:v<0?-1:0};
var EP=W.Element&&Element.prototype;
if(EP){
if(!EP.matches)EP.matches=EP.msMatchesSelector||function(s){var all=(this.ownerDocument||D).querySelectorAll(s);for(var i=0;i<all.length;i++)if(all[i]===this)return true;return false};
if(!EP.closest)EP.closest=function(s){var e=this;while(e&&e.nodeType===1){if(e.matches(s))return e;e=e.parentElement}return null};
if(!EP.append)EP.append=function(){for(var i=0;i<arguments.length;i++){var n=arguments[i];this.appendChild(typeof n==='string'?D.createTextNode(n):n)}};
if(!EP.prepend)EP.prepend=function(){var f=this.firstChild;for(var i=0;i<arguments.length;i++){var n=arguments[i];this.insertBefore(typeof n==='string'?D.createTextNode(n):n,f)}};
if(!EP.remove)EP.remove=function(){if(this.parentNode)this.parentNode.removeChild(this)};
if(!EP.after)EP.after=function(){var p=this.parentNode;if(p)for(var i=0;i<arguments.length;i++){var n=arguments[i];p.insertBefore(typeof n==='string'?D.createTextNode(n):n,this.nextSibling)}};
if(!EP.before)EP.before=function(){var p=this.parentNode;if(p)for(var i=0;i<arguments.length;i++){var n=arguments[i];p.insertBefore(typeof n==='string'?D.createTextNode(n):n,this)}};
if(!EP.replaceWith)EP.replaceWith=function(){var p=this.parentNode;if(p){for(var i=0;i<arguments.length;i++){var n=arguments[i];p.insertBefore(typeof n==='string'?D.createTextNode(n):n,this)}p.removeChild(this)}};
}
function eachPoly(proto){if(proto&&!proto.forEach)proto.forEach=function(fn,t){for(var i=0;i<this.length;i++)fn.call(t,this[i],i,this)}}
eachPoly(W.NodeList&&NodeList.prototype);eachPoly(W.HTMLCollection&&HTMLCollection.prototype);
try{var dt=DOMTokenList.prototype.toggle,probe=D.createElement('div');probe.classList.toggle('x',true);probe.classList.toggle('x',true);
if(probe.classList.contains('x')===false){DOMTokenList.prototype.toggle=function(c,force){var has=this.contains(c);if(force===undefined)return dt.call(this,c);if(force&&!has)this.add(c);if(!force&&has)this.remove(c);return !!force}}
var da=DOMTokenList.prototype.add,dr=DOMTokenList.prototype.remove;
DOMTokenList.prototype.add=function(){for(var i=0;i<arguments.length;i++)da.call(this,arguments[i])};
DOMTokenList.prototype.remove=function(){for(var i=0;i<arguments.length;i++)dr.call(this,arguments[i])};
}catch(e){}
if(W.Set){try{if(new Set([1]).size!==1){var OS=W.Set;W.Set=function(a){var s=new OS();if(a)for(var i=0;i<a.length;i++)s.add(a[i]);return s};W.Set.prototype=OS.prototype}}catch(e){}}
if(W.Map){try{if(new Map([[1,2]]).size!==1){var OM=W.Map;W.Map=function(a){var m=new OM();if(a)for(var i=0;i<a.length;i++)m.set(a[i][0],a[i][1]);return m};W.Map.prototype=OM.prototype}}catch(e){}}
if(!W.IntersectionObserver)W.IntersectionObserver=function(cb){this.observe=function(el){cb([{target:el,isIntersecting:true,intersectionRatio:1}],this)};this.unobserve=function(){};this.disconnect=function(){}};
if(!W.ResizeObserver)W.ResizeObserver=function(){this.observe=function(){};this.unobserve=function(){};this.disconnect=function(){}};
if(!W.requestAnimationFrame)W.requestAnimationFrame=function(cb){return setTimeout(function(){cb(Date.now())},16)};
if(!W.URLSearchParams)W.URLSearchParams=function(q){this._m={};var s=String(q||'').replace(/^\?/,'');if(s){var ps=s.split('&');for(var i=0;i<ps.length;i++){var kv=ps[i].split('=');this._m[decodeURIComponent(kv[0])]=decodeURIComponent(kv[1]||'')}}this.get=function(k){return k in this._m?this._m[k]:null};this.has=function(k){return k in this._m};this.set=function(k,v){this._m[k]=v};this.toString=function(){var o=[];for(var k in this._m)o.push(encodeURIComponent(k)+'='+encodeURIComponent(this._m[k]));return o.join('&')}};
try{new W.CustomEvent('x')}catch(e){W.CustomEvent=function(type,opt){opt=opt||{};var ev=D.createEvent('CustomEvent');ev.initCustomEvent(type,!!opt.bubbles,!!opt.cancelable,opt.detail);return ev}}
try{new W.Event('x')}catch(e){var OE=W.Event;W.Event=function(type,opt){opt=opt||{};var ev=D.createEvent('Event');ev.initEvent(type,!!opt.bubbles,!!opt.cancelable);return ev}}
try{var c2=D.createElement('canvas').getContext('2d'),CP=Object.getPrototypeOf(c2);
if(!CP.ellipse)CP.ellipse=function(x,y,rx,ry,rot,s,e,ccw){this.save();this.translate(x,y);this.rotate(rot||0);this.scale(rx,ry);this.arc(0,0,1,s,e,ccw);this.restore()};
if(!CP.roundRect)CP.roundRect=function(x,y,w,h,r){r=Math.min(r||0,w/2,h/2);this.moveTo(x+r,y);this.arcTo(x+w,y,x+w,y+h,r);this.arcTo(x+w,y+h,x,y+h,r);this.arcTo(x,y+h,x,y,r);this.arcTo(x,y,x+w,y,r);this.closePath()};
}catch(e){}
if(W.HTMLCanvasElement&&!HTMLCanvasElement.prototype.toBlob)HTMLCanvasElement.prototype.toBlob=function(cb,type,q){var url=this.toDataURL(type,q),parts=url.split(','),mime=(parts[0].match(/:(.*?);/)||[])[1]||'image/png',bin=atob(parts[1]),arr=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);cb(new Blob([arr],{type:mime}))};
if(!('isConnected' in (W.Node&&Node.prototype||{}))){try{Object.defineProperty(Node.prototype,'isConnected',{get:function(){var n=this;while(n){if(n===D)return true;n=n.parentNode}return false}})}catch(e){}}
})();
/* ie360-iterator: 无Symbol时给集合补@@iterator,展开写法不报错 */
(function(){if(typeof Symbol!=='undefined'&&Symbol.iterator)return;
function iter(){var a=this,i=0;return{next:function(){return i<a.length?{value:a[i++],done:false}:{value:undefined,done:true}}}}
var protos=[window.NodeList&&NodeList.prototype,window.HTMLCollection&&HTMLCollection.prototype,String.prototype];
for(var i=0;i<protos.length;i++)if(protos[i]&&!protos[i]['@@iterator'])protos[i]['@@iterator']=iter;
if(window.Set&&!Set.prototype['@@iterator'])Set.prototype['@@iterator']=function(){var vals=[];this.forEach(function(v){vals.push(v)});return iter.call(vals)};
if(window.Map&&!Map.prototype['@@iterator'])Map.prototype['@@iterator']=function(){var vals=[];this.forEach(function(v,k){vals.push([k,v])});return iter.call(vals)};
})();
