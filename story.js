'use strict';
const features = touristData.features.slice().sort((a,b)=>Number(a.properties.id)-Number(b.properties.id));
const $=id=>document.getElementById(id);
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const keys=['heritage','culture','river','religious','nature','science','zoo','water','amusement','landmark','shopping','sport'];
const labels={heritage:'Heritage',culture:'Culture & food',river:'River & ghats',religious:'Religious',nature:'Parks & nature',science:'Science & museums',zoo:'Zoo',water:'Water parks',amusement:'Amusement',landmark:'Landmarks',shopping:'Markets',sport:'Sports'};
function classify(p){
  const n=(p.name||'').toLowerCase(),c=(p.category||'').toLowerCase();
  if(n.includes('zoo'))return 'zoo';
  if(c.includes('water park'))return 'water';
  if(c.includes('amusement'))return 'amusement';
  if(c.includes('science')||c.includes('museum & family')||n.includes('planetarium'))return 'science';
  if(c.includes('religious'))return 'religious';
  if(c.includes('ghat')||c.includes('riverside'))return 'river';
  if(c.includes('nature'))return 'nature';
  if(c.includes('food')||c.includes('culture')||n.includes('coffee')||n.includes('park street')||n.includes('zakaria')||n.includes('kumartuli'))return 'culture';
  if(c.includes('shopping'))return 'shopping';
  if(c.includes('sports'))return 'sport';
  if(c.includes('landmark'))return 'landmark';
  return 'heritage';
}
function setTheme(key){
  const t=themeMeta[key]||themeMeta.heritage;
  document.documentElement.style.setProperty('--accent',t.accent);
  document.documentElement.style.setProperty('--accent-rgb',t.rgb);
  return t;
}
const coords=i=>features[i].geometry.coordinates;
const latlng=i=>[coords(i)[1],coords(i)[0]];
const name=i=>features[i].properties.name;
const markerIcon=(key,selected=false)=>L.divIcon({className:'',
  html:`<div style="width:34px;height:34px;border-radius:11px;background:${themeMeta[key].accent};border:3px solid #fff;outline:${selected?'3px solid #876a3a99':'none'};box-shadow:0 4px 12px #0005;display:grid;place-items:center;color:#fff"><i class="fa-solid ${themeMeta[key].icon}" style="font-size:13px"></i></div>`,iconSize:[34,34],iconAnchor:[17,17]});

let map=null, markerLayer=null, markers=[], filtered=features.map((_,i)=>i), currentIndex=0, currentPlaceName='', lastTheme=null;
let mode='2d', modeIntent=0, routeLayer=null, routeCoords=[], routeController=null, routeToken=0, routeColour='#297aa3';
let photoToken=0, galleryToken=0, galleryPhotos=[], searchActive=-1, searchMatches=[];
const photoCache=new Map(), photoPending=new Map();

