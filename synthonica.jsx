import { useState, useEffect, useRef, useCallback } from "react";

const COLOR_TAGS = [
  { id: "red",    hex: "#FF453A" },
  { id: "orange", hex: "#FF9F0A" },
  { id: "yellow", hex: "#FFD60A" },
  { id: "green",  hex: "#30D158" },
  { id: "blue",   hex: "#0A84FF" },
  { id: "purple", hex: "#BF5AF2" },
  { id: "gray",   hex: "#98989D" },
];

const WAVE_COLORS = [
  "#C62828","#AD1457","#6A1B9A","#283593","#00695C",
  "#2E7D32","#F57F17","#E65100","#4E342E","#0277BD",
  "#00838F","#558B2F","#9E9D24","#FF6F00","#BF360C",
];

const NOTES_FREQ = [130.81,146.83,164.81,174.61,196.00,220.00,246.94,261.63,293.66,329.63,349.23,392.00];
const PCOLORS = ["#FF5F57","#FF9F0A","#FFD60A","#30D158","#0A84FF","#FF6B6B","#FF8C42","#40C8E0"];

/* ── Generate a lo-fi beat buffer ── */
function buildBeat(ctx) {
  const sr = ctx.sampleRate;
  const bpm = 90;
  const beat = (60 / bpm) * sr;
  const bars = 4;
  const total = Math.floor(beat * 4 * bars);
  const buf = ctx.createBuffer(2, total, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    // Kick on 1 & 3
    [0, 2].forEach(b => {
      const st = Math.floor(b * beat * 4);
      for (let i = 0; i < Math.floor(sr * 0.13); i++) {
        const t = i / sr, env = Math.exp(-t * 28), freq = 85 * Math.exp(-t * 38);
        if (st + i < total) d[st + i] += Math.sin(2 * Math.PI * freq * t) * env * 0.55;
      }
    });
    // Snare on 2 & 4
    [1, 3].forEach(b => {
      const st = Math.floor(b * beat * 4);
      for (let i = 0; i < Math.floor(sr * 0.09); i++) {
        const t = i / sr, env = Math.exp(-t * 22);
        if (st + i < total) d[st + i] += ((Math.random() * 2 - 1) * 0.55 + Math.sin(2 * Math.PI * 210 * t) * 0.3) * env * 0.38;
      }
    });
    // Hi-hat every 8th
    for (let e = 0; e < bars * 8; e++) {
      const st = Math.floor(e * beat * 2);
      for (let i = 0; i < Math.floor(sr * 0.028); i++) {
        const t = i / sr, env = Math.exp(-t * 75);
        if (st + i < total) d[st + i] += (Math.random() * 2 - 1) * env * 0.17;
      }
    }
    // Bass line
    const bass = [
      {n:55,b:0,dur:0.5},{n:55,b:1,dur:0.25},{n:65,b:1.5,dur:0.25},
      {n:73,b:2,dur:0.5},{n:55,b:3,dur:0.25},{n:49,b:3.5,dur:0.5},
    ];
    for (let bar = 0; bar < bars; bar++) {
      bass.forEach(({n, b, dur}) => {
        const freq = 440 * Math.pow(2, (n - 69) / 12);
        const st = Math.floor((bar * 4 + b) * beat);
        const len = Math.floor(dur * beat);
        for (let i = 0; i < len; i++) {
          const t = i / sr;
          const env = i < sr * 0.01 ? i / (sr * 0.01) : Math.exp(-((i - sr * 0.01) / (sr * 0.28)));
          const w = Math.sin(2*Math.PI*freq*t)*0.58 + Math.sin(2*Math.PI*freq*2*t)*0.18 + Math.sin(2*Math.PI*freq*3*t)*0.07;
          if (st + i < total) d[st + i] += w * env * 0.27;
        }
      });
    }
  }
  return buf;
}

/* ── Waveform ── */
function Waveform({ seed = 1, playing }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:1.5, height:44, flex:1, overflow:"hidden" }}>
      {Array.from({length:155}, (_,i) => {
        const h = 14 + Math.abs(Math.sin(i*0.23*seed + Math.cos(i*0.07)*2.8)*73);
        return <div key={i} style={{ width:2.5, height:`${h}%`, background:WAVE_COLORS[Math.floor(i/155*WAVE_COLORS.length)%WAVE_COLORS.length], borderRadius:1.5, flexShrink:0, opacity: playing ? 1 : 0.72 }} />;
      })}
    </div>
  );
}

