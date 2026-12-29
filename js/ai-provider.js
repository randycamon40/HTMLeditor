(function(){
var $=function(i){return document.getElementById(i)};
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;if(t==='button')e.type='button';return e}
var pane=el('div'),card=el('div'),q=el('textarea','spf'),send=el('button','btn primary','Kirim (beserta file aktif)'),close=el('button','btn','Tutup'),out=el('div','spo-t');
pane.id='aiPane';pane.hidden=true;q.placeholder='Contoh: cari bug di file ini';card.append(el('b','','TANYA AI'),q,send,close,out);pane.appendChild(card);document.body.appendChild(pane);
close.onclick=function(){pane.hidden=true};
send.onclick=async function(){var c=cfg();if(!c.key||!c.model){out.textContent='Atur API key dan model di Setelan dulu.';return}send.disabled=true;out.textContent='Berpikir…';try{out.textContent=await ask(c,q.value+'\n\nFile aktif:\n'+$('codeArea').value.slice(0,60000))}catch(e){out.textContent='Gagal: '+e.message}send.disabled=false};
window.__hpAIApi={cfg:cfg,ask:ask};window.__hpAI=function(){pane.hidden=false;q.focus()};
window.__hpHistory=async function(){var p=window.__hpProject();pane.hidden=false;if(!p||!p.base){out.textContent='Project belum terhubung ke repo.';return}out.textContent='Memuat riwayat…';try{var t=window.getGitHubToken(),r=await fetch('https://api.github.com/repos/'+p.base+'/commits?per_page=20&sha='+encodeURIComponent(p.branch),{headers:t?{Authorization:'Bearer '+t}:{}});if(!r.ok)throw new Error('HTTP '+r.status);out.textContent=(await r.json()).map(function(c){return c.sha.slice(0,7)+'  '+c.commit.message.split('\n')[0]}).join('\n')}catch(e){out.textContent='Gagal: '+e.message}};
/* AI */
var G='https://generativelanguage.googleapis.com/v1beta/',O='https://openrouter.ai/api/v1/';
function store(k,v){try{if(v===undefined)return localStorage.getItem(k)||'';localStorage.setItem(k,v)}catch(e){return ''}}
function cfg(){var p=store('hp_ai_p')||'gemini';return{p:p,key:store('hp_ai_k_'+p),model:store('hp_ai_m_'+p)}}
async function json(u,o){var r=await fetch(u,o),j=await r.json().catch(function(){return{}});if(!r.ok)throw new Error(r.status+' '+((j.error&&j.error.message)||''));return j}
async function models(c){if(c.p==='gemini'){var j=await json(G+'models?pageSize=1000',{headers:{'x-goog-api-key':c.key}});return j.models.filter(function(m){return (m.supportedGenerationMethods||[]).indexOf('generateContent')>-1}).map(function(m){return m.name.replace('models/','')})}
 await json(O+'key',{headers:{Authorization:'Bearer '+c.key}});var l=(await json(O+'models')).data.map(function(m){return m.id});return l.sort(function(a,b){return /:free$/.test(b)-/:free$/.test(a)||a.localeCompare(b)})}
async function ask(c,text,sig){try{return await ask1(c,text,sig)}catch(e){var o=c.p==='gemini'?'openrouter':'gemini',d={p:o,key:store('hp_ai_k_'+o),model:store('hp_ai_m_'+o)};
 if(!/429|quota|rate.?limit|exhausted/i.test(e.message)||!d.key||!d.model)throw e;if(window.showToast)showToast('Kuota habis, beralih ke '+o);return ask1(d,text,sig)}}
async function ask1(c,text,sig){if(c.p==='gemini'){var j=await json(G+'models/'+c.model+':generateContent',{signal:sig,method:'POST',headers:{'x-goog-api-key':c.key,'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:text}]}]})});return j.candidates[0].content.parts.map(function(x){return x.text||''}).join('')}
 var r=await json(O+'chat/completions',{signal:sig,method:'POST',headers:{Authorization:'Bearer '+c.key,'Content-Type':'application/json'},body:JSON.stringify({model:c.model,messages:[{role:'user',content:text}]})});return r.choices[0].message.content}
var box=el('div');box.innerHTML='<div class="section-label">AI: provider & model</div><select class="spf"><option value="gemini">Google Gemini (AI Studio)</option><option value="openrouter">OpenRouter</option></select><input class="spf" type="password" placeholder="API key" autocomplete="off"><button type="button" class="btn primary">Tes koneksi & muat model</button><select class="spf"></select><p></p><small>Key disimpan di perangkat ini. Kode project yang dijalankan di server virtual bisa membacanya.</small>';
$('panel-set').appendChild(box);
var sel=box.querySelectorAll('select'),inp=box.querySelector('input'),test=box.querySelector('button'),msg=box.querySelector('p');
function fill(list){sel[1].textContent='';list.forEach(function(m){sel[1].add(new Option(m,m))})}
function load(){var c=cfg();sel[0].value=c.p;inp.value=c.key;fill(c.model?[c.model]:[]);msg.textContent=''}
sel[0].onchange=function(){store('hp_ai_p',this.value);load()};
inp.onchange=function(){store('hp_ai_k_'+sel[0].value,inp.value.trim())};
sel[1].onchange=function(){store('hp_ai_m_'+sel[0].value,this.value)};
test.onclick=async function(){inp.onchange();var c=cfg();msg.textContent='Menguji…';try{var l=await models(c);fill(l);if(l.indexOf(c.model)>-1)sel[1].value=c.model;sel[1].onchange();msg.textContent='✓ Terhubung. '+l.length+' model tersedia.'}catch(e){msg.textContent='✗ '+e.message}};
load();
})();
