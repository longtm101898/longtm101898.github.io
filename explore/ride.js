(() => {
  const chapters=['meet','journey','curious','outside'];
  const titles=['Meet me','My journey','Curiosity','Outside work'];
  // Older public portfolio links remain valid, even without JS.
  const legacy=new Map([['overview',0],['work',0],['lab',2],['outside-work',3]]);
  const structure=new Set(['main','station-nav','station-view','station-records']);
  const anchors=[...document.querySelectorAll('[data-stop]')].filter(e=>e.tagName==='A');
  const panels=chapters.map(id=>document.getElementById(id));
  const main=document.querySelector('#main');
  const ride=document.querySelector('#ride');
  const scene=document.querySelector('#station-view');
  const readMode=document.querySelector('#read-mode');
  const status=document.querySelector('#announcement');
  const preference='long-station-list-view';
  const landscape=document.querySelector('#landscape');
  const trainRun=landscape.querySelector('.train-run');
  const buttons=document.querySelector('#ride-controls');
  const next=document.querySelector('#next'),prev=document.querySelector('#previous');
  let current=0, rememberedFocus=null, focusRevision=0, reading=false;
  try {reading=sessionStorage.getItem(preference)==='yes';} catch {/* Optional. */}
  function getStop(initial=false){
    const hash=location.hash.slice(1);
    const i=chapters.indexOf(hash);
    return i<0 ? legacy.get(hash)??(structure.has(hash)&&!initial?current:0) : i;
  }
  const plainClick=e=>!e.button&&!e.shiftKey&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.defaultPrevented;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const plates=[...landscape.querySelectorAll('.station-art')];
  const canAnimate=typeof landscape.animate==='function'&&typeof trainRun.getAnimations==='function'&&
    typeof DOMMatrixReadOnly==='function'&&typeof Promise.allSettled==='function';
  const highlights=[
    [landscape,'backgroundColor'],[landscape.querySelector('.sun'),'backgroundColor'],
    [landscape.querySelector('.range'),'backgroundColor'],[landscape.querySelector('.city-far .far'),'fill'],
    [landscape.querySelector('.starfield'),'opacity'],...plates.map(el=>[el,'opacity'])
  ];
  const plateStart=highlights.length-plates.length;
  let flight, positions, firstPaintsDone=false;
  function readPositions(){
    const css=getComputedStyle(landscape);
    const stops=chapters.map((_,i)=>parseFloat(css.getPropertyValue('--stop-x-'+i))/100);
    return stops.every(Number.isFinite)?stops:null;
  }
  function configure(){
    if(!firstPaintsDone)return false;
    if(!positions)positions=readPositions();
    if(!positions)return false;
    if(!landscape.hasAttribute('data-ready'))landscape.dataset.ready='';
    return true;
  }
  const snapshot=()=>highlights.map(([el,key])=>getComputedStyle(el)[key]);
  const settledPaints=new Map();
  function settledColors(stop){
    if(!settledPaints.has(stop))settledPaints.set(stop,snapshot());
    return settledPaints.get(stop);
  }
  function clear(){
    const old=flight;
    flight=null;
    old?.layers.forEach(a=>a.cancel());
    plates.forEach(el=>delete el.dataset.blending);
  }
  function land(i){
    clear();
    delete landscape.dataset.moving;
    landscape.dataset.stop=String(i);
    landscape.dataset.arrived=String(i);
  }
  const easeTravel=[.31,.25,.30,1];
  const bezier=(a,b,t)=>3*(1-t)**2*t*a+3*(1-t)*t*t*b+t*t*t;
  const tangent=(a,b,t)=>3*(1-t)**2*a+6*(1-t)*t*(b-a)+3*t*t*(1-b);
  function invert(value, sample){
    let lo=0,hi=1;
    for(let j=0;j<13;j++){
      const m=(lo+hi)/2;
      if(sample(m)<value)lo=m;else hi=m;
    }
    return (lo+hi)/2;
  }
  function departureCurve(prior,from,to,duration){
    if(!prior?.geometry||Math.abs(to-from)<.005||(prior.goal-prior.from)*(to-from)<=0)return easeTravel;
    const time=Number(prior.geometry.currentTime);
    const length=Number(prior.geometry.effect.getTiming().duration);
    if(!length||time<=0||time>=length)return easeTravel;
    const [x1,y1,x2,y2]=prior.curve;
    const u=invert(time/length,t=>bezier(x1,x2,t));
    const previousSpeed=Math.abs(prior.goal-prior.from)*tangent(y1,y2,u)/tangent(x1,x2,u)/length;
    const relativeSpeed=Math.max(0.12,Math.min(2.55,previousSpeed*duration/Math.abs(to-from)));
    return [.33,Number((.33*relativeSpeed).toFixed(5)),.38,1];
  }
  function blendWindow(duration,[x1,y1,x2,y2],redirect){
    // Tie the world dissolve to distance rather than to the animation's wall
    // clock. Its halfway point tracks the train whether it has just set off,
    // reversed into a short trip or picked up speed from the previous stop.
    const halfway=invert(redirect ? .44 : .50,t=>bezier(y1,y2,t));
    const center=duration*bezier(x1,x2,halfway);
    const begin=Math.max(redirect?0:duration*.07,center-Math.min(duration*.22,190));
    const end=Math.min(duration,Math.max(begin+Math.min(duration*.54,140),center+(center-begin)));
    return [begin,end];
  }
  function findTrainTransition(){
    const effects=trainRun.getAnimations();
    // An engine can expose CSS transition keyframes without the property label.
    // Follow the real transform in that case rather than ending the ride early.
    return effects.find(a=>a.transitionProperty==='transform')??
      effects.find(a=>a.transitionProperty==null&&a.effect?.getKeyframes?.().some(k=>'transform' in k));
  }
  function goScene(i,animate){
    if(!animate||motion.matches||document.hidden||!canAnimate||!configure()){
      land(i);return;
    }
    const prior=flight, previous=Number(landscape.dataset.stop);
    const from=prior?snapshot():settledColors(previous);
    let position=positions[previous];
    if(prior){
      const css=getComputedStyle(trainRun);
      const width=parseFloat(css.width);
      if(width>0&&css.transform!=='none')position=new DOMMatrixReadOnly(css.transform).m41/width;
    }
    const distance=Math.abs(position-positions[i]);
    const rideTime=Math.round(Math.min(1010,145+635*Math.sqrt(distance/.14)+95*(1-Number(from[plateStart+i]))));
    const curve=departureCurve(prior,position,positions[i],rideTime);
    clear();
    landscape.style.setProperty('--travel','cubic-bezier('+curve.join(',')+')');
    landscape.style.setProperty('--ride-time',rideTime+'ms');
    landscape.dataset.moving='';
    landscape.dataset.stop=String(i);
    const to=settledColors(i);
    let geometry=findTrainTransition();
    if(!geometry&&distance>.001){
      // Some engines resolve a pending native transition on a computed-style read.
      getComputedStyle(trainRun).transform;
      geometry=findTrainTransition();
      // A partial animation implementation must not fade the world while
      // the train snaps immediately to a distant stop.
      if(!geometry){land(i);return;}
    }
    if(!geometry&&from.every((value,n)=>value===to[n])){land(i);return;}
    delete landscape.dataset.arrived;
    // Browsers can shorten a reversing CSS transition. Match the real trip time.
    const runTime=Number(geometry?.effect.getTiming().duration)||Math.min(rideTime,200);
    const duration=Math.max(105,runTime);
    const [begin,endAt]=blendWindow(duration,curve,Boolean(prior));
    // Do not backdate paint while the matching native trip is still pending.
    const common=geometry?.startTime;
    const trip={layers:[],from:position,goal:positions[i],geometry,curve};
    const pending=geometry?[geometry.finished]:[];
    flight=trip;
    try {
      highlights.forEach(([el,key],n)=>{
        if(from[n]===to[n])return;
        if(n>=plateStart)el.dataset.blending='';
        const a=el.animate([
          {[key]:from[n],offset:0},{[key]:from[n],offset:begin/endAt,easing:'cubic-bezier(.28,0,.72,1)'},
          {[key]:to[n],offset:1}
        ],{duration:endAt,fill:'both'});
        trip.layers.push(a);
        if(common!=null)a.startTime=common;
        const done=a.finished;
        pending.push(done);
        // When scenery reaches the target swatch, return it to static CSS
        // right away instead of retaining finished effects during braking.
        done.then(()=>{
          if(flight!==trip)return;
          a.cancel();
          if(n>=plateStart)delete el.dataset.blending;
        },()=>{});
      });
    } catch {
      // Cancel any effects already started without leaving a rejected promise unobserved.
      for(const effect of [geometry,...trip.layers])effect?.finished.catch(()=>{});
      land(i);return;
    }
    // Do not let an earlier completion (or cancellation) light the wrong station.
    Promise.allSettled(pending).then(()=>{if(flight===trip)land(i);});
  }
  const settleWhenNeeded=()=>{
    if(flight&&(motion.matches||document.hidden))land(current);
  };
  if(motion.addEventListener)motion.addEventListener('change',settleWhenNeeded);
  else motion.addListener?.(settleWhenNeeded);
  document.addEventListener('visibilitychange',settleWhenNeeded);
  const forcedColors=matchMedia('(forced-colors: active)');
  forcedColors.addEventListener?.('change',()=>{
    settledPaints.clear();
    if(flight)land(current);
  });
  window.addEventListener('pagehide',()=>{if(flight)land(current);});

  const isDocumentFocus=el=>!el||el===document.body||el===document.documentElement;
  const isRideControl=el=>el===next||el===prev||anchors.includes(el);
  // Native history can clear focus before or after popstate. Remember focus only
  // within the ride and only until the user deliberately focuses/clicks elsewhere.
  document.addEventListener('focusin',e=>{
    if(!isDocumentFocus(e.target)){
      rememberedFocus=isRideControl(e.target)||panels[current].contains(e.target)?e.target:null;
    }
  });
  document.addEventListener('pointerdown',e=>{
    focusRevision++;
    if(!rememberedFocus?.contains(e.target))rememberedFocus=null;
  },{passive:true});
  function setStop(i,announce=false,fromHistory=false){
    const revision=++focusRevision;
    const active=document.activeElement;
    const focus=fromHistory&&isDocumentFocus(active)?rememberedFocus:active;
    const replacesPrevious=i===0&&focus===prev;
    const focusTarget=!reading&&i!==current&&panels[current].contains(focus)?anchors[i]:
      replacesPrevious?next:fromHistory&&isRideControl(focus)?focus:null;
    current=i;
    panels.forEach((p,n)=>{p.hidden=!reading&&i!==n;});
    anchors.forEach((a,n)=>{if(i===n)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
    document.querySelector('#destination').textContent=titles[i].toUpperCase();
    document.querySelector('#station-count').textContent='0'+(i+1)+' / 04';
    next.textContent=i===3?'Ride again':'Next: '+titles[i+1];
    prev.disabled=i===0;
    goScene(i,announce&&!reading);
    if(focusTarget){
      const moveFocus=()=>{
        if(replacesPrevious)focusRideControl(next);
        else focusTarget.focus({preventScroll:true});
      };
      if(!fromHistory)moveFocus();
      else requestAnimationFrame(()=>{
        if(revision===focusRevision&&isDocumentFocus(document.activeElement))moveFocus();
      });
    }
    if(announce)status.textContent='Stop '+(i+1)+' of 4: '+titles[i]+'. '+panels[i].querySelector('h2').textContent;
  }
  function focusSection(element){
    element.focus({preventScroll:true});
    element.scrollIntoView({block:'start',behavior:'auto'});
  }
  function go(i,readLink=false){
    if(i!==current){
      const hash='#'+chapters[i];
      if(location.hash!==hash){
        try {history.pushState(null,'',hash);}
        catch {location.hash=hash;}
      }
      // The explicit focus in the reading view already speaks the article.
      setStop(i,!reading||!readLink);
    }
    if(reading&&readLink)focusSection(panels[i]);
  }
  function applyReading(announce=false){
    const active=document.activeElement;
    const concealed=reading?scene.contains(active):panels.some((p,i)=>i!==current&&p.contains(active));
    if(announce&&concealed)readMode.focus({preventScroll:true});
    readMode.setAttribute('aria-pressed',String(reading));
    ride.toggleAttribute('data-reading',reading);
    setStop(current);
    scene.hidden=reading;
    if(announce)status.textContent=reading?'Showing all four stops.':'Ride view. Current stop: '+titles[current]+'.';
  }
  for(const [i,anchor] of anchors.entries())anchor.addEventListener('click',e=>{
    if(!plainClick(e))return;
    e.preventDefault();go(i,true);
  });
  const route=document.getElementById('station-nav');
  route.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    const active=document.activeElement;
    const i=anchors.indexOf(active);
    if(i<0||e.target!==active)return;
    const logicalDirection=getComputedStyle(route).direction==='rtl'?-1:1;
    const target=i+(e.key==='ArrowRight'?1:-1)*logicalDirection;
    if(!anchors[target])return;
    e.preventDefault();
    // Read all preserves the reader's place until Enter follows the focused link.
    if(!reading)go(target);
    focusRideControl(anchors[target]);
  });
  // Skip/Home are reading shortcuts, not new entries in the route history.
  // Keep native #main targets intact for visitors without JavaScript.
  document.querySelector('a[href="#main"]').addEventListener('click',e=>{
    if(!plainClick(e))return;
    e.preventDefault();
    focusSection(main);
  });
  readMode.addEventListener('click',()=>{
    reading=!reading;
    applyReading(true);
    try {sessionStorage.setItem(preference,reading?'yes':'no');} catch {/* Reading still works. */}
  });
  function focusRideControl(control){
    control.focus({preventScroll:true});
    const bounds=control.getBoundingClientRect();
    const viewport=window.visualViewport;
    const top=viewport?.offsetTop??0, left=viewport?.offsetLeft??0;
    const bottom=top+(viewport?.height??window.innerHeight);
    const right=left+(viewport?.width??window.innerWidth);
    if(bounds.top<top||bounds.bottom>bottom||bounds.left<left||bounds.right>right){
      control.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  }
  next.addEventListener('click',()=>go((current+1)%chapters.length));
  prev.addEventListener('click',()=>{
    if(current===0)return;
    const returnsToFirst=current===1;
    go(current-1);
    // Previous becomes disabled at Meet; the wrapped Next row may be off-screen.
    if(returnsToFirst&&document.activeElement!==next)focusRideControl(next);
  });
  const update=()=>{const i=getStop();if(i!==current)setStop(i,true,true);};
  window.addEventListener('popstate',update);
  window.addEventListener('hashchange',update);
  current=getStop(true);
  applyReading();
  readMode.hidden=false;
  buttons.hidden=false;
  // Initial deep links and a late stylesheet must not replay an arrival.
  // The next deliberate navigation can configure motion if styles have since loaded.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{firstPaintsDone=true;configure();}));
})();