/* ── Knob ── */
function Knob({ label, value, onChange, size=68 }) {
  const drag = useRef(false), sy = useRef(0), sv = useRef(0);
  const a = -135 + value * 270, r = size*0.35, cx=size/2, cy=size/2;
  const rad = a*Math.PI/180;
  const nx = cx + r*Math.sin(rad), ny = cy - r*Math.cos(rad);
  const onMD = (e) => { drag.current=true; sy.current=e.clientY; sv.current=value; e.preventDefault(); };
  useEffect(() => {
    const mm = (e) => { if(!drag.current) return; onChange(Math.max(0,Math.min(1, sv.current+(sy.current-e.clientY)/120))); };
    const mu = () => { drag.current=false; };
    window.addEventListener("mousemove",mm); window.addEventListener("mouseup",mu);
    return () => { window.removeEventListener("mousemove",mm); window.removeEventListener("mouseup",mu); };
  },[onChange]);
  return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:5,userSelect:"none"}}>
      <svg width={size} height={size} style={{cursor:"ns-resize"}} onMouseDown={onMD}>
        <circle cx={cx} cy={cy} r={size*0.46} fill="#CACACA"/>
        <circle cx={cx} cy={cy} r={size*0.37} fill="#BBBBBB"/>
        <circle cx={cx} cy={cy} r={size*0.27} fill="#ADADAD"/>
        <circle cx={cx} cy={cy} r={size*0.14} fill="#9E9E9E"/>
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="white" strokeWidth={2.5} strokeLinecap="round"/>
      </svg>
      <span style={{fontSize:11,color:"#555",fontFamily:"system-ui",letterSpacing:0.2}}>{label}</span>
    </div>
  );
}

/* ── Platter ── */
function Platter({ playing }) {
  const [rot, setRot] = useState(0);
  const raf = useRef(null), rotR = useRef(0), play = useRef(playing);
  play.current = playing;
  useEffect(() => {
    const tick = () => {
      if (play.current) { rotR.current=(rotR.current+0.38)%360; setRot(rotR.current); }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  },[]);
  const S=190, cx=S/2, cy=S/2;
  return (
    <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} style={{flexShrink:0}}>
      <circle cx={cx} cy={cy} r={90} fill="#C6C6CA"/>
      <circle cx={cx} cy={cy} r={86} fill="#BEBEC2"/>
      <g transform={`rotate(${rot} ${cx} ${cy})`}>
        <circle cx={cx} cy={cy} r={82} fill="#B2B2B6"/>
        {[70,56,42,28].map(r2=><circle key={r2} cx={cx} cy={cy} r={r2} fill="none" stroke="#A6A6AA" strokeWidth={0.6}/>)}
        <line x1={cx} y1={cx-82} x2={cx} y2={cx+82} stroke="#A6A6AA" strokeWidth={0.5}/>
        <line x1={cx-82} y1={cy} x2={cx+82} y2={cy} stroke="#A6A6AA" strokeWidth={0.5}/>
      </g>
      <circle cx={cx} cy={cy} r={15} fill="white"/>
      <circle cx={cx} cy={cy} r={5} fill="#D2D2D6"/>
    </svg>
  );
}

/* ── Fade Slider ── */
function FadeSlider({ value, onChange }) {
  const ref = useRef(null);
  const labels = ["+10","0","-10","-20","-30","-40","-50","-60","-70"];
  const startDrag = (e) => {
    e.preventDefault();
    const move = (ev) => { const r=ref.current.getBoundingClientRect(); onChange(Math.max(0,Math.min(1,(ev.clientY-r.top)/r.height))); };
    const up = () => { window.removeEventListener("mousemove",move); window.removeEventListener("mouseup",up); };
    window.addEventListener("mousemove",move); window.addEventListener("mouseup",up);
  };
  return (
    <div style={{display:"flex",gap:0,alignItems:"flex-start"}}>
      <div style={{display:"flex",flexDirection:"column",justifyContent:"space-between",height:235,paddingRight:5}}>
        {labels.map(l=><span key={l} style={{fontSize:8.5,color:"#AAAAAA",fontFamily:"system-ui",lineHeight:1}}>{l}</span>)}
      </div>
      <div ref={ref} onClick={e=>{const r=e.currentTarget.getBoundingClientRect();onChange(Math.max(0,Math.min(1,(e.clientY-r.top)/r.height)));}}
        style={{width:34,height:235,background:"#DADADF",borderRadius:4,position:"relative",cursor:"pointer"}}>
        <div onMouseDown={startDrag} style={{position:"absolute",left:"50%",top:`${value*100}%`,transform:"translate(-50%,-50%)",width:18,height:18,borderRadius:"50%",background:"#FF3B30",boxShadow:"0 2px 6px rgba(0,0,0,0.25)",cursor:"grab"}}/>
      </div>
      <div style={{paddingLeft:5,display:"flex",flexDirection:"column",justifyContent:"flex-end",height:235}}>
        <span style={{fontSize:10,color:"#888",fontFamily:"system-ui"}}>Fade</span>
      </div>
    </div>
  );
}

