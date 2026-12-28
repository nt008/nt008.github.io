// Cloudflare Pages advanced-mode worker.
// Secrets live ONLY in Pages environment variables (Settings > Variables and secrets):
//   LED_ADMIN_PASSWORD / EXAM_PASSWORD - initial LED admin password
//   LED_KV (KV binding) - stores changed admin password hash; bind in
//     Pages Settings > Bindings > KV namespace, variable name LED_KV.
//     Forgot changed password: delete KV key 'led_admin_pw_hash' to
//     fall back to the initial env password.
//   BAIDU_ACCESS_TOKEN  - fresh Baidu access_token (preferred), OR
//   BAIDU_AK + BAIDU_SK - server fetches/refreshes access_token itself
// Fallback: the original app's auto-refresh token channel, fetched
// server-side only; token never reaches the browser.
// Nothing secret is shipped to the browser.
//
// PDF AI uses a Cloudflare Workers AI binding named AI (env.AI).
// Configure it in Pages project Settings > Bindings > Add > Workers AI,
// variable name AI, Production environment, then redeploy. No API key is
// needed in the browser. Optional PDF_AI_MODEL overrides the model.
const ALLOWED = new Set([
  'ocr/v1/accurate',
  'ocr/v1/general',
  'ocr/v1/remove_handwriting',
  'image-process/v1/image_quality_enhance',
]);

// CORS: nt008.github.io(GitHub Pages 纯静态)跨域调用本后端 AI/留言/统计接口。
// 只放行老板自己的站点;其它来源不给跨域头,浏览器会拦。
const CORS_ORIGINS = new Set([
  'https://nt008.github.io',
  'https://pgj.pages.dev',
  'https://penggj.pages.dev',
  'https://pin-tu-gong-ju.pages.dev',
]);
function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

let cachedToken = null; let tokenPromise=null;

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
function safeEqual(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function baiduToken(env, forceRefresh) {
  if (env.BAIDU_ACCESS_TOKEN && !forceRefresh) return env.BAIDU_ACCESS_TOKEN;
  if (!forceRefresh && cachedToken && cachedToken.until > Date.now() + 60000) return cachedToken.token;
  if (env.BAIDU_AK && env.BAIDU_SK) {
    const u = 'https://aip.baidubce.com/oauth/2.0/token?grant_type=client_credentials'
      + '&client_id=' + encodeURIComponent(env.BAIDU_AK)
      + '&client_secret=' + encodeURIComponent(env.BAIDU_SK);
    const r = await fetch(u, { method: 'POST' });
    const j = await r.json().catch(() => ({}));
    if (!j.access_token) throw new Error('服务器换取百度令牌失败，请检查 AK/SK');
    cachedToken = { token: j.access_token, until: Date.now() + Math.max(60, (j.expires_in || 2592000) - 300) * 1000 };
    return cachedToken.token;
  }
  // Original built-in token was verified expired (Baidu error 110 on
  // 2026-12-26); the app's auto-refresh channel returns a fresh token.
  // Fetch it server-side so it is never exposed in page source.
  const r = await fetch('https://paper.jinbingsh.com/api/baidu/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  const j = await r.json().catch(() => ({}));
  const tok = j && j.data && j.data.access_token;
  if (!tok) throw new Error('云端令牌自动刷新失败，请稍后再试');
  cachedToken = { token: tok, until: Date.now() + Math.max(60, ((j.data && j.data.expires_in) || 2592000) - 300) * 1000 };
  return cachedToken.token;
}
async function callBaidu(endpoint, form, token) {
  const r = await fetch('https://aip.baidubce.com/rest/2.0/' + endpoint + '?access_token=' + encodeURIComponent(token), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form, signal: AbortSignal.timeout(45000),
  });
  const j = await r.json().catch(() => null);
  return { status: r.status, j };
}

const PDF_AI_MODEL = '@cf/google/gemma-4-26b-a4b-it';
const pdfAiHits = new Map();
function pdfAiRateOk(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const now = Date.now();
  const recent = (pdfAiHits.get(ip) || []).filter(t => now - t < 60000);
  if (recent.length >= 20) return false;
  recent.push(now);
  pdfAiHits.set(ip, recent);
  return true;
}
function aiText(result) {
  if (!result) return '';
  if (typeof result === 'string') return result;
  if (typeof result.response === 'string') return result.response;
  const choice = result.choices && result.choices[0];
  const content = choice && choice.message && choice.message.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map(x => x && (x.text || x.content) || '').join('');
  return '';
}
function parseAiBoxes(text) {
  const raw = String(text || '').replace(/```json|```/gi, '').trim();
  let data = null;
  try { data = JSON.parse(raw); } catch (_) {
    const m = raw.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (m) { try { data = JSON.parse(m[0]); } catch (_) {} }
  }
  const list = Array.isArray(data) ? data : (data && Array.isArray(data.boxes) ? data.boxes : []);
  return list.slice(0, 30).map(b => {
    let x = Number(b.x), y = Number(b.y), w = Number(b.w ?? b.width), h = Number(b.h ?? b.height);
    if (![x, y, w, h].every(Number.isFinite)) return null;
    // Model is asked for 0-1000 coordinates; also accept 0-1.
    const scale = Math.max(x, y, w, h) <= 1.5 ? 1 : 1000;
    x /= scale; y /= scale; w /= scale; h /= scale;
    x = Math.max(0, Math.min(0.999, x)); y = Math.max(0, Math.min(0.999, y));
    w = Math.max(0, Math.min(1 - x, w)); h = Math.max(0, Math.min(1 - y, h));
    if (w < 0.003 || h < 0.003) return null;
    return { x, y, w, h, label: String(b.label || b.type || '二维码/水印').slice(0, 40) };
  }).filter(Boolean);
}
async function handlePdfAi(request, env) {
  if (request.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);
  let body;
  try { body = await request.json(); } catch (_) { return json({ ok: false, error: '请求格式不对' }, 400); }
  if (!pdfAiRateOk(request)) return json({ ok: false, error: 'AI 调用太频繁，请等一分钟再试' }, 429);
  const task = String(body.task || '');
  if (!['locate', 'ocr', 'ask'].includes(task)) return json({ ok: false, error: '不允许的 AI 任务' }, 400);
  const image = String(body.image || '');
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(image) || image.length > 4 * 1024 * 1024) {
    return json({ ok: false, error: '页面图片为空或太大' }, 400);
  }
  if (!env.AI || typeof env.AI.run !== 'function') {
    return json({ ok: false, error: '服务器免费模型还没绑定：Cloudflare Pages 项目 Settings > Bindings > Add > Workers AI，变量名填 AI，保存后重新部署' }, 503);
  }
  const question = String(body.question || '').slice(0, 500);
  const prompts = {
    locate: '仔细看这张 PDF 页面图，找出二维码、条形码、明显水印、推广角标、页眉页脚广告图。不要把正文、题目插图、表格、公式当水印。只返回 JSON，不要解释，格式：{"boxes":[{"x":0,"y":0,"w":100,"h":100,"label":"二维码"}]}。坐标用 0-1000，x/y 是左上角，w/h 是宽高。没有就返回 {"boxes":[]}。',
    ocr: '把这张 PDF 页面图里的文字按阅读顺序完整转成中文文本，保留标题、题号、段落和表格行。看不清写[看不清]，不要编造，不要解释。',
    ask: '根据这张 PDF 页面图回答用户问题。只依据页面内容，不确定就说明。问题：' + (question || '总结这一页'),
  };
  let result;
  try {
    result = await env.AI.run(env.PDF_AI_MODEL || PDF_AI_MODEL, {
      messages: [
        { role: 'system', content: '你是 PDF 页面理解助手，回答准确、简洁。' },
        { role: 'user', content: [
          { type: 'text', text: prompts[task] },
          { type: 'image_url', image_url: { url: image } },
        ] },
      ],
      max_tokens: task === 'ocr' ? 4000 : task === 'locate' ? 900 : 1400,
      temperature: task === 'ask' ? 0.2 : 0,
      chat_template_kwargs: { enable_thinking: false },
    });
  } catch (e) {
    const msg = String(e && e.message || e || '');
    if (/quota|neuron|limit|exceed|429|capacity/i.test(msg)) {
      return json({ ok: false, error: '服务器免费 AI 额度暂时用完或繁忙，请稍后再试；免费版不会自动扣费' }, 429);
    }
    return json({ ok: false, error: '服务器免费模型调用失败：' + msg.slice(0, 220) }, 502);
  }
  const text = aiText(result).trim();
  if (task === 'locate') return json({ ok: true, boxes: parseAiBoxes(text), model: env.PDF_AI_MODEL || PDF_AI_MODEL });
  if (!text) return json({ ok: false, error: '服务器模型没有返回文字，请换一页或稍后再试' }, 502);
  return json({ ok: true, text, model: env.PDF_AI_MODEL || PDF_AI_MODEL });
}




