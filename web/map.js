// Local, schematic Beijing basemap. Coordinates are for display only.
let mapZoom=1,mapX=0,mapY=0,mode='全部',mapData=[],mapBase=''
function basemap(){
 if(mapBase)return mapBase
 let s='<rect x="-1500" y="-1200" width="4000" height="3000" fill="#e9edf2"/>'
 let seed=735
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const stroke=(d,c,w,dash='')=>'<path d="M'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="'+dash+'"/>'
 for(let j=-2;j<=4;j++)for(let i=-2;i<=5;i++){
   let x=i*226,y=j*174
   s+='<svg x="'+x+'" y="'+y+'" width="226" height="174"><g transform="rotate('+[-8,3,0,-3,9,-15][Math.floor(rand()*6)]+' 113 87)">'
   for(let a=-45;a<265;){
    let w=23+rand()*49
    for(let b=-39;b<210;){
     let h=14+rand()*29
     s+='<rect x="'+a+'" y="'+b+'" width="'+w+'" height="'+h+'" fill="'+(rand()<.06?'#d3eadc':rand()<.5?'#e9edf3':'#e5eaf1')+'" stroke="white" rx="2" stroke-width="'+(1+rand()*2)+'"/>'
     b+=h
    }
    a+=w
   }
   s+='</g></svg>'
 }
 let parks=['-12 12L92 -7 104 52 63 87 0 89Z','139 12L204 21 219 94 183 99 142 74Z','311 236L395 237 420 270 360 289 308 271Z','746 12L772 70 903 63 942 -8Z','876 163L1002 136 1023 209 956 236 908 201Z','518 85L567 84 569 131 527 139Z','124 387Q184 361 241 400L221 444 146 459 110 420Z','282 368L358 357 385 399 286 407Z','705 455L751 407 800 428 795 462Z','419 453L499 459 509 525 435 502Z','849 350L906 370 890 410 821 404Z','624 158L682 156 674 190 621 194Z','32 277L67 273 70 349 6 351Z']
 for(let p of parks)s+='<path d="M'+p+'" fill="#c7e7d2"/>'
 for(let r of ['-50 46Q68 54 82 70T161 73L212 127 247 258 275 341Q332 351 335 392T417 435L535 445Q623 502 695 425L797 382 1100 342','-10 357L83 352Q123 352 149 404T300 413L354 422 410 430','474 -40L470 135Q478 187 495 232L505 319 539 405 535 445','462 217Q512 216 595 226T813 212L1070 187'])s+=stroke(r,'#acd8fc',5)
 s+='<path fill="#9ccffa" d="M103 56L135 38 192 52 185 76 165 84 141 69ZM126 404Q190 392 187 418T145 436ZM699 424Q749 388 772 410T725 434L691 459Z"/>'
 let roads=['-50 116L325 106 440 109 609 107 1008 96','-40 296L214 297Q386 295 488 311L691 313 1060 271','39 16L98 151 127 250 158 380 134 600','120 -20L165 150 185 351 215 521','-100 467L334 460 485 481 691 480 803 469 1023 459','300 -80L301 172 323 363 327 521','383 40L396 225 425 372 443 500','-50 330Q183 330 268 349L449 335 761 346 1060 288','-30 254L119 259 279 266 360 256 565 253 1010 241','-100 174L107 169 270 164 464 164 656 160 1020 126','-50 387L165 381 386 369 490 374 761 365 1100 319','567 -50L575 172 613 357 616 515','665 -10L680 230 686 337 702 500','749 -20L750 328 769 471','906 -20L921 236 967 540','990 78L1030 587','-50 37L444 35 769 17','-70 436L207 432 278 428 567 450','-30 133L451 128','-28 204L84 202 250 191 466 195','797 358L1002 408']
 let major=['-100 91L250 79 473 84Q640 81 783 68L1120 55','75 -50L86 226 88 387Q83 476 13 570','-100 230L213 228 443 220Q621 226 719 213L1120 174','200 -30L223 145 244 275 269 417 270 600','442 -30L454 141Q454 183 469 220L494 311 547 376 552 546','767 -20L792 210 808 296 833 381 858 580','-40 413L275 412 490 398Q540 394 548 413Q560 437 612 422L832 379Q930 354 1170 350']
 for(let d of roads)s+=stroke(d,'#dae1e8',6)+stroke(d,'#fff',4.7)
 for(let d of major)s+=stroke(d,'#ced8e3',11)+stroke(d,'#fff',9)+stroke(d,'#f5d795',4.4)
 for(let [x,y] of [[88,230],[236,228],[469,221],[792,208],[218,80],[450,83],[780,68],[546,408],[831,380]]){
  let d=(x-20)+' '+y+'c39 0 22 -32 7 -17s-1 18 27 18c-39 0 -22 32 -7 17s1 -18 -27 -18'
  s+=stroke(d,'#fff',6)+stroke(d,'#f3d796',2.6)
 }
 s+=stroke('265 -50L328 221Q363 310 477 387L533 416Q548 439 546 630','#c8d2df',3)+stroke('265 -50L328 221Q363 310 477 387L533 416Q548 439 546 630','#fff',1.6,'5 5')
 for(let [x,y,t,r=0,large=0] of [[54,140,'万泉河路',78],[165,63,'北京大学'],[335,80,'北四环西路'],[684,74,'北四环中路',-6],[265,136,'中关村'],[342,200,'海 淀 区',0,1],[271,165,'知春路'],[573,163,'知春路'],[589,222,'北三环中路'],[191,228,'北三环西路'],[91,321,'西三环北路',90],[367,310,'学院南路',5],[556,280,'北京邮电大学'],[297,326,'魏公村'],[461,188,'西土城路',75],[466,254,'蓟门桥'],[660,267,'北京师范大学'],[723,190,'北太平庄'],[806,153,'京藏高速',77],[836,425,'德胜门'],[941,308,'安定门'],[625,385,'积水潭'],[476,423,'西直门'],[338,388,'北京动物园'],[172,430,'紫竹院公园'],[227,375,'中关村南大街',79],[389,407,'西直门外大街',-4],[688,302,'新街口外大街',85],[918,244,'北土城'],[913,461,'西 城 区',0,1],[542,51,'北京航空航天大学'],[166,275,'人民大学'],[619,132,'学院路'],[46,185,'苏州桥'],[783,329,'德胜门外大街',78]]){
  s+='<text transform="translate('+x+' '+y+') rotate('+r+')" fill="'+(large?'#647593':'#62728b')+'" font-weight="'+(large?600:500)+'" font-size="'+(large?20:13)+'" text-anchor="middle" dominant-baseline="central" stroke="#fff" paint-order="stroke" stroke-width="3">'+t+'</text>'
 }
 return mapBase='<svg width="100%" height="100%" viewBox="0 0 1000 500" preserveAspectRatio="none" style="overflow:visible">'+s+'</svg>'
}
let extent=null
function coords(o){
 if(extent)return [500+(o.lng-extent.x)*extent.k*extent.cos,250-(o.lat-extent.y)*extent.k]
 return [(o.lng-116.35)/.000136+500,250-(o.lat-39.966)/.000108]}
