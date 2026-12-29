(function(){
var $=function(i){return document.getElementById(i)},b=document.body,code=$('codeArea'),main=document.querySelector('.app-main'),mq=matchMedia('(min-width:900px),(orientation:landscape) and (min-width:560px)'),t,tabNow='home';
function mk(tag,id,text){var e=document.createElement(tag);if(id)e.id=id;if(text)e.textContent=text;if(tag==='button')e.type='button';return e}
function click(id){return function(){$(id).click()}}
function go(k){return function(){__hpGo(k)}}
function get(k,def){try{var v=localStorage.getItem(k);return v===null?def:v==='1'}catch(e){return def}}
function put(k,v){try{localStorage.setItem(k,v?'1':'0')}catch(e){}}
var auto=get('hp_auto',true);
function run(){b.classList.remove('zen');__hpRun()}
/* bar editor */
var top_=mk('div','edTop'),fst=mk('span','fstat'),bar=mk('div','edBar'),home=$('panel-home').querySelector('.code-wrap');
var tabsEl=$('tabs');home.insertBefore(top_,home.firstChild);top_.append(tabsEl,fst,$('findJumpBtn')||document.querySelector('.code-header [aria-label*=ari]')||mk('i'),$('undoBtn'),$('redoBtn'));
function tool(label,path,fn,id){var x=mk('button',id);x.innerHTML='<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg><span>'+label+'</span>';x.onclick=fn;bar.appendChild(x)}
tool('File','M3 6h6l2 2h10v11H3z',function(){__hpGo('repo')});
tool('Tempel','M9 4h6v3H9zM6 6h3m6 0h3v15H6V6',function(){$('pasteBtn').click()});
tool('AI','M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z',function(){__hpAI()});
tool('Batch','M13 3L5 13h6l-1 8 8-11h-6z',function(){$('batchBtn').click()});
var rb=mk('button','runBtn','▶ RUN');rb.onclick=run;document.querySelector('.header-actions').appendChild(rb);
tool('Lainnya','M5 12h.01M12 12h.01M19 12h.01',function(){__hpMore()});
home.appendChild(bar);
var G=[
 {t:['find','batchreplace'],i:[['‹ Editor','home'],['Cari','find'],['Batch','batchreplace']],n:{find:'promptBtn',batchreplace:'promptBatchBtn'}},
 {t:['tools'],i:[['‹ Editor','home'],['Analisis','tools'],['Studio',click('studioBtn')],['Live mini',click('saveHtmlBtn')],['Buka di browser',function(){document.querySelector('[data-action=open-browser]').click()}]]},
 {t:['set','log'],i:[['Setelan','set'],['Backup & Log','log']]}];
var sub=mk('div','sub');main.parentNode.insertBefore(sub,main);
var pr={promptBtn:$('promptBtn'),promptBatchBtn:$('promptBatchBtn')};pr.promptBtn.append(' Prompt');pr.promptBatchBtn.append(' Prompt');
G.forEach(function(g){g.el=mk('div');g.i.forEach(function(x){var btn=mk('button','',x[0]);if(typeof x[1]==='string'){btn.dataset.t=x[1];btn.onclick=go(x[1])}else btn.onclick=x[1];g.el.appendChild(btn)});if(g.n)Object.keys(g.n).forEach(function(k){g.el.appendChild(pr[g.n[k]])});sub.appendChild(g.el)});
/* Project dan Git */
var cl_=mk('button','prClone','Clone');cl_.className='btn';cl_.onclick=function(){__hpCloneAsk()};$('prNew').parentNode.appendChild(cl_);
$('panel-github').insertBefore(mk('div','gitBox'),$('panel-github').firstChild);
$('panel-home').addEventListener('click',function(e){if(b.classList.contains('drawer')){e.stopPropagation();e.preventDefault();__hpGo('home')}},true);
/* setelan */
function opt(box,label,fn,state){var x=mk('button');function paint(){x.textContent=label+(state?': '+(state()?'ON':'OFF'):'')}x.onclick=function(){fn();paint()};paint();$(box).appendChild(x)}
function flag(c,key){if(get(key,false))b.classList.add(c);return[function(){put(key,b.classList.toggle(c));gutter()},function(){return b.classList.contains(c)}]}
var nums=flag('nums','hp_nums'),keys=flag('keys','hp_keys');
opt('setView','Ganti tema',click('themeBtn'));
opt('setView','Preview otomatis',function(){auto=!auto;put('hp_auto',auto)},function(){return auto});
opt('setView','Mode fokus',function(){b.classList.add('zen');__hpGo('home')});
opt('setEdit','Font lebih besar',click('fontIncBtn'));
opt('setEdit','Font lebih kecil',click('fontDecBtn'));
opt('setEdit','Nomor baris',nums[0],nums[1]);
opt('setEdit','Tombol kursor & simbol',keys[0],keys[1]);
opt('setEdit','Keyboard on/off',click('keyboardToggleBtn'));
var I={vault:['PROJECT','M3 6h6l2 2h10v11H3z'],home:['EDITOR','M8 7l-5 5 5 5M16 7l5 5-5 5'],github:['GIT','M6 4v10M6 20a3 3 0 100-6 3 3 0 000 6zM18 4a3 3 0 100 6 3 3 0 000-6zM18 10c0 5-6 4-9 7'],set:['SETELAN','M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4']};
var nav=mk('nav','nav');Object.keys(I).forEach(function(k){var x=mk('button');x.innerHTML='<svg viewBox="0 0 24 24"><path d="'+I[k][1]+'"/></svg>'+I[k][0];x.dataset.k=k;x.onclick=go(k);nav.appendChild(x)});b.appendChild(nav);
var exit=mk('button','zenExit','Keluar fokus');exit.onclick=function(){b.classList.remove('zen')};b.appendChild(exit);
/* nomor baris (opsional) + Tab/indent */
var row=mk('div','edRow'),g=mk('pre','gutter'),last=0;code.parentNode.insertBefore(row,code);row.append(g,code);
function gutter(){var big=code.value.length>150000;if(big!==b.classList.contains('big'))b.classList.toggle('big',big);var w=big||b.classList.contains('nums')?'off':'soft';if(code.wrap!==w)code.wrap=w;if(!b.classList.contains('nums'))return;var v=code.value,n=1,i=-1;while((i=v.indexOf('\n',i+1))>-1)n++;if(n!==last){last=n;var s='';for(var j=1;j<=n;j++)s+=j+'\n';g.textContent=s}g.scrollTop=code.scrollTop}

new Set(['input','focus','scroll']).forEach(function(ev){code.addEventListener(ev,gutter,{passive:true})});
code.addEventListener('keydown',function(e){if(code.readOnly||b.classList.contains('big')||(e.key!=='Tab'&&e.key!=='Enter')||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing)return;var s=code.selectionStart,line=code.value.slice(code.value.lastIndexOf('\n',s-1)+1,s),ins=e.key==='Tab'?'  ':'\n'+line.match(/^[ \t]*/)[0];if(ins==='\n')return;e.preventDefault();document.execCommand('insertText',false,ins)});
/* mode file besar: tanpa bungkus baris agar layout ringan */
code.addEventListener('paste',function(e){var t=e.clipboardData&&e.clipboardData.getData('text');if(t&&t.length+code.value.length>150000){b.classList.add('big');code.wrap='off'}});
document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();run()}else if(e.key==='Escape')b.classList.remove('zen')});
var grip=mk('div','grip');main.appendChild(grip);
window.__hpTab=function(tab){tabNow=tab;var split=b.classList.contains('split');
 G.forEach(function(g){var on=g.t.indexOf(tab)>-1;g.el.hidden=!on;if(on&&g.n)Object.keys(g.n).forEach(function(k){pr[g.n[k]].hidden=k!==tab});[].forEach.call(g.el.children,function(x){if(x.dataset.t)x.classList.toggle('on',x.dataset.t===tab)})});
 sub.hidden=!G.some(function(g){return g.t.indexOf(tab)>-1});
 var owner={repo:'home',find:'home',batchreplace:'home',tools:'home',preview:'home',log:'set'}[tab]||tab;b.classList.toggle('drawer',tab==='repo'&&!split);if(tab==='repo'&&!split)$('panel-home').hidden=false;b.classList.remove('typing');[].forEach.call(nav.children,function(x){x.classList.toggle('on',x.dataset.k===owner)});
 if(split&&tab==='preview')$('panel-home').hidden=false;
 /* hentikan preview yang tidak terlihat agar ringan */
 if(!split&&tab!=='preview'&&tab!=='repo')$('previewFrame').removeAttribute('srcdoc')};