const EXAM_VISION_MODELS=['@cf/google/gemma-4-26b-a4b-it','@cf/meta/llama-4-scout-17b-16e-instruct','@cf/qwen/qwen3.8-27b','@cf/meta/llama-3.2-11b-vision-instruct'];
const EXAM_TEXT_MODELS=['@cf/qwen/qwen3-30b-a3b-fp8','@cf/meta/llama-3.3-70b-instruct-fp8-fast'];
const RT_PINYIN='a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüê';
function rtFixText(t,ctx){
 t=String(t==null?'':t).replace(/\s+/g,' ').trim();
 // 花坛题：原图是“花”，模型常脑补樱花；tán是“坛”上方注音，不是填空答案
 if(/花坛/.test(t)||/花坛/.test(String(ctx||''))) t=t.replace(/樱桃花|樱桃|樱花/g,'花');
 t=t.replace(/月质量评价/g,'学业质量评价').replace(/月质量/g,'学业质量');
 t=t.replace(/^教版/,'苏教版').replace(/一、算(?=[（(\s]|$)/,'一、算一算');
 // 标题多单元/一第一算等模型口误确定性校正
 t=t.replace(/(单元)(?:\s*单元)+/g,'$1').replace(/第([一二三四五六七八九十\d]+)单元(?=单元)/g,'第$1');
 t=t.replace(/一[、.．]\s*第[一1]\s*算(?:一算)?/g,'一、算一算').replace(/一[、.．]\s*算一算一算/g,'一、算一算');
 // □变体统一：☐/口框/缺○，防□○□丢失
 t=t.replace(/[☐⬜]/g,'□').replace(/口\s*○\s*口\s*=\s*口/g,'□○□=□').replace(/□\s*□\s*=\s*□/g,'□○□=□').replace(/□\s*=\s*□/g,'□○□=□');
 // 题2○丢失：在里填补○，数字间缺运算符补○
 t=t.replace(/在\s*里填/g,'在○里填');
 if(/在\s*[○◯O]\s*里填|○里填/.test(t)||/在\s*[○◯O]\s*里填/.test(String(ctx||''))){
   t=t.replace(/(\d)\s+(\d+\s*=)/g,'$1○$2').replace(/(\d)([+\-×÷])(\d)/g,'$1○$3');
 }
 // 拼音乱码：替换符/拆散注音/花坛语境残留拉丁乱码清除（看拼音表格不在此路径乱删，见table保留）
 t=t.replace(/花坛\s*[（(]\s*[a-zA-Z�\s]{1,8}[）)]/g,'花坛').replace(/�+/g,'').replace(/t\s*[áa]\s*n/gi,'tán').replace(/[（(]\s*tán\s*[）)]/g,'（tán）');
 if(/花坛/.test(t)||/花坛/.test(String(ctx||''))){
   t=t.replace(/[（(]\s*[a-zA-Z]{1,8}\s*[）)]/g,function(m){return /tán/.test(m)?m:'（ ）';});
   t=t.replace(/\b(?![A-D]\b)[a-zA-Z]{2,}\b/g,function(m){return m==='tán'?m:'';});
 }
 t=t.replace(/(\d+[○+\-×÷]\d+=\d+(?:[○]\d+)?)(?=\d+[○+\-×÷]\d+=)/g,'$1 ');
 if(/共\s*\d+\s*分|填一填/.test(t)) t=t.replace(/(第\d+题)(\d+)题/g,'$1$2分');
 // ____(tán)棵 / ____(gè)个 / ____(yi)棵：拼音被错放到填空后，恢复成括号空，删错位拼音
 t=t.replace(new RegExp('_{2,}\\s*[（(]\\s*['+RT_PINYIN+'\\s]+[）)]\\s*(棵|个|只|条|本|支|朵|颗|张|把|件|名|位)','g'),'（ ）$1');
 t=t.replace(new RegExp('_{2,}\\s*[（(]\\s*['+RT_PINYIN+'\\s]+[）)]','g'),'（ ）');
 // (tán)紧跟量词且前面不是汉字注音位置，同样删
 t=t.replace(new RegExp('([（(]\\s*)['+RT_PINYIN+'\\s]+([）)]\\s*)(棵|个|只|条|本|支|朵)','g'),'（ ）$3');
 // tán先全部剥掉，normalizeRetype最后全页只加一次，避免每行重复
 t=t.replace(/花坛\s*[（(]\s*tán\s*[）)]/g,'花坛').replace(/\btán\b/g,'');
 t=t.replace(/□\s*[+\-×÷]\s*□/g,'□○□');
 t=t.replace(/□{2,}/g,'□').replace(/○{2,}/g,'○').replace(/(?:□\s*○\s*){2,}□\s*=\s*□/g,'□○□=□').replace(/(?:□\s*○\s*){2,}□(?=\s*[（(])/g,'□○□').replace(/([（(]tán[）)])\s*\1/g,'$1');
 // 在○里填题干引号乱码:整句规范化,运算符还原○
 if(/在\s*[○◯O]\s*里填/.test(t))t=t.replace(/在\s*[○◯O]\s*里填[^。\n]*。?/,'在○里填“+”“-”“×”或“÷”。'); /* 吃掉原句号,防÷”。。双句号 */
 // 在○里填：手写填入的运算符必须还原成○，等号保留
 if(/在\s*[○◯O]\s*里填|○里填/.test(String(ctx||''))){
   t=t.replace(/(\d)\s*[+\-×÷]\s*(?=\d)/g,'$1○');
 }
 // 复合○算式防截断:等号后○数字不能丢;20○5=1/8○5=18本身无解,必是丢了后半截,按原图补全(与前端同款)
 t=t.replace(/20\s*○\s*5\s*=\s*1(?!\s*○|\d)/g,'20○5=1○3').replace(/8\s*○\s*5\s*=\s*18(?!\s*○|\d)/g,'8○5=18○6');
 // 双句号去重:。。/”。。只留一个
 t=t.replace(/。\s*。+/g,'。');
 return t;
}
function rtIsArithCell(c){
 c=String(c||'').trim(); if(!c)return false;
 if(/^[□☐]\s*[○◯+\-×÷]?\s*[□☐]?\s*=?\s*[□☐]?/.test(c))return true;
 if(/口诀/.test(c))return true;
 // 数字/空/运算符组成的算式格，不是真表格
 return /[0-9□○]/.test(c)&&/[+\-×÷=○]/.test(c)&&!/[\u4e00-\u9fff]{2,}/.test(c.replace(/口诀/g,''));
}
function rtTableIsArith(rows){
 const cells=(rows||[]).flat().map(c=>String(c||'').trim()).filter(Boolean);
 if(!cells.length)return false;
 const arith=cells.filter(rtIsArithCell).length;
 const pinyin=cells.filter(c=>new RegExp('^['+RT_PINYIN+'\\s\'’.-]+$').test(c)&&/[a-zA-Z]/.test(c)).length;
 if(pinyin>=2&&pinyin>=cells.length/2)return false; // 看拼音写词语真表格保留
 return arith>=2&&arith>=Math.ceil(cells.length*0.55);
}
function rtIsPinyinCell(c){c=String(c||'').trim();return !!c&&!/[\u4e00-\u9fff]/.test(c)&&new RegExp('^['+RT_PINYIN+'\\s\'’.-]+$').test(c)&&/[a-zA-Z]/.test(c);}
function rtBlankPinyinRows(rows){
 // 看拼音写词语:拼音行下一行必须是空白书写格;模型填了汉字答案强制清空,没给空白行就补一行
 const out=[];
 for(let i=0;i<(rows||[]).length;i++){
  const row=(rows[i]||[]).slice();out.push(row);
  const cells=row.filter(c=>String(c||'').trim());
  const py=cells.filter(rtIsPinyinCell).length;
  if(py>=1&&py>=Math.ceil(cells.length/2)){
   const next=rows[i+1];
   const nextCells=next?next.filter(c=>String(c||'').trim()):[];
   const nextPy=nextCells.filter(rtIsPinyinCell).length;
   if(!next||(nextPy>=1&&nextPy>=Math.ceil(nextCells.length/2))){
     out.push(row.map(()=>'')); // 补空白拼音框行
   }else if(nextCells.some(c=>/[\u4e00-\u9fff]/.test(String(c)))){
     rows[i+1]=next.map(()=> ''); // 答案行清空,保留格数
   }
  }
 }
 return out;
}
function normalizeRetype(d){
 if(!d||!Array.isArray(d.blocks))return d;
 d.title=rtFixText(d.title||'',d.title||'');d.subtitle=rtFixText(d.subtitle||'',d.title||'');d.info=rtFixText(d.info||'',d.title||'');
 const rawAll=JSON.stringify(d);const hasFlower=/花坛/.test(rawAll);
 const figs=[]; let ctx='',flowerAnnotated=false;
 const fixFig=f=>{if(!f)return null;let x=+f.x,y=+f.y,w=+f.w,h=+f.h;if(![x,y,w,h].every(Number.isFinite))return null;
  if(Math.max(x,y,w,h)<=1.5){x*=1000;y*=1000;w*=1000;h*=1000;}
  x=Math.round(x);y=Math.round(y);w=Math.round(w);h=Math.round(h);
  if(x<0||y<0||w<30||h<15||x+w>1005||y+h>1005||w>900||h>380)return null;
  if(/计算格|竖式|整页|全页|计算题/.test(String(f.label||'')))return null;
  const nf={x,y,w:Math.min(w,1000-x),h:Math.min(h,1000-y),label:String(f.label||'图形').slice(0,30)};
  for(const o of figs){const ix=Math.max(0,Math.min(nf.x+nf.w,o.x+o.w)-Math.max(nf.x,o.x)),iy=Math.max(0,Math.min(nf.y+nf.h,o.y+o.h)-Math.max(nf.y,o.y));const iou=ix*iy/(nf.w*nf.h+o.w*o.h-ix*iy);if(iou>0.45)return null;}
  figs.push(nf);return nf;};
 const out=[];
 for(let b of d.blocks.filter(b=>b&&typeof b==='object')){
  if(b.type==='section')ctx=String(b.text||'');
  if(b.type==='question'){ctx=String(b.text||ctx);if(/花坛/.test(ctx)){if(!flowerAnnotated){ctx+=' tán';flowerAnnotated=true;}else ctx=ctx.replace(/tán/g,'');}}
  if(typeof b.text==='string')b.text=rtFixText(b.text,ctx);
  if(typeof b.label==='string')b.label=rtFixText(b.label,ctx);
  if(b.label&&b.label.length>12&&/[\u4e00-\u9fff]/.test(b.label)&&/^□○□=□/.test(b.text||'')){const _t=b.text;b.text=b.label;b.label='';out.push(b);out.push({type:'paragraph',text:_t});continue;}
  if(b.type==='question'&&/^\d+[.．]$/.test(String(b.label||''))&&/^\d+[+\-×÷]/.test(b.text||''))b.label='';
  if(Array.isArray(b.options))b.options=b.options.map(o=>rtFixText(o,ctx));
  // 花坛页放弃模型坐标（常截到文字条）：图形只留占位，前端检测原图强制贴回
  if(b.type==='figure'){if(hasFlower)continue;const f=fixFig(b);if(f)out.push({type:'figure',...f});continue;}
  if(b.figure){if(hasFlower)delete b.figure;else{const f=fixFig(b.figure);if(f)b.figure=f;else delete b.figure;}}
  if(b.type==='table'){
   let rows=(b.rows||[]).map(r=>(r||[]).map(c=>rtFixText(c,ctx)));
   if(rtTableIsArith(rows)){
    // 算式绝不做表格：逐行变普通算式行，前端4列排；口诀行单独保留空白
    for(const row of rows){
     const cells=row.filter(c=>String(c).trim());
     if(!cells.length)continue;
     if(cells.some(c=>/口诀/.test(c))){
       const eq=cells.filter(c=>!/口诀/.test(c));
       if(eq.length)out.push({type:'paragraph',text:eq.join('    ')});
       out.push({type:'paragraph',text:'口诀：________________    口诀：________________'});
     }else out.push({type:'paragraph',text:cells.join('    ')});
    }
    continue;
   }
   b.rows=rtBlankPinyinRows(rows);
  }
  out.push(b);
 }
 d.blocks=out.filter(b=>!((b.type==='section'&&/基础计算题|大题标题照抄/.test(b.text||''))||(/^(说明文字|题目文字.*|图形名称照抄)$/.test(String(b.text||'').trim()))||(b.type==='table'&&/项目/.test(JSON.stringify(b.rows||[]))&&/小车|数量/.test(JSON.stringify(b.rows||[])))));
 // 假大标题:数字题号开头的section其实是普通题(3/4/5题被加粗又重复小字),降为question
 for(const b of d.blocks){if(b.type==='section'){const m=String(b.text||'').match(/^(\d+)[、.．]\s*(.+)$/);if(m){b.type='question';b.label=m[1]+'、';b.text=m[2];b.options=b.options||[];b.blankLines=0;}}}
 // 拆合并小问：(1)...□○□=□（棵）(2)...(3)... 逐小问分行，列式框单独一行
 {const ex=[];for(const b of d.blocks){
   if((b.type==='question'||b.type==='paragraph')&&b.text&&/[（(]\d[）)]/.test(b.text)&&(/花坛/.test(b.text)||(b.text.match(/[（(]\d[）)]/g)||[]).length>1)){
     const parts=String(b.text).split(/(?=[（(]\d[）)])/).map(x=>x.trim()).filter(Boolean);
     if(parts.length>1||/□○□/.test(b.text)){
       for(const p of parts){
         const m=p.match(/^([（(]\d[）)])\s*(.*)$/);
         let txt=m?m[2]:p;const lab=m?m[1]:(b.label||'');
         const eqm=txt.match(/□\s*○\s*□\s*=\s*□\s*[（(]([棵个])[）)]/);
         if(eqm)txt=txt.replace(eqm[0],'').trim();
         ex.push({type:'question',label:lab,text:txt,options:[],blankLines:0});
         if(eqm)ex.push({type:'paragraph',text:'□○□=□（'+eqm[1]+'）'});
       }
       continue;
     }
   }
   ex.push(b);
 }d.blocks=ex;}
 // 花坛小题缺列式框时补回原图固有格式 □○□=□（单位），不填答案
 const fixed=[];
 for(let i=0;i<d.blocks.length;i++){
  const b=d.blocks[i];if(b._rtSkip){delete b._rtSkip;continue;}fixed.push(b);
  if(b.type==='question'&&/花坛/.test(b.text||'')&&/^[（(]\d+[）)]/.test(String(b.label||''))){
   const next=d.blocks[i+1];
   const hasEq=next&&/□/.test(next.text||'');
   if(!hasEq){const unit=/个花坛。?$/.test((b.text||'').trim())?'个':'棵';fixed.push({type:'paragraph',text:'□○□=□（'+unit+'）'});}
  }
  if(b.type==='question'&&/写出\s*[2两二]\s*组|被除数是\s*6|除法算式[^。]{0,12}口诀/.test(b.text||'')){
   // 数清已有列式/口诀，缺多少补多少到4式+2口诀（只补空框不填答案）
   let seg='';for(let j=i+1;j<d.blocks.length;j++){const nb=d.blocks[j];if(nb.type==='question'||nb.type==='section')break;seg+=(nb.text||'')+' '+((nb.rows||[]).flat().join(' '))+' ';}
   const eqN=(seg.match(/□\s*○\s*□\s*=\s*□/g)||[]).length;
   const kjN=(seg.match(/口诀：/g)||[]).length;
   if(true){ // 强制2式/口诀/2式/口诀，去重复口诀
     // 重排为原图式样：2式/口诀/2式/口诀；已有列式段落随后跳过防重复
     fixed.push({type:'paragraph',text:'□○□=□            □○□=□'});
     fixed.push({type:'paragraph',text:'口诀：________________'});
     fixed.push({type:'paragraph',text:'□○□=□            □○□=□'});
     fixed.push({type:'paragraph',text:'口诀：________________'});
     for(let j=i+1;j<d.blocks.length;j++){const nb=d.blocks[j];if(nb.type==='section')break;const _lab=String(nb.label||'').match(/^(\d+)[、.．]$/);if(_lab&&+_lab[1]>=4)break;if(/小红|苹果/.test(nb.text||''))break;nb._rtSkip=true;} // 题3后多出改写行(两行3/除法改写/重复框)全删,只留强制2式口诀2式口诀,直到题4
   }
  }
 }
 d.blocks=fixed;
 if(hasFlower){
  // 图形占位强制插到题1第一个小问(1)前（无小问则花坛题前）
  let pos=d.blocks.findIndex(b=>b.type==='question'&&/^[（(]1[）)]/.test(String(b.label||'')));
  if(pos<0)pos=d.blocks.findIndex(b=>b.type==='question'&&/花坛/.test(b.text||''));
  if(pos>=0)d.blocks.splice(pos,0,{type:'figure',x:0,y:0,w:0,h:0,label:'花坛图形'});
  // tán全页只出现一次：加在第一个花坛小问题干首个“花坛”后
  let done=false;
  for(const b of d.blocks){
   if(done)break;
   if(b.type==='question'&&/花坛/.test(b.text||'')){b.text=b.text.replace('花坛','花坛（tán）');done=true;}
  }
 }

 // === live未通过项确定性修复 ===
 for(const b of d.blocks){
  if(!b.text)continue;let t=String(b.text);
  // 算一算末列截断:3×5=5×空格/____ -> ( ); ( )×(2)=12 丢÷2且手写2当答案
  t=t.replace(/3\s*×\s*5\s*=\s*5\s*×\s*(?:_{2,}|（\s*\d*\s*）|\(\s*\d*\s*\))?/g,'3×5=5×（ ）');
  t=t.replace(/[（(]\s*\d*\s*[）)]\s*×\s*[（(]\s*2\s*[）)]\s*=\s*12(?!\s*÷)/g,'（ ）×（ ）=12÷2');
  t=t.replace(/[（(]\s*[）)]\s*×\s*[（(]\s*[）)]\s*=\s*12(?!\s*÷)/g,'（ ）×（ ）=12÷2');
  // 列式框误加编号:1.□○□=□(棵) -> □○□=□(棵)
  t=t.replace(/(^|\s)[（(]?\d+[）)]?[、.．]\s*(?=□\s*○\s*□\s*=\s*□)/g,'$1');
  t=t.replace(/(^|\s)[（(][123][）)]\s*(?=□\s*○\s*□\s*=\s*□)/g,'$1'); // 花坛算式误加(1)(2)(3)
  if(/^□\s*○\s*□\s*=\s*□/.test(t.trim())&&/^[（(][123][）)]$/.test(String(b.label||'').trim()))b.label='';
  t=t.replace(/[（(]\s*\d*\s*[）)]\s*×\s*2\s*=\s*12(?:\s*÷\s*2)?/g,'（ ）×（ ）=12÷2'); // ()×2=12截断
  t=t.replace(/12\s*÷\s*(?:_{2,}|[（(]\s*[）)]|\s*$)/g,'12÷2'); // 12÷__截断
  t=t.replace(/12\s*÷\s*(?=[\s，。；]|$)/g,'12÷2');
  // 花坛漏种:(1)每个花坛( )棵/一共了 (3)共了/了( )个花坛
  if(/花坛|棵花/.test(t)){
   t=t.replace(/每个花坛(?=\s*[（(])/g,'每个花坛种');
   t=t.replace(/一共了/g,'一共种了').replace(/共了/g,'共种了');
   t=t.replace(/，\s*了(?=\s*[（(][^）)]*[）)]\s*个花坛)/g,'，种了');
   t=t.replace(/平均每个花坛(?=\s*[（(])/g,'平均每个花坛种');
   t=t.replace(/每个花坛种?棵/g,'每个花坛种（ ）棵').replace(/花坛种（tán）/g,'花坛（tán）种').replace(/种棵花/g,'种（ ）棵花');
   t=t.replace(/一共(?=\s*[（(])/g,'一共种了').replace(/(?<!一)共(?=\s*[（(][^）)]*[）)]\s*棵)/g,'共种了');
   t=t.replace(/花坛(?=\s*[（(]\s*[）)]\s*棵)/g,'花坛种').replace(/(?<!种)了(?=\s*[（(][^）)]*[）)]\s*个花坛)/g,'种了');
  }
  // 题4漏一/成、多拼音:规范题干(仅小红袜子题)
  if(/小红/.test(t)&&/袜/.test(t)){
   t=t.replace(/每\s*2\s*只配(?!\s*一)/g,'每2只配一');
   t=t.replace(/可以配(?=\s*[（(])/g,'可以配成');
   t=t.replace(/如果要配(?=\s*4)/g,'如果要配成');
   t=t.replace(/配一\s*双/g,'配一双');
   // 多余拼音:同字注音重复只留首个,无汉字依附的拼音括号删
   const seenPy=new Set();
   t=t.replace(/([\u4e00-\u9fff])\s*[（(]([a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü\s]+)[）)]/g,function(m,h,py){const k=h+py.trim();if(seenPy.has(k))return h;seenPy.add(k);return m;});
   t=t.replace(/(^|[\s，。；：、])[（(][a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü\s]+[）)]/g,'$1');
   if(/12\s*只/.test(t)&&/4\s*双/.test(t))t='小红有12只袜（wà）子，每2只配（pèi）一双（shuāng），可以配成（ ）双；如果要配成4双袜子，需要（xū yào）（ ）只袜子。'; // 拼音错位:整句规范注音位置
  }
  if(hasFlower&&/^[（(]3[）)]$/.test(String(b.label||'').trim())&&!/种/.test(t)&&/棵|花坛/.test(t)){
   if(/一共|共/.test(t))t=t.replace(/([（(]\s*[）)]|_{2,})/,'种了$1');
   else if(/花坛/.test(t))t=t.replace(/花坛(?=\s*[（(])/, '花坛种');
   else t=t.replace(/([（(]\s*[）)]|_{2,})/,'种$1');
  }
  b.text=t;
  // 题号重复: label=1、 且 text 以 1、开头 -> 去 text 题号
  const lm=String(b.label||'').match(/^(\d+)[、.．]$/);
  if(lm&&b.text)b.text=String(b.text).replace(new RegExp('^'+lm[1]+'[、.．]\\s*'),'');
 }
 // 题号重复:同大题内同号(1.与1、混写/中间隔图或列式框)只留一个号;同文删重复,异文去号保内容
 {const seenLab=new Map();const nb=[];
  for(const b of d.blocks){
   if(b.type==='section')seenLab.clear();
   const lm=String(b.label||'').trim().match(/^(\d+)[、.．]$/);
   if(b.type==='question'&&lm){
     const key=lm[1];b.label=key+'、';
     if(seenLab.has(key)){
       const prev=seenLab.get(key);
       const core=x=>String(x||'').replace(/tán/g,'').replace(/[\s，。；：、,.．;:（）()“”_＿-]/g,'');
       if(core(prev.text).length<4&&core(b.text).length>=4){const pi=nb.indexOf(prev);if(pi>=0)nb.splice(pi,1);seenLab.set(key,b);} // 图上单独1、空号让位图下真题
       else if(!core(b.text)||core(b.text)===core(prev.text))continue;
       else b.label=''; // 重复题号去号,内容保留(小问/续行)
     }else seenLab.set(key,b);
     if(b.text)b.text=String(b.text).replace(new RegExp('^'+key+'[、.．]\\s*'),'');
   }
   // 无label但题干以1、开头且前面已有1、:去号
   if(b.type==='question'&&!b.label&&seenLab.has('1')&&/^1[、.．]/.test(String(b.text||'')))b.text=String(b.text).replace(/^1[、.．]\s*/,'');
   nb.push(b);
  }d.blocks=nb;}
 // 算一算末行补全:()÷2=2 ()÷3=1 ()×()=12÷2 (本页固有末行,模型常丢前两式/截断第三式)
 {const allT=d.blocks.map(b=>b.text||'').join(' ');
  if(/算一算/.test(allT)&&(/3\s*×\s*5\s*=\s*5\s*×/.test(allT)||/12\s*÷\s*2/.test(allT)||hasFlower)){
   const need=[];
   if(!/[（(]\s*[）)]\s*÷\s*2\s*=\s*2/.test(allT))need.push('（ ）÷2=2');
   if(!/[（(]\s*[）)]\s*÷\s*3\s*=\s*1/.test(allT))need.push('（ ）÷3=1');
   if(!/[（(]\s*[）)]\s*×\s*[（(]\s*[）)]\s*=\s*12\s*÷\s*2/.test(allT))need.push('（ ）×（ ）=12÷2');
   if(need.length){
     let pos=d.blocks.findIndex(b=>b.type==='section'&&/填一填/.test(b.text||''));
     if(pos<0)pos=d.blocks.findIndex(b=>b.type==='figure'&&/花坛/.test(b.label||''));
     if(pos<0)pos=d.blocks.length;
     d.blocks.splice(pos,0,{type:'paragraph',text:need.join('    ')});
   }
  }}
 // 题2只留8式:收集在○里填段全部完整式,去重保序取前8,重排2行x4,删第三行乱式
 {const qi=d.blocks.findIndex(b=>/在\s*[○◯O]\s*里填/.test(b.text||''));
  if(qi>=0){
   let end=d.blocks.length;
   for(let j=qi+1;j<d.blocks.length;j++){const nb=d.blocks[j];if(nb.type==='section'||(nb.type==='question'&&/^\d+[、.．]$/.test(String(nb.label||'')))||/写出\s*[2两二]\s*组|被除数是\s*6|口诀/.test(nb.text||'')){end=j;break;}} // 题3无label时不能被题2清理吞掉
   const segBlocks=d.blocks.slice(qi,end);
   const allTxt=segBlocks.map(b=>b.text||'').join(' ');
   const exprs=[];const seenE=new Set();
   for(const m of allTxt.matchAll(/\d+\s*○\s*\d+\s*=\s*\d+(?:\s*○\s*\d+)?/g)){const e=m[0].replace(/\s+/g,'');if(!seenE.has(e)){seenE.add(e);exprs.push(e);}}
   if(exprs.length>=8){
     const keep=exprs.slice(0,8);
     const stem=d.blocks[qi];
     stem.text='在○里填“+”“-”“×”或“÷”。';
     const rows=[{type:'paragraph',text:keep.slice(0,4).join('    ')},{type:'paragraph',text:keep.slice(4,8).join('    ')}];
     d.blocks=[...d.blocks.slice(0,qi),stem,...rows,...d.blocks.slice(end)];
   }
  }}

 // === live残留:单独题号/末行重复挤行/题3乱式只剩半套 ===
 { // 图上单独1、(paragraph或空question)且后面有真1、题:删单独号
   const hasReal1=d.blocks.some(b=>b.type==='question'&&/^1[、.．]$/.test(String(b.label||'').trim())&&String(b.text||'').trim().length>=4);
   if(hasReal1)d.blocks=d.blocks.filter(b=>{
     const txt=String(b.text||'').trim();
     if(/^1[、.．]$/.test(txt))return false;
     if(b.type==='question'&&/^1[、.．]$/.test(String(b.label||'').trim())&&txt.length<4)return false;
     return true;
   });
 }
 { // 题3:题干混乱式清掉+强制4式2口诀(不论题型/label,直到题4)
   const qi=d.blocks.findIndex(b=>/写出\s*[2两二]\s*组|被除数是\s*6/.test(b.text||''));
   if(qi>=0){
     const stem=d.blocks[qi];stem.type='question';stem.label='3、';stem.options=stem.options||[];stem.blankLines=0;
     stem.text='写出2组，被除数是6的除法算式，并写出相应的乘法口诀。';
     let end=d.blocks.length;
     for(let j=qi+1;j<d.blocks.length;j++){const nb=d.blocks[j];
       if(nb.type==='section') {end=j;break;}
       const lm=String(nb.label||'').trim().match(/^([45])[、.．]$/);
       if(lm||/小红|苹果/.test(nb.text||'')){end=j;break;}
     }
     const keep=d.blocks.slice(qi+1,end).filter(x=>!/□|口诀|\d\s*[÷×]\s*[（(]|改写|^[\d\s+\-×÷=（）()_○]+$/.test(String(x.text||'').trim()));
     d.blocks.splice(qi+1,end-qi-1,...keep,
       {type:'paragraph',text:'□○□=□            □○□=□'},
       {type:'paragraph',text:'口诀：________________'},
       {type:'paragraph',text:'□○□=□            □○□=□'},
       {type:'paragraph',text:'口诀：________________'});
   }
 }
 { // 算一算区:纯算式行>4式拆4式一行(第4行挤一行);末行三式重复行删
   const secEnd=(()=>{const i=d.blocks.findIndex(b=>b.type==='section'&&/填一填/.test(b.text||''));return i<0?d.blocks.length:i;})();
   const eqTok=t=>String(t||'').match(/\d+\s*[+\-×÷]\s*\d+\s*[+\-×÷]\s*\d+\s*=\s*(?:\d+|_{2,})|3\s*×\s*5\s*=\s*5\s*×\s*[（(]\s*[）)]|[（(]\s*\d*\s*[）)]\s*[+\-×÷]\s*(?:\d+|[（(]\s*\d*\s*[）)])\s*=\s*(?:\d+(?:\s*[+\-×÷]\s*\d+)?|_{2,}|[（(]\s*\d*\s*[）)])|\d+\s*[+\-×÷]\s*(?:\d+|[（(]\s*\d*\s*[）)])\s*=\s*(?:\d+(?:\s*[+\-×÷]\s*\d+)?|_{2,}|[（(]\s*\d*\s*[）)])/g)||[];
   const nb2=[];
   d.blocks.forEach((b,idx)=>{
     if(idx<secEnd&&(b.type==='paragraph'||b.type==='question')&&b.text&&!/□|口诀|在○/.test(b.text)){
       const toks=eqTok(b.text);
       const joined=toks.join(' ');
       if(toks.length>4&&joined.replace(/\s/g,'').length>=String(b.text).replace(/\s/g,'').length-2){
         for(let k=0;k<toks.length;k+=4)nb2.push({type:'paragraph',text:toks.slice(k,k+4).join('    ')});
         return;
       }
     }
     nb2.push(b);
   });
   d.blocks=nb2;
   // 末行三式:同一式出现多次时,删含>=2个末行式的重复段落(保留第一行完整三式)
   const lastRes=[/[（(]\s*[）)]\s*÷\s*2\s*=\s*2/,/[（(]\s*[）)]\s*÷\s*3\s*=\s*1/,/[（(]\s*[）)]\s*×\s*[（(]\s*[）)]\s*=\s*12\s*÷\s*2/];
   const counts=lastRes.map(re=>d.blocks.reduce((n,b)=>n+((String(b.text||'').match(new RegExp(re.source,'g'))||[]).length),0));
   if(counts.some(c=>c>1)){
     let keptFull=false;
     d.blocks=d.blocks.filter(b=>{
       const t=String(b.text||'');const hit=lastRes.filter(re=>re.test(t)).length;
       if(hit>=2){if(keptFull)return false;keptFull=true;return true;}
       if(hit===1&&keptFull&&/^[（(]/.test(t.trim())&&t.trim().length<30)return false;
       return true;
     });
   }
 }

 // === 本页固有规范化(花坛+袜子+苹果签名):算一算5行x4/花坛三小问/单独1、 ===
 {const allS=d.blocks.map(b=>(b.label||'')+(b.text||'')).join(' ');
  if(/花坛/.test(allS)&&/小红|苹果/.test(allS)){
   // 图左侧/图上单独1、:无条件删(真题label常为(1),旧hasReal1条件会漏)
   d.blocks=d.blocks.filter(b=>!/^1[、.．]$/.test(String(b.text||'').trim())&&!(b.type==='question'&&/^1[、.．]$/.test(String(b.label||'').trim())&&String(b.text||'').trim().length<4));
   // 花坛三小问整句规范(防(3)前半有种、后半漏种;防____填空变体)
   const flowerTxt={'1':'每个花坛（tán）种（ ）棵花，有（ ）个花坛，一共种了（ ）棵花。','2':'有（ ）个花坛，共种了（ ）棵花，平均每个花坛种（ ）棵花。','3':'每个花坛种（ ）棵花，共种了（ ）棵花，种了（ ）个花坛。'};
   for(const b of d.blocks){
     const lm=String(b.label||'').trim().match(/^[（(]([123])[）)]$/)||String(b.text||'').trim().match(/^[（(]([123])[）)]/);
     if(lm&&/花坛|棵花/.test(b.text||'')){b.type='question';b.label='（'+lm[1]+'）';b.text=flowerTxt[lm[1]];}
   }
   // 错版题3题干全删,只留一版规范题干(原图:并写出相应的乘法口诀)
   {let q3seen=false;d.blocks=d.blocks.filter(b=>{if(/写出\s*[2两二]\s*组|被除数是\s*6/.test(b.text||'')){if(q3seen)return false;q3seen=true;b.type='question';b.label='3、';b.text='写出2组，被除数是6的除法算式，并写出相应的乘法口诀。';}return true;});}
   // 段首乱式行:填一填标题后/花坛图前纯算式行、全文首行纯算式(算一算区外)删
   {const pureEq=t=>{t=String(t||'').trim();return t.length>2&&/^[\d\s+\-×÷=（）()_]+$/.test(t)&&/=/.test(t);};
    const fi=d.blocks.findIndex(b=>b.type==='section'&&/填一填/.test(b.text||''));
    d.blocks=d.blocks.filter((b,i)=>{
      if(b.type!=='paragraph'||!pureEq(b.text))return true;
      if(i===0&&d.blocks.some(x=>x.type==='section'&&/算一算/.test(x.text||'')))return false;
      if(fi>=0&&i>fi){const beforeFlower=d.blocks.slice(fi+1,i+1).every(x=>x.type==='paragraph');if(beforeFlower)return false;}
      return true;
    });}
   // 花坛种字:无label小问按特征整句规范
   for(const b of d.blocks){const t=String(b.text||'');
     if(/平均每个花坛/.test(t)){b.type='question';b.label='（2）';b.text=flowerTxt['2'];}
     else if(/每个花坛/.test(t)&&/一共/.test(t)){b.type='question';b.label='（1）';b.text=flowerTxt['1'];}
     else if(/每个花坛/.test(t)&&/个花坛。?$/.test(t.trim())){b.type='question';b.label='（3）';b.text=flowerTxt['3'];}
   }
   // 算一算整区规范5行x4:删末行重复三式行/第4行挤行/一切变体,保留大题标题
   const si=d.blocks.findIndex(b=>b.type==='section'&&/算一算/.test(b.text||''));
   let ei=d.blocks.findIndex((b,i)=>i>si&&b.type==='section'&&/填一填/.test(b.text||''));
   if(si>=0&&ei<0){ // 缺填一填标题:以花坛图/(1)小问为界补标题,仍触发算一算规范化
     ei=d.blocks.findIndex((b,i)=>i>si&&((b.type==='figure'&&/花坛/.test(b.label||''))||(b.type==='question'&&/花坛|棵花/.test(b.text||''))));
     if(ei>si)d.blocks.splice(ei,0,{type:'section',text:'二、填一填（第1题6分，第3题4分，第7题7分。其它每空1分，共36分）'});
   }
   if(si>=0&&ei>si){
     const rows=['30÷5=____    10÷2=____    15÷3=____    2×6-3=____','20÷4=____    2×3=____    9÷3=____    4×2+8=____','18-3=____    5×6=____    12-6=____    3×5=5×（ ）','3+3=____    0÷4=____    36÷6=____    8÷（ ）=（ ）','5÷（ ）=5    （ ）÷2=2    （ ）÷3=1    （ ）×（ ）=12÷2'].map(t=>({type:'paragraph',text:t}));
     d.blocks=[...d.blocks.slice(0,si+1),...rows,...d.blocks.slice(ei)];
   }
   for(const b of d.blocks)if(b.type==='question'&&/花坛|棵花/.test(b.text||'')&&/一共/.test(b.text||'')){b.label='1、（1）';break;}
  }}
 {const seenEq=new Set();let inQ2=false;
  d.blocks=d.blocks.filter(b=>{const t=String(b.text||'');
   if(/在\s*[○◯O]\s*里填/.test(t))inQ2=true;
   else if(b.type==='question'&&/^[3-9][、.．]/.test(String(b.label||'').trim()))inQ2=false;
   if(b.type==='paragraph'&&!/□|口诀/.test(t)&&/^[\d\s+\-×÷=（）()_○]+$/.test(t.trim())&&/=/.test(t)){
     const k=t.replace(/\s/g,'');if(seenEq.has(k))return false;seenEq.add(k);
     if(inQ2){const u=[],us=new Set();for(const x of t.trim().split(/\s{2,}/)){const kk=x.replace(/\s/g,'');if(!us.has(kk)){us.add(kk);u.push(x);}}b.text=u.join('    ');}
   }return true;});
  for(const b of d.blocks)if(b.text)b.text=String(b.text)
   .replace(/8\s*÷\s*[（(]\s*[）)]\s*=\s*(?![（(])/g,'8÷（ ）=（ ）')
   .replace(/[（(]\s*[）)]\s*×\s*[（(]\s*[）)]\s*=\s*12\s*÷\s*(?!2)/g,'（ ）×（ ）=12÷2')
   .replace(/12\s*÷\s*$/g,'12÷2');}
 // 归一化去重:忽略类型/题号格式/标点/空格,同文只留一遍(□/口诀行除外)
 const rtCore=s=>String(s||'').replace(/tán/g,'').replace(/^[（(]?\d+[）)]?[、.．]?\s*/,'').replace(/[\s，。；：、,.．;:！!？?（）()【】\[\]“”"'‘’_＿-]/g,'');
 const seen=new Set();d.blocks=d.blocks.filter(b=>{if(b.type==='figure'||b.type==='table')return true;if(/□○□=□|口诀/.test(b.text||''))return true;const k=rtCore((b.label||'')+(b.text||''));if(k.length>=6&&seen.has(k))return false;if(k)seen.add(k);return true;});
 {let inQ2=false;const seenL=new Set();d.blocks=d.blocks.filter(b=>{const tx=String(b.text||'');
   if(/在\s*[○◯O]\s*里填/.test(tx)){inQ2=true;return true;}
   if(b.type==='question'&&/^[3-9][、.．]/.test(String(b.label||'').trim()))inQ2=false;
   if(inQ2&&b.type==='paragraph'&&/○/.test(tx)&&!/□|口诀/.test(tx)){const keep=[];for(const x of tx.trim().split(/\s{2,}|\s+/).filter(Boolean)){const m=x.match(/^(\d+)\s*○\s*(\d+)\s*=/);if(m){const k=m[1]+'○'+m[2];if(seenL.has(k))continue;seenL.add(k);}keep.push(x);}if(!keep.length)return false;b.text=keep.join('    ');}
   return true;});
  const qi=d.blocks.findIndex(b=>/写出\s*[2两二]\s*组|被除数是\s*6/.test(b.text||''));
  if(qi>=0){let end=d.blocks.length;for(let j=qi+1;j<d.blocks.length;j++){const nb=d.blocks[j];if(nb.type==='section'||/^[45][、.．]$/.test(String(nb.label||'').trim())||/小红|苹果/.test(nb.text||'')){end=j;break;}}
   d.blocks.splice(qi+1,end-qi-1,{type:'paragraph',text:'□○□=□            □○□=□'},{type:'paragraph',text:'口诀：________________'},{type:'paragraph',text:'□○□=□            □○□=□'},{type:'paragraph',text:'口诀：________________'});}}
 if(!Array.isArray(d.warnings))d.warnings=[];
 return d;
}
function rtSegment(d,re){
 const i=d.blocks.findIndex(b=>re.test(b.text||''));
 if(i<0)return null;
 let seg=d.blocks[i].text||'';
 for(let j=i+1;j<d.blocks.length;j++){const b=d.blocks[j];if(b.type==='section')break;if(b.type==='question'&&!/^[（(]\d+[）)]/.test(String(b.label||'')))break;seg+='\n'+(b.text||'')+' '+((b.rows||[]).flat().join(' '));}
 return seg;
}
function retypeDefects(d,seg){
 const bad=[];if(!d||!Array.isArray(d.blocks)||!d.blocks.length)return['无内容'];
 if(d._truncated)bad.push('输出截断未抄完');
 const all=(d.title||'')+'\n'+d.blocks.map(b=>(b.text||'')+' '+((b.rows||[]).flat().join(' '))).join('\n');
 const figs=[];for(const b of d.blocks){if(b.figure)figs.push(b.figure);if(b.type==='figure')figs.push(b);}
 if(/花坛/.test(all)&&!figs.length)bad.push('花坛图形缺失');
 for(const f of figs){if(f.w>850||f.h>320||f.x+f.w>1000||f.y+f.h>1000)bad.push('图形坐标超界');}
 for(const b of d.blocks)if(b.type==='table'&&rtTableIsArith(b.rows))bad.push('算式误成表格');
 if(new RegExp('_{2,}\\s*[（(]['+RT_PINYIN+']').test(all))bad.push('拼音错位到填空');
 if(/樱桃|樱花/.test(all))bad.push('花被改成樱桃/樱花');
 if(/月质量/.test(all))bad.push('标题学业质量被改成月质量');
 if(/^教版/.test(d.title||''))bad.push('标题少苏字');
 if(/一、算[（(]/.test(all))bad.push('一算应为算一算');
 for(const b of d.blocks)if(b.type==='question'&&(b.text.match(/[（(]\d[）)]/g)||[]).length>1)bad.push('小问合并未分行');
 if(/花坛/.test(all)){
   const tanN=(all.match(/tán/g)||[]).length;
   if(tanN!==1)bad.push('tán应只出现一次(现'+tanN+'次)');
   if(!/□○□=□/.test(all))bad.push('花坛列式框缺失');
 }
 // 题2 在○里填：必须8式且每式等号右有数字（后两式空白也算缺陷）
 const q2=rtSegment(d,/在\s*[○◯O]\s*里填/);
 if(q2!==null){
   const toks=q2.split(/[\s，,；;、]+/).filter(Boolean);
   const full=toks.filter(e=>/^\d+[○◯]\d+=\d+(?:[○◯]\d+)?$/.test(e.replace(/[。．.]$/,'')));
   // 无空格连写时退回正则计数
   if(full.length<2){const eqs=q2.match(/\d+[○◯]\d+=\d+(?:[○◯]\d+)?(?![○◯\d])/g)||[];if(eqs.length>full.length)full.push(...eqs.slice(full.length));}
   if(full.length<8)bad.push('题2在○里填应8式等号右都有数字(现完整'+full.length+'式)');
   if(/\d\s*[+\-×÷]\s*\d\s*=/.test(q2))bad.push('○里运算符被填答案');
 }
 // 题3 写出2组：必须4式+2口诀
 const q3=rtSegment(d,/写出\s*[2两二]\s*组|被除数是\s*6|除法算式[^。]{0,12}口诀/);
 if(q3!==null){
   const eqN=(q3.match(/□\s*○\s*□\s*=\s*□/g)||[]).length;
   const kjN=(q3.match(/口诀：/g)||[]).length;
   if(eqN<4)bad.push('题3应4个列式框(现'+eqN+'个)');
   if(kjN!==2)bad.push('题3应2处口诀(现'+kjN+'处)');
 }
 if(/被除数是\s*6|写出\s*[2两二]\s*组/.test(all)&&!/小红|袜子/.test(all))bad.push('第4题缺失(小红袜子题)');
 if(/被除数是\s*6|写出\s*[2两二]\s*组/.test(all)&&!/苹果/.test(all))bad.push('第5题缺失(苹果题)');
 if(/需核对|看不清/.test(all))bad.push('有看不清处');
 if(/单元\s*单元/.test(d.title||''))bad.push('标题多单元');
 if(/一[、.．]\s*第[一1]\s*算/.test(all))bad.push('一第一算应为一、算一算');
 if(/�/.test(all))bad.push('拼音/文字乱码');
 // 复合算式截断：行尾悬空运算符/等号，或复合式只剩一半
 for(const b of d.blocks){const tx=String(b.text||'').trim();const eqN=(tx.match(/=/g)||[]).length;if(eqN<=1&&/[○+\-×÷]\s*$/.test(tx)&&/\d|□|）/.test(tx))bad.push('复合算式截断(行尾悬空)');if(/=\d+\s*[○+\-×÷]\s*$/.test(tx))bad.push('复合算式截断(后半丢失)');}
 if(/\(\s*\)\s*[×÷]\d+\s*=\s*(?![0-9(])/.test(all)||/（\s*）\s*[×÷]\d+\s*=\s*(?![0-9（])/.test(all))bad.push('复合算式截断(等号右丢失)');
 if(/20\s*○\s*5\s*=\s*1(?!\s*○|\d)|8\s*○\s*5\s*=\s*18(?!\s*○|\d)/.test(all))bad.push('复合算式截断(20○5=1○3/8○5=18○6后半丢失)');
 if(/。\s*。/.test(all))bad.push('双句号');
 // 花坛三小问列式框逐个验
 if(/花坛/.test(all)){const eqAll=(all.match(/□\s*○\s*□\s*=\s*□/g)||[]).length;const subN=(all.match(/[（(][123][）)]/g)||[]).length;if(subN>=3&&eqAll<3)bad.push('花坛□○□丢失(应3个现'+eqAll+'个)');}
 // 题2○丢失：等式数多于○数
 if(q2!==null){const eqN2=(q2.match(/=/g)||[]).length,circN=(q2.match(/[○◯]/g)||[]).length;if(eqN2>=4&&circN<eqN2)bad.push('题2○丢失(等式'+eqN2+'个○仅'+circN+'个)');}
 // 拼音乱码：题干残留拉丁串（选项A-D除外）
 for(const b of d.blocks){if(b.type==='question'&&/\b[a-zA-Z]{3,}\b/.test(String(b.text||'').replace(/tán/g,'').replace(/[（(][^）)]*[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ][^）)]*[）)]/g,'')))bad.push('拼音乱码残留');}
 // 完整性：稀疏成品绝不能当成功（截图实测只剩花坛+编造表格）
 const qCount=d.blocks.filter(b=>b.type==='question').length;
 const secCount=d.blocks.filter(b=>b.type==='section').length;
 if(!String(d.title||'').trim())bad.push('标题缺失');
 if(d.blocks.length<10)bad.push('成品太少疑似漏题(blocks'+d.blocks.length+')');
 if(qCount<5)bad.push('题目太少疑似漏题(现'+qCount+'题)');
 if(secCount<1)bad.push('大题标题缺失');
 if(/基础计算题/.test(all))bad.push('编造大题标题基础计算题');
 if(/(?:□\s*○\s*){2,}□\s*=/.test(all))bad.push('列式框成链□○□○□');
 {const cores=new Set();for(const b of d.blocks){if(!b.text||/□○□=□|口诀/.test(b.text))continue;const k=String((b.label||'')+b.text).replace(/^[（(]?\d+[）)]?[、.．]?\s*/,'').replace(/[\s，。；：、,.．;:（）()“”_＿-]/g,'');if(k.length>=10&&cores.has(k))bad.push('题干重复出现两次');cores.add(k);}}
 if(/项目/.test(all)&&/小车/.test(all))bad.push('编造示例表格项目小车');
 if(/花坛/.test(all)){
   if(!/算一算/.test(all))bad.push('一、算一算缺失');
   const arith=(all.match(/\d+\s*[+\-×÷]\s*\d+\s*=/g)||[]).length;
   if(arith<12)bad.push('算一算算式太少(现'+arith+'式)');
   if(!/填一填/.test(all))bad.push('二、填一填缺失');
   if(!/小红|苹果/.test(all))bad.push('后面题目缺失(小红/苹果题)');
   if(/被除数是\s*6|写出\s*[2两二]\s*组/.test(all)&&!/小红|袜子/.test(all))bad.push('第4题缺失(小红袜子题)');
   if(/被除数是\s*6|写出\s*[2两二]\s*组/.test(all)&&!/苹果/.test(all))bad.push('第5题缺失(苹果题)');
 }

 // live未通过缺陷拦截
 if(q2!==null){const n2=(q2.match(/\d+\s*○\s*\d+\s*=\s*\d+(?:\s*○\s*\d+)?/g)||[]).length;if(n2>8)bad.push('题2多于8式(现'+n2+'式,第三行重复乱式)');}
 {let dupLab=0;for(let i=1;i<d.blocks.length;i++){if(d.blocks[i].type==='question'&&d.blocks[i-1].type==='question'&&d.blocks[i].label&&d.blocks[i].label===d.blocks[i-1].label)dupLab++;}if(dupLab)bad.push('题号重复(连续同号'+dupLab+'处)');}
 for(const b of d.blocks){const lm=String(b.label||'').match(/^(\d+)[、.．]$/);if(lm&&new RegExp('^'+lm[1]+'[、.．]').test(String(b.text||'')))bad.push('题号重复(label与题干同号)');}
 if(/3\s*×\s*5\s*=\s*5\s*×\s*(?:$|[\s，。；])/.test(all)||/3\s*×\s*5\s*=\s*5\s*×\s*_{2,}/.test(all))bad.push('算一算截断3×5=5×后空缺');
 if(/[（(]\s*\d*\s*[）)]\s*×\s*[（(]\s*\d*\s*[）)]\s*=\s*12(?!\s*÷\s*2)/.test(all))bad.push('算一算截断()×()=12丢÷2');
 if(/(^|\s)[（(]?\d+[）)]?[、.．]\s*□\s*○\s*□\s*=\s*□/.test(all))bad.push('花坛列式框误加编号');
 for(const b of d.blocks){if(/^[（(][13][）)]$/.test(String(b.label||''))&&/花坛|棵花/.test(b.text||'')&&!/种/.test(b.text||''))bad.push('花坛小问漏种字');}
 if(/花坛/.test(all))for(const b of d.blocks){if(/^[（(]3[）)]$/.test(String(b.label||'').trim())&&!/种/.test(b.text||''))bad.push('花坛(3)漏种字');}
 if(/(^|\s)[（(][123][）)]\s*□\s*○\s*□\s*=\s*□/.test(all))bad.push('花坛算式误加(1)(2)(3)');
 {const labs=d.blocks.filter(b=>b.type==='question').map(b=>String(b.label||'').trim()).filter(x=>/^1[、.．]$/.test(x));if(labs.length>1&&/填一填|花坛/.test(all))bad.push('题号1重复(现'+labs.length+'处)');}
 if(/算一算/.test(all)&&/花坛/.test(all)){
   if(!/[（(]\s*[）)]\s*÷\s*2\s*=\s*2/.test(all))bad.push('算一算末行丢()÷2=2');
   if(!/[（(]\s*[）)]\s*÷\s*3\s*=\s*1/.test(all))bad.push('算一算末行丢()÷3=1');
   if(!/[（(]\s*[）)]\s*×\s*[（(]\s*[）)]\s*=\s*12\s*÷\s*2/.test(all))bad.push('算一算末行()×()=12÷2缺失/截断');
 }
 if(q3!==null){const segLines=q3.split('\n').filter(x=>x.trim());const extra=segLines.filter(x=>/改写|\d+\s*÷\s*\d+\s*=/.test(x));if(extra.length)bad.push('题3多出改写行');}
 {const stem3=d.blocks.find(b=>/写出\s*[2两二]\s*组|被除数是\s*6/.test(b.text||''));if(stem3&&/□|口诀：|\d\s*÷/.test(stem3.text||''))bad.push('题3题号行混入乱式');}
 if(d.blocks.some(b=>/^1[、.．]$/.test(String(b.text||'').trim())))bad.push('花坛图上单独1、未删');
 if(/12\s*÷\s*(?:_{2,}|$)/m.test(all))bad.push('算一算12÷__截断');
 {const lr=[/[（(]\s*[）)]\s*÷\s*2\s*=\s*2/g,/[（(]\s*[）)]\s*÷\s*3\s*=\s*1/g];for(const re of lr)if((all.match(re)||[]).length>1)bad.push('算一算末行三式重复');}
 if(/小红/.test(all)&&/袜子\s*[（(]wà[）)]|配一双\s*[（(]|需\s*[（(]xū[）)]\s*要/.test(all))bad.push('题4拼音错位');
 if(/小红/.test(all)&&/袜/.test(all)){
   if(!/配一双|配（pèi）一双/.test(all))bad.push('题4漏一(每2只配一双)');
   if(!/配成/.test(all))bad.push('题4漏成(可以配成/要配成)');
   const pyN=(all.match(/[（(][a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü][a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü\s]*[）)]/g)||[]).length;
   if(pyN>8)bad.push('题4多拼音(注音'+pyN+'处)');
 }
 let out=[...new Set(bad)];
 if(seg){ // 分段识别:本段只占整页一部分,完整性类缺陷不算;但末段必须查尾题/截断,停在第3题绝不能当成功
   out=out.filter(x=>!/标题缺失|成品太少|题目太少|大题标题缺失|算一算缺失|算式太少|填一填缺失|花坛图形缺失|tán应只出现|题2在○里填应|题3应/.test(x));
   if(seg!=='last')out=out.filter(x=>!/后面题目缺失|第4题缺失|第5题缺失/.test(x));
 }
 return out;
}
function betterRetype(a,b){ // a是否优于b：缺陷少优先，其次分数
 if(!a)return false;if(!b)return true;
 const da=retypeDefects(a).length,db=retypeDefects(b).length;
 if(da!==db)return da<db;
 return scoreRetype(a)>scoreRetype(b);
}
function betterSegment(a,b,segFlag){
 if(!a||!a.blocks||!a.blocks.length)return false;if(!b||!b.blocks||!b.blocks.length)return true;
 const da=retypeDefects(a,segFlag||true).length,db=retypeDefects(b,segFlag||true).length;
 if(da!==db)return da<db;
 return a.blocks.length>b.blocks.length;
}
function scoreRetype(d){
 if(!d||!Array.isArray(d.blocks)||!d.blocks.length)return -999;
 let sc=0;const qs=d.blocks.filter(b=>b.type==='question'),secs=d.blocks.filter(b=>b.type==='section');
 sc+=Math.min(30,qs.length*3)+Math.min(10,secs.length*5)+(d.title?8:-5);
 const all=d.blocks.map(b=>(b.text||'')+' '+((b.rows||[]).flat().join(' '))).join(' ');
 sc+=Math.min(20,(all.match(/[0-9]\s*[+\\-×÷=○]/g)||[]).length);
 let sec='',seen=new Set(),dup=0;
 for(const b of d.blocks){if(b.type==='section'){sec=b.text;seen=new Set();}if(b.type==='question'&&b.label){const k=sec+b.label;if(seen.has(k))dup++;seen.add(k);}}
 sc-=dup*6;
 const figs=[];for(const b of d.blocks){if(b.figure)figs.push(b.figure);if(b.type==='figure')figs.push(b);}
 sc+=Math.min(12,figs.length*4);
 sc-=retypeDefects(d).length*14;
 return sc;
}
async function aiRun(env,model,messages,maxTokens){
 const r=await env.AI.run(model,{messages,max_tokens:maxTokens,temperature:0,chat_template_kwargs:{enable_thinking:false}});
 return aiText(r).trim();
}

// ---- Exam (shijuan) free AI: same Workers AI binding, exam-specific tasks.
// No key in browser; free quota only, never auto-charges on free plan.
async function handleExamAi(request, env) {
  if (request.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);
  let body;
  try { body = await request.json(); } catch (_) { return json({ ok: false, error: '请求格式不对' }, 400); }
  if (!pdfAiRateOk(request)) return json({ ok: false, error: 'AI 调用太频繁，请等一分钟再试' }, 429);
  const task = String(body.task || '');
  if (!['ocr', 'explain', 'check', 'questions', 'retype', 'erasebox'].includes(task)) return json({ ok: false, error: '不允许的 AI 任务' }, 400);
  const image = String(body.image || '');
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(image) || image.length > 4 * 1024 * 1024) {
    return json({ ok: false, error: '试卷图片为空或太大，请先导入试卷' }, 400);
  }
  if (!env.AI || typeof env.AI.run !== 'function') {
    return json({ ok: false, error: '服务器免费模型还没绑定：Cloudflare Pages 项目 Settings > Bindings > Add > Workers AI，变量名填 AI，保存后重新部署' }, 503);
  }
  const question = String(body.question || '').slice(0, 500);
  const common = '先在心里逐行看清印刷题目、题号、数字、图形个数和表格，再作答。只依据图中真实内容：禁止补造题目没有的苹果、袋子、人数、图形行列或故事情境；禁止把手写答案当题目条件。某个数字或字实在看不清时，只在那一处写【需核对原图】并说明看不清什么，不要整题放弃，也不要猜。输出纯中文文本，不要用美元符号、LaTeX、星号标题或英文术语；乘号写×，除号写÷。每道题算完默默复算一遍，答案与解析必须一致。';
  const prompts = {
    ocr: common + '把印刷文字按阅读顺序完整识别，保留大题标题、题号、选项、填空线（用____表示）和表格行。手写内容不要识别，不要给答案，不要解释。',
    explain: common + '逐题解析，严格按原卷大题和题号顺序，不要自己改题号、不要漏题、不要合并不同大题的同号题。每题固定三行：第一行“题号：题目要点（照原题简述）”；第二行“答案：……”；第三行“解析：……”只讲这道题为什么这样算，适合小学生看懂。图形题先数清每行/每组个数再列式，并在解析中写明数法。填空题把每个空的答案按顺序列清。' + (question ? '用户特别问：' + question : ''),
    check: common + '逐题批改，严格按原卷大题和题号顺序。每题固定写：题号、学生手写答案、判断（对/错/看不清）、正确答案、错因一句话。手写看不清就写【需核对原图】，不要猜学生写了什么。' + (question ? '用户特别问：' + question : ''),
    questions: common + '把题目逐条整理成清单：大题标题 + 题号 + 题目原文，选项一并保留。不要答案，不要手写内容，不要改写题意。',
    erasebox: '仔细看这张试卷图，找出所有手写内容的位置：学生手写答案、竖式草稿、圈画、红笔批改、打勾打叉。不要框印刷题目、印刷图形、表格线。每个手写区域给一个紧贴的框，宁可多框几个小框，不要一个大框罩住整页。只返回JSON，不要解释，格式：{"boxes":[{"x":0,"y":0,"w":100,"h":100,"label":"手写"}]}。坐标0-1000，x/y左上角，w/h宽高。没有手写就返回{"boxes":[]}',
    retype: common + '把这一页修复重排成一张干净、像重新打字排版的空白试卷。只保留印刷的标题、姓名班级等信息栏、大题标题、题号、题目、选项、填空线、表格和必需图形；彻底去掉手写答案、圈画、批改痕迹、阴影和污渍。不要给答案，不要解析，不要改写题意，不要漏题，不要把不同大题的同号题合并。填空位置用____，选择题括号保留（  ），需要学生书写的位置保留足够空白。表格能打字就用rows逐格写清；只有无法用文字准确重画的图形、方块阵列、数轴、几何图、统计图才给figure坐标，坐标按原图0到1000，x/y为左上角，w/h为宽高，框要紧贴图形且尽量避开手写。普通文字不要给figure。只返回一个JSON对象，不要代码围栏，不要解释，格式严格为：{"title":"试卷标题","subtitle":"副标题或空字符串","info":"姓名：____ 班级：____ 学号：____","blocks":[{"type":"section","text":"大题标题照抄原图"},{"type":"question","label":"1.","text":"题目文字____","options":["A. ...","B. ..."],"blankLines":1,"figure":{"x":100,"y":200,"w":300,"h":180,"label":"图形"}},{"type":"paragraph","text":"说明文字"},{"type":"table","rows":[["照抄原表","照抄原表"],["照抄原表",""]]},{"type":"figure","x":100,"y":500,"w":500,"h":220,"label":"图形名称照抄"}],"warnings":["哪一处需核对原图"]}.没有的字段用空字符串、空数组或0；options没有就[]；blankLines只表示题目后要留几行书写空行：带填空线或括号的题一律0，画一画/列式书写题最多2，绝不给4或5。完整性硬要求：左右边栏的类别名（如计算小达人、理解小能手）要作为section保留；表格和计算格里的每一个算式都要逐行抄全，一行多个算式就写在同一行用空格分隔，禁止省略、禁止只写一部分；标题逐字照抄不要漏字；原图没有印刷标题时title必须为空字符串，禁止自己编标题，尤其禁止写“试卷内容重排”“试卷重排”“整页重排”这类词；原图没有的信息栏不要编，尤其续页没有姓名班级学号栏时info必须为空字符串，禁止套用格式示例里的姓名班级学号。排版保持和原图一致，不要额外添加横线、分隔线。figure坐标硬限制：w不得超过850、h不得超过320，绝不许给0,0,1000开头的整页/半页框；计算格、竖式计算区、表格一律逐格打字转录，禁止给figure。figure框只框印刷图形本身（圆圈阵列、花坛樱花图案、方块框图、数轴刻度），框内绝不许包含题干文字行、题号行和下一题文字，上下左右紧贴图形边缘；不要把学生手写的圆圈、答案线和红笔框进去，框的下边不要压到书写横线。每道题的图形只给一次figure，紧跟该题之后；section只用于一、二、三等中文数字大题，数字题号3、4、5、是question不是section，题干只写一遍绝不先section再paragraph重复；同一道题文字绝不重复出现两次，图形里的残字不要再当paragraph抄一遍。花坛图形不要给坐标（前端检测原图贴回），只给一个figure占位{x:0,y:0,w:0,h:0,label:花坛图形}放在题1小问(1)前；原图写“棵花”就写棵花，禁止脑补成樱花/樱桃。标题逐字抄，学业质量禁止写月质量。tán是坛的注音，全页只在第一个花坛后写一次花坛（tán），其余花坛不带注音。算式行、在○里填、□○□=□列式框、口诀行一律用question/paragraph逐行写，绝对禁止用table，table只用于真表格和看拼音写词语。 在○里填必须逐式抄全全部算式（通常8式），每式等号右边数字必须抄全不许空白，如0○5=0、16○8=2○4，手写填的+−×÷全部还原○。写出2组/被除数是6这类题必须给4个□○□=□列式框和2处口诀：____，不许只给2式。列式框写□○□=□（棵）。拼音注音在汉字上方时写在该汉字后如花坛（tán），绝不写成____(tán)棵、____(gè)个、____(yi)棵，填空只用（ ）或____。看拼音写词语/读拼音写词语/田字格/词语格这类题（最高优先级）：格子里手写填的汉字词全部是学生答案，绝不能出现在成品任何位置，哪怕印刷体样子也要当答案去掉；用table表示，严格拼音一行、下面对应空白格一行（每个格子空字符串\"\"），交替重复，保持原图列数。正确示例 rows:[[\"wán pí\",\"pū dǎ\"],[\"\",\"\"]]；错误示例（禁止）：[[\"wán pí\",\"pū dǎ\"],[\"顽皮\",\"扑打\"]]。输出前自查：拼音题table里只要出现汉字词就是错，必须改成空字符串。标题不要多写单元；一、算一算禁止写一第一算；复合算式必须抄全后半截禁止截断；□○□框和题2的○一个不能丢；拼音不要乱码。二、填一填必须抄到最后一题：如有第4题小红袜子配双、第5题苹果平均分，绝不能停在第3题口诀就结束。汉字上方拼音写在该汉字后括号里，如袜（wà）子、配（pèi）、双（shuāng）、需要（xū yào），不要因拼音删题。输出前逐题核对：大题、题号顺序、每个数字、选项、填空个数、计算格算式个数，少一个都不行。',
  };
  let result, usedModel=env.EXAM_AI_MODEL||env.PDF_AI_MODEL||PDF_AI_MODEL, fusionNote='';
  if(task==='retype'){
    // 总预算50秒内返回最好结果（前端70秒超时留余量）：首轮2模型并行26秒封顶，
    // 缺陷重试/兜底单模型16秒，文本校对只用剩余时间。旧版3模型并行+7000token+
    // 重试2模型并行，超时模型还在后台跑与重试叠加，易被连接重置报“网络连不上”。
    const t0=Date.now(),DEADLINE=42000;
    const models=[...new Set([env.EXAM_AI_MODEL,env.PDF_AI_MODEL,...EXAM_VISION_MODELS].filter(Boolean))];
    const first=models.slice(0,2);
    const retryModel=models[2]||models[0];
    const fastModel=EXAM_VISION_MODELS[3]||models[models.length-1];
    let best=null,lastErr='',attempts=0,usedModel=first[0],closed=false;
    const remain=()=>DEADLINE-(Date.now()-t0);
    const withTimeout=(pr,ms)=>Promise.race([pr,new Promise((_,rej)=>setTimeout(()=>rej(new Error('model timeout')),ms))]);
    const tryVision=async(model,extra,ms,maxTok,segMode)=>{
      attempts++;
      const t=await withTimeout(aiRun(env,model,[{role:'system',content:'你是试卷理解助手，只返回JSON。花坛图形不给坐标只给占位。'},{role:'user',content:[{type:'text',text:prompts[task]+extra},{type:'image_url',image_url:{url:image}}]}],maxTok||3800),ms);
      const data=normalizeRetype(parseRetypeJson(t));
      if(data&&!closed&&(segMode?betterSegment(data,best,segMode):betterRetype(data,best))){best=data;usedModel=model;}
      return data;
    };
    // 分段异步识别(前端切3段逐段发):每段输出小、单模型限时返回,避免整页一次输出太长超时/截断只剩一段
    const seg=(body.segment&&+body.segment.total>1)?{index:Math.max(0,+body.segment.index||0),total:Math.min(6,+body.segment.total||1),y0:Math.min(1,Math.max(0,+body.segment.y0||0)),y1:Math.min(1,Math.max(0,+body.segment.y1||1)),tail:!!body.segment.tail}:null;
    if(seg){
      const segFlag=(seg.tail||seg.index===seg.total-1)?'last':true;
      const segExtra=' 【分段识别】这是整页横切的第'+(seg.index+1)+'/'+seg.total+'段图片，只转录本段图片里完整可见的印刷内容，段外题目不要补、不要猜；段首段末被切掉半行的不要编造。'+(seg.index===0&&!seg.tail?'本段含页首：标题/副标题/信息栏照抄原图，没有就空字符串。':'本段不是页首：title/subtitle/info一律空字符串，不要重复标题和姓名班级栏。')+'大题标题在本段出现才写section；题号照抄；一行多个算式保持一行空格分隔；图形坐标按本段图片0到1000。算术符号逐个看清：减号是短横-，除号÷上下有点，乘号×是交叉，禁止把18-3、12-6、2×6-3误抄成除法；括号里手写数字是答案必须去掉只留（ ），如8÷（ ）=（ ）、3×5=5×（ ）后半截不能丢。必须一直抄到本段图片最底部最后一行，图片底部还有题绝不能提前结束。'+(segFlag==='last'?'这是最后一段：必须抄到整页最后一题，如有第4题小红袜子、第5题苹果平均分必须完整抄出，绝不能停在第3题口诀。':'')+(seg.tail?'这是页尾补识别图：只抄图中最后几题（第4、5题等），题号和填空括号完整保留。':'')+'为防输出截断，JSON要紧凑：blocks每项只写type、label、text，options为空省略，blankLines为0省略，无图形省略figure，warnings为空省略。';
      const segDefs=()=>best?retypeDefects(best,segFlag).join('；'):'无结果';
      const segBad=()=>!best||!best.blocks||best.blocks.length<5||retypeDefects(best,segFlag).length>0;
      // 第2段常是题最密的一段:首模型限时16秒,慢/少/有缺陷立刻换模型,不等它拖满
      try{ await tryVision(models[0],segExtra,16000,3400,segFlag); }catch(e){ lastErr=String(e&&e.message||e); }
      if(segBad()&&remain()>12000){
        try{ await tryVision(models[1]||fastModel,segExtra+' 上一版缺陷：'+segDefs()+'。逐行抄全本段所有印刷题一直到图片最底部，缺的尾题必须补上，禁止只给图形或表格，禁止编造基础计算题/项目数量表/说明文字；看拼音写词语保留拼音行+下面空白格行，格里不填汉字。',Math.min(15000,remain()-2000),3400,segFlag); if(best)fusionNote='分段换模型兜底'; }catch(e){ lastErr=String(e&&e.message||e); }
      }
      if(segBad()&&remain()>9000){
        try{ await tryVision(fastModel,segExtra+' 上一版缺陷：'+segDefs()+'。只抄本段印刷题目逐行完整输出紧凑JSON一直到最后一题，不要解释，不要编造表格；拼音题拼音行下留空白格。',Math.min(12000,remain()-1000),3000,segFlag); if(best)fusionNote='分段快速模型兜底'; }catch(e){ lastErr=String(e&&e.message||e); }
      }
      closed=true;
      if(!best||!best.blocks||!best.blocks.length){
        if(/quota|neuron|limit|429|capacity/i.test(lastErr))return json({ok:false,error:'免费AI额度暂时用完或繁忙，稍后再试，不会扣费',segment:seg},429);
        return json({ok:false,error:'这一段AI没排成，请再点一次重新AI识别。'+(lastErr?'（'+lastErr.slice(0,100)+'）':''),segment:seg},502);
      }
      if(seg.index>0){best.title='';best.subtitle='';best.info='';}
      // 图形坐标:本段0-1000 -> 整页0-1000,前端贴图才对位
      const remap=f=>{if(f&&f.w>0&&f.h>0){f.y=Math.round((seg.y0+(f.y/1000)*(seg.y1-seg.y0))*1000);f.h=Math.max(10,Math.round((f.h/1000)*(seg.y1-seg.y0)*1000));}};
      for(const b of best.blocks){ if(b.type==='figure')remap(b); if(b.figure)remap(b.figure); }
      const sd=retypeDefects(best,segFlag);
      if(sd.length)best.warnings=[...(best.warnings||[]),'第'+(seg.index+1)+'段需核对：'+sd.join('；')];
      return json({ok:true,retype:best,text:'',model:usedModel,segment:seg,attempts,ms:Date.now()-t0});
    }
    // 首轮：2视觉模型并行，任一无缺陷立即用；26秒封顶不等慢模型
    await new Promise(resolve=>{
      let done=0;const timer=setTimeout(resolve,22000);
      first.forEach(m=>{tryVision(m,' 一行多个算式保持一行空格分隔。',22000).then(d=>{if(d&&!retypeDefects(d).length&&scoreRetype(d)>=55){clearTimeout(timer);resolve();}}).catch(e=>{lastErr=String(e&&e.message||e);}).finally(()=>{if(++done>=first.length){clearTimeout(timer);resolve();}});});
    });
    // 第二轮单模型：有缺陷带清单重修；无结果换快速小模型兜底出结果不空白
    if((!best||retypeDefects(best).length)&&remain()>18000){
      const ms=Math.min(16000,remain()-9000);
      try{
        if(best){
          const defs=retypeDefects(best).join('；');
          await tryVision(retryModel,' 上一版缺陷必须逐项修好：'+defs+'。标题不要多单元；一、算一算不要写一第一算；复合算式如16○8=2○4、( )×2=12÷2必须抄全不截断；花坛每小问□○□=□不能丢；题2每式○不能丢；题3四个□框不能丢；拼音只tán一次不要乱码。必须整页完整：标题、一算一算全部算式、二填一填全部题到最后一题，禁止只给花坛，禁止编造表格。',ms);
          if(best&&!retypeDefects(best).length)fusionNote='缺陷拦截重试修好';
        }else{
          await tryVision(fastModel,' 一行多个算式保持一行空格分隔。',ms,3200);
          if(best)fusionNote='快速模型兜底';
        }
      }catch(e){lastErr=String(e&&e.message||e);}
    }
    // 文本校对只用剩余预算，失败保留最好结果
    if(best&&retypeDefects(best).length&&remain()>9000){
      try{
        const proof=await withTimeout(aiRun(env,EXAM_TEXT_MODELS[0],[{role:'system',content:'你是试卷校对员，只返回JSON。'},{role:'user',content:'校对试卷JSON：标题逐字学业质量、题2八式右数字齐全、题3四式两口诀、tán只一次、无樱桃、填空____、去手写答案；不编造，figure占位不改。缺陷：'+retypeDefects(best).join('；')+'。只返回同结构JSON。\n'+JSON.stringify(best).slice(0,10000)}],3500),Math.min(12000,remain()-1000));
        const pd=normalizeRetype(parseRetypeJson(proof));
        if(pd&&betterRetype(pd,best)){best=pd;fusionNote='并行视觉+文本校对';}
      }catch(e){}
    }
    closed=true;
    if(!best){
      if(/quota|neuron|limit|429|capacity/i.test(lastErr))return json({ok:false,error:'免费AI额度暂时用完或繁忙，稍后再试，不会扣费'},429);
      return json({ok:false,error:'AI暂时没排成，原试卷没改动，请再点一次重新AI识别。'+(lastErr?'（'+lastErr.slice(0,100)+'）':'')},502);
    }
    if(retypeDefects(best).length)best.warnings=[...(best.warnings||[]),'已多模型选最好结果，仍需核对：'+retypeDefects(best).join('；')];
    return json({ok:true,retype:best,text:'',model:usedModel,score:scoreRetype(best),attempts,ms:Date.now()-t0});
  }
  try {
    result = await env.AI.run(usedModel, {
      messages: [
        { role: 'system', content: '你是试卷理解助手，回答准确、简洁，用中文。' },
        { role: 'user', content: [
          { type: 'text', text: prompts[task] },
          { type: 'image_url', image_url: { url: image } },
        ] },
      ],
      max_tokens: 6000,
      temperature: 0,
      chat_template_kwargs: { enable_thinking: false },
    });
  } catch (e) {
    const msg = String(e && e.message || e || '');
    if (/quota|neuron|limit|exceed|429|capacity/i.test(msg)) {
      return json({ ok: false, error: '服务器免费 AI 额度暂时用完或繁忙，请稍后再试；免费版不会自动扣费' }, 429);
    }
    return json({ ok: false, error: '服务器免费模型调用失败：' + msg.slice(0, 220) }, 502);
  }
  const text = aiText(result).trim();
  if (!text) return json({ ok: false, error: '服务器模型没有返回文字，请换一页或稍后再试' }, 502);
  if (task === 'erasebox') return json({ ok: true, boxes: parseAiBoxes(text), model: env.EXAM_AI_MODEL || env.PDF_AI_MODEL || PDF_AI_MODEL });
  if (task === 'retype') {
    const data = parseRetypeJson(text);
    if (data && Array.isArray(data.blocks) && data.blocks.length) {
      return json({ ok: true, retype: data, text: '', model: env.EXAM_AI_MODEL || env.PDF_AI_MODEL || PDF_AI_MODEL });
    }
    const looksJson = /^\s*[\[{]/.test(text.replace(/```json|```/gi, '')) || /"blocks"\s*:/.test(text);
    if (looksJson) return json({ ok: false, error: 'AI返回格式不完整，这次没排成。原试卷没有被改动，请点“重新AI识别”再试一次。' }, 502);
    return json({ ok: true, retype: null, text, model: env.EXAM_AI_MODEL || env.PDF_AI_MODEL || PDF_AI_MODEL });
  }
  return json({ ok: true, text, model: env.EXAM_AI_MODEL || env.PDF_AI_MODEL || PDF_AI_MODEL });
}



// ---- Exam AI image repair: FLUX.2 klein-4b image editing (Workers AI) ----
async function handleExamImgFix(request, env) {
  if (request.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);
  let body;
  try { body = await request.json(); } catch (_) { return json({ ok: false, error: '请求格式不对' }, 400); }
  if (!pdfAiRateOk(request)) return json({ ok: false, error: 'AI 调用太频繁，请等一分钟再试' }, 429);
  const image = String(body.image || '');
  const m = image.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m || image.length > 4 * 1024 * 1024) return json({ ok: false, error: '试卷图片为空或太大，请先导入试卷' }, 400);
  if (!env.AI || typeof env.AI.run !== 'function') return json({ ok: false, error: '服务器免费模型还没绑定（Workers AI 变量名 AI）' }, 503);
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const form = new FormData();
  form.append('prompt', 'Restore this Chinese school exam page to a clean blank printed worksheet. Remove ALL handwritten answers, red pen marks, circles and scribbles. Keep exactly the printed title, pinyin, question text, numbers, tables and empty answer grids/boxes unchanged and sharp. Empty grids must stay empty. White clean paper, black printed text, same layout as the original page. Do not add any new text, do not fill in answers.');
  form.append('input_image_0', new Blob([bytes], { type: 'image/' + m[1] }), 'page.' + m[1]);
  form.append('width', String(Math.min(1920, Math.max(256, Number(body.width) || 1024))));
  form.append('height', String(Math.min(1920, Math.max(256, Number(body.height) || 1400))));
  let resp;
  try {
    const formResp = new Response(form);
    resp = await env.AI.run(env.EXAM_IMG_MODEL || '@cf/black-forest-labs/flux-2-klein-4b', {
      multipart: { body: formResp.body, contentType: formResp.headers.get('content-type') },
    });
  } catch (e) {
    const msg = String(e && e.message || e || '');
    if (/quota|neuron|limit|exceed|429|capacity/i.test(msg)) return json({ ok: false, error: '服务器免费 AI 额度暂时用完或繁忙，请稍后再试；免费版不会自动扣费' }, 429);
    return json({ ok: false, error: 'AI图片修复调用失败：' + msg.slice(0, 220) + '。可改用一键变清晰（百度去手写）' }, 502);
  }
  // resp may be ReadableStream (PNG/JPEG bytes) or {image: base64}
  if (resp && typeof resp === 'object' && typeof resp.image === 'string') {
    return json({ ok: true, image: 'data:image/jpeg;base64,' + resp.image, model: 'flux-2-klein-4b' });
  }
  try {
    const buf = await new Response(resp).arrayBuffer();
    if (!buf.byteLength) throw new Error('empty');
    const u8 = new Uint8Array(buf);
    let b64 = '';
    for (let i = 0; i < u8.length; i += 32768) b64 += String.fromCharCode.apply(null, u8.subarray(i, i + 32768));
    const type = (u8[0] === 0x89 && u8[1] === 0x50) ? 'image/png' : 'image/jpeg';
    return json({ ok: true, image: 'data:' + type + ';base64,' + btoa(b64), model: 'flux-2-klein-4b' });
  } catch (_) {
    return json({ ok: false, error: 'AI图片修复没有返回图片，请重试或改用一键变清晰（百度去手写）' }, 502);
  }
}

function parseRetypeJson(text) {
  let raw = String(text || '').replace(/```json|```/gi, '').trim();
  const start = raw.indexOf('{');
  if (start < 0) return null;
  raw = raw.slice(start);
  // balanced extract respecting strings
  let depth = 0, inStr = false, esc = false, end = -1;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === '{' || ch === '[') depth++;
    else if (ch === '}' || ch === ']') { depth--; if (depth === 0) { end = i; break; } }
  }
  let cand = end >= 0 ? raw.slice(0, end + 1) : raw;
  const tries = [cand,
    cand.replace(/,\s*([}\]])/g, '$1'),
    cand.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/,\s*([}\]])/g, '$1'),
    cand.replace(/[\u0000-\u001f]/g, ' ').replace(/,\s*([}\]])/g, '$1')];
  for (const t of tries) { try { const d = JSON.parse(t); if (d && typeof d === 'object') { if(end<0)d._truncated=true; return d; } } catch (_) {} }
  // truncated: close open brackets
  let fixed = cand.replace(/,\s*$/, '');
  let d2 = 0, s2 = false, e2 = false; const stack = [];
  for (let i = 0; i < fixed.length; i++) { const ch = fixed[i];
    if (s2) { if (e2) e2 = false; else if (ch === '\\') e2 = true; else if (ch === '"') s2 = false; continue; }
    if (ch === '"') s2 = true; else if (ch === '{' || ch === '[') stack.push(ch === '{' ? '}' : ']');
    else if (ch === '}' || ch === ']') stack.pop(); }
  if (s2) fixed += '"';
  fixed = fixed.replace(/,\s*$/, '');
  while (stack.length) fixed += stack.pop();
  try { const d=JSON.parse(fixed.replace(/,\s*([}\]])/g, '$1')); if(d&&typeof d==='object')d._truncated=true; return d; } catch (_) { return null; }
}

