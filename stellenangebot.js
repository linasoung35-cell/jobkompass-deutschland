import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, doc, getDoc, collection, addDoc, serverTimestamp, updateDoc, increment } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const app=initializeApp({apiKey:"AIzaSyCNlW--QdUQRqKOV1lvR88mZYzqYo_Vv8A",authDomain:"jobkompass-deutschland.firebaseapp.com",projectId:"jobkompass-deutschland",storageBucket:"jobkompass-deutschland.firebasestorage.app",messagingSenderId:"809458929333",appId:"1:809458929333:web:21413e223eaa521499f8fc"});
const db=getFirestore(app),$=id=>document.getElementById(id);
$("year").textContent=new Date().getFullYear();
const parts=location.pathname.split("/").filter(Boolean);
const jobId=parts.length>=2?decodeURIComponent(parts[parts.length-1]):"";
const content=$("jobContent");
let job=null;

function add(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el}
function showError(message){content.replaceChildren(add("h1","Stellenangebot nicht gefunden"),add("p",message),Object.assign(add("a","Alle Stellenangebote ansehen"),{href:"../#stellenangebote"}));document.title="Stellenangebot nicht gefunden – JobKompass Deutschland";$("applySection").hidden=true}

async function load(){
 if(!jobId){showError("Die angeforderte Stellenadresse ist unvollständig.");return}
 try{
  const snap=await getDoc(doc(db,"jobs",jobId));
  if(!snap.exists()||snap.data().status!=="published"){showError("Diese Anzeige ist nicht mehr verfügbar oder wurde noch nicht veröffentlicht.");return}
  job={id:snap.id,...snap.data()};
  const employer=/lina online shop/i.test(String(job.company||""))?"JobKompass Deutschland":String(job.company||"JobKompass Deutschland");
  const viewCount=$("jobViewCount");
  const viewKey="job-view-"+job.id;
  const showViews=()=>{if(viewCount)viewCount.textContent="◉ "+(job.views||0)+" Aufrufe";};
  showViews();
  let alreadyCounted=false;
  try{alreadyCounted=sessionStorage.getItem(viewKey)==="1";}catch(storageError){console.warn("Sitzungsspeicher nicht verfügbar",storageError);}
  if(!alreadyCounted){
   try{
    await updateDoc(doc(db,"jobs",job.id),{views:increment(1),updatedAt:serverTimestamp()});
    job.views=(job.views||0)+1;
    showViews();
    try{sessionStorage.setItem(viewKey,"1");}catch(storageError){console.warn("Aufruf wurde gezählt; Sitzungsstatus konnte nicht gespeichert werden",storageError);}
   }catch(viewError){console.warn("Aufruf konnte nicht gezählt werden",viewError);}
  }
  const title=job.title||"Stellenangebot";
  document.title=title+" – JobKompass Deutschland";
  const description=(job.description||"").replace(/\s+/g," ").trim().slice(0,155)||"Details und Bewerbung zu diesem Stellenangebot auf JobKompass Deutschland.";
  document.querySelector('meta[name="description"]').content=description;
  const canonical="https://jobkompass-deutschland.web.app/stellenangebot/"+encodeURIComponent(job.id);
  document.querySelector('link[rel="canonical"]').href=canonical;
  const ogTitle=document.createElement("meta");ogTitle.setAttribute("property","og:title");ogTitle.content=title;document.head.append(ogTitle);
  const ogDescription=document.createElement("meta");ogDescription.setAttribute("property","og:description");ogDescription.content=description;document.head.append(ogDescription);
  const ogUrl=document.createElement("meta");ogUrl.setAttribute("property","og:url");ogUrl.content=canonical;document.head.append(ogUrl);
  const data={"@context":"https://schema.org","@type":"JobPosting","title":title,"description":job.description||title,"datePosted":job.createdAt?.toDate?job.createdAt.toDate().toISOString().slice(0,10):undefined,"employmentType":/freie Mitarbeit|freiberuf|selbstständig|selbststaendig|honorar/i.test([job.type,job.description].join(" "))?"CONTRACTOR":/teilzeit/i.test(job.type||"")?"PART_TIME":/vollzeit/i.test(job.type||"")?"FULL_TIME":/praktikum/i.test(job.type||"")?"INTERN":/befristet/i.test(job.type||"")?"TEMPORARY":"OTHER","hiringOrganization":{"@type":"Organization","name":employer},"jobLocationType":/homeoffice|remote/i.test(job.workMode||"")?"TELECOMMUTE":undefined,"applicantLocationRequirements":{"@type":"Country","name":"Deutschland"},"url":canonical};
  $("jobStructuredData").textContent=JSON.stringify(data);
  const heading=add("h1",title);content.replaceChildren(heading);
  const meta=[employer,job.location,job.type,job.workMode].filter(Boolean).join(" · ");
  if(meta)content.append(add("p",meta,"job-meta"));
  if(job.salary)content.append(add("p",job.salary,"job-salary"));
  if(job.createdAt?.toDate){content.append(add("p","Veröffentlicht am "+new Intl.DateTimeFormat("de-DE",{dateStyle:"long"}).format(job.createdAt.toDate()),"job-date"))}
  content.append(add("h2","Aufgaben und Stellenbeschreibung"));
  const paragraphs=(job.description||"").split(/\n{2,}/).map(x=>x.trim()).filter(Boolean);
  for(const p of (paragraphs.length?paragraphs:[job.description||"Weitere Informationen erhalten Sie auf Anfrage."]))content.append(add("p",p));
  $("applySection").hidden=false;
 }catch(error){console.error(error);showError("Die Anzeige konnte gerade nicht geladen werden. Bitte versuchen Sie es später erneut.")}
}
$("applicationForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const status=$("applicationStatus"),button=$("sendApplication");
 if(!job)return;
 if(!$("applicantConsent").checked){status.textContent="Bitte bestätigen Sie die Einwilligung.";return}
 const name=$("applicantName").value.trim(),email=$("applicantEmail").value.trim(),message=$("applicantMessage").value.trim();
 button.disabled=true;status.textContent="Bewerbung wird übermittelt …";
 try{
  await addDoc(collection(db,"applications"),{jobId:job.id,jobTitle:job.title||"Stellenangebot",applicantName:name,applicantEmail:email,phone:"",message,createdAt:serverTimestamp()});
  let emailSent=false;
  try{const response=await fetch("https://api.web3forms.com/submit",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({access_key:"22d33330-6e1b-4706-920c-6ae9ef01c109",subject:"Neue Bewerbung über JobKompass – "+(job.title||"Stellenangebot"),from_name:"JobKompass Deutschland",name,email,job_title:job.title||"Stellenangebot",job_id:job.id,message,botcheck:""})});const result=await response.json();emailSent=response.ok&&result.success===true}catch(error){emailSent=false}
  $("applicationForm").reset();status.textContent=emailSent?"Vielen Dank! Ihre Bewerbung wurde gespeichert und per E-Mail weitergeleitet.":"Ihre Bewerbung wurde gespeichert. Die E-Mail-Benachrichtigung konnte gerade nicht versendet werden.";
 }catch(error){console.error(error);status.textContent="Die Bewerbung konnte nicht gespeichert werden. Bitte versuchen Sie es später erneut."}
 finally{button.disabled=false}
});
load();