function layout(){b.classList.toggle('split',mq.matches);__hpGo(tabNow);if(mq.matches)__hpRender();setTimeout(function(){window.dispatchEvent(new Event('hp-fit'))},0)}
mq.addEventListener?mq.addEventListener('change',layout):mq.addListener(layout);
grip.onpointerdown=function(e){grip.setPointerCapture(e.pointerId);$('panel-preview').style.pointerEvents='none';grip.onpointermove=function(ev){var r=main.getBoundingClientRect();var v=Math.min(70,Math.max(30,(ev.clientX-r.left)/r.width*100));document.documentElement.style.setProperty('--split',v+'%');document.documentElement.style.setProperty('--sn',v/100);fit()}};
grip.onpointerup=grip.onpointercancel=function(){grip.onpointermove=null;$('panel-preview').style.pointerEvents=''};
code.addEventListener('input',function(){clearTimeout(t);if(auto&&b.classList.contains('split')&&code.value.length<150000)t=setTimeout(__hpRender,1500)});
/* matikan proses Live mini saat ditutup */
$('saveHtmlBtn').addEventListener('click',idle);var ml=$('miniLiveFloat');ml.addEventListener('click',idle);
function idle(){setTimeout(function(){if(!ml.classList.contains('show'))$('miniLiveFrame').removeAttribute('srcdoc')},0)}
var cl=mk('button','fpClose','Tutup pratinjau');cl.onclick=function(){$('findPreview').classList.remove('popup-open')};$('findPreview').appendChild(cl);
/* sembunyikan navigasi saat keyboard terbuka */
document.addEventListener('focusin',function(e){if(!b.classList.contains('split')&&e.target.matches('textarea,input[type=text],input[type=search]')&&!code.readOnly&&matchMedia('(pointer:coarse)').matches)b.classList.add('typing')});
document.addEventListener('focusout',function(){setTimeout(function(){if(!document.activeElement.matches('textarea,input'))b.classList.remove('typing')},100)});
if(code.readOnly)$('editToggleBtn').click();
document.querySelectorAll('.tab-panel button,.tab-panel label,.field-label-row span').forEach(function(x){x.childNodes.forEach(function(n){if(n.nodeType===3)n.textContent=n.textContent.replace(/[\u{1F300}-\u{1FAFF}\u270F]\uFE0F?\s*/gu,'')})});
/* preview mengisi penuh; Tablet/Desktop dirender di lebar asli lalu diperkecil */
var wrapEl=document.querySelector('.preview-frame-wrap');
function fit(){var d=wrapEl.getAttribute('data-device'),split=b.classList.contains('split'),W=wrapEl.clientWidth,H=wrapEl.clientHeight;if(!W||!H)return;
 /* split: HP 9:16, tablet 3:4, desktop 16:9. Isi tidak berubah saat lebar split diubah */
 var size=d==='tablet'?[768,1024]:d==='desktop'?[1280,720]:split?[390,693]:null;
 b.classList.toggle('framed',!!size);
 [$('previewFrame'),$('srvFrame')].forEach(function(f){if(!size){f.style.cssText='width:100%;height:100%';return}var k=Math.min(W/size[0],H/size[1],1.5);f.style.cssText='width:'+size[0]+'px;height:'+size[1]+'px;transform:scale('+k+');left:'+(W-size[0]*k)/2+'px;top:'+(H-size[1]*k)/2+'px'})}
if(window.ResizeObserver)new ResizeObserver(fit).observe(wrapEl);
window.addEventListener('hp-fit',fit);
new MutationObserver(fit).observe(wrapEl,{attributes:true,attributeFilter:['data-device']});
gutter();layout();fit();if(!b.classList.contains('split'))__hpGo('home');
b.classList.add('boot');setTimeout(function(){b.classList.remove('boot')},3500);
})();
