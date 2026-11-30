import * as CFG from "./config.js";
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,sendEmailVerification,GoogleAuthProvider,signInWithPopup,browserPopupRedirectResolver} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,doc,getDoc,setDoc,updateDoc,deleteDoc,addDoc,collection,query,where,orderBy,limit,getDocs,onSnapshot,serverTimestamp,arrayUnion,arrayRemove,writeBatch,increment,Timestamp,startAfter,getCountFromServer} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

try{const t=localStorage.getItem("limich_theme");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}
const firebaseConfig=CFG.firebaseConfig,PAY=CFG.payment||{bKash:"01XXXXXXXXX",Nagad:"01XXXXXXXXX"},PLANS=CFG.plans||[{name:"1 month",months:1,price:199},{name:"3 months",months:3,price:499},{name:"12 months",months:12,price:1499}];
const $=s=>document.querySelector(s),app=$("#app");
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let fbAuth=null,db=null,user=null,profile=null,policyOk=false,view="landing",mode="login",tab="home",edit=false,showPol=false,adminOpen=false,sel=[],pics=[],busy=false;
let posts=null,openC={},cmts={},postImg="",cands=null,matches=null,chatId=null,chatWith=null,chatHtml="",unsub=null,reports=null,myBlocks=new Set(),hidden=new Set(),premiumUntil=null,likesYou=[],likesYouP=[],myPays=null,premView=false,adminTab="users",usersList=null,userQ="",openU={},badlogs=null,payments=null;
const POLICY_V=1,HIDE=3,MIN_PICS=3,MAX_PICS=6,galCache={};
let premW=null,payW=null,incomingW=null,msgW={},matchW=null,lastMsg={},unread=new Set(),nameCache={};
const FREE_MAX=11,FREE_CALLS=3;
let lim={day:"",likes:[],chats:[]},freeUsed=0,limLoaded=false;
const dayKey=()=>new Date(Date.now()+6*36e5).toISOString().slice(0,10); // Bangladesh din
const limNow=()=>{if(lim.day!=dayKey())lim={day:dayKey(),likes:[],chats:[]};return lim};
const likesLeft=()=>Math.max(0,FREE_MAX-limNow().likes.length),chatsLeft=()=>Math.max(0,FREE_MAX-limNow().chats.length);
async function loadLimits(){
 try{
  const [l,c]=await Promise.all([getDoc(doc(db,"limits",user.uid+"_"+dayKey())),getDoc(doc(db,"callfree",user.uid))]);
  lim=l.exists()?{day:dayKey(),likes:l.data().likes||[],chats:l.data().chats||[]}:{day:dayKey(),likes:[],chats:[]};
  freeUsed=c.exists()?c.data().used:0;limLoaded=true;
 }catch(e){}
}
function limitSheet(title,msg){
 closeSheet();const el=document.createElement("div");el.id="sheet";
 el.innerHTML=`<div class="sheetbox"><h3 style="margin-top:0">${esc(title)}</h3><p>${esc(msg)}</p><button class="btn" onclick="closeSheet();go('me');openPrem()">★ Go Premium</button><button class="btn g" onclick="closeSheet()">Maybe later</button></div>`;
 el.onclick=e=>{if(e.target==el)closeSheet()};document.body.appendChild(el);
}
async function sendLike(uid){
 if(!limLoaded)await loadLimits();
 const prem=isPremium(),cur=limNow();
 if(!prem&&!cur.likes.includes(uid)&&cur.likes.length>=FREE_MAX){limitSheet("Daily like limit reached","Free accounts can like up to "+FREE_MAX+" people a day. Your limit resets at midnight (Bangladesh time). Premium has no limit.");return false}
 const b=writeBatch(db);
 b.set(doc(db,"likes",user.uid+"_"+uid),{from:user.uid,to:uid,createdAt:serverTimestamp()});
 if(!prem)b.set(doc(db,"limits",user.uid+"_"+cur.day),{likes:[...new Set([...cur.likes,uid])],chats:cur.chats});
 await b.commit();
 if(!prem&&!cur.likes.includes(uid))cur.likes.push(uid);
 return true;
}
const limNote=()=>isPremium()?"":`<div class="mu" style="text-align:center;margin-bottom:8px">${likesLeft()} likes and ${chatsLeft()} new chats left today</div>`;
const callNote=()=>isPremium()?"":`<div class="mu" style="text-align:center;margin:-4px 0 10px">${freeUsed<FREE_CALLS?(FREE_CALLS-freeUsed)+" free call"+(FREE_CALLS-freeUsed>1?"s":"")+" left. After that, calls need Premium.":"Free calls finished. Go Premium to call."}</div>`;
const theme=()=>{try{return localStorage.getItem("limich_theme")||"light"}catch(e){return"light"}};
function setTheme(t){try{localStorage.setItem("limich_theme",t)}catch(e){}document.documentElement.setAttribute("data-theme",t);render()}
let meSub="",profCache={},iLiked=new Set(),iMatched=new Set(),stories=null,sv=null,saved=new Set(),cmtCount={},postPics=[],savedList=null;
const SMOKE=["Non-smoker","Social smoker","Smoker"],DRINK=["Non-drinker","Social drinker","Drinker"];
const H='<path d="M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11z"/>',CB='<path d="M4 4h16v12H8l-4 4z"/>';
const ic=(p,f)=>`<svg viewBox="0 0 24 24"${f?' style="fill:var(--pk)"':''}>${p}</svg>`;
const TABS=[["home",ic('<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>'),"Home"],["match",ic(H),"Match"],["msg",ic(CB),"Message"],["create",ic('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),"Create"],["me",ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>'),"Me"]];
const LK={Sports:["Football","Cricket","Badminton","Basketball","Tennis","Volleyball","Table tennis","Gym","Running","Cycling","Chess"],Food:["Coffee","Tea","Biryani","Fuchka","Burger","Pizza","Chocolate","Ice cream","Street food","Seafood","Desserts","Cooking"],Fancy:["Classic songs","Anime","Movies","K-drama","Poetry","Art","Photography","Fashion","Gaming","Guitar","Dancing","Podcasts"],Extra:["Travel","Swimming","Reading books","Hiking","Camping","Gardening","Pets","Writing","Meditation","Volunteering","Driving"],Habits:["Non-smoker","Social smoker","Smoker","Non-drinker","Social drinker","Drinker","Early bird","Night owl","Vegetarian"]};
const ERR={"auth/invalid-credential":"Wrong email or password","auth/email-already-in-use":"This email already has an account. Please log in","auth/weak-password":"Password must be 6+ characters","auth/invalid-email":"Email is not valid","auth/too-many-requests":"Too many tries. Please wait and try again","auth/unauthorized-domain":"This website is not allowed in Firebase yet","auth/operation-not-allowed":"This sign-in method is not turned on yet","auth/popup-blocked":"Popup was blocked. Please allow popups and try again","permission-denied":"Not allowed. Check your details or rules"};
const friendly=e=>ERR[e.code]||e.message||"Something went wrong";
function toast(t){const d=document.createElement("div");d.className="toast";d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),3200)}
function calcAge(d){const [y,m,x]=d.split("-").map(Number),n=new Date();let a=n.getFullYear()-y;if(n<new Date(n.getFullYear(),m-1,x))a--;return a}
function maxDob(){const d=new Date();d.setFullYear(d.getFullYear()-18);return d.toISOString().slice(0,10)}
const when=ts=>{const d=ts&&ts.toDate?ts.toDate():new Date();return d.toLocaleString([],{dateStyle:"medium",timeStyle:"short"})};
const av=p=>`<div class="av">${(p.thumb||p.photo)?`<img src="${p.thumb||p.photo}" alt="">`:esc((p.name||"?")[0].toUpperCase())}</div>`;
const header=()=>`<header><img src="logo-sm.jpg" alt="LIMICH" width="272" height="136"></header>`;
const BAD=["fuck","fucking","shit","bitch","bastard","asshole","dick","pussy","slut","whore","nude","nudes","sex chat","sexchat","khanki","magi","harami","haramjada","chudi","chudbo"];
const SOLICIT=["callgirl","prostitute","prostitution","paidsex","sexformoney","sexservice","escort"];
const norm=t=>" "+t.toLowerCase().replace(/0/g,"o").replace(/[1!]/g,"i").replace(/3/g,"e").replace(/[4@]/g,"a").replace(/[5$]/g,"s").replace(/[^a-z]+/g," ").trim()+" ";
const bad=t=>{const n=norm(t||""),c=n.replace(/ /g,"");return BAD.some(w=>n.includes(" "+w+" "))||SOLICIT.some(w=>c.includes(w))};
function flagBad(where,text){addDoc(collection(db,"badlog"),{uid:user.uid,name:String((profile&&profile.name)||user.email).slice(0,100),where,text:String(text).slice(0,240),createdAt:serverTimestamp()}).catch(()=>{})}
function blocked(where,text){if(bad(text)){flagBad(where,text);toast(NOPE);return true}return false}
const NOPE="Please keep it respectful. Some words are not allowed on LIMICH.";
const loading=()=>`<div class="card big mu">Loading...</div>`;

function init(){
 if(firebaseConfig.apiKey.startsWith("YOUR")){app.innerHTML=header()+`<main><div class="card"><b>Setup needed</b><p>Add your Firebase config in config.js.</p></div></main>`;return}
 const fb=initializeApp(firebaseConfig);fbAuth=initializeAuth(fb,{persistence:[indexedDBLocalPersistence,browserLocalPersistence]});db=getFirestore(fb);
 onAuthStateChanged(fbAuth,async u=>{user=u;profile=null;policyOk=false;stopChat();stopWatch();pics=[];if(u)delete galCache[u.uid];if(u&&u.emailVerified)await loadProfile();if(profile&&!profile.banned&&policyOk){startWatch();go("home")}else render()});
}
async function loadProfile(){
 const uref=doc(db,"users",user.uid);
 const [ps,pr,us]=await Promise.all([getDoc(doc(db,"profiles",user.uid)).catch(e=>{toast(friendly(e));return null}),getDoc(doc(db,"premium",user.uid)).catch(()=>null),getDoc(uref).catch(()=>null)]);
 setDoc(uref,{email:user.email,lastLogin:serverTimestamp()},{merge:true}).catch(()=>{});
 profile=ps&&ps.exists()?ps.data():null;
 premiumUntil=pr&&pr.exists()?pr.data().until.toMillis():null;
 policyOk=!!(us&&us.exists()&&(us.data().policyV||0)>=POLICY_V);
}
function policyGate(){return header()+`<main><h2 style="margin-top:0">Our policy</h2><p class="mu">Please read and accept the LIMICH policy to continue.</p>${policy()}<label style="display:flex;color:var(--tx);margin-top:14px"><input id="pok" type="checkbox">I am 18 or older. I have read the policy and I agree to it, including zero tolerance for prostitution and escorting.</label><button class="btn" onclick="acceptPolicy()">I agree and continue</button><button class="btn g" onclick="logout()">I do not agree (log out)</button></main>`}
async function acceptPolicy(){
 if(!$("#pok").checked)return toast("Please tick the box to continue");
 try{
  await setDoc(doc(db,"users",user.uid),{email:user.email,lastLogin:serverTimestamp(),policyV:POLICY_V,policyAt:serverTimestamp()},{merge:true});
  policyOk=true;
  if(profile&&!profile.banned){startWatch();go("home")}else render();
 }catch(e){toast(friendly(e))}
}
function togglePolBox(btn){
 const b=$("#polbox");if(!b)return;const open=!b.innerHTML;
 b.innerHTML=open?policy():"";if(btn)btn.textContent=btn.textContent.replace(/[▼▲]/,open?"▲":"▼");
 if(open)b.scrollIntoView({behavior:"smooth",block:"start"});
}
function verifyGate(){return header()+`<main><div class="card big"><h2 style="margin-top:0">Verify your email</h2><p>We sent a link to <b>${esc(user.email)}</b> from <b>noreply@limich.firebaseapp.com</b>. It can take a few minutes. Check your <b>Spam</b>, <b>Promotions</b> or <b>All Mail</b> folder too.</p><p class="mu">Wrong email? Log out and sign up again. Gmail users can log in with <b>Continue with Google</b> instead.</p><button class="btn" onclick="checkVerified()">I have verified</button><button class="btn g" onclick="resend()">Resend email</button><button class="btn g" onclick="logout()">Log out</button></div></main>`}
async function checkVerified(){try{await user.reload();if(!user.emailVerified)return toast("Not verified yet. Open the link in your email first.");await user.getIdToken(true);await loadProfile();if(profile&&!profile.banned&&policyOk){startWatch();go("home")}else render()}catch(e){toast(friendly(e))}}
function render(){
 if(!user){app.innerHTML=view=="auth"?authView():landing();return}
 if(!user.emailVerified){app.innerHTML=verifyGate();return}
 if(profile&&profile.banned){app.innerHTML=header()+`<main><div class="card warn big"><b>Account suspended</b><p>Your account was suspended for breaking the LIMICH policy.</p><button class="btn g" onclick="logout()">Log out</button></div></main>`;return}
 if(!policyOk){app.innerHTML=policyGate();return}
 if(!profile){app.innerHTML=header()+`<main><h2 style="margin-top:0">Create your profile</h2>${profileForm()}</main>`;return}
 const body={home:homeView,match:matchView,msg:msgView,create:createView,me:meView}[tab]();
 app.innerHTML=header()+`<main>${body}</main><nav>${TABS.map(t=>`<button class="${tab==t[0]?"on":""}" onclick="go('${t[0]}')">${t[1]}${t[2]}${t[0]=="msg"?`<span class="dot" id="msgdot" style="display:${unread.size?"flex":"none"}">${unread.size}</span>`:""}</button>`).join("")}</nav>`;
 if(tab=="msg"&&chatId)setTimeout(()=>window.scrollTo(0,document.body.scrollHeight),0);
 if(tab=="me"&&profile&&!edit&&!adminOpen&&!premView&&!galCache[user.uid])loadGal(user.uid).then(()=>{if(tab=="me"&&!edit&&!adminOpen&&!premView)render()});
 if(tab=="match"&&cands&&cands[0]&&cands[0].photo&&!galCache[cands[0].id]){const id=cands[0].id;loadGal(id).then(()=>{const b=$("#galbox");if(b&&cands&&cands[0]&&cands[0].id==id)b.innerHTML=galHtml(cands[0].photo,galCache[id])})}
}
function go(t){
 tab=t;edit=false;adminOpen=false;meSub="";if(t!="msg"){stopChat();chatId=null}
 if(t=="match")cands=null;
 render();
 if(t=="home")loadHome();if(t=="match")loadMatch();if(t=="msg"&&!chatId)loadMsgs();
}

