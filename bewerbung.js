import {initializeApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getFirestore,collection,addDoc,query,where,getDocs,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
const cfg={apiKey:"AIzaSyCNlW--QdUQRqKOV1lvR88mZYzqYo_Vv8A",authDomain:"jobkompass-deutschland.firebaseapp.com",projectId:"jobkompass-deutschland",storageBucket:"jobkompass-deutschland.firebasestorage.app",messagingSenderId:"809458929333",appId:"1:809458929333:web:21413e223eaa521499f8fc"};
const db=getFirestore(initializeApp(cfg)),params=new URLSearchParams(location.search),jobId=params.get("stelle")||"",form=document.getElementById("applicationForm"),msg=document.getElementById("applicationMessage"),button=document.getElementById("sendApplication");
document.getElementById("year").textContent=new Date().getFullYear();
let jobTitle="Allgemeine Bewerbung";
if(jobId){try{const snap=await getDocs(query(collection(db,"jobs"),where("__name__","==",jobId),where("status","==","published")));if(snap.empty)throw new Error("Diese Stellenanzeige ist nicht mehr verfügbar.");jobTitle=snap.docs[0].data().title||"Stellenangebot";document.getElementById("jobTitle").textContent="Bewerbung für: "+jobTitle}catch(e){msg.textContent=e.message;button.disabled=true}}
form.addEventListener("submit",async e=>{
 e.preventDefault();if(button.disabled)return;
 const name=document.getElementById("applicantName").value.trim(),email=document.getElementById("applicantEmail").value.trim(),phone=document.getElementById("phone").value.trim(),message=document.getElementById("message").value.trim();
 if(!document.getElementById("privacyConsent").checked){msg.textContent="Bitte bestätige die Einwilligung.";return}
 button.disabled=true;msg.textContent="Bewerbung wird übermittelt …";
 try{
  await addDoc(collection(db,"applications"),{jobId,jobTitle,applicantName:name,applicantEmail:email,phone,message,createdAt:serverTimestamp()});
  let emailSent=false;
  try{
   const response=await fetch("https://api.web3forms.com/submit",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({access_key:"22d33330-6e1b-4706-920c-6ae9ef01c109",subject:"Neue Bewerbung über JobKompass – "+jobTitle,from_name:"JobKompass Deutschland",name,email,phone:phone||"Nicht angegeben",job_title:jobTitle,job_id:jobId||"Allgemeine Bewerbung",message,botcheck:""})});
   const result=await response.json();emailSent=response.ok&&result.success===true;
  }catch(err){emailSent=false}
  form.reset();
  msg.textContent=emailSent?"Vielen Dank! Deine Bewerbung wurde gespeichert und per E-Mail weitergeleitet.":"Deine Bewerbung wurde gespeichert. Die E-Mail-Benachrichtigung konnte gerade nicht versendet werden.";
 }catch(err){console.error(err);msg.textContent="Die Bewerbung konnte nicht gespeichert werden. Bitte versuche es später erneut."}
 finally{button.disabled=false}
});
