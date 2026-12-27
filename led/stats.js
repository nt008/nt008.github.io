/* 访客统计大屏（仿专业统计后台：实时概况/趋势/来源/访客分析）。
   LED后台与工具站统计页共用。老语法+浮动布局，360兼容模式可用。 */
function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
var PAGE_NAMES={"/":"工具首页","/pintu/":"拼图","/fenzu/":"泡泡堂分组","/zitie/":"A4字帖","/dianming/":"3D点名","/shijuan/":"试卷助手","/pdf/":"PDF工具箱","/led/":"LED官网","/kousuan/":"口算生成器","/shuxue/":"数学公式手册"};
function pageName(k){return PAGE_NAMES[k]?PAGE_NAMES[k]+"（"+k+"）":k;}
function merge(days,field){var o={};for(var i=0;i<days.length;i++){var m=days[i][field]||{};for(var k in m)o[k]=(o[k]||0)+m[k];}return o;}
function pct(now,prev){if(!prev)return now>0?' <span style="color:#888">上期0</span>':"";
 var d=Math.round((now-prev)/prev*100);
 return ' <span style="color:'+(d>=0?"#15803d":"#b42318")+'">'+(d>=0?"▲":"▼")+Math.abs(d)+'%</span>';}
function fmtStay(sec){if(!sec)return "00:00";var m=Math.floor(sec/60),s=sec%60;
 return (m<10?"0":"")+m+":"+(s<10?"0":"")+s;}
function weekday(day){var p=String(day).split("-");if(p.length<3)return "";
 var d=new Date(+p[0],+p[1]-1,+p[2]);return "周"+"日一二三四五六".charAt(d.getDay());}
