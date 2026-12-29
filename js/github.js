(function() {
  try {
    var mode = localStorage.getItem('hp_theme_mode') || 'dark';
    var resolved = mode;
    if (mode === 'auto') {
      resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', resolved);
  } catch(e) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
})();
(function(){
  var K='hp_gh_token';
  var GH_HIST_KEY='hp_gh_url_history';
  var ghState={shaMap:{},lastPulled:{owner:'',repo:'',branch:'',path:'',sha:''},savedPath:'',urlHistory:loadUrlHistory()};

  window.getGitHubToken=function(){
    try{return String(localStorage.getItem(K)||'').trim();}catch(e){return '';}
  };

  function loadUrlHistory(){
    try{
      var raw=localStorage.getItem(GH_HIST_KEY);
      var arr=raw?JSON.parse(raw):[];
      return Array.isArray(arr)?arr.filter(Boolean).slice(0,6):[];
    }catch(e){return [];}
  }

  function saveUrlHistory(u){
    var clean=String(u||'').trim();
    if(!clean)return;
    var cur=loadUrlHistory().filter(function(item){return item!==clean;});
    cur.unshift(clean);
    ghState.urlHistory=cur.slice(0,6);
    try{localStorage.setItem(GH_HIST_KEY,JSON.stringify(ghState.urlHistory));}catch(e){}
    renderUrlHistory();
  }

  function renderUrlHistory(){
    var hSel=document.getElementById('ghUrlHistory');
    var clrBtn=document.getElementById('ghClearUrlHistoryBtn');
    var uInp=document.getElementById('ghUrlInput');
    if(!hSel&&uInp&&uInp.parentNode){
      var row=document.createElement('div');
      row.className='gh-row';
      hSel=document.createElement('select');
      hSel.id='ghUrlHistory';
      hSel.className='gh-ctrl gh-flex';
      hSel.addEventListener('change',function(){
        if(!hSel.value)return;
        if(uInp){uInp.value=hSel.value;uInp.dispatchEvent(new Event('input',{bubbles:true}));}
        scanFiles();
      });
      clrBtn=document.createElement('button');
      clrBtn.type='button';
      clrBtn.id='ghClearUrlHistoryBtn';
      clrBtn.className='gh-btn gh-btn-icon gh-danger';
      clrBtn.title='Hapus riwayat URL scan';
      clrBtn.textContent='✕';
      clrBtn.addEventListener('click',function(){
        ghState.urlHistory=[];
        try{localStorage.removeItem(GH_HIST_KEY);}catch(e){}
        renderUrlHistory();
        setStatus('Riwayat URL dihapus');
      });
      row.appendChild(hSel);
      row.appendChild(clrBtn);
      uInp.parentNode.insertBefore(row,uInp);
    }
    if(!hSel)return;
    var list=ghState.urlHistory||loadUrlHistory();
    hSel.innerHTML='<option value="">-- Riwayat URL scan ('+list.length+') --</option>';
    list.forEach(function(item){
      var opt=document.createElement('option');
      opt.value=item;
      opt.textContent=item;
      hSel.appendChild(opt);
    });
    if(clrBtn){
      clrBtn.disabled=list.length===0;
      clrBtn.style.opacity=list.length===0?'0.45':'1';
    }
  }

  function syncTargetSummary(){
    var sumEl=document.getElementById('ghTargetSummary');
    if(!sumEl)return;
    var rVal=((document.getElementById('ghTargetRepo')||{}).value||'').trim();
    var bVal=((document.getElementById('ghTargetBranch')||{}).value||'').trim()||'main';
    var pVal=((document.getElementById('ghTargetPath')||{}).value||'').trim().replace(/^\/+/,'');
    if(!rVal&&!pVal){
      sumEl.textContent='Target: belum diatur';
      return;
    }
    sumEl.textContent='Target: '+(rVal||'-')+' @ '+bVal+' -> '+(pVal||'(path kosong)');
  }

  function parseUrl(u){
    var raw=String(u||'').trim();
    if(!raw)return null;
    var m=raw.match(/^https?:\/\/github\.com\/([^\/\s#?]+)\/([^\/\s#?]+)(?:\/(?:tree|blob)\/([^\/\s#?]+)(?:\/(.*))?)?/i);
    if(!m)return null;
    return{
      owner:m[1],
      repo:m[2].replace(/\.git$/i,''),
      branch:m[3]||'',
      subPath:(m[4]||'').replace(/^\/+|\/+$/g,'').split('#')[0].split('?')[0]
    };
  }

  function isTextFile(p){
    return /\.(html?|js|mjs|cjs|css|scss|less|txt|md|markdown|json|xml|svg|ya?ml|csv|tsv|ini|env|sh|py|php|ts|tsx|jsx)$/i.test(p);
  }

  function encB64(s){
    var b=new TextEncoder().encode(String(s));
    var bin='';
    for(var i=0;i<b.length;i++)bin+=String.fromCharCode(b[i]);
    return btoa(bin);
  }

  function decB64(b64){
    var clean=String(b64||'').replace(/\s+/g,'');
    var bin;try{bin=atob(clean);}catch(e){return '';}
    var b=new Uint8Array(bin.length);
    for(var i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);
    return new TextDecoder().decode(b);
  }

  function getEditor(){
    return document.getElementById('codeArea')||document.getElementById('toolsCodeArea')||document.querySelector('textarea');
  }

  function setStatus(msg){
    var el=document.getElementById('ghSyncStatus');
    if(el)el.textContent=msg;
  }

  function hdrs(json){
    var h={'Accept':'application/vnd.github+json'};
    var t=typeof window.getGitHubToken==='function'?window.getGitHubToken():'';
    if(t)h['Authorization']='Bearer '+t;
    if(json)h['Content-Type']='application/json';
    return h;
  }

  function syncTargetFields(owner,repo,branch,path){
    var r=document.getElementById('ghTargetRepo');
    var br=document.getElementById('ghTargetBranch');
    var p=document.getElementById('ghTargetPath');
    if(r&&!r.value)r.value=owner+'/'+repo;
    if(br&&!br.value)br.value=branch||'main';
    if(p&&!p.value&&path)p.value=path;
    syncTargetSummary();
  }

  async function scanFiles(){
    var urlInp=document.getElementById('ghUrlInput');
    var sel=document.getElementById('ghFileSelect');
    var info=parseUrl(urlInp?urlInp.value:'');
    if(!info){setStatus('Link tidak valid');return;}
    setStatus('Scanning...');
    try{
      var br=info.branch;
      if(!br){
        var rr=await fetch('https://api.github.com/repos/'+info.owner+'/'+info.repo,{headers:hdrs(false)});
        if(!rr.ok)throw new Error('HTTP '+rr.status);
        var rj=await rr.json();
        br=rj.default_branch||'main';
      }
      var tr=await fetch('https://api.github.com/repos/'+info.owner+'/'+info.repo+'/git/trees/'+encodeURIComponent(br)+'?recursive=1',{headers:hdrs(false)});
      if(!tr.ok)throw new Error('HTTP '+tr.status);
      var tj=await tr.json();
      var extSel=document.getElementById('ghExtFilter');
      if(!extSel&&sel&&sel.parentNode){
        extSel=document.createElement('select');
        extSel.id='ghExtFilter';
        extSel.className='gh-ctrl';
        [['all','Semua ekstensi teks'],['web','HTML / SVG / XML'],['script','JS / TS / Python / PHP'],['style-data','CSS / JSON / YAML / CSV'],['doc','MD / TXT / ENV / INI']].forEach(function(pair){
          var o=document.createElement('option');
          o.value=pair[0];
          o.textContent=pair[1];
          extSel.appendChild(o);
        });
        extSel.addEventListener('change',function(){
          if(urlInp&&urlInp.value.trim())scanFiles();
        });
        sel.parentNode.insertBefore(extSel,sel);
      }
      var extMode=extSel?extSel.value:'all';
      var matchExtGroup=function(p){
        if(extMode==='all')return true;
        if(extMode==='web')return /\.(html?|svg|xml)$/i.test(p);
        if(extMode==='script')return /\.(js|mjs|cjs|ts|tsx|jsx|py|php|sh)$/i.test(p);
        if(extMode==='style-data')return /\.(css|scss|less|json|ya?ml|csv|tsv)$/i.test(p);
        if(extMode==='doc')return /\.(md|markdown|txt|ini|env)$/i.test(p);
        return true;
      };
      var baseList=(tj.tree||[]).filter(function(it){
        if(it.type!=='blob'||!isTextFile(it.path))return false;
        if(info.subPath&&it.path!==info.subPath&&it.path.indexOf(info.subPath+'/')!==0)return false;
        return (it.size||0)<=1500000;
      });
      var list=baseList.filter(function(it){return matchExtGroup(it.path);});
      ghState.shaMap={};
      if(sel){
        sel.innerHTML='<option value="">-- Pilih file teks ('+list.length+'/'+baseList.length+') --</option>';
        list.forEach(function(it){
          ghState.shaMap[info.owner+'/'+info.repo+'@'+br+':'+it.path]=it.sha||'';
          var opt=document.createElement('option');
          opt.value=JSON.stringify({owner:info.owner,repo:info.repo,branch:br,path:it.path});
          opt.textContent=it.path+' ('+br+')';
          sel.appendChild(opt);
        });
        if(info.subPath&&isTextFile(info.subPath)){
          for(var i=0;i<sel.options.length;i++){
            if(sel.options[i].value&&sel.options[i].value.indexOf(info.subPath)!==-1){
              sel.selectedIndex=i;
              break;
            }
          }
        }
      }
      if(urlInp&&urlInp.value.trim())saveUrlHistory(urlInp.value.trim());
      var initialPath=isTextFile(info.subPath)?info.subPath:'';
      ghState.savedPath=initialPath;
      syncTargetFields(info.owner,info.repo,br,initialPath);
      setStatus(list.length+'/'+baseList.length+' file');
    }catch(e){
      setStatus('Scan gagal: '+(e&&e.message?e.message:e));
    }
  }

  async function pullFile(){
    var sel=document.getElementById('ghFileSelect');
    var urlInp=document.getElementById('ghUrlInput');
    var meta=null;
    if(sel&&sel.value){try{meta=JSON.parse(sel.value);}catch(e){}}
    if(!meta){
      var info=parseUrl(urlInp?urlInp.value:'');
      if(info&&info.subPath)meta={owner:info.owner,repo:info.repo,branch:info.branch||'',path:info.subPath};
    }
    if(!meta||!meta.path){setStatus('Pilih file dulu');return;}
    var curEd=getEditor();
    if(curEd&&String(curEd.value||'').trim().length>0){
      var okPull=await appConfirm({title:'Timpa Isi Editor?',message:'Di editor masih ada kode. Lanjut Pull dan timpa isi editor dengan "'+meta.path+'"?',okText:'Pull & Timpa',cancelText:'Batal',danger:true});
      if(!okPull){
        setStatus('Pull dibatalkan');
        return;
      }
    }
    setStatus('Pulling...');
    try{
      var br=meta.branch||'main';
      var api='https://api.github.com/repos/'+meta.owner+'/'+meta.repo+'/contents/'+meta.path.split('/').map(encodeURIComponent).join('/')+'?ref='+encodeURIComponent(br);
      var res=await fetch(api,{headers:hdrs(false)});
      if(!res.ok)throw new Error('HTTP '+res.status);
      var data=await res.json();
      var txt=decB64(data.content||'');
      var ed=getEditor();
      if(ed){ed.value=txt;ed.dispatchEvent(new Event('input',{bubbles:true}));}
      var finalPath=data.path||meta.path||'';
      var pullSha=data.sha||'';
      ghState.lastPulled={owner:meta.owner,repo:meta.repo,branch:br,path:finalPath,sha:pullSha};
      if(pullSha)ghState.shaMap[meta.owner+'/'+meta.repo+'@'+br+':'+finalPath]=pullSha;
      var rSet=document.getElementById('ghTargetRepo');
      var bSet=document.getElementById('ghTargetBranch');
      var pSet=document.getElementById('ghTargetPath');
      if(rSet&&meta.owner&&meta.repo)rSet.value=meta.owner+'/'+meta.repo;
      if(bSet&&br)bSet.value=br;
      if(pSet&&finalPath){pSet.value=finalPath;ghState.savedPath=finalPath;}
      syncTargetSummary();
      setStatus('Pulled: '+finalPath+(pullSha?' ['+pullSha.slice(0,7)+']':''));
    }catch(e){
      setStatus('Pull gagal: '+(e&&e.message?e.message:e));
    }
  }

  async function pushFile(){
    var tok=typeof window.getGitHubToken==='function'?window.getGitHubToken():'';
    if(!tok){setStatus('Token wajib diisi');return;}
    var rRaw=(document.getElementById('ghTargetRepo')||{}).value||'';
    var parts=rRaw.trim().replace(/^https?:\/\/github\.com\//i,'').replace(/\.git$/i,'').split('/').filter(Boolean);
    if(parts.length<2){setStatus('Target repo invalid');return;}
    var owner=parts[0],repo=parts[1];
    var brRaw=((document.getElementById('ghTargetBranch')||{}).value||'').trim();
    var p=((document.getElementById('ghTargetPath')||{}).value||'').trim().replace(/^\/+/,'');
    if(!p){setStatus('Path tujuan kosong');return;}
    var msg=((document.getElementById('ghCommitMsg')||{}).value||'').trim()||('Update '+p);
    var ed=getEditor();
    if(!ed){setStatus('Editor tidak ditemukan');return;}
    setStatus('Pushing...');
    try{
      var br=brRaw;
      if(!br){
        var rr=await fetch('https://api.github.com/repos/'+owner+'/'+repo,{headers:hdrs(false)});
        if(rr.ok){var rj=await rr.json();br=rj.default_branch||'main';}
        else{br='main';}
      }
      var api='https://api.github.com/repos/'+owner+'/'+repo+'/contents/'+p.split('/').map(encodeURIComponent).join('/');
      var sha='';
      var chk=await fetch(api+'?ref='+encodeURIComponent(br),{headers:hdrs(false)});
      var exists=false;
      if(chk.ok){var ex=await chk.json();sha=ex.sha||'';exists=Boolean(sha||(ex&&ex.type==='file'));}
      if(!sha){var mapKey=owner+'/'+repo+'@'+br+':'+p;sha=(ghState.shaMap&&ghState.shaMap[mapKey])||((ghState.lastPulled&&ghState.lastPulled.owner===owner&&ghState.lastPulled.repo===repo&&ghState.lastPulled.branch===br&&ghState.lastPulled.path===p&&ghState.lastPulled.sha)||'');}
      var lp=ghState.lastPulled||{};
      var sameAsPulled=(lp.owner===owner&&lp.repo===repo&&lp.branch===br&&lp.path===p);
      var warnText=exists?('File sudah ada di GitHub dan akan ditimpa:\n'+owner+'/'+repo+' ('+br+') -> '+p+'\n\nLanjutkan Push?'):(!sameAsPulled?'File belum pernah di-pull dari lokasi ini:\n'+owner+'/'+repo+' ('+br+') -> '+p+'\n\nBuat/Push file ini ke GitHub?':'');
      if(warnText){
        var okPush=await appConfirm({title:'Konfirmasi Push GitHub',message:warnText,okText:'Push',cancelText:'Batal',danger:true});
        if(!okPush){setStatus('Push dibatalkan');return;}
      }
      var body={message:msg,content:encB64(ed.value),branch:br};
      if(sha)body.sha=sha;
      var put=await fetch(api,{method:'PUT',headers:hdrs(true),body:JSON.stringify(body)});
      if(!put.ok){var et=await put.text();throw new Error('HTTP '+put.status+' '+et.slice(0,90));}
      var putJson=null;
      try{putJson=await put.json();}catch(e){}
      var newSha=(putJson&&putJson.content&&putJson.content.sha)?putJson.content.sha:'';
      if(newSha){
        ghState.shaMap[owner+'/'+repo+'@'+br+':'+p]=newSha;
        if(ghState.lastPulled&&ghState.lastPulled.owner===owner&&ghState.lastPulled.repo===repo&&ghState.lastPulled.branch===br&&ghState.lastPulled.path===p){
          ghState.lastPulled.sha=newSha;
        }
      }
      setStatus('Pushed: '+owner+'/'+repo+'/'+p+(newSha?' ['+newSha.slice(0,7)+']':''));
      if(document.getElementById('ghCommitMsg'))document.getElementById('ghCommitMsg').value='';
    }catch(e){
      setStatus('Push gagal: '+(e&&e.message?e.message:e));
    }
  }

  function initToken(){
    var inp=document.getElementById('ghTokenInput');
    var st=document.getElementById('ghTokenStatus');
    var saveB=document.getElementById('ghSaveTokenBtn');
    var clrB=document.getElementById('ghClearTokenBtn');

    function syncStatus(){
      var t=window.getGitHubToken();
      if(inp&&document.activeElement!==inp)inp.value=t;
      if(st)st.textContent=t?'Token aktif':'Belum tersimpan';
    }

    if(saveB){
      saveB.addEventListener('click',function(){
        var val=inp?String(inp.value||'').trim():'';
        try{
          if(val)localStorage.setItem(K,val);
          else localStorage.removeItem(K);
          syncStatus();
          if(st&&val)st.textContent='Token tersimpan';
        }catch(e){
          if(st)st.textContent='Gagal: '+(e&&e.message?e.message:String(e));
        }
      });
    }

    if(clrB){
      clrB.addEventListener('click',function(){
        try{localStorage.removeItem(K);}catch(e){}
        if(inp)inp.value='';
        syncStatus();
      });
    }

    var togB=document.getElementById('ghToggleTokenBtn');
    if(inp&&inp.parentNode&&!togB){
      togB=document.createElement('button');
      togB.type='button';
      togB.id='ghToggleTokenBtn';
      togB.className='gh-btn gh-btn-icon';
      togB.title='Tampilkan / sembunyikan token';
      var syncMask=function(){
        var isPass=(inp.type==='password');
        togB.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'+(isPass?'':'<path d="M4 4l16 16"/>')+'</svg>';
        togB.setAttribute('aria-pressed',String(!isPass));
      };
      if(!inp.type||inp.type==='text')inp.type='password';
      syncMask();
      togB.addEventListener('click',function(){
        try{inp.type=(inp.type==='password')?'text':'password';}catch(e){}
        syncMask();
        inp.focus();
      });
      inp.parentNode.appendChild(togB);
    }

    var testB=document.getElementById('ghTestTokenBtn');
    var actRow=document.getElementById('ghTokenActions');
    if(actRow&&!testB){
      testB=document.createElement('button');
      testB.type='button';
      testB.id='ghTestTokenBtn';
      testB.className='gh-btn';
      testB.textContent='Cek Token';
      testB.title='Cek validitas token GitHub PAT dan info akun';
      testB.addEventListener('click',async function(){
        var rawTok=inp?String(inp.value||'').trim():'';
        var tok=rawTok||(typeof window.getGitHubToken==='function'?window.getGitHubToken():'');
        if(!tok){if(st)st.textContent='Token kosong';return;}
        testB.disabled=true;
        testB.style.opacity='0.6';
        if(st)st.textContent='Mengecek token...';
        try{
          var res=await fetch('https://api.github.com/user',{headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+tok}});
          if(!res.ok)throw new Error('HTTP '+res.status);
          var u=await res.json();
          var rem=res.headers.get('x-ratelimit-remaining');
          var namePart=u.login?('@'+u.login+(u.name?' ('+u.name+')':'')):'Token valid';
          var ratePart=(rem!==null&&rem!==undefined&&rem!=='')?' · sisa '+rem:'';
          if(st)st.textContent='Valid: '+namePart+ratePart;
        }catch(e){
          if(st)st.textContent='Token tidak valid ('+(e&&e.message?e.message:String(e))+')';
        }finally{
          testB.disabled=false;
          testB.style.opacity='1';
        }
      });
      actRow.appendChild(testB);
    }

    syncStatus();
  }

  function bind(){
    var sb=document.getElementById('ghScanBtn');
    var pl=document.getElementById('ghPullBtn');
    var ps=document.getElementById('ghPushBtn');
    var sl=document.getElementById('ghFileSelect');
    var uInp=document.getElementById('ghUrlInput');
    var rEl=document.getElementById('ghTargetRepo');
    var bEl=document.getElementById('ghTargetBranch');
    var pEl=document.getElementById('ghTargetPath');

    if(uInp){
      uInp.addEventListener('keydown',function(ev){
        if(ev.key==='Enter'){ev.preventDefault();scanFiles();}
      });
      uInp.addEventListener('input',function(){
        if(!uInp.value.trim()){
          if(sl)sl.selectedIndex=0;
          ghState.shaMap={};
          setStatus('Siap');
        }
      });
    }

    if(sl&&!sl.dataset.ghBound){
      sl.dataset.ghBound='1';
      sl.addEventListener('change',function(){
        if(!sl.value)return;
        try{
          var m=JSON.parse(sl.value);
          if(rEl&&m.owner&&m.repo)rEl.value=m.owner+'/'+m.repo;
          if(bEl&&m.branch)bEl.value=m.branch;
          if(pEl&&m.path){pEl.value=m.path;ghState.savedPath=m.path;}
          syncTargetSummary();
        }catch(e){}
      });
    }

    if(sb)sb.addEventListener('click',scanFiles);
    if(pl)pl.addEventListener('click',pullFile);
    if(ps)ps.addEventListener('click',pushFile);

    if(rEl){
      var prevRepo='';
      var onRepoChg=function(){
        var curRepo=rEl.value.trim();
        if(!pEl){syncTargetSummary();return;}
        var orig=(ghState.lastPulled&&ghState.lastPulled.owner&&ghState.lastPulled.repo)?(ghState.lastPulled.owner+'/'+ghState.lastPulled.repo):'';
        if(orig&&curRepo!==orig){
          if(prevRepo===orig&&pEl.value)ghState.savedPath=pEl.value;
          if(prevRepo===orig)pEl.value='';
        }else if(orig&&curRepo===orig&&ghState.savedPath&&!pEl.value){
          pEl.value=ghState.savedPath;
        }
        prevRepo=curRepo;
        syncTargetSummary();
      };
      rEl.addEventListener('change',onRepoChg);
      rEl.addEventListener('input',onRepoChg);

      if(rEl.parentNode&&!document.getElementById('ghTargetActions')){
        var actRow=document.createElement('div');
        actRow.id='ghTargetActions';
        actRow.className='gh-row';

        var resBtn=document.createElement('button');
        resBtn.type='button';
        resBtn.id='ghRestorePulledBtn';
        resBtn.className='gh-btn gh-flex';
        resBtn.textContent='↺ Pulled';
        resBtn.title='Isi ulang Target Push dari Pull terakhir';

        var copyTgtBtn=document.createElement('button');
        copyTgtBtn.type='button';
        copyTgtBtn.id='ghCopyTargetBtn';
        copyTgtBtn.className='gh-btn';
        copyTgtBtn.textContent='Salin Target';
        copyTgtBtn.title='Salin lokasi repo, branch, dan path target';

        var clrBtn=document.createElement('button');
        clrBtn.type='button';
        clrBtn.id='ghClearTargetBtn';
        clrBtn.className='gh-btn gh-danger';
        clrBtn.textContent='✕ Kosongkan';
        clrBtn.title='Kosongkan field Target Push';

        var syncResState=function(){
          var lp=ghState.lastPulled||{};
          var ok=Boolean(lp.owner&&lp.repo&&lp.path);
          resBtn.disabled=!ok;
          resBtn.style.opacity=ok?'1':'0.45';
        };

        resBtn.addEventListener('click',function(){
          var lp=ghState.lastPulled||{};
          if(!lp.owner||!lp.repo||!lp.path){setStatus('Belum ada data Pull');return;}
          rEl.value=lp.owner+'/'+lp.repo;
          if(bEl)bEl.value=lp.branch||'main';
          if(pEl){pEl.value=lp.path;ghState.savedPath=lp.path;}
          prevRepo=rEl.value.trim();
          syncTargetSummary();
          setStatus('Target diset ke Pull terakhir');
        });

        copyTgtBtn.addEventListener('click',function(){
          var rVal=(rEl.value||'').trim();
          var bVal=((bEl&&bEl.value)||'main').trim();
          var pVal=((pEl&&pEl.value)||'').trim().replace(/^\/+/,'');
          if(!rVal&&!pVal){setStatus('Target kosong');return;}
          var spec=(rVal||'-')+'@'+bVal+(pVal?':'+pVal:'');
          if(navigator.clipboard&&navigator.clipboard.writeText){
            navigator.clipboard.writeText(spec).then(function(){setStatus('Target disalin');}).catch(function(){setStatus(spec);});
          }else{
            setStatus(spec);
          }
        });

        clrBtn.addEventListener('click',function(){
          rEl.value='';
          if(bEl)bEl.value='';
          if(pEl)pEl.value='';
          prevRepo='';
          syncTargetSummary();
          setStatus('Target Push dikosongkan');
        });

        actRow.style.flexWrap='wrap';
        actRow.appendChild(resBtn);
        actRow.appendChild(copyTgtBtn);
        actRow.appendChild(clrBtn);
        var targetGrid=rEl.closest('.gh-grid-2')||rEl;
        targetGrid.insertAdjacentElement('afterend',actRow);

        if(sl)sl.addEventListener('change',syncResState);
        if(pl)pl.addEventListener('click',function(){setTimeout(syncResState,600);});
        syncResState();
      }
    }

    if(bEl)bEl.addEventListener('input',syncTargetSummary);
    if(pEl)pEl.addEventListener('input',syncTargetSummary);

    var defRepoUrl='https://github.com/randycamon40?tab=repositories';
    if(uInp&&!String(uInp.value||'').trim()){
      uInp.value='';
      uInp.dispatchEvent(new Event('input',{bubbles:true}));
    }

    if(uInp&&uInp.parentNode&&!document.getElementById('ghRepoHelperRow')){
      var hRow=document.createElement('div');
      hRow.id='ghRepoHelperRow';
      hRow.className='gh-row';

      var rPick=document.createElement('select');
      rPick.id='ghRepoPicker';
      rPick.className='gh-ctrl gh-flex';
      rPick.innerHTML='<option value="">-- Muat daftar repo (randycamon40) --</option>';

      var loadBtn=document.createElement('button');
      loadBtn.type='button';
      loadBtn.id='ghLoadReposBtn';
      loadBtn.className='gh-btn';
      loadBtn.textContent='List Repo';
      loadBtn.title='Ambil daftar repository akun';

      var webBtn=document.createElement('a');
      webBtn.id='ghOpenAllReposLink';
      webBtn.className='gh-btn gh-link';
      webBtn.href=defRepoUrl;
      webBtn.target='_blank';
      webBtn.rel='noopener noreferrer';
      webBtn.textContent='Buka Web';
      webBtn.title='Buka daftar semua repo di browser';

      loadBtn.addEventListener('click',async function(){
        var tok=(typeof window.getGitHubToken==='function')?window.getGitHubToken():'';
        var apiUrl=tok?'https://api.github.com/user/repos?per_page=100&sort=updated':'https://api.github.com/users/randycamon40/repos?per_page=100&sort=updated';
        loadBtn.disabled=true;
        loadBtn.style.opacity='0.6';
        setStatus('Memuat daftar repo...');
        try{
          var res=await fetch(apiUrl,{headers:hdrs(false)});
          if(!res.ok)throw new Error('HTTP '+res.status);
          var repos=await res.json();
          if(!Array.isArray(repos))throw new Error('Format respon tidak valid');
          rPick.innerHTML='<option value="">-- Pilih repo ('+repos.length+') --</option>';
          repos.forEach(function(rp){
            if(!rp||!rp.html_url)return;
            var opt=document.createElement('option');
            opt.value=rp.html_url;
            opt.textContent=(rp.full_name||rp.name)+(rp.private?' [priv]':'');
            rPick.appendChild(opt);
          });
          setStatus(repos.length+' repo dimuat');
        }catch(e){
          setStatus('Gagal muat repo: '+(e&&e.message?e.message:e));
        }finally{
          loadBtn.disabled=false;
          loadBtn.style.opacity='1';
        }
      });

      rPick.addEventListener('change',function(){
        if(!rPick.value)return;
        if(uInp){uInp.value=rPick.value;uInp.dispatchEvent(new Event('input',{bubbles:true}));}
        scanFiles();
      });

      hRow.appendChild(rPick);
      hRow.appendChild(loadBtn);
      hRow.appendChild(webBtn);
      uInp.insertAdjacentElement('afterend',hRow);
    }

    renderUrlHistory();
    syncTargetSummary();
  }

  function onReady(){
    initToken();
    bind();
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',onReady);
  else onReady();
})();
