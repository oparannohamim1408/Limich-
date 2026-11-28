import {firebaseConfig} from "./config.js";
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,sendEmailVerification} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,doc,getDoc,setDoc,updateDoc,deleteDoc,addDoc,collection,query,where,orderBy,limit,getDocs,onSnapshot,serverTimestamp,arrayUnion,arrayRemove} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $=s=>document.querySelector(s),app=$("#app");
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let fbAuth=null,db=null,user=null,profile=null,view="landing",mode="login",tab="home",edit=false,showPol=false,adminOpen=false,sel=[],photoData="",thumbData="",busy=false;
let posts=null,openC={},cmts={},postImg="",cands=null,matches=null,chatId=null,chatWith=null,chatHtml="",unsub=null,reports=null,myBlocks=new Set();
const H='<path d="M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11z"/>',CB='<path d="M4 4h16v12H8l-4 4z"/>';
const ic=(p,f)=>`<svg viewBox="0 0 24 24"${f?' style="fill:var(--pk)"':''}>${p}</svg>`;
const TABS=[["home",ic('<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>'),"Home"],["match",ic(H),"Match"],["msg",ic(CB),"Message"],["create",ic('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),"Create"],["me",ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>'),"Me"]];
const LK={Sports:["Football","Cricket","Badminton","Basketball","Tennis","Volleyball","Table tennis","Gym","Running","Cycling","Chess"],Food:["Coffee","Tea","Biryani","Fuchka","Burger","Pizza","Chocolate","Ice cream","Street food","Seafood","Desserts","Cooking"],Fancy:["Classic songs","Anime","Movies","K-drama","Poetry","Art","Photography","Fashion","Gaming","Guitar","Dancing","Podcasts"],Extra:["Travel","Swimming","Reading books","Hiking","Camping","Gardening","Pets","Writing","Meditation","Volunteering","Driving"]};
const ERR={"auth/invalid-credential":"Wrong email or password","auth/email-already-in-use":"This email already has an account. Please log in","auth/weak-password":"Password must be 6+ characters","auth/invalid-email":"Email is not valid","auth/too-many-requests":"Too many tries. Please wait and try again","permission-denied":"Not allowed. Check your details or rules"};
const friendly=e=>ERR[e.code]||e.message||"Something went wrong";
function toast(t){const d=document.createElement("div");d.className="toast";d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),3200)}
function calcAge(d){const [y,m,x]=d.split("-").map(Number),n=new Date();let a=n.getFullYear()-y;if(n<new Date(n.getFullYear(),m-1,x))a--;return a}
function maxDob(){const d=new Date();d.setFullYear(d.getFullYear()-18);return d.toISOString().slice(0,10)}
const when=ts=>{const d=ts&&ts.toDate?ts.toDate():new Date();return d.toLocaleString([],{dateStyle:"medium",timeStyle:"short"})};
const av=p=>`<div class="av">${(p.thumb||p.photo)?`<img src="${p.thumb||p.photo}" alt="">`:esc((p.name||"?")[0].toUpperCase())}</div>`;
const header=()=>`<header><img src="logo.jpg" alt="LIMICH"></header>`;
const loading=()=>`<div class="card big mu">Loading...</div>`;

function init(){
 if(firebaseConfig.apiKey.startsWith("YOUR")){app.innerHTML=header()+`<main><div class="card"><b>Setup needed</b><p>Add your Firebase config in config.js.</p></div></main>`;return}
 const fb=initializeApp(firebaseConfig);fbAuth=getAuth(fb);db=getFirestore(fb);
 app.innerHTML=header()+`<main class="mu">Loading...</main>`;
 onAuthStateChanged(fbAuth,async u=>{user=u;profile=null;stopChat();if(u){try{const s=await getDoc(doc(db,"profiles",u.uid));profile=s.exists()?s.data():null}catch(e){toast(friendly(e))}}if(profile&&!profile.banned)go("home");else render()});
}
function render(){
 if(!user){app.innerHTML=view=="auth"?authView():landing();return}
 if(profile&&profile.banned){app.innerHTML=header()+`<main><div class="card warn big"><b>Account suspended</b><p>Your account was suspended for breaking the LIMICH policy.</p><button class="btn g" onclick="logout()">Log out</button></div></main>`;return}
 if(!profile){app.innerHTML=header()+`<main><h2 style="margin-top:0">Create your profile</h2>${profileForm()}</main>`;return}
 const body={home:homeView,match:matchView,msg:msgView,create:createView,me:meView}[tab]();
 app.innerHTML=header()+`<main>${body}</main><nav>${TABS.map(t=>`<button class="${tab==t[0]?"on":""}" onclick="go('${t[0]}')">${t[1]}${t[2]}</button>`).join("")}</nav>`;
 if(tab=="msg"&&chatId)setTimeout(()=>window.scrollTo(0,document.body.scrollHeight),0);
}
function go(t){
 tab=t;edit=false;adminOpen=false;if(t!="msg"){stopChat();chatId=null}
 if(t=="match")cands=null;
 render();
 if(t=="home")loadHome();if(t=="match")loadMatch();if(t=="msg"&&!chatId)loadMsgs();
}