/* ---------- policy / landing / auth ---------- */
function policy(){
 const P=[["Eligibility","LIMICH is only for people aged 18 or above. Please give your real age and details."],["Respect and safety","No harassment, hate speech, threats, nudity, fake profiles or scams. Never send money to anyone you meet here."],["Your content","You are responsible for the posts, photos, comments and messages you share. Content that breaks these rules can be removed."],["Privacy","Your profile details are used only for matching and showing your profile. We do not sell your personal data."],["Meeting safely","Meet in a public place, tell a friend or family member, and never share your password, OTP or bank details."],["Reporting","If someone breaks these rules, use Report or Block. Reported accounts are reviewed and can be banned."]];
 return `<h3 style="color:var(--pk);margin:22px 0 10px">App Policy</h3><div class="card warn"><b style="color:var(--dk)">Zero tolerance policy</b><p style="margin:6px 0 0"><b>LIMICH does not support prostitution, escorting, paid sex or any kind of sex work.</b> Anyone found doing this, or offering or asking for it, will be permanently banned, may face legal action and can be reported to the authorities.</p></div>`+P.map(x=>`<div class="card"><b style="color:var(--pk)">${x[0]}</b><p style="margin:6px 0 0">${x[1]}</p></div>`).join("")
}
function landing(){return header()+`<main><section class="hero"><h1>Meet someone who shares your world</h1><p>LIMICH is a dating site for people 18+ who want real relationships. Pick your likes, say who you want to meet, and match.</p><button class="btn" onclick="setView('auth','signup')">Join free</button><button class="btn g" onclick="setView('auth','login')">Log in</button>${installBtn()}</section><p class="mu" style="text-align:center;margin:6px 0">By joining you agree to our policy.</p><button class="btn g" onclick="togglePolBox(this)">Policy ▼</button><div id="polbox"></div></main>`}
function authView(){const su=mode=="signup";return header()+`<main><div class="card"><h2 style="margin-top:0">${su?"Create account":"Log in"}</h2><button class="btn g" id="gb" onclick="googleSignIn()" style="margin-top:0">Continue with Google</button><div class="mu" style="text-align:center;margin:10px 0 2px">or use your email</div><label>Email</label><input id="em" type="email" autocomplete="email"><label>Password (6+ characters)</label><input id="pw" type="password" autocomplete="${su?"new-password":"current-password"}">${su?`<label style="display:flex;color:var(--tx)"><input id="ok" type="checkbox">I am 18 or older and I accept the policy, including zero tolerance for prostitution and escorting.</label><button class="link" onclick="togglePolBox(this)">Read the policy ▼</button><div id="polbox"></div>`:""}<button class="btn" id="ab" onclick="auth()">${su?"Create account":"Log in"}</button><button class="link" onclick="setView('auth','${su?"login":"signup"}')">${su?"I already have an account":"Create a new account"}</button><button class="link" onclick="setView('landing')">Back</button></div></main>`}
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
async function logout(){stopChat();stopWatch();await signOut(fbAuth);view="landing";render()}
let resendAt=0;
async function resend(){
 const w=Math.ceil((resendAt-Date.now())/1000);if(w>0)return toast("Please wait "+w+" seconds before sending again");
 try{await sendEmailVerification(user);resendAt=Date.now()+60000;toast("Email sent. Check Inbox, Spam and Promotions.")}catch(e){toast(friendly(e))}
}
async function googleSignIn(){
 const b=$("#gb");if(b)b.disabled=true;
 try{await signInWithPopup(fbAuth,new GoogleAuthProvider(),browserPopupRedirectResolver)}
 catch(e){if(b)b.disabled=false;if(e.code!="auth/popup-closed-by-user"&&e.code!="auth/cancelled-popup-request")toast(friendly(e))}
}
function setView(v,m){view=v;if(m)mode=m;render()}

/* ---------- image helper ---------- */
function resizeImg(file,max,q,cb){const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);cb(c.toDataURL("image/jpeg",q))};im.src=r.result};r.readAsDataURL(file)}

/* ---------- profile ---------- */
function profileForm(){
 const m=profile||{},o=(a,v)=>a.map(x=>`<option ${x==v?"selected":""}>${x}</option>`).join("");
 return `<div class="card" id="sec_photos"><label>Photos: add ${MIN_PICS} to ${MAX_PICS}. The first photo is your main photo.</label><div id="pgrid" class="pgrid">${pgridHtml()}</div><input id="pfile" type="file" accept="image/*" multiple hidden onchange="addPics(this)"></div>
 <div class="card" id="sec_basics"><label>Name</label><input id="f_name" maxlength="50" value="${esc(m.name)}"><label>Bio</label><textarea id="f_bio" rows="3" maxlength="300">${esc(m.bio)}</textarea>
 <div class="two"><div><label>Date of birth</label><input id="f_dob" type="date" max="${maxDob()}" value="${esc(m.dob)}"></div><div><label>Living in</label><input id="f_loc" maxlength="80" value="${esc(m.location)}"></div></div>
 <label>Religion</label><select id="f_rel">${o(["","Muslim","Hindu","Christian","Buddhist","Other"],m.religion||"")}</select>
 <div class="two"><div><label>Height (cm)</label><input id="f_height" type="number" inputmode="numeric" min="100" max="250" value="${esc(m.height)}"></div><div><label>Job</label><input id="f_job" maxlength="60" value="${esc(m.job)}"></div></div>
 <label>Education</label><input id="f_edu" maxlength="60" value="${esc(m.education)}">
 <label>Likes (choose as many as you like)</label>${Object.keys(LK).map(k=>`<div class="mu" id="lk_${k}" style="margin:8px 0 2px"><b>${k}</b></div>`+LK[k].map(v=>`<span class="chip ${sel.includes(v)?"on":""}" data-v="${v}" onclick="tl(this)">${v}</span>`).join("")).join("")}<div style="height:10px"></div>
 <div class="two" id="sec_looking"><div><label>Age preference: min</label><input id="f_pmin" type="number" min="18" value="${m.prefMin||18}"></div><div><label>max</label><input id="f_pmax" type="number" value="${m.prefMax||40}"></div></div>
 <div class="two"><div><label>Gender</label><select id="f_gender">${o(["","Male","Female","Other"],m.gender||"")}</select></div><div><label>Want gender</label><select id="f_want">${o(["","Male","Female","Any"],m.wantGender||"")}</select></div></div>
 <div class="two">${profile?`<button class="btn g" onclick="cancelEdit()">Cancel</button>`:"<span></span>"}<button class="btn" onclick="saveProfile()">Save profile</button></div></div>`}