function markers(){
 const box=document.querySelector('#pins');if(!box)return
 const devices=data.vehicles.filter(d=>d.online&&d.lng!=null)
 const events=data.events.filter(e=>e.status==='待复核'&&e.lng!=null)
 extent=null
 if(zone==='live'){
  const all=[...devices,...events],lons=all.map(o=>o.lng),lats=all.map(o=>o.lat)
  let label='暂无定位 · 等待设备心跳或带坐标的预警'
  if(all.length){
   let x=(Math.min(...lons)+Math.max(...lons))/2,y=(Math.min(...lats)+Math.max(...lats))/2
   let cos=Math.max(.01,Math.cos(y*Math.PI/180))
   let k=Math.min(320000,480/((Math.max(...lons)-Math.min(...lons))*cos),310/(Math.max(...lats)-Math.min(...lats)))
   extent={x,y,k,cos}
   label='相对位置 · 北向上 · 中心 '+x.toFixed(5)+', '+y.toFixed(5)
  }
  document.querySelector('.credit').textContent=label
 }
 let used=new Set(),pins=[]
 for(let item of [...events,...devices]){
  let warn=!!item.kind
  if(mode==='预警'&&!warn||mode==='车辆'&&warn)continue
  let [x,y]=coords(item),key=x.toFixed(2)+'_'+y.toFixed(2)
  if(used.has(key))continue
  used.add(key)
  let cls=warn?(item.kind==='逆向行驶'||item.kind==='压线行驶'?'red':'orange'):'blue'
  let p=100*((x-500)*mapZoom+mapX+500)/1000,q=100*((y-250)*mapZoom+mapY+250)/500
  pins.push('<button aria-label="'+esc(item.kind||item.id)+'" title="'+esc((item.kind||item.id)+' · '+item.location)+'" class="pin '+cls+'" style="left:'+p+'%;top:'+q+'%" data-'+(warn?'event':'vehicle')+'="'+esc(item.id)+'">'+icon(warn?'alert':'car',17)+'</button>')
 }
 box.innerHTML=pins.join('')
 document.querySelector('#terrain').style.transform='translate('+mapX/10+'%,'+mapY/5+'%) scale('+mapZoom+')'
}
function installMap(){
 let el=document.querySelector('#map')
 if(zone==='demo')el.querySelector('#terrain').innerHTML=basemap()
 else el.classList.add('gridmap')
 let drag
 el.onpointerdown=e=>{if(e.target.closest('button'))return;drag=[e.clientX,e.clientY,mapX,mapY];el.setPointerCapture(e.pointerId)}
 el.onpointermove=e=>{if(!drag)return;mapX=drag[2]+1000*(e.clientX-drag[0])/el.querySelector('#pins').clientWidth;mapY=drag[3]+500*(e.clientY-drag[1])/el.clientHeight;markers()}
 el.onpointerup=el.onpointercancel=()=>drag=null
 el.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>{
  let k=+b.dataset.zoom
  if(!k){mapX=mapY=0;mapZoom=1}
  else{let z=Math.max(.8,Math.min(4,mapZoom*(k>0?1.3:1/1.3)));mapX*=z/mapZoom;mapY*=z/mapZoom;mapZoom=z}
  markers()
 })
 markers()
}
