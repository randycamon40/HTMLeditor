(function(){
var $=function(i){return document.getElementById(i)},code=$('codeArea'),card=$('aiPane').firstChild,q=card.querySelector('textarea'),out=card.querySelector('.spo-t'),errs=[],job=null,last=null;
card.style.overflow='auto';out.style.overflow='visible';
function btn(t,f,box){var b=document.createElement('button');b.type='button';b.className='btn';b.textContent=t;b.onclick=f;(box||bar).appendChild(b);return b}
var bar=document.createElement('div');bar.style.cssText='display:grid;grid-template-columns:repeat(2,1fr);gap:8px';card.insertBefore(bar,q);
function set(v){code.value=v;code.dispatchEvent(new Event('input',{bubbles:true}))}
async function run(task,edit){var c=__hpAIApi.cfg();apply.hidden=true;job=null;if(!c.key||!c.model){out.textContent='Atur API key dan model di Setelan dulu.';return}
 var all=code.value,a=code.selectionStart,z=code.selectionEnd,sel=a!==z,text=sel?all.slice(a,z):all,file=__hpCur();if(!sel){a=0;z=all.length}
 if(edit&&text.length>60000){out.textContent='Terlalu panjang. Seleksi bagian yang mau diubah dulu.';return}
 out.textContent='Berpikir…';try{var r=await __hpAIApi.ask(c,task+(edit?'\nBalas HANYA satu blok kode ``` berisi pengganti utuh untuk kode berikut.':'')+'\n\n'+text.slice(0,60000));
 if(!edit){out.textContent=r;return}var m=r.match(/```[^\n]*\n([\s\S]*)\n```/);if(!m){out.textContent=r;return}
 job={file:file,all:all,next:all.slice(0,a)+m[1]+all.slice(z)};var x=text.split('\n'),y=m[1].split('\n'),s=0,e=0;while(s<x.length&&s<y.length&&x[s]===y[s])s++;while(e<x.length-s&&e<y.length-s&&x[x.length-1-e]===y[y.length-1-e])e++;
 out.textContent='Pratinjau perubahan:\n'+x.slice(s,x.length-e).map(function(l){return'- '+l}).concat(y.slice(s,y.length-e).map(function(l){return'+ '+l})).join('\n');apply.hidden=false}catch(err){out.textContent='Gagal: '+err.message}}
btn('Jelaskan',function(){run('Jelaskan kode ini singkat dalam bahasa Indonesia.')});
btn('Cari bug',function(){run('Cari dan perbaiki bug pada kode ini.',true)});
btn('Rapikan',function(){run('Rapikan format kode ini tanpa mengubah perilaku.',true)});
btn('Perbaiki error preview',function(){if(!errs.length){out.textContent='Belum ada error dari preview. Jalankan preview dulu.';return}run('Perbaiki error ini:\n'+errs.join('\n'),true)});
btn('Ubah sesuai perintah',function(){if(q.value.trim())run(q.value,true);else out.textContent='Tulis perintahnya dulu.'});
btn('Batalkan perubahan AI',function(){if(last&&last.file===__hpCur()&&code.value===last.next){set(last.all);last=null;out.textContent='Perubahan AI dibatalkan.'}else out.textContent='Tidak bisa otomatis. Pakai Riwayat versi lokal di Lainnya.'});
var apply=btn('Terapkan',function(){if(!job||job.file!==__hpCur()||code.value!==job.all){out.textContent='File sudah berubah, minta ulang ke AI.';apply.hidden=true;return}__hpSnap();set(job.next);last=job;job=null;apply.hidden=true;out.textContent='Diterapkan.'},card);
apply.className='btn primary';apply.hidden=true;card.insertBefore(apply,out);
window.addEventListener('message',function(e){var d=e.data;if(d&&d.__hpConsole&&d.level==='error'){errs.push(JSON.stringify(d.args||d.message||d.msg||d).slice(0,500));errs=errs.slice(-5)}});
$('refreshBtn').addEventListener('click',function(){errs=[]});
/* pesan commit dari AI */
var ok=$('askOk'),gen=document.createElement('button');gen.type='button';gen.className='btn';gen.textContent='Buat dengan AI';ok.parentNode.insertBefore(gen,ok);
new MutationObserver(function(){gen.hidden=$('askT').textContent!=='Pesan commit'}).observe($('ask'),{attributes:true,attributeFilter:['hidden']});
gen.onclick=async function(){var c=__hpAIApi.cfg(),inp=$('askI');if(!c.key||!c.model){gen.textContent='Atur AI di Setelan';return}gen.disabled=true;try{inp.value=(await __hpAIApi.ask(c,'Tulis SATU baris pesan commit bahasa Indonesia, tanpa tanda kutip, untuk perubahan ini:\n'+__hpDiffText())).trim().split('\n')[0];gen.textContent='Buat dengan AI'}catch(e){gen.textContent='Gagal, coba lagi'}gen.disabled=false};
})();