function tl(el){const v=el.dataset.v,i=sel.indexOf(v);i<0?sel.push(v):sel.splice(i,1);el.classList.toggle("on",i<0)}
function pgridHtml(){return pics.map((p,i)=>`<div class="pslot"><img src="${p}" alt=""><button class="px" aria-label="Remove photo" onclick="rmPic(${i})">✕</button>${i==0?'<span class="pmain">Main</span>':`<button class="pmk" onclick="mainPic(${i})">Set main</button>`}</div>`).join("")+(pics.length<MAX_PICS?`<div class="pslot padd" onclick="document.getElementById('pfile').click()">+</div>`:"")}
function refreshGrid(){const g=$("#pgrid");if(g)g.innerHTML=pgridHtml()}
function addPics(el){const files=[...el.files].slice(0,MAX_PICS-pics.length);el.value="";files.forEach(f=>resizeImg(f,600,.72,d=>{if(pics.length<MAX_PICS){pics.push(d);refreshGrid()}}))}
function rmPic(i){pics.splice(i,1);refreshGrid()}
function mainPic(i){const [p]=pics.splice(i,1);pics.unshift(p);refreshGrid()}
const scaleData=(src,max,q)=>new Promise(res=>{const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);res(c.toDataURL("image/jpeg",q))};im.src=src});
async function loadGal(uid,force){
 if(galCache[uid]&&!force)return galCache[uid];
 try{const s=await getDocs(query(collection(db,"profiles",uid,"gallery"),orderBy("i")));galCache[uid]=s.docs.map(d=>d.data().data)}catch(e){galCache[uid]=[]}
 return galCache[uid];
}
function galHtml(main,extra){const L=[main,...(extra||[])].filter(Boolean);if(!L.length)return "";return `<div class="gal">${L.map(src=>`<img src="${src}" alt="">`).join("")}</div>${L.length>1?`<div class="mu" style="margin-top:4px">${L.length} photos · swipe</div>`:""}`}
async function startEdit(sec){sel=[...(profile.likes||[])];await loadGal(user.uid);pics=[profile.photo,...(galCache[user.uid]||[])].filter(Boolean);edit=true;render();if(sec)setTimeout(()=>{const e=document.getElementById(sec);if(e)e.scrollIntoView({behavior:"smooth",block:"start"})},80)}
function cancelEdit(){edit=false;sel=[];pics=[];render()}
async function saveProfile(){
 if(busy)return;const g=k=>$("#f_"+k).value.trim();
 const name=g("name"),dob=g("dob"),gender=g("gender"),want=g("want");
 if(!name||!dob||!gender||!want)return toast("Name, date of birth, gender and want gender are required");
 if(calcAge(dob)<18)return toast("You must be 18 or older");
 if(pics.length<MIN_PICS)return toast("Please add at least "+MIN_PICS+" photos");
 if(g("height")&&(+g("height")<100||+g("height")>250))return toast("Height must be between 100 and 250 cm");
 if(blocked("profile",name+" | "+g("bio")+" | "+g("loc")+" | "+g("job")+" | "+g("edu")))return;
 const pmin=+g("pmin")||18,pmax=+g("pmax")||60;if(pmin<18||pmax<pmin)return toast("Check your age preference");
 busy=true;const first=!profile;
 try{
  const main=await scaleData(pics[0],400,.75),thumb=await scaleData(pics[0],96,.7);
  const row={name,bio:g("bio"),dob,location:g("loc"),religion:g("rel"),height:g("height"),job:g("job"),education:g("edu"),likes:sel,gender,wantGender:want,prefMin:pmin,prefMax:pmax,photo:main,thumb};
  const ref=doc(db,"profiles",user.uid);
  if(profile){await updateDoc(ref,row);profile={...profile,...row}}
  else{await setDoc(ref,{...row,banned:false,isAdmin:false,createdAt:serverTimestamp()});profile=(await getDoc(ref)).data()}
  const gb=writeBatch(db);
  for(let i=1;i<MAX_PICS;i++){const gr=doc(db,"profiles",user.uid,"gallery",String(i));if(pics[i])gb.set(gr,{data:pics[i],i});else gb.delete(gr)}
  await gb.commit();galCache[user.uid]=pics.slice(1);
  edit=false;sel=[];pics=[];toast("Profile saved");
 }catch(e){toast(friendly(e))}
 busy=false;if(first&&profile){startWatch();go("home")}else render();
}
function meStats(m){
 const L=m.likes||[],photos=(m.photo?1:0)+(galCache[user.uid]||[]).length,interests=L.filter(x=>!LK.Habits.includes(x)).length;
 const basics=[m.name,m.bio,m.dob,m.religion,m.location].filter(Boolean).length;
 const life=[L.some(x=>SMOKE.includes(x)),L.some(x=>DRINK.includes(x)),m.height,m.job,m.education].filter(Boolean).length;
 const look=[m.wantGender,m.prefMin&&m.prefMax].filter(Boolean).length;
 const done=basics+life+look+Math.min(photos,MIN_PICS)+Math.min(interests,3),total=5+5+2+MIN_PICS+3;
 return {photos,interests,basics,life,look,pct:Math.round(done/total*100)};
}
function nextStep(st){
 if(st.photos<MIN_PICS){const n=MIN_PICS-st.photos;return["Add "+n+" more photo"+(n>1?"s":""),"sec_photos"]}
 if(st.basics<5)return["Finish your basics","sec_basics"];
 if(st.life<5)return["Add your lifestyle details","lk_Habits"];
 if(st.interests<3)return["Pick at least 3 interests","lk_Sports"];
 return null;
}
const GEAR='<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>';
function meSettings(){meSub="settings";render();window.scrollTo(0,0)}
function mePreview(){meSub="preview";render();window.scrollTo(0,0)}
function meBack(){meSub="";render()}
function meView(){
 if(edit)return profileForm();
 if(adminOpen)return adminView();
 if(premView)return premiumView();
 if(meSub=="settings")return settingsView();
 if(meSub=="preview")return previewView();
 if(meSub=="saved")return savedView();
 const m=profile,st=meStats(m),nx=nextStep(st),prem=isPremium(),gal=galCache[user.uid]||[];
 const chip=(key,label,val,type)=>`<button class="qchip ${val?"":"empty"}" onclick="editField('${key}','${label}','${type||""}')">${val?esc(val):label+" +"}</button>`;
 const slots=[m.photo,...gal].filter(Boolean);
 const grid=Array.from({length:MAX_PICS},(_,i)=>slots[i]?`<div class="pslot"><img src="${slots[i]}" alt="">${i==0?'<span class="pmain">Main</span>':""}</div>`:`<div class="pslot padd" onclick="startEdit('sec_photos')">+</div>`).join("");
 const need=MIN_PICS-st.photos;
 const hint=need>0?`<div class="redtxt">Add ${need} more photo${need>1?"s":""}</div>`:st.photos<MAX_PICS?`<div class="mu">Add up to ${MAX_PICS-st.photos} more for more likes</div>`:"";
 const row=(k,x)=>`<div class="drow"><span class="mu">${k}</span><b>${x}</b></div>`,v=x=>x?esc(x):'<span class="mu">Not set</span>';
 return `<div class="mehead"><div class="mepic">${m.photo?`<img src="${m.photo}" alt="">`:esc((m.name||"?")[0].toUpperCase())}</div><div class="mename"><h2>${esc(m.name)}, ${calcAge(m.dob)}${prem?' <span style="color:var(--pk)">★</span>':""}</h2><button class="link" style="padding:4px 0" onclick="mePreview()">Preview ›</button></div><div class="mebtns"><button class="rbtn" aria-label="Premium" onclick="openPrem()">★</button><button class="rbtn" aria-label="Settings" onclick="meSettings()">${ic(GEAR)}</button></div></div>
 ${nx?`<div class="cbanner" onclick="startEdit('${nx[1]}')"><span class="bang">!</span><div><b>Complete your profile · ${st.pct}%</b><div class="mu">${nx[0]}</div></div></div>`:`<div class="cbanner ok"><span class="bang">✓</span><b>Your profile is complete</b></div>`}
 <div class="qrow">${chip("location","Living in",m.location)}${chip("height","Height",m.height?m.height+" cm":"","number")}${chip("job","Job",m.job)}${chip("education","Education",m.education)}</div>
 <div class="qrow"><button class="cchip" onclick="startEdit('sec_basics')">Basics <span class="mu">(${st.basics}/5)</span></button><button class="cchip" onclick="startEdit('lk_Habits')">Lifestyle <span class="mu">(${st.life}/5)</span></button><button class="cchip" onclick="startEdit('lk_Sports')">Interests <span class="mu">(${st.interests})</span></button><button class="cchip" onclick="startEdit('sec_looking')">Looking for <span class="mu">(${st.look}/2)</span></button></div>
 <h3 style="margin:16px 0 2px">My photos ${need>0?'<span class="bang" style="display:inline-flex;vertical-align:middle">!</span>':""}</h3>${hint}
 <div class="card" style="margin-top:8px"><div class="pgrid">${grid}</div><div class="row" style="margin-top:12px;justify-content:space-between"><span class="mu" style="flex:1">Get more likes with ${MAX_PICS} photos.</span><button class="btn" style="width:auto;margin:0;padding:10px 24px" onclick="startEdit('sec_photos')">Edit</button></div></div>
 <h3 style="margin:16px 0 8px">About me</h3><div class="card"><p style="margin:0 0 8px">${v(m.bio)}</p>${row("Date of birth",esc(new Date(m.dob+"T00:00").toLocaleDateString(undefined,{day:"numeric",month:"long",year:"numeric"})))}${row("Religion",v(m.religion))}${row("Looking for",esc(m.wantGender||"-")+", "+m.prefMin+" – "+m.prefMax)}${row("Interests",(m.likes||[]).length?m.likes.map(l=>`<span class="tag">${esc(l)}</span>`).join(""):v(""))}</div>
 ${premBlock()}
 <button class="btn" onclick="startEdit()">Edit profile</button>`}
function settingsView(){
 return `<button class="btn g" style="margin-top:0" onclick="meBack()">← Back</button><h3>Settings</h3><div class="card"><div class="drow"><span class="mu">Email</span><b style="word-break:break-all">${esc(user.email)}</b></div></div><div class="card"><b>Appearance</b><div class="two" style="margin-top:8px"><button class="btn ${theme()=="light"?"":"g"}" style="margin:0" onclick="setTheme('light')">Light</button><button class="btn ${theme()=="dark"?"":"g"}" style="margin:0" onclick="setTheme('dark')">Dark</button></div></div>
 ${isPremium()?"":`<div class="card"><b>Free plan today</b><div class="drow"><span class="mu">Likes</span><b>${limNow().likes.length} / ${FREE_MAX}</b></div><div class="drow"><span class="mu">New chats</span><b>${limNow().chats.length} / ${FREE_MAX}</b></div><div class="drow"><span class="mu">Free calls used</span><b>${freeUsed} / ${FREE_CALLS}</b></div><p class="mu" style="margin:8px 0 0">Resets at midnight (Bangladesh time). Premium has no limits.</p></div>`}
 ${premBlock()}<button class="btn g" onclick="openSaved()">Saved posts</button>${notifBtn()}${installBtn()}${profile.isAdmin?`<button class="btn g" onclick="openAdmin()">Admin panel</button>`:""}<button class="btn g" onclick="togglePol()">Policy ${showPol?"▲":"▼"}</button>${showPol?policy():""}<button class="btn g" style="margin-top:22px" onclick="logout()">Log out</button>`}
function previewView(){
 const m=profile,L=m.likes||[],info=[m.job,m.education,m.height?m.height+" cm":""].filter(Boolean);
 return `<button class="btn g" style="margin-top:0" onclick="meBack()">← Back</button><div class="mu" style="text-align:center;margin:8px 0">This is how others see you</div><div class="card big">${galHtml(m.photo,galCache[user.uid])||av(m)}<h2 style="margin:8px 0 2px">${esc(m.name)}, ${calcAge(m.dob)}</h2><div class="mu">${esc(m.location)}${m.religion?" · "+esc(m.religion):""}</div>${info.length?`<div class="mu">${info.map(esc).join(" · ")}</div>`:""}<p>${esc(m.bio)}</p>${L.map(l=>`<span class="tag">${esc(l)}</span>`).join("")}</div>`}
function editField(key,label,type){
 closeSheet();const el=document.createElement("div");el.id="sheet";
 el.innerHTML=`<div class="sheetbox"><b>${esc(label)}</b><input id="sf" ${type=="number"?'type="number" inputmode="numeric" min="100" max="250"':""} maxlength="60" value="${esc(profile[key]||"")}" placeholder="${esc(label)}"><div class="two"><button class="btn g" onclick="closeSheet()">Cancel</button><button class="btn" onclick="saveField('${key}')">Save</button></div></div>`;
 document.body.appendChild(el);setTimeout(()=>{const i=$("#sf");if(i)i.focus()},50);
}
function closeSheet(){const e=$("#sheet");if(e)e.remove()}
async function saveField(key){
 const v=$("#sf").value.trim();
 if(key=="height"&&v&&(+v<100||+v>250))return toast("Height must be between 100 and 250 cm");
 if(blocked("profile",v))return;
 try{await updateDoc(doc(db,"profiles",user.uid),{[key]:v});profile[key]=v;closeSheet();render()}catch(e){toast(friendly(e))}
}
function togglePol(){showPol=!showPol;render();if(showPol)setTimeout(()=>window.scrollTo({top:document.body.scrollHeight,behavior:"smooth"}),50)}

/* ---------- home feed ---------- */
async function loadHidden(){try{const s=await getDocs(query(collection(db,"flags"),where("count",">=",HIDE)));hidden=new Set(s.docs.map(d=>d.id))}catch(e){hidden=new Set()}}
let postsLast=null,postsMore=false;
async function loadHome(more){
 if(!more)await Promise.all([loadHidden(),loadMyLinks()]);
 try{
  const base=[collection(db,"posts"),orderBy("createdAt","desc")];
  const s=await getDocs(more&&postsLast?query(...base,startAfter(postsLast),limit(15)):query(...base,limit(15)));
  postsLast=s.docs[s.docs.length-1]||postsLast;postsMore=s.docs.length==15;
  const add=s.docs.map(d=>({id:d.id,likes:[],...d.data()})).filter(p=>p.uid==user.uid||profile.isAdmin||!(hidden.has("post_"+p.id)||hidden.has("user_"+p.uid)));
  profCache[user.uid]=profile;
  await Promise.all([...new Set(add.map(p=>p.uid))].filter(u=>!(u in profCache)).map(async u=>{try{const q=await getDoc(doc(db,"profiles",u));profCache[u]=q.exists()?q.data():null}catch(e){profCache[u]=null}}));
  await Promise.all(add.map(p=>getCountFromServer(collection(db,"posts",p.id,"comments")).then(r=>{cmtCount[p.id]=r.data().count}).catch(()=>{})));
  posts=more&&posts?[...posts,...add]:add;
 }catch(e){toast(friendly(e));posts=posts||[]}
 if(tab=="home")render();
 if(!more)loadStories();
}
async function loadMyLinks(){
 try{const [ls,ms,bs,sv2]=await Promise.all([getDocs(query(collection(db,"likes"),where("from","==",user.uid))),getDocs(query(collection(db,"matches"),where("users","array-contains",user.uid))),getDocs(query(collection(db,"blocks"),where("by","==",user.uid))),getDocs(collection(db,"users",user.uid,"saved"))]);
  iLiked=new Set(ls.docs.map(d=>d.data().to));iMatched=new Set(ms.docs.map(d=>d.data().users.find(x=>x!=user.uid)));myBlocks=new Set(bs.docs.map(d=>d.data().target));saved=new Set(sv2.docs.map(d=>d.id))}catch(e){}
}
function ago(ts){const t=ts&&ts.toMillis?ts.toMillis():Date.now(),x=Math.max(1,Math.floor((Date.now()-t)/1000));if(x<60)return "Just now";if(x<3600)return Math.floor(x/60)+" min ago";if(x<86400)return Math.floor(x/3600)+" h ago";return Math.floor(x/86400)+" d ago"}
const SHARE='<path d="M22 3L2 11l7 3 3 7z"/><path d="M22 3L9 14"/>',BOOK='<path d="M6 3h12v18l-6-4-6 4z"/>',MENU='<path d="M4 8h16M4 16h16"/>';
const findPost=id=>(posts||[]).find(x=>x.id==id);

