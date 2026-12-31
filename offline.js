// Saves the map on this device so it opens without a signal, and says so once it has.
if('serviceWorker' in navigator){const sw=navigator.serviceWorker,had=!!sw.controller;
 if(had)document.getElementById('msg').textContent='Opening the saved map…';
 addEventListener('load',()=>sw.register('sw.js').then(()=>sw.ready).then(()=>{
  document.getElementById('offl').textContent='The map is saved on this device and opens without a signal.';
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  if(!had){const n=document.getElementById('saved');n.textContent='Map saved. It now opens without a signal.';n.classList.add('on');setTimeout(()=>n.classList.remove('on'),6000)}
 }).catch(()=>{document.getElementById('offl').textContent='The map is not saved on this device yet. Open it once with a good signal.'}))}
