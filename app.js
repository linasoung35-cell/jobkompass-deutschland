import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, collection, getDocs, query, where, doc, updateDoc, increment, serverTimestamp, addDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
const app = initializeApp({apiKey:"AIzaSyCNlW--QdUQRqKOV1lvR88mZYzqYo_Vv8A",authDomain:"jobkompass-deutschland.firebaseapp.com",projectId:"jobkompass-deutschland",storageBucket:"jobkompass-deutschland.firebasestorage.app",messagingSenderId:"809458929333",appId:"1:809458929333:web:21413e223eaa521499f8fc"});
const db=getFirestore(app), $=id=>document.getElementById(id);
if($("year")) $("year").textContent=new Date().getFullYear();
let jobs=[];
function render(){
 const term=($("keyword")?.value||"").trim().toLocaleLowerCase("de");
 const place=($("place")?.value||"").trim().toLocaleLowerCase("de");
 const found=jobs.filter(j=>[j.title,j.company,j.description,j.location,j.type,j.workMode].join(" ").toLocaleLowerCase("de").includes(term)&&(!place||(j.location||"").toLocaleLowerCase("de").includes(place)||place==="deutschlandweit"));
 $("resultCount").textContent=found.length+" Stellenangebot"+(found.length===1?"":"e");
 $("emptyState").hidden=found.length>0; $("jobList").replaceChildren();
 for(const j of found){
  const card=document.createElement("article"); card.className="job-card";
  const head=document.createElement("div"); head.className="job-card-top";
  const title=document.createElement("h3"); title.textContent=j.title||"Stellenangebot";
  const count=document.createElement("span"); count.className="view-count"; count.textContent="◉ "+(j.views||0)+" Aufrufe"; head.append(title,count);
  const meta=document.createElement("p"); meta.className="job-meta"; meta.textContent=[j.company,j.location,j.type,j.workMode].filter(Boolean).join(" · ");
  const date=document.createElement("p"); date.className="job-date"; const stamp=j.refreshedAt||j.createdAt; if(stamp?.toDate) date.textContent=(j.refreshedAt?"Aktualisiert am ":"Veröffentlicht am ")+new Intl.DateTimeFormat("de-DE",{day:"2-digit",month:"2-digit",year:"numeric"}).format(stamp.toDate());
  const desc=document.createElement("p"); desc.className="job-description"; desc.hidden=true; desc.textContent=j.description||"";
  const actions=document.createElement("div"); actions.className="job-actions";
  const more=document.createElement("button"); more.className="text-button"; more.textContent="Details anzeigen";
  more.onclick=async()=>{const open=desc.hidden;desc.hidden=!open;more.textContent=open?"Details schließen":"Details anzeigen";if(open&&!sessionStorage.getItem("job-view-"+j.id)){sessionStorage.setItem("job-view-"+j.id,"1");try{await updateDoc(doc(db,"jobs",j.id),{views:increment(1),updatedAt:serverTimestamp()});j.views=(j.views||0)+1;count.textContent="◉ "+j.views+" Aufrufe"}catch(e){console.warn("Zähler konnte nicht aktualisiert werden",e)}}};
  actions.append(more);
  const applicationEmail="lina.soung35@gmail.com";const apply=document.createElement("a");apply.className="apply-button";apply.textContent="Jetzt per E-Mail bewerben";const mailSubject="Bewerbung: "+(j.title||"Stellenangebot");const mailBody="Guten Tag,\n\nich interessiere mich für die Stelle: "+(j.title||"Stellenangebot")+".\n\nMeine kurze Vorstellung und Kontaktdaten:\n\nMit freundlichen Grüßen";apply.href="https://mail.google.com/mail/?view=cm&fs=1&to="+encodeURIComponent(applicationEmail)+"&su="+encodeURIComponent(mailSubject)+"&body="+encodeURIComponent(mailBody);apply.target="_blank";apply.rel="noopener noreferrer";actions.append(apply);
  card.append(head,meta); if(date.textContent)card.append(date); if(j.salary){const salary=document.createElement("p");salary.className="job-salary";salary.textContent=j.salary;card.append(salary)} card.append(desc,actions);$("jobList").append(card);
 }
}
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