function status(msg){$('routeChip').textContent=msg}
function reportView(msg){$('viewMessage').textContent=msg;$('viewMessage').hidden=!msg}
function initMap(){
  if(!window.L){reportView('The 2D map library could not load. The place stories are still available.');return;}
  map=L.map('map',{zoomControl:false,preferCanvas:true}).setView([22.5726,88.3639],12);
  const street=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
  const dark=L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',{maxZoom:20,attribution:'© OpenStreetMap contributors © CARTO'});
  L.control.layers({'Street':street,'Dark':dark},null,{position:'bottomright'}).addTo(map);
  L.control.zoom({position:'bottomright'}).addTo(map);
  L.control.scale({position:'bottomleft',imperial:false,maxWidth:100}).addTo(map);
  markerLayer=L.layerGroup().addTo(map);
  street.once('tileerror',()=>{if(mode==='2d')reportView('Some street tiles are unavailable. You can switch map layers or try 3D.');});
}
function renderMarkers(){
  if(markerLayer){
    markerLayer.clearLayers();markers=[];
    filtered.forEach(i=>{
      const f=features[i],m=L.marker(latlng(i),{icon:markerIcon(classify(f.properties),i===currentIndex),keyboard:true,title:name(i),alt:name(i),zIndexOffset:i===currentIndex?400:0}).addTo(markerLayer);
      m.bindTooltip(name(i),{direction:'top',offset:[0,-10]});m.on('click',()=>choosePlace(i,true));markers.push(m);
    });
  }
  CityView.setPins(filtered.map(i=>{
    const t=themeMeta[classify(features[i].properties)];return {i,coords:coords(i),name:name(i),color:t.accent,icon:t.icon};
  }),currentIndex,i=>choosePlace(i,true));
}
function focusPlace(){
  if(mode==='3d')CityView.focus(coords(currentIndex));
  else if(map)map.flyTo(latlng(currentIndex),14.7,{duration:reduced()?0:.75,animate:!reduced()});
}
function overview(){
  const points=filtered.length?filtered:[currentIndex];
  if(mode==='3d'){if(CityView.isSoftware()){changeMode('2d').then(overview);return;}CityView.fit(points.map(coords));}
  else if(map){if(points.length===1){focusPlace();return;}map.fitBounds(L.latLngBounds(points.map(latlng)),{paddingTopLeft:[25,135],paddingBottomRight:[45,65],maxZoom:14,animate:!reduced()});}
}
function fitRoute(){
  if(routeCoords.length<2)return;
  if(mode==='3d'){if(CityView.isSoftware()){changeMode('2d').then(fitRoute);return;}CityView.fit(routeCoords,true);}
  else if(map)map.fitBounds(L.latLngBounds(routeCoords.map(c=>[c[1],c[0]])),{paddingTopLeft:[30,145],paddingBottomRight:[45,80],maxZoom:16,animate:!reduced()});
}
async function changeMode(next){
  if(next==='3d'&&mode==='loading')return;
  const token=++modeIntent;
  if(next==='2d'){
    mode='2d';CityView.hide();$('map3d').hidden=true;$('map').style.visibility='visible';$('cityHint').hidden=true;
    $('view2d').setAttribute('aria-pressed','true');$('view3d').setAttribute('aria-pressed','false');$('place3dBtn').disabled=false;
    reportView('');if(map){map.invalidateSize();focusPlace();}return;
  }
  if(mode==='3d'&&!$('map3d').hidden){CityView.focus(coords(currentIndex));return;}
  mode='loading';$('legend').open=false;$('view3d').setAttribute('aria-pressed','true');$('view2d').setAttribute('aria-pressed','false');
  reportView('Loading 3D city view…');$('place3dBtn').disabled=true;
  try {
    await CityView.show(coords(currentIndex));
    if(token!==modeIntent)return;
    mode='3d';$('map').style.visibility='hidden';$('cityHint').hidden=CityView.isSoftware();reportView('');$('place3dBtn').disabled=false;
    CityView.focus(coords(currentIndex),true);
  }catch(e){
    if(token!==modeIntent)return;
    mode='2d';CityView.hide();$('map').style.visibility='visible';$('cityHint').hidden=true;
    $('view2d').setAttribute('aria-pressed','true');$('view3d').setAttribute('aria-pressed','false');$('place3dBtn').disabled=false;
    reportView('3D is unavailable on this device or connection. The 2D map is ready.');
    if(map){map.invalidateSize();focusPlace();}
  }
}

function clearRoute(){
  routeToken++;if(routeController){routeController.abort();routeController=null;}routeCoords=[];
  if(map&&routeLayer){map.removeLayer(routeLayer);routeLayer=null;}
  CityView.setRoute([],routeColour);$('fitRouteBtn').hidden=true;
}
function setRoute(line,color,dashed=false){
  routeCoords=line;routeColour=color;
  if(map){if(routeLayer)map.removeLayer(routeLayer);routeLayer=L.polyline(line.map(c=>[c[1],c[0]]),{color,weight:4,opacity:.9,dashArray:dashed?'7 9':null}).addTo(map);}
  CityView.setRoute(line,color);$('fitRouteBtn').hidden=false;
}
async function drawRoute(from,to){
  clearRoute();if(from===to)return;
  const token=routeToken, a=coords(from), b=coords(to), color='#247fa8';
  const journey=name(from)+' → '+name(to);
  status(journey+' · finding route…');
  const controller=new AbortController();routeController=controller;
  const timeout=setTimeout(()=>controller.abort(),10000);
  try{
    const url='https://router.project-osrm.org/route/v1/driving/'+a.join(',')+';'+b.join(',')+'?overview=full&geometries=geojson&steps=false';
    const r=await fetch(url,{signal:controller.signal});if(!r.ok)throw new Error('routing unavailable');
    const json=await r.json(), result=json.routes?.[0];if(!result||result.geometry?.coordinates?.length<2)throw new Error('route missing');
    if(token!==routeToken||to!==currentIndex)return;
    setRoute(result.geometry.coordinates,color);
    status(journey+' · '+(result.distance/1000).toFixed(1)+' km · ~'+Math.max(1,Math.round(result.duration/60))+' min by road');
  }catch(e){
    if(token!==routeToken||to!==currentIndex)return;
    setRoute([a,b],color,true);
    status(journey+' · road route unavailable; straight-line connection');
  }finally{clearTimeout(timeout);if(routeController===controller)routeController=null;}
}

