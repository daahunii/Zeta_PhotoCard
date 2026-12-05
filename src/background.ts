chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true}).catch(console.error);
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type === 'ZETA_SELECTION' && sender.tab?.id !== undefined) {
    const url = new URL(sender.url || 'https://invalid.local');
    if (url.origin !== 'https://frame.pingpong.ai' || !url.pathname.startsWith('/v1/')) return;
    const d = message.draft;
    if (!d || typeof d.quote !== 'string' || !d.quote.trim() || d.quote.length > 2000) return;
    const characterName = typeof d.characterName === 'string' ? d.characterName.slice(0,120) : '';
    let imageUrl = '';
    try { const u = new URL(d.imageUrl); if(u.origin === 'https://image.zeta-ai.io' && u.pathname.startsWith('/profile-image/')) imageUrl = u.href; } catch {}
    const parts=imageUrl?new URL(imageUrl).pathname.split('/').filter(Boolean):[];
    const characterKey=parts.length>=4?parts.slice(0,3).join('/'):'';
    const imageCandidates=(Array.isArray(d.imageCandidates)?d.imageCandidates:[imageUrl]).filter((value: unknown)=>{try{const u=new URL(String(value));return u.origin==='https://image.zeta-ai.io'&&u.pathname.split('/').filter(Boolean).slice(0,3).join('/')===characterKey;}catch{return false;}}).slice(0,5);
    const context = Array.isArray(d.context) ? d.context.slice(-5).filter((c: any) => typeof c?.text === 'string').map((c: any) => ({speaker:typeof c.speaker === 'string' ? c.speaker.slice(0,120) : '',text:c.text.slice(0,1500)})) : [];
    chrome.storage.session.set({['draft:'+sender.tab.id]:{source:"zeta-chat",characterKey,imageCandidates,profileReady:d.profileReady===true,sourceError:d.profileReady===true?"":"Open the character profile popup and select the dialogue again.",context,quote:d.quote,characterName,imageUrl,messageId:String(d.messageId || '').slice(0,160),capturedAt:new Date().toISOString(),tabId:sender.tab.id}}).then(()=>respond({ok:true}));
    return true;
  }
});
chrome.tabs.onUpdated.addListener((tabId,change)=>{if(change.url)void chrome.storage.session.remove('draft:'+tabId);});
chrome.tabs.onRemoved.addListener(tabId=>{void chrome.storage.session.remove('draft:'+tabId);});
