import {extractSelection,popupProfile} from './zeta-source.mjs';
(() => {
 if(location.origin!=='https://frame.pingpong.ai'||!location.pathname.startsWith('/v1/'))return;
 let revision=0;
 const capture=async()=>{
  const draft=extractSelection(document,window.getSelection());if(!draft)return;
  const current=++revision;
  if(!draft.characterKey){void chrome.runtime.sendMessage({type:'ZETA_SELECTION',draft}).catch(console.error);return;}
  let profile=popupProfile(document,draft.characterKey);
  if(!profile){
   const avatar=document.getElementById(draft.messageId)?.querySelector('img')?.closest('button');
   // Save the dialogue before opening the viewer clears the text selection.
   avatar?.click();
   profile=await new Promise<ReturnType<typeof popupProfile>>(resolve=>{
    let timer:ReturnType<typeof setTimeout>;
    const finish=(value:ReturnType<typeof popupProfile>)=>{observer.disconnect();document.removeEventListener('load',check,true);clearTimeout(timer);resolve(value);};
    const check=()=>{if(current!==revision)finish(null);else{const found=popupProfile(document,draft.characterKey);if(found)finish(found);}};
    const observer=new MutationObserver(check);
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['src','srcset']});
    document.addEventListener('load',check,true);
    timer=setTimeout(()=>finish(null),8000);check();
   });
  }
  if(current!==revision)return;
  void chrome.runtime.sendMessage({type:'ZETA_SELECTION',draft:{...draft,...profile,profileReady:!!profile,sourceError:profile?'':'Open the character profile popup and select the dialogue again.'}}).catch(console.error);
 };
 document.addEventListener('mouseup',()=>void capture());document.addEventListener('keyup',()=>void capture());
})();
