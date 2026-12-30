import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, getDocs, query, where, doc, updateDoc, increment, serverTimestamp, addDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
const app = initializeApp({apiKey:"AIzaSyCNlW--QdUQRqKOV1lvR88mZYzqYo_Vv8A",authDomain:"jobkompass-deutschland.firebaseapp.com",projectId:"jobkompass-deutschland",storageBucket:"jobkompass-deutschland.firebasestorage.app",messagingSenderId:"809458929333",appId:"1:809458929333:web:21413e223eaa521499f8fc"});
const db=getFirestore(app), auth=getAuth(app), $=id=>document.getElementById(id);
if($("year")) $("year").textContent=new Date().getFullYear();
let jobs=[], isAdmin=false;
function render(){
 const term=($("keyword")?.value||"").trim().toLocaleLowerCase("de");
 const place=($("place")?.value||"").trim().toLocaleLowerCase("de");
 const found=jobs.filter(j=>[j.title,j.company,j.description,j.location,j.type,j.workMode].join(" ").toLocaleLowerCase("de").includes(term)&&(!place||(j.location||"").toLocaleLowerCase("de").includes(place)||place==="deutschlandweit"));
 const hasFilter=Boolean(term||place);
 const staticCount=document.querySelectorAll(".seo-job-link").length;
 const visibleCount=found.length || (!hasFilter ? staticCount : 0);
 $("resultCount").textContent=visibleCount+" Stellenangebot"+(visibleCount===1?"":"e");
 $("emptyState").hidden=found.length>0 || (!hasFilter && staticCount>0); $("jobList").replaceChildren();
 for(const j of found){
  const card=document.createElement("article"); card.className="job-card";
  const head=document.createElement("div"); head.className="job-card-top";
  const title=document.createElement("h3"); title.textContent=j.title||"Stellenangebot";
  const count=document.createElement("span"); count.className="view-count"; count.textContent="◉ "+(j.views||0)+" Aufrufe"; head.append(title,count);
  const meta=document.createElement("p"); meta.className="job-meta"; meta.textContent=["JobKompass Deutschland",j.location,j.type,j.workMode].filter(Boolean).join(" · ");
  const date=document.createElement("p"); date.className="job-date"; const stamp=j.refreshedAt||j.createdAt; if(stamp?.toDate) date.textContent=(j.refreshedAt?"Aktualisiert am ":"Veröffentlicht am ")+new Intl.DateTimeFormat("de-DE",{day:"2-digit",month:"2-digit",year:"numeric"}).format(stamp.toDate());
  const summary=document.createElement("p"); summary.className="job-description"; const summaryText=String(j.description||"").trim(); summary.textContent=summaryText.slice(0,200)+(summaryText.length>200?"…":"");\n  const desc=document.createElement("p"); desc.className="job-description-full"; desc.hidden=true; desc.textContent=j.description||"";
  const actions=document.createElement("div"); actions.className="job-actions";
  const more=document.createElement("button"); more.className="text-button"; more.textContent="Details anzeigen";
  more.onclick=async()=>{const open=desc.hidden;desc.hidden=!open;more.textContent=open?"Details schließen":"Details anzeigen";if(open&&!sessionStorage.getItem("job-view-"+j.id)){sessionStorage.setItem("job-view-"+j.id,"1");try{await updateDoc(doc(db,"jobs",j.id),{views:increment(1),updatedAt:serverTimestamp()});j.views=(j.views||0)+1;count.textContent="◉ "+j.views+" Aufrufe"}catch(e){console.warn("Zähler konnte nicht aktualisiert werden",e)}}};
  const detailLink=document.createElement("a"); detailLink.className="text-button"; detailLink.href="./stellenangebot/"+encodeURIComponent(j.id); detailLink.textContent="Stellenangebot öffnen"; detailLink.setAttribute("aria-label",(j.title||"Stellenangebot")+" – eigene Stellenseite öffnen");
  actions.append(detailLink);
  actions.append(more);
  if(isAdmin){
   const refresh=document.createElement("button");refresh.type="button";refresh.className="text-button";refresh.textContent="Anzeige aktualisieren";
   refresh.onclick=async()=>{refresh.disabled=true;refresh.textContent="Wird aktualisiert …";try{await updateDoc(doc(db,"jobs",j.id),{refreshedAt:serverTimestamp()});await load()}catch(e){console.error("Anzeige konnte nicht aktualisiert werden",e);refresh.disabled=false;refresh.textContent="Erneut versuchen";alert("Die Anzeige konnte nicht aktualisiert werden. Bitte erneut versuchen.")}};
   actions.append(refresh);
  }
  const apply=document.createElement("button");apply.type="button";apply.className="apply-button";apply.textContent="Jetzt bewerben";
  const applicationForm=document.createElement("form");applicationForm.className="application-inline-form";applicationForm.hidden=true;
  const makeField=(labelText,tag,type,placeholder,maxLength)=>{const wrap=document.createElement("div"),label=document.createElement("label"),field=document.createElement(tag);label.textContent=labelText;field.required=true;field.maxLength=maxLength;if(type)field.type=type;if(placeholder)field.placeholder=placeholder;wrap.append(label,field);applicationForm.append(wrap);return field};
  const applicantName=makeField("Ihr Name *","input","text","Vor- und Nachname",160);
  const applicantEmail=makeField("Ihre E-Mail-Adresse *","input","email","name@beispiel.de",254);
  const applicantMessage=makeField("Ihre Nachricht *","textarea",null,"Schreiben Sie hier Ihre Nachricht oder Bewerbung …",5000);
  const consentWrap=document.createElement("label");consentWrap.className="consent";
  const consent=document.createElement("input");consent.type="checkbox";consent.required=true;
  consentWrap.append(consent,document.createTextNode("Ich bin damit einverstanden, dass meine Angaben zur Bearbeitung der Bewerbung gespeichert und übermittelt werden."));
  const send=document.createElement("button");send.type="submit";send.className="primary-button";send.textContent="Nachricht senden";
  const status=document.createElement("p");status.className="notice";status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  applicationForm.append(consentWrap,send,status);
  apply.onclick=()=>{applicationForm.hidden=!applicationForm.hidden;apply.textContent=applicationForm.hidden?"Jetzt bewerben":"Formular schließen";if(!applicationForm.hidden)applicationForm.scrollIntoView({behavior:"smooth",block:"nearest"})};
  applicationForm.addEventListener("submit",async e=>{
   e.preventDefault();if(!consent.checked){status.textContent="Bitte bestätige die Einwilligung.";return}
   const name=applicantName.value.trim(),email=applicantEmail.value.trim(),message=applicantMessage.value.trim();
   send.disabled=true;status.textContent="Bewerbung wird übermittelt …";
   try{
    await addDoc(collection(db,"applications"),{jobId:j.id,jobTitle:j.title||"Stellenangebot",applicantName:name,applicantEmail:email,phone:"",message,createdAt:serverTimestamp()});
    let emailSent=false;
    try{const response=await fetch("https://api.web3forms.com/submit",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({access_key:"22d33330-6e1b-4706-920c-6ae9ef01c109",subject:"Neue Bewerbung über JobKompass – "+(j.title||"Stellenangebot"),from_name:"JobKompass Deutschland",name,email,job_title:j.title||"Stellenangebot",job_id:j.id,message,botcheck:""})});const result=await response.json();emailSent=response.ok&&result.success===true}catch(err){emailSent=false}
    applicationForm.reset();status.textContent=emailSent?"Vielen Dank! Deine Bewerbung wurde gespeichert und per E-Mail weitergeleitet.":"Deine Bewerbung wurde gespeichert. Die E-Mail-Benachrichtigung konnte gerade nicht versendet werden.";
   }catch(err){console.error(err);status.textContent="Die Bewerbung konnte nicht gespeichert werden. Bitte versuche es später erneut."}
   finally{send.disabled=false}
  });
  actions.append(apply);
  card.append(head,meta); if(date.textContent)card.append(date); if(j.salary){const salary=document.createElement("p");salary.className="job-salary";salary.textContent=j.salary;card.append(salary)} card.append(summary,desc,actions,applicationForm);$("jobList").append(card);
 }
}
onAuthStateChanged(auth,u=>{isAdmin=Boolean(u&&u.email==="lina.soung38@gmail.com"&&u.emailVerified);if(jobs.length)render()});
async function load(){try{$("loadMessage").textContent="Stellenangebote werden geladen …";const snap=await getDocs(query(collection(db,"jobs"),where("status","==","published")));jobs=snap.docs.map(d=>({id:d.id,...d.data()}));jobs.sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));$("loadMessage").textContent="";render()}catch(e){console.error(e);$("loadMessage").textContent="Stellenangebote können gerade nicht geladen werden. Bitte später erneut versuchen."}}
$("searchButton")?.addEventListener("click",render);
["keyword","place"].forEach(id=>$(id)?.addEventListener("keydown",e=>{if(e.key==="Enter")render()}));
load();
const submissionForm=$("submissionForm");
submissionForm?.addEventListener("submit",async e=>{
 e.preventDefault();
 const button=$("submitJobButton"),message=$("submissionMessage");
 const val=id=>$(id).value.trim();
 const applyUrl=val("submitApplyUrl");
 if(applyUrl && !/^https:\/\//i.test(applyUrl)){message.textContent="Bitte einen gültigen HTTPS-Bewerbungslink eingeben.";return}
 button.disabled=true;message.textContent="Ihre Anzeige wird übermittelt …";
 try{
  await addDoc(collection(db,"jobs"),{
   title:val("submitTitle"),company:val("submitCompany"),location:val("submitLocation"),
   type:val("submitType"),workMode:val("submitWorkMode"),salary:val("submitSalary"),
   description:val("submitDescription"),applyUrl,contactName:val("submitContact"),
   contactEmail:val("submitEmail"),status:"pending_review",views:0,
   createdAt:serverTimestamp(),updatedAt:serverTimestamp()
  });
  submissionForm.reset();
  message.textContent="Vielen Dank! Ihre Stellenanzeige wurde zur Prüfung eingereicht. Sie wird erst nach Freigabe veröffentlicht.";
 }catch(err){
  console.error(err);message.textContent="Die Übermittlung ist gerade fehlgeschlagen. Bitte versuchen Sie es später erneut.";
 }finally{button.disabled=false}
});