const toText=html=>new DOMParser().parseFromString(html||'','text/html').body.textContent.trim();
const normalize=s=>s.toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
async function commonsImages(placeName){
  if(photoCache.has(placeName))return photoCache.get(placeName);
  if(photoPending.has(placeName))return photoPending.get(placeName);
  const request=(async()=>{
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),11000);
    try{
      const params=new URLSearchParams({action:'query',generator:'search',gsrsearch:placeName+' Kolkata',gsrnamespace:'6',gsrlimit:'12',prop:'imageinfo',iiprop:'url|extmetadata|mime',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl',iiurlwidth:'1000',format:'json',origin:'*'});
      const response=await fetch('https://commons.wikimedia.org/w/api.php?'+params,{signal:controller.signal});
      if(!response.ok)throw new Error('Commons unavailable');
      const json=await response.json(), pages=Object.values(json.query?.pages||{});
      const target=normalize(placeName), words=target.split(' ').filter(x=>x.length>2);
      const results=pages.map((p,i)=>{
        const info=p.imageinfo?.[0],title=(p.title||'').replace(/^File:/,'');
        if(!info||!info.thumburl||!/^image\/(jpeg|png|webp)/i.test(info.mime||''))return null;
        const plain=normalize(title),score=(plain.includes(target)?100:0)+words.filter(w=>plain.includes(w)).length*8-i*.1;
        const meta=info.extmetadata||{};
        return {url:info.thumburl,page:info.descriptionurl,title:title.replace(/\.[^.]+$/,''),author:toText(meta.Artist?.value).slice(0,100),license:meta.LicenseShortName?.value||'',score};
      }).filter(Boolean).sort((a,b)=>b.score-a.score).slice(0,4);
      if(results.length)photoCache.set(placeName,results);
      return results;
    }catch(e){return []}finally{clearTimeout(timeout);photoPending.delete(placeName);}
  })();
  photoPending.set(placeName,request);return request;
}
function setPhotoStatus(msg){
  $('hero').classList.remove('loaded');$('hero').classList.add('no-photo');$('photoState').textContent=msg;
  $('heroImage').removeAttribute('src');$('heroImage').alt='';$('imageCredit').textContent='';
}
function creditFor(photo){
  const credit=$('imageCredit');credit.textContent='';
  const a=document.createElement('a');a.href=photo.page||'https://commons.wikimedia.org/';a.target='_blank';a.rel='noopener noreferrer';a.textContent=photo.title;
  credit.append(a,document.createTextNode(' · '+[photo.author,photo.license,'Wikimedia Commons'].filter(Boolean).join(' · ')));
}
function loadPhoto(photo,place,btn){
  const token=++photoToken;setPhotoStatus('Loading photograph…');
  const loader=new Image();loader.decoding='async';
  const timer=setTimeout(()=>{if(token===photoToken&&place===currentPlaceName)setPhotoStatus('Photo unavailable. Try another image.');},12000);
  loader.onload=()=>{
    clearTimeout(timer);if(token!==photoToken||place!==currentPlaceName)return;
    $('heroImage').src=photo.url;$('heroImage').alt=photo.title;$('photoState').textContent='';
    $('hero').classList.remove('no-photo');$('hero').classList.add('loaded');creditFor(photo);
    [...$('gallery').children].forEach(b=>b.setAttribute('aria-pressed',b===btn?'true':'false'));
  };
  loader.onerror=()=>{clearTimeout(timer);if(token===photoToken&&place===currentPlaceName)setPhotoStatus('Photo unavailable. Try another image.');};
  loader.src=photo.url;
}
async function updateGallery(place){
  const token=++galleryToken;photoToken++;galleryPhotos=[];$('gallery').replaceChildren();
  setPhotoStatus('Finding photographs of '+place+'…');
  const photos=await commonsImages(place);
  if(token!==galleryToken||place!==currentPlaceName)return;
  if(!photos.length){setPhotoStatus('No photograph available for this place.');return;}
  galleryPhotos=photos;
  photos.forEach((photo,i)=>{
    const b=document.createElement('button');b.type='button';b.className='thumb';b.title=photo.title;b.setAttribute('aria-label','View photo '+(i+1)+': '+photo.title);b.setAttribute('aria-pressed','false');
    const img=document.createElement('img');img.alt=photo.title;img.decoding='async';img.loading='lazy';
    img.onload=()=>b.classList.add('loaded');img.onerror=()=>{b.classList.add('loaded');img.remove();b.textContent='Unavailable';b.disabled=true;};
    b.append(img);b.onclick=()=>loadPhoto(photo,place,b);$('gallery').append(b);img.src=photo.url;
  });
  loadPhoto(photos[0],place,$('gallery').firstElementChild);
}

