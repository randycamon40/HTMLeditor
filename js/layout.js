(function(){
var $=function(i){return document.getElementById(i)};
function mk(t,f){var b=document.createElement('button');b.type='button';b.className='btn';b.textContent=t;b.onclick=f;return b}
var row=document.createElement('div');row.id='prRow';
var more=mk('Impor & cadangan ▾',function(){__hpSheet('Impor & cadangan',[['Import ZIP',function(){$('prZip').click()}],['Clone repo GitHub',function(){__hpCloneAsk()}],['Cadangkan semua project',function(){__hpBackup()}],['Pulihkan cadangan',function(){__hpRestore()}]])});
var filter=mk('Filter: Semua ▾',function(){__hpSheet('Tampilkan project',[['Semua','all'],['Favorit','fav'],['Sampah','trash']].map(function(x){return[x[0],function(){filter.textContent='Filter: '+x[0]+' ▾';$('prTabs').querySelector('[data-m="'+x[1]+'"]').click()}]}))});
row.append(more,filter);$('prNew').parentNode.after(row);
})();