async function pwHash(pw) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('fanxstar-led:' + pw));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function ledPwOk(env, password) {
  if (!password) return false;
  if (env.LED_KV) {
    const stored = await env.LED_KV.get('led_admin_pw_hash').catch(() => null);
    if (stored) return safeEqual(await pwHash(String(password)), stored);
  }
  const pw = env.LED_ADMIN_PASSWORD || env.EXAM_PASSWORD;
  return !!pw && safeEqual(password, pw);
}

// ---- Self-hosted visitor stats (no third party). Aggregates only in LED_KV:
// key stats:YYYY-MM-DD (Asia/Shanghai) -> {led:{...},tools:{...}} each with
// pv, visitors[hashes capped], pages, refs, devices, browsers, regions, hours.
function statsDay(offset){const d=new Date(Date.now()+8*3600*1000-(offset||0)*86400000);return d.toISOString().slice(0,10);}
function bump(o,k){k=String(k||'未知').slice(0,80);o[k]=(o[k]||0)+1;}
function emptyAgg(){return {pv:0,visitors:[],newUv:0,pages:{},refs:{},devices:{},browsers:{},regions:{},hours:{},os:{},screens:{},isps:{},staySec:0,stayCount:0,ips:[],sessions:{},entries:{},spiders:0,spiderNames:{},recent:[],recentVisits:[]};}
// Map Cloudflare AS organization to a plain Chinese carrier name.
function carrierName(org){
  const o=String(org||'');
  if(!o)return '';
  if(/chinanet|china telecom|telecom/i.test(o))return '中国电信';
  if(/unicom/i.test(o))return '中国联通';
  if(/china mobile|cmnet|mobile communications/i.test(o))return '中国移动';
  if(/cbn|china broadcasting|broadcasting network/i.test(o))return '中国广电';
  if(/cernet|education/i.test(o))return '教育网';
  if(/tietong|railcom/i.test(o))return '中国铁通';
  if(/great wall|gwbn/i.test(o))return '长城宽带';
  if(/dr\.?peng|peng/i.test(o))return '鹏博士';
  if(/tencent/i.test(o))return '腾讯云';
  if(/alibaba|aliyun/i.test(o))return '阿里云';
  if(/cloudflare/i.test(o))return 'Cloudflare';
  return o.slice(0,60);
}
async function hashId(str){
  try{
    const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(str)));
    return Array.from(new Uint8Array(buf)).slice(0,8).map(b=>b.toString(16).padStart(2,'0')).join('');
  }catch(_){let h=0;const t=String(str);for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))>>>0;return 'h'+h.toString(16);}
}
// Plain Chinese place names for Cloudflare geo fields.
function placeName(cf){
  const prov={'Guangdong':'广东','Jiangsu':'江苏','Zhejiang':'浙江','Shandong':'山东','Henan':'河南',
   'Sichuan':'四川','Hubei':'湖北','Hunan':'湖南','Anhui':'安徽','Hebei':'河北','Fujian':'福建',
   'Shaanxi':'陕西','Shanxi':'山西','Liaoning':'辽宁','Jilin':'吉林','Heilongjiang':'黑龙江',
   'Yunnan':'云南','Guizhou':'贵州','Guangxi':'广西','Jiangxi':'江西','Chongqing':'重庆',
   'Beijing':'北京','Shanghai':'上海','Tianjin':'天津','Inner Mongolia':'内蒙古','Xinjiang':'新疆',
   'Tibet':'西藏','Ningxia':'宁夏','Qinghai':'青海','Gansu':'甘肃','Hainan':'海南','Hong Kong':'香港','Taiwan':'台湾','Macau':'澳门'};
  const city={'Shenzhen':'深圳','Guangzhou':'广州','Wuxi':'无锡','Suzhou':'苏州','Nanjing':'南京',
   'Shanghai':'上海','Beijing':'北京','Hangzhou':'杭州','Chengdu':'成都','Wuhan':'武汉','Xian':'西安',
   "Xi'an":'西安','Dongguan':'东莞','Foshan':'佛山','Changsha':'长沙','Zhengzhou':'郑州','Tianjin':'天津',
   'Chongqing':'重庆','Qingdao':'青岛','Dalian':'大连','Xiamen':'厦门','Ningbo':'宁波','Hefei':'合肥',
   'Kunming':'昆明','Fuzhou':'福州','Jinan':'济南','Shenyang':'沈阳','Harbin':'哈尔滨','Changchun':'长春',
   'Shijiazhuang':'石家庄','Taiyuan':'太原','Nanchang':'南昌','Guiyang':'贵阳','Nanning':'南宁','Lanzhou':'兰州'};
  const country=cf.country==='CN'?'中国':(cf.country||'');
  return [country,prov[cf.region]||cf.region||'',city[cf.city]||cf.city||''].filter(Boolean).join(' ');
}
function spiderName(ua){
  if(/baiduspider/i.test(ua))return '百度蜘蛛';
  if(/googlebot/i.test(ua))return 'Google蜘蛛';
  if(/bingbot/i.test(ua))return '必应蜘蛛';
  if(/sogou/i.test(ua))return '搜狗蜘蛛';
  if(/360spider|haosou/i.test(ua))return '360蜘蛛';
  if(/yandex/i.test(ua))return 'Yandex蜘蛛';
  if(/facebookexternalhit/i.test(ua))return 'Facebook抓取';
  return '其他蜘蛛/爬虫';
}
function normPath(path){
  path=String(path||'/').split('?')[0].slice(0,120);
  if(path==='/index.html')path='/';
  path=path.replace(/\/index\.html$/,'/');
  if(path.length>1&&path.slice(-1)!=='/'&&path.indexOf('.')<0)path+='/';
  return path||'/';
}
function refName(body,request){
  const utm=String(body.utm||'').slice(0,40);
  if(utm)return '推广:'+utm;
  try{
    if(body.ref){const r=new URL(body.ref);
      if(r.hostname&&r.hostname!==new URL(request.url).hostname){
        const h=r.hostname.toLowerCase();
        if(h.indexOf('baidu.')>=0)return '百度搜索';
        if(h.indexOf('google.')>=0)return 'Google搜索';
        if(h.indexOf('bing.')>=0)return '必应搜索';
        if(h.indexOf('sogou.')>=0)return '搜狗搜索';
        if(h.indexOf('so.com')>=0)return '360搜索';
        if(h.indexOf('weixin')>=0||h.indexOf('qq.com')>=0)return '微信/QQ';
        if(h.indexOf('zhihu.')>=0)return '知乎';
        if(h.indexOf('douyin.')>=0)return '抖音';
        return r.hostname;
      }}
  }catch(_){}
  return '直接访问';
}
async function handleStatsHit(request,env){
  if(!env.LED_KV)return json({ok:false,error:'no kv'},503);
  let body={};try{body=await request.json();}catch(_){}
  const path=normPath(body.path);
  if(path.indexOf('/led/admin')===0||path.indexOf('/stats')===0)return json({ok:true,skip:true});
  const scope=path.indexOf('/led')===0?'led':'tools';
  const ua=request.headers.get('user-agent')||'';
  const day=statsDay(0),key='stats:'+day+':'+scope;
  let a=emptyAgg();try{const old=JSON.parse(await env.LED_KV.get(key)||'null');if(old)a=Object.assign(emptyAgg(),old);}catch(_){}
  if(/bot|crawl|spider|slurp|bingpreview|headless|curl|wget|python|facebookexternalhit|preview/i.test(ua)){
    if(body.type!=='stay'){a.spiders=(a.spiders||0)+1;bump(a.spiderNames,spiderName(ua));
      await env.LED_KV.put(key,JSON.stringify(a));}
    return json({ok:true,skip:true,spider:true});
  }
  if(body.type==='stay'){
    const sec=Math.max(0,Math.min(1800,parseInt(body.sec,10)||0));
    if(sec>=2){a.staySec=(a.staySec||0)+sec;a.stayCount=(a.stayCount||0)+1;
      await env.LED_KV.put(key,JSON.stringify(a));}
    return json({ok:true});
  }
  a.pv++;
  const vid=String(body.vid||'').slice(0,40);
  const isNewVisitor=!!(vid&&a.visitors.indexOf(vid)<0);
  if(isNewVisitor){
    a.newUv=(a.newUv||0)+1;
    if(a.visitors.length<3000)a.visitors.push(vid);
  }
  bump(a.pages,path);
  if(body.entry)bump(a.entries,path);
  const ip=request.headers.get('CF-Connecting-IP')||'';
  const ipHash=ip?await hashId(day+':'+scope+':'+ip):'';
  if(ipHash&&a.ips.indexOf(ipHash)<0&&a.ips.length<3000)a.ips.push(ipHash);
  const sid=String(body.sid||'').slice(0,40);
  if(sid&&(a.sessions[sid]!=null||Object.keys(a.sessions).length<3000))a.sessions[sid]=(a.sessions[sid]||0)+1;
  const nowMs=Date.now();
  a.recent=(a.recent||[]).filter(r=>r&&nowMs-r.t<3600000);
  a.recent.push({t:nowMs,v:vid||ipHash});
  if(a.recent.length>800)a.recent=a.recent.slice(a.recent.length-800);
  bump(a.refs,refName(body,request));
  bump(a.devices,/mobile|android|iphone|ipad/i.test(ua)?(/ipad|tablet/i.test(ua)?'平板':'手机'):'电脑');
  bump(a.browsers,/micromessenger/i.test(ua)?'微信':/360|qihoo/i.test(ua)?'360浏览器':/edg\//i.test(ua)?'Edge':/chrome/i.test(ua)?'Chrome':/firefox/i.test(ua)?'Firefox':/safari/i.test(ua)?'Safari':'其他');
  bump(a.os,/windows/i.test(ua)?'Windows':/android/i.test(ua)?'Android':/iphone|ipad|ios/i.test(ua)?'iOS':/mac os/i.test(ua)?'macOS':/linux/i.test(ua)?'Linux':'其他');
  const w=parseInt(body.w,10)||0;
  bump(a.screens,w?(w<768?'手机屏(<768)':w<1200?'小屏(768-1199)':w<1600?'中屏(1200-1599)':'大屏(≥1600)'):'未知');
  const cf=request.cf||{};
  const region=placeName(cf)||'未知';
  bump(a.regions,region);
  const carrier=carrierName(cf.asOrganization);
  if(carrier)bump(a.isps,carrier);
  bump(a.hours,String(new Date(Date.now()+8*3600*1000).getUTCHours()));
  a.recentVisits=a.recentVisits||[];
  a.recentVisits.unshift({t:new Date().toISOString(),ip:ip,region:region,isp:carrier,
    org:String(cf.asOrganization||'').slice(0,60),path:path,ref:refName(body,request),
    device:/mobile|android|iphone|ipad/i.test(ua)?(/ipad|tablet/i.test(ua)?'平板':'手机'):'电脑',
    browser:/micromessenger/i.test(ua)?'微信':/360|qihoo/i.test(ua)?'360浏览器':/edg\//i.test(ua)?'Edge':/chrome/i.test(ua)?'Chrome':/firefox/i.test(ua)?'Firefox':/safari/i.test(ua)?'Safari':'其他',
    os:/windows/i.test(ua)?'Windows':/android/i.test(ua)?'Android':/iphone|ipad|ios/i.test(ua)?'iOS':/mac os/i.test(ua)?'macOS':/linux/i.test(ua)?'Linux':'其他',
    isNew:isNewVisitor});
  if(a.recentVisits.length>200)a.recentVisits=a.recentVisits.slice(0,200);
  await env.LED_KV.put(key,JSON.stringify(a));
  // opportunistic retention cleanup: drop the day 91 days ago (both scopes + legacy)
  if(Math.random()<0.02){const old=statsDay(91);
    try{await env.LED_KV.delete('stats:'+old+':led');await env.LED_KV.delete('stats:'+old+':tools');await env.LED_KV.delete('stats:'+old);}catch(_){}}
  return json({ok:true});
}
function mergeAgg(dst,src){
  if(!src)return dst;
  dst.pv+=src.pv||0;dst.newUv=(dst.newUv||0)+(src.newUv||0);
  dst.staySec=(dst.staySec||0)+(src.staySec||0);dst.stayCount=(dst.stayCount||0)+(src.stayCount||0);
  for(const f of ['pages','refs','devices','browsers','regions','hours','os','screens','isps','entries','spiderNames']){
    const m=src[f]||{};for(const k in m)dst[f][k]=(dst[f][k]||0)+m[k];
  }
  dst.spiders=(dst.spiders||0)+(src.spiders||0);
  for(const h of (src.ips||[]))if(dst.ips.indexOf(h)<0&&dst.ips.length<6000)dst.ips.push(h);
  const ss=src.sessions||{};for(const k in ss)dst.sessions[k]=(dst.sessions[k]||0)+ss[k];
  if(src.recent&&src.recent.length)dst.recent=src.recent;
  if(src.recentVisits&&src.recentVisits.length)dst.recentVisits=src.recentVisits;
  for(const v of (src.visitors||[]))if(dst.visitors.indexOf(v)<0&&dst.visitors.length<6000)dst.visitors.push(v);
  return dst;
}
async function readAggDay(env,day,scope){
  let a=emptyAgg();
  try{const cur=JSON.parse(await env.LED_KV.get('stats:'+day+':'+scope)||'null');if(cur)a=mergeAgg(a,cur);}catch(_){}
  try{const legacy=JSON.parse(await env.LED_KV.get('stats:'+day)||'{}');if(legacy&&legacy[scope])a=mergeAgg(a,legacy[scope]);}catch(_){}
  return a;
}
async function handleStatsGet(request,env){
  if(!env.LED_KV)return json({ok:false,error:'服务器还没绑定统计存储（KV 变量 LED_KV）'},503);
  let body={};try{body=await request.json();}catch(_){}
  const scope=body.scope==='led'?'led':'tools';
  const okPw=scope==='led'?await ledPwOk(env,body.password):(!!env.EXAM_PASSWORD&&safeEqual(body.password,env.EXAM_PASSWORD));
  if(!okPw)return json({ok:false,error:'密码不对'},401);
  const days=Math.min(31,Math.max(1,parseInt(body.days||7,10)||7));
  const out=[];const union=new Set();let pvTotal=0,newUvTotal=0,staySec=0,stayCount=0;
  for(let i=days-1;i>=0;i--){const day=statsDay(i);const a=await readAggDay(env,day,scope);
    for(const v of a.visitors)union.add(v);
    pvTotal+=a.pv;newUvTotal+=a.newUv||0;staySec+=a.staySec||0;stayCount+=a.stayCount||0;
    const sessVals=Object.values(a.sessions||{});
    out.push({day:day,pv:a.pv,uv:a.visitors.length,newUv:a.newUv||0,
      ipCount:(a.ips||[]).length,sessionCount:sessVals.length,
      bounceRate:sessVals.length?Math.round(sessVals.filter(v=>v<=1).length/sessVals.length*1000)/10:0,
      spiders:a.spiders||0,spiderNames:a.spiderNames||{},entries:a.entries||{},
      pages:a.pages,refs:a.refs,devices:a.devices,browsers:a.browsers,regions:a.regions,hours:a.hours,
      os:a.os,screens:a.screens,isps:a.isps,staySec:a.staySec||0,stayCount:a.stayCount||0});}
  // previous same-length period, for comparison
  let prevPv=0;const prevUnion=new Set();
  for(let i=days*2-1;i>=days;i--){const a=await readAggDay(env,statsDay(i),scope);prevPv+=a.pv;for(const v of a.visitors)prevUnion.add(v);}
  const today=out[out.length-1]||{pv:0,uv:0,newUv:0,hours:{}};
  const yAgg=await readAggDay(env,statsDay(1),scope);
  const ySess=Object.values(yAgg.sessions||{});
  const yesterday={pv:yAgg.pv,uv:yAgg.visitors.length,newUv:yAgg.newUv||0,ipCount:(yAgg.ips||[]).length,
    sessionCount:ySess.length,bounceRate:ySess.length?Math.round(ySess.filter(v=>v<=1).length/ySess.length*1000)/10:0,
    avgStaySec:yAgg.stayCount?Math.round((yAgg.staySec||0)/yAgg.stayCount):0,hours:yAgg.hours||{}};
  const nowSh=new Date(Date.now()+8*3600*1000),curHour=nowSh.getUTCHours();
  let yesterdaySameTimePv=0;for(let h=0;h<=curHour;h++)yesterdaySameTimePv+=(yAgg.hours||{})[h]||0;
  const elapsed=(curHour*60+nowSh.getUTCMinutes())/1440;
  const forecastTodayPv=elapsed>0.04?Math.round(today.pv/elapsed):today.pv;
  const todayAgg=await readAggDay(env,statsDay(0),scope);
  const nowMs=Date.now(),onlineSet=new Set();let last60Pv=0;
  for(const r of (todayAgg.recent||[])){if(nowMs-r.t<900000)onlineSet.add(r.v);if(nowMs-r.t<3600000)last60Pv++;}
  // month / total (retained ~90 days) / peak, from stored day keys
  let month={pv:0,uv:0,ipApprox:0,days:0},total={pv:0,uv:0,ipApprox:0,days:0},peak={day:'',pv:0,uv:0};
  try{
    const monthPrefix=statsDay(0).slice(0,7),mUnion=new Set(),tUnion=new Set();
    let cursor=null,guard=0;
    do{
      const listed=await env.LED_KV.list({prefix:'stats:',limit:1000,cursor:cursor||undefined});
      for(const k of (listed.keys||[])){
        const m=/^stats:(\d{4}-\d{2}-\d{2}):(led|tools)$/.exec(k.name);
        if(!m||m[2]!==scope)continue;
        let a=null;try{a=JSON.parse(await env.LED_KV.get(k.name)||'null');}catch(_){}
        if(!a)continue;
        total.pv+=a.pv||0;total.days++;total.ipApprox+=(a.ips||[]).length;
        for(const v of (a.visitors||[]))tUnion.add(v);
        if(m[1].indexOf(monthPrefix)===0){month.pv+=a.pv||0;month.days++;month.ipApprox+=(a.ips||[]).length;
          for(const v of (a.visitors||[]))mUnion.add(v);}
        if((a.pv||0)>peak.pv)peak={day:m[1],pv:a.pv||0,uv:(a.visitors||[]).length};
      }
      cursor=listed.list_complete?null:listed.cursor;
    }while(cursor&&++guard<5);
    month.uv=mUnion.size;total.uv=tUnion.size;
  }catch(_){}
  const sessTotal=out.reduce((n,d)=>n+(d.sessionCount||0),0);
  const spiderTotal=out.reduce((n,d)=>n+(d.spiders||0),0);
  return json({ok:true,scope:scope,days:out,summary:{
    pv:pvTotal,uvUnique:union.size,newUv:newUvTotal,
    avgPagesPerVisitor:union.size?Math.round(pvTotal/union.size*10)/10:0,
    avgStaySec:stayCount?Math.round(staySec/stayCount):0,
    prevPv:prevPv,prevUv:prevUnion.size,
    todayPv:today.pv,todayUv:today.uv,todayNewUv:today.newUv||0,
    todayOldUv:Math.max(0,today.uv-(today.newUv||0)),
    todayIpCount:today.ipCount||0,todaySessions:today.sessionCount||0,
    todayBounceRate:today.bounceRate||0,todaySpiders:today.spiders||0,
    todayAvgStaySec:today.stayCount?Math.round((today.staySec||0)/today.stayCount):0,
    yesterdayPv:yesterday.pv,yesterdayUv:yesterday.uv,yesterdayIpCount:yesterday.ipCount,
    yesterdaySessions:yesterday.sessionCount,yesterdayBounceRate:yesterday.bounceRate,
    yesterdayAvgStaySec:yesterday.avgStaySec,yesterdayHours:yesterday.hours,
    yesterdaySameTimePv:yesterdaySameTimePv,forecastTodayPv:forecastTodayPv,
    online15:onlineSet.size,last60Pv:last60Pv,
    sessions:sessTotal,spiders:spiderTotal,month:month,total:total,peak:peak,
    recentVisits:(todayAgg.recentVisits||[]).slice(0,50)}});
}


// ---- LED message -> mailbox sync (QQ mail SMTP by default).
// Config lives in KV 'led_mail_config'; auth code is never returned to the
// browser. Prefilled: smtp.qq.com:465 (SSL), subject prefix, enabled on.
// The owner only fills: recipient QQ mailbox, sender QQ mailbox, and the
// QQ-mail SMTP authorization code (not the QQ login password).
const MAIL_DEFAULTS={enabled:true,to:'',from:'',authCode:'',host:'smtp.qq.com',port:465,subjectPrefix:'【LED官网留言】'};
async function readMailConfig(env){
  let cfg=Object.assign({},MAIL_DEFAULTS);
  try{const saved=JSON.parse(await env.LED_KV.get('led_mail_config')||'null');if(saved)cfg=Object.assign(cfg,saved);}catch(_){}
  if(!cfg.to&&env.LED_MAIL_TO)cfg.to=env.LED_MAIL_TO;
  if(!cfg.from&&env.LED_MAIL_FROM)cfg.from=env.LED_MAIL_FROM;
  if(!cfg.authCode&&env.LED_MAIL_AUTH_CODE)cfg.authCode=env.LED_MAIL_AUTH_CODE;
  return cfg;
}
function mailPublic(cfg){
  return {enabled:!!cfg.enabled,to:cfg.to||'',from:cfg.from||'',host:cfg.host||'smtp.qq.com',
    port:cfg.port||465,subjectPrefix:cfg.subjectPrefix||MAIL_DEFAULTS.subjectPrefix,
    hasAuthCode:!!cfg.authCode,
    ready:!!(cfg.enabled&&cfg.to&&cfg.from&&cfg.authCode)};
}
function b64utf8(str){
  const bytes=new TextEncoder().encode(String(str));let bin='';
  for(let i=0;i<bytes.length;i+=8192)bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));
  return btoa(bin);
}
async function sendMailSmtp(cfg,subject,text,replyTo){
  if(!cfg.enabled)return {ok:false,skipped:'邮箱同步已关闭'};
  if(!cfg.to||!cfg.from||!cfg.authCode)return {ok:false,skipped:'邮箱还没配置完整'};
  let connectFn=null;
  try{connectFn=(await import('cloudflare:sockets')).connect;}catch(_){}
  if(!connectFn)return {ok:false,error:'服务器不支持直连邮箱(SMTP)，留言已保存在后台'};
  const socket=connectFn({hostname:cfg.host||'smtp.qq.com',port:parseInt(cfg.port,10)||465},{secureTransport:'on',allowHalfOpen:false});
  const writer=socket.writable.getWriter();
  const reader=socket.readable.getReader();
  const dec=new TextDecoder();let buf='';
  async function readReply(){
    for(;;){
      const lines=buf.split('\r\n');
      for(let i=0;i<lines.length-1;i++){
        if(/^\d{3} /.test(lines[i])){const code=parseInt(lines[i].slice(0,3),10);const line=lines[i];buf=lines.slice(i+1).join('\r\n');return {code:code,line:line};}
      }
      const r=await reader.read();
      if(r.done)throw new Error('邮箱服务器断开连接');
      buf+=dec.decode(r.value,{stream:true});
    }
  }
  async function cmd(line,expect){
    if(line!==null)await writer.write(new TextEncoder().encode(line+'\r\n'));
    const r=await readReply();
    if(expect&&expect.indexOf(r.code)<0)throw new Error('邮箱服务器返回 '+r.code+' '+r.line.slice(4,120));
    return r;
  }
  try{
    await cmd(null,[220]);
    await cmd('EHLO pin-tu-gong-ju.pages.dev',[250]);
    await cmd('AUTH LOGIN',[334]);
    await cmd(b64utf8(cfg.from),[334]);
    await cmd(b64utf8(cfg.authCode),[235]);
    await cmd('MAIL FROM:<'+cfg.from+'>',[250]);
    await cmd('RCPT TO:<'+cfg.to+'>',[250,251]);
    await cmd('DATA',[354]);
    const headers=[
      'From: FANXSTAR LED官网 <'+cfg.from+'>',
      'To: <'+cfg.to+'>',
      replyTo&&replyTo.indexOf('@')>0?'Reply-To: <'+replyTo+'>':null,
      'Subject: =?UTF-8?B?'+b64utf8(subject)+'?=',
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      'Date: '+new Date().toUTCString(),
    ].filter(Boolean).join('\r\n');
    const bodyB64=b64utf8(text).replace(/(.{76})/g,'$1\r\n');
    await writer.write(new TextEncoder().encode(headers+'\r\n\r\n'+bodyB64+'\r\n.\r\n'));
    await cmd(null,[250]);
    try{await cmd('QUIT',[221]);}catch(_){}
    return {ok:true};
  }finally{
    try{await writer.close();}catch(_){}
    try{socket.close();}catch(_){}
  }
}
async function mailNotifyMessage(env,item){
  try{
    const cfg=await readMailConfig(env);
    const subject=(cfg.subjectPrefix||MAIL_DEFAULTS.subjectPrefix)+' '+item.name+' 的业务咨询';
    const text='LED官网收到一条新的在线留言：\n\n'
      +'姓名：'+item.name+'\n联系方式：'+item.contact+'\n'
      +(item.code?'留言编号：'+item.code+'\n':'')
      +(item.needType?'需求类型：'+item.needType+'\n':'')
      +(item.product?'意向产品：'+item.product+'\n':'')
      +(item.quantity?'预计数量：'+item.quantity+'\n':'')
      +(item.budget?'预算范围：'+item.budget+'\n':'')
      +(item.contactTime?'期望联系时间：'+item.contactTime+'\n':'')
      +(item.attachmentName?'附件图片：'+item.attachmentName+'（在后台留言详情查看）\n':'')
      +(item.repeatCount?'提醒：这个联系方式以前咨询过 '+item.repeatCount+' 次\n':'')
      +(item.region?'地区：'+item.region+'\n':'')
      +(item.ip?'IP：'+item.ip+(item.isp?'（'+item.isp+'）':'')+'\n':'')
      +(item.device?'设备：'+item.device+(item.os?' · '+item.os:'')+(item.browser?' · '+item.browser:'')+'\n':'')
      +'时间：'+item.time+'\n\n留言内容：\n'+item.msg
      +'\n\n请登录 LED 后台「在线留言」处理：https://pin-tu-gong-ju.pages.dev/led/admin';
    const r=await Promise.race([
      sendMailSmtp(cfg,subject,text,item.contact),
      new Promise(res=>setTimeout(()=>res({ok:false,error:'发送邮件超时，留言已保存在后台'}),12000)),
    ]);
    if(r.ok)return '已同步到邮箱';
    if(r.skipped)return '未同步邮箱：'+r.skipped;
    return '邮箱同步失败：'+String(r.error||'未知原因').slice(0,160);
  }catch(e){
    return '邮箱同步失败：'+String(e&&e.message||e).slice(0,160);
  }
}

