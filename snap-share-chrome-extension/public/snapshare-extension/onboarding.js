document.querySelector('#finish').onclick=()=>{
  chrome.runtime.sendMessage({type:'SNAPSHARE_FINISH_ONBOARDING'});
};