/* ---------- policy / landing / auth ---------- */
function policy(){
 const P=[["Eligibility","LIMICH is only for people aged 18 or above. Please give your real age and details."],["Respect and safety","No harassment, hate speech, threats, nudity, fake profiles or scams. Never send money to anyone you meet here."],["Your content","You are responsible for the posts, photos, comments and messages you share. Content that breaks these rules can be removed."],["Privacy","Your profile details are used only for matching and showing your profile. We do not sell your personal data."],["Meeting safely","Meet in a public place, tell a friend or family member, and never share your password, OTP or bank details."],["Reporting","If someone breaks these rules, use Report or Block. Reported accounts are reviewed and can be banned."]];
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
async function logout(){stopChat();await signOut(fbAuth);view="landing";render()}
async function resend(){try{await sendEmailVerification(user);toast("Verification email sent")}catch(e){toast(friendly(e))}}
function setView(v,m){view=v;if(m)mode=m;render()}

/* ---------- image helper ---------- */
function resizeImg(file,max,q,cb){const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);cb(c.toDataURL("image/jpeg",q))};im.src=r.result};r.readAsDataURL(file)}

/* ---------- profile ---------- */
function profileForm(){
 const m=profile||{},o=(a,v)=>a.map(x=>`<option ${x==v?"selected":""}>${x}</option>`).join("");
 return `<div class="card big">${av(m.name?m:{name:"+"})}<input type="file" accept="image/*" onchange="pick(this)"><img id="pv" alt="" style="display:none;width:120px;height:120px;border-radius:50%;object-fit:cover;margin:0 auto"></div>
 <div class="card"><label>Name</label><input id="f_name" maxlength="50" value="${esc(m.name)}"><label>Bio</label><textarea id="f_bio" rows="3" maxlength="300">${esc(m.bio)}</textarea>
 <div class="two"><div><label>Date of birth</label><input id="f_dob" type="date" max="${maxDob()}" value="${esc(m.dob)}"></div><div><label>Location</label><input id="f_loc" maxlength="80" value="${esc(m.location)}"></div></div>
 <label>Religion</label><select id="f_rel">${o(["","Muslim","Hindu","Christian","Buddhist","Other"],m.religion||"")}</select>
 <label>Likes (choose as many as you like)</label>${Object.keys(LK).map(k=>`<div class="mu" style="margin:8px 0 2px"><b>${k}</b></div>`+LK[k].map(v=>`<span class="chip ${sel.includes(v)?"on":""}" data-v="${v}" onclick="tl(this)">${v}</span>`).join("")).join("")}<div style="height:10px"></div>
 <div class="two"><div><label>Age preference: min</label><input id="f_pmin" type="number" min="18" value="${m.prefMin||18}"></div><div><label>max</label><input id="f_pmax" type="number" value="${m.prefMax||40}"></div></div>
 <div class="two"><div><label>Gender</label><select id="f_gender">${o(["","Male","Female","Other"],m.gender||"")}</select></div><div><label>Want gender</label><select id="f_want">${o(["","Male","Female","Any"],m.wantGender||"")}</select></div></div>
 <div class="two">${profile?`<button class="btn g" onclick="cancelEdit()">Cancel</button>`:"<span></span>"}<button class="btn" onclick="saveProfile()">Save profile</button></div></div>`}