/* ---------- stories ---------- */
const getSSeen=()=>{try{return JSON.parse(localStorage.getItem("limich_sseen")||"{}")}catch(e){return{}}};
function setSSeen(id){try{const o=getSSeen();o[id]=1;localStorage.setItem("limich_sseen",JSON.stringify(o))}catch(e){}}
async function loadStories(){
 try{
  const cut=Timestamp.fromMillis(Date.now()-864e5);
  const s=await getDocs(query(collection(db,"stories"),where("createdAt",">",cut),orderBy("createdAt","desc"),limit(60)));
  const by={};
  s.docs.map(d=>({id:d.id,...d.data()})).reverse().forEach(x=>{if(x.uid!=user.uid&&(hidden.has("user_"+x.uid)||myBlocks.has(x.uid)))return;(by[x.uid]=by[x.uid]||{uid:x.uid,name:x.name,thumb:x.thumb,items:[]}).items.push(x)});
  const seen=getSSeen();
  stories=Object.values(by).map(g=>({...g,seen:g.items.every(i=>seen[i.id])}));
  stories.sort((a,b)=>((b.uid==user.uid)-(a.uid==user.uid))||(a.seen-b.seen));
 }catch(e){stories=stories||[]}
 if(tab=="home"&&!sv)render();
}
function storiesBar(){
 const L=stories||[],mine=L.find(g=>g.uid==user.uid),others=L.filter(g=>g.uid!=user.uid);
 const me=`<div class="stitem" onclick="${mine?`openStory('${user.uid}')`:"addStory()"}"><div class="stav ${mine?"ring"+(mine.seen?" seen":""):""}">${av(profile)}<span class="stplus" onclick="event.stopPropagation();addStory()">+</span></div><div class="stname">Your story</div></div>`;
 return `<div class="strow">${me}${others.map(g=>`<div class="stitem" onclick="openStory('${g.uid}')"><div class="stav ring ${g.seen?"seen":""}">${av(g)}</div><div class="stname">${esc((g.name||"").split(" ")[0])}</div></div>`).join("")}</div>`;
}
function addStory(){
 const i=document.createElement("input");i.type="file";i.accept="image/*";
 i.onchange=()=>{const f=i.files[0];if(!f)return;resizeImg(f,720,.7,async d=>{try{await addDoc(collection(db,"stories"),{uid:user.uid,name:profile.name,thumb:profile.thumb||"",img:d,createdAt:serverTimestamp()});toast("Story added");loadStories()}catch(e){toast(friendly(e))}})};
 i.click();
}
function openStory(uid){
 const L=stories||[],start=L.findIndex(g=>g.uid==uid);if(start<0)return;
 closeStory();sv={groups:L.slice(start),gi:0,ii:0,t:null};
 const el=document.createElement("div");el.id="story";document.body.appendChild(el);drawStory();
}
function drawStory(){
 const el=$("#story");if(!el||!sv)return;
 const g=sv.groups[sv.gi],it=g.items[sv.ii];setSSeen(it.id);
 el.innerHTML=`<div class="sbars">${g.items.map((_,i)=>`<span class="sbar"><i class="${i<sv.ii?"done":i==sv.ii?"run":""}"></i></span>`).join("")}</div><div class="shead">${av({name:g.name,thumb:g.thumb})}<b>${esc(g.name)}</b><span style="opacity:.8;font-size:13px">${ago(it.createdAt)}</span><span style="flex:1"></span>${g.uid==user.uid||profile.isAdmin?`<button class="sx" onclick="delStory('${it.id}')">Delete</button>`:`<button class="sx" onclick="reportUser('${g.uid}')">Report</button>`}<button class="sx" aria-label="Close" onclick="closeStory()">✕</button></div><img class="simg" src="${it.img}" alt=""><div class="stap l" onclick="prevStory()"></div><div class="stap r" onclick="nextStory()"></div>`;
 clearTimeout(sv.t);sv.t=setTimeout(nextStory,5000);
}
function nextStory(){if(!sv)return;const g=sv.groups[sv.gi];if(sv.ii<g.items.length-1)sv.ii++;else if(sv.gi<sv.groups.length-1){sv.gi++;sv.ii=0}else return closeStory();drawStory()}
function prevStory(){if(!sv)return;if(sv.ii>0)sv.ii--;else if(sv.gi>0){sv.gi--;sv.ii=0}drawStory()}
function closeStory(){if(sv){clearTimeout(sv.t);sv=null}const e=$("#story");if(e)e.remove();const seen=getSSeen();(stories||[]).forEach(g=>g.seen=g.items.every(i=>seen[i.id]));if(tab=="home")render()}
async function delStory(id){if(!confirm("Delete this story?"))return;try{await deleteDoc(doc(db,"stories",id))}catch(e){toast(friendly(e))}closeStory();loadStories()}

/* ---------- feed ---------- */
function homeView(){
 if(posts===null)return storiesBar()+loading();
 return storiesBar()+(posts.length?posts.map(postHtml).join("")+(postsMore?`<button class="btn g" onclick="loadHome(true)">Load more</button>`:""):`<div class="card big"><p>No posts yet. Be the first to post!</p><button class="btn" onclick="go('create')">Create post</button></div>`);
}
function postHtml(p){
 const a=profCache[p.uid]||{},g=a.gender,liked=(p.likes||[]).includes(user.uid),mine=p.uid==user.uid,imgs=[p.img,...(p.imgs||[])].filter(Boolean);
 const hasSt=(stories||[]).some(x=>x.uid==p.uid),name=esc(a.name||p.name);
 const pill=a.dob?`<span class="agepill ${g=="Female"?"f":g=="Male"?"m":"o"}">${g=="Female"?"♀":g=="Male"?"♂":"⚥"} ${calcAge(a.dob)}</span>`:"";
 const hi=mine?"":iMatched.has(p.uid)?`<button class="sayhi sm" onclick="go('msg')">Message</button>`:iLiked.has(p.uid)?`<span class="sayhi sm done">Hi sent ✓</span>`:`<button class="sayhi sm" onclick="sayHi('${p.uid}')">Say Hi</button>`;
 const n=cmtCount[p.id]!==undefined?cmtCount[p.id]:(cmts[p.id]?cmts[p.id].length:0);
 const media=imgs.length?`<div class="igmedia" ondblclick="likeOnce('${p.id}')"><div class="pcar" onscroll="carDots(this)">${imgs.map((src,i)=>`<img src="${src}" alt="" onclick="viewPost('${p.id}',${i})">`).join("")}</div>${imgs.length>1?`<div class="dots">${imgs.map((_,i)=>`<i class="${i?"":"on"}"></i>`).join("")}</div>`:""}</div>`:(p.text?`<div class="igtext">${esc(p.text)}</div>`:"");
 return `<article class="ig"><div class="ighead"><div class="igav ${hasSt?"ring":""}" onclick="${hasSt?`openStory('${p.uid}')`:`viewUser('${p.uid}')`}">${av({name:p.name,thumb:a.thumb||p.thumb})}</div><div class="igtxt" onclick="viewUser('${p.uid}')"><b>${name}</b>${pill}<div class="mu">${a.location?esc(a.location)+" · ":""}${ago(p.createdAt)}</div></div><button class="igmenu" aria-label="More options" onclick="postMenu('${p.id}')">${ic(MENU)}</button></div>${imgs.length&&p.text?`<div class="igcap top">${esc(p.text)}</div>`:""}${media}<div class="igacts"><button aria-label="Like" onclick="likePost('${p.id}')">${ic(H,liked)} ${(p.likes||[]).length}</button><button aria-label="Comments" onclick="toggleC('${p.id}')">${ic(CB)} ${n}</button><button aria-label="Share" onclick="sharePost('${p.id}')">${ic(SHARE)}</button><span style="flex:1"></span><button aria-label="Save" onclick="toggleSave('${p.id}')">${ic(BOOK,saved.has(p.id))}</button></div>${n>0&&!openC[p.id]?`<button class="igview" onclick="toggleC('${p.id}')">View all ${n} comment${n>1?"s":""}</button>`:""}${openC[p.id]?`<div class="cmbox">${commentBox(p.id)}</div>`:""}</article>`;
}
function carDots(el){const i=Math.round(el.scrollLeft/el.clientWidth);el.parentNode.querySelectorAll(".dots i").forEach((x,k)=>x.className=k==i?"on":"")}
function likeOnce(id){const p=findPost(id);if(p&&!(p.likes||[]).includes(user.uid))likePost(id)}
async function sharePost(id){
 const p=findPost(id),data={title:"LIMICH",text:(p&&p.text)||"Check this out on LIMICH",url:location.origin+location.pathname};
 try{if(navigator.share)await navigator.share(data);else{await navigator.clipboard.writeText(data.url);toast("Link copied")}}catch(e){}
}
async function toggleSave(id){
 const r=doc(db,"users",user.uid,"saved",id);
 try{if(saved.has(id)){await deleteDoc(r);saved.delete(id)}else{await setDoc(r,{at:serverTimestamp()});saved.add(id);toast("Saved")}}catch(e){toast(friendly(e))}
 render();
}
function postMenu(id){
 const p=findPost(id);if(!p)return;const mine=p.uid==user.uid,own=mine||profile.isAdmin;closeSheet();
 const items=[];
 if(!mine)items.push(iMatched.has(p.uid)?`<button class="btn g" onclick="closeSheet();go('msg')">Message</button>`:iLiked.has(p.uid)?`<button class="btn g" disabled>Hi sent ✓</button>`:`<button class="btn g" onclick="closeSheet();sayHi('${p.uid}')">Say Hi (send a like)</button>`);
 if(!mine)items.push(`<button class="btn g" onclick="closeSheet();reportPost('${id}','${p.uid}')">Report post</button>`);
 if(own)items.push(`<button class="btn g" onclick="closeSheet();delPost('${id}')">Delete post</button>`);
 items.push(`<button class="btn" onclick="closeSheet()">Cancel</button>`);
 const el=document.createElement("div");el.id="sheet";
 el.innerHTML=`<div class="sheetbox">${items.map((h,i)=>i?h:h.replace('class="btn','style="margin-top:0" class="btn')).join("")}</div>`;
 el.onclick=e=>{if(e.target==el)closeSheet()};document.body.appendChild(el);
}
async function openSaved(){
 meSub="saved";savedList=null;render();
 try{const docs=await Promise.all([...saved].slice(0,30).map(id=>getDoc(doc(db,"posts",id)).catch(()=>null)));savedList=docs.filter(d=>d&&d.exists()).map(d=>({id:d.id,...d.data()}))}catch(e){savedList=[]}
 if(meSub=="saved")render();
}
function savedView(){
 const top=`<button class="btn g" style="margin-top:0" onclick="meSettings()">← Back</button><h3>Saved posts</h3>`;
 if(savedList===null)return top+loading();
 if(!savedList.length)return top+`<div class="card big mu">Nothing saved yet. Tap the bookmark on a post.</div>`;
 return top+savedList.map(p=>`<div class="card row">${p.img?`<img src="${p.img}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:10px">`:""}<div style="flex:1;min-width:0"><b>${esc(p.name)}</b><div class="mu" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc((p.text||"Photo post").slice(0,60))}</div></div><button class="link" onclick="unsave('${p.id}')">Remove</button></div>`).join("");
}
async function unsave(id){try{await deleteDoc(doc(db,"users",user.uid,"saved",id));saved.delete(id);savedList=(savedList||[]).filter(p=>p.id!=id)}catch(e){toast(friendly(e))}render()}
async function sayHi(uid){
 try{
  if(!await sendLike(uid))return;iLiked.add(uid);
  const back=await getDoc(doc(db,"likes",uid+"_"+user.uid));
  if(back.exists()){const users=[user.uid,uid].sort();await setDoc(doc(db,"matches",users.join("_")),{users,createdAt:serverTimestamp()});iMatched.add(uid);toast("It is a match!")}else toast("Hi sent!");
 }catch(e){toast(e.code=="permission-denied"?"You already said hi":friendly(e))}
 render();
}
function viewPost(id,i){const p=findPost(id);if(!p)return;const src=[p.img,...(p.imgs||[])].filter(Boolean)[i||0];if(!src)return;const e=document.createElement("div");e.id="lbox";e.onclick=()=>e.remove();e.innerHTML=`<img src="${src}" alt="">`;document.body.appendChild(e)}
async function viewUser(uid){
 const a=profCache[uid];if(!a)return;closeSheet();
 const info=[a.job,a.education,a.height?a.height+" cm":""].filter(Boolean),box=document.createElement("div");box.id="sheet";
 box.innerHTML=`<div class="sheetbox big"><button class="link" onclick="closeSheet()" style="float:right">Close ✕</button><div id="vu" style="clear:both">${galHtml(a.photo,galCache[uid])||av(a)}</div><h2 style="margin:8px 0 2px">${esc(a.name)}, ${calcAge(a.dob)}</h2><div class="mu">${esc(a.location)}${a.religion?" · "+esc(a.religion):""}</div>${info.length?`<div class="mu">${info.map(esc).join(" · ")}</div>`:""}<p>${esc(a.bio)}</p>${(a.likes||[]).map(l=>`<span class="tag">${esc(l)}</span>`).join("")}${uid==user.uid?"":`<button class="btn" onclick="closeSheet();sayHi('${uid}')">Say Hi</button><button class="link" onclick="closeSheet();reportUser('${uid}')">Report this profile</button>`}</div>`;
 document.body.appendChild(box);
 if(!galCache[uid])loadGal(uid).then(()=>{const e=$("#vu");if(e&&$("#sheet"))e.innerHTML=galHtml(a.photo,galCache[uid])||av(a)});
}
async function likePost(id){const p=posts.find(x=>x.id==id),liked=p.likes.includes(user.uid);try{await updateDoc(doc(db,"posts",id),{likes:liked?arrayRemove(user.uid):arrayUnion(user.uid)});p.likes=liked?p.likes.filter(x=>x!=user.uid):[...p.likes,user.uid]}catch(e){toast(friendly(e))}render()}
async function delPost(id){if(!confirm("Delete this post?"))return;try{await deleteDoc(doc(db,"posts",id));posts=posts.filter(x=>x.id!=id)}catch(e){toast(friendly(e))}render()}
async function toggleC(id){openC[id]=!openC[id];render();if(openC[id]&&!cmts[id])await loadComments(id)}
async function loadComments(id){try{const s=await getDocs(query(collection(db,"posts",id,"comments"),orderBy("createdAt"),limit(50)));cmts[id]=s.docs.map(d=>({id:d.id,...d.data()}));cmtCount[id]=cmts[id].length}catch(e){toast(friendly(e));cmts[id]=[]}render()}
function commentBox(id){return `<div style="margin-top:8px">${(cmts[id]||[]).map(c=>`<div class="cm"><b>${esc(c.name)}</b> ${esc(c.text)}</div>`).join("")}<div class="row"><input id="ci_${id}" maxlength="300" placeholder="Write a comment" style="margin:6px 0" onkeydown="if(event.key=='Enter')addComment('${id}')"><button class="btn" style="width:auto;margin:0" onclick="addComment('${id}')">Post</button></div></div>`}
async function addComment(id){const el=$("#ci_"+id),text=el.value.trim();if(!text)return;if(blocked("comment",text))return;try{await addDoc(collection(db,"posts",id,"comments"),{uid:user.uid,name:profile.name,text,createdAt:serverTimestamp()});await loadComments(id)}catch(e){toast(friendly(e))}}

