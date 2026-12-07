import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, collection, getDocs, query, where, doc, updateDoc, increment, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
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
  const desc=document.createElement("p"); desc.className="job-description"; desc.hidden=true; desc.textContent=j.description||"";
  const actions=document.createElement("div"); actions.className="job-actions";
  const more=document.createElement("button"); more.className="text-button"; more.textContent="Details anzeigen";
  more.onclick=async()=>{const open=desc.hidden;desc.hidden=!open;more.textContent=open?"Details schließen":"Details anzeigen";if(open&&!sessionStorage.getItem("job-view-"+j.id)){sessionStorage.setItem("job-view-"+j.id,"1");try{await updateDoc(doc(db,"jobs",j.id),{views:increment(1),updatedAt:serverTimestamp()});j.views=(j.views||0)+1;count.textContent="◉ "+j.views+" Aufrufe"}catch(e){console.warn("Zähler konnte nicht aktualisiert werden",e)}}};
  actions.append(more);
  if(j.applyUrl){const link=document.createElement("a");link.className="apply-button";link.href=j.applyUrl;link.target="_blank";link.rel="noopener noreferrer";link.textContent="Jetzt bewerben";actions.append(link)}
  card.append(head,meta); if(j.salary){const salary=document.createElement("p");salary.className="job-salary";salary.textContent=j.salary;card.append(salary)} card.append(desc,actions);$("jobList").append(card);
 }
}
async function load(){try{$("loadMessage").textContent="Stellenangebote werden geladen …";const snap=await getDocs(query(collection(db,"jobs"),where("status","==","published")));jobs=snap.docs.map(d=>({id:d.id,...d.data()}));jobs.sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));$("loadMessage").textContent="";render()}catch(e){console.error(e);$("loadMessage").textContent="Stellenangebote können gerade nicht geladen werden. Bitte später erneut versuchen."}}
$("searchButton")?.addEventListener("click",render);
["keyword","place"].forEach(id=>$(id)?.addEventListener("keydown",e=>{if(e.key==="Enter")render()}));
load();