function tl(el){const v=el.dataset.v,i=sel.indexOf(v);i<0?sel.push(v):sel.splice(i,1);el.classList.toggle("on",i<0)}
function pick(el){const f=el.files[0];if(!f)return;resizeImg(f,400,.75,d=>{photoData=d;const p=$("#pv");p.src=d;p.style.display="block"});resizeImg(f,96,.7,d=>{thumbData=d})}
function startEdit(){sel=[...(profile.likes||[])];edit=true;render()}
function cancelEdit(){edit=false;sel=[];photoData="";thumbData="";render()}
async function saveProfile(){
 if(busy)return;const g=k=>$("#f_"+k).value.trim();
 const name=g("name"),dob=g("dob"),gender=g("gender"),want=g("want");
 if(!name||!dob||!gender||!want)return toast("Name, date of birth, gender and want gender are required");
 if(calcAge(dob)<18)return toast("You must be 18 or older");
 const pmin=+g("pmin")||18,pmax=+g("pmax")||60;if(pmin<18||pmax<pmin)return toast("Check your age preference");
 busy=true;const first=!profile;
 try{
  const row={name,bio:g("bio"),dob,location:g("loc"),religion:g("rel"),likes:sel,gender,wantGender:want,prefMin:pmin,prefMax:pmax,photo:photoData||profile?.photo||"",thumb:thumbData||profile?.thumb||""};
  const ref=doc(db,"profiles",user.uid);
  if(profile){await updateDoc(ref,row);profile={...profile,...row}}
  else{await setDoc(ref,{...row,banned:false,isAdmin:false,createdAt:serverTimestamp()});profile=(await getDoc(ref)).data()}
  edit=false;sel=[];photoData="";thumbData="";toast("Profile saved");
 }catch(e){toast(friendly(e))}
 busy=false;if(first&&profile)go("home");else render();
}
function meView(){
 if(edit)return profileForm();
 if(adminOpen)return adminView();
 const m=profile,v=x=>x?esc(x):'<span class="mu">Not set</span>',row=(k,x)=>`<div class="drow"><span class="mu">${k}</span><b>${x}</b></div>`;
 return (user.emailVerified?"":`<div class="card warn"><b>Verify your email</b><p class="mu" style="margin:4px 0">We sent a link to ${esc(user.email)}.</p><button class="btn g" onclick="resend()">Resend email</button></div>`)+`<div class="card big">${av(m)}<h2 style="margin:4px">${esc(m.name)}, ${calcAge(m.dob)}</h2><div class="mu">${esc(m.location)}</div><p>${v(m.bio)}</p></div><div class="card">${row("Date of birth",esc(new Date(m.dob+"T00:00").toLocaleDateString(undefined,{day:"numeric",month:"long",year:"numeric"}))+" ("+calcAge(m.dob)+" yrs)")}${row("Location",v(m.location))}${row("Religion",v(m.religion))}${row("Likes",(m.likes||[]).length?m.likes.map(l=>`<span class="tag">${esc(l)}</span>`).join(""):v(""))}${row("Gender",v(m.gender))}${row("Want gender",v(m.wantGender))}${row("Age preference",m.prefMin+" – "+m.prefMax)}</div>
 <button class="btn" onclick="startEdit()">Edit profile</button>
 ${m.isAdmin?`<button class="btn g" onclick="openAdmin()">Admin panel</button>`:""}
 <button class="btn g" onclick="togglePol()">Policy ${showPol?"▲":"▼"}</button>${showPol?policy():""}
 <button class="btn g" style="margin-top:22px" onclick="logout()">Log out</button>`}
function togglePol(){showPol=!showPol;render();if(showPol)setTimeout(()=>window.scrollTo({top:document.body.scrollHeight,behavior:"smooth"}),50)}

/* ---------- home feed ---------- */
async function loadHome(){
 try{const s=await getDocs(query(collection(db,"posts"),orderBy("createdAt","desc"),limit(30)));posts=s.docs.map(d=>({id:d.id,likes:[],...d.data()}))}catch(e){toast(friendly(e));posts=posts||[]}
 if(tab=="home")render();
}
function homeView(){
 if(posts===null)return loading();
 if(!posts.length)return `<div class="card big"><p>No posts yet. Be the first to post!</p><button class="btn" onclick="go('create')">Create post</button></div>`;
 return posts.map(p=>{const liked=p.likes.includes(user.uid),mine=p.uid==user.uid;
 return `<div class="card"><div class="row">${av(p)}<div><b>${esc(p.name)}</b><div class="mu">${when(p.createdAt)}</div></div></div>${p.text?`<p>${esc(p.text)}</p>`:""}${p.img?`<img class="pimg" src="${p.img}" alt="">`:""}<div class="acts2"><button onclick="likePost('${p.id}')">${ic(H,liked)} ${p.likes.length}</button><button onclick="toggleC('${p.id}')">${ic(CB)} ${cmts[p.id]?cmts[p.id].length:"Comments"}</button><span style="flex:1"></span>${mine||profile.isAdmin?`<button onclick="delPost('${p.id}')">Delete</button>`:`<button onclick="reportPost('${p.id}','${p.uid}')">Report</button>`}</div>${openC[p.id]?commentBox(p.id):""}</div>`}).join("")}