/* ── Track Row ── */
function TrackRow({ track, isActive, onClick, onFile }) {
  return (
    <div onClick={onClick} style={{
      display:"flex",alignItems:"center",gap:8,
      background: isActive ? "white" : "#F2F2F7",
      border: isActive ? "1.5px solid #FF3B30" : "1px solid #E0E0E6",
      borderRadius:8, padding:"7px 10px", cursor:"pointer", marginBottom:7,
      position:"relative", transition:"border 0.15s",
    }}>
      {isActive && <div style={{position:"absolute",bottom:-1,left:0,right:0,height:2,background:"linear-gradient(to right,#FF3B30,#FF9F0A,#FFD60A,#30D158,#0A84FF,#BF5AF2)",borderRadius:"0 0 6px 6px"}}/>}
      {isActive && <span style={{fontSize:13,color:"#FF3B30",flexShrink:0}}>✦</span>}
      <div style={{width:22,height:22,borderRadius:"50%",background:track.playing?"#30D158":"#E0E0E4",display:"flex",alignItems:"center",justifyContent:"center",fontSize:7,color:"white",flexShrink:0}}>
        {track.playing?"▮▮":"▶"}
      </div>
      <span style={{fontSize:10.5,color:"#777",fontFamily:"system-ui",flexShrink:0,minWidth:88}}>{track.time} / {track.duration}</span>
      {track.name
        ? <span style={{fontSize:12,color:"#222",fontFamily:"system-ui",flexShrink:0,minWidth:120}}>{track.name}</span>
        : <label style={{fontSize:12,color:"#0A84FF",fontFamily:"system-ui",cursor:"pointer",flexShrink:0}}>
            <input type="file" accept="audio/*" style={{display:"none"}} onChange={onFile}/> + Add audio file
          </label>
      }
      {track.bpm>0 && (
        <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:1,flexShrink:0}}>
          <div style={{background:"#E8E8EC",borderRadius:3,padding:"1px 5px"}}><span style={{fontSize:8,color:"#888",fontFamily:"system-ui"}}>BPM</span></div>
          <span style={{fontSize:12,fontWeight:700,color:"#222",fontFamily:"system-ui"}}>{track.bpm}</span>
          <div style={{background:"#E8F0FF",borderRadius:3,padding:"1px 5px"}}><span style={{fontSize:8,color:"#0A84FF",fontFamily:"system-ui"}}>SYNC</span></div>
        </div>
      )}
      {track.name && <Waveform seed={track.id+1} playing={track.playing}/>}
    </div>
  );
}

