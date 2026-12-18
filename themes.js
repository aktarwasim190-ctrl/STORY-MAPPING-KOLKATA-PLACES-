const themeMeta = {
  heritage:{label:"Historic Kolkata",quote:"Architecture, memory and the city’s layered heritage.",icon:"fa-landmark",accent:"#c68f5c",rgb:"198,143,92"},
  culture:{label:"Food & Cultural Kolkata",quote:"Food, books, adda and the social life of the city.",icon:"fa-utensils",accent:"#d07f63",rgb:"208,127,99"},
  river:{label:"River Kolkata",quote:"Ghats, Hooghly breeze and evening light by the water.",icon:"fa-water",accent:"#70b3c9",rgb:"112,179,201"},
  religious:{label:"Spiritual Kolkata",quote:"Faith, ritual, architecture and a calm devotional mood.",icon:"fa-hands-praying",accent:"#d6a55f",rgb:"214,165,95"},
  nature:{label:"Green Kolkata",quote:"Lakes, gardens and a slower rhythm inside the city.",icon:"fa-tree",accent:"#7da66f",rgb:"125,166,111"},
  science:{label:"Science & Discovery",quote:"A modern, curious and futuristic visual experience.",icon:"fa-atom",accent:"#78b7de",rgb:"120,183,222"},
  zoo:{label:"Wildlife Kolkata",quote:"A friendly wildlife welcome before the zoo story begins.",icon:"fa-paw",accent:"#b49c6a",rgb:"180,156,106"},
  water:{label:"Water Adventure",quote:"Slides, splashes and energetic water-park motion.",icon:"fa-person-swimming",accent:"#58b5db",rgb:"88,181,219"},
  amusement:{label:"Leisure Kolkata",quote:"Family fun, rides and colourful recreation.",icon:"fa-star",accent:"#b88e8b",rgb:"184,142,139"},
  landmark:{label:"Iconic Kolkata",quote:"Structures that define the city’s visual identity.",icon:"fa-bridge",accent:"#91a8be",rgb:"145,168,190"},
  shopping:{label:"Market Kolkata",quote:"Historic shopping streets and everyday city rhythm.",icon:"fa-bag-shopping",accent:"#bb8fa1",rgb:"187,143,161"},
  sport:{label:"Sporting Kolkata",quote:"Stadium scale and Kolkata’s sporting energy.",icon:"fa-futbol",accent:"#89a18e",rgb:"137,161,142"}
};


function transitionTo(p,key){
  const t=themeMeta[key]||themeMeta.heritage;
  const overlay=document.getElementById("themeTransition");
  document.getElementById("transitionIcon").className=`fa-solid ${t.icon}`;
  document.getElementById("transitionLabel").textContent="Entering "+t.label;
  document.getElementById("transitionTitle").textContent=p.name;
  overlay.classList.remove("show");
  void overlay.offsetWidth;
  overlay.classList.add("show");
  setTimeout(()=>overlay.classList.remove("show"),520);
}

