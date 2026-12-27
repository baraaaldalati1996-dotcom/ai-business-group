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
 await loadSellerRequests();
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

async function loadSellerRequests(){
 const host=$("sellerRequests");if(!host||!currentUser)return;
 if(!sellerAgent){host.textContent="Lege zuerst ein Seller-Agent-Profil an.";return;}
 if(sellerAgent.status!=="active"){host.textContent="Dein Seller Agent ist noch nicht freigegeben (Status: "+sellerAgent.status+"). Offene Anfragen werden erst nach Aktivierung sichtbar.";return;}
 const {data,error}=await supabase.from("a2a_deal_requests").select("id,service_type,description,max_budget_cents,currency,delivery_deadline_days,status,created_at").in("status",["open","quoted"]).order("created_at",{ascending:false});
 if(error){host.textContent="Anfragen konnten nicht geladen werden: "+error.message;return;}
 host.replaceChildren();
 if(!data?.length){host.textContent="Aktuell keine offenen Anfragen.";return;}
 for(const r of data){
  const card=document.createElement("div");card.className="card";card.style.margin="12px 0";
  const title=document.createElement("h3");title.textContent=r.service_type;
  const desc=document.createElement("p");desc.textContent=r.description;
  const meta=document.createElement("p");meta.className="muted";meta.textContent="Budget bis "+(r.max_budget_cents/100).toLocaleString("de-DE",{style:"currency",currency:"EUR"})+" · Frist "+r.delivery_deadline_days+" Tage";
  const form=document.createElement("form");form.dataset.requestId=r.id;
  form.innerHTML='<label>Angebotspreis in EUR</label><input name="price" type="number" min="0.01" step="0.01" required><label>Lieferzeit in Tagen</label><input name="days" type="number" min="1" max="365" required><label>Angebotsbedingungen</label><input name="terms" minlength="10" maxlength="3000" required placeholder="Leistungsumfang, Voraussetzungen, Gültigkeit …"><button class="btn" type="submit">Unverbindliches Angebot senden</button><p class="muted" aria-live="polite"></p>';
  form.addEventListener("submit",async ev=>{
   ev.preventDefault();const f=ev.currentTarget;const b=f.querySelector("button");b.disabled=true;
   try{const price=Math.round(Number(f.elements.price.value)*100);const days=Number(f.elements.days.value);const terms=f.elements.terms.value.trim();
    if(!Number.isFinite(price)||price<1||!Number.isInteger(days)||days<1||days>365||terms.length<10)throw new Error("Bitte Preis, Lieferzeit und Angebotsbedingungen korrekt ausfüllen.");
    const {data:existing,error:checkError}=await supabase.from("a2a_quotes").select("id").eq("deal_request_id",r.id).eq("seller_agent_id",sellerAgent.id).limit(1);
    if(checkError)throw checkError;
    if(existing?.length)throw new Error("Für diese Anfrage hast du bereits ein Angebot abgegeben.");
    const {error:insertError}=await supabase.from("a2a_quotes").insert({deal_request_id:r.id,seller_agent_id:sellerAgent.id,created_by:currentUser.id,price_cents:price,currency:"eur",delivery_days:days,terms,status:price<=r.max_budget_cents&&days<=r.delivery_deadline_days?"within_constraints":"submitted"});
    if(insertError)throw insertError;f.querySelector("p").textContent="Angebot übermittelt. Die Käuferseite kann es prüfen; es entsteht kein Vertrag.";f.reset();
   }catch(err){f.querySelector("p").textContent="Fehler: "+err.message;}finally{b.disabled=false;}
  });
  card.append(title,desc,meta,form);host.append(card);
 }
}

async function loadRequests(){
 const host=$("myDealRequests");if(!host||!currentUser)return;
 const {data,error}=await supabase.from("a2a_deal_requests").select("id,service_type,description,max_budget_cents,currency,delivery_deadline_days,status,created_at").eq("created_by",currentUser.id).order("created_at",{ascending:false});
 if(error){host.textContent="Anfragen konnten nicht geladen werden: "+error.message;return;}
 if(!data?.length){host.textContent="Noch keine Anfragen erstellt.";return;}
 const ids=data.map(x=>x.id);
 const {data:quotes,error:quoteError}=await supabase.from("a2a_quotes").select("deal_request_id,price_cents,currency,delivery_days,terms,status").in("deal_request_id",ids);
 host.replaceChildren();
 if(quoteError){const p=document.createElement("p");p.textContent="Anfragen geladen; Angebotsdaten derzeit nicht verfügbar.";host.append(p);}
 for(const r of data){const card=document.createElement("div");card.className="card";card.style.margin="12px 0";const title=document.createElement("h3");title.textContent=r.service_type;const desc=document.createElement("p");desc.textContent=r.description;const meta=document.createElement("p");meta.className="muted";meta.textContent="Budget: "+(r.max_budget_cents/100).toLocaleString("de-DE",{style:"currency",currency:"EUR"})+" · Frist: "+r.delivery_deadline_days+" Tage · Status: "+r.status;card.append(title,desc,meta);(quotes||[]).filter(q=>q.deal_request_id===r.id).forEach(q=>{const quote=document.createElement("p");quote.textContent="Angebot: "+(q.price_cents/100).toLocaleString("de-DE",{style:"currency",currency:"EUR"})+" · "+q.delivery_days+" Tage · "+q.status+" · "+q.terms;card.append(quote);});host.append(card);}
}
$("registerForm")?.addEventListener("submit",async e=>{e.preventDefault();if(!configured)return msg("Supabase ist nicht konfiguriert.");const btn=e.currentTarget.querySelector("button[type=submit]");btn.disabled=true;try{const {data,error}=await supabase.auth.signUp({email:$("registerEmail").value.trim(),password:$("registerPassword").value,options:{data:{first_name:$("firstName").value.trim(),last_name:$("lastName").value.trim(),country:$("country").value}}});if(error)throw error;if(data.session&&data.user){msg("Konto erstellt.");renderUser(data.user);}else{msg("Bitte bestätige deine E-Mail und melde dich danach an.");show("login");}}catch(err){msg("Registrierung fehlgeschlagen: "+err.message);}finally{btn.disabled=false;}});
$("loginForm")?.addEventListener("submit",async e=>{e.preventDefault();if(!configured)return msg("Supabase ist nicht konfiguriert.");const btn=e.currentTarget.querySelector("button[type=submit]");btn.disabled=true;try{const {data,error}=await supabase.auth.signInWithPassword({email:$("loginEmail").value.trim(),password:$("loginPassword").value});if(error)throw error;renderUser(data.user);}catch(err){msg("Anmeldung fehlgeschlagen: "+err.message);}finally{btn.disabled=false;}});
$("logoutButton")?.addEventListener("click",async()=>{if(supabase)await supabase.auth.signOut();currentUser=null;show("home");});
if(supabase){supabase.auth.getSession().then(({data})=>{if(data.session?.user)renderUser(data.session.user);});supabase.auth.onAuthStateChange((_event,session)=>{if(session?.user&&!currentUser)renderUser(session.user);});}
window.setLang("de");
