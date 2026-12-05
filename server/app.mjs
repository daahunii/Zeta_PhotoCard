import {buildPrompt,ART_DIRECTIONS} from './prompt.mjs';
export {buildPrompt} from './prompt.mjs';
import http from 'node:http';
import {timingSafeEqual} from 'node:crypto';
const fail=(status,message)=>Object.assign(new Error(message),{status});
export function validateInput(d){
 if(!d||d.consent!==true)throw fail(400,'전송 내용 확인과 동의가 필요합니다.');
 for(const [k,max] of [['characterName',120],['quote',2000],['scene',2000]])if(typeof d[k]!=='string'||d[k].length>max)throw fail(400,'입력 길이 또는 형식 오류');
 if(!d.quote.trim()||!d.scene.trim())throw fail(400,'대표 대사와 장면 설명이 필요합니다.');
 if(!Array.isArray(d.context)||d.context.length>5||d.context.some(c=>!c||typeof c.text!=='string'||c.text.length>1500||typeof c.speaker!=='string'||c.speaker.length>120))throw fail(400,'문맥 형식 오류');
 if(d.identityNotes!==undefined&&(typeof d.identityNotes!=='string'||d.identityNotes.length>1200))throw fail(400,'Invalid identity notes');
 const artRarity=d.artRarity??'AR';
 if(typeof artRarity!=='string'||!Object.hasOwn(ART_DIRECTIONS,artRarity))throw fail(400,'artRarity must be AR, SR or SAR');
 const m=typeof d.referenceImage==='string'&&d.referenceImage.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
 if(!m)throw fail(400,'PNG, JPEG, WebP 참고 이미지가 필요합니다.');
 const bytes=Buffer.from(m[2],'base64');
 const valid=m[1]==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):m[1]==='jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
 if(!valid||bytes.length>8*1024*1024)throw fail(400,'이미지 형식 또는 크기 오류');
 return {artRarity,identityNotes:d.identityNotes||'',characterName:d.characterName,quote:d.quote,scene:d.scene,context:d.context,reference:{bytes,mime:'image/'+m[1]}};
}
export function createApp({token,extensionId,provider}={}){
 if(!token||token.length<24||!extensionId||!/^[a-p]{32}$/.test(extensionId))throw Error('Valid extension ID and connection token required');
 const origin='chrome-extension://'+extensionId;let busy=false;
 return http.createServer(async(req,res)=>{
  const json=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
  if(req.headers.origin!==origin)return json(403,{error:'Request origin denied'});
  res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');
  if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization'});return res.end();}
  if(req.method!=='POST'||req.url!=='/v1/generate')return json(404,{error:'Unknown endpoint'});
  const expected=Buffer.from('Bearer '+token),actual=Buffer.from(req.headers.authorization||'');
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return json(401,{error:'로컬 연결 토큰을 확인해 주세요.'});
  if(!req.headers['content-type']?.startsWith('application/json'))return json(415,{error:'JSON required'});
  if(busy)return json(429,{error:'이미 생성 중입니다. 완료 후 다시 시도해 주세요.'});
  let ownsLock=false;
  try{
   busy=true;ownsLock=true;
   let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>12*1024*1024)throw fail(413,'Request too large');chunks.push(chunk);}
   let data;try{data=JSON.parse(Buffer.concat(chunks).toString());}catch{throw fail(400,'Invalid JSON');}
   const input=validateInput(data);
   if(!provider)return json(503,{error:'서버에 선택한 제공자의 API 키가 설정되지 않았습니다. .env 확인 후 서버를 재시작해 주세요.'});
   const result=await provider.generate({...input,prompt:buildPrompt(input)});
   if(!result||!['image/png','image/jpeg','image/webp'].includes(result.mime)||!Buffer.isBuffer(result.bytes)||result.bytes.length>20*1024*1024)throw Error('Invalid provider output');
   json(200,{imageDataUrl:'data:'+result.mime+';base64,'+result.bytes.toString('base64')});
  }catch(e){json(e.status||502,{error:e.status?e.message:'생성 제공자의 응답을 처리하지 못했습니다.'});}finally{if(ownsLock)busy=false;}
 });
}