/* ── Library Panel ── */
function LibraryPanel({ assets, onUpload, onTag }) {
  return (
    <div style={{display:"flex",flexDirection:"column",gap:10,padding:"10px 12px",overflowY:"auto",flex:1}}>
      <label style={{display:"flex",alignItems:"center",justifyContent:"center",gap:6,background:"#0A84FF",color:"white",borderRadius:8,padding:"9px 12px",cursor:"pointer",fontSize:13,fontFamily:"system-ui",fontWeight:600}}>
        <input type="file" accept="image/*,audio/*" multiple style={{display:"none"}} onChange={onUpload}/>
        + Upload files
      </label>
      {assets.map(a=>{
        return (
          <div key={a.id} style={{background:"white",borderRadius:8,border:"1px solid #E4E4EA",padding:8,display:"flex",alignItems:"center",gap:8}}>
            {a.type==="image"
              ? <img src={a.url} alt="" style={{width:38,height:38,objectFit:"cover",borderRadius:6,flexShrink:0}}/>
              : <div style={{width:38,height:38,background:"#F0F0F5",borderRadius:6,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,flexShrink:0}}>♪</div>
            }
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:11,color:"#222",fontFamily:"system-ui",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{a.name}</div>
              {a.aiDesc && <div style={{fontSize:9.5,color:"#888",fontFamily:"system-ui",marginTop:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{a.aiDesc}</div>}
            </div>
            <div style={{display:"flex",gap:3,flexWrap:"wrap",width:52}}>
              {COLOR_TAGS.map(ct=>(
                <div key={ct.id} onClick={()=>onTag(a.id,ct.id)} style={{width:11,height:11,borderRadius:"50%",background:ct.hex,cursor:"pointer",border:a.tag===ct.id?"2px solid #222":"1.5px solid rgba(0,0,0,0.1)",flexShrink:0}}/>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ── Echoes Panel ── */
function EchoesPanel({ assets, suggestion }) {
  const tagged = assets.filter(a=>a.tag);
  return (
    <div style={{padding:"10px 14px",overflowY:"auto",flex:1}}>
      {suggestion && <div style={{background:"white",borderRadius:8,border:"1px solid #E4E4EA",padding:"9px 11px",marginBottom:12,fontSize:12,color:"#333",fontFamily:"system-ui",lineHeight:1.5}}>{suggestion}</div>}
      <div style={{display:"flex",flexWrap:"wrap",gap:10}}>
        {tagged.map(a=>{
          const tag=COLOR_TAGS.find(t=>t.id===a.tag);
          return (
            <div key={a.id} style={{width:78,borderRadius:8,overflow:"hidden",border:`2px solid ${tag?.hex||"#E0E0E4"}`,background:"white",position:"relative"}}>
              {a.type==="image"
                ? <img src={a.url} alt="" style={{width:"100%",height:62,objectFit:"cover",display:"block"}}/>
                : <div style={{height:62,background:"#F5F5FA",display:"flex",alignItems:"center",justifyContent:"center",fontSize:26}}>♪</div>
              }
              {tag&&<div style={{position:"absolute",top:4,right:4,width:9,height:9,borderRadius:"50%",background:tag.hex}}/>}
              <div style={{padding:"3px 5px",fontSize:9,color:"#666",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",fontFamily:"system-ui"}}>{a.name}</div>
            </div>
          );
        })}
        {!tagged.length && <div style={{fontSize:11,color:"#AAAAAA",fontFamily:"system-ui",width:"100%",marginTop:16,textAlign:"center"}}>Tag files in Library to see them here</div>}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════
   MAIN APP
════════════════════════════════════════════════════════ */
export default function Synthonica() {
  /* refs */
  const videoRef = useRef(null);
  const audioCtxRef = useRef(null);
  const masterGainRef = useRef(null);
  const sampleBufRef = useRef(null);
  const sampleSrcRef = useRef(null);
  const activeOscRef = useRef({});
  const timerRef = useRef(null);
  const handsRef = useRef(null);
  const camRef = useRef(null);
  const pidRef = useRef(0);
  const gestureOnRef = useRef(true);

  /* state */
  const [cameraReady, setCameraReady] = useState(false);
  const [particles, setParticles] = useState([]);
  const [leftPos, setLeftPos] = useState(null);
  const [rightPos, setRightPos] = useState(null);
  const [panel, setPanel] = useState(null);
  const [fxPopup, setFxPopup] = useState(false);
  const [activeTrack, setActiveTrack] = useState(0);
  const [tracks, setTracks] = useState([
    { id:0, name:"Track1_Bass.mp3", time:"00:00", duration:"3:25", bpm:125, playing:false, isDefault:true },
    { id:1, name:null, time:"0:00", duration:"0:00", bpm:0, playing:false, audioBuffer:null, source:null },
  ]);
  const [knobs, setKnobs] = useState({grain:0.35,reverb:0.4,input:0.65,output:0.75});
  const [fade, setFade] = useState(0.22);
  const [fxVol, setFxVol] = useState(0.45);
  const [axisMode, setAxisMode] = useState("x");
  const [gestureOn, setGestureOn] = useState(true);
  const [assets, setAssets] = useState([]);
  const [suggestion, setSuggestion] = useState(null);

  /* audio init */
  const getCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      const ctx = new (window.AudioContext||window.webkitAudioContext)();
      audioCtxRef.current = ctx;
      const g = ctx.createGain();
      g.gain.value = 0.7;
      g.connect(ctx.destination);
      masterGainRef.current = g;
      sampleBufRef.current = buildBeat(ctx);
    }
    if (audioCtxRef.current.state==="suspended") audioCtxRef.current.resume();
    return audioCtxRef.current;
  },[]);

  /* toggle track */
  const toggleTrack = useCallback((idx) => {
    const ctx = getCtx();
    setTracks(prev => {
      const next = prev.map(t=>({...t}));
      const t = next[idx];
      if (t.playing) {
        if (t.isDefault && sampleSrcRef.current) { try{sampleSrcRef.current.stop();}catch{}; sampleSrcRef.current=null; }
        else if (t.source) { try{t.source.stop();}catch{}; t.source=null; }
        t.playing = false;
        if (timerRef.current) { clearInterval(timerRef.current); timerRef.current=null; }
      } else {
        if (t.isDefault && sampleBufRef.current) {
          const src = ctx.createBufferSource();
          src.buffer = sampleBufRef.current;
          src.loop = true;
          src.connect(masterGainRef.current);
          src.start();
          sampleSrcRef.current = src;
          t.playing = true;
          let secs=0;
          timerRef.current = setInterval(()=>{
            secs++;
            const mm=Math.floor(secs/60).toString().padStart(2,"0"), ss=(secs%60).toString().padStart(2,"0");
            setTracks(p=>p.map((tr,i)=>i===idx?{...tr,time:`${mm}:${ss}`}:tr));
          },1000);
        } else if (t.audioBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = t.audioBuffer;
          src.loop = true;
          src.connect(masterGainRef.current);
          src.start();
          t.source = src;
          t.playing = true;
        }
      }
      return next;
    });
  },[getCtx]);

  /* note play/stop */
  const playNote = useCallback((freq)=>{
    const ctx=getCtx();
    if(activeOscRef.current[freq]) return;
    const osc=ctx.createOscillator(), g=ctx.createGain();
    osc.type="triangle"; osc.frequency.value=freq;
    g.gain.setValueAtTime(0,ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.16,ctx.currentTime+0.04);
    osc.connect(g); g.connect(masterGainRef.current); osc.start();
    activeOscRef.current[freq]={osc,g};
  },[getCtx]);

  const stopNote = useCallback((freq)=>{
    const e=activeOscRef.current[freq]; if(!e) return;
    const ctx=getCtx();
    e.g.gain.linearRampToValueAtTime(0,ctx.currentTime+0.07);
    e.osc.stop(ctx.currentTime+0.07);
    delete activeOscRef.current[freq];
  },[getCtx]);

  /* update gesture ref */
  useEffect(()=>{ gestureOnRef.current=gestureOn; },[gestureOn]);

  /* MediaPipe */
  useEffect(()=>{
    let destroyed=false;
    const load = async ()=>{
      try {
        const ls=(src)=>new Promise((res,rej)=>{
          if(document.querySelector(`script[src="${src}"]`)){res();return;}
          const s=document.createElement("script"); s.src=src; s.onload=res; s.onerror=rej; document.head.appendChild(s);
        });
        await ls("https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js");
        await ls("https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js");
        if(destroyed||!window.Hands||!window.Camera) return;

        const hands=new window.Hands({locateFile:f=>`https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`});
        hands.setOptions({maxNumHands:2,modelComplexity:1,minDetectionConfidence:0.7,minTrackingConfidence:0.5});

        hands.onResults(results=>{
          if(destroyed) return;
          const pts=[];
          let lp=null,rp=null;
          (results.multiHandLandmarks||[]).forEach((lms,hi)=>{
            const label=results.multiHandedness[hi]?.label;
            const wrist=lms[0],tip=lms[8],thumb=lms[4];
            const px=(1-wrist.x)*100, py=wrist.y*100;
            if(label==="Left") lp={x:px,y:py}; else rp={x:px,y:py};
            lms.forEach((lm,li)=>{
              if(li%2===0) pts.push({id:pidRef.current++,x:`${(1-lm.x)*100}%`,y:`${lm.y*100}%`,color:PCOLORS[Math.floor(Math.random()*PCOLORS.length)],size:3+Math.random()*7,op:0.55+Math.random()*0.45});
            });
            if(gestureOnRef.current){
              const pinch=Math.hypot(tip.x-thumb.x,tip.y-thumb.y);
              const ni=Math.floor((1-tip.x)*NOTES_FREQ.length);
              const freq=NOTES_FREQ[Math.max(0,Math.min(NOTES_FREQ.length-1,ni))];
              if(pinch<0.06) playNote(freq); else stopNote(freq);
            }
          });
          if(!results.multiHandLandmarks?.length) Object.keys(activeOscRef.current).forEach(f=>stopNote(parseFloat(f)));
          if(gestureOnRef.current&&lp&&masterGainRef.current){
            const nf=Math.max(0,Math.min(1,lp.y/100));
            setFade(nf);
            masterGainRef.current.gain.value=Math.max(0.05,0.9-nf*0.75);
          }
          setLeftPos(lp); setRightPos(rp);
          setParticles(p=>[...p.slice(-100),...pts]);
        });

        handsRef.current=hands;
        const cam=new window.Camera(videoRef.current,{
          onFrame:async()=>{ if(handsRef.current&&videoRef.current&&!destroyed) await handsRef.current.send({image:videoRef.current}); },
          width:420,height:300,
        });
        cam.start(); camRef.current=cam;
        if(!destroyed) setCameraReady(true);
      } catch(e){ console.warn("MediaPipe:",e); }
    };
    load();
    const decay=setInterval(()=>setParticles(p=>p.slice(-80)),120);
    return ()=>{ destroyed=true; clearInterval(decay); camRef.current?.stop?.(); handsRef.current?.close?.(); };
  },[]);

  /* file upload */
  const handleUpload = useCallback(async(e, forTrack=false)=>{
    const files=Array.from(e.target.files||[]);
    if(!files.length) return;
    for(const file of files){
      const isAudio=file.type.startsWith("audio/"), isImage=file.type.startsWith("image/");
      if(forTrack&&isAudio){
        const ctx=getCtx();
        try{
          const ab=await file.arrayBuffer();
          const audioBuf=await ctx.decodeAudioData(ab);
          const dur=audioBuf.duration, m=Math.floor(dur/60), s=Math.floor(dur%60);
          setTracks(prev=>{
            const next=[...prev];
            const ei=next.findIndex(t=>!t.name&&!t.isDefault);
            if(ei>=0) next[ei]={...next[ei],name:file.name,duration:`${m}:${s.toString().padStart(2,"0")}`,bpm:Math.floor(90+Math.random()*60),audioBuffer:audioBuf};
            return next;
          });
        }catch{}
        continue;
      }
      const url=URL.createObjectURL(file);
      const asset={id:Date.now()+Math.random(),name:file.name,type:isImage?"image":"audio",url,tag:null,aiDesc:null};
      setAssets(p=>[...p,asset]);
      if(isImage){
        try{
          const b64=await new Promise(res=>{const r=new FileReader();r.onload=()=>res(r.result.split(",")[1]);r.readAsDataURL(file);});
          const resp=await fetch("https://api.anthropic.com/v1/messages",{
            method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:100,messages:[{role:"user",content:[
              {type:"image",source:{type:"base64",media_type:file.type,data:b64}},
              {type:"text",text:"Describe this image's mood and emotional feel in one short sentence, poetically. No ending punctuation."}
            ]}]}),
          });
          const data=await resp.json();
          const desc=data.content?.[0]?.text||"";
          setAssets(p=>p.map(a=>a.id===asset.id?{...a,aiDesc:desc}:a));
          setSuggestion("These notes match what you're working on");
        }catch{}
      }
    }
  },[getCtx]);

  const handleTag=(assetId,tagId)=>{
    setAssets(p=>p.map(a=>a.id===assetId?{...a,tag:a.tag===tagId?null:tagId}:a));
    const tag=COLOR_TAGS.find(t=>t.id===tagId);
    setSuggestion(`Files tagged ${tag?.id} match your current session mood`);
  };

  const handleTrackClick=(idx)=>{
    if(idx===activeTrack){ setFxPopup(p=>!p); }
    else { setActiveTrack(idx); setFxPopup(false); }
    getCtx();
  };

  /* ═══ RENDER ═══ */
  return (
    <div style={{width:"100vw",height:"100vh",overflow:"hidden",display:"flex",flexDirection:"column",background:"#EEEEF3",fontFamily:"system-ui,-apple-system,sans-serif"}}>

      {/* TOP BAR */}
      <div style={{height:52,display:"flex",alignItems:"center",gap:10,background:"white",borderBottom:"1px solid #E0E0E8",padding:"0 16px",flexShrink:0,zIndex:20}}>
        <span style={{fontSize:20,color:"#444",marginRight:2}}>→</span>
        <span style={{fontSize:19,fontWeight:800,color:"#1A1A1A",letterSpacing:-0.8}}>Synthonica</span>
        <div style={{flex:1,display:"flex",justifyContent:"center"}}>
          <div style={{display:"flex",alignItems:"center",gap:8,background:"#F5F5F8",borderRadius:20,padding:"6px 16px",border:"1px solid #E0E0E8",width:280}}>
            <span style={{fontSize:13,color:"#C0C0C8"}}>✦</span>
            <input placeholder="Search…" style={{border:"none",background:"transparent",outline:"none",fontSize:13,color:"#333",flex:1,fontFamily:"system-ui"}}/>
          </div>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:8,marginLeft:"auto"}}>
          <span style={{fontSize:22}}>💀</span>
          <span style={{fontSize:14,fontWeight:600,color:"#333"}}>Eddy</span>
        </div>
      </div>

      {/* BODY */}
      <div style={{flex:1,display:"flex",overflow:"hidden",minHeight:0}}>

        {/* LEFT SIDEBAR */}
        <div style={{width:40,background:"#C4C8DC",borderRight:"1px solid #B4B8CC",display:"flex",flexDirection:"column",alignItems:"center",paddingTop:10,zIndex:10,flexShrink:0}}>
          <div style={{display:"flex",flexDirection:"column",gap:3.5,marginBottom:14,cursor:"pointer"}}>
            {[0,1,2].map(i=><div key={i} style={{width:16,height:2,background:"#666",borderRadius:1}}/>)}
          </div>
          <div style={{fontSize:14,color:"#666",marginBottom:14}}>☀</div>
          <div style={{width:9,height:9,borderRadius:"50%",background:"#0A84FF",marginBottom:3}}/>
          <div style={{width:7,height:7,borderRadius:"50%",background:"#C0C4D8",marginBottom:14}}/>

          <button onClick={()=>setPanel(p=>p==="library"?null:"library")} style={{writingMode:"vertical-rl",transform:"rotate(180deg)",background:"transparent",border:"none",cursor:"pointer",fontSize:11,fontWeight:700,letterSpacing:0.8,color:panel==="library"?"#0A84FF":"#555",padding:"8px 0",marginBottom:8}}>Library</button>

          <div style={{width:9,height:9,borderRadius:"50%",background:"#0A84FF",margin:"4px 0 2px"}}/>
          <div style={{width:7,height:7,borderRadius:"50%",background:"#C0C4D8",marginBottom:14}}/>
          <div style={{cursor:"pointer",color:"#666",fontSize:14,fontWeight:700}}>›</div>

          <div style={{flex:1}}/>
          <button onClick={()=>setPanel(p=>p==="echoes"?null:"echoes")} style={{writingMode:"vertical-rl",transform:"rotate(180deg)",background:"transparent",border:"none",cursor:"pointer",fontSize:11,fontWeight:700,letterSpacing:0.8,color:panel==="echoes"?"#BF5AF2":"#555",padding:"8px 0",marginBottom:10}}>Echoes</button>
          <div style={{fontSize:18,color:"#888",marginBottom:14}}>✦</div>
        </div>

        {/* SLIDE PANEL */}
        {panel && (
          <div style={{width:244,background:"#E0E2EE",borderRight:"1px solid #C8CADC",display:"flex",flexDirection:"column",flexShrink:0,overflow:"hidden",zIndex:9}}>
            <div style={{padding:"10px 12px",borderBottom:"1px solid #C8CADC",display:"flex",justifyContent:"space-between",alignItems:"center",flexShrink:0}}>
              <span style={{fontSize:13,fontWeight:700,color:"#222"}}>{panel==="library"?"Library":"✦ Echoes"}</span>
              <button onClick={()=>setPanel(null)} style={{background:"none",border:"none",cursor:"pointer",fontSize:18,color:"#AAA",lineHeight:1}}>×</button>
            </div>
            {panel==="library"
              ? <LibraryPanel assets={assets} onUpload={handleUpload} onTag={handleTag}/>
              : <EchoesPanel assets={assets} suggestion={suggestion}/>
            }
          </div>
        )}

        {/* MAIN */}
        <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden",minWidth:0}}>

          {/* TOP: Tracks + Camera */}
          <div style={{display:"flex",flexShrink:0,background:"#EEEEF3"}}>

            {/* Tracks */}
            <div style={{flex:1,padding:"12px 14px 8px",position:"relative",minWidth:0}}>
              {tracks.map((t,idx)=>(
                <TrackRow key={t.id} track={t} isActive={activeTrack===idx}
                  onClick={()=>handleTrackClick(idx)}
                  onFile={e=>handleUpload(e,true)}
                />
              ))}
              <div style={{display:"flex",gap:8,marginTop:6}}>
                <button style={{width:34,height:34,borderRadius:8,background:"white",border:"1px solid #D8D8E2",cursor:"pointer",fontSize:16,display:"flex",alignItems:"center",justifyContent:"center"}}>💾</button>
                <button onClick={()=>{getCtx();toggleTrack(activeTrack);}} style={{width:34,height:34,borderRadius:"50%",background:"#FF3B30",border:"none",cursor:"pointer",boxShadow:tracks[activeTrack]?.playing?"0 0 0 4px rgba(255,59,48,0.25)":"none",transition:"box-shadow 0.2s"}}/>
              </div>

              {/* FX Popup */}
              {fxPopup && (
                <div style={{position:"absolute",left:90,top:55,zIndex:30,background:"white",borderRadius:14,boxShadow:"0 12px 40px rgba(0,0,0,0.18)",padding:"16px 18px",width:200,display:"flex",flexDirection:"column",gap:12}}>
                  <div style={{display:"flex",gap:6,alignItems:"flex-start"}}>
                    <div style={{display:"flex",flexDirection:"column",gap:1}}>
                      {["+10","0","-10","-20","-30","-40","-50","-60","-70"].map(l=><span key={l} style={{fontSize:8,color:"#BBB",fontFamily:"system-ui"}}>{l}</span>)}
                    </div>
                    <div style={{position:"relative",width:26,height:155,background:"#EBEBEF",borderRadius:4,cursor:"pointer"}}
                      onClick={e=>{const r=e.currentTarget.getBoundingClientRect();setFxVol((e.clientY-r.top)/r.height);}}>
                      <div style={{position:"absolute",left:"50%",top:`${fxVol*100}%`,transform:"translate(-50%,-50%)",width:16,height:16,borderRadius:"50%",background:"#FF3B30",cursor:"pointer"}}/>
                    </div>
                  </div>
                  <Knob label="Volume" value={fxVol} onChange={v=>{setFxVol(v);if(masterGainRef.current) masterGainRef.current.gain.value=v;}} size={60}/>
                </div>
              )}
            </div>

            {/* Camera */}
            <div style={{width:420,height:290,background:"#111",flexShrink:0,position:"relative",overflow:"hidden"}}>
              <video ref={videoRef} style={{width:"100%",height:"100%",objectFit:"cover",transform:"scaleX(-1)",display:"block"}} playsInline muted/>
              {particles.map(p=>(
                <div key={p.id} style={{position:"absolute",left:p.x,top:p.y,width:p.size,height:p.size,borderRadius:"50%",background:p.color,opacity:p.op,pointerEvents:"none",transform:"translate(-50%,-50%)"}}/>
              ))}
              {leftPos && <div style={{position:"absolute",left:`${leftPos.x}%`,top:`${leftPos.y}%`,width:22,height:22,borderRadius:"50%",border:"2.5px solid #30D158",transform:"translate(-50%,-50%)",pointerEvents:"none"}}/>}
              {rightPos && <div style={{position:"absolute",left:`${rightPos.x}%`,top:`${rightPos.y}%`,width:22,height:22,borderRadius:"50%",border:"2.5px solid #0A84FF",transform:"translate(-50%,-50%)",pointerEvents:"none"}}/>}
              {!cameraReady && (
                <div style={{position:"absolute",inset:0,background:"rgba(10,10,18,0.78)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:8}}>
                  <div style={{fontSize:30}}>✋</div>
                  <span style={{fontSize:12,color:"#CCC",fontFamily:"system-ui",textAlign:"center",padding:"0 20px"}}>
                    Loading hand tracking…<br/><span style={{fontSize:10,color:"#888"}}>Allow camera access when prompted</span>
                  </span>
                </div>
              )}
              <div style={{position:"absolute",top:8,right:8,display:"flex",flexDirection:"column",gap:4}}>
                <div style={{width:8,height:8,borderRadius:"50%",background:"#0A84FF"}}/>
                <div style={{width:6,height:6,borderRadius:"50%",background:"#444"}}/>
              </div>
            </div>

            {/* Right dots */}
            <div style={{display:"flex",flexDirection:"column",justifyContent:"center",gap:4,paddingLeft:6,paddingRight:6}}>
              <div style={{width:8,height:8,borderRadius:"50%",background:"#0A84FF"}}/>
              <div style={{width:6,height:6,borderRadius:"50%",background:"#C8CCE0"}}/>
            </div>
          </div>

          {/* BOTTOM: Working Station */}
          <div style={{flex:1,background:"#E6E6EC",padding:"10px 14px 6px",display:"flex",flexDirection:"column",overflow:"hidden"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8,flexShrink:0}}>
              <span style={{fontSize:14,fontWeight:700,color:"#333"}}>Working Station</span>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <span style={{fontSize:10,color:leftPos?"#30D158":"#CCC",fontFamily:"system-ui"}}>{leftPos?"L ●":"L ○"}</span>
                <span style={{fontSize:10,color:rightPos?"#0A84FF":"#CCC",fontFamily:"system-ui"}}>{rightPos?"R ●":"R ○"}</span>
              </div>
            </div>

            {/* DJ row */}
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flex:1}}>

              {/* Left dots + platter */}
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <div style={{display:"flex",flexDirection:"column",gap:4}}>
                  <div style={{width:8,height:8,borderRadius:"50%",background:"#0A84FF"}}/>
                  <div style={{width:6,height:6,borderRadius:"50%",background:"#C8CCE0"}}/>
                </div>
                <div onClick={()=>{getCtx();toggleTrack(0);}} style={{cursor:"pointer"}}>
                  <Platter playing={tracks[0].playing}/>
                </div>
              </div>

              {/* Center cluster */}
              <div style={{display:"flex",alignItems:"center",gap:12}}>
                <div style={{display:"flex",flexDirection:"column",gap:4}}>
                  <div style={{width:8,height:8,borderRadius:"50%",background:"#0A84FF"}}/>
                  <div style={{width:6,height:6,borderRadius:"50%",background:"#C8CCE0"}}/>
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:14}}>
                  <div style={{display:"flex",gap:18}}>
                    <Knob label="Grain" value={knobs.grain} onChange={v=>setKnobs(k=>({...k,grain:v}))}/>
                    <Knob label="Reverb" value={knobs.reverb} onChange={v=>setKnobs(k=>({...k,reverb:v}))}/>
                  </div>
                  <div style={{display:"flex",gap:18}}>
                    <Knob label="Input" value={knobs.input} onChange={v=>setKnobs(k=>({...k,input:v}))}/>
                    <Knob label="Output" value={knobs.output} onChange={v=>{setKnobs(k=>({...k,output:v}));if(masterGainRef.current) masterGainRef.current.gain.value=v;}}/>
                  </div>
                </div>
                <FadeSlider value={fade} onChange={v=>{setFade(v);if(masterGainRef.current) masterGainRef.current.gain.value=Math.max(0.05,0.9-v*0.75);}}/>
              </div>

              {/* Right platter */}
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <div onClick={()=>{getCtx();toggleTrack(1);}} style={{cursor:tracks[1].name?"pointer":"default"}}>
                  <Platter playing={tracks[1].playing}/>
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:4}}>
                  <div style={{width:8,height:8,borderRadius:"50%",background:"#0A84FF"}}/>
                  <div style={{width:6,height:6,borderRadius:"50%",background:"#C8CCE0"}}/>
                </div>
              </div>
            </div>

            {/* Axis toolbar */}
            <div style={{display:"flex",justifyContent:"center",marginTop:6,flexShrink:0}}>
              <div style={{display:"inline-flex",alignItems:"center",gap:2,background:"#F5D050",borderRadius:24,padding:"5px 6px",border:"1.5px solid #C9A800"}}>
                {[{key:"x",label:"X",sub:"Fx",color:"#E53935"},{key:"y",label:"Y",sub:"Fade",color:"#43A047"},{key:"z",label:"Z",sub:"Color",color:"#1565C0"}].map(ax=>(
                  <button key={ax.key} onClick={()=>{setAxisMode(ax.key);getCtx();}} style={{background:axisMode===ax.key?"rgba(255,255,255,0.55)":"transparent",border:"none",borderRadius:18,padding:"4px 14px",cursor:"pointer",display:"flex",alignItems:"center",gap:5,transition:"background 0.15s"}}>
                    <span style={{fontSize:13,fontWeight:800,color:ax.color,fontFamily:"system-ui"}}>{ax.label}</span>
                    <span style={{fontSize:11,color:"#777",fontFamily:"system-ui"}}>{ax.sub}</span>
                  </button>
                ))}
                <button onClick={()=>{setGestureOn(g=>!g);getCtx();}} style={{background:gestureOn?"#1C1C1E":"#D0D0D8",color:gestureOn?"#30D158":"#888",border:"none",borderRadius:18,padding:"5px 16px",cursor:"pointer",fontSize:12,fontWeight:700,fontFamily:"system-ui",marginLeft:2,transition:"all 0.2s"}}>
                  {gestureOn?"On":"Off"}
                </button>
              </div>
            </div>

            {/* Gesture guide */}
            <div style={{display:"flex",justifyContent:"center",gap:20,marginTop:4}}>
              {[["🤏","Pinch → note"],["✋","L hand → fade"],["👋","R hand → scrub"]].map(([ic,lb])=>(
                <div key={lb} style={{display:"flex",alignItems:"center",gap:3}}>
                  <span style={{fontSize:11}}>{ic}</span>
                  <span style={{fontSize:9,color:"#AAAAAA",fontFamily:"system-ui"}}>{lb}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
