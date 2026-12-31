const rollInput=document.getElementById('roll');
const revealBtn=document.getElementById('revealBtn');
const errorBox=document.getElementById('error');
const home=document.getElementById('home');
const revealScreen=document.getElementById('reveal');
const countdown=document.getElementById('countdown');
const giftWrap=document.getElementById('gift');
const friendNumber=document.getElementById('friendNumber');
const welcome=document.getElementById('welcome');
const homeBtn=document.getElementById('homeBtn');

rollInput.addEventListener('input',()=>{errorBox.textContent='';if(rollInput.value.length>2)rollInput.value=rollInput.value.slice(0,2)});
revealBtn.addEventListener('click',startReveal);
rollInput.addEventListener('keydown',e=>{if(e.key==='Enter')startReveal()});
// There is intentionally no route back to the entry screen after a successful reveal.
homeBtn?.remove();

function showSavedFriend(roll,friend){
  home.classList.add('hidden');
  revealScreen.classList.remove('hidden');
  welcome.textContent=`Welcome back, student ${roll}!`;
  countdown.style.display='none';
  giftWrap.style.display='none';
  friendNumber.textContent=String(friend);
  launchCelebration();
}

async function restorePreviousReveal(){
  try{
    const response=await fetch('/api/my-friend',{cache:'no-store'});
    if(!response.ok)return;
    const data=await response.json();
    if(data.used)showSavedFriend(data.roll,data.friend);
  }catch(_){/* Keep the entry screen available if offline. */}
}

async function startReveal(){
  const roll=Number(rollInput.value);
  if(!Number.isInteger(roll)||roll<1||roll>56){errorBox.textContent='Please enter a whole roll number from 1 to 56.';rollInput.focus();return}
  revealBtn.disabled=true;revealBtn.textContent='CHECKING YOUR NUMBER…';errorBox.textContent='';
  let friend;
  try{
    const response=await fetch('/api/reveal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({roll})});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||'Could not reveal. Please try again.');
    friend=data.friend;
  }catch(err){errorBox.textContent=err.message;revealBtn.disabled=false;revealBtn.innerHTML='REVEAL MY FRIEND <span>↗</span>';return}
  home.classList.add('hidden');revealScreen.classList.remove('hidden');
  welcome.textContent=`Welcome, student ${roll}!`;
  friendNumber.textContent='';giftWrap.classList.remove('open');giftWrap.style.display='flex';countdown.style.display='block';countdown.textContent='3';
  await delay(800);
  for(const n of [2,1]){countdown.textContent=n;countdown.style.animation='none';void countdown.offsetWidth;countdown.style.animation='pop .5s ease';await delay(850)}
  countdown.textContent='✦';await delay(450);giftWrap.classList.add('open');await delay(950);
  countdown.style.display='none';giftWrap.style.display='none';friendNumber.textContent=String(friend);launchCelebration();
}
restorePreviousReveal();
