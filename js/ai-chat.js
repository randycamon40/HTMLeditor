(function(){
var $=function(i){return document.getElementById(i)};
var code=$('codeArea'),mode='ask',busy=false,open=false,reviewOpen=false,hist=0,suppress=0,msgs=[],job=null,last=null,scope='auto',errs=[];
var F=String.fromCharCode(96,96,96);
var root=document.createElement('div');root.id='aiDr';root.hidden=true;
root.innerHTML='<div id="aiDrDim" aria-hidden="true"></div>'
+'<aside id="aiDrBox" role="dialog" aria-label="Chat AI"><div id="aiDrChat">'
+'<header id="aiDrHead"><div id="aiDrHeadMain"><div id="aiDrTitle">★ AI</div><button id="aiDrCtx" type="button"></button></div>'
+'<button class="aiDrIcon" id="aiDrClear" type="button" title="Bersihkan chat">Bersih</button><button class="aiDrIcon" id="aiDrClose" type="button" aria-label="Tutup">×</button></header>'
+'<div id="aiDrLog"></div>'
+'<div id="aiDrChips"><button class="aiDrChip" data-q="jelaskan" type="button">Jelaskan</button><button class="aiDrChip" data-q="bug" type="button">Cari bug</button><button class="aiDrChip" data-q="rapikan" type="button">Rapikan</button><button class="aiDrChip" data-q="error" type="button">Error preview</button></div>'
+'<div id="aiDrFoot"><div id="aiDrMode"><button data-m="ask" type="button">Tanya</button><button data-m="edit" type="button">Perbaiki</button></div>'
+'<div id="aiDrInRow"><textarea id="aiDrIn" rows="1" placeholder="Tanya soal file ini..."></textarea><button id="aiDrSend" type="button">Kirim</button></div></div>'
+'</div>'
+'<div id="aiDrReview" hidden><div id="aiDrRevHead"><button id="aiDrBack" type="button">← Kembali</button><div id="aiDrRevTitle">CEK DULU!</div></div>'
+'<div id="aiDrRevMeta"></div><div id="aiDrRevWhy"></div><div id="aiDrRevWarn" hidden>★ Perubahan besar, cek diff dulu sebelum terapkan.</div><pre id="aiDrDiff"></pre>'
+'<div id="aiDrRevBtns"><button id="aiDrCancel" type="button">Batal</button><button id="aiDrApply" type="button">TERAPKAN ★</button></div></div>'
+'</aside>';
document.body.appendChild(root);
var box=$('aiDrBox'),log=$('aiDrLog'),input=$('aiDrIn'),send=$('aiDrSend'),ctxBtn=$('aiDrCtx'),review=$('aiDrReview');
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function scrollLog(){requestAnimationFrame(function(){log.scrollTop=log.scrollHeight})}
function bubble(who,text,cls,tag){
 var row=el('div','aiDrRow '+(who==='me'?'me ':'')+(cls||''));
 var wrap=el('div','aiDrWrap'),tg=el('span','aiDrTag',tag||(who==='me'?'KAMU':'AI ★')),bub=el('div','aiDrBub',text||'');
 wrap.append(tg,bub);row.appendChild(wrap);log.appendChild(row);scrollLog();return bub;
}
function addCard(bub,title,meta,btns){
 var card=el('div','aiDrCard'),row=el('div','aiDrBtns'),made=[];
 card.append(el('b','',title),el('small','',meta));
 btns.forEach(function(b){var x=el('button','aiDrBtn'+(b.pri?' pri':''),b.label);x.type='button';x.onclick=function(){b.fn(x)};row.appendChild(x);made.push(x)});
 card.appendChild(row);bub.appendChild(card);scrollLog();return made;
}
function pick(text,q){var L=text.split('\n'),C=[],i,words=(q.toLowerCase().match(/[\w$-]{3,}/g)||[]).filter(function(w){return!/^(yang|dan|ini|itu|kenapa|bagaimana|tolong|cari|kode|file|the)$/.test(w)});
 for(i=0;i<L.length;i+=60){var t=L.slice(i,i+60).join('\n'),low=t.toLowerCase(),n=0;words.forEach(function(w){var c=low.split(w).length-1;if(c)n+=10+Math.min(c,10)});C.push({i:i,t:t.slice(0,12000),n:n+(i?0:1)})}
 var room=58000,got=[];C.slice().sort(function(a,b){return b.n-a.n||a.i-b.i}).forEach(function(c){if(c.t.length+40<=room){got.push(c);room-=c.t.length+40}});
 return got.sort(function(a,b){return a.i-b.i}).map(function(c){return'--- mulai baris '+(c.i+1)+' ---\n'+c.t}).join('\n')}
function ctxInfo(){
 var key=window.__hpCur?__hpCur():'',name=key?key.split('/').slice(1).join('/')||key:'Editor';
 var a=code.selectionStart||0,z=code.selectionEnd||0,has=a!==z;
 var useSel=has&&scope!=='file';
 if(!useSel){a=0;z=code.value.length}
 var text=code.value.slice(a,z),lines=text?text.split('\n').length:0;
 return{key:key,name:name,a:a,z:z,hasSel:has,useSel:useSel,text:text,label:name+' • '+(useSel?'Seleksi '+lines+' baris':'File utuh')};
}
function updateCtx(){var i=ctxInfo(),n=i.text.length;ctxBtn.textContent=i.label+' • '+(n>60000?'±58.000 dari '+n.toLocaleString('id-ID')+' karakter (dipilih)':n.toLocaleString('id-ID')+' karakter');ctxBtn.title=i.hasSel?'Tap untuk ganti cakupan':'Cakupan AI'}
function setMode(m){
 mode=m;
 [].forEach.call(document.querySelectorAll('#aiDrMode button'),function(b){b.classList.toggle('on',b.dataset.m===m)});
 input.placeholder=m==='edit'?'Perintahkan perbaikan...':'Tanya soal file ini...';
 send.textContent=m==='edit'?'Perbaiki':'Kirim';
}
ctxBtn.onclick=function(){var i=ctxInfo();if(!i.hasSel)return;scope=i.useSel?'file':'sel';updateCtx()};
[].forEach.call(document.querySelectorAll('#aiDrMode button'),function(b){b.onclick=function(){setMode(b.dataset.m);input.focus()}});
setMode('ask');updateCtx();
function welcome(){if(!log.children.length)bubble('ai','Mau tanya atau perbaiki file apa? Pilih mode di bawah, lalu tulis perintahmu.')}
function pushHist(level){try{history.pushState({hpAi:level},'')}catch(e){}hist=level}
function fitDrawer(){
 var head=document.querySelector('.app-header'),nav=$('nav');
 var top=head?head.getBoundingClientRect().bottom:0;
 var nr=nav?nav.getBoundingClientRect():null;
 var bottom=nr&&nr.width>window.innerWidth/2?Math.max(0,window.innerHeight-nr.top):0;
 root.style.top=Math.max(0,top)+'px';
 root.style.bottom=bottom+'px';
}
function openDrawer(){
 if(open)return;
 if(document.body.classList.contains('drawer')&&window.__hpGo)__hpGo('home');
 document.body.classList.add('aiDrOpen');
 box.style.transform='';
 open=true;fitDrawer();root.hidden=false;updateCtx();welcome();
 void root.offsetWidth;root.classList.add('on');
 pushHist(1);
 if(!reviewOpen)setTimeout(function(){if(open&&!reviewOpen)input.focus()},260);
}
function closeReviewUI(){reviewOpen=false;review.classList.remove('on');setTimeout(function(){if(!reviewOpen)review.hidden=true},280)}
function closeDrawerUI(){
 open=false;root.classList.remove('on');input.blur();
 document.body.classList.remove('typing','aiDrOpen');
 setTimeout(function(){if(!open)root.hidden=true},280);
}
window.addEventListener('resize',function(){if(open)fitDrawer()});
if(window.visualViewport)visualViewport.addEventListener('resize',function(){if(open)fitDrawer()});
function closeReview(){
 if(!reviewOpen)return;closeReviewUI();
 if(hist===2){hist=1;suppress++;try{history.back()}catch(e){}}
}
function closeDrawer(){
 if(!open)return;
 if(reviewOpen)closeReviewUI();
 closeDrawerUI();
 if(hist>0){var h=hist;hist=0;suppress++;try{history.go(-h)}catch(e){}}
}
window.addEventListener('popstate',function(){
 if(suppress>0){suppress--;return}
 if(reviewOpen){closeReviewUI();hist=1;return}
 if(open){closeDrawerUI();hist=0}
});
$('aiDrDim').onclick=closeDrawer;
$('aiDrClose').onclick=closeDrawer;
$('aiDrBack').onclick=closeReview;
$('aiDrCancel').onclick=closeReview;
$('aiDrClear').onclick=function(){
 if(busy)return;log.innerHTML='';msgs=[];job=null;welcome();updateCtx();keep();
};
new MutationObserver(function(){
 if(open&&document.body.classList.contains('drawer'))closeDrawer();
}).observe(document.body,{attributes:true,attributeFilter:['class']});
function grow(){input.style.height='auto';input.style.height=Math.min(120,input.scrollHeight)+'px'}
input.addEventListener('input',grow);
input.addEventListener('keydown',function(e){
 if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();send.click()}
});
var dragX=null;
box.addEventListener('pointerdown',function(e){
 var r=box.getBoundingClientRect();
 if(reviewOpen||e.clientX-r.left>28||e.target.closest('button,textarea,pre'))return;
 dragX=e.clientX;box.classList.add('drag');box.setPointerCapture(e.pointerId);
});
box.addEventListener('pointermove',function(e){
 if(dragX==null)return;var dx=Math.max(0,e.clientX-dragX);box.style.transform='translateX('+dx+'px)';
});
function endDrag(e){
 if(dragX==null)return;var dx=e.clientX-dragX;dragX=null;box.classList.remove('drag');
 if(dx>70){
  box.style.transform='translateX(calc(100% + 16px))';
  closeDrawer();
  setTimeout(function(){box.style.transform=''},320);
 }else box.style.transform='';
}
box.addEventListener('pointerup',endDrag);
box.addEventListener('pointercancel',endDrag);
function diffOps(aText,bText){
 var a=aText.split('\n'),b=bText.split('\n'),out=[];
 function range(ai,aj,bi,bj){
  while(ai<aj&&bi<bj&&a[ai]===b[bi]){out.push({t:' ',x:a[ai]});ai++;bi++}
  var ae=aj,be=bj;
  while(ae>ai&&be>bi&&a[ae-1]===b[be-1]){ae--;be--}
  if(ai>=ae&&bi>=be){}
  else if(ai>=ae){for(var j=bi;j<be;j++)out.push({t:'+',x:b[j]})}
  else if(bi>=be){for(var i=ai;i<ae;i++)out.push({t:'-',x:a[i]})}
  else{
   var ma=Object.create(null),mb=Object.create(null),i2,j2;
   for(i2=ai;i2<ae;i2++){var x=a[i2];if(x.trim().length>=4){if(ma[x])ma[x].push(i2);else ma[x]=[i2]}}
   for(j2=bi;j2<be;j2++){var y=b[j2];if(y.trim().length>=4){if(mb[y])mb[y].push(j2);else mb[y]=[j2]}}
   var best=null,bestScore=1e18,midA=(ai+ae)/2,midB=(bi+be)/2;
   Object.keys(ma).forEach(function(k){
    if(ma[k].length===1&&mb[k]&&mb[k].length===1){
     var s=Math.abs(ma[k][0]-midA)+Math.abs(mb[k][0]-midB);
     if(s<bestScore){bestScore=s;best=[ma[k][0],mb[k][0]]}
    }
   });
   if(!best){
    for(i2=ai;i2<ae;i2++)out.push({t:'-',x:a[i2]});
    for(j2=bi;j2<be;j2++)out.push({t:'+',x:b[j2]});
   }else{
    range(ai,best[0],bi,best[1]);
    out.push({t:' ',x:a[best[0]]});
    range(best[0]+1,ae,best[1]+1,be);
   }
  }
  for(var k=ae;k<aj;k++)out.push({t:' ',x:a[k]});
 }
 range(0,a.length,0,b.length);
 return out;
}
function diffStats(ops){
 var add=0,del=0,line=0,first=-1;
 ops.forEach(function(o){
  if(o.t==='+'){add++;if(first<0)first=line;line++}
  else if(o.t==='-'){del++;if(first<0)first=line}
  else line++;
 });
 return{add:add,del:del,first:first<0?0:first};
}
function renderDiff(ops){
 var pre=$('aiDrDiff');pre.innerHTML='';
 function line(cls,text){pre.appendChild(el('span',cls,text))}
 for(var i=0;i<ops.length;){
  if(pre.children.length>1800){line('fold','  ... diff terlalu panjang, sisanya tidak ditampilkan di sini ...');break}
  if(ops[i].t!==' '){line(ops[i].t==='+'?'add':'del',ops[i].t+' '+ops[i].x);i++;continue}
  var j=i;while(j<ops.length&&ops[j].t===' ')j++;
  var n=j-i;
  if(n<=7){for(var k=i;k<j;k++)line('ctx','  '+ops[k].x)}
  else{
   for(var a=i;a<i+3;a++)line('ctx','  '+ops[a].x);
   line('fold','  ... '+(n-6)+' baris sama ...');
   for(var b=j-3;b<j;b++)line('ctx','  '+ops[b].x);
  }
  i=j;
 }
 pre.scrollTop=0;
}
function openReview(j){
 if(!j)return;job=j;
 $('aiDrRevMeta').textContent=j.label+' • +'+j.stats.add+' -'+j.stats.del;
 $('aiDrRevWhy').textContent=j.why;
 $('aiDrRevWarn').hidden=!(j.stats.add+j.stats.del>100||j.ratio>.3);
 renderDiff(j.ops);
 review.hidden=false;reviewOpen=true;
 void review.offsetWidth;review.classList.add('on');
 if(open&&hist===1)pushHist(2);
}
function setCode(v){code.value=v;code.dispatchEvent(new Event('input',{bubbles:true}))}
function gotoJob(j){
 closeDrawer();if(window.__hpGo)__hpGo('home');
 setTimeout(function(){
  var lines=code.value.split('\n'),off=0;
  for(var i=0;i<Math.min(j.line,lines.length);i++)off+=lines[i].length+1;
  var lh=parseFloat(getComputedStyle(code).lineHeight)||18;
  code.focus();code.scrollTop=Math.max(0,(j.line-3)*lh);
  try{code.setSelectionRange(off,off)}catch(e){}
 },280);
}
function undoJob(j,btn){
 if(!last||last!==j||(window.__hpCur&&__hpCur()!==j.key)||code.value!==j.next){
  bubble('ai','Perubahan itu sudah tidak bisa dibatalkan otomatis. Pakai Riwayat versi lokal di Lainnya.','err','GAGAL');return;
 }
 if(window.__hpSnap)__hpSnap();
 setCode(j.all);last=null;j.undone=true;
 if(btn){btn.disabled=true;btn.textContent='Sudah di-undo'}
 bubble('ai','Perubahan AI dibatalkan. Kode balik seperti sebelum diterapkan.','ok','BERHASIL');
 updateCtx();
}
function applyJob(){
 var j=job;if(!j||j.applied)return;
 if(code.readOnly){
  closeReview();bubble('ai','Editor lagi terkunci. Aktifkan Edit dulu, lalu buka lagi usulannya.','err','GAGAL');return;
 }
 if((window.__hpCur&&__hpCur()!==j.key)||code.value!==j.all){
  closeReview();bubble('ai','File sudah berubah sejak usulan dibuat, jadi tidak aku terapkan. Minta ulang ke AI ya.','err','GAGAL');return;
 }
 if(window.__hpSnap)__hpSnap();
 setCode(j.next);j.applied=true;last=j;
 if(j.cardBtns)j.cardBtns.forEach(function(b){b.disabled=true});
 closeReview();updateCtx();
 var bub=bubble('ai','Sudah diterapkan ke '+j.name+' (+'+j.stats.add+' -'+j.stats.del+').','ok','BERHASIL ✓');
 addCard(bub,'Perubahan aktif',j.label,[
  {label:'Undo',fn:function(btn){undoJob(j,btn)}},
  {label:'Lihat kode',pri:true,fn:function(){gotoJob(j)}}
 ]);
 msgs.push({role:'assistant',text:'Perubahan diterapkan ke '+j.name});
}
$('aiDrApply').onclick=applyJob;
function revisi(){
 closeReview();setMode('edit');input.value='Revisi usulan tadi: ';grow();input.focus();
}
var ctl=null,extra=[];
var loaded='';
function chatKey(){var p=window.__hpProject&&__hpProject();return'hp_chat_'+(p?p.id:'-')}
function keep(){var a=msgs.slice(-30);while(a.length){try{localStorage.setItem(loaded||chatKey(),JSON.stringify(a));return}catch(e){a.shift()}}try{localStorage.removeItem(loaded||chatKey())}catch(e){}}
function restore(){var k=chatKey();if(busy||k===loaded)return;loaded=k;extra=[];label();job=null;log.innerHTML='';try{msgs=JSON.parse(localStorage.getItem(k))||[]}catch(e){msgs=[]}welcome();msgs.forEach(function(m){bubble(m.role==='user'?'me':'ai',m.text)})}
var att=document.createElement('button');att.type='button';att.className='btn';att.style.cssText='width:100%;min-height:40px';
function label(){att.textContent=extra.length?'Lampiran: '+extra.length+' file':'Lampirkan file lain'}
att.onclick=function(){var p=window.__hpProject&&__hpProject();if(!p)return;__hpSheet('Ketuk untuk lampirkan / lepas',Object.keys(p.files).filter(function(k){return typeof p.files[k].d==='string'}).map(function(k){return[(extra.indexOf(k)>-1?'✓ ':'')+k,function(){var i=extra.indexOf(k);if(i>-1)extra.splice(i,1);else extra.push(k);label()}]}))};
label();document.getElementById('aiDrFoot').prepend(att);
new MutationObserver(function(){if(!document.getElementById('aiDr').hidden)restore()}).observe(document.getElementById('aiDr'),{attributes:true,attributeFilter:['hidden']});
function setBusy(v){
 busy=v;send.textContent=v?'Stop':'Kirim';ctl=v?new AbortController():null;
 [].forEach.call(document.querySelectorAll('.aiDrChip'),function(b){b.disabled=v});
}
async function run(task,edit,retry,manual){
 if(busy||!task.trim())return;
 var cfg=window.__hpAIApi?__hpAIApi.cfg():null;
 function fail(text){
  bubble('ai',text,'err','GAGAL');
  if(manual){input.value=task;grow()}
 }
 if(!cfg||!cfg.key||!cfg.model){fail('Atur API key dan model di Setelan dulu.');return}
 var info=ctxInfo();updateCtx();
 if(edit&&code.readOnly){fail('Editor lagi terkunci. Aktifkan Edit dulu sebelum minta perbaikan.');return}
 if(edit&&info.text.length>60000){fail('Kodenya terlalu panjang buat diubah sekaligus. Seleksi bagian yang mau diubah dulu, lalu buka AI lagi.');return}
 if(!retry){bubble('me',task);msgs.push({role:'user',text:task.slice(0,20000)})}
 var typing=bubble('ai','Berpikir ★ ★ ★','aiDrTyping');
 setBusy(true);
 try{
  var prev=msgs.slice(0,-1).slice(-6).map(function(m){return(m.role==='user'?'Kamu: ':'AI: ')+m.text.slice(0,1000)}).join('\n');
  var prompt=(prev?'Riwayat singkat:\n'+prev+'\n\n':'')
   +'File aktif: '+info.name+'\nCakupan: '+(info.useSel?'seleksi kode':'file utuh')+'\nPerintah: '+task+'\n\n';
  if(edit){
   prompt+='Balas dengan format persis:\nPENJELASAN: alasan singkat 1-2 kalimat\n'+F+'\nPENGGANTI UTUH untuk kode di bawah, tanpa mengubah bagian lain\n'+F
    +'\nPertahankan indentasi dan gaya kode. Jangan potong kode. Jangan tambah penjelasan sesudah blok kode.\n\nKode:\n'+info.text;
  }else{
   prompt+='Jawab singkat dalam bahasa Indonesia. Jangan mengaku sudah mengubah file. Contoh kode seperlunya saja.\n\n'+(info.text.length>60000?'Ini HANYA potongan file yang relevan, bukan seluruhnya. Sebut nomor baris bila perlu.\n\nPotongan kode:\n'+pick(info.text,task):'Kode:\n'+info.text);
  }
  var P0=window.__hpProject&&__hpProject(),room=30000,more='';extra.forEach(function(k){var f=P0&&P0.files[k];if(f&&typeof f.d==='string'&&room>0){more+='\n\nFile lampiran (referensi saja, jangan diubah): '+k+'\n'+f.d.slice(0,room);room-=f.d.length}});
  var ans=await __hpAIApi.ask(cfg,prompt+more,ctl.signal);
  typing.parentNode.parentNode.remove();
  if(!edit){
   bubble('ai',ans||'AI tidak memberi jawaban.');
   msgs.push({role:'assistant',text:String(ans||'').slice(0,20000)});return;
  }
  var m=String(ans||'').match(new RegExp(F+'[^\\n]*\\n([\\s\\S]*)\\n'+F));
  if(!m){
   bubble('ai',(ans||'AI tidak memberi usulan kode.')+'\n\nBelum ada kode yang bisa diterapkan dari jawaban itu.','err','GAGAL');
   msgs.push({role:'assistant',text:String(ans||'').slice(0,20000)});return;
  }
  var repl=m[1],why=String(ans).slice(0,m.index).replace(/^\s*PENJELASAN\s*:\s*/i,'').trim();
  if(!repl.trim()){bubble('ai','Usulan kodenya kosong, jadi tidak aku terapkan.','err','GAGAL');return}
  if(repl===info.text){bubble('ai',why||'AI tidak mengubah apa-apa dari kode yang sekarang.');return}
  var ops=diffOps(info.text,repl),stats=diffStats(ops);
  var baseLine=code.value.slice(0,info.a).split('\n').length-1;
  var j={key:info.key,name:info.name,label:info.label,all:code.value,next:code.value.slice(0,info.a)+repl+code.value.slice(info.z),
   why:why||'Perbaikan sesuai perintahmu.',ops:ops,stats:stats,line:baseLine+stats.first,
   ratio:(stats.add+stats.del)/Math.max(1,info.text.split('\n').length),applied:false,cardBtns:null};
  job=j;
  var bub=bubble('ai',j.why);
  j.cardBtns=addCard(bub,'Usulan perubahan',j.label+' • +'+stats.add+' -'+stats.del,[
   {label:'Cek & terapkan',pri:true,fn:function(){if(!j.applied)openReview(j)}},
   {label:'Minta revisi',fn:function(){revisi()}}
  ]);
  msgs.push({role:'assistant',text:j.why.slice(0,20000)});
  if(open)openReview(j);
 }catch(err){
  if(typing.parentNode&&typing.parentNode.parentNode)typing.parentNode.parentNode.remove();
  var eb=bubble('ai',err&&err.name==='AbortError'?'Dihentikan.':'Gagal: '+((err&&err.message)||err||'tidak diketahui'),'err','GAGAL');
  addCard(eb,'Coba lagi?','Perintah yang sama akan dikirim ulang.',[
   {label:'Coba lagi',pri:true,fn:function(){run(task,edit,true)}}
  ]);
 }finally{setBusy(false);keep();scrollLog()}
}
send.onclick=function(){
 if(busy){ctl.abort();return}
 var task=input.value.trim();if(!task||busy)return;
 input.value='';grow();run(task,mode==='edit',false,true);
};
[].forEach.call(document.querySelectorAll('.aiDrChip'),function(b){
 b.onclick=function(){
  var q=b.dataset.q;
  if(q==='jelaskan'){setMode('ask');run('Jelaskan kode ini singkat dalam bahasa Indonesia.',false)}
  else if(q==='bug'){setMode('edit');run('Cari dan perbaiki bug pada kode ini.',true)}
  else if(q==='rapikan'){setMode('edit');run('Rapikan format kode ini tanpa mengubah perilaku.',true)}
  else if(q==='error'){
   if(!errs.length){bubble('ai','Belum ada error dari preview. Jalankan preview dulu, lalu balik ke sini.');return}
   setMode('edit');run('Perbaiki error preview ini:\n'+errs.join('\n'),true);
  }
 };
});
window.addEventListener('message',function(e){
 var d=e.data;
 if(d&&d.__hpConsole&&d.level==='error'){
  errs.push(JSON.stringify(d.args||d.message||d.msg||d).slice(0,500));errs=errs.slice(-5);
 }
});
var refresh=$('refreshBtn');
if(refresh)refresh.addEventListener('click',function(){errs=[]});
window.__hpAI=openDrawer;
})();
