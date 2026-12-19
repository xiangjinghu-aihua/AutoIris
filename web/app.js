const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const paths={
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 car:'M4 10l1.8-5a1.7 1.7 0 0 1 1.6-1h9.2a1.7 1.7 0 0 1 1.6 1l1.8 5M3 17v2a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1m12 0v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-2M3 10h18l1 3v5H2v-5z M6 14h2m8 0h2M2 9l2 1m16 0 2-1',
 files:'M5 3h10l4 4v14H5z M14 3v5h5M9 12h6m-6 4h6',
 book:'M12 6Q8 2 2 4v15q6-2 10 2 4-4 10-2V4q-6-2-10 2v15',
 chart:'M4 20V10h3v10zM11 20V4h3v16zM18 20v-7h3v7z',
 bell:'M9 19q3 5 6 0 M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM12 3V1',
 down:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6',arrow:'M4 12h16m-7-7 7 7-7 7',
 user:'M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21q0-7 8-7t8 7',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 upload:'M12 16V3M6 9l6-6 6 6M4 14v6h16v-6',
 download:'M12 3v13m-6-6 6 6 6-6M4 16v5h16v-5',
 x:'M6 6l12 12M18 6L6 18',video:'M3 5h13v14H3zM16 10l6-4v12l-6-4',
 alert:'M10.3 4.3a2 2 0 0 1 3.4 0l8.1 13.9A1.9 1.9 0 0 1 20 21H4a1.9 1.9 0 0 1-1.8-2.8zM12 9v4m0 3v.35',
 clock:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 7v5l4 2',
 check:'M9 11l3 3 4-5M4 5l8-3 8 3v7q0 6-8 10-8-4-8-10z',
 pin:'M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0M9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
 target:'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 1v5m0 12v5M1 12h5m12 0h5M11 12h2',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',search:'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0M15 15l6 6',
 expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',pulse:'M2 12h5l3-8 4 16 3-8h5'
}
function icon(name,size=18){return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'}
const esc=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const tabs={home:['平台总览','grid'],events:['线索中心','files'],cars:['车辆管理','car'],stats:['数据统计','chart'],rules:['交规库','book']}
let tab='home',data,zone=localStorage.zone==='live'?'live':'demo',timer,page=1,unreadOnly=false
let api=()=>'/api/'+zone+'/', pic=(e,t='preview')=>api()+'media/'+e.id+'/'+t
let pending=()=>data.events.filter(e=>e.status==='待复核'), unread=()=>pending().filter(e=>!e.seen)
const tag=s=>'<span class="tag '+({'已采纳':'green','待复核':'orange','待分析':'blue','在线':'green'}[s]||'gray')+'">'+esc(s)+'</span>'
const empty=t=>'<div class="empty">'+icon('layers',28)+t+'</div>'
const fmt=id=>'CT'+String(id).padStart(6,'0')
const score=e=>e.score==null?'—':(e.score*100).toFixed(1)+'%'
const size=b=>b<1048576?Math.ceil(b/1024)+' KB':(b/1048576).toFixed(2)+' MB'
const options=a=>a.map(t=>'<option>'+esc(t)+'</option>').join('')
const kindList=()=>[...new Set([...data.rules.map(r=>r.kind),...data.events.map(e=>e.kind)])]
function toast(s){if(dialog.open)dialog.append($('#toast'));else document.body.append($('#toast'));clearTimeout(timer);$('#toast').textContent=s;$('#toast').className='show';timer=setTimeout(()=>$('#toast').className='',3500)}
async function request(path,body){
 const res=await fetch(api()+path,body?{method:'POST',headers:body instanceof FormData?{}:{'Content-Type':'application/json'},body:body instanceof FormData?body:JSON.stringify(body)}:{})
 let d=await res.json().catch(()=>({error:'服务暂不可用'}))
 if(!res.ok)throw Error(d.error||'操作失败')
 return d
}
const dialog=$('dialog')
function modal(title,html,wide=false){
 $('.dialoghead h2').textContent=title
 dialog.className=wide?'wide':''
 $('#body').innerHTML=html
 dialog.showModal()
 dialog.scrollTop=0
}
dialog.onclose=()=>{document.body.append($('#toast'));$('#body').innerHTML=''}
$('#close').onclick=()=>dialog.close()
function counts(list){
 let accepted=list.filter(e=>e.status==='已采纳').length,done=accepted+list.filter(e=>e.status==='已排除').length
 return {accepted,done,rate:done?+(100*accepted/done).toFixed(1):0}
}
function week(){
 return Array.from({length:7},(_,i)=>{
 let d=new Date(data.time.slice(0,10)+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-6+i)
 let day=d.toISOString().slice(0,10),list=data.events.filter(e=>e.received.startsWith(day))
 return {day:day.slice(5),list,...counts(list)}
 })
}
function spark(a){
 let hi=Math.max(...a),lo=Math.min(...a),y=a.map(n=>29-23*(n-lo)/(hi-lo||1)),dx=100/(a.length-1)
 let d='M0 '+y[0]
 for(let i=1;i<a.length;i++)d+=' C'+(i-.6)*dx+' '+y[i-1]+' '+(i-.4)*dx+' '+y[i]+' '+i*dx+' '+y[i]
 let id='g'+Math.floor(Math.random()*1e7)
 return '<svg class="spark" viewBox="0 0 100 38"><defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path d="'+d+' L100 38H0Z" fill="url(#'+id+')"/><path d="'+d+'" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/></svg>'
}
function metrics(){
 const days=week(),c=counts(data.events)
 return [
 ['car','blue','在线车辆',data.vehicles.filter(v=>v.online).length,'/ '+data.vehicles.length,'cars',days.map(d=>new Set(d.list.map(e=>e.device)).size),'近七日上报车辆数'],
 ['video','purple','今日上报',days[6].list.length,'条','today',days.map(d=>d.list.length),'近七日每日上报量'],
 ['clock','orange','待复核线索',pending().length,'条','pending',days.map(d=>d.list.filter(e=>e.status==='待复核').length),'近七日各日上报中仍待复核的数量'],
 ['check','green','复核采纳率',c.done?c.rate:'—','%','stats',days.map(d=>d.rate),'按上报日分组的近七日采纳率']
 ].map(([i,col,t,n,u,link,a,h])=>'<button data-go="'+link+'" class="metric panel '+col+'"><span class="symbol">'+icon(i,24)+'</span><span>'+t+'<strong>'+n+'<small>'+u+'</small></strong></span><span title="'+h+'">'+spark(a)+'</span></button>').join('')
}
function alerts(list=pending().slice(0,4)){
 return list.map(e=>'<button class="alertrow" data-event="'+e.id+'"><img alt="影像预览" src="'+pic(e)+'"><span><b><em class="'+(['逆向行驶','压线行驶'].includes(e.kind)?'red':'orange')+'"></em>'+esc(e.kind)+'</b><small>'+icon('pin',14)+esc(e.location)+'</small></span><time>'+e.received.slice(11,16)+'</time></button>').join('')||empty('暂无待复核预警')
}
function more(go='events'){return '<button class="link" data-go="'+go+'">查看全部 '+icon('right',14)+'</button>'}
function home(){
 $('#view').innerHTML=`<div class="metrics">${metrics()}</div>
 <div class="split"><div class="panel geo"><div class="title"><h2>车辆分布</h2><div class="switch">${['全部','车辆','预警'].map(t=>'<button class="'+(t===mode?'on':'')+'" data-map="'+t+'">'+t+'</button>').join('')}</div><button id="full" title="展开地图">${icon('expand')}</button></div>
 <div id="map"><div id="terrain"></div><div id="pins"></div>
 <div class="legend"><em class="blue"></em>在线车辆<em class="orange"></em>预警线索<em class="red"></em>重点关注</div>
 <div class="zoom">${[['plus',1,'放大'],['minus',-1,'缩小'],['target',0,'复位']].map(([i,k,t])=>'<button data-zoom="'+k+'" title="'+t+'">'+icon(i)+'</button>').join('')}</div><small class="credit">北京 · 离线示意图</small></div></div>
 <div class="panel live"><div class="title"><h2>实时预警</h2><span class="badge">${pending().length}</span>${more('pending')}</div><div id="alerts">${alerts()}</div></div></div>
 <div class="panel"><div class="title"><h2>最新线索</h2>${more()}</div><div id="recent">${table(data.events.slice(0,5))}</div></div>`
 installMap()
 $$('[data-map]').forEach(b=>b.onclick=()=>{mode=b.dataset.map;$$('[data-map]').forEach(n=>n.classList.toggle('on',n===b));markers()})
 $('#full').onclick=()=>$('.geo').classList.toggle('full')
}
function table(list){
 return '<div class="scroll"><table><thead><tr>'+['线索编号','采集终端','线索类型','发生地点','采集时间','置信度','复核状态','操作'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+list.map(e=>`<tr data-event="${e.id}"><td>${fmt(e.id)}</td><td>${esc(e.device)}</td><td><b>${esc(e.kind)}</b></td><td>${esc(e.location)}</td><td>${e.captured}</td><td>${score(e)}</td><td>${tag(e.status)}</td><td><button class="link">${e.status==='待复核'?'复核':'详情'} ${icon('right',13)}</button></td></tr>`).join('')+'</tbody></table></div>'+(list.length?'':empty('暂无匹配线索'))
}
function filter(){
 const q=$('#query').value.toLowerCase().trim()
 return data.events.filter(e=>(!unreadOnly||!e.seen&&e.status==='待复核')&&(!$('#kind').value||e.kind===$('#kind').value)&&(!$('#status').value||e.status===$('#status').value)&&e.received.startsWith($('#day').value)&&[fmt(e.id),e.location,e.device,e.kind].join(' ').toLowerCase().includes(q))
}
function refreshTable(){
 let l=filter(),n=Math.max(1,Math.ceil(l.length/12));page=Math.min(page,n)
 $('#results').innerHTML=table(l.slice(12*page-12,12*page))+`<div class="pager">共 ${l.length} 条 <button class="outline" ${page===1?'disabled':''}>上一页</button> ${page} / ${n} <button class="outline" ${page===n?'disabled':''}>下一页</button></div>`
 $$('.pager button').forEach((b,i)=>b.onclick=()=>{page+=i?1:-1;refreshTable();window.scrollTo(0,0)})
}
function search(label){return '<label class="search">'+icon('search')+'<input id="query" placeholder="'+label+'"></label>'}
function events(){
 page=1;unreadOnly=false
 $('#view').innerHTML=`<div class="panel"><div class="filters">${search('编号、终端或地点')}<select id="kind"><option value="">全部类型</option>${options(kindList())}</select><select id="status"><option value="">全部状态</option>${options(['待分析','待复核','已采纳','已排除'])}</select><input type="date" id="day" aria-label="上报日期" title="上报日期"><button class="link" id="reset">重置</button><button class="outline end" id="csv">${icon('download')}导出 CSV</button></div><div id="results"></div></div>`
 $$('.filters input,.filters select').forEach(b=>b.oninput=()=>{page=1;refreshTable()})
 $('#reset').onclick=events
 $('#csv').onclick=()=>{
 let rows=[['线索编号','终端','类型','地点','采集时间','上报时间','来源','置信度','复核状态'],...filter().map(e=>[fmt(e.id),e.device,e.kind,e.location,e.captured,e.received,e.source,score(e),e.status])]
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(s=>'"'+String(s).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='车瞳-'+zone+'-'+data.time.slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 refreshTable()
}
function cars(){
 $('#view').innerHTML=`<div class="panel"><div class="filters">${search('终端编号或车辆代号')}<select id="online">${options(['全部车辆','在线','离线'])}</select><button class="primary end" id="addcar">${icon('plus')}登记车辆</button></div><div id="fleet"></div></div>`
 function redraw(){
 let q=$('#query').value.toLowerCase(),o=$('#online').selectedIndex
 $('#fleet').innerHTML='<div class="scroll"><table><thead><tr>'+['终端编号','车辆代号','连接状态','最近位置','最近车速','最近心跳','累计上报','操作'].map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+data.vehicles.filter(v=>(v.id+v.alias).toLowerCase().includes(q)&&(!o||v.online===(o===1))).map(v=>`<tr data-vehicle="${v.id}"><td>${v.id}</td><td>${esc(v.alias)}</td><td>${tag(v.online?'在线':'离线')}</td><td>${esc(v.location||'—')}</td><td>${v.at?v.speed+' km/h':'—'}</td><td>${v.at||'—'}</td><td>${data.events.filter(e=>e.device===v.id).length} 条</td><td><button class="link">详情</button></td></tr>`).join('')+'</tbody></table></div><p class="hint">实际接入时，超过 120 秒未收到心跳即显示离线。演示终端使用预设状态。</p>'
 }
 $('#query').oninput=$('#online').onchange=redraw;redraw()
 $('#addcar').onclick=()=>vehicleForm()
}
function stats(){
 let days=week(),hi=Math.max(1,...days.map(d=>d.list.length)),c=counts(data.events),types=Object.create(null)
 data.events.forEach(e=>types[e.kind]=(Object.hasOwn(types,e.kind)?types[e.kind]:0)+1)
 $('#view').innerHTML=`<div class="metrics">${metrics()}</div><div class="split"><div class="panel"><div class="title"><h2>近七日上报趋势</h2><small class="end">单位 · 条</small></div><div class="bars">${days.map(d=>'<div><b>'+d.list.length+'</b><i style="height:'+Math.round(205*d.list.length/hi)+'px"></i>'+d.day+'</div>').join('')}</div></div><div class="panel"><div class="title"><h2>线索类型分布</h2></div><div class="dist">${Object.entries(types).sort((a,b)=>b[1]-a[1]).map(([t,n])=>'<div>'+esc(t)+'<b>'+n+' 条</b><progress value="'+n+'" max="'+data.events.length+'"></progress></div>').join('')||empty('暂无数据')}</div></div></div><div class="panel"><div class="title"><h2>复核与存储</h2></div><p class="hint">累计上报 ${data.events.length} 条 · 已复核 ${c.done} 条 · 采纳 ${c.accepted} 条 · 排除 ${c.done-c.accepted} 条 · 平均影像大小 ${size(data.events.reduce((a,e)=>a+e.bytes,0)/Math.max(data.events.length,1))}</p><p class="hint">采纳率 = 已采纳 ÷ 已复核。人工复核结果不能直接用于推算模型检出率。</p></div>`
}
function rules(){
 $('#view').innerHTML='<div class="panel"><div class="title"><h2>复核参考库</h2><button class="primary end" id="newrule">'+icon('plus')+'新增条目</button></div><p class="hint">默认条目仅为项目提示。请核对正式文件后补充条文、出处与版本。</p><div class="rules">'+data.rules.map(r=>'<article><h3>'+esc(r.kind)+'<button class="link" data-rule="'+r.id+'">编辑</button></h3><p>'+esc(r.content)+'</p><small>'+esc(r.reference)+'</small></article>').join('')+'</div></div>'
 $('#newrule').onclick=()=>ruleForm()
 $$('[data-rule]').forEach(b=>b.onclick=()=>ruleForm(data.rules.find(r=>r.id==b.dataset.rule)))
}

const field=(label,name,value='',extra='',type='text')=>'<label>'+label+'<input type="'+type+'" name="'+name+'" value="'+esc(value)+'" '+extra+'></label>'
const area=(label,name,value='',len=500)=>'<label>'+label+'<textarea required maxlength="'+len+'" name="'+name+'" rows="3">'+esc(value)+'</textarea></label>'
function form(title,markup,button,fn){
 modal(title,'<form>'+markup+'<span class="err"></span><button class="primary">'+button+'</button></form>')
 submit(fn)
}
function submit(fn){
 $('form').onsubmit=async e=>{
  e.preventDefault()
  const f=e.target,b=e.submitter||f.querySelector('button'),err=f.querySelector('.err'),d=new FormData(f)
  b.disabled=true;err.textContent=''
  try{
    let result=await fn(Object.fromEntries(d),d,b.value)
    dialog.close();await load(true)
    toast(result||'已保存')
  }catch(ex){err.textContent=ex.message;b.disabled=false}
 }
}
function vehicleForm(v){
 form(v?'修改车辆代号':'登记采集车辆',field('终端编号','device',v?.id,v?'readonly':'required placeholder="例如 CAM-01" maxlength="32"')+field('车辆代号','alias',v?.alias,'required placeholder="请使用脱敏代号" maxlength="36"'),'保存车辆',async d=>{
 if(!v&&data.vehicles.some(o=>o.id===d.device.trim().toUpperCase()))throw Error('该终端已登记')
 await request('vehicles',d)
 })
}
async function vehicle(id){
 const v=data.vehicles.find(o=>o.id===id),list=await request('track/'+id)
 modal(id+' · '+v.alias,`<div class="row">${tag(v.online?'在线':'离线')}<button id="editcar" class="link">编辑代号</button><button class="link end" id="related">关联线索 ${icon('right',14)}</button></div><h3>最近位置记录</h3>${list.map(p=>'<article><b>'+esc(p.location)+'</b><small class="right">'+p.speed+' km/h</small><p>'+p.at+' · '+p.lng+', '+p.lat+'</p></article>').join('')||empty('等待终端发送心跳')}`)
 $('#editcar').onclick=()=>vehicleForm(v)
 $('#related').onclick=()=>{dialog.close();go('events');$('#query').value=v.id;refreshTable()}
}
function ruleForm(r){
 form(r?'编辑条目':'新增条目',field('线索类型','kind',r?.kind,r?'readonly':'required maxlength="36"')+area('复核要点或条文','content',r?.content,2000)+field('出处与版本','reference',r?.reference,'required maxlength="300"'),'保存条目',async d=>{
 if(!r&&data.rules.some(o=>o.kind===d.kind.trim()))throw Error('类型已存在，请编辑原条目')
 await request('rules',d)
 })
}
function upload(){
 if(!data.vehicles.length){vehicleForm();toast('请先登记一辆采集车，再上报影像');return}
 form('上报影像 · '+$('#zone').selectedOptions[0].text,`<label class="drop">${icon('upload',26)}选择视频或照片<input required type="file" name="file" accept=".mp4,.webm,.png,.jpg,.jpeg"><small>MP4 / WebM / JPG / PNG，最大 100 MB。请先脱敏。</small></label>
 <div class="pair"><label>采集终端<select required name="device">${data.vehicles.map(v=>'<option value="'+v.id+'">'+v.id+' · '+esc(v.alias)+'</option>').join('')}</select></label><label>线索类型<select name="kind"><option value="">等待模型分析</option>${options(kindList().filter(k=>k!=='未分类'))}</select></label></div>
 ${field('采集时间（北京时间）','captured',data.time.replace(' ','T'),'required step="1"','datetime-local')}
 ${field('发生地点','location','','required maxlength="96" placeholder="路名或路口"')}
 <div class="pair">${field('经度（可选）','lng','','step="any"','number')}${field('纬度（可选）','lat','','step="any"','number')}</div>
 ${field('补充说明（可选）','note','','maxlength="500"')}`,'提交上报',async (d,fd)=>{
 if(d.file.size>104857600)throw Error('文件超过 100 MB')
 $('form button').textContent='正在上传和解析…'
 try{const r=await request('upload',fd);return fmt(r.id)+' 上报成功 · '+r.status}
 finally{if($('form button'))$('form button').textContent='提交上报'}
 })
}
async function detail(id){
 const e=data.events.find(o=>o.id==id),info=await request('events/'+id),r=data.rules.find(o=>o.kind===e.kind)
 const wait=e.status==='待分析',review=e.status==='待复核'
 let src=pic(e,'original')
 modal(fmt(id)+' · '+e.kind,`<div class="details"><div>
 <div class="player">${e.seconds?'<video controls playsinline preload="metadata" poster="'+pic(e)+'" src="'+src+'"></video>':'<img src="'+src+'" alt="原始影像">'}</div>
 <div class="row meta">${e.width} × ${e.height}　${size(e.bytes)}　${e.seconds?e.seconds+' 秒':'照片'}<a class="link end" download href="${src}">下载原片</a></div>
 ${e.offset_s!=null&&e.seconds?'<button id="jump" class="link">跳至标记帧 · '+e.offset_s+' s '+icon('right',14)+'</button>':''}
 <dl>${[['发生地点',e.location],['采集时间',e.captured],['采集终端',e.device],['线索来源',e.source+' '+(e.model||'')],['置信度',score(e)],['定位',e.lng==null?'未提供':e.lng+', '+e.lat],['说明',e.notes||'—']].map(([a,b])=>'<dt>'+a+'</dt><dd>'+esc(b)+'</dd>').join('')}</dl>
 <details><summary>原片 SHA-256</summary><code>${info.media.digest}</code></details></div><div>
 <div class="row"><h3>人工复核</h3>${tag(e.status)}</div>
 <p class="guide">${esc(r?.content||'请结合原片判断是否保留此线索。')}<small>${esc(r?.reference||'采纳仅表示留作线索。')}</small></p>
 <form>${wait?'<label>人工指定类型<select name="kind">'+options(data.rules.map(r=>r.kind))+'</select></label>':''}
 ${field('复核人','actor',localStorage.actor||'管理员','required maxlength="32"')}${area(review?'复核意见':'操作原因','note')}
 <span class="err"></span><div class="row">${review?'<button class="outline" value="已排除">排除线索</button><button class="primary" value="已采纳">采纳线索</button>':'<button class="primary" value="待复核">'+(wait?'转人工复核':'重新复核')+'</button>'}</div></form>
 <h3>处理历史</h3>${info.history.reverse().map(h=>'<article><b>'+esc(h.action)+'</b><small class="right">'+h.at+'</small><p>'+esc(h.actor)+' · '+esc(h.note)+'</p></article>').join('')}</div></div>`,true)
 maskTools(e)
 if($('#jump'))$('#jump').onclick=()=>{$('video').currentTime=e.offset_s;$('video').pause()}
 if($('video'))$('video').onerror=()=>toast('浏览器无法播放该编码，请下载原片查看')
 submit(async (d,fd,status)=>{await request('review',{...d,id,status,previous:e.status});localStorage.actor=d.actor;return '线索状态已更新为'+status})
 if(review&&!e.seen){await request('seen',{id});e.seen=1;bell()}
}
function bell(){
 $('#bell').innerHTML=icon('bell',21)+(unread().length?'<em></em>':'')
}
function showBell(){
 let list=unread()
 modal('未读预警 · '+list.length,'<div class="inbox">'+(list.length?alerts(list):empty('暂无未读预警'))+'</div>'+(list.length?'<button class="link" id="read">全部标记已读</button>':''))
 if($('#read'))$('#read').onclick=async()=>{await request('read',{id:data.events[0].id});dialog.close();load(true)}
}
function render(){
 $('h1').textContent=tabs[tab][0]
 $$('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+tab))
 ;({home,events,cars,stats,rules})[tab]()
}
function go(dest){
 tab=['pending','today'].includes(dest)?'events':dest
 if(!Object.hasOwn(tabs,tab))tab='home'
 history.replaceState(null,'','#'+tab)
 render()
 if(dest==='pending'){$('#status').value='待复核';refreshTable()}
 if(dest==='today'){$('#day').value=data.time.slice(0,10);refreshTable()}
 window.scrollTo(0,0)
}
async function load(force=false){
 const z=zone
 try{
 let next=await request('state')
 if(z!==zone)return
 const old=data
 let changed=!old||['events','vehicles','rules'].some(k=>JSON.stringify(next[k])!==JSON.stringify(old[k]))||old.time.slice(0,10)!==next.time.slice(0,10)
 data=next
 $('#sync').innerHTML='<em></em>已同步 '+data.time.slice(-8)
 bell()
 if(force||!old) {
  if(tab==='events'&&$('#results')){let sel=$('#kind'),v=sel.value;sel.innerHTML='<option value="">全部类型</option>'+options(kindList());sel.value=v;refreshTable()}else render()
 }else if(changed){
   if(tab==='events')refreshTable()
   else if(tab==='cars'&&$('#query'))$('#query').oninput()
   else if(tab==='home'){
    $('.metrics').innerHTML=metrics();markers();$('#alerts').innerHTML=alerts();$('.badge').textContent=pending().length;$('#recent').innerHTML=table(data.events.slice(0,5))
   }else render()
   let fresh=unread().filter(e=>!old.events.some(x=>x.id===e.id&&x.status==='待复核'))
   if(fresh.length)toast('收到 '+fresh.length+' 条新预警 · '+fresh[0].kind+' · '+fresh[0].location)
 }
 }catch(ex){$('#sync').textContent='同步失败，正在重试';if(force)toast(ex.message)}
}
$$('[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i,i.dataset.i==='down'?14:17))
$('.avatar').innerHTML=icon('user',19)
$('nav').innerHTML=Object.entries(tabs).map(([key,[t,i]])=>'<a href="#'+key+'">'+icon(i)+t+'</a>').join('')
$('#zone').value=zone
$('#zone').onchange=()=>{zone=localStorage.zone=$('#zone').value;data=null;$('#view').innerHTML='';mapX=mapY=0;mapZoom=1;load(true)}
$('#upload').onclick=()=>{if(data)upload()}
$('#bell').onclick=()=>{if(data)showBell()}
document.addEventListener('click',e=>{
 let t=e.target.closest('[data-go],[data-event],[data-vehicle]')
 if(!t||!data)return
 if(t.dataset.go)go(t.dataset.go)
 if(t.dataset.event)detail(+t.dataset.event).catch(ex=>toast(ex.message))
 if(t.dataset.vehicle)vehicle(t.dataset.vehicle).catch(ex=>toast(ex.message))
})
window.onhashchange=()=>go(location.hash.slice(1))
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.open)$('.geo')?.classList.remove('full')})
if(Object.hasOwn(tabs,location.hash.slice(1)))tab=location.hash.slice(1)
load(true);setInterval(()=>load(),5000)

function maskTools(e){
 const player=$('.player'),media=player.firstElementChild,bar=document.createElement('div')
 bar.className='row redact'
 bar.innerHTML='<button id="mask" class="link">截取当前帧并脱敏</button>'
 player.after(bar)
 $('#mask').onclick=()=>{
  if(e.seconds){if(media.readyState<2){toast('请先播放视频');return}media.pause()}
  else if(!media.naturalWidth)return
  const canvas=document.createElement('canvas')
  canvas.width=e.width;canvas.height=e.height
  const ctx=canvas.getContext('2d'),rects=[]
  media.hidden=true
  if($('#jump'))$('#jump').hidden=true
  player.append(canvas)
  function paint(extra){
   ctx.drawImage(media,0,0,e.width,e.height)
   ctx.fillStyle='black'
   for(const r of extra?[...rects,extra]:rects)ctx.fillRect(...r)
  }
  paint()
  let start
  function point(ev){
   let r=canvas.getBoundingClientRect()
   return [(ev.clientX-r.left)*e.width/r.width,(ev.clientY-r.top)*e.height/r.height]
  }
  function box(ev){
   let [x,y]=point(ev)
   return [...start,x-start[0],y-start[1]]
  }
  canvas.onpointerdown=ev=>{start=point(ev);canvas.setPointerCapture(ev.pointerId)}
  canvas.onpointermove=ev=>{if(start)paint(box(ev))}
  canvas.onpointerup=ev=>{if(!start)return;let r=box(ev);if(Math.abs(r[2])>2&&Math.abs(r[3])>2)rects.push(r);start=null;paint()}
  canvas.onpointercancel=()=>{start=null;paint()}
  bar.innerHTML='<span>拖动画黑框，可多次遮挡</span><button class="link" id="undo">撤销</button><button class="link" id="exitmask">返回</button><button class="link" id="exportmask">导出 PNG</button>'
  $('#undo').onclick=()=>{rects.pop();paint()}
  $('#exitmask').onclick=()=>{media.hidden=false;canvas.remove();bar.remove();if($('#jump'))$('#jump').hidden=false;maskTools(e)}
  $('#exportmask').onclick=()=>{
   if(!rects.length){bar.querySelector('span').textContent='请先拖动遮挡敏感区域';return}
   canvas.toBlob(blob=>{let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fmt(e.id)+'-遮挡截图.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)})
  }
 }
}