/* ---------- create ---------- */
const MAX_POST_PICS=4;
function postPicsHtml(){return postPics.map((p,i)=>`<div class="pslot"><img src="${p}" alt=""><button class="px" aria-label="Remove photo" onclick="rmPostPic(${i})">✕</button></div>`).join("")+(postPics.length<MAX_POST_PICS?`<div class="pslot padd" onclick="document.getElementById('ppfile').click()">+</div>`:"")}
function createView(){return `<div class="card"><label>Write something</label><textarea id="ct" rows="4" maxlength="500" placeholder="What is on your mind?"></textarea><label>Photos (up to ${MAX_POST_PICS})</label><div id="pgrid2" class="pgrid">${postPicsHtml()}</div><input id="ppfile" type="file" accept="image/*" multiple hidden onchange="pickPost(this)"><button class="btn" onclick="submitPost()">Post</button></div>`}
function refreshPostPics(){const g=$("#pgrid2");if(g)g.innerHTML=postPicsHtml()}
function pickPost(el){const files=[...el.files].slice(0,MAX_POST_PICS-postPics.length);el.value="";files.forEach(f=>resizeImg(f,600,.65,d=>{if(postPics.length<MAX_POST_PICS){postPics.push(d);refreshPostPics()}}))}
function rmPostPic(i){postPics.splice(i,1);refreshPostPics()}
async function submitPost(){
 if(busy)return;const text=$("#ct").value.trim();if(!text&&!postPics.length)return toast("Write something or add a photo");
 if(blocked("post",text))return;
 busy=true;
 try{await addDoc(collection(db,"posts"),{uid:user.uid,name:profile.name,thumb:profile.thumb||"",text,img:postPics[0]||"",imgs:postPics.slice(1),likes:[],createdAt:serverTimestamp()});postPics=[];toast("Posted");busy=false;go("home");return}catch(e){toast(friendly(e))}
 busy=false;
}

/* ---------- reports ---------- */
async function report(type,target,postId=""){
 const reason=prompt("Why are you reporting? (e.g. prostitution/escort, fake profile, harassment, scam)");
 if(!reason||!reason.trim())return;
 const key=type=="post"?"post_"+postId:"user_"+target;
 try{
  const b=writeBatch(db);
  b.set(doc(db,"reports",user.uid+"_"+key),{by:user.uid,target,type,postId,reason:reason.trim().slice(0,300),createdAt:serverTimestamp()});
  b.set(doc(db,"flags",key),{count:increment(1),type,target,postId},{merge:true});
  await b.commit();toast("Report sent. Thank you.");
 }catch(e){toast(e.code=="permission-denied"?"You already reported this.":friendly(e))}
}
const reportUser=id=>report("profile",id),reportPost=(id,u)=>report("post",u,id);

/* ---------- match ---------- */
const getPass=()=>{try{return JSON.parse(localStorage.getItem("limich_pass")||"[]")}catch(e){return[]}};
const addPass=id=>{try{localStorage.setItem("limich_pass",JSON.stringify([...getPass(),id]))}catch(e){}};
async function loadMatch(){
 try{
  await loadHidden();
  const [ls,bs,ps]=await Promise.all([getDocs(query(collection(db,"likes"),where("from","==",user.uid))),getDocs(query(collection(db,"blocks"),where("by","==",user.uid))),getDocs(query(collection(db,"profiles"),where("banned","==",false),limit(25)))]);
  const liked=new Set(ls.docs.map(d=>d.data().to));myBlocks=new Set(bs.docs.map(d=>d.data().target));
  const pass=getPass(),m=profile,age=calcAge(m.dob);
  cands=ps.docs.map(d=>({id:d.id,...d.data()})).filter(p=>p.id!=user.uid&&!hidden.has("user_"+p.id)&&!liked.has(p.id)&&!myBlocks.has(p.id)&&!pass.includes(p.id)&&(m.wantGender=="Any"||p.gender==m.wantGender)&&(p.wantGender=="Any"||p.wantGender==m.gender)&&calcAge(p.dob)>=m.prefMin&&calcAge(p.dob)<=m.prefMax&&age>=p.prefMin&&age<=p.prefMax);
 const ly=(await getDocs(query(collection(db,"likes"),where("to","==",user.uid)))).docs.map(d=>d.data().from).filter(id=>!liked.has(id)&&!myBlocks.has(id)&&!hidden.has("user_"+id));
  likesYou=ly;likesYouP=[];
  if(isPremium())for(const id of ly.slice(0,12)){try{const q=await getDoc(doc(db,"profiles",id));if(q.exists()&&!q.data().banned)likesYouP.push({id,...q.data()})}catch(e){}}
 }catch(e){toast(friendly(e));cands=[]}
 if(tab=="match")render();
}
function matchView(){if(cands!==null)return limNote()+likesYouCard()+matchCore();return loading()}
function matchCore(){
 if(cands===null)return loading();
 if(!cands.length)return `<div class="card big"><p>No more profiles right now.<br><span class="mu">Check back later, or change your age preference or want gender in the Me tab.</span></p><button class="btn g" onclick="resetPass()">Start over</button></div>`;
 const p=cands[0];
 return `<div class="card big"><div id="galbox">${p.photo?galHtml(p.photo,galCache[p.id]||[]):av(p)}</div><h2 style="margin:8px 0 2px">${esc(p.name)}, ${calcAge(p.dob)}</h2><div class="mu">${esc(p.location)}${p.religion?" · "+esc(p.religion):""}</div>${[p.job,p.education,p.height?p.height+" cm":""].filter(Boolean).length?`<div class="mu">${[p.job,p.education,p.height?p.height+" cm":""].filter(Boolean).map(esc).join(" · ")}</div>`:""}<p>${esc(p.bio)}</p>${(p.likes||[]).map(l=>`<span class="tag">${esc(l)}</span>`).join("")}<div class="acts"><button class="rb" aria-label="Pass" onclick="swipe('${p.id}',0)">✖</button><button class="rb" aria-label="Like" onclick="swipe('${p.id}',1)">${ic(H,1)}</button></div><button class="link" onclick="reportUser('${p.id}')">Report this profile</button></div>`}
function likesYouCard(){
 if(!likesYou.length)return "";
 if(!isPremium())return `<div class="card big"><b>${likesYou.length} ${likesYou.length==1?"person":"people"} liked you</b><p class="mu" style="margin:4px 0 8px">Go Premium to see who.</p><button class="btn g" onclick="go('me');openPrem()">★ Go Premium</button></div>`;
 return `<div class="card"><b>Liked you</b><div class="row" style="flex-wrap:wrap;margin-top:8px">${likesYouP.map(p=>`<div style="text-align:center;cursor:pointer;width:70px" onclick="showFirst('${p.id}')">${av(p)}<div class="mu">${esc(p.name)}</div></div>`).join("")}</div></div>`}
function showFirst(id){const p=likesYouP.find(x=>x.id==id);if(!p)return;cands=[p,...cands.filter(x=>x.id!=id)];render();window.scrollTo(0,0)}
function resetPass(){try{localStorage.removeItem("limich_pass")}catch(e){}go("match")}
async function swipe(id,like){
 const p=cands.find(x=>x.id==id);cands=cands.filter(x=>x.id!=id);
 if(!like){addPass(id);render();return}
 try{
  if(!await sendLike(id)){cands.unshift(p);render();return}
  const back=await getDoc(doc(db,"likes",id+"_"+user.uid));
  if(back.exists()){const users=[user.uid,id].sort();await setDoc(doc(db,"matches",users.join("_")),{users,createdAt:serverTimestamp()});toast("It is a match! "+p.name+" likes you too")}
 }catch(e){toast(friendly(e))}
 render();
}

