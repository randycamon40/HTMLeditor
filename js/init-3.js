/* split: tombol preview pindah ke layar kiri; kembali ke kanan saat portrait atau layar penuh */
(function(){
var b=document.body,pane=document.getElementById('panel-preview'),tb=pane.querySelector('.preview-toolbar'),main=document.querySelector('.app-main'),box=document.createElement('div');
box.id='pvBar';main.parentNode.insertBefore(box,main);
function place(){var left=b.classList.contains('split')&&!b.classList.contains('preview-fs')&&!b.classList.contains('zen');
 if(left){if(tb.parentNode!==box)box.appendChild(tb)}else if(tb.parentNode!==pane)pane.insertBefore(tb,pane.firstChild)}
new MutationObserver(place).observe(b,{attributes:true,attributeFilter:['class']});place();
})();