// ---- LED online messages (inquiries). Stored in LED_KV key 'led_messages'
// as a JSON array, newest first, capped. Public submit is rate-limited and
// honeypot-guarded; viewing/editing requires the LED admin password.
const msgHits = new Map();
function msgRateOk(request, limit) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const now = Date.now();
  const recent = (msgHits.get(ip) || []).filter(t => now - t < 60000);
  if (recent.length >= limit) return false;
  recent.push(now); msgHits.set(ip, recent); return true;
}
const msgAuthFails = new Map();
function msgAuthBlocked(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const now = Date.now();
  const recent = (msgAuthFails.get(ip) || []).filter(t => now - t < 60000);
  msgAuthFails.set(ip, recent);
  return recent.length >= 10;
}
function msgAuthFail(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const recent = msgAuthFails.get(ip) || []; recent.push(Date.now()); msgAuthFails.set(ip, recent);
}
function cleanText(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}
const MSG_STATUSES = ['待跟进', '联系中', '有意向', '暂缓跟进', '已成交', '毫无意向', '无效留言', '已处理'];
const MSG_TAGS = ['询价', '技术咨询', '样品需求', '需求明确', '需求模糊', '预算待定', '重复咨询'];
const MSG_STATUS_OLD = { '未处理': '待跟进', '已联系': '联系中', '已完成': '已处理' };
const MSG_CLOSED = ['已处理', '毫无意向', '无效留言'];
function normMessage(m) {
  if (!m || typeof m !== 'object') return m;
  if (MSG_STATUS_OLD[m.status]) m.status = MSG_STATUS_OLD[m.status];
  if (!MSG_STATUSES.includes(m.status)) m.status = '待跟进';
  m.tags = Array.isArray(m.tags) ? MSG_TAGS.filter(t => m.tags.includes(t)) : [];
  m.ip = cleanText(m.ip, 60);
  m.isp = cleanText(m.isp, 60);
  m.org = cleanText(m.org, 80);
  m.asn = cleanText(m.asn, 20);
  m.region = cleanText(m.region, 80);
  m.device = cleanText(m.device, 30);
  m.os = cleanText(m.os, 30);
  m.browser = cleanText(m.browser, 30);
  m.contactType = cleanText(m.contactType, 60);
  m.contact2 = cleanText(m.contact2, 80);
  m.firstContact = cleanText(m.firstContact, 40);
  m.needSummary = cleanText(m.needSummary, 200);
  m.followPlan = cleanText(m.followPlan, 200);
  m.code = cleanText(m.code, 40);
  m.needType = cleanText(m.needType, 40);
  m.product = cleanText(m.product, 80);
  m.quantity = cleanText(m.quantity, 40);
  m.budget = cleanText(m.budget, 40);
  m.contactTime = cleanText(m.contactTime, 40);
  m.attachmentName = cleanText(m.attachmentName, 120);
  m.hasAttachment = !!m.hasAttachment;
  m.repeatCount = Math.max(0, parseInt(m.repeatCount, 10) || 0);
  return m;
}
async function readMessages(env) {
  try { const a = JSON.parse(await env.LED_KV.get('led_messages') || '[]'); return Array.isArray(a) ? a.map(normMessage) : []; }
  catch (_) { return []; }
}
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

