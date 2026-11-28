import {firebaseConfig} from "./config.js";
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,sendEmailVerification} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,doc,getDoc,setDoc,updateDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const $=s=>document.querySelector(s),app=$("#app");
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let fbAuth=null,db=null,user=null,profile=null,view="landing",mode="login",tab="me",edit=false,showPol=false,sel=[],photoData="",busy=false;
const H='<path d="M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11z"/>';
const ic=p=>`<svg viewBox="0 0 24 24">${p}</svg>`;
const TABS=[["home",ic('<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>'),"Home"],["match",ic(H),"Match"],["msg",ic('<path d="M4 4h16v12H8l-4 4z"/>'),"Message"],["create",ic('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),"Create"],["me",ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>'),"Me"]];
const LK={Sports:["Football","Cricket","Badminton","Basketball","Tennis","Volleyball","Table tennis","Gym","Running","Cycling","Chess"],Food:["Coffee","Tea","Biryani","Fuchka","Burger","Pizza","Chocolate","Ice cream","Street food","Seafood","Desserts","Cooking"],Fancy:["Classic songs","Anime","Movies","K-drama","Poetry","Art","Photography","Fashion","Gaming","Guitar","Dancing","Podcasts"],Extra:["Travel","Swimming","Reading books","Hiking","Camping","Gardening","Pets","Writing","Meditation","Volunteering","Driving"]};
function toast(t){const d=document.createElement("div");d.className="toast";d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),3000)}
function calcAge(d){const [y,m,x]=d.split("-").map(Number),n=new Date();let a=n.getFullYear()-y;if(n<new Date(n.getFullYear(),m-1,x))a--;return a}
function maxDob(){const d=new Date();d.setFullYear(d.getFullYear()-18);return d.toISOString().slice(0,10)}
const av=p=>`<div class="av">${p.photo?`<img src="${p.photo}" alt="">`:esc((p.name||"?")[0].toUpperCase())}</div>`;
const header=()=>`<header><img src="logo.jpg" alt="LIMICH"></header>`;