/* ---------- messages ---------- */
async function loadMsgs(){
 try{
  await loadHidden();
  const [s,bs]=await Promise.all([getDocs(query(collection(db,"matches"),where("users","array-contains",user.uid))),getDocs(query(collection(db,"blocks"),where("by","==",user.uid)))]);
  myBlocks=new Set(bs.docs.map(d=>d.data().target));
  matches=(await Promise.all(s.docs.map(async d=>{const o=d.data().users.find(x=>x!=user.uid);if(myBlocks.has(o)||hidden.has("user_"+o))return null;try{const ps=await getDoc(doc(db,"profiles",o));return ps.exists()&&!ps.data().banned?{id:d.id,other:o,p:ps.data()}:null}catch(e){return null}}))).filter(Boolean);
 }catch(e){toast(friendly(e));matches=[]}
 if(tab=="msg"&&!chatId)render();
}
function msgView(){
 if(chatId&&chatWith)return `<div class="row" style="margin-bottom:10px"><button class="link" onclick="closeChat()">← Back</button><div style="flex:1;text-align:center"><b>${esc(chatWith.p.name)}</b></div><button class="link" onclick="reportUser('${chatWith.other}')">Report</button><button class="link" onclick="blockUser()">Block</button></div><div class="callbar"><button class="btn g callb" onclick="startCall('voice')">${ic(PHONE)} Voice call</button><button class="btn g callb" onclick="startCall('video')">${ic(VIDEO)} Video call</button></div>${callNote()}<div id="msgs" class="msgs">${chatHtml}</div><div class="row"><input id="mi" maxlength="1000" placeholder="Type a message" style="margin:0" onkeydown="if(event.key=='Enter')sendMsg()"><button class="btn" style="width:auto;margin:0" onclick="sendMsg()">Send</button></div>`;
 if(matches===null)return loading();
 if(!matches.length)return `<div class="card big"><p>No matches yet. Go to the Match tab and like some profiles!</p><button class="btn" onclick="go('match')">Find matches</button></div>`;
 return limNote()+matches.slice().sort((x,y)=>((lastMsg[y.id]&&lastMsg[y.id].ts)||0)-((lastMsg[x.id]&&lastMsg[x.id].ts)||0)).map(m=>{const lm=lastMsg[m.id],un=unread.has(m.id);return `<div class="card row" onclick="openChat('${m.id}')" style="cursor:pointer">${av(m.p)}<div style="flex:1;min-width:0"><b>${esc(m.p.name)}</b><div class="mu" style="${un?"font-weight:bold;color:var(--tx)":""};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${lm?(lm.from==user.uid?"You: ":"")+esc(lm.text.slice(0,50)):(un?"New match! Say hi":"Tap to chat")}</div></div>${un?'<span class="udot"></span>':""}</div>`}).join("")}
function openChat(mid){
 chatWith=matches.find(m=>m.id==mid);chatId=mid;chatHtml="";markSeen(mid);render();
 unsub=onSnapshot(query(collection(db,"matches",mid,"messages"),orderBy("createdAt"),limit(200)),s=>{
  chatHtml=s.docs.map(d=>{const m=d.data();return `<div class="m ${m.from==user.uid?"me":""}">${esc(m.text)}</div>`}).join("");
  const el=$("#msgs");if(el){el.innerHTML=chatHtml;window.scrollTo(0,document.body.scrollHeight)}
 },e=>toast(friendly(e)));
}
function stopChat(){if(unsub){unsub();unsub=null}}
function closeChat(){stopChat();chatId=null;chatWith=null;render();loadMsgs()}
async function sendMsg(){
 const el=$("#mi"),text=el.value.trim();if(!text)return;if(blocked("message",text))return;
 if(!limLoaded)await loadLimits();
 const other=chatWith.other,prem=isPremium(),cur=limNow(),isNew=!prem&&!cur.chats.includes(other);
 if(isNew&&cur.chats.length>=FREE_MAX){limitSheet("Daily chat limit reached","Free accounts can message up to "+FREE_MAX+" people a day. Your limit resets at midnight (Bangladesh time). Premium has no limit.");return}
 el.value="";
 try{
  const msg={from:user.uid,text,createdAt:serverTimestamp()},mref=doc(collection(db,"matches",chatId,"messages"));
  if(isNew){const b=writeBatch(db);b.set(mref,msg);b.set(doc(db,"limits",user.uid+"_"+cur.day),{likes:cur.likes,chats:[...cur.chats,other]});await b.commit();cur.chats.push(other)}
  else await setDoc(mref,msg);
 }catch(e){toast(friendly(e));el.value=text;loadLimits()}
}
async function blockUser(){
 if(!confirm("Block "+chatWith.p.name+"? You will not see each other again."))return;
 const o=chatWith.other,mid=chatId;
 try{await setDoc(doc(db,"blocks",user.uid+"_"+o),{by:user.uid,target:o,createdAt:serverTimestamp()});await deleteDoc(doc(db,"matches",mid));toast("Blocked")}catch(e){toast(friendly(e))}
 closeChat();
}

/* ---------- premium ---------- */
const isPremium=()=>premiumUntil&&premiumUntil>Date.now();
const fdate=ms=>new Date(ms).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});
function premBlock(){return isPremium()?`<div class="card warn big"><b style="color:var(--dk)">★ Premium</b><div class="mu">Active until ${fdate(premiumUntil)}</div>${premiumUntil-Date.now()<3*864e5?`<div style="color:var(--dk);font-size:13px">Ends in ${Math.max(1,Math.ceil((premiumUntil-Date.now())/864e5))} day(s)</div>`:""}<button class="btn g" onclick="openPrem()">Extend</button></div>`:`<button class="btn g" onclick="openPrem()">★ Go Premium</button>`}
async function openPrem(){
 premView=true;myPays=null;render();
 try{const s=await getDocs(query(collection(db,"payments"),where("uid","==",user.uid)));myPays=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0))}catch(e){toast(friendly(e));myPays=[]}
 if(premView)render();
}
function closePrem(){premView=false;render()}
function premiumView(){
 return `<button class="btn g" style="margin-top:0" onclick="closePrem()">← Back</button>
 <div class="card" style="margin-top:14px"><h3 style="margin-top:0;color:var(--pk)">★ LIMICH Premium</h3><ul style="margin:6px 0 10px;padding-left:20px"><li>See who liked you</li><li>Voice and video calls</li><li>Premium status</li></ul><p class="mu">An admin checks your payment and turns Premium on, usually within a day. You will get an alert when it is active.</p>
 ${isPremium()?`<p><b>Active until ${fdate(premiumUntil)}</b></p>`:""}
 <b>How to pay</b><p class="mu" style="margin:4px 0 10px">Send Money to bKash <b>${esc(PAY.bKash)}</b> or Nagad <b>${esc(PAY.Nagad)}</b>, then fill in the form.</p>
 <label>Plan</label><select id="pl_plan">${PLANS.map(p=>`<option value="${p.name}">${p.name} – ${p.price} BDT</option>`).join("")}</select>
 <label>Paid with</label><select id="pl_method"><option>bKash</option><option>Nagad</option></select>
 <label>Your bKash/Nagad number</label><input id="pl_num" inputmode="tel" maxlength="20">
 <label>Transaction ID (TrxID)</label><input id="pl_trx" maxlength="30">
 <button class="btn" onclick="submitPay()">Submit payment</button></div>
 <h3>My payments</h3>${myPays===null?loading():!myPays.length?`<div class="card big mu">No payments yet.</div>`:myPays.map(p=>`<div class="card"><b>${esc(p.plan)}</b> · ${p.amount} BDT · ${esc(p.method)}<div class="mu">TrxID ${esc(p.trxId)}</div><span class="tag ${p.status=="rejected"?"red":""}">${esc(p.status)}</span></div>`).join("")}`}
async function submitPay(){
 const g=id=>$("#"+id).value.trim(),plan=PLANS.find(p=>p.name==g("pl_plan")),trx=g("pl_trx").toUpperCase().replace(/[^A-Z0-9]/g,""),num=g("pl_num");
 if(num.length<6||trx.length<6)return toast("Enter your number and the Transaction ID");
 try{await setDoc(doc(db,"payments",trx),{uid:user.uid,name:profile.name,method:g("pl_method"),senderNumber:num,trxId:trx,plan:plan.name,amount:plan.price,status:"pending",createdAt:serverTimestamp()});toast("Payment submitted. Admin will review it.");openPrem()}
 catch(e){toast(e.code=="permission-denied"?"This Transaction ID was already submitted.":friendly(e))}
}

/* ---------- admin ---------- */
async function openAdmin(){adminOpen=true;adminTab="users";render();loadAdmin()}
function closeAdmin(){adminOpen=false;render()}
function setAdminTab(t){adminTab=t;render();loadAdmin()}
function loadAdmin(){return({users:loadUsers,reports:loadReports,bad:loadBad,pay:loadPay})[adminTab]()}
function adminView(){
 const tabs=[["users","Users"],["reports","Reports"],["bad","Bad words"],["pay","Payments"]];
 return `<button class="btn g" style="margin-top:0" onclick="closeAdmin()">← Back</button><div class="tabs">${tabs.map(t=>`<button class="tabb ${adminTab==t[0]?"on":""}" onclick="setAdminTab('${t[0]}')">${t[1]}</button>`).join("")}</div>`+({users:usersTab,reports:reportsTab,bad:badTab,pay:payTab})[adminTab]()}

async function loadUsers(){
 try{
  const [ps,us,pr,fl,bl]=await Promise.all([getDocs(query(collection(db,"profiles"),orderBy("createdAt","desc"),limit(100))),getDocs(collection(db,"users")),getDocs(collection(db,"premium")),getDocs(collection(db,"flags")),getDocs(query(collection(db,"badlog"),orderBy("createdAt","desc"),limit(100)))]);
  const em={},pm={},fc={},bc={};
  us.docs.forEach(d=>em[d.id]=d.data());pr.docs.forEach(d=>pm[d.id]=d.data().until.toMillis());
  fl.docs.forEach(d=>{const f=d.data();if(f.type=="profile")fc[f.target]=f.count});
  bl.docs.forEach(d=>{const u=d.data().uid;bc[u]=(bc[u]||0)+1});
  usersList=ps.docs.map(d=>({id:d.id,...d.data(),em:em[d.id]||{},prem:pm[d.id]||0,rc:fc[d.id]||0,bc:bc[d.id]||0}));
 }catch(e){toast(friendly(e));usersList=[]}
 if(adminOpen&&adminTab=="users")render();
}
function usersTab(){
 if(usersList===null)return loading();
 return `<input id="uq" placeholder="Search name, email or user ID" value="${esc(userQ)}" oninput="filterUsers(this.value)"><div class="mu" style="margin-bottom:8px">${usersList.length} users with a profile</div><div id="ulist">${usersHtml()}</div>`}
function filterUsers(v){userQ=v;$("#ulist").innerHTML=usersHtml()}
function toggleU(id){openU[id]=!openU[id];$("#ulist").innerHTML=usersHtml();if(openU[id]&&!galCache[id])loadGal(id).then(()=>{const b=$("#g_"+id),u=usersList.find(x=>x.id==id);if(b&&u)b.innerHTML=galHtml(u.photo,galCache[id])})}
function usersHtml(){
 const q=userQ.trim().toLowerCase();
 const L=usersList.filter(u=>!q||[u.name,u.em.email,u.id,u.location].join(" ").toLowerCase().includes(q));
 if(!L.length)return `<div class="card big mu">No users found.</div>`;
 return L.map(u=>{const prem=u.prem>Date.now();return `<div class="card"><div class="row" onclick="toggleU('${u.id}')" style="cursor:pointer">${av(u)}<div style="flex:1"><b>${esc(u.name)}</b>, ${calcAge(u.dob)} · ${esc(u.gender)}<div class="mu" style="word-break:break-all">${esc(u.em.email||"")}</div><div>${u.banned?'<span class="tag red">Banned</span>':""}${prem?'<span class="tag">★ Premium</span>':""}${u.rc?`<span class="tag">${u.rc} reports</span>`:""}${u.bc?`<span class="tag">${u.bc} bad words</span>`:""}</div></div></div>${openU[u.id]?userDetail(u,prem):""}</div>`}).join("")}