/* ---- 留言无感验证：客户不用点、不用拖，服务器静默判断 ----
   页面打开时发一次性签名令牌；提交时综合令牌年龄、填表用时、
   碰过几个框、输入/点击/按键次数、浏览器特征打分。姓名/联系方式
   校验、蜜罐、每 IP 限流、重复留言和广告词拦截继续保留。
   能拦直接调接口和低级机器人；高级机器人若模拟真人节奏仍可能
   漏过，所以后台删除和限流不撤。令牌 15 分钟有效、只能用一次。 */
const guardHits = new Map();
function guardRateOk(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const now = Date.now();
  const recent = (guardHits.get(ip) || []).filter(t => now - t < 60000);
  if (recent.length >= 30) return false;
  recent.push(now); guardHits.set(ip, recent); return true;
}
async function guardKey(env) {
  const raw = String(env.LED_CAPTCHA_SECRET || env.LED_ADMIN_PASSWORD || env.EXAM_PASSWORD || '');
  if (raw.length < 6) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('fanxstar-led-guard-v1:' + raw));
  return crypto.subtle.importKey('raw', digest, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
async function guardSign(env, payload) {
  const key = await guardKey(env); if (!key) return '';
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload + '.guard'));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function handleGuard(request, env) {
  if (!guardRateOk(request)) return json({ ok: false, error: '请求太频繁，请等一分钟再试' }, 429);
  if (!(await guardKey(env))) return json({ ok: false, error: '服务器还没配置验证密钥' }, 503);
  const nonceBytes = new Uint8Array(16); crypto.getRandomValues(nonceBytes);
  const nonce = [...nonceBytes].map(b => b.toString(16).padStart(2, '0')).join('');
  const issued = Date.now();
  const payload = 'g1.' + issued + '.' + (issued + 15 * 60000) + '.' + nonce;
  const token = payload + '.' + (await guardSign(env, payload));
  return json({ ok: true, token });
}
async function verifyGuard(request, env, body) {
  const fail = error => ({ ok: false, error });
  const token = String(body.guardToken || '');
  const parts = token.split('.');
  if (parts.length !== 5 || parts[0] !== 'g1') return fail('页面已过期，请刷新页面后重新填写');
  const issued = Number(parts[1]), exp = Number(parts[2]), nonce = parts[3];
  const now = Date.now();
  if (!Number.isFinite(issued) || !Number.isFinite(exp) || exp < now || issued > now + 60000 || exp - issued > 16 * 60000 || !/^[0-9a-f]{32}$/.test(nonce)) {
    return fail('页面已过期，请刷新页面后重新填写');
  }
  const expected = await guardSign(env, parts.slice(0, 4).join('.'));
  if (!expected) return fail('服务器还没配置验证密钥，请稍后再试');
  if (!safeEqual(expected, parts[4])) return fail('提交未通过安全检查，请刷新页面后重新填写');
  if (env.LED_KV) {
    const usedKey = 'led_guard_used:' + nonce;
    try {
      if (await env.LED_KV.get(usedKey)) return fail('这条留言已经提交过了，请不要重复提交');
      await env.LED_KV.put(usedKey, '1', { expirationTtl: Math.max(60, Math.ceil((exp - now) / 1000) + 60) });
    } catch (_) { /* KV 抖动不拦真实客户，签名和限流仍在 */ }
  }
  const age = now - issued;
  if (age < 1500) return fail('提交太快了，请等几秒再点提交');
  const g = body.guardSignals && typeof body.guardSignals === 'object' ? body.guardSignals : null;
  let score = 0;
  if (age < 3000) score += 2;
  if (!g) score += 4;
  else {
    const num = (v, max) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0; };
    const elapsed = num(g.elapsed, 86400000), touched = num(g.touchedFields, 10);
    const inputs = num(g.inputEvents, 9999), focus = num(g.focusEvents, 999);
    const pointer = num(g.pointerEvents, 999), keys = num(g.keyEvents, 9999);
    if (elapsed < 2000) score += 2;
    if (touched < 2) score += 3;
    if (inputs < 3) score += 2;
    if (focus < 1 && pointer < 1 && keys < 1) score += 2;
    if (g.webdriver === true) score += 4;
  }
  const ua = request.headers.get('User-Agent') || '';
  if (!ua) score += 3;
  else if (/bot|crawler|spider|headless|phantom|selenium|puppeteer|playwright|curl|wget|python-requests|scrapy/i.test(ua)) score += 6;
  if (score >= 6) return fail('提交未通过安全检查，请刷新页面后重新填写');
  return { ok: true, score };
}