function topRows(o,nameFn,limit){
 var ks=[];for(var k in o)ks.push(k);
 ks.sort(function(a,b){return o[b]-o[a];});
 var total=0,i;for(i=0;i<ks.length;i++)total+=o[ks[i]];
 var h="";
 for(i=0;i<Math.min(limit||10,ks.length);i++){var k2=ks[i];
  h+='<tr><td style="text-align:left;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'
   +esc(nameFn?nameFn(k2):k2)+'</td><td>'+o[k2]+'</td><td>'
   +(total?Math.round(o[k2]/total*1000)/10+"%":"-")+'</td></tr>';}
 return h||'<tr><td colspan="3" style="color:#888">暂无数据</td></tr>';
}
function topList(o,title,nameFn){
 return '<div class="sd-box"><h3>'+title+'</h3><table class="sd-t"><tr><th style="text-align:left">名称</th><th>浏览量</th><th>占比</th></tr>'
  +topRows(o,nameFn,10)+'</table></div>';
}
var SD_CSS='<style>'
+'.sd-wrap{overflow-x:auto}.sd{min-width:780px;color:#1f2a3d;font-size:14px}'
+'.sd-menu{float:left;width:132px;background:#f7f9fc;border:1px solid #e3eaf3;border-radius:10px;padding:8px 0}'
+'.sd-menu a{display:block;padding:9px 14px;color:#33475f;text-decoration:none;font-weight:700;cursor:pointer}'
+'.sd-menu a:hover,.sd-menu a.on{background:#2563eb;color:#fff}'
+'.sd-main{margin-left:146px}.sd-sec{margin-bottom:18px;overflow:hidden}'
+'.sd-sec>h3{margin:0 0 10px;font-size:17px}.sd-sec>h3 span{color:#2563eb}'
+'.sd-card{float:left;width:23.5%;margin:0 1.5% 10px 0;background:#fff;border:1px solid #e3eaf3;border-radius:10px;padding:14px 12px;box-sizing:border-box;min-height:92px}'
+'.sd-card .ic{float:left;width:44px;height:44px;border-radius:50%;color:#fff;text-align:center;line-height:44px;font-size:20px;margin-right:10px}'
+'.sd-card .t{color:#66788f;font-size:13px}.sd-card .v{font-size:26px;font-weight:800;line-height:1.25}'
+'.sd-half{float:left;width:49%;margin-right:1%}.sd-half2{float:left;width:49%}'
+'.sd-t{width:100%;border-collapse:collapse;background:#fff}'
+'.sd-t th,.sd-t td{border-bottom:1px solid #edf1f7;padding:8px 8px;text-align:right;white-space:nowrap}'
+'.sd-t th{background:#f7f9fc;color:#66788f;font-weight:700}'
+'.sd-t td:first-child{text-align:left;font-weight:700}'
+'.sd-box{background:#fff;border:1px solid #e3eaf3;border-radius:10px;padding:12px 14px;margin-bottom:14px;overflow:hidden}'
+'.sd-box h3{margin:0 0 8px;font-size:15px}'
+'.sd-note{color:#8494a9;font-size:12px;line-height:1.7}'
+'@media(max-width:900px){.sd{min-width:0}.sd-menu{float:none;width:auto;overflow:hidden}.sd-menu a{float:left}.sd-main{margin-left:0}.sd-card{width:48%}.sd-half,.sd-half2{float:none;width:auto}}'
+'</style>';
var lastStats=null;
function drawTrend(days,summary){
 var cv=document.getElementById("sdTrend");if(!cv||!cv.getContext)return;
 var W=cv.clientWidth||640,H=220;cv.width=W;cv.height=H;
 var ctx=cv.getContext("2d");if(!ctx)return;
 var labels=[],vals=[],vals2=[],i;
 if(days.length<=1){
  var today=days[0]||{hours:{}},yh=(summary&&summary.yesterdayHours)||{};
  for(i=0;i<24;i++){labels.push(i+"点");vals.push((today.hours||{})[i]||0);vals2.push(yh[i]||0);}
 }else{
  for(i=0;i<days.length;i++){labels.push(days[i].day.slice(5));vals.push(days[i].pv);vals2.push(days[i].uv);}
 }
 var max=1;for(i=0;i<vals.length;i++){if(vals[i]>max)max=vals[i];if(vals2[i]>max)max=vals2[i];}
 var L=36,R=10,T=14,B=26,pw=W-L-R,ph=H-T-B;
 ctx.clearRect(0,0,W,H);
 ctx.strokeStyle="#e3eaf3";ctx.fillStyle="#8494a9";ctx.font="11px Arial";ctx.lineWidth=1;
 for(i=0;i<=4;i++){var y=T+ph-ph*i/4;
  ctx.beginPath();ctx.moveTo(L,y);ctx.lineTo(L+pw,y);ctx.stroke();
  ctx.fillText(String(Math.round(max*i/4)),6,y+4);}
 function px(i2){return L+(vals.length<2?pw/2:pw*i2/(vals.length-1));}
 function py(v){return T+ph-ph*v/max;}
 /* area */
 ctx.beginPath();
 for(i=0;i<vals.length;i++){if(i===0)ctx.moveTo(px(i),py(vals[i]));else ctx.lineTo(px(i),py(vals[i]));}
 ctx.lineTo(px(vals.length-1),T+ph);ctx.lineTo(px(0),T+ph);ctx.closePath();
 ctx.fillStyle="rgba(59,130,246,.35)";ctx.fill();
 ctx.beginPath();
 for(i=0;i<vals.length;i++){if(i===0)ctx.moveTo(px(i),py(vals[i]));else ctx.lineTo(px(i),py(vals[i]));}
 ctx.strokeStyle="#2563eb";ctx.lineWidth=2;ctx.stroke();
 /* second line */
 ctx.beginPath();
 for(i=0;i<vals2.length;i++){if(i===0)ctx.moveTo(px(i),py(vals2[i]));else ctx.lineTo(px(i),py(vals2[i]));}
 ctx.strokeStyle="#f97316";ctx.lineWidth=2;ctx.stroke();
 ctx.fillStyle="#8494a9";
 var step=Math.ceil(labels.length/12);
 for(i=0;i<labels.length;i+=step)ctx.fillText(labels[i],px(i)-12,H-8);
}
function drawDonut(parts){
 var cv=document.getElementById("sdDonut");if(!cv||!cv.getContext)return;
 cv.width=190;cv.height=190;
 var ctx=cv.getContext("2d");if(!ctx)return;
 var total=0,i;for(i=0;i<parts.length;i++)total+=parts[i].v;
 if(!total){ctx.fillStyle="#8494a9";ctx.font="13px Arial";ctx.fillText("暂无数据",60,98);return;}
 var colors=["#2563eb","#22c55e","#f97316","#a855f7","#eab308","#06b6d4"];
 var start=-Math.PI/2;
 for(i=0;i<parts.length;i++){
  var ang=parts[i].v/total*Math.PI*2;
  ctx.beginPath();ctx.moveTo(95,95);
  ctx.arc(95,95,86,start,start+ang);ctx.closePath();
  ctx.fillStyle=colors[i%colors.length];ctx.fill();
  start+=ang;
 }
 ctx.beginPath();ctx.arc(95,95,50,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();
 ctx.fillStyle="#1f2a3d";ctx.font="bold 15px Arial";ctx.textAlign="center";
 ctx.fillText(String(total),95,92);
 ctx.font="11px Arial";ctx.fillStyle="#8494a9";ctx.fillText("浏览量",95,110);
 ctx.textAlign="left";
}
function renderStats(el,days,summary){
 lastStats={days:days,summary:summary||{}};
 var sm=summary||{},i,pv=0;
 for(i=0;i<days.length;i++)pv+=days[i].pv;
 var uvU=(sm.uvUnique!=null?sm.uvUnique:0);
 var today=days[days.length-1]||{};
 var newPct=sm.todayUv?Math.round((sm.todayNewUv||0)/sm.todayUv*1000)/10:0;
 var oldPct=sm.todayUv?Math.round((sm.todayOldUv||0)/sm.todayUv*1000)/10:0;
 var month=sm.month||{},total=sm.total||{},peak=sm.peak||{};
 var h=SD_CSS+'<div class="sd-wrap"><div class="sd">';
 h+='<div class="sd-menu">'
  +'<a data-go="sdOverview" class="on">实时概况</a><a data-go="sdDetail">访客明细</a>'
  +'<a data-go="sdTrendSec">流量趋势</a><a data-go="sdSource">来源分析</a>'
  +'<a data-go="sdPages">受访页面</a><a data-go="sdVisitor">访客分析</a>'
  +'<a data-go="sdRegion">地域分布</a><a data-go="sdSystem">系统环境</a></div>';
 h+='<div class="sd-main">';
 /* 实时概况 */
 h+='<div class="sd-sec" id="sdOverview"><h3><span>◉</span> 流量情况 <span style="font-size:13px">近'+days.length+'天 · 浏览量 '+pv+' · 访客 '+uvU+' 人'+pct(pv,sm.prevPv||0)+'</span></h3>';
 function card(icon,color,t,v){
  return '<div class="sd-card"><span class="ic" style="background:'+color+'">'+icon+'</span>'
   +'<div class="t">'+t+'</div><div class="v">'+v+'</div></div>';
 }
 h+=card("◷","#f97316","近15分钟在线访客",sm.online15||0);
 h+=card("▤","#2563eb","今日浏览次数",sm.todayPv||0);
 h+=card("👥","#ef4444","今日新访客（"+newPct+"%）",sm.todayNewUv||0);
 h+=card("👤","#06b6d4","今日老访客（"+oldPct+"%）",sm.todayOldUv||0);
 h+='<div style="clear:both"></div>';
 function statRow(name,ip,pv2,uv,sess,bounce,stay,strong){
  return '<tr><td>'+(strong?'<span style="color:#2563eb">'+name+'</span>':name)+'</td><td>'+ip+'</td><td>'+pv2+'</td><td>'+uv
   +'</td><td>'+sess+'</td><td>'+bounce+'</td><td>'+stay+'</td></tr>';
 }
 h+='<div class="sd-half"><table class="sd-t"><tr><th>今日昨日</th><th>IP数</th><th>浏览量</th><th>访客数</th><th>会话数</th><th>跳出率</th><th>平均时长</th></tr>'
  +statRow("今日",sm.todayIpCount||0,sm.todayPv||0,sm.todayUv||0,sm.todaySessions||0,(sm.todayBounceRate||0)+"%",fmtStay(sm.todayAvgStaySec||0),true)
  +statRow("昨日此时","—",sm.yesterdaySameTimePv||0,"—","—","—","—",false)
  +statRow("预计今日","—",sm.forecastTodayPv||0,"—","—","—","—",true)
  +statRow("昨日",sm.yesterdayIpCount||0,sm.yesterdayPv||0,sm.yesterdayUv||0,sm.yesterdaySessions||0,(sm.yesterdayBounceRate||0)+"%",fmtStay(sm.yesterdayAvgStaySec||0),false)
  +'</table></div>';
 var avgPv=total.days?Math.round(total.pv/total.days*10)/10:0;
 var avgUv=total.days?Math.round(total.uv/total.days*10)/10:0;
 h+='<div class="sd-half2"><table class="sd-t"><tr><th>汇总数据</th><th>IP数</th><th>浏览量</th><th>访客数</th><th>备注</th></tr>'
  +'<tr><td><span style="color:#2563eb">本月合计</span></td><td>'+(month.ipApprox||0)+'</td><td>'+(month.pv||0)+'</td><td>'+(month.uv||0)+'</td><td>'+(month.days||0)+' 天</td></tr>'
  +'<tr><td>总流量</td><td>'+(total.ipApprox||0)+'</td><td>'+(total.pv||0)+'</td><td>'+(total.uv||0)+'</td><td>近90天</td></tr>'
  +'<tr><td><span style="color:#2563eb">每日平均</span></td><td>—</td><td>'+avgPv+'</td><td>'+avgUv+'</td><td>—</td></tr>'
  +'<tr><td>历史峰值</td><td>—</td><td>'+(peak.pv||0)+'</td><td>'+(peak.uv||0)+'</td><td>'+esc(peak.day||"—")+'</td></tr>'
  +'</table></div><div style="clear:both"></div>';
 h+='<p class="sd-note">IP数/会话数/跳出率/在线人数从本次升级后开始采集，之前的数据这几项为0，往后会越来越准。预计今日按今天已过时间粗算。蜘蛛（搜索引擎爬虫）今日抓取 '+(sm.todaySpiders||0)+' 次、近'+days.length+'天 '+(sm.spiders||0)+' 次，不计入访客。</p>';
 h+='</div>';
 /* 趋势 + 类别比重 */
 var devices=merge(days,"devices");
 var spiderTotal=sm.spiders||0;
 var parts=[],dk;
 for(dk in devices)parts.push({name:dk+"设备",v:devices[dk]});
 if(spiderTotal)parts.push({name:"蜘蛛设备",v:spiderTotal});
 parts.sort(function(a,b){return b.v-a.v;});
 var colors=["#2563eb","#22c55e","#f97316","#a855f7","#eab308","#06b6d4"];
 var legend='<table class="sd-t"><tr><th style="text-align:left">终端</th><th>浏览量</th><th>占比</th></tr>';
 var pTotal=0;for(i=0;i<parts.length;i++)pTotal+=parts[i].v;
 for(i=0;i<parts.length;i++){
  legend+='<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:'
   +colors[i%colors.length]+'"></span> '+esc(parts[i].name)+'</td><td>'+parts[i].v+'</td><td>'
   +(pTotal?Math.round(parts[i].v/pTotal*1000)/10+"%":"-")+'</td></tr>';
 }
 legend+='</table>';
 h+='<div class="sd-sec" id="sdTrendSec"><h3>趋势变化</h3><div class="sd-box">'
  +'<p class="sd-note" style="margin:0 0 6px">'+(days.length<=1?"蓝色=今天每小时浏览量，橙色=昨天同一时段":"蓝色=每天浏览量，橙色=每天访客数")+'</p>'
  +'<canvas id="sdTrend" style="width:100%;height:220px"></canvas></div>'
  +'<div class="sd-box"><h3>类别比重（终端）</h3>'
  +'<div style="float:left;width:200px"><canvas id="sdDonut"></canvas></div>'
  +'<div style="margin-left:212px">'+legend+'</div><div style="clear:both"></div></div></div>';
 /* 每天明细 */
 h+='<div class="sd-sec"><h3>每天访问</h3><div class="sd-box"><table class="sd-t">'
  +'<tr><th style="text-align:left">日期</th><th>IP数</th><th>浏览量</th><th>访客数</th><th>新访客</th><th>会话数</th><th>跳出率</th><th>蜘蛛</th></tr>';
 for(i=days.length-1;i>=0;i--){
  h+='<tr><td>'+days[i].day+" "+weekday(days[i].day)+'</td><td>'+(days[i].ipCount||0)+'</td><td>'+days[i].pv
   +'</td><td>'+days[i].uv+'</td><td>'+(days[i].newUv||0)+'</td><td>'+(days[i].sessionCount||0)
   +'</td><td>'+(days[i].bounceRate||0)+'%</td><td>'+(days[i].spiders||0)+'</td></tr>';
 }
 h+='</table><p style="margin:10px 0 0"><button type="button" id="statsCsv" style="background:#2563eb;color:#fff;border:0;border-radius:8px;padding:8px 14px;cursor:pointer">导出统计 CSV</button></p></div></div>';
 /* 来源 */
 var refs=merge(days,"refs"),searchRefs={},rk;
 for(rk in refs){if(/搜索|百度|Google|必应|搜狗|360/.test(rk))searchRefs[rk]=refs[rk];}
 h+='<div class="sd-sec" id="sdSource"><h3>来源分析</h3>'
  +'<div class="sd-half">'+topList(refs,"来路 TOP10")+'</div>'
  +'<div class="sd-half2">'+topList(searchRefs,"搜索引擎 TOP10")+'</div>'
  +'<div style="clear:both"></div></div>';
 /* 页面 */
 h+='<div class="sd-sec" id="sdPages"><h3>受访页面</h3>'
  +'<div class="sd-half">'+topList(merge(days,"pages"),"受访页面 TOP10",pageName)+'</div>'
  +'<div class="sd-half2">'+topList(merge(days,"entries"),"入口页面 TOP10",pageName)+'</div>'
  +'<div style="clear:both"></div></div>';
 /* 访客明细 */
 var visits=sm.recentVisits||[];
 h+='<div class="sd-sec" id="sdDetail"><h3>访客明细 <span style="font-size:13px">（今天最近 '+visits.length+' 条，只在后台看得到）</span></h3>'
  +'<div class="sd-box" style="overflow-x:auto"><table class="sd-t">'
  +'<tr><th style="text-align:left">时间</th><th style="text-align:left">IP</th><th style="text-align:left">归属地</th><th style="text-align:left">运营商</th><th style="text-align:left">页面</th><th style="text-align:left">来源</th><th style="text-align:left">设备/系统/浏览器</th><th>新老</th></tr>';
 if(!visits.length)h+='<tr><td colspan="8" style="color:#888">今天还没有访客明细（升级后新访问才有）</td></tr>';
 for(i=0;i<visits.length;i++){var v=visits[i],d=new Date(v.t);
  var tt=isNaN(d.getTime())?"":((d.getHours()<10?"0":"")+d.getHours()+":"+(d.getMinutes()<10?"0":"")+d.getMinutes()+":"+(d.getSeconds()<10?"0":"")+d.getSeconds());
  h+='<tr><td>'+tt+'</td><td>'+esc(v.ip||"—")+'</td><td>'+esc(v.region||"未知")+'</td><td>'+esc(v.isp||"未知")
   +'</td><td>'+esc(pageName(v.path||"/"))+'</td><td>'+esc(v.ref||"直接访问")+'</td><td>'
   +esc((v.device||"")+" / "+(v.os||"")+" / "+(v.browser||""))+'</td><td>'+(v.isNew?"新访客":"老访客")+'</td></tr>';
 }
 h+='</table></div></div>';
 /* 地域 + 访客分析 */
 h+='<div class="sd-sec" id="sdRegion"><h3>地域分布</h3>'
  +'<div class="sd-half">'+topList(merge(days,"regions"),"地域 TOP10")+'</div>'
  +'<div class="sd-half2">'+topList(merge(days,"isps"),"网络运营商（电信/联通/移动等）")+'</div>'
  +'<div style="clear:both"></div></div>';
 h+='<div class="sd-sec" id="sdVisitor"><h3>访客分析</h3>'
  +'<div class="sd-half">'+topList(merge(days,"devices"),"设备")+'</div>'
  +'<div class="sd-half2">'+topList(merge(days,"screens"),"屏幕大小")+'</div>'
  +'<div style="clear:both"></div>'
  +'<p class="sd-note">人均看页面 '+(sm.avgPagesPerVisitor||0)+' 页 · 平均停留 '+fmtStay(sm.avgStaySec||0)
  +' · 近'+days.length+'天会话 '+(sm.sessions||0)+' 个 · 新访客 '+(sm.newUv||0)+' 人</p></div>';
 /* 系统环境 + 时段 */
 var hours=merge(days,"hours"),hmax=1,hh;
 for(hh=0;hh<24;hh++)if((hours[hh]||0)>hmax)hmax=hours[hh];
 var hourHtml='<div class="sd-box"><h3>访问时段（0-23 点）</h3>';
 for(hh=0;hh<24;hh++){var hv=hours[hh]||0;
  hourHtml+='<div style="margin:2px 0"><span style="display:inline-block;width:52px">'+hh+' 点</span>'
   +'<span style="display:inline-block;height:12px;background:#7c3aed;vertical-align:middle;width:'
   +Math.max(hv?2:0,Math.round(hv/hmax*38))+'%"></span> '+hv+'</div>';}
 hourHtml+='</div>';
 h+='<div class="sd-sec" id="sdSystem"><h3>系统环境</h3>'
  +'<div class="sd-half">'+topList(merge(days,"os"),"操作系统")+'</div>'
  +'<div class="sd-half2">'+topList(merge(days,"browsers"),"浏览器")+'</div>'
  +'<div style="clear:both"></div>'+hourHtml
  +topList(merge(days,"spiderNames"),"蜘蛛记录（搜索引擎抓取）")+'</div>';
 h+='</div></div></div>';
 el.innerHTML=h;
 drawTrend(days,sm);
 drawDonut(parts);
 var links=el.getElementsByTagName("a");
 for(i=0;i<links.length;i++){
  (function(a){
   var go=a.getAttribute("data-go");
   if(!go)return;
   a.onclick=function(){
    var t=document.getElementById(go);
    if(t&&t.scrollIntoView)t.scrollIntoView();
    for(var j=0;j<links.length;j++)if(links[j].getAttribute("data-go"))links[j].className="";
    a.className="on";
   };
  })(links[i]);
 }
 var btn=document.getElementById("statsCsv");
 if(btn)btn.onclick=function(){
  if(!lastStats)return;
  function q(v){return '"'+String(v==null?"":v).replace(/"/g,'""')+'"';}
  var rows=["日期,IP数,浏览量,访客,新访客,会话数,跳出率,蜘蛛"],ds=lastStats.days;
  for(var i2=0;i2<ds.length;i2++)rows.push([ds[i2].day,ds[i2].ipCount||0,ds[i2].pv,ds[i2].uv,ds[i2].newUv||0,
    ds[i2].sessionCount||0,(ds[i2].bounceRate||0)+"%",ds[i2].spiders||0].map(q).join(","));
  rows.push("");rows.push("页面,浏览量");
  var pg=merge(ds,"pages");for(var k in pg)rows.push([pageName(k),pg[k]].map(q).join(","));
  rows.push("");rows.push("来源,浏览量");
  var rf=merge(ds,"refs");for(var k2 in rf)rows.push([k2,rf[k2]].map(q).join(","));
  var a=document.createElement("a");
  a.href="data:text/csv;charset=utf-8,"+encodeURIComponent("\ufeff"+rows.join("\r\n"));
  a.download="访客统计.csv";document.body.appendChild(a);a.click();document.body.removeChild(a);
 };
}
function loadStats(el,scope,pw,days){
 el.innerHTML="正在加载统计…";
 var x=new XMLHttpRequest();x.open("POST","/api/stats",true);x.setRequestHeader("Content-Type","application/json");
 x.onreadystatechange=function(){if(x.readyState!==4)return;var j={};try{j=JSON.parse(x.responseText);}catch(e){}
  if(j.ok)renderStats(el,j.days,j.summary);else el.innerHTML="❌ "+esc(j.error||"加载失败");};
 x.onerror=function(){el.innerHTML="❌ 网络不通";};
 x.send(JSON.stringify({scope:scope,password:pw,days:days||7}));
}

(function(){var btn=document.getElementById("statsLoad");if(!btn)return;
 function go(){var pw="";try{pw=localStorage.getItem("led_admin_pw")||"";}catch(e){}
  var d=document.getElementById("statsDays");loadStats(document.getElementById("statsBox"),"led",pw,parseInt(d.value,10)||7);}
 btn.onclick=go;
 var nav=document.querySelector('[data-panel="panel-stats"]');
 if(nav&&nav.addEventListener)nav.addEventListener("click",function(){
   var pw="";try{pw=localStorage.getItem("led_admin_pw")||"";}catch(e){}
   if(pw)go();});
})();