async function likePost(id){const p=posts.find(x=>x.id==id),liked=p.likes.includes(user.uid);try{await updateDoc(doc(db,"posts",id),{likes:liked?arrayRemove(user.uid):arrayUnion(user.uid)});p.likes=liked?p.likes.filter(x=>x!=user.uid):[...p.likes,user.uid]}catch(e){toast(friendly(e))}render()}
async function delPost(id){if(!confirm("Delete this post?"))return;try{await deleteDoc(doc(db,"posts",id));posts=posts.filter(x=>x.id!=id)}catch(e){toast(friendly(e))}render()}
async function toggleC(id){openC[id]=!openC[id];render();if(openC[id]&&!cmts[id])await loadComments(id)}
async function loadComments(id){try{const s=await getDocs(query(collection(db,"posts",id,"comments"),orderBy("createdAt"),limit(50)));cmts[id]=s.docs.map(d=>({id:d.id,...d.data()}))}catch(e){toast(friendly(e));cmts[id]=[]}render()}
function commentBox(id){return `<div style="margin-top:8px">${(cmts[id]||[]).map(c=>`<div class="cm"><b>${esc(c.name)}</b> ${esc(c.text)}</div>`).join("")}<div class="row"><input id="ci_${id}" maxlength="300" placeholder="Write a comment" style="margin:6px 0" onkeydown="if(event.key=='Enter')addComment('${id}')"><button class="btn" style="width:auto;margin:0" onclick="addComment('${id}')">Post</button></div></div>`}
async function addComment(id){const el=$("#ci_"+id),text=el.value.trim();if(!text)return;try{await addDoc(collection(db,"posts",id,"comments"),{uid:user.uid,name:profile.name,text,createdAt:serverTimestamp()});await loadComments(id)}catch(e){toast(friendly(e))}}

/* ---------- create ---------- */
function createView(){return `<div class="card"><label>Write something</label><textarea id="ct" rows="4" maxlength="500" placeholder="What is on your mind?"></textarea><label>Photo</label><input type="file" accept="image/*" onchange="pickPost(this)"><img id="pp" alt="" style="display:none;width:100%;border-radius:12px;margin-bottom:10px"><button class="btn" onclick="submitPost()">Post</button></div>`}
function pickPost(el){const f=el.files[0];if(!f)return;resizeImg(f,700,.7,d=>{postImg=d;const p=$("#pp");p.src=d;p.style.display="block"})}
async function submitPost(){
 if(busy)return;const text=$("#ct").value.trim();if(!text&&!postImg)return toast("Write something or add a photo");
 busy=true;
 try{await addDoc(collection(db,"posts"),{uid:user.uid,name:profile.name,thumb:profile.thumb||"",text,img:postImg,likes:[],createdAt:serverTimestamp()});postImg="";toast("Posted");busy=false;go("home");return}catch(e){toast(friendly(e))}
 busy=false;
}

/* ---------- reports ---------- */
async function report(type,target,postId=""){
 const reason=prompt("Why are you reporting? (e.g. prostitution/escort, fake profile, harassment, scam)");
 if(!reason||!reason.trim())return;
 try{await addDoc(collection(db,"reports"),{by:user.uid,target,type,postId,reason:reason.trim().slice(0,300),createdAt:serverTimestamp()});toast("Report sent. Thank you.")}catch(e){toast(friendly(e))}
}
const reportUser=id=>report("profile",id),reportPost=(id,u)=>report("post",u,id);

