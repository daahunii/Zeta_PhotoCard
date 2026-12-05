import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
import {fetchChatProfile} from './profile-image.mjs';
import {IssueStudio,Binder} from './CollectionView';
type Draft={profileReady?:boolean;source?:string;characterKey?:string;capturedAt?:string;sourceError?:string;messageId?:string;imageCandidates?:string[];quote:string;characterName:string;imageUrl:string;context?:{speaker:string;text:string}[];tabId:number};
const endpoint='http://127.0.0.1:4317';
function App(){
 const [draft,setDraft]=useState<Draft|null>(null),[scene,setScene]=useState(''),[reference,setReference]=useState(''),[info,setInfo]=useState(''),[token,setToken]=useState(''),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState('');
 const [identityNotes,setIdentityNotes]=useState(''),[identityConfirmed,setIdentityConfirmed]=useState(false);
 const [profileLoading,setProfileLoading]=useState(false),[profileAttempt,setProfileAttempt]=useState(0);
 const revision=useRef(0),controller=useRef<AbortController|null>(null);
 function reset(){setIdentityConfirmed(false);setIdentityNotes('');revision.current++;controller.current?.abort();setBusy(false);setInfo('');setScene('');setReference('');setInfo('');setConsent(false);setResult('');setError('');}
 useEffect(()=>{
  let active=true,seq=0;
  const refresh=async()=>{const n=++seq;const [tab]=await chrome.tabs.query({active:true,currentWindow:true});const data=await chrome.storage.session.get('draft:'+tab?.id);if(!active||n!==seq)return;reset();setDraft(data['draft:'+tab?.id]||null);};
  const changed=(_:unknown,area:string)=>{if(area==='session')void refresh();};
  const activated=()=>void refresh();
  chrome.storage.onChanged.addListener(changed);chrome.tabs.onActivated.addListener(activated);void refresh().catch(()=>setError('탭 정보를 읽지 못했습니다.'));
  return()=>{active=false;controller.current?.abort();chrome.storage.onChanged.removeListener(changed);chrome.tabs.onActivated.removeListener(activated);};
 },[]);
 async function loadImage(blob:Blob,label:string,rev:number){
  if(!['image/png','image/jpeg','image/webp'].includes(blob.type)||blob.size>8*1024*1024)throw Error('8MB 이하 PNG·JPEG·WebP 파일을 선택해 주세요.');
  const url=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(Error('파일 읽기 실패'));r.readAsDataURL(blob);});
  const img=new Image();img.src=url;await img.decode();if(rev!==revision.current)return;
  setIdentityConfirmed(false);setReference(url);setInfo(`${label} · ${img.naturalWidth}×${img.naturalHeight}${Math.min(img.naturalWidth,img.naturalHeight)<256?' · 작은 이미지여서 외형 재현이 부정확할 수 있어요.':''}`);setConsent(false);setResult('');
 }
 useEffect(()=>{
  if(!draft)return;
  const rev=revision.current,abort=new AbortController();
  setReference('');setResult('');setIdentityConfirmed(false);setConsent(false);
  setScene('\uc120\ud0dd\ud55c \ub300\uc0ac\uc640 \uc8fc\ubcc0 \ub300\ud654\uc758 \uc7a5\uc18c\uc640 \uc0c1\ud669\uc744 \uc7a5\uba74\uc73c\ub85c \ud45c\ud604\ud574 \uc8fc\uc138\uc694. \uce90\ub9ad\ud130 \uc678\ud615\uc740 \ud504\ub85c\ud544\uacfc \ub3d9\uc77c\ud558\uac8c \uc720\uc9c0\ud574 \uc8fc\uc138\uc694.');
  if(!draft.profileReady){setProfileLoading(false);setError('캐릭터의 큰 프로필을 가져오지 못했습니다. 팝업을 연 뒤 대사를 다시 선택해 주세요.');return;}
  setProfileLoading(true);setError('');
  void fetchChatProfile(draft,{signal:abort.signal}).then(({blob})=>loadImage(blob,'확대 팝업 프로필',rev)).catch(e=>{if(!abort.signal.aborted&&rev===revision.current)setError(e instanceof Error?e.message:'Profile fetch failed');}).finally(()=>{if(!abort.signal.aborted&&rev===revision.current)setProfileLoading(false);});
  return()=>abort.abort();
 },[draft?.messageId,draft?.tabId,draft?.imageUrl,draft?.capturedAt,profileAttempt]);
 async function generate(){
  if(!draft||draft.source!=='zeta-chat'||!reference||profileLoading||!scene.trim()||!consent||busy)return;
  setIdentityConfirmed(false);setBusy(true);setError('');setResult('');const rev=revision.current,abort=new AbortController();controller.current=abort;const timer=setTimeout(()=>abort.abort(),180000);
  try{const r=await fetch(endpoint+'/v1/generate',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({referenceImage:reference,characterName:draft.characterName,quote:draft.quote,context:draft.context||[],scene,identityNotes,consent:true}),signal:abort.signal});const d=await r.json();if(!r.ok)throw Error(d.error||'생성 실패');if(typeof d.imageDataUrl!=='string'||!/^data:image\/(png|jpeg|webp);base64,/.test(d.imageDataUrl))throw Error('이미지 응답 형식 오류');if(rev===revision.current)setResult(d.imageDataUrl);
  }catch(e){if(rev===revision.current)setError(e instanceof Error?(e.name==='AbortError'?'응답 대기가 끝났습니다. 재시도 전 서버 처리 상태를 확인해 주세요.':e.message):'서버 연결 실패');}finally{clearTimeout(timer);if(rev===revision.current)setBusy(false);}
 }
 return <main><header><span className="eyebrow">ZETA PHOTOCARD · SCENE STUDIO</span><h1>우리의 한 장면</h1><p>같은 캐릭터, 우리만의 새로운 순간.</p></header><Binder/><section className="notice">제타에서 대사 한 문장을 선택해 주세요. 큰 프로필 팝업이 자동으로 열립니다.<small>선택한 대사 주변의 로드된 메시지 최대 5개를 포함합니다. Gemini 이미지 생성에 연결합니다. API 키 설정은 서버에서 진행해 주세요.</small></section>{draft?<><section><h2>1. 장면 확인</h2><label>캐릭터 이름<input readOnly maxLength={120} value={draft.characterName} onChange={e=>{setDraft({...draft,characterName:e.target.value});setConsent(false);}}/></label><label>대표 대사<textarea disabled={busy} maxLength={2000} value={draft.quote} onChange={e=>{setDraft({...draft,quote:e.target.value});setConsent(false);}}/></label><label>{"\uaf2d \uc720\uc9c0\ud560 \uc678\ud615 \ud2b9\uc9d5"}<textarea disabled={busy} maxLength={1200} value={identityNotes} onChange={e=>{setIdentityNotes(e.target.value);setConsent(false);}}/></label><details><summary>전달할 주변 문맥</summary>{(draft.context||[]).map((c,i)=><blockquote key={i}><small>{c.speaker==='Unknown'?'상황 / 화자 미확인':c.speaker}</small>{c.text}</blockquote>)}</details><button disabled={busy} onClick={()=>{setDraft({...draft,context:[]});setConsent(false);}}>주변 문맥 제외</button></section><section><h2>{"\ucc57\ubd07 \ud504\ub85c\ud544 \uc790\ub3d9 \ubd88\ub7ec\uc624\uae30"}</h2><p>{profileLoading?"\ub300\ud654\ubc29\uc758 \uce90\ub9ad\ud130 \ud504\ub85c\ud544\uc744 \uac00\uc838\uc624\ub294 \uc911\uc785\ub2c8\ub2e4.":info}</p>{reference&&<img className="reference" src={reference} alt="Chatbot profile from selected message"/>}<button disabled={busy||profileLoading||!draft.imageUrl} onClick={()=>setProfileAttempt(v=>v+1)}>{"\ud504\ub85c\ud544 \ub2e4\uc2dc \ubd88\ub7ec\uc624\uae30"}</button></section><section><h2>3. 새롭게 그릴 장면</h2><label>장소·행동·표정·분위기<textarea disabled={busy} maxLength={2000} placeholder="예: 비 오는 저녁, 캐릭터가 우산을 내밀며 부드럽게 웃는다. 프로필의 외형과 그림체를 유지한다." value={scene} onChange={e=>{setScene(e.target.value);setConsent(false);}}/></label><small>선택한 대화·주변 문맥과 이 설명을 함께 사용합니다.</small></section><details><summary>로컬 생성 서버 설정</summary><p>제공자: Gemini<br/>{endpoint}</p><small>확장 ID: {chrome.runtime.id}</small><label>로컬 연결 토큰<input type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)}/></label><small>서버 터미널의 토큰을 입력합니다. API 키가 아니며 저장하지 않습니다.</small></details><label className="consent"><input type="checkbox" disabled={busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/>위 이미지·대사·주변 문맥·장면 설명을 로컬 서버와 Gemini에 보내는 데 동의합니다. 제공자 연결 후 생성 비용이 발생할 수 있습니다.</label><button className="primary" disabled={busy||profileLoading||!consent||!reference||!scene.trim()||!token} onClick={()=>void generate()}>{busy?'장면을 그리는 중…':'이 장면으로 새 이미지 생성'}</button>{result&&<><h2>{"\uce90\ub9ad\ud130 \uc678\ud615 \ud655\uc778"}</h2><div className="identity-compare"><figure><img src={reference} alt="Reference character"/><figcaption>{"\ucc38\uace0 \uc774\ubbf8\uc9c0"}</figcaption></figure><figure><img src={result} alt="Generated scene"/><figcaption>{"\uc0dd\uc131 \uc7a5\uba74"}</figcaption></figure></div><label className="consent"><input type="checkbox" checked={identityConfirmed} onChange={e=>setIdentityConfirmed(e.target.checked)}/>{"\uc5bc\uad74, \ub208, \uba38\ub9ac \ub4f1 \uace0\uc720 \ud2b9\uc9d5\uc774 \uc720\uc9c0\ub410\ub294\uc9c0 \ud655\uc778\ud588\uc2b5\ub2c8\ub2e4."}</label>{identityConfirmed&&<IssueStudio imageUrl={result} characterName={draft.characterName} quote={draft.quote} referenceKey={draft.characterKey||reference}/>}</>}<button disabled={busy} onClick={()=>{const id=draft.tabId;reset();setDraft(null);void chrome.storage.session.remove('draft:'+id);}}>초안 지우기</button></>:<div className="empty"><span>✦</span><h2>기억할 순간을 골라 주세요</h2><p>선택한 대사와 캐릭터로 새로운 장면을 준비합니다.</p></div>}{error&&<p role="alert" className="error">{error}</p>}<footer>선택·편집만으로 외부 AI에 전송하지 않습니다.<br/>확인 후 생성 버튼을 눌렀을 때만 요청합니다.</footer></main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
