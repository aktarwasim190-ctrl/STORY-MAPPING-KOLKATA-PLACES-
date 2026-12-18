// Optional 3D map. OpenFreeMap Liberty provides OSM-derived building extrusions.
const City3D = (() => {
  let instance = null, loaded = false, boot = null, pendingLoad = null, pins = [], line = [], pinData = [], selected = -1;
  let pick = () => {}, visible = false, camera = null, routeColor = '#26789b';
  const el = () => document.getElementById('map3d');
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function script() {
    if (window.maplibregl) return Promise.resolve();
    if (boot) return boot;
    boot = new Promise((resolve,reject) => {
      const css = document.createElement('link');
      css.rel='stylesheet'; css.href='https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css';
      document.head.append(css);
      const js=document.createElement('script');
      js.src='https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js';
      let timer=setTimeout(()=>{js.remove();reject(new Error('3D library timed out'));},18000);
      js.onload=()=>{clearTimeout(timer);window.maplibregl?resolve():reject(new Error('3D library unavailable'));};
      js.onerror=()=>{clearTimeout(timer);js.remove();reject(new Error('3D library unavailable'));};
      document.head.append(js);
    }).catch(e=>{boot=null;throw e});
    return boot;
  }
  function syncPins() {
    if (!instance || !loaded) return;
    pins.forEach(p=>p.remove()); pins=[];
    pinData.forEach(f => {
      const b=document.createElement('button');
      b.type='button'; b.className='city-pin'+(f.i===selected?' selected':'');
      b.style.setProperty('--pin',f.color); b.title=f.name; b.setAttribute('aria-label',f.name);
      const icon=document.createElement('i'); icon.className='fa-solid '+f.icon; icon.setAttribute('aria-hidden','true'); b.append(icon);
      b.addEventListener('click',e=>{e.stopPropagation();pick(f.i)});
      pins.push(new maplibregl.Marker({element:b,anchor:'center'}).setLngLat(f.coords).addTo(instance));
    });
  }
  function syncRoute() {
    if(!instance||!loaded) return;
    const src=instance.getSource('kolkata-route');
    if(src) src.setData({type:'FeatureCollection',features:line.length>1?[{type:'Feature',geometry:{type:'LineString',coordinates:line},properties:{}}]:[]});
    if(instance.getLayer('kolkata-route-line')) instance.setPaintProperty('kolkata-route-line','line-color',routeColor);
  }
  function focus(coords, immediate=false) {
    camera=coords;
    if(!instance||!loaded||!visible)return;
    instance.easeTo({center:coords,zoom:16.35,pitch:55,bearing: -18,duration:immediate||reduce()?0:1000});
  }
  function fit(coords, isRoute=false) {
    if(!instance||!loaded||!coords.length) return;
    if(coords.length===1){focus(coords[0]);return;}
    let bounds=new maplibregl.LngLatBounds();
    coords.forEach(c=>bounds.extend(c));
    instance.fitBounds(bounds,{padding:{top:145,left:65,right:65,bottom:75},maxZoom:isRoute?15.5:14,pitch:isRoute?37:18,bearing:0,duration:reduce()?0:850});
  }
  function ensureLayers() {
    const style=instance.getStyle();
    if(!style.layers.some(l=>l.type==='fill-extrusion' && l['source-layer']==='building')){
      const source=Object.keys(style.sources).find(k=>style.sources[k].type==='vector');
      if(source){
        const before=style.layers.find(l=>l.type==='symbol' && l.layout?.['text-field'])?.id;
        instance.addLayer({
          id:'kolkata-buildings',type:'fill-extrusion',source,'source-layer':'building',minzoom:14.8,
          filter:['all',['!=',['get','hide_3d'],true],['has','render_height']],
          paint:{'fill-extrusion-height':['max',0,['to-number',['get','render_height'],0]],'fill-extrusion-base':['max',0,['to-number',['get','render_min_height'],0]],
            'fill-extrusion-color':['interpolate',['linear'],['to-number',['get','render_height'],0],0,'#d6c6ab',30,'#c0b4a0',100,'#94b3c5'],'fill-extrusion-opacity':.94}
        },before);
      }
    }
    instance.addSource('kolkata-route',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
    const labels=instance.getStyle().layers.find(l=>l.type==='symbol'&&l.layout?.['text-field'])?.id;
    instance.addLayer({id:'kolkata-route-outline',type:'line',source:'kolkata-route',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':'#fff','line-width':7,'line-opacity':.85}},labels);
    instance.addLayer({id:'kolkata-route-line',type:'line',source:'kolkata-route',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':routeColor,'line-width':4}},labels);
  }
  async function start(coords) {
    await script();
    if(instance){instance.remove();instance=null;}
    try {
      instance=new maplibregl.Map({container:el(),style:'https://tiles.openfreemap.org/styles/liberty',center:coords,zoom:16.35,pitch:55,bearing:-18,maxPitch:75,minZoom:9,maxZoom:20,antialias:true,attributionControl:{compact:true}});
      instance.addControl(new maplibregl.NavigationControl({visualizePitch:true}),'bottom-right');
      instance.addControl(new maplibregl.ScaleControl({maxWidth:95,unit:'metric'}),'bottom-left');
      await new Promise((resolve,reject)=>{
        let timer=setTimeout(()=>reject(new Error('3D map tiles timed out')),23000);
        const m=instance;
        const error=e=>{if(!m.isStyleLoaded()&&e.error?.message?.includes('WebGL')){clearTimeout(timer);reject(e.error);}};
        m.on('error',error);
        m.once('load',()=>{
          clearTimeout(timer);m.off('error',error);
          if(instance!==m){reject(new Error('3D view cancelled'));return;}
          try{ensureLayers();loaded=true;syncPins();syncRoute();if(visible)focus(camera,true);resolve();}
          catch(e){reject(e);}
        });
      });
    } catch(e) {
      if(instance){instance.remove();instance=null;}
      loaded=false;throw e;
    }
  }
  async function show(coords) {
    visible=true;camera=coords;el().hidden=false;
    if(instance&&loaded){instance.resize();focus(coords);return;}
    if(!pendingLoad) pendingLoad=start(coords).finally(()=>{pendingLoad=null;});
    await pendingLoad;
    if(visible&&instance&&loaded){instance.resize();focus(camera,true);}
  }
  function hide(){visible=false;el().hidden=true;if(instance)instance.stop();}
  return {show,hide,focus,fit,resize(){if(instance&&visible)instance.resize()},north(){if(instance&&loaded)instance.easeTo({bearing:0,pitch:55,duration:reduce()?0:550})},setPins(data,idx,onPick){pinData=data;selected=idx;pick=onPick;syncPins()},setRoute(coords,color){line=coords;routeColor=color;syncRoute()}};
})();