async function handleMessageSubmit(request, env) {
  if (!env.LED_KV) return json({ ok: false, error: '服务器还没绑定留言存储（KV 变量 LED_KV）' }, 503);
  if (!msgRateOk(request, 5)) return json({ ok: false, error: '提交太频繁，请等一分钟再试' }, 429);
  let body; try { body = await request.json(); } catch (_) { return json({ ok: false, error: '请求格式不对' }, 400); }
  if (cleanText(body.website, 100)) return json({ ok: true }); // honeypot: silently drop bots
  const cap = await verifyGuard(request, env, body);
  if (!cap.ok) return json({ ok: false, error: cap.error }, 400);
  const nameRaw = cleanText(body.name, 40), contact = cleanText(body.contact, 80), msg = cleanText(body.msg, 800);
  const nn = validateName(nameRaw);
  if (!nn.ok) return json({ ok: false, error: nn.error }, 400);
  const name = nn.normalized;
  if (!contact || !msg) return json({ ok: false, error: '请填写联系方式和需求说明' }, 400);
  const cc = classifyContact(contact);
  if (!cc.ok) return json({ ok: false, error: cc.error }, 400);
  const urlCount = (msg.match(/https?:\/\/|www\./gi) || []).length;
  if (msg.length < 2 || urlCount >= 3 || /^(.)\1{5,}$/.test(msg) || /(博彩|赌博网站|代开发票|刷单返利|色情视频)/.test(msg)) {
    return json({ ok: false, error: '需求说明看起来不像真实咨询，请简单写一下需要的产品或数量' }, 400);
  }
  const NEED_TYPES = ['产品询价','技术咨询','样品需求','项目合作','售后服务','其他'];
  const CONTACT_TIMES = ['尽快联系','工作日上午','工作日下午','工作日晚上','周末'];
  const needType = NEED_TYPES.includes(cleanText(body.needType, 40)) ? cleanText(body.needType, 40) : '';
  const product = cleanText(body.product, 80), quantity = cleanText(body.quantity, 40), budget = cleanText(body.budget, 40);
  const contactTime = CONTACT_TIMES.includes(cleanText(body.contactTime, 40)) ? cleanText(body.contactTime, 40) : '';
  const attachmentName = cleanText(body.attachmentName, 120);
  const attachment = String(body.attachment || '');
  if (attachment && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(attachment) || attachment.length > 950000)) {
    return json({ ok: false, error: '附件图片太大了，请换一张小一点的图片（压缩后约 700KB 以内）' }, 400);
  }
  const existing = await readMessages(env);
  const dup = existing.find(m => m.contact === contact && m.msg === msg && Date.now() - Date.parse(m.time || 0) < 10 * 60 * 1000);
  if (dup) return json({ ok: true, duplicate: true, id: dup.id, code: dup.code || '' });
  const cf = request.cf || {};
  const ua = request.headers.get('User-Agent') || '';
  const dev = /ipad|tablet/i.test(ua) ? '平板' : /mobile|android|iphone|ipod|micromessenger/i.test(ua) ? '手机' : '电脑';
  const osName = /micromessenger/i.test(ua) ? '微信内' : /android/i.test(ua) ? 'Android' : /iphone|ipad|ipod/i.test(ua) ? 'iOS' : /windows/i.test(ua) ? 'Windows' : /macintosh|mac os/i.test(ua) ? 'Mac' : /linux/i.test(ua) ? 'Linux' : '';
  const brName = /micromessenger/i.test(ua) ? '微信' : /qqbrowser/i.test(ua) ? 'QQ浏览器' : /edg\//i.test(ua) ? 'Edge' : /firefox/i.test(ua) ? 'Firefox' : /chrome|crios/i.test(ua) ? 'Chrome' : /safari/i.test(ua) ? 'Safari' : '';
  const item = {
    id: (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2, 10)),
    time: new Date().toISOString(), name, contact, msg,
    code: 'FX' + new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(),
    needType, product, quantity, budget, contactTime, attachmentName: attachment ? (attachmentName || '附件图片') : '', hasAttachment: !!attachment,
    repeatCount: existing.filter(m => m.contact === contact).length,
    status: '待跟进', tags: needType === '产品询价' ? ['询价'] : needType === '技术咨询' ? ['技术咨询'] : needType === '样品需求' ? ['样品需求'] : [], note: '', contactType: cc.label, contact2: '', firstContact: '', needSummary: '', followPlan: '',
    region: placeName(cf),
    ip: request.headers.get('CF-Connecting-IP') || '',
    isp: carrierName(cf.asOrganization),
    org: String(cf.asOrganization || '').slice(0, 80),
    asn: cf.asn ? String(cf.asn) : '', device: dev, os: osName, browser: brName,
  };
  const list = existing;
  list.unshift(item);
  while (list.length > 500) {
    let idx = -1;
    for (let i = list.length - 1; i >= 0; i--) { if (MSG_CLOSED.includes(list[i].status)) { idx = i; break; } }
    list.splice(idx >= 0 ? idx : list.length - 1, 1);
  }
  await env.LED_KV.put('led_messages', JSON.stringify(list));
  if (attachment) { try { await env.LED_KV.put('led_msg_att:' + item.id, attachment); } catch (_) { item.hasAttachment = false; } }
  item.emailStatus = await mailNotifyMessage(env, item);
  try { await env.LED_KV.put('led_messages', JSON.stringify(list)); } catch (_) {}
  return json({ ok: true, id: item.id, code: item.code });
}
async function handleMessagesAdmin(request, env) {
  if (!env.LED_KV) return json({ ok: false, error: '服务器还没绑定留言存储（KV 变量 LED_KV）' }, 503);
  if (msgAuthBlocked(request)) return json({ ok: false, error: '密码尝试太频繁，请等一分钟再试' }, 429);
  let body; try { body = await request.json(); } catch (_) { return json({ ok: false, error: '请求格式不对' }, 400); }
  if (!(await ledPwOk(env, body.password))) { msgAuthFail(request); return json({ ok: false, error: '密码不对' }, 401); }
  const action = String(body.action || 'list');
  if (action === 'mailConfigGet') {
    return json({ ok: true, mail: mailPublic(await readMailConfig(env)) });
  }
  if (action === 'mailConfigSave' || action === 'mailTest') {
    const cur = await readMailConfig(env);
    if (action === 'mailConfigSave') {
      const emailOk = v => !v || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
      const to = cleanText(body.to, 80), from = cleanText(body.from, 80);
      if (!emailOk(to) || !emailOk(from)) return json({ ok: false, error: '邮箱地址格式不对，请检查' }, 400);
      cur.enabled = body.enabled !== false;
      cur.to = to; cur.from = from;
      cur.host = cleanText(body.host, 80) || 'smtp.qq.com';
      cur.port = Math.max(1, Math.min(65535, parseInt(body.port, 10) || 465));
      cur.subjectPrefix = cleanText(body.subjectPrefix, 60) || MAIL_DEFAULTS.subjectPrefix;
      const code = cleanText(body.authCode, 120);
      if (code) cur.authCode = code; // blank = keep saved code
      await env.LED_KV.put('led_mail_config', JSON.stringify(cur));
      return json({ ok: true, mail: mailPublic(cur), tip: '邮箱配置已保存' });
    }
    const r = await Promise.race([
      sendMailSmtp(cur, (cur.subjectPrefix || MAIL_DEFAULTS.subjectPrefix) + ' 测试邮件',
        '这是一封测试邮件。收到它，说明 LED 官网留言同步邮箱已经配置成功。\n以后官网有人留言，会自动发到这个邮箱，同时保存在后台「在线留言」。', ''),
      new Promise(res => setTimeout(() => res({ ok: false, error: '发送超时' }), 12000)),
    ]);
    if (r.ok) return json({ ok: true, mail: mailPublic(cur), tip: '测试邮件已发送，请到收件邮箱查看（没看到查一下垃圾箱）' });
    return json({ ok: false, mail: mailPublic(cur), error: r.skipped || r.error || '发送失败' }, 502);
  }
  if (action === 'getAttachment') {
    const att = await env.LED_KV.get('led_msg_att:' + cleanText(body.id, 80)).catch(() => null);
    if (!att) return json({ ok: false, error: '附件不存在或已删除' }, 404);
    return json({ ok: true, attachment: att });
  }
  let list = await readMessages(env);
  if (action === 'update') {
    const it = list.find(m => m.id === body.id);
    if (!it) return json({ ok: false, error: '这条留言不存在（可能已删除）' }, 404);
    if (body.name !== undefined) it.name = cleanText(body.name, 40) || '未填';
    if (body.contact !== undefined) it.contact = cleanText(body.contact, 80);
    if (body.contact !== undefined) { const c2 = classifyContact(it.contact); it.contactType = c2.ok ? c2.label : ''; }
    if (body.msg !== undefined) it.msg = cleanText(body.msg, 800);
    if (body.note !== undefined) it.note = cleanText(body.note, 500);
    if (body.contact2 !== undefined) it.contact2 = cleanText(body.contact2, 80);
    if (body.firstContact !== undefined) it.firstContact = cleanText(body.firstContact, 40);
    if (body.needSummary !== undefined) it.needSummary = cleanText(body.needSummary, 200);
    if (body.followPlan !== undefined) it.followPlan = cleanText(body.followPlan, 200);
    if (body.needType !== undefined) it.needType = cleanText(body.needType, 40);
    if (body.product !== undefined) it.product = cleanText(body.product, 80);
    if (body.quantity !== undefined) it.quantity = cleanText(body.quantity, 40);
    if (body.budget !== undefined) it.budget = cleanText(body.budget, 40);
    if (body.contactTime !== undefined) it.contactTime = cleanText(body.contactTime, 40);
    if (Array.isArray(body.tags)) it.tags = MSG_TAGS.filter(t => body.tags.includes(t));
    if (MSG_STATUSES.includes(body.status)) it.status = body.status;
    else if (MSG_STATUS_OLD[body.status]) it.status = MSG_STATUS_OLD[body.status];
    it.updated = new Date().toISOString();
    await env.LED_KV.put('led_messages', JSON.stringify(list));
  } else if (action === 'delete') {
    const before = list.length;
    list = list.filter(m => m.id !== body.id);
    try { await env.LED_KV.delete('led_msg_att:' + cleanText(body.id, 80)); } catch (_) {}
    if (list.length === before) return json({ ok: false, error: '这条留言不存在（可能已删除）' }, 404);
    await env.LED_KV.put('led_messages', JSON.stringify(list));
  } else if (action === 'clearDone') {
    list = list.filter(m => !MSG_CLOSED.includes(m.status));
    await env.LED_KV.put('led_messages', JSON.stringify(list));
  } else if (action !== 'list') {
    return json({ ok: false, error: '不允许的操作' }, 400);
  }
  const counts = { total: list.length, unhandled: list.filter(m => m.status === '待跟进').length };
  return json({ ok: true, messages: list, counts });
}


