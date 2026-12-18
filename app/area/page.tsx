"use client";
import {useEffect,useState} from "react";
import AreaAuthGate from "./area-auth-gate";
import WeightTracker from "./weight-tracker";
import NutritionTracker from "./nutrition-tracker";
import TrainingTracker from "./training-tracker";
import GoalTracker from "./goal-tracker";
import FitnessShop from "./fitness-shop";
import {Home,Dumbbell,Salad,Activity,Target,Settings,Bell,ChevronRight,ShoppingBag,Droplets,Utensils} from "lucide-react";
type VisualPreference="male"|"female"|"neutral";
type Tab="inicio"|"treino"|"nutricao"|"evolucao"|"metas"|"loja";
const tabs=[{id:"inicio",label:"Início",Icon:Home},{id:"treino",label:"Treino",Icon:Dumbbell},{id:"nutricao",label:"Nutrição",Icon:Salad},{id:"evolucao",label:"Evolução",Icon:Activity},{id:"metas",label:"Metas",Icon:Target},{id:"loja",label:"Loja",Icon:ShoppingBag}] as const;
const iso=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
function DashboardContent(){
 const [tab,setTab]=useState<Tab>("inicio");
 const [postWorkout,setPostWorkout]=useState(false);
 const [water,setWater]=useState<{id:string;amount_ml:number}[]|null>(null);
 const [waterError,setWaterError]=useState("");const [waterBusy,setWaterBusy]=useState(false);const [waterCustom,setWaterCustom]=useState("");
 const waterRequest=async(path:string,init:RequestInit={})=>{const s=JSON.parse(localStorage.getItem("nutrifit360.session")||"null");const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key||!s?.access_token)throw Error("Entre novamente.");const res=await fetch(url+"/rest/v1/nutrifit360_water_entries"+path,{...init,headers:{apikey:key,Authorization:"Bearer "+s.access_token,"Content-Type":"application/json",Prefer:"return=representation"},cache:"no-store"});if(!res.ok)throw Error("Não foi possível atualizar a hidratação.");return res;};
 async function loadWater(){try{const res=await waterRequest("?select=id,amount_ml&consumed_on=eq."+iso(new Date())+"&order=created_at.desc");setWater(await res.json());setWaterError("");}catch(e){setWaterError(e instanceof Error?e.message:"Falha ao carregar.");}}
 async function changeWater(amount:number,id?:string){if(waterBusy)return;if(!id&&(!Number.isInteger(amount)||amount<1||amount>2000)){setWaterError("Informe entre 1 e 2.000 ml por registro.");return;}setWaterBusy(true);setWaterError("");try{await waterRequest(id?"?id=eq."+encodeURIComponent(id):"",id?{method:"DELETE"}:{method:"POST",body:JSON.stringify({amount_ml:amount,consumed_on:iso(new Date())})});setWaterCustom("");await loadWater();}catch(e){setWaterError(e instanceof Error?e.message:"Falha ao salvar.");}finally{setWaterBusy(false);}}

 const [name,setName]=useState("");
 const [visual,setVisual]=useState<VisualPreference|null>(null);
 const [visualReady,setVisualReady]=useState(false);
 const [visualBusy,setVisualBusy]=useState(false);
 const [visualStatus,setVisualStatus]=useState("");
 const [sceneFailed,setSceneFailed]=useState(false);
 const [avatarFailed,setAvatarFailed]=useState(false);
 const sceneSrc=visual==="male"?"/images/scene-male.webp":visual==="female"?"/images/scene-female.webp":null;
 const [privateAvatar,setPrivateAvatar]=useState<string|null>(null);
 const [privateScene,setPrivateScene]=useState<string|null>(null);
 const [privateSceneFailed,setPrivateSceneFailed]=useState(false);
 useEffect(()=>{
  const abort=new AbortController();
  const objectUrls:string[]=[];
  function imageUrl(encoded:unknown){
   if(typeof encoded!=="string"||encoded.length>699052||!/^\/9j\/[A-Za-z0-9+/=]+$/.test(encoded))return null;
   try{const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(encoded),char=>char.charCodeAt(0))],{type:"image/jpeg"}));objectUrls.push(url);return url;}catch{return null;}
  }
  async function loadAvatar(){
   try{
    const session=JSON.parse(localStorage.getItem("nutrifit360.session")||"null");
    const service=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const id=session?.user?.id, token=session?.access_token;
    if(!service||!key||typeof token!=="string"||typeof id!=="string"||!(/^[0-9a-f-]{36}$/i).test(id))return;
    const response=await fetch(service+"/rest/v1/nutrifit360_private_avatars?select=jpeg_base64,scene_jpeg_base64&user_id=eq."+encodeURIComponent(id)+"&limit=1",{headers:{apikey:key,Authorization:"Bearer "+token},cache:"no-store",signal:abort.signal});
    if(!response.ok)return;
    const rows=await response.json();
    if(abort.signal.aborted||!Array.isArray(rows)||!rows[0])return;
    setPrivateAvatar(imageUrl(rows[0].jpeg_base64));
    setPrivateScene(imageUrl(rows[0].scene_jpeg_base64));
   }catch{/* Keep the standard avatar if no private image is available. */}
  }
  void loadAvatar();
  return ()=>{abort.abort();objectUrls.forEach(url=>URL.revokeObjectURL(url));};
 },[]);
 const avatarSrc=privateAvatar||(visual==="male"?"/images/avatar-male.webp":visual==="female"?"/images/avatar-female.webp":null);
 useEffect(()=>{setSceneFailed(false);setAvatarFailed(false);},[visual,privateAvatar]);
 useEffect(()=>{setPrivateSceneFailed(false);},[privateScene]);
 async function saveVisual(value:VisualPreference){if(visualBusy)return;setVisualBusy(true);setVisualStatus("");try{const session=JSON.parse(localStorage.getItem("nutrifit360.session")||"null");const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key||!session?.access_token||!session?.user?.id)throw Error("Entre novamente.");const res=await fetch(url+"/rest/v1/nutrifit360_profiles?user_id=eq."+encodeURIComponent(session.user.id),{method:"PATCH",headers:{apikey:key,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({visual_preference:value})});if(!res.ok)throw Error("Não foi possível salvar a preferência.");const rows=await res.json();if(rows.length!==1||rows[0].visual_preference!==value)throw Error("Não foi possível confirmar a atualização.");setVisual(value);setVisualStatus("Preferência salva. Seu visual foi atualizado.");}catch(e){setVisualStatus(e instanceof Error?e.message:"Falha ao salvar.");}finally{setVisualBusy(false);}}
 const [meals,setMeals]=useState<number|null>(null);
 const [days,setDays]=useState<number[]|null>(null);
 const [goal,setGoal]=useState<number|null>(null);
 const [error,setError]=useState("");
 const [panel,setPanel]=useState<"perfil"|"avisos"|"agua"|null>(null);
 useEffect(()=>{if(tab==="inicio"||panel==="agua")void loadWater();},[tab,panel]);
 useEffect(()=>{
 if(tab!=="inicio")return;
 let live=true;
 async function load(){
 try{
 const s=JSON.parse(localStorage.getItem("nutrifit360.session")||"null");
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!s?.access_token||!url||!key)throw new Error("Sessão indisponível.");
 const headers={apikey:key,Authorization:"Bearer "+s.access_token};
 const today=new Date(), monday=new Date(today);monday.setDate(today.getDate()-((today.getDay()+6)%7));
 const paths=["nutrifit360_profiles?select=full_name,visual_preference&user_id=eq."+encodeURIComponent(s.user.id)+"&limit=1","nutrifit360_meal_entries?select=id&consumed_at=eq."+iso(today),"nutrifit360_training_sessions?select=performed_at,duration_minutes&performed_at=gte."+iso(monday)+"&performed_at=lte."+iso(today),"nutrifit360_goals?select=target_value&goal_type=eq.workouts&status=eq.active&order=created_at.desc&limit=1"];
 const res=await Promise.all(paths.map(p=>fetch(url+"/rest/v1/"+p,{headers,cache:"no-store"})));
 if(res.some(r=>!r.ok))throw new Error("Não foi possível atualizar seus indicadores.");
 const [profiles,m,t,g]=await Promise.all(res.map(r=>r.json()));
 if(!live)return;
 setName(profiles[0]?.full_name?.split(" ")[0]||"");const pref=profiles[0]?.visual_preference;setVisual(pref==="male"||pref==="female"||pref==="neutral"?pref:null);setVisualReady(Boolean(profiles[0]));setMeals(m.length);
 setDays(Array.from({length:7},(_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);return t.filter((x:{performed_at:string})=>x.performed_at===iso(d)).reduce((a:number,x:{duration_minutes:number})=>a+Number(x.duration_minutes||0),0)}));
 const target=Number(g[0]?.target_value);setGoal(target>0?Math.min(100,Math.round(t.length/target*100)):null);setError("");
 }catch(e){if(live)setError(e instanceof Error?e.message:"Falha ao carregar.");}
 }void load();return()=>{live=false};
 },[tab]);
 const navigate=(next:Tab)=>{setTab(next);setPanel(null);window.scrollTo({top:0,behavior:"instant"});};
 return <main className="nf-store nf360-clay"><div className="clay-frame">
 <header className="clay-header"><div className="clay-brand clay-card"><a href="/" aria-label="Nutrifit"><img src="/images/nf-loja.svg" alt="NutriFit" width="44" height="44"/></a><strong className="clay-wordmark">Nutri<span>Fit</span><b>360</b></strong><span className="clay-greeting">Olá,<br/>{name||"bem-vindo"}! 💪</span><button aria-label="Notificações" onClick={()=>setPanel("avisos")}><Bell/></button></div><button className="clay-avatar clay-card" aria-label="Perfil" onClick={()=>setPanel("perfil")}>{avatarSrc&&!avatarFailed?<img key={avatarSrc} src={avatarSrc} alt="Seu avatar Nutrifit" style={privateAvatar?{objectPosition:"center 8%"}:undefined} width={108} height={108} onError={()=>setAvatarFailed(true)}/>:name?name[0].toUpperCase():"👤"}</button></header>
 {tab==="inicio"?<>
 <section className="clay-card nf360-intro"><small>NUTRIFIT 360°</small><h1>Seu treino. Sua alimentação. Sua evolução.</h1><p>Da academia à sua mesa. Tudo conectado.</p><button onClick={()=>navigate("treino")}><Dumbbell size={17}/> Registrar treino</button><button onClick={()=>navigate("loja")}><ShoppingBag size={17}/> Explorar refeições</button></section>
 <div className="clay-stats"><div className="clay-card clay-pair"><button onClick={()=>navigate("nutricao")}>Refeições do dia<strong>{error?"—":meals===null?"…":String(meals).padStart(2,"0")} <span><Utensils size={19}/></span></strong></button><button onClick={()=>setPanel("agua")}>Água<strong>{water===null?"—":(water.reduce((a,w)=>a+Number(w.amount_ml),0)/1000).toLocaleString("pt-BR",{maximumFractionDigits:2})+" L"} <span><Droplets size={19}/></span></strong></button></div><button className="clay-ticket" onClick={()=>navigate("metas")}><span>Meta da Semana<strong>{error?"—":goal===null?"—":goal+"%"} <Target size={18}/></strong></span></button></div>
 <div className="clay-center"><aside className="clay-card clay-side" aria-label="Atalhos" hidden><button className="selected" aria-label="Início" onClick={()=>navigate("inicio")}><Home/></button><button aria-label="Treino" onClick={()=>navigate("treino")}><Dumbbell/></button><button aria-label="Evolução" onClick={()=>navigate("evolucao")}><Activity/></button><button aria-label="Configurações" onClick={()=>setPanel("perfil")}><Settings/></button></aside><div className="clay-scene">{privateScene&&!privateSceneFailed?<img src={privateScene} width={1448} height={1086} alt="Seu personagem NutriFit na academia" onError={()=>setPrivateSceneFailed(true)}/>:sceneSrc&&!sceneFailed?<img key={sceneSrc} src={sceneSrc} width={1448} height={1086} fetchPriority="high" decoding="async" onError={()=>setSceneFailed(true)} alt={visual==="male"?"Ilustração 3D masculina de academia":"Ilustração 3D feminina de academia"}/>:<div className="nf360-visual-pending"><Dumbbell size={42}/><strong>Seu espaço. Sua evolução.</strong><p>{sceneFailed?"Não foi possível carregar sua arte.":visual==="neutral"?"Seu painel de treino e nutrição.":"Escolha seu estilo visual no perfil."}</p><button onClick={()=>setPanel("perfil")}><Settings size={16}/> Personalizar visual</button></div>}</div></div>
 <div className="clay-lower"><button className="clay-card clay-chart" onClick={()=>navigate("treino")}><strong>Evolução Semanal <span>↗</span></strong><div className="clay-bars">{(days||Array(7).fill(0)).map((v,i)=><div key={i}><i style={{height:days&&v?Math.max(8,100*v/Math.max(1,...days))+"%":"2px"}}/><small>{"STQQSSD"[i]}</small></div>)}</div><small>Minutos de treino registrados</small>{days&&days.every(v=>v===0)&&<small>Nenhum treino nesta semana</small>}</button><section className="clay-card clay-awards"><strong>Minha jornada</strong><button onClick={()=>navigate("treino")}><Dumbbell size={16}/> Treinos <ChevronRight size={14}/></button><button onClick={()=>navigate("metas")}><Target size={16}/> Metas <ChevronRight size={14}/></button><button onClick={()=>navigate("nutricao")}><Salad size={16}/> Nutrição <ChevronRight size={14}/></button><small>Explore sua jornada</small></section></div>
 <button className="clay-card clay-tip" onClick={()=>setPanel("agua")}><span>💡</span><span><strong>Dica do Dia</strong><br/>Beba água e mantenha sua alimentação equilibrada!</span><ChevronRight/></button>
 {error&&<p role="alert" className="clay-error">{error}</p>}
 </>:<section className="clay-card clay-module"><h1>{tabs.find(t=>t.id===tab)?.label}</h1>{tab==="treino"?<TrainingTracker onCompleted={()=>{setPostWorkout(true);navigate("loja")}}/>:tab==="nutricao"?<><NutritionTracker/><button className="nf360-food-link" onClick={()=>navigate("loja")}>Explorar produtos Nutrifit →</button></>:tab==="evolucao"?<WeightTracker/>:tab==="loja"?<FitnessShop postWorkout={postWorkout}/>:<GoalTracker/>}</section>}
 <footer className="clay-disclaimer">Acompanhamento informativo; não substitui orientação profissional.</footer>
 <nav className="clay-card clay-nav" aria-label="Navegação Nutrifit 360">{tabs.map(({id,label,Icon})=><button key={id} aria-current={tab===id?"page":undefined} onClick={()=>navigate(id)} className={tab===id?"selected":""}><span><Icon/></span>{label}</button>)}</nav>
 {panel&&<div className="clay-overlay" onClick={()=>setPanel(null)}><section className="clay-card clay-dialog" role="dialog" aria-modal="true" aria-label={panel} onClick={e=>e.stopPropagation()}><h2>{panel==="perfil"?"Meu perfil":panel==="avisos"?"Notificações":"Hidratação"}</h2>{panel==="agua"?<div className="nf360-water"><strong>{water===null?"—":water.reduce((a,w)=>a+Number(w.amount_ml),0).toLocaleString("pt-BR")+" ml"} registrados hoje</strong><p>Registre o que já bebeu, de acordo com suas necessidades e orientação profissional.</p><div className="nf360-water-buttons">{[200,250,500].map(v=><button key={v} disabled={waterBusy} onClick={()=>void changeWater(v)}>+ {v} ml</button>)}</div><label>Outra quantidade (ml)<input type="number" min="1" max="2000" step="1" value={waterCustom} onChange={e=>setWaterCustom(e.target.value)}/></label><button disabled={waterBusy||!waterCustom} onClick={()=>void changeWater(Number(waterCustom))}>Registrar</button>{waterError&&<p role="alert">{waterError} <button onClick={()=>void loadWater()}>Atualizar</button></p>}<div className="nf360-water-history">{water?.map(w=><div key={w.id}><span>{w.amount_ml} ml</span><button disabled={waterBusy} aria-label={"Remover registro de "+w.amount_ml+" ml"} onClick={()=>void changeWater(0,w.id)}>Remover</button></div>)}</div></div>:<p>{panel==="perfil"?name||"Sua conta Nutrifit":"Não há central de notificações configurada."}</p>}{panel==="perfil"&&<><div className="nf360-visual-settings"><h3>Meu estilo visual</h3><p>Escolha como prefere visualizar a Nutrifit 360°. A preferência é salva na sua conta.</p>{([["male","Masculino"],["female","Feminino"],["neutral","Neutro"]] as const).map(([id,label])=><button key={id} type="button" aria-pressed={visual===id} disabled={visualBusy||!visualReady} onClick={()=>void saveVisual(id)}>{label}{visual===id?" ✓":""}</button>)}{visualStatus&&<p role="status">{visualStatus}</p>}<small>Escolha entre as artes 3D oficiais ou mantenha o visual neutro.</small></div><button onClick={()=>{localStorage.removeItem("nutrifit360.session");window.location.reload()}}>Sair da conta</button></>}<button onClick={()=>setPanel(null)}>Fechar</button></section></div>}
 </div><style jsx global>{`
 .nf360-clay{color-scheme:light;min-height:100svh;background:radial-gradient(ellipse at 32% 8%,#faf7f3,#e8e4e3 70%);color:#211e1c;font-family:inherit;--green:var(--shop-leaf);--orange:var(--shop-orange);padding:16px 14px 100px}.nf360-clay *{box-sizing:border-box}.clay-frame{max-width:540px;margin:auto;position:relative}.clay-card{border:0;border-radius:26px;background:linear-gradient(145deg,#fffdfa,#f3eae4);box-shadow:inset 2px 3px 5px #fff,inset -3px -4px 7px #d7c9bd55,6px 9px 14px #82766b45,-4px -4px 11px #ffffffb0}.nf360-clay button{font:inherit;color:inherit;cursor:pointer;border:0;background:none}.nf360-clay button:focus-visible{outline:3px solid #e87915;outline-offset:3px}.clay-header{display:grid;grid-template-columns:minmax(0,1fr) 64px;gap:12px;align-items:center;margin:12px 0 22px}.clay-brand{display:flex;align-items:center;gap:6px;padding:12px 8px;min-width:0;min-height:82px}.clay-brand a{text-decoration:none}.clay-logo{display:grid;place-content:center;grid-auto-flow:column;position:relative;border-radius:50%;background:linear-gradient(145deg,#333,#000);width:43px;height:43px;color:#fff;font-weight:900;font-size:21px;box-shadow:3px 5px 8px #0003}.clay-logo i{color:#ff781d;font-style:normal}.clay-logo em{position:absolute;right:-4px;top:-13px;font-size:19px}.clay-wordmark{font-size:clamp(12px,3.8vw,21px);line-height:.95;white-space:nowrap;letter-spacing:-.7px}.clay-wordmark span{color:#549700}.clay-wordmark b{display:block;color:#f36b16;font-size:1.45em;font-style:italic;text-align:center}.clay-greeting{border-left:1px solid #c9c0b8;padding-left:7px;font-weight:800;font-size:clamp(11px,3.4vw,19px);line-height:1.18;overflow-wrap:anywhere}.clay-brand button{align-self:flex-start;padding:0;color:#77706d}.clay-brand svg{width:17px}.nf360-clay .clay-avatar{aspect-ratio:1;border-radius:50%;font-size:32px;color:#545044;border:5px solid #fff8ef;background:radial-gradient(circle,#fdf9f4,#dcd3ca);box-shadow:5px 6px 10px #82766b55}.clay-stats{display:grid;grid-template-columns:1.6fr 1fr;gap:14px;align-items:center}.clay-pair{display:grid;grid-template-columns:1.15fr 1fr;padding:13px 8px}.clay-pair button{text-align:left;font-size:clamp(11px,3.1vw,17px);padding:0 6px}.clay-pair button+button{border-left:1px solid #c8bfb7}.clay-pair strong,.clay-ticket strong{display:flex;align-items:center;justify-content:space-between;font-size:clamp(19px,5.9vw,34px);line-height:1.25;white-space:nowrap}.clay-pair strong span{font-size:.8em}.nf360-clay .clay-ticket{padding:10px;background:linear-gradient(145deg,#d4f537,#9cc500);border-radius:16px;box-shadow:inset 2px 3px 5px #eaff8c,5px 7px 10px #83884955}.clay-ticket>span{display:block;background:#fff8ef;border-radius:10px;padding:6px;font-size:clamp(10px,2.9vw,16px);text-align:left;box-shadow:3px 4px 6px #63720044}.clay-center{display:block;margin:16px 0 10px}.nf360-clay .clay-side{display:none}.clay-side{padding:10px 5px;display:grid;gap:15px;border-radius:24px}.clay-side button{aspect-ratio:1;display:grid;place-items:center;border-radius:12px;color:#746c67;padding:5px;filter:drop-shadow(1px 3px 2px #72625b55)}.clay-side svg,.clay-nav svg{width:25px;height:25px;stroke-width:3}.clay-side button.selected,.clay-nav button.selected>span{background:linear-gradient(145deg,#d3f32c,#a7d000);box-shadow:inset 2px 2px 4px #efffa0,3px 4px 6px #7c8f3b44}.clay-scene img{display:block;width:100%;height:auto;aspect-ratio:360/244;object-fit:contain;border-radius:12px;mix-blend-mode:normal}.clay-lower{display:grid;grid-template-columns:1.3fr 1fr;gap:12px;margin-left:0;margin-top:8px}.nf360-clay .clay-chart{display:flex;flex-direction:column;align-items:stretch;text-align:left;padding:13px 11px;background:linear-gradient(145deg,#fffdfa,#f3eae4)}.clay-chart strong,.clay-awards>strong{font-size:clamp(12px,3.2vw,18px)}.clay-chart strong span{color:var(--shop-orange);float:right;font-size:23px;line-height:1}.clay-bars{height:88px;display:flex;gap:5px;align-items:stretch;margin:8px 0 4px}.clay-bars>div{display:flex;flex-direction:column;justify-content:flex-end;flex:1;min-width:0;align-items:center}.clay-bars i{display:block;width:100%;border-radius:7px;background:linear-gradient(90deg,#b6aeae,#817a7b);box-shadow:inset 2px 2px 3px #fff5,3px 4px 5px #75695744}.clay-bars>div:nth-child(even) i{background:linear-gradient(90deg,#d5f52a,#91ba00)}.clay-bars small,.clay-chart>small,.clay-awards>small{font-size:9px;color:#665c56}.clay-awards{padding:12px 9px;display:grid;gap:6px;align-content:start}.clay-awards button{display:flex;align-items:center;justify-content:space-between;gap:3px;border-radius:18px;padding:5px 6px;font-size:clamp(10px,2.6vw,15px);background:#fffaf5;box-shadow:2px 3px 5px #a8978844}.nf360-clay .clay-tip{display:flex;align-items:center;gap:10px;text-align:left;width:100%;margin:17px 0 12px;padding:13px;background:linear-gradient(145deg,#fffdfa,#f3eae4);font-size:clamp(11px,3vw,16px)}.clay-tip>span:first-child{font-size:34px}.clay-tip strong{font-size:1.15em}.clay-tip svg{flex:none;width:18px}.clay-disclaimer{font-size:9px;color:#6e645c;text-align:center;margin:14px 0}.clay-nav{position:fixed;z-index:30;bottom:max(10px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(96%,540px);display:grid;grid-template-columns:repeat(6,minmax(0,1fr));padding:8px 5px;gap:3px}.clay-nav button{display:grid;place-items:center;gap:4px;font-size:clamp(10px,2.9vw,15px);min-height:51px}.clay-nav button>span{display:grid;place-items:center;width:90%;height:33px;border-radius:13px;color:#71665d}.clay-nav button.selected{font-weight:800}.clay-nav button.selected>span{color:white}.clay-module{padding:16px;margin-top:20px;min-width:0;--green:#557800;--orange:#b84a00;--muted:#59504a;--text:#211e1c;--panel:#fffaf5;--line:#c6bdb5}.nf360-clay .clay-module h1{color:#211e1c!important;font-size:24px;margin:0 0 12px}.clay-module input,.clay-module select,.clay-module textarea{color-scheme:dark}.clay-overlay{position:fixed;inset:0;background:#211e1c66;z-index:50;display:grid;place-items:center;padding:20px}.clay-dialog{padding:24px;max-width:350px}.clay-dialog{width:100%;max-height:85svh;overflow:auto}.nf360-water{display:grid;gap:9px}.nf360-water>strong{font-size:24px;color:#376c83}.nf360-water p{font-size:12px;line-height:1.5}.nf360-water-buttons{display:flex;flex-wrap:wrap;gap:5px}.nf360-clay .nf360-water-buttons button{margin:0;background:#d9edf4;color:#17465c;padding:10px;font-size:13px}.nf360-water label{display:grid;gap:6px;font-size:12px}.nf360-water input{border:1px solid #abb9bb;border-radius:9px;background:white;color:#211e1c;padding:10px;font-size:16px;width:100%}.nf360-water-history{max-height:150px;overflow:auto}.nf360-water-history>div{display:flex;align-items:center;justify-content:space-between;border-top:1px solid #ded6cc;font-size:12px}.nf360-clay .nf360-water-history button{background:none;text-decoration:underline;font-size:12px;padding:5px}.nf360-water button:disabled{opacity:.5}.clay-dialog h2{font-size:20px}.clay-dialog button{padding:12px;background:var(--shop-leaf);border-radius:12px;margin:8px}.clay-error{color:#8b2516;font-size:12px}
 .nf360-intro{padding:16px;margin:0 0 16px}.nf360-intro small{color:#537400;font-size:10px;font-weight:900;letter-spacing:2px}.nf360-clay .nf360-intro h1{color:#211e1c!important;font-size:23px;line-height:1.15;margin:6px 0}.nf360-intro p{font-size:12px;margin:8px 0}.nf360-intro button,.nf360-clay .nf360-food-link{display:inline-flex;align-items:center;gap:3px;background:var(--shop-leaf);padding:10px;border-radius:12px;font-size:12px;font-weight:800;margin:4px}.nf360-intro button+button{background:var(--shop-orange);color:#211e1c}.clay-nav button{font-size:clamp(9px,2.5vw,13px)}
 
 .nf360-clay{background:radial-gradient(ellipse at top left,#fffdfa 0%,#eeedea 65%,#e9e8e3 100%);padding:12px 16px calc(100px + env(safe-area-inset-bottom));}
 .nf360-clay .clay-card{border:1px solid #ffffffcf;background:linear-gradient(145deg,#fffefa,#f5f3ef);box-shadow:inset 1px 2px 3px #fff,0 8px 22px #3e3b2912,0 2px 5px #3e3b290a;border-radius:22px}
 .nf360-clay .clay-header{margin:6px 0 16px;gap:10px;grid-template-columns:minmax(0,1fr) 54px}
 .nf360-clay .clay-brand{min-height:65px;padding:9px 12px;gap:9px}
 .nf360-clay .clay-brand button{margin-left:auto;align-self:center;min-width:30px;min-height:40px;display:grid;place-items:center}
 .nf360-clay .clay-greeting{font-size:12px;line-height:1.3;min-width:0;overflow-wrap:anywhere}
 .nf360-clay .clay-wordmark{font-size:15px}.nf360-clay .clay-wordmark b{font-size:1.15em}
 .nf360-clay .clay-avatar{font-size:23px;border-radius:50%;color:#3c4b1d}
 .nf360-clay .nf360-intro{padding:19px 16px 16px}
 .nf360-clay .nf360-intro h1{font-size:clamp(23px,6vw,30px);letter-spacing:-.8px;line-height:1.15;max-width:19ch}
 .nf360-clay .nf360-intro p{color:#5c6355;font-size:13px;line-height:1.5}
 .nf360-clay .nf360-intro button{display:inline-flex;align-items:center;justify-content:center;gap:6px;margin:5px 5px 0 0;padding:11px 10px;min-height:44px;font-size:12px;font-weight:800;background:var(--shop-leaf);color:#233005;border-radius:12px}
 .nf360-clay .nf360-intro button+button{background:var(--shop-orange);color:#211e1c}
 .nf360-clay .clay-stats{grid-template-columns:minmax(0,1.65fr) minmax(0,1fr);gap:10px}
 .nf360-clay .clay-pair{padding:14px 6px;min-height:82px;align-items:center}
 .nf360-clay .clay-pair button{font-size:11px;color:#474d40;min-width:0;min-height:48px}
 .nf360-clay .clay-pair strong,.nf360-clay .clay-ticket strong{font-size:clamp(17px,4.8vw,25px);gap:3px;color:#252c1d}
 .nf360-clay .clay-pair strong svg{color:#577813;flex-shrink:0}.nf360-clay .clay-pair button+button svg{color:#337998}
 .nf360-clay .clay-ticket{min-height:82px;padding:7px;border-radius:19px;background:linear-gradient(145deg,var(--shop-cream),var(--shop-leaf))}
 .nf360-clay .clay-ticket>span{font-size:11px;background:#fffff3;padding:9px}
 .nf360-clay .clay-scene{border-radius:22px;overflow:hidden;background:#f5f3ee;border:1px solid #fff;box-shadow:0 5px 18px #3e3b2910}
 .nf360-clay .clay-scene img{border-radius:0;width:100%;height:auto;object-fit:contain;aspect-ratio:auto;filter:none}
 .nf360-clay .clay-chart,.nf360-clay .clay-awards{padding:14px 12px;min-width:0}
 .nf360-clay .clay-chart strong,.nf360-clay .clay-awards>strong{font-size:14px;line-height:1.3;color:#293024}
 .nf360-clay .clay-awards button{background:#f0f2e8;border-radius:10px;justify-content:flex-start;gap:6px;min-height:35px;font-weight:700;color:#354327;box-shadow:none;padding:7px;font-size:12px}
 .nf360-clay .clay-awards button svg:last-child{margin-left:auto;flex-shrink:0}
 .nf360-clay .clay-awards button svg{color:#688b15;flex-shrink:0}
 .nf360-clay .clay-nav{background:#fffefa;box-shadow:0 6px 28px #292d2433;padding:8px 4px;border-radius:19px}
 .nf360-clay .clay-nav button{min-height:49px;min-width:0;font-size:10px;color:#484e43}
 .nf360-clay .clay-nav button>span{width:80%;color:#697160}
 .nf360-clay .clay-nav button.selected>span{color:#30400a;background:#c9e952;box-shadow:none}
 .nf360-clay .clay-nav svg{width:22px;height:22px;stroke-width:2}
 .nf360-clay .clay-module{padding:16px 12px}
 .nf360-clay .clay-module :is(h2,h3,h4,h5,label){color:#252c20}
 .nf360-clay .clay-module :is(input,select,textarea){color-scheme:light;font-size:16px;max-width:100%}
 .nf360-clay .clay-module .nf360-shop-head :is(h2,h3){color:#fff}
 .nf360-visual-pending{display:grid;justify-items:center;text-align:center;gap:10px;padding:28px 16px;min-height:190px;background:linear-gradient(145deg,#fffefa,#edf1de);color:#354327}.nf360-visual-pending strong{font-size:19px}.nf360-visual-pending p{font-size:13px}.nf360-clay .nf360-visual-pending button{display:flex;align-items:center;gap:7px;padding:11px 15px;border-radius:12px;background:var(--shop-leaf);color:#233005;font-weight:800;font-size:13px}.nf360-visual-settings{margin:12px 0;border:1px solid #d5d8c9;border-radius:14px;padding:12px}.nf360-clay .nf360-visual-settings h3{color:#252c20;font-size:16px;font-weight:800}.nf360-visual-settings p,.nf360-visual-settings small{font-size:12px;color:#50584a;line-height:1.5}.nf360-clay .nf360-visual-settings button{background:#f0f2e8;margin:5px 3px;padding:10px;font-size:13px}.nf360-clay .nf360-visual-settings button[aria-pressed=true]{background:var(--shop-leaf);font-weight:800}.nf360-visual-settings button:disabled{opacity:.5}
 .nf360-clay .clay-avatar{display:grid;place-items:center;padding:0;overflow:hidden}
 .nf360-clay .clay-avatar img{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block}
 .nf360-clay .clay-scene img{width:100%;height:auto;object-fit:contain;display:block}
 @media(max-width:350px){.nf360-clay{padding-left:10px;padding-right:10px}.nf360-clay .clay-greeting{font-size:10px}.nf360-clay .clay-brand{padding:8px;gap:5px}.nf360-clay .clay-pair strong{font-size:16px}.nf360-clay .clay-awards button{font-size:10px}}
 @media(min-width:600px){.nf360-clay{padding-top:26px}.clay-brand{padding:16px;min-height:100px;gap:10px}.clay-logo{width:55px;height:55px;font-size:27px}.clay-bars{height:115px}.clay-side{gap:20px}.clay-side svg,.clay-nav svg{width:30px;height:30px}}
 `}</style></main>
}
export default function AreaNutrifitPage(){return <AreaAuthGate><DashboardContent/></AreaAuthGate>}