function userDetail(u,prem){
 const r=(k,x)=>`<div class="drow"><span class="mu">${k}</span><b style="word-break:break-all">${x===0?0:(x||"-")}</b></div>`;
 return `<div style="margin-top:10px"><div id="g_${u.id}">${galHtml(u.photo,galCache[u.id])}</div>${r("User ID",esc(u.id))}${r("Email",esc(u.em.email))}${r("Joined",when(u.createdAt))}${r("Last login",u.em.lastLogin?when(u.em.lastLogin):"")}${r("Date of birth",esc(u.dob))}${r("Gender / wants",esc(u.gender)+" / "+esc(u.wantGender))}${r("Age preference",u.prefMin+" – "+u.prefMax)}${r("Location",esc(u.location))}${r("Religion",esc(u.religion))}${r("Bio",esc(u.bio))}${r("Likes",(u.likes||[]).map(esc).join(", "))}${r("Premium",prem?"Until "+fdate(u.prem):"No")}${r("Reports against",u.rc)}${r("Bad word hits",u.bc)}
 <div class="two" style="margin-top:8px"><button class="btn g" style="margin:0" onclick="adminBan('${u.id}',${!u.banned})">${u.banned?"Unban":"Ban user"}</button>${prem?`<button class="btn g" style="margin:0" onclick="adminRevoke('${u.id}')">Remove premium</button>`:"<span></span>"}</div>
 <div class="mu" style="margin:10px 0 4px">Give premium</div><div class="two" style="grid-template-columns:repeat(3,1fr)">${[1,3,12].map(m=>`<button class="btn g" style="margin:0" onclick="adminPrem('${u.id}',${m})">${m} mo</button>`).join("")}</div></div>`}
async function adminBan(uid,flag){if(!confirm(flag?"Ban this user?":"Unban this user?"))return;try{await updateDoc(doc(db,"profiles",uid),{banned:flag});toast(flag?"User banned":"User unbanned")}catch(e){toast(friendly(e))}loadAdmin()}
async function grantPremium(uid,months){
 const cur=await getDoc(doc(db,"premium",uid));let base=Date.now();if(cur.exists()&&cur.data().until.toMillis()>base)base=cur.data().until.toMillis();
 const d=new Date(base);d.setMonth(d.getMonth()+months);
 await setDoc(doc(db,"premium",uid),{until:Timestamp.fromDate(d),by:user.uid,months});
}
async function adminPrem(uid,m){try{await grantPremium(uid,m);toast("Premium given: "+m+" month(s)")}catch(e){toast(friendly(e))}loadAdmin()}
async function adminRevoke(uid){if(!confirm("Remove premium from this user?"))return;try{await deleteDoc(doc(db,"premium",uid));toast("Premium removed")}catch(e){toast(friendly(e))}loadAdmin()}

async function loadReports(){
 try{const s=await getDocs(query(collection(db,"reports"),orderBy("createdAt","desc"),limit(50)));
  reports=await Promise.all(s.docs.map(async d=>{const r={id:d.id,...d.data()};try{const p=await getDoc(doc(db,"profiles",r.target));r.tp=p.exists()?p.data():null}catch(e){r.tp=null}return r}))}
 catch(e){toast(friendly(e));reports=[]}
 if(adminOpen&&adminTab=="reports")render();
}
function reportsTab(){
 if(reports===null)return loading();
 if(!reports.length)return `<div class="card big mu">No reports.</div>`;
 return reports.map(r=>`<div class="card"><b>${esc(r.type)}</b> · ${esc(r.tp?r.tp.name:r.target)}${r.tp&&r.tp.banned?" (banned)":""}<div class="mu" style="word-break:break-all">User ID ${esc(r.target)}</div><p class="mu" style="margin:4px 0 8px">${esc(r.reason)}</p><div class="two"><button class="btn g" style="margin:0" onclick="setBan('${r.target}',${!(r.tp&&r.tp.banned)})">${r.tp&&r.tp.banned?"Unban":"Ban user"}</button><button class="btn g" style="margin:0" onclick="dismiss('${r.id}')">Dismiss</button></div>${r.postId?`<button class="btn g" onclick="adminDelPost('${r.postId}','${r.id}')">Delete post</button>`:""}</div>`).join("")}
async function setBan(uid,flag){try{await updateDoc(doc(db,"profiles",uid),{banned:flag});toast(flag?"User banned":"User unbanned")}catch(e){toast(friendly(e))}loadAdmin()}
async function adminDelPost(pid,rid){try{await deleteDoc(doc(db,"posts",pid));await deleteDoc(doc(db,"reports",rid))}catch(e){toast(friendly(e))}loadAdmin()}
async function dismiss(rid){try{await deleteDoc(doc(db,"reports",rid));await deleteDoc(doc(db,"flags",rid.slice(rid.indexOf("_")+1)))}catch(e){toast(friendly(e))}loadAdmin()}

async function loadBad(){try{const s=await getDocs(query(collection(db,"badlog"),orderBy("createdAt","desc"),limit(100)));badlogs=s.docs.map(d=>({id:d.id,...d.data()}))}catch(e){toast(friendly(e));badlogs=[]}if(adminOpen&&adminTab=="bad")render()}
function badTab(){
 if(badlogs===null)return loading();
 if(!badlogs.length)return `<div class="card big mu">No blocked words yet.</div>`;
 return badlogs.map(b=>`<div class="card"><b>${esc(b.name)}</b> · ${esc(b.where)}<div class="mu">${when(b.createdAt)}</div><div class="mu" style="word-break:break-all">User ID ${esc(b.uid)}</div><p>“${esc(b.text)}”</p><div class="two"><button class="btn g" style="margin:0" onclick="setBan('${b.uid}',true)">Ban user</button><button class="btn g" style="margin:0" onclick="dismissBad('${b.id}')">Dismiss</button></div></div>`).join("")}
async function dismissBad(id){try{await deleteDoc(doc(db,"badlog",id))}catch(e){toast(friendly(e))}loadAdmin()}

async function loadPay(){try{const s=await getDocs(query(collection(db,"payments"),orderBy("createdAt","desc"),limit(100)));payments=s.docs.map(d=>({id:d.id,...d.data()}))}catch(e){toast(friendly(e));payments=[]}if(adminOpen&&adminTab=="pay")render()}
function payTab(){
 if(payments===null)return loading();
 if(!payments.length)return `<div class="card big mu">No payments yet.</div>`;
 return payments.map(p=>`<div class="card"><b>${esc(p.name)}</b> · ${esc(p.plan)} · ${p.amount} BDT<div class="mu">${esc(p.method)} ${esc(p.senderNumber)}<br>TrxID <b>${esc(p.trxId)}</b><br>${when(p.createdAt)}</div><span class="tag ${p.status=="rejected"?"red":""}">${esc(p.status)}</span>${p.status=="pending"?`<div class="two" style="margin-top:8px"><button class="btn g" style="margin:0" onclick="approvePay('${p.id}')">Approve</button><button class="btn g" style="margin:0" onclick="rejectPay('${p.id}')">Reject</button></div>`:""}</div>`).join("")}
async function approvePay(id){
 const p=payments.find(x=>x.id==id);if(!confirm("Approve "+p.plan+" for "+p.name+"? Make sure you received "+p.amount+" BDT (TrxID "+p.trxId+")."))return;
 try{await grantPremium(p.uid,(PLANS.find(x=>x.name==p.plan)||{months:1}).months);await updateDoc(doc(db,"payments",id),{status:"approved",reviewedAt:serverTimestamp()});toast("Premium turned on")}catch(e){toast(friendly(e))}
 loadAdmin();
}
async function rejectPay(id){if(!confirm("Reject this payment?"))return;try{await updateDoc(doc(db,"payments",id),{status:"rejected",reviewedAt:serverTimestamp()})}catch(e){toast(friendly(e))}loadAdmin()}

/* ---------- unread / notifications ---------- */
const BASE_TITLE=document.title;
const seenKey=()=>"limich_seen_"+(user?user.uid:"");
const getSeen=()=>{try{return JSON.parse(localStorage.getItem(seenKey())||"{}")}catch(e){return{}}};
function setSeen(mid,t){try{const o=getSeen();o[mid]=t;localStorage.setItem(seenKey(),JSON.stringify(o))}catch(e){}}
function markSeen(mid){setSeen(mid,Date.now());unread.delete(mid);updateNav()}
function updateNav(){
 document.title=(unread.size?"("+unread.size+") ":"")+BASE_TITLE;
 if(user&&profile&&tab=="msg"&&!chatId){render();return}
 const d=$("#msgdot");if(d){d.textContent=unread.size;d.style.display=unread.size?"flex":"none"}
}
async function nameOf(uid){if(nameCache[uid])return nameCache[uid];try{const s=await getDoc(doc(db,"profiles",uid));nameCache[uid]=s.exists()?s.data().name:"Someone"}catch(e){nameCache[uid]="Someone"}return nameCache[uid]}
function notify(title,body,tag){
 if(document.hidden&&"Notification" in window&&Notification.permission=="granted"&&navigator.serviceWorker)navigator.serviceWorker.ready.then(r=>r.showNotification(title,{body,icon:"icon-192.png",tag})).catch(()=>{});
 else toast(title+": "+body);
}
function watchMatch(mid,other){
 if(msgW[mid])return;let first=true;
 msgW[mid]=onSnapshot(query(collection(db,"matches",mid,"messages"),orderBy("createdAt","desc"),limit(1)),s=>{
  const d=s.docs[0];if(!d){first=false;return}
  const m=d.data(),ts=m.createdAt?m.createdAt.toMillis():Date.now();
  lastMsg[mid]={text:m.text,from:m.from,ts};
  if(m.from!=user.uid){
   if(tab=="msg"&&chatId==mid&&!document.hidden)markSeen(mid);
   else if(ts>(getSeen()[mid]||0)){unread.add(mid);if(!first)nameOf(other).then(n=>notify(n,String(m.text).slice(0,80),mid))}
  }
  first=false;updateNav();
 },()=>{});
}
function startWatch(){
 stopWatch();if(!user||!profile)return;watchExtras();
 let init=true;const fresh=(()=>{try{return localStorage.getItem(seenKey())===null}catch(e){return false}})();
 if(fresh){try{localStorage.setItem(seenKey(),"{}")}catch(e){}}
 matchW=onSnapshot(query(collection(db,"matches"),where("users","array-contains",user.uid)),s=>{
  s.docChanges().forEach(ch=>{
   const mid=ch.doc.id,d=ch.doc.data();
   if(ch.type=="removed"){if(msgW[mid]){msgW[mid]();delete msgW[mid]}unread.delete(mid);delete lastMsg[mid];return}
   if(ch.type!="added")return;
   const other=d.users.find(x=>x!=user.uid),local=ch.doc.metadata.hasPendingWrites;
   if(!getSeen()[mid]){
    if(fresh&&init)setSeen(mid,Date.now());
    else if(!local){unread.add(mid);if(!init)nameOf(other).then(n=>notify("New match","You and "+n+" liked each other!",mid))}
   }
   watchMatch(mid,other);
  });
  init=false;updateNav();
 },()=>{});
}
function stopWatch(){if(premW){premW();premW=null}if(payW){payW();payW=null}if(incomingW){incomingW();incomingW=null}hideIncoming();if(call)cleanupCall();if(matchW){matchW();matchW=null}Object.values(msgW).forEach(f=>f());msgW={};unread=new Set();lastMsg={};document.title=BASE_TITLE}
const notifBtn=()=>("Notification" in window&&Notification.permission=="default")?`<button class="btn g" onclick="enableNotif()">Turn on notifications</button>`:"";
async function enableNotif(){try{const p=await Notification.requestPermission();toast(p=="granted"?"Notifications are on":"Notifications are blocked")}catch(e){}render()}