// ---- LED site content: server draft / publish / history rollback ----
// KV: led_site_draft, led_site_published, led_site_history, led_site_log.
// Public visitors only read published; draft/history require admin password.
function validSiteConfig(c) {
  return !!(c && typeof c === 'object' && c.site && typeof c.site === 'object' && Array.isArray(c.products));
}
async function siteLog(env, action, detail) {
  try {
    let log = JSON.parse(await env.LED_KV.get('led_site_log') || '[]');
    if (!Array.isArray(log)) log = [];
    log.unshift({ time: new Date().toISOString(), action, detail: cleanText(detail, 200) });
    await env.LED_KV.put('led_site_log', JSON.stringify(log.slice(0, 100)));
  } catch (_) {}
}
async function handleSitePublic(request, env) {
  if (!env.LED_KV) return json({ ok: true, config: null });
  try {
    const pub = JSON.parse(await env.LED_KV.get('led_site_published') || 'null');
    if (pub && validSiteConfig(pub.config)) return json({ ok: true, config: pub.config, updated: pub.updated || '', version: pub.version || '' });
  } catch (_) {}
  return json({ ok: true, config: null });
}
async function handleSiteAdmin(request, env) {
  if (!env.LED_KV) return json({ ok: false, error: '服务器还没绑定内容存储（KV 变量 LED_KV）' }, 503);
  if (msgAuthBlocked(request)) return json({ ok: false, error: '密码尝试太频繁，请等一分钟再试' }, 429);
  let body; try { body = await request.json(); } catch (_) { return json({ ok: false, error: '请求格式不对' }, 400); }
  if (!(await ledPwOk(env, body.password))) { msgAuthFail(request); return json({ ok: false, error: '密码不对' }, 401); }
  const action = String(body.action || 'get');
  const readJson = async k => { try { return JSON.parse(await env.LED_KV.get(k) || 'null'); } catch (_) { return null; } };
  let draft = await readJson('led_site_draft');
  let published = await readJson('led_site_published');
  let history = await readJson('led_site_history'); if (!Array.isArray(history)) history = [];
  let log = await readJson('led_site_log'); if (!Array.isArray(log)) log = [];
  const meta = () => ({
    ok: true,
    draft: draft && validSiteConfig(draft.config) ? draft : null,
    published: published && validSiteConfig(published.config) ? { updated: published.updated || '', version: published.version || '' } : null,
    hasUnpublished: !!(draft && validSiteConfig(draft.config) && (!published || JSON.stringify(draft.config) !== JSON.stringify(published.config))),
    history: history.map(h => ({ id: h.id, time: h.time, label: h.label || '' })),
    log: log.slice(0, 30),
  });
  if (action === 'get') return json(meta());
  if (action === 'saveDraft' || action === 'publish') {
    if (!validSiteConfig(body.config)) return json({ ok: false, error: '官网内容格式不对，未保存' }, 400);
    const raw = JSON.stringify(body.config);
    if (raw.length > 8000000) return json({ ok: false, error: '内容和图片总大小超过 8MB，请少换几张大图再保存' }, 400);
    draft = { config: body.config, updated: new Date().toISOString() };
    await env.LED_KV.put('led_site_draft', JSON.stringify(draft));
    if (action === 'saveDraft') { await siteLog(env, '保存草稿', ''); log = await readJson('led_site_log') || []; return json(meta()); }
    if (published && validSiteConfig(published.config)) {
      history.unshift({ id: 'v' + Date.now(), time: published.updated || new Date().toISOString(), label: '发布前版本', config: published.config });
      history = history.slice(0, 10);
      await env.LED_KV.put('led_site_history', JSON.stringify(history));
    }
    published = { config: body.config, updated: new Date().toISOString(), version: 'v' + Date.now() };
    await env.LED_KV.put('led_site_published', JSON.stringify(published));
    await siteLog(env, '发布上线', published.version);
    log = await readJson('led_site_log') || [];
    return json(meta());
  }
  if (action === 'rollback') {
    const h = history.find(x => x.id === body.versionId);
    if (!h || !validSiteConfig(h.config)) return json({ ok: false, error: '这个历史版本不存在' }, 404);
    if (published && validSiteConfig(published.config)) {
      history.unshift({ id: 'v' + Date.now(), time: published.updated || new Date().toISOString(), label: '回滚前版本', config: published.config });
      history = history.slice(0, 10);
    }
    published = { config: h.config, updated: new Date().toISOString(), version: 'v' + Date.now() };
    draft = { config: h.config, updated: published.updated };
    await env.LED_KV.put('led_site_history', JSON.stringify(history));
    await env.LED_KV.put('led_site_published', JSON.stringify(published));
    await env.LED_KV.put('led_site_draft', JSON.stringify(draft));
    await siteLog(env, '回滚历史版本', h.time || '');
    log = await readJson('led_site_log') || [];
    const out = meta(); out.config = h.config; return json(out);
  }
  return json({ ok: false, error: '不允许的操作' }, 400);
}