/* ---------- match ---------- */
const getPass=()=>{try{return JSON.parse(localStorage.getItem("limich_pass")||"[]")}catch(e){return[]}};
const addPass=id=>{try{localStorage.setItem("limich_pass",JSON.stringify([...getPass(),id]))}catch(e){}};
async function loadMatch(){
 try{
  const [ls,bs,ps]=await Promise.all([getDocs(query(collection(db,"likes"),where("from","==",user.uid))),getDocs(query(collection(db,"blocks"),where("by","==",user.uid))),getDocs(query(collection(db,"profiles"),where("banned","==",false),limit(40)))]);
  const liked=new Set(ls.docs.map(d=>d.data().to));myBlocks=new Set(bs.docs.map(d=>d.data().target));
  const pass=getPass(),m=profile,age=calcAge(m.dob);
  cands=ps.docs.map(d=>({id:d.id,...d.data()})).filter(p=>p.id!=user.uid&&!liked.has(p.id)&&!myBlocks.has(p.id)&&!pass.includes(p.id)&&(m.wantGender=="Any"||p.gender==m.wantGender)&&(p.wantGender=="Any"||p.wantGender==m.gender)&&calcAge(p.dob)>=m.prefMin&&calcAge(p.dob)<=m.prefMax&&age>=p.prefMin&&age<=p.prefMax);
 }catch(e){toast(friendly(e));cands=[]}
 if(tab=="match")render();
}
function matchView(){
 if(cands===null)return loading();
 if(!cands.length)return `<div class="card big"><p>No more profiles right now.<br><span class="mu">Check back later, or change your age preference or want gender in the Me tab.</span></p><button class="btn g" onclick="resetPass()">Start over</button></div>`;
 const p=cands[0];
 return `<div class="card big">${p.photo?`<img class="mimg" src="${p.photo}" alt="">`:av(p)}<h2 style="margin:8px 0 2px">${esc(p.name)}, ${calcAge(p.dob)}</h2><div class="mu">${esc(p.location)}${p.religion?" · "+esc(p.religion):""}</div><p>${esc(p.bio)}</p>${(p.likes||[]).map(l=>`<span class="tag">${esc(l)}</span>`).join("")}<div class="acts"><button class="rb" aria-label="Pass" onclick="swipe('${p.id}',0)">✖</button><button class="rb" aria-label="Like" onclick="swipe('${p.id}',1)">${ic(H,1)}</button></div><button class="link" onclick="reportUser('${p.id}')">Report this profile</button></div>`}
function resetPass(){try{localStorage.removeItem("limich_pass")}catch(e){}go("match")}
async function swipe(id,like){
 const p=cands.find(x=>x.id==id);cands=cands.filter(x=>x.id!=id);
 if(!like){addPass(id);render();return}
 try{
  await setDoc(doc(db,"likes",user.uid+"_"+id),{from:user.uid,to:id,createdAt:serverTimestamp()});
  const back=await getDoc(doc(db,"likes",id+"_"+user.uid));
  if(back.exists()){const users=[user.uid,id].sort();await setDoc(doc(db,"matches",users.join("_")),{users,createdAt:serverTimestamp()});toast("It is a match! "+p.name+" likes you too")}
 }catch(e){toast(friendly(e))}
 render();
}

/* ---------- messages ---------- */
async function loadMsgs(){
 try{
  const [s,bs]=await Promise.all([getDocs(query(collection(db,"matches"),where("users","array-contains",user.uid))),getDocs(query(collection(db,"blocks"),where("by","==",user.uid)))]);
  myBlocks=new Set(bs.docs.map(d=>d.data().target));
  matches=(await Promise.all(s.docs.map(async d=>{const o=d.data().users.find(x=>x!=user.uid);if(myBlocks.has(o))return null;try{const ps=await getDoc(doc(db,"profiles",o));return ps.exists()&&!ps.data().banned?{id:d.id,other:o,p:ps.data()}:null}catch(e){return null}}))).filter(Boolean);
 }catch(e){toast(friendly(e));matches=[]}
 if(tab=="msg"&&!chatId)render();
}
function msgView(){
 if(chatId&&chatWith)return `<div class="row" style="margin-bottom:10px"><button class="link" onclick="closeChat()">← Back</button><div style="flex:1;text-align:center"><b>${esc(chatWith.p.name)}</b></div><button class="link" onclick="reportUser('${chatWith.other}')">Report</button><button class="link" onclick="blockUser()">Block</button></div><div id="msgs" class="msgs">${chatHtml}</div><div class="row"><input id="mi" maxlength="1000" placeholder="Type a message" style="margin:0" onkeydown="if(event.key=='Enter')sendMsg()"><button class="btn" style="width:auto;margin:0" onclick="sendMsg()">Send</button></div>`;
 if(matches===null)return loading();
 if(!matches.length)return `<div class="card big"><p>No matches yet. Go to the Match tab and like some profiles!</p><button class="btn" onclick="go('match')">Find matches</button></div>`;
 return matches.map(m=>`<div class="card row" onclick="openChat('${m.id}')" style="cursor:pointer">${av(m.p)}<div><b>${esc(m.p.name)}</b><div class="mu">Tap to chat</div></div></div>`).join("")}
