import {renderBack} from './card-back.mjs';
export const CARD_WIDTH=1260,CARD_HEIGHT=1760;
function box(c,x,y,w,h,r,color){c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
function lines(c,text,x,y,width,lineHeight,maxLines){
 const chars=Array.from(text);let line='',rows=[];
 for(const ch of chars){if(ch==='\n'){rows.push(line);line='';}else if(c.measureText(line+ch).width>width){rows.push(line);line=ch;}else line+=ch;}
 if(line)rows.push(line);
 const clipped=rows.length>maxLines;rows=rows.slice(0,maxLines);
 if(clipped){let last=rows.at(-1)||'';while(last&&c.measureText(last+'…').width>width)last=last.slice(0,-1);rows[rows.length-1]=last+'…';}
 rows.forEach((r,i)=>c.fillText(r,x,y+i*lineHeight));return clipped;
}
export function renderCard(ctx,image,model,side='front',logo){
 if(side==='back')return renderBack(ctx,logo);
 const c=ctx;c.clearRect(0,0,CARD_WIDTH,CARD_HEIGHT);c.save();
 box(c,0,0,1260,1760,58,'#0e1620');
 const g=c.createLinearGradient(0,0,1260,1760);g.addColorStop(0,'#d9bc76');g.addColorStop(.3,'#88c4ca');g.addColorStop(.7,'#b39bd4');g.addColorStop(1,'#d9bc76');
 c.strokeStyle=g;c.lineWidth=5;c.beginPath();c.roundRect(18,18,1224,1724,45);c.stroke();
 c.fillStyle='#cdbb92';c.font='22px sans-serif';c.fillText('OUR LITTLE UNIVERSE',66,85);
 c.textAlign='right';c.fillText((model.serial||'PREVIEW')+(model.foil&&model.foil!=='matte'?' / '+model.foil.toUpperCase():''),1194,85);c.textAlign='left';
 let clipped=false;
 if(side==='front'){
  box(c,54,122,1152,1335,24,'#182733');
  c.save();c.beginPath();c.roundRect(54,122,1152,1335,24);c.clip();
  const scale=Math.min(1152/image.width,1335/image.height);const w=image.width*scale,h=image.height*scale;
  c.drawImage(image,54+(1152-w)/2,122+(1335-h)/2,w,h);c.restore();
  c.fillStyle='#f8f0df';c.font='bold 54px sans-serif';clipped=lines(c,model.title||'우리의 한 장면',66,1548,1128,65,1);
  c.fillStyle='#a9c8cc';c.font='30px sans-serif';clipped=lines(c,model.characterName,66,1620,1128,40,1)||clipped;
 }else{
  c.fillStyle='#f8f0df';c.font='bold 55px sans-serif';clipped=lines(c,model.title||'우리의 한 장면',84,230,1092,75,2);
  c.fillStyle='#80aeb6';c.font='130px serif';c.fillText('“',78,470);
  c.fillStyle='#f6eddf';c.font='44px sans-serif';clipped=lines(c,model.quote,84,520,1092,69,10)||clipped;
  c.fillStyle='#a9c8cc';c.font='30px sans-serif';clipped=lines(c,model.characterName,84,1420,1092,44,2)||clipped;
  c.fillStyle='#8b9aab';c.font='24px sans-serif';c.fillText('A MOMENT WORTH KEEPING',84,1565);
 }
 c.fillStyle='#8b9aab';c.font='23px sans-serif';c.fillText(model.date,66,1698);c.textAlign='right';c.fillText('ZETA PHOTOCARD',1194,1698);c.restore();return {clipped};
}