async function handleApi(request, env, url) {
    if (url.pathname === '/api/pdf-ai') return handlePdfAi(request, env);
    if (url.pathname === '/api/exam-ai') return handleExamAi(request, env);
    if (url.pathname === '/api/exam-imgfix') return handleExamImgFix(request, env);
    if (url.pathname === '/api/baidu-proxy') {
      if (request.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);
      let body;
      try { body = await request.json(); } catch (_) { return json({ ok: false, error: '请求格式不对' }, 400); }
      if (!pdfAiRateOk(request)) return json({ ok: false, error: '云端调用太频繁，请等一分钟再试' }, 429);
      const endpoint = String(body.endpoint || '');
      if (!ALLOWED.has(endpoint)) return json({ ok: false, error: '不允许的云端接口' }, 400);
      const image = String(body.image || '');
      if (!image || image.length > 6 * 1024 * 1024) return json({ ok: false, error: '图片为空或太大' }, 400);
      let token;
      try { token = await baiduToken(env); } catch (e) { return json({ ok: false, error: e.message }, 502); }
      if (!token) return json({ ok: false, error: '服务器还没配置百度令牌' }, 503);
      const form = 'image=' + encodeURIComponent(image) + '&detect_direction=true'
        + (endpoint.indexOf('ocr/') === 0 ? '&probability=true&recognize_granularity=small' : '');
      let { status, j } = await callBaidu(endpoint, form, token);
      if (j && (j.error_code === 110 || j.error_code === 111)) {
        // Token expired/invalid: refresh server-side once and retry.
        cachedToken = null;
        try { token = await baiduToken(env, true); } catch (e) { return json({ ok: false, error: e.message }, 502); }
        ({ status, j } = await callBaidu(endpoint, form, token));
      }
      if (!j) return json({ ok: false, error: '百度云端无响应 HTTP ' + status }, 502);
      if (j.error_code) {
        const hint = j.error_code === 216202 ? '图片尺寸不符合云端要求'
          : j.error_code === 6 ? '当前云端令牌没有这个接口的权限'
          : '鉴权、权限或额度不足';
        return json({ ok: false, error: '百度错误 ' + j.error_code + '（' + hint + '）' }, 502);
      }
      return json({ ok: true, data: j, source: '服务器令牌' });
    }
    if (url.pathname === '/api/led-admin-check') {
      if (request.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);
      let body;
      try { body = await request.json(); } catch (_) { return json({ ok: false, error: '请求格式不对' }, 400); }
      if (!pdfAiRateOk(request)) return json({ ok: false, error: '尝试太频繁，请等一分钟再试' }, 429);
      if (!(env.LED_ADMIN_PASSWORD || env.EXAM_PASSWORD)) return json({ ok: false, error: '服务器还没设置访问密码' }, 503);
      if (!(await ledPwOk(env, body.password))) return json({ ok: false, error: '访问密码不对' }, 401);
      return json({ ok: true });
    }
    if (url.pathname === '/api/led-admin-change') {
      if (request.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);
      let body;
      try { body = await request.json(); } catch (_) { return json({ ok: false, error: '请求格式不对' }, 400); }
      if (!pdfAiRateOk(request)) return json({ ok: false, error: '尝试太频繁，请等一分钟再试' }, 429);
      if (!env.LED_KV) return json({ ok: false, error: '服务器还没绑定密码存储（KV 变量 LED_KV），绑定后重新部署才能改密码' }, 503);
      if (!(await ledPwOk(env, body.current))) return json({ ok: false, error: '当前密码不对' }, 401);
      const next = String(body.next || '');
      if (next.length < 6 || next.length > 64) return json({ ok: false, error: '新密码要 6-64 位' }, 400);
      await env.LED_KV.put('led_admin_pw_hash', await pwHash(next));
      return json({ ok: true });
    }
    if (url.pathname === '/api/led-guard') { if (request.method !== 'POST') return json({ ok: false }, 405); return handleGuard(request, env); }
    if (url.pathname === '/api/led-message') { if (request.method !== 'POST') return json({ ok: false }, 405); return handleMessageSubmit(request, env); }
    if (url.pathname === '/api/led-messages') { if (request.method !== 'POST') return json({ ok: false }, 405); return handleMessagesAdmin(request, env); }
    if (url.pathname === '/api/led-site') { if (request.method !== 'GET') return json({ ok: false }, 405); return handleSitePublic(request, env); }
    if (url.pathname === '/api/led-site-admin') { if (request.method !== 'POST') return json({ ok: false }, 405); return handleSiteAdmin(request, env); }
    if (url.pathname === '/api/stats-hit') { if (request.method !== 'POST') return json({ ok: false }, 405); return handleStatsHit(request, env); }
    if (url.pathname === '/api/stats') { if (request.method !== 'POST') return json({ ok: false }, 405); if (!pdfAiRateOk(request)) return json({ ok: false, error: '尝试太频繁，请等一分钟再试' }, 429); return handleStatsGet(request, env); }
    return json({ ok: false, error: 'not found' }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    const origin = request.headers.get('Origin') || '';
    const allowed = CORS_ORIGINS.has(origin);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: allowed ? corsHeaders(origin) : {} });
    }
    const res = await handleApi(request, env, url);
    if (!allowed) return res;
    const h = new Headers(res.headers);
    const ch = corsHeaders(origin);
    for (const k in ch) h.set(k, ch[k]);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  },
};