function openChat(mid){
 chatWith=matches.find(m=>m.id==mid);chatId=mid;chatHtml="";render();
 unsub=onSnapshot(query(collection(db,"matches",mid,"messages"),orderBy("createdAt"),limit(200)),s=>{
  chatHtml=s.docs.map(d=>{const m=d.data();return `<div class="m ${m.from==user.uid?"me":""}">${esc(m.text)}</div>`}).join("");
  const el=$("#msgs");if(el){el.innerHTML=chatHtml;window.scrollTo(0,document.body.scrollHeight)}
 },e=>toast(friendly(e)));
}
function stopChat(){if(unsub){unsub();unsub=null}}
function closeChat(){stopChat();chatId=null;chatWith=null;render();loadMsgs()}
async function sendMsg(){
 const el=$("#mi"),text=el.value.trim();if(!text)return;el.value="";
 try{await addDoc(collection(db,"matches",chatId,"messages"),{from:user.uid,text,createdAt:serverTimestamp()})}catch(e){toast(friendly(e));el.value=text}
}
async function blockUser(){
 if(!confirm("Block "+chatWith.p.name+"? You will not see each other again."))return;
 const o=chatWith.other,mid=chatId;
 try{await setDoc(doc(db,"blocks",user.uid+"_"+o),{by:user.uid,target:o,createdAt:serverTimestamp()});await deleteDoc(doc(db,"matches",mid));toast("Blocked")}catch(e){toast(friendly(e))}
 closeChat();
}

/* ---------- admin ---------- */
function closeAdmin(){adminOpen=false;render()}
async function openAdmin(){adminOpen=true;reports=null;render();await loadReports()}
async function loadReports(){
 try{const s=await getDocs(query(collection(db,"reports"),orderBy("createdAt","desc"),limit(50)));
  reports=await Promise.all(s.docs.map(async d=>{const r={id:d.id,...d.data()};try{const p=await getDoc(doc(db,"profiles",r.target));r.tp=p.exists()?p.data():null}catch(e){r.tp=null}return r}))}
 catch(e){toast(friendly(e));reports=[]}
 if(adminOpen)render();
}
function adminView(){
 const top=`<button class="btn g" style="margin-top:0" onclick="closeAdmin()">← Back</button><h3>Reports</h3>`;
 if(reports===null)return top+loading();
 if(!reports.length)return top+`<div class="card big mu">No reports.</div>`;
 return top+reports.map(r=>`<div class="card"><b>${esc(r.type)}</b> · ${esc(r.tp?r.tp.name:r.target)}${r.tp&&r.tp.banned?" (banned)":""}<p class="mu" style="margin:4px 0 8px">${esc(r.reason)}</p><div class="two"><button class="btn g" style="margin:0" onclick="setBan('${r.target}',${!(r.tp&&r.tp.banned)})">${r.tp&&r.tp.banned?"Unban":"Ban user"}</button><button class="btn g" style="margin:0" onclick="dismiss('${r.id}')">Dismiss</button></div>${r.postId?`<button class="btn g" onclick="adminDelPost('${r.postId}','${r.id}')">Delete post</button>`:""}</div>`).join("")}
async function setBan(uid,flag){try{await updateDoc(doc(db,"profiles",uid),{banned:flag});toast(flag?"User banned":"User unbanned")}catch(e){toast(friendly(e))}loadReports()}
async function adminDelPost(pid,rid){try{await deleteDoc(doc(db,"posts",pid));await deleteDoc(doc(db,"reports",rid))}catch(e){toast(friendly(e))}loadReports()}
async function dismiss(rid){try{await deleteDoc(doc(db,"reports",rid))}catch(e){toast(friendly(e))}loadReports()}

init();
Object.assign(window,{go,setView,startEdit,cancelEdit,togglePol,tl,pick,saveProfile,auth,logout,resend,likePost,delPost,toggleC,addComment,pickPost,submitPost,reportUser,reportPost,swipe,resetPass,openChat,closeChat,sendMsg,blockUser,openAdmin,closeAdmin,setBan,adminDelPost,dismiss});