function refreshLegend(){
  const grid=$('legendGrid');grid.replaceChildren();
  keys.forEach(key=>{
    const count=features.filter(f=>classify(f.properties)===key).length;if(!count)return;
    const b=document.createElement('button');b.className='legend-item';b.type='button';b.setAttribute('aria-pressed',String($('categoryFilter').value===key));
    const i=document.createElement('i');i.className='fa-solid '+themeMeta[key].icon;i.style.color=themeMeta[key].accent;i.setAttribute('aria-hidden','true');
    const span=document.createElement('span');span.textContent=labels[key];const n=document.createElement('small');n.textContent=count;
    b.append(i,span,n);b.addEventListener('click',()=>applyFilter($('categoryFilter').value===key?'all':key));grid.append(b);
  });
  $('legendCount').textContent=filtered.length+' places';
}
function applyFilter(key){
  $('categoryFilter').value=key;
  filtered=features.map((f,i)=>({f,i})).filter(x=>key==='all'||classify(x.f.properties)===key).map(x=>x.i);
  clearRoute();refreshLegend();renderMarkers();closeSuggestions();
  if(filtered.length&&!filtered.includes(currentIndex))showPlace(filtered[0],false);
  else {refreshCounter();status(filtered.length+' places in '+(key==='all'?'all categories':labels[key]));}
  overview();
}
function refreshCounter(){
  const index=filtered.indexOf(currentIndex);
  $('counter').textContent=(index+1)+' / '+filtered.length;
}
function placeHash(i){return '#place='+encodeURIComponent(String(features[i].properties.id))}
function choosePlace(i,route){
  if(!filtered.includes(i)){
    $('categoryFilter').value='all';filtered=features.map((_,j)=>j);refreshLegend();
  }
  showPlace(i,route);
}
function showPlace(index,withRoute){
  if(!Number.isInteger(index)||index<0||index>=features.length)return;
  const prev=currentIndex,f=features[index],p=f.properties,key=classify(p),t=setTheme(key);
  currentIndex=index;currentPlaceName=p.name;
  clearRoute();
  if(key!==lastTheme&&!reduced())transitionTo(p,key);
  lastTheme=key;
  $('experienceName').textContent=t.label;$('heroLabel').textContent=t.label;$('heroQuote').textContent=t.quote;
  refreshCounter();
  $('categoryText').textContent=p.category||'';$('placeName').textContent=p.name;$('zone').textContent=p.zone||'';
  $('speciality').textContent=p.speciality||'';$('description').textContent=(p.description||'')+' '+travelNote(p,key);
  $('bestTime').textContent=p.best_time||'Not specified';$('coordinates').textContent=latlng(index).map(v=>v.toFixed(4)).join(', ');
  $('directionsLink').href='https://www.openstreetmap.org/?mlat='+latlng(index)[0]+'&mlon='+latlng(index)[1]+'#map=17/'+latlng(index).join('/');
  $('directionsLink').textContent='Open in OpenStreetMap';
  $('storyContent').scrollTop=0;renderAnimation(p,key);updateGallery(p.name);renderMarkers();focusPlace();
  status('Selected · '+p.name);
  if(withRoute&&prev!==index)drawRoute(prev,index);
  try{history.replaceState(null,'',placeHash(index));}catch(e){}
}
function go(step){
  if(!filtered.length)return;
  const pos=Math.max(0,filtered.indexOf(currentIndex));showPlace(filtered[(pos+step+filtered.length)%filtered.length],true);
}
function closeSuggestions(){$('suggestions').hidden=true;$('searchInput').setAttribute('aria-expanded','false');$('searchInput').removeAttribute('aria-activedescendant');searchActive=-1;}
function selectSearch(i){$('searchInput').value=name(i);closeSuggestions();choosePlace(i,true);}
function renderSuggestions(){
  const q=normalize($('searchInput').value);
  if(!q){closeSuggestions();return;}
  searchMatches=features.map((f,i)=>({i,title:normalize(f.properties.name),other:normalize((f.properties.category||'')+' '+(f.properties.zone||''))})).filter(x=>x.title.includes(q)||x.other.includes(q)).sort((a,b)=>Number(b.title.startsWith(q))-Number(a.title.startsWith(q))).slice(0,8).map(x=>x.i);
  const list=$('suggestions');list.replaceChildren();searchActive=-1;$('searchInput').removeAttribute('aria-activedescendant');
  if(!searchMatches.length){const p=document.createElement('p');p.textContent='No matching places.';list.append(p);}
  searchMatches.forEach((i,j)=>{
    const b=document.createElement('button');b.type='button';b.id='place-match-'+j;b.setAttribute('role','option');b.setAttribute('aria-selected','false');
    b.textContent=name(i);const sub=document.createElement('small');sub.textContent=features[i].properties.category+' · '+features[i].properties.zone;b.append(sub);
    b.addEventListener('mousedown',e=>e.preventDefault());b.addEventListener('click',()=>selectSearch(i));list.append(b);
  });
  list.hidden=false;$('searchInput').setAttribute('aria-expanded','true');
}
$('searchInput').addEventListener('input',renderSuggestions);
$('searchInput').addEventListener('focus',renderSuggestions);
$('searchInput').addEventListener('keydown',e=>{
  if(e.key==='Escape'){closeSuggestions();return;}
  if(e.key==='Enter'){e.preventDefault();if(searchMatches.length&&!$('suggestions').hidden)selectSearch(searchMatches[Math.max(0,searchActive)]);return;}
  if(!['ArrowDown','ArrowUp'].includes(e.key)||!searchMatches.length)return;
  e.preventDefault();searchActive=(searchActive+(e.key==='ArrowDown'?1:-1)+searchMatches.length)%searchMatches.length;
  [...$('suggestions').querySelectorAll('button')].forEach((b,j)=>b.setAttribute('aria-selected',String(j===searchActive)));
  $('searchInput').setAttribute('aria-activedescendant','place-match-'+searchActive);
});
document.addEventListener('click',e=>{if(!e.target.closest('.search-wrap'))closeSuggestions();});