/* ---------- live premium + calls (WebRTC) ---------- */
const PHONE='<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',VIDEO='<rect x="3" y="6" width="12" height="12" rx="2"/><path d="M15 10l6-3v10l-6-3z"/>';
const ICE=[{urls:["stun:stun.l.google.com:19302","stun:stun1.l.google.com:19302"]},...(CFG.turn||[])];
let call=null,incoming=null,ringT=null,ringCtx=null;
function watchExtras(){
 loadLimits();
 // premium: admin approve korle sathe sathe chalu hoy
 premW=onSnapshot(doc(db,"premium",user.uid),s=>{
  const was=isPremium();premiumUntil=s.exists()?s.data().until.toMillis():null;
  if(!was&&isPremium())toast("★ Premium is now active!");
  if(profile&&!edit&&!adminOpen&&(tab=="me"||tab=="match"||premView))render();
 },()=>{});
 payW=onSnapshot(query(collection(db,"payments"),where("uid","==",user.uid)),s=>{
  s.docChanges().forEach(ch=>{if(ch.type=="modified"){const st=ch.doc.data().status;if(st=="approved")toast("Your payment was approved");else if(st=="rejected")toast("Your payment was rejected")}});
  if(premView){myPays=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));render()}
 },()=>{});
 // incoming call
 incomingW=onSnapshot(query(collection(db,"calls"),where("to","==",user.uid),where("status","==","ringing")),s=>{
  s.docChanges().forEach(async ch=>{
   const id=ch.doc.id,d=ch.doc.data();
   if(ch.type=="removed"){if(incoming&&incoming.id==id)hideIncoming();return}
   if(ch.type!="added")return;
   const ts=d.createdAt?d.createdAt.toMillis():Date.now();
   if(Date.now()-ts>45000)return;
   if(call||incoming){updateDoc(doc(db,"calls",id),{status:"declined"}).catch(()=>{});return}
   showIncoming(id,d,await nameOf(d.from));
  });
 },()=>{});
}
const mmss=t=>String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0");
function ringStart(){
 try{const ac=new (window.AudioContext||window.webkitAudioContext)();ringCtx=ac;const beep=()=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=440;g.gain.value=.15;o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+.4)};beep();ringT=setInterval(()=>{beep();if(navigator.vibrate)navigator.vibrate([300,150,300])},2000)}catch(e){}
}
function ringStop(){if(ringT){clearInterval(ringT);ringT=null}if(ringCtx){try{ringCtx.close()}catch(e){}ringCtx=null}}
function showIncoming(id,d,name){
 incoming={id,d,name};
 const el=document.createElement("div");el.id="inc";
 el.innerHTML=`<div class="av" style="width:110px;height:110px;font-size:50px">${esc(name[0]||"?")}</div><h2 style="margin:6px 0 0">${esc(name)}</h2><div>Incoming ${d.type} call</div><div class="cbtns" style="position:static;margin-top:30px"><button class="cend" onclick="declineCall()">Decline</button><button class="cok" onclick="acceptCall()">Accept</button></div>`;
 document.body.appendChild(el);ringStart();notify(name,"Incoming "+d.type+" call","call");
 incoming.t=setTimeout(()=>{if(incoming&&incoming.id==id)hideIncoming()},45000);
}
function hideIncoming(){if(incoming&&incoming.t)clearTimeout(incoming.t);incoming=null;ringStop();const e=$("#inc");if(e)e.remove()}
function declineCall(){const id=incoming&&incoming.id;hideIncoming();if(id)updateDoc(doc(db,"calls",id),{status:"declined"}).catch(()=>{})}
function makePc(stream){
 const pc=new RTCPeerConnection({iceServers:ICE});
 stream.getTracks().forEach(t=>pc.addTrack(t,stream));
 pc.ontrack=e=>{const v=$("#rv");if(v&&v.srcObject!==e.streams[0]){v.srcObject=e.streams[0];v.play().catch(()=>{})}};
 pc.onicecandidate=e=>{if(!e.candidate||!call)return;const c=JSON.stringify(e.candidate);call.id?pushIce(c):call.pending.push(c)};
 pc.onconnectionstatechange=()=>{
  if(!call)return;const st=pc.connectionState;
  if(st=="connected")onConnected();
  else if(st=="failed"){toast("Call could not connect. Your network may be blocking calls.");endCall(true)}
  else if(st=="disconnected")setCallStatus("Reconnecting...");
 };
 return pc;
}
function pushIce(c){addDoc(collection(db,"calls",call.id,"ice"),{from:user.uid,c}).catch(()=>{})}
function flushRemote(){if(!call)return;call.remoteQ.splice(0).forEach(c=>call.pc.addIceCandidate(c).catch(()=>{}))}
function hookIce(id){
 call.pending.splice(0).forEach(pushIce);
 call.unsubs.push(onSnapshot(collection(db,"calls",id,"ice"),s=>{
  s.docChanges().forEach(ch=>{if(ch.type!="added")return;const d=ch.doc.data();if(d.from==user.uid||!call)return;
   const c=JSON.parse(d.c);if(call.pc.remoteDescription)call.pc.addIceCandidate(c).catch(()=>{});else call.remoteQ.push(c)});
 },()=>{}));
}
function showCallUI(status){
 const el=document.createElement("div");el.id="callui";const v=call.type=="video";
 el.innerHTML=`<video id="rv" autoplay playsinline ${v?"":'style="display:none"'}></video>${v?'<video id="lv" autoplay playsinline muted></video>':""}<div class="cpeer"><div class="av" style="width:96px;height:96px;font-size:44px">${esc((call.peer||"?")[0])}</div><h2 style="margin:6px 0 0">${esc(call.peer)}</h2><div id="cst">${status}</div></div><div class="cbtns"><button id="bm" onclick="toggleMute()">Mute</button>${v?'<button id="bc" onclick="toggleCam()">Camera off</button>':""}<button class="cend" onclick="hangUp()">End</button></div>`;
 document.body.appendChild(el);
 const lv=$("#lv");if(lv){lv.srcObject=call.local;lv.play().catch(()=>{})}
}
function setCallStatus(t){const e=$("#cst");if(e)e.textContent=t}
function onConnected(){
 if(!call||call.connected)return;call.connected=true;clearTimeout(call.ring);call.t0=Date.now();
 const cp=$(".cpeer");if(cp&&call.type=="video")cp.classList.add("small");
 call.tick=setInterval(()=>setCallStatus(mmss(Math.floor((Date.now()-call.t0)/1000))),1000);setCallStatus("00:00");
}
async function startCall(type){
 if(call||incoming)return toast("You are already in a call");
 if(!limLoaded)await loadLimits();
 if(!isPremium()&&freeUsed>=FREE_CALLS){limitSheet("Free calls finished","Your "+FREE_CALLS+" free calls are used. Go Premium to keep calling.");return}
 if(!window.RTCPeerConnection||!navigator.mediaDevices)return toast("Calls are not supported on this browser");
 const mid=chatId,other=chatWith.other,name=chatWith.p.name;
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:type=="video"});
  call={id:null,pc:null,local:stream,type,peer:name,unsubs:[],pending:[],remoteQ:[]};
  const pc=call.pc=makePc(stream);
  showCallUI("Calling...");
  const offer=await pc.createOffer();await pc.setLocalDescription(offer);
  const ref=doc(collection(db,"calls")),cb=writeBatch(db),prem=isPremium();
  cb.set(ref,{mid,from:user.uid,to:other,type,status:"ringing",offer:{type:offer.type,sdp:offer.sdp},createdAt:serverTimestamp()});
  if(!prem)cb.set(doc(db,"callfree",user.uid),{used:freeUsed+1});
  await cb.commit();if(!prem)freeUsed++;
  call.id=ref.id;hookIce(ref.id);
  call.unsubs.push(onSnapshot(ref,s=>{
   const d=s.data();if(!d||!call||call.id!=ref.id)return;
   if(d.answer&&!pc.currentRemoteDescription){pc.setRemoteDescription(d.answer).then(flushRemote).catch(()=>{});setCallStatus("Connecting...")}
   if(d.status=="declined"){toast(name+" declined the call");endCall(false)}
   else if(d.status=="ended")endCall(false);
  },()=>{}));
  call.ring=setTimeout(()=>{if(call&&!call.connected){toast("No answer");endCall(true)}},45000);
 }catch(e){toast(e.name=="NotAllowedError"?"Please allow microphone"+(type=="video"?" and camera":"")+" access":friendly(e));cleanupCall()}
}
async function acceptCall(){
 const inc=incoming;if(!inc)return;hideIncoming();
 if(!window.RTCPeerConnection||!navigator.mediaDevices){updateDoc(doc(db,"calls",inc.id),{status:"declined"}).catch(()=>{});return toast("Calls are not supported on this browser")}
 try{
  const d=inc.d,stream=await navigator.mediaDevices.getUserMedia({audio:true,video:d.type=="video"});
  call={id:inc.id,pc:null,local:stream,type:d.type,peer:inc.name,unsubs:[],pending:[],remoteQ:[]};
  const pc=call.pc=makePc(stream);
  showCallUI("Connecting...");
  await pc.setRemoteDescription(d.offer);
  const ans=await pc.createAnswer();await pc.setLocalDescription(ans);
  await updateDoc(doc(db,"calls",inc.id),{status:"accepted",answer:{type:ans.type,sdp:ans.sdp}});
  hookIce(inc.id);flushRemote();
  call.unsubs.push(onSnapshot(doc(db,"calls",inc.id),s=>{const x=s.data();if(x&&x.status=="ended"&&call&&call.id==inc.id){toast("Call ended");endCall(false)}},()=>{}));
  call.ring=setTimeout(()=>{if(call&&!call.connected){toast("Could not connect");endCall(true)}},30000);
 }catch(e){updateDoc(doc(db,"calls",inc.id),{status:"declined"}).catch(()=>{});toast(e.name=="NotAllowedError"?"Please allow microphone access":friendly(e));cleanupCall()}
}
function endCall(tellOther){const id=call&&call.id;cleanupCall();if(tellOther&&id)updateDoc(doc(db,"calls",id),{status:"ended"}).catch(()=>{})}
function hangUp(){endCall(true)}
function cleanupCall(){
 if(!call)return;
 clearTimeout(call.ring);clearInterval(call.tick);call.unsubs.forEach(f=>f());
 try{call.pc&&call.pc.close()}catch(e){}
 call.local&&call.local.getTracks().forEach(t=>t.stop());
 const e=$("#callui");if(e)e.remove();call=null;
}
function toggleMute(){if(!call)return;const t=call.local.getAudioTracks();t.forEach(x=>x.enabled=!x.enabled);const b=$("#bm");if(b)b.textContent=t[0]&&t[0].enabled?"Mute":"Unmute"}
function toggleCam(){if(!call)return;const t=call.local.getVideoTracks();t.forEach(x=>x.enabled=!x.enabled);const b=$("#bc");if(b)b.textContent=t[0]&&t[0].enabled?"Camera off":"Camera on"}

let deferredPrompt=null;
const installBtn=()=>deferredPrompt?`<button class="btn g" onclick="installApp()">Install LIMICH app</button>`:"";
async function installApp(){if(!deferredPrompt)return;deferredPrompt.prompt();try{await deferredPrompt.userChoice}catch(e){}deferredPrompt=null;render()}
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;if((!user&&view=="landing")||(user&&profile&&tab=="me"&&!edit&&!adminOpen&&!premView))render()});
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
init();
Object.assign(window,{setTheme,openStory,addStory,nextStory,prevStory,closeStory,delStory,carDots,likeOnce,sharePost,toggleSave,postMenu,openSaved,unsave,rmPostPic,editField,closeSheet,saveField,sayHi,viewUser,viewPost,meSettings,mePreview,meBack,googleSignIn,acceptPolicy,togglePolBox,startCall,acceptCall,declineCall,hangUp,toggleMute,toggleCam,loadHome,enableNotif,installApp,go,setView,startEdit,cancelEdit,togglePol,tl,addPics,rmPic,mainPic,saveProfile,auth,logout,resend,likePost,delPost,toggleC,addComment,pickPost,submitPost,reportUser,reportPost,swipe,resetPass,openChat,closeChat,sendMsg,blockUser,openAdmin,closeAdmin,checkVerified,setBan,adminDelPost,dismiss,openPrem,closePrem,submitPay,setAdminTab,filterUsers,toggleU,adminBan,adminPrem,adminRevoke,dismissBad,approvePay,rejectPay,showFirst});
