import { createClient } from "@supabase/supabase-js";
const url=import.meta.env.VITE_SUPABASE_URL;
const key=import.meta.env.VITE_SUPABASE_ANON_KEY;
const configured=Boolean(url&&key);
const supabase=configured?createClient(url,key):null;
let currentUser=null;
let buyerAgent=null;
let sellerAgent=null;
const $=id=>document.getElementById(id);
const msg=s=>alert(s);
function show(id){["home","register","login","dashboard"].forEach(x=>$(x)?.classList.toggle("hidden",x!==id));document.querySelectorAll(".navbtn").forEach(x=>x.classList.remove("active"));if(id==="home")$("homeNav")?.classList.add("active");if(id==="login")$("loginNav")?.classList.add("active");window.scrollTo({top:0,behavior:"smooth"});}
window.show=show;
window.setLang=(l)=>{document.documentElement.lang=l;document.documentElement.dir=l==="ar"?"rtl":"ltr";document.body.classList.toggle("rtl",l==="ar");document.querySelectorAll("[data-lang]").forEach(e=>e.classList.toggle("active",e.dataset.lang===l));};
function renderUser(user){currentUser=user;const h=document.querySelector("#dashboard h2");if(h)h.textContent="Willkommen, "+(user.user_metadata?.first_name||user.email||"");const mode=document.querySelector("#dashboard [data-i='demoMode']");if(mode)mode.textContent="Angemeldet – dein persönlicher AI DealBridge Bereich";show("dashboard");loadWorkspace();}
async function loadWorkspace(){
 if(!currentUser||!supabase)return;
 const {data,error}=await supabase.from("a2a_agents").select("id,name,agent_type,status,description").eq("owner_id",currentUser.id);
 if(error){$("buyerAgentStatus").textContent="Agenten konnten nicht geladen werden: "+error.message;return;}
 buyerAgent=data.find(a=>a.agent_type==="buyer")||null;
 sellerAgent=data.find(a=>["supplier","service"].includes(a.agent_type))||null;
 $("buyerAgentStatus").textContent=buyerAgent?buyerAgent.name+" · "+buyerAgent.status:"Noch kein Buyer Agent vorhanden.";
 $("sellerAgentStatus").textContent=sellerAgent?sellerAgent.name+" · "+sellerAgent.status:"Noch kein Seller Agent vorhanden.";
 $("buyerAgentForm").classList.toggle("hidden",!!buyerAgent);
 $("sellerAgentForm").classList.toggle("hidden",!!sellerAgent);
 await loadRequests();
}
async function createAgent(kind){
 const isBuyer=kind==="buyer";const name=$(isBuyer?"buyerAgentName":"sellerAgentName").value.trim();const description=$(isBuyer?"buyerAgentDesc":"sellerAgentDesc").value.trim();
 const payload={owner_id:currentUser.id,name,agent_type:isBuyer?"buyer":"supplier",description,capabilities:isBuyer?["discover_seller_agent_cards","request_quote","validate_service_type","validate_budget","validate_delivery_deadline","request_human_approval"]:["publish_seller_profile","respond_to_quote_requests"],status:"pending"};
 const {error}=await supabase.from("a2a_agents").insert(payload);
 if(error){msg("Agent konnte nicht angelegt werden: "+error.message);return;}
 msg("Agent-Profil eingereicht. Status: pending (Prüfung/Freigabe erforderlich).");await loadWorkspace();
}
$("buyerAgentForm")?.addEventListener("submit",e=>{e.preventDefault();createAgent("buyer");});
$("sellerAgentForm")?.addEventListener("submit",e=>{e.preventDefault();createAgent("seller");});
$("dealRequestForm")?.addEventListener("submit",async e=>{
 e.preventDefault();if(!buyerAgent){msg("Bitte zuerst deinen Buyer Agent anlegen.");return;}
 const button=e.currentTarget.querySelector("button");button.disabled=true;
 const budget=Math.round(Number($("dealBudget").value)*100);
 const payload={buyer_agent_id:buyerAgent.id,created_by:currentUser.id,service_type:$("serviceType").value.trim(),description:$("dealDescription").value.trim(),max_budget_cents:budget,currency:"eur",delivery_deadline_days:Number($("dealDeadline").value)};
 try{const {error}=await supabase.from("a2a_deal_requests").insert(payload);if(error)throw error;e.currentTarget.reset();$("dealDeadline").value="14";$("dealRequestMessage").textContent="Anfrage wurde gespeichert.";await loadRequests();}
 catch(err){$("dealRequestMessage").textContent="Fehler: "+err.message;}
 finally{button.disabled=false;}
});
async function loadRequests(){
 const host=$("myDealRequests");if(!host||!currentUser)return;
 const {data,error}=await supabase.from("a2a_deal_requests").select("id,service_type,description,max_budget_cents,currency,delivery_deadline_days,status,created_at").eq("created_by",currentUser.id).order("created_at",{ascending:false});
 if(error){host.textContent="Anfragen konnten nicht geladen werden: "+error.message;return;}
 if(!data?.length){host.textContent="Noch keine Anfragen erstellt.";return;}
 const ids=data.map(x=>x.id);
 const {data:quotes,qerror}=await supabase.from("a2a_quotes").select("deal_request_id,price_cents,currency,delivery_days,terms,status").in("deal_request_id",ids);
 host.replaceChildren();
 if(qerror){const p=document.createElement("p");p.textContent="Anfragen geladen; Angebotsdaten derzeit nicht verfügbar.";host.append(p);}
 for(const r of data){const card=document.createElement("div");card.className="card";card.style.margin="12px 0";const title=document.createElement("h3");title.textContent=r.service_type;const desc=document.createElement("p");desc.textContent=r.description;const meta=document.createElement("p");meta.className="muted";meta.textContent="Budget: "+(r.max_budget_cents/100).toLocaleString("de-DE",{style:"currency",currency:"EUR"})+" · Frist: "+r.delivery_deadline_days+" Tage · Status: "+r.status;card.append(title,desc,meta);(quotes||[]).filter(q=>q.deal_request_id===r.id).forEach(q=>{const quote=document.createElement("p");quote.textContent="Angebot: "+(q.price_cents/100).toLocaleString("de-DE",{style:"currency",currency:"EUR"})+" · "+q.delivery_days+" Tage · "+q.status+" · "+q.terms;card.append(quote);});host.append(card);}
}
$("registerForm")?.addEventListener("submit",async e=>{e.preventDefault();if(!configured)return msg("Supabase ist nicht konfiguriert.");const btn=e.currentTarget.querySelector("button[type=submit]");btn.disabled=true;try{const {data,error}=await supabase.auth.signUp({email:$("registerEmail").value.trim(),password:$("registerPassword").value,options:{data:{first_name:$("firstName").value.trim(),last_name:$("lastName").value.trim(),country:$("country").value}}});if(error)throw error;if(data.session&&data.user){msg("Konto erstellt.");renderUser(data.user);}else{msg("Bitte bestätige deine E-Mail und melde dich danach an.");show("login");}}catch(err){msg("Registrierung fehlgeschlagen: "+err.message);}finally{btn.disabled=false;}});
$("loginForm")?.addEventListener("submit",async e=>{e.preventDefault();if(!configured)return msg("Supabase ist nicht konfiguriert.");const btn=e.currentTarget.querySelector("button[type=submit]");btn.disabled=true;try{const {data,error}=await supabase.auth.signInWithPassword({email:$("loginEmail").value.trim(),password:$("loginPassword").value});if(error)throw error;renderUser(data.user);}catch(err){msg("Anmeldung fehlgeschlagen: "+err.message);}finally{btn.disabled=false;}});
$("logoutButton")?.addEventListener("click",async()=>{if(supabase)await supabase.auth.signOut();currentUser=null;show("home");});
if(supabase){supabase.auth.getSession().then(({data})=>{if(data.session?.user)renderUser(data.session.user);});supabase.auth.onAuthStateChange((_event,session)=>{if(session?.user&&!currentUser)renderUser(session.user);});}
window.setLang("de");