$('view2d').onclick=()=>changeMode('2d');$('view3d').onclick=()=>changeMode('3d');$('place3dBtn').onclick=()=>changeMode('3d');
$('focusBtn').onclick=focusPlace;$('overviewBtn').onclick=overview;$('fitRouteBtn').onclick=fitRoute;
$('northBtn').onclick=()=>{if(mode==='3d')CityView.north();else status('2D map is north-up.');};
$('prevBtn').onclick=()=>go(-1);$('nextBtn').onclick=()=>go(1);
$('categoryFilter').onchange=e=>applyFilter(e.target.value);
$('shareBtn').onclick=async()=>{
  try{await navigator.clipboard.writeText(location.href);$('shareBtn').textContent='Link copied';}
  catch(e){$('shareBtn').textContent='Copy URL from address bar';}
  setTimeout(()=>{$('shareBtn').textContent='Copy place link';},2200);
};
keys.forEach(k=>{if(features.some(f=>classify(f.properties)===k)){const option=document.createElement('option');option.value=k;option.textContent=labels[k];$('categoryFilter').append(option);}});
if(window.ResizeObserver)new ResizeObserver(()=>{if(map)map.invalidateSize({pan:false});CityView.resize()}).observe(document.querySelector('.map-shell'));
if(window.innerWidth>1150)$('legend').open=true;
$('searchInput').setAttribute('role','combobox');$('searchInput').setAttribute('aria-autocomplete','list');
initMap();refreshLegend();
const requested=new URLSearchParams(location.hash.slice(1)).get('place');
const initial=features.findIndex(f=>String(f.properties.id)===requested);
showPlace(initial>=0?initial:0,false);