/* ---------- Animation renderer ---------- */
function animationFor(p,key){
  if(p.name==="Prinsep Ghat"){
    return {
      title:"Evening Aarti Experience",
      caption:"Warm diya light, smoke, sparks and riverside reflections create a special Prinsep Ghat transition.",
      html:`<div class="aarti"><div class="aarti-ring"></div><div class="smoke sm1"></div><div class="smoke sm2"></div><div class="smoke sm3"></div><div class="spark s1"></div><div class="spark s2"></div><div class="spark s3"></div><div class="flame"></div><div class="diya-bowl"></div></div>`
    };
  }
  if(p.name==="Kumartuli"){
    return {
      title:"Kumartuli — Durga Art",
      caption:"A refined Durga-inspired welcome reflects the neighbourhood’s idol-making tradition.",
      html:`<div class="durga float"><div class="crown"></div><div class="face"><div class="bindi"></div><div class="eyeL"></div><div class="eyeR"></div><div class="lip"></div></div></div>`
    };
  }
  if(p.name==="Zakaria Street"){
    return {
      title:"Zakaria Food Trail",
      caption:"A warm foodie animation introduces Kolkata’s night-time biryani and kebab culture.",
      html:`<div class="biryani float"><div class="b-steam s1"></div><div class="b-steam s2"></div><div class="b-steam s3"></div><div class="b-rice"></div><div class="b-bowl"></div></div>`
    };
  }
  if(key==="science"){
    return {
      title:"Science & Discovery",
      caption:"Orbiting rings, electrons and particles transform the panel into a futuristic science experience.",
      html:`<div class="atom"><div class="orbit"><div class="electron"></div></div><div class="orbit o2"></div><div class="orbit o3"></div><div class="atom-core"></div><div class="particle p1"></div><div class="particle p2"></div><div class="particle p3"></div></div>`
    };
  }
  if(key==="river"){
    return {
      title:"Hooghly River Experience",
      caption:"Slow waves and glowing reflection create a calmer riverside atmosphere.",
      html:`<div class="river-scene"><div class="reflection"></div><div class="wave w3"></div><div class="wave w2"></div><div class="wave w1"></div></div>`
    };
  }
  if(key==="religious"){
    return {
      title:"Namaste — Spiritual Welcome",
      caption:"A warm namaste, temple arch and devotional glow introduce sacred places.",
      html:`<div class="temple-welcome"><div class="temple-glow"></div><div class="temple-arch"></div><i class="fa-solid fa-hands-praying namaste-icon"></i></div>`
    };
  }
  if(key==="zoo"){
    return {
      title:"Welcome to the Zoo",
      caption:"A friendly panda greets visitors before the wildlife story opens.",
      html:`<div class="panda float"><div class="p-speech">Welcome to Zoo</div><div class="p-ear"></div><div class="p-ear2"></div><div class="p-head"><div class="p-eye"></div><div class="p-eye2"></div><div class="p-nose"></div><div class="p-mouth"></div></div><div class="p-paw"></div></div>`
    };
  }
  if(key==="water"){
    return {
      title:"Water Slide Adventure",
      caption:"A rider moves down a water-slide path with a splash effect for water-park locations.",
      html:`<div class="water-slide"><div class="slide-track"></div><div class="rider"></div><div class="splash"></div></div>`
    };
  }
  if(key==="culture"){
    return {
      title:"Foodie Kolkata",
      caption:"A steaming biryani bowl introduces food and cultural locations with a warm city-night mood.",
      html:`<div class="biryani float"><div class="b-steam s1"></div><div class="b-steam s2"></div><div class="b-steam s3"></div><div class="b-rice"></div><div class="b-bowl"></div></div>`
    };
  }
  if(key==="nature"){
    return {title:"Green Kolkata",caption:"A calm nature theme for parks, lakes and open spaces.",html:`<i class="fa-solid fa-tree generic-icon"></i>`};
  }
  if(key==="landmark"||key==="sport"){
    return {title:"City Icon",caption:"A clean architectural motion graphic for Kolkata’s landmark locations.",html:`<i class="fa-solid ${themeMeta[key].icon} generic-icon"></i>`};
  }
  return {title:"Heritage Experience",caption:"A refined heritage visual introduces Kolkata’s historic places.",html:`<i class="fa-solid fa-landmark generic-icon"></i>`};
}

function renderAnimation(p,key){
  const a=animationFor(p,key);
  document.getElementById("animationTitle").textContent=a.title;
  document.getElementById("animationCaption").textContent=a.caption;
  document.getElementById("animationScene").innerHTML=a.html;
}


function travelNote(p,key){
  if(p.name==="Prinsep Ghat") return "Best near sunset for river views, photography and the evening ambience.";
  if(p.name==="Kumartuli") return "Visit before Durga Puja to see the strongest concentration of idol-making activity.";
  if(p.name==="Zakaria Street") return "Evening is best for the full food-street atmosphere.";
  if(key==="science") return "Plan a daytime visit for exhibits and shows.";
  if(key==="river") return "Late afternoon and sunset usually create the strongest riverfront mood.";
  if(key==="religious") return "Early morning or evening often feels calmer and more devotional.";
  if(key==="zoo") return "Morning hours are usually more comfortable for a zoo visit.";
  if(key==="water") return "Daytime is best for water rides and full park activity.";
  return "Use Next / Previous or select another symbol on the map to continue.";
}

