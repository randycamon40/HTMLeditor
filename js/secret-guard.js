(function(){
var real=window.fetch,re=/(ghp_[A-Za-z0-9]{30,}|github_pat_\w{40,}|AIza[\w-]{35}|AQ\.[\w-]{30,}|sk-or-v1-[a-f0-9]{40,}|gsk_[A-Za-z0-9]{40,}|sk-(proj-)?[A-Za-z0-9]{32,})/;
window.fetch=async function(u,o){var url=String(u&&u.url||u),m=((o&&o.method)||'GET').toUpperCase();
 if(/^https:\/\/api\.github\.com\//.test(url)&&(m==='PUT'||m==='POST')&&o&&typeof o.body==='string'){var t='';try{var j=JSON.parse(o.body);t=j.content||'';if(m==='PUT'||j.encoding==='base64')t=atob(t.replace(/\s/g,''));if(j.tree)t=j.tree.map(function(x){return x.content||''}).join('\n')}catch(e){}
  var hit=t.match(re);if(hit){var msg='Sepertinya ada API key / token di file ini ('+hit[0].slice(0,6)+'…). Tetap push?',yes=window.appConfirm?await appConfirm({message:msg,okText:'Tetap push'}):confirm(msg);if(!yes)throw new Error('Push dibatalkan: ada token di dalam file.')}}
 return real.apply(this,arguments)};
})();