const ERR={"auth/invalid-credential":"Wrong email or password","auth/email-already-in-use":"This email already has an account. Please log in","auth/weak-password":"Password must be 6+ characters","auth/invalid-email":"Email is not valid","auth/too-many-requests":"Too many tries. Please wait and try again","permission-denied":"Not allowed. Check your details"};
const friendly=e=>ERR[e.code]||e.message||"Something went wrong";
function init(){
 if(firebaseConfig.apiKey.startsWith("YOUR")){app.innerHTML=header()+`<main><div class="card"><b>Setup baki ache</b><p>config.js file-e Firebase config boshan.</p></div></main>`;return}
 const fb=initializeApp(firebaseConfig);fbAuth=getAuth(fb);db=getFirestore(fb);
 app.innerHTML=header()+`<main class="mu">Loading...</main>`;
 onAuthStateChanged(fbAuth,async u=>{user=u;profile=null;if(u){try{const s=await getDoc(doc(db,"profiles",u.uid));profile=s.exists()?s.data():null}catch(e){toast(friendly(e))}}render()});
}
function render(){
 if(!user){app.innerHTML=view=="auth"?authView():landing();return}
 if(profile&&profile.banned){app.innerHTML=header()+`<main><div class="card warn big"><b>Account suspended</b><p>Your account was suspended for breaking the LIMICH policy.</p><button class="btn g" onclick="logout()">Log out</button></div></main>`;return}
 if(!profile){app.innerHTML=header()+`<main><h2 style="margin-top:0">Create your profile</h2>${profileForm()}</main>`;return}
 app.innerHTML=header()+`<main>${tab=="me"?meView():`<div class="card big"><h3>${TABS.find(t=>t[0]==tab)[2]}</h3><p class="mu">Eta porer step-e ashbe.</p></div>`}</main><nav>${TABS.map(t=>`<button class="${tab==t[0]?"on":""}" onclick="go('${t[0]}')">${t[1]}${t[2]}</button>`).join("")}</nav>`;
}
function policy(){
 const P=[["Eligibility","LIMICH is only for people aged 18 or above. Please give your real age and details."],["Respect and safety","No harassment, hate speech, threats, nudity, fake profiles or scams. Never send money to anyone you meet here."],["Your content","You are responsible for the posts, photos, comments and messages you share. Content that breaks these rules can be removed."],["Privacy","Your profile details are used only for matching and showing your profile. We do not sell your personal data."],["Meeting safely","Meet in a public place, tell a friend or family member, and never share your password, OTP or bank details."]];
 return `<h3 style="color:var(--pk);margin:22px 0 10px">App Policy</h3><div class="card warn"><b style="color:var(--dk)">Zero tolerance policy</b><p style="margin:6px 0 0"><b>LIMICH does not support prostitution, escorting, paid sex or any kind of sex work.</b> Anyone found doing this, or offering or asking for it, will be permanently banned, may face legal action and can be reported to the authorities.</p></div>`+P.map(x=>`<div class="card"><b style="color:var(--pk)">${x[0]}</b><p style="margin:6px 0 0">${x[1]}</p></div>`).join("")
}
function landing(){return header()+`<main><section class="hero"><h1>Meet someone who shares your world</h1><p>LIMICH is a dating site for people 18+ who want real relationships. Pick your likes, say who you want to meet, and match.</p><button class="btn" onclick="setView('auth','signup')">Join free</button><button class="btn g" onclick="setView('auth','login')">Log in</button></section>${policy()}</main>`}
function authView(){const su=mode=="signup";return header()+`<main><div class="card"><h2 style="margin-top:0">${su?"Create account":"Log in"}</h2><label>Email</label><input id="em" type="email" autocomplete="email"><label>Password (6+ characters)</label><input id="pw" type="password" autocomplete="${su?"new-password":"current-password"}">${su?`<label style="display:flex;color:var(--tx)"><input id="ok" type="checkbox">I am 18 or older and I accept the policy, including zero tolerance for prostitution and escorting.</label>`:""}<button class="btn" id="ab" onclick="auth()">${su?"Create account":"Log in"}</button><button class="link" onclick="setView('auth','${su?"login":"signup"}')">${su?"I already have an account":"Create a new account"}</button><button class="link" onclick="setView('landing')">Back</button></div></main>`}
async function auth(){
 const email=$("#em").value.trim(),pw=$("#pw").value,su=mode=="signup";
 if(!email||pw.length<6)return toast("Enter your email and a password of 6+ characters");
 if(su&&!$("#ok").checked)return toast("Please confirm you are 18+ and accept the policy");
 $("#ab").disabled=true;
 try{
  if(su){const c=await createUserWithEmailAndPassword(fbAuth,email,pw);try{await sendEmailVerification(c.user);toast("Account created. Please check your email to verify.")}catch(e){}}
  else await signInWithEmailAndPassword(fbAuth,email,pw);
 }catch(e){$("#ab").disabled=false;toast(friendly(e))}
}
async function logout(){await signOut(fbAuth);view="landing";render()}
async function resend(){try{await sendEmailVerification(user);toast("Verification email sent")}catch(e){toast(friendly(e))}}
function go(t){tab=t;edit=false;render()}
function setView(v,m){view=v;if(m)mode=m;render()}
function startEdit(){sel=[...(profile.likes||[])];edit=true;render()}
function cancelEdit(){edit=false;sel=[];photoData="";render()}
function togglePol(){showPol=!showPol;render()}

function profileForm(){
 const m=profile||{},o=(a,v)=>a.map(x=>`<option ${x==v?"selected":""}>${x}</option>`).join("");
 if(!edit&&!sel.length)sel=[...(m.likes||[])];
 return `<div class="card big">${av(m.name?m:{name:"+"})}<input type="file" accept="image/*" onchange="pick(this)"><img id="pv" alt="" style="display:none;width:120px;height:120px;border-radius:50%;object-fit:cover;margin:0 auto"></div>
 <div class="card"><label>Name</label><input id="f_name" maxlength="50" value="${esc(m.name)}"><label>Bio</label><textarea id="f_bio" rows="3" maxlength="300">${esc(m.bio)}</textarea>
 <div class="two"><div><label>Date of birth</label><input id="f_dob" type="date" max="${maxDob()}" value="${esc(m.dob)}"></div><div><label>Location</label><input id="f_loc" value="${esc(m.location)}"></div></div>
 <label>Religion</label><select id="f_rel">${o(["","Muslim","Hindu","Christian","Buddhist","Other"],m.religion||"")}</select>
 <label>Likes (choose as many as you like)</label>${Object.keys(LK).map(k=>`<div class="mu" style="margin:8px 0 2px"><b>${k}</b></div>`+LK[k].map(v=>`<span class="chip ${sel.includes(v)?"on":""}" data-v="${v}" onclick="tl(this)">${v}</span>`).join("")).join("")}<div style="height:10px"></div>
 <div class="two"><div><label>Age preference: min</label><input id="f_pmin" type="number" min="18" value="${m.prefMin||18}"></div><div><label>max</label><input id="f_pmax" type="number" value="${m.prefMax||40}"></div></div>
 <div class="two"><div><label>Gender</label><select id="f_gender">${o(["","Male","Female","Other"],m.gender||"")}</select></div><div><label>Want gender</label><select id="f_want">${o(["","Male","Female","Any"],m.wantGender||"")}</select></div></div>
 <div class="two">${profile?`<button class="btn g" onclick="cancelEdit()">Cancel</button>`:"<span></span>"}<button class="btn" onclick="saveProfile()">Save profile</button></div></div>`}
