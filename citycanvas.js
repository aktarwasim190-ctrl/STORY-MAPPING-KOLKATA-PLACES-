// WebGL-independent orthographic city view of real OpenFreeMap vector tiles.
// Minimal Mapbox Vector Tile decoding (protobuf wire format and MVT geometry).
const CityCanvas = (() => {
  const Z=14,N=2**Z,R=6378137;
  const dec=new TextDecoder();
  class Reader{
    constructor(bytes){this.b=bytes;this.i=0;this.view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)}
    u(){let x=0,m=1,b;do{if(this.i>=this.b.length)throw Error('Truncated vector tile');b=this.b[this.i++];x+=(b&127)*m;m*=128}while(b&128);return x;}
    data(){const n=this.u(),a=this.i;this.i+=n;if(this.i>this.b.length)throw Error('Truncated vector tile');return this.b.subarray(a,this.i)}
    text(){return dec.decode(this.data())}
    skip(t){if(t===0)this.u();else if(t===1)this.i+=8;else if(t===2)this.data();else if(t===5)this.i+=4;else throw Error('Unsupported vector tile field')}
    fields(fn){while(this.i<this.b.length){const t=this.u();fn(t>>>3,t&7,this)}}
  }
  function value(bytes){let result=null;new Reader(bytes).fields((f,t,r)=>{
    if(f===1&&t===2)result=r.text();
    else if(f===2&&t===5){result=r.view.getFloat32(r.i,true);r.i+=4}
    else if(f===3&&t===1){result=r.view.getFloat64(r.i,true);r.i+=8}
    else if((f===4||f===5||f===6||f===7)&&t===0){const v=r.u();result=f===6?(v%2?-(v+1)/2:v/2):f===7?!!v:v}
    else r.skip(t);
  });return result}
  function packed(bytes){const r=new Reader(bytes),a=[];while(r.i<bytes.length)a.push(r.u());return a}
  function paths(arr){
    let i=0,x=0,y=0,part=[],all=[];
    const zz=n=>n%2?-(n+1)/2:n/2;
    while(i<arr.length){const cmd=arr[i++],id=cmd&7,num=cmd>>>3;
      if(id===1||id===2){for(let j=0;j<num;j++){x+=zz(arr[i++]);y+=zz(arr[i++]);if(id===1){if(part.length)all.push(part);part=[]}part.push([x,y]);}}
      else if(id===7){if(part.length){part.push(part[0]);all.push(part);part=[]}}
      else throw Error('Unsupported vector geometry');
    }
    if(part.length)all.push(part);return all;
  }
  function readTile(bytes,tx,ty){
    const keep=new Set(['building','water','landcover','landuse','park','transportation','waterway']);const result=[];
    new Reader(bytes).fields((f,t,r)=>{
      if(f!==3||t!==2){r.skip(t);return;}
      let name='',extent=4096,raw=[],keys=[],values=[];
      new Reader(r.data()).fields((f,t,r)=>{
        if(f===1)name=r.text();else if(f===2)raw.push(r.data());else if(f===3)keys.push(r.text());else if(f===4)values.push(value(r.data()));else if(f===5)extent=r.u();else r.skip(t)
      });
      if(!keep.has(name))return;
      raw.forEach(bytes=>{
        let tags=[],geom=[],type=0;
        new Reader(bytes).fields((f,t,r)=>{
          if(f===2&&t===2)tags=packed(r.data());else if(f===3&&t===0)type=r.u();else if(f===4&&t===2)geom=packed(r.data());else r.skip(t)
        });
        if(type!==2&&type!==3)return;
        const props={};for(let i=0;i<tags.length;i+=2)props[keys[tags[i]]]=values[tags[i+1]];
        if(name==='building'&&(props.hide_3d||!(Number(props.render_height)>0)))return;
        const parts=paths(geom).map(ring=>ring.map(([x,y])=>[tx+x/extent,ty+y/extent]));
        if(parts.length)result.push({layer:name,type,props,parts});
      });
    });return result;
  }
  let tileset=null,tiles=new Map(),objects=[],showing=false,center=null,azimuth=-.34,zoom=1,renderRadius=850,loadingToken=0;
  let pinData=[],selected=-1,pick=()=>{},route=[],routeColor='#27a8d8',canvas,ctx,markerLayer,hint,layout,scene,ui,drag=null;
  const merc=([lng,lat])=>[N*(lng+180)/360,N*(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2];
  const toLL=([x,y])=>[x/N*360-180,Math.atan(Math.sinh(Math.PI*(1-2*y/N)))*180/Math.PI];
  const tileM=()=>2*Math.PI*R*Math.cos(toLL(center)[1]*Math.PI/180)/N;
  const el=()=>document.getElementById('map3dCanvas');
  function message(txt){hint.textContent=txt;hint.hidden=!txt}
  async function tileJSON(){
    if(!tileset)tileset=fetch('https://tiles.openfreemap.org/planet',{signal:AbortSignal.timeout(12000)}).then(r=>{if(!r.ok)throw Error('Map tile index unavailable');return r.json()}).then(j=>j.tiles[0]).catch(e=>{tileset=null;throw e});
    return tileset;
  }
  async function fetchTile(x,y,template){
    const k=x+','+y;if(tiles.has(k))return tiles.get(k);
    const address=template.replace('{z}',Z).replace('{x}',x).replace('{y}',y);
    const p=fetch(address,{signal:AbortSignal.timeout(18000)}).then(r=>{if(!r.ok)throw Error('Map tile unavailable');return r.arrayBuffer()}).then(b=>readTile(new Uint8Array(b),x,y)).catch(e=>{tiles.delete(k);throw e});
    tiles.set(k,p);if(tiles.size>40)tiles.delete(tiles.keys().next().value);return p;
  }
  function init(){
    if(canvas)return;
    scene=el();scene.innerHTML='<canvas aria-label="3D map of real building footprints"></canvas><div class="canvas-markers"></div><div class="canvas-tools"><button type="button" aria-label="Rotate city left">↶</button><button type="button" aria-label="Rotate city right">↷</button><button type="button" aria-label="Zoom 3D in">+</button><button type="button" aria-label="Zoom 3D out">−</button></div><div class="canvas-hint" role="status"></div><div class="canvas-credit">OpenFreeMap · © OpenMapTiles · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></div>';
    canvas=scene.querySelector('canvas');ctx=canvas.getContext('2d');markerLayer=scene.querySelector('.canvas-markers');hint=scene.querySelector('.canvas-hint');
    const b=scene.querySelectorAll('.canvas-tools button');b[0].onclick=()=>{azimuth-=Math.PI/8;draw()};b[1].onclick=()=>{azimuth+=Math.PI/8;draw()};b[2].onclick=()=>{zoom=Math.min(2.8,zoom*1.25);draw()};b[3].onclick=()=>{zoom=Math.max(.7,zoom/1.25);draw()};
    canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,angle:azimuth};});
    canvas.addEventListener('pointermove',e=>{if(drag){azimuth=drag.angle+(e.clientX-drag.x)*.006;draw();}});
    const stop=()=>{drag=null};canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);
    canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.7,Math.min(2.8,zoom*Math.exp(-e.deltaY*.001)));draw();},{passive:false});
  }
  function project(point,h=0){
    const [x,y]=point,dx=(x-center[0])*layout.m,dy=(y-center[1])*layout.m,c=Math.cos(azimuth),s=Math.sin(azimuth);
    const px=dx*c-dy*s,py=dx*s+dy*c;
    return [layout.x+px*layout.scale,layout.y+(py*.64-h*.77)*layout.scale,py];
  }
  function pathLine(parts,h=0){
    ctx.beginPath();parts.forEach(part=>part.forEach((p,j)=>{const q=project(p,h);j?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);}));
  }
  function draw(){
    if(!showing||!ctx||!center)return;
    const w=scene.clientWidth,h=scene.clientHeight;if(w<=0||h<=0)return;
    const dp=Math.min(devicePixelRatio||1,2);canvas.width=w*dp;canvas.height=h*dp;ctx.setTransform(dp,0,0,dp,0,0);
    layout={x:w*.55,y:h*.54,m:tileM(),scale:Math.min(w,h*.98)/(2*renderRadius)*zoom};
    ctx.fillStyle='#d8ddda';ctx.fillRect(0,0,w,h);
    const loc=(o)=>{
      const p=o.parts[0]?.[0];return p&&Math.abs(p[0]-center[0])*layout.m<renderRadius*2.9&&Math.abs(p[1]-center[1])*layout.m<renderRadius*2.9;
    };
    const relevant=objects.filter(loc);
    const fill={landcover:'#b6c9aa',landuse:'#d3d9c7',park:'#a8c59a',water:'#9bc8dc'};
    for(const layer of ['landuse','landcover','park','water']){
      ctx.fillStyle=fill[layer];for(const o of relevant){if(o.layer!==layer||o.type!==3)continue;pathLine(o.parts);ctx.fill('evenodd');}
    }
    for(const o of relevant){if(o.layer!=='waterway'&&o.layer!=='transportation')continue;
      pathLine(o.parts);const major=['motorway','trunk','primary','secondary'].includes(o.props.class);ctx.strokeStyle=o.layer==='waterway'?'#90b9d3':major?'#e8bd89':'#f4f0e8';ctx.lineWidth=major?2.2:1.15;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
    }
    if(route.length>1){pathLine([route.map(merc)]);ctx.lineWidth=6;ctx.strokeStyle='#fff';ctx.stroke();ctx.lineWidth=3.5;ctx.strokeStyle=routeColor;ctx.stroke();}
    const buildings=relevant.filter(o=>o.layer==='building'&&o.type===3).map(o=>{
      const depth=o.parts[0].reduce((sum,p)=>sum+project(p)[2],0)/o.parts[0].length;return {o,depth};
    }).sort((a,b)=>a.depth-b.depth);
    for(const {o} of buildings){
      const height=Math.max(0,Math.min(350,Number(o.props.render_height)||0)),base=Math.max(0,Math.min(height,Number(o.props.render_min_height)||0));if(height<=base)continue;
      const walls=[];for(const ring of o.parts){for(let j=1;j<ring.length;j++){
        const a=project(ring[j-1],base),b=project(ring[j],base),c=project(ring[j],height),d=project(ring[j-1],height);
        walls.push({a,b,c,d,depth:(a[2]+b[2])/2});
      }}
      walls.sort((a,b)=>a.depth-b.depth);
      for(const f of walls){ctx.beginPath();ctx.moveTo(f.a[0],f.a[1]);[f.b,f.c,f.d].forEach(p=>ctx.lineTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=f.b[0]>f.a[0]?'#929a99':'#adb3ac';ctx.fill();}
      ctx.fillStyle=height>45?'#aebfc6':height>20?'#ddd3bc':'#f3eee1';pathLine(o.parts,height);ctx.fill('evenodd');ctx.strokeStyle='#a6a6a0';ctx.lineWidth=.45;ctx.stroke();
    }
    // Ground-level distance reference and north arrow, rotated with the projection.
    ctx.save();ctx.translate(w-40,95);ctx.rotate(azimuth);ctx.fillStyle='#243b46';ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(6,7);ctx.lineTo(0,3);ctx.lineTo(-6,7);ctx.closePath();ctx.fill();ctx.font='bold 11px Arial';ctx.textAlign='center';ctx.fillText('N',0,-21);ctx.restore();
    const length=200*layout.scale;ctx.strokeStyle='#253947';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(18,h-47);ctx.lineTo(18+length,h-47);ctx.stroke();ctx.fillStyle='#253947';ctx.font='11px Arial';ctx.textAlign='left';ctx.fillText('200 m',18,h-53);
    markerLayer.replaceChildren();pinData.forEach(f=>{
      const p=project(merc(f.coords));if(p[0]<12||p[0]>w-12||p[1]<105||p[1]>h-30)return;
      const b=document.createElement('button');b.className='city-pin'+(f.i===selected?' selected':'');b.style.cssText='position:absolute;left:'+p[0]+'px;top:'+p[1]+'px;transform:translate(-50%,-50%);--pin:'+f.color;b.title=f.name;b.setAttribute('aria-label',f.name);
      const i=document.createElement('i');i.className='fa-solid '+f.icon;i.setAttribute('aria-hidden','true');b.append(i);b.onclick=()=>pick(f.i);markerLayer.append(b);
      if(f.i===selected){const tag=document.createElement('span');tag.className='canvas-place-label';tag.textContent=f.name;tag.style.left=p[0]+'px';tag.style.top=(p[1]+22)+'px';markerLayer.append(tag);}
    });
  }
  async function focus(coords){
    const newCenter=merc(coords);
    if(center&&objects.length&&Math.abs(center[0]-newCenter[0])<1e-8&&Math.abs(center[1]-newCenter[1])<1e-8){zoom=1;draw();return true;}
    const token=++loadingToken;center=newCenter;zoom=1;renderRadius=850;objects=[];draw();message('Loading local buildings and streets…');
    try{
      const template=await tileJSON(),r=renderRadius*1.55/tileM(),tasks=[];
      for(let x=Math.floor(center[0]-r);x<=Math.floor(center[0]+r);x++)for(let y=Math.floor(center[1]-r);y<=Math.floor(center[1]+r);y++)tasks.push(fetchTile(x,y,template));
      const res=await Promise.allSettled(tasks);if(token!==loadingToken||!showing)return false;
      objects=res.filter(p=>p.status==='fulfilled').flatMap(p=>p.value);
      if(!objects.length)throw Error('No city vector data loaded');
      const count=objects.filter(o=>o.layer==='building').length;
      message(count?'Drag to rotate · use +/− to zoom · mapped building heights are approximate':'No mapped building heights here. Streets and water still shown.');
      draw();return true;
    }catch(e){if(token===loadingToken&&showing){message('3D tiles unavailable. Switch to 2D or select another place.');draw();}return false;}
  }
  async function show(coords){init();showing=true;el().hidden=false;return focus(coords)}
  function hide(){showing=false;loadingToken++;el().hidden=true}
  return {show,hide,focus,fit(points){if(points.length){message('Local 3D view · use 2D to fit the full city or route');}},north(){azimuth=0;draw()},resize:draw,setPins(d,s,p){pinData=d;selected=s;pick=p;draw()},setRoute(c,color){route=c;routeColor=color;draw()},readTile};
})();
const CityView=(()=>{
  let active=null,epoch=0;
  return {
    async show(coords){
      const t=++epoch;
      // Probe once. Browsers without WebGL use software projection of the same actual vector tile data.
      let webgl=false;
      try{let probe=document.createElement('canvas');let gl=probe.getContext('webgl2')||probe.getContext('webgl');webgl=!!gl;gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch(e){}
      if(webgl){
        active=City3D;
        try{await City3D.show(coords);if(epoch===t)return;}
        catch(e){City3D.hide();}
      }
      if(epoch!==t)return;
      active=CityCanvas;
      document.getElementById('viewMessage').textContent='Loading compatible 3D view of mapped buildings…';
      const ok=await CityCanvas.show(coords);
      if(epoch===t&&!ok)throw Error('Compatible 3D data unavailable');
    },
    hide(){epoch++;City3D.hide();CityCanvas.hide();active=null;},
    focus(coords,instant){active?.focus(coords,instant)},
    fit(points,route){active?.fit(points,route)},
    north(){active?.north()},
    resize(){active?.resize()},
    setPins(...args){City3D.setPins(...args);CityCanvas.setPins(...args)},
    setRoute(...args){City3D.setRoute(...args);CityCanvas.setRoute(...args)},
    isSoftware(){return active===CityCanvas}
  };
})();