function tl(el){const v=el.dataset.v,i=sel.indexOf(v);i<0?sel.push(v):sel.splice(i,1);el.classList.toggle("on",i<0)}
function pick(el){const f=el.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,400/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=im.width*k;c.height=im.height*k;c.getContext("2d").drawImage(im,0,0,c.width,c.height);photoData=c.toDataURL("image/jpeg",.75);const p=$("#pv");p.src=photoData;p.style.display="block"};im.src=r.result};r.readAsDataURL(f)}
async function saveProfile(){
 if(busy)return;const g=k=>$("#f_"+k).value.trim();
 const name=g("name"),dob=g("dob"),gender=g("gender"),want=g("want");
 if(!name||!dob||!gender||!want)return toast("Name, date of birth, gender and want gender are required");
 if(calcAge(dob)<18)return toast("You must be 18 or older");
 const pmin=+g("pmin")||18,pmax=+g("pmax")||60;if(pmin<18||pmax<pmin)return toast("Check your age preference");
 busy=true;
 try{
  const row={name,bio:g("bio"),dob,location:g("loc"),religion:g("rel"),likes:sel,gender,wantGender:want,prefMin:pmin,prefMax:pmax,photo:photoData||profile?.photo||""};
  const ref=doc(db,"profiles",user.uid);
  if(profile){await updateDoc(ref,row);profile={...profile,...row}}
  else{const full={...row,banned:false,isAdmin:false,createdAt:serverTimestamp()};await setDoc(ref,full);profile=(await getDoc(ref)).data()}
  edit=false;sel=[];photoData="";toast("Profile saved");
 }catch(e){toast(friendly(e))}
 busy=false;render();
}
function meView(){
 if(edit)return profileForm();
 const m=profile,v=x=>x?esc(x):'<span class="mu">Not set</span>',row=(k,x)=>`<div class="drow"><span class="mu">${k}</span><b>${x}</b></div>`;
 return (user.emailVerified?"":`<div class="card warn"><b>Verify your email</b><p class="mu" style="margin:4px 0">We sent a link to ${esc(user.email)}.</p><button class="btn g" onclick="resend()">Resend email</button></div>`)+`<div class="card big">${av(m)}<h2 style="margin:4px">${esc(m.name)}, ${calcAge(m.dob)}</h2><div class="mu">${m.location?esc(m.location):""}</div><p>${v(m.bio)}</p></div><div class="card">${row("Date of birth",esc(new Date(m.dob+"T00:00").toLocaleDateString(undefined,{day:"numeric",month:"long",year:"numeric"}))+" ("+calcAge(m.dob)+" yrs)")}${row("Location",v(m.location))}${row("Religion",v(m.religion))}${row("Likes",(m.likes||[]).length?m.likes.map(l=>`<span class="tag">${esc(l)}</span>`).join(""):v(""))}${row("Gender",v(m.gender))}${row("Want gender",v(m.wantGender))}${row("Age preference",m.prefMin+" – "+m.prefMax)}</div>
 <button class="btn" onclick="startEdit()">Edit profile</button>
 <button class="btn g" onclick="togglePol()">Policy ${showPol?"▲":"▼"}</button>${showPol?policy():""}
 <button class="btn g" style="margin-top:22px" onclick="logout()">Log out</button>`}
init();
Object.assign(window,{go,setView,startEdit,cancelEdit,togglePol,tl,pick,saveProfile,auth,logout,resend});
