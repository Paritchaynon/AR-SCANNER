import { useEffect, useState } from 'react';
import audit from '../config/yoloAudit.json';
import { targetsConfig, scanTargets } from '../config/targetsConfig';
import { REQUIRED, THRESHOLD } from '../yolo';
import './YoloAudit.css';

const samples=import.meta.glob('../assets/yolo-audit/*.jpg',{eager:true,import:'default'});
const sum = field=>audit.rows.reduce((n,r)=>n+r[field],0);
const targetFor=id=>targetsConfig.find(t=>t.id===id);
const name=id=>targetFor(id)?.data.name || id;
const short=id=>name(id)?.split(' (')[0];
const pct=n=>Math.floor(n*1000)/10+'%';

export function ScanReadings({ frame }) {
  const [scores,setScores]=useState([]);
  const [mind,setMind]=useState(null);
  const [conflict,setConflict]=useState('');
  const [last,setLast]=useState([]);
  useEffect(()=>{
    function receive(e){
      if(e.origin!==location.origin || e.source!==frame.current?.contentWindow || e.data?.scanner!=='khamlanna')return;
      const {type,detail}=e.data;
      if(type==='scores')setScores(detail);
      if(type==='mind'){setMind(detail);setConflict('');}
      if(type==='lost'){setMind(current=>current?.index===detail?null:current);setConflict('');}
      if(type==='conflict')setConflict(detail);
      if(type==='opened')setLast(items=>[detail,...items].slice(0,5));
    }
    window.addEventListener('message',receive);
    return ()=>window.removeEventListener('message',receive);
  },[frame]);
  return <div className="scan-readings">
    <b>เปิดล่าสุด · {last[0] || 'ยังไม่มี'}</b>
    <small>MindAR ตอนนี้ · {mind ? name(mind.id)+' #'+mind.index+(mind.conflict?' · ภาพซ้ำ งดเปิด':'') : 'ยังไม่พบ'}</small>
    {!conflict && mind && scores[0]?.score>=THRESHOLD && mind.id!==scores[0].id &&
      <small style={{color:'#ffd071'}}>ผลต่างกัน · MindAR พบ {short(mind.id)} แต่ YOLO ทาย {short(scores[0].id)}</small>}
    {conflict && <small style={{color:'#ffd071'}}>{conflict}</small>}
    <small>คะแนนดิบ YOLO 3 อันดับ · ยังไม่ใช่ผลยืนยัน</small>
    {scores.map(({id,score})=><div key={id}><span>{short(id)}</span><meter min="0" max="1" value={score}/><span>{pct(score)}</span></div>)}
    {last.length>1 && <details><summary>ประวัติการเปิด</summary>{last.map((v,i)=><p key={i}>{v}</p>)}</details>}
  </div>;
}

export default function YoloAudit({ id }) {
  const [view,select]=useState(id);
  const [checks,setChecks]=useState({});
  async function verifyFile(record) {
    const target=targetFor(record.id);
    const update=value=>setChecks(old=>({...old,[record.id]:value}));
    update('กำลังตรวจไฟล์…');
    try {
      if(!crypto.subtle) return update('ตรวจได้ผ่าน HTTPS หรือ localhost');
      const response=await fetch(target.data.model,{cache:'no-store'});
      if(!response.ok)throw Error();
      const hash=await crypto.subtle.digest('SHA-256',await response.arrayBuffer());
      const value=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
      update(value===record.sha256?'ยืนยันแล้ว · เนื้อหาไฟล์ตรงกัน':'คำเตือน · เนื้อหาไฟล์ไม่ตรงกับที่เทรน');
    } catch { update('ตรวจไฟล์ไม่สำเร็จ'); }
  }
  const row=audit.rows.find(r=>r.id===view);
  if(!row)return <p>ไม่มีข้อมูลการเทรน</p>;
  const linked=targetFor(view)?.data.modelFile===row.model;
  return <details className="yolo-audit" open>
    <summary>ตรวจข้อมูล YOLO · {audit.rows.length} ตัว</summary>
    <p>โมเดล {audit.sha256.slice(0,12)} · เปิดเมื่อคะแนน ≥ {pct(THRESHOLD)} ครบ {REQUIRED} ครั้ง · พลาดได้ 1 รอบติดกัน</p>
    <p>ภาพเรนเดอร์ผ่านเกณฑ์ {sum('hits')} / {audit.rows.length*20} · ภาพทั่วไปผ่านผิด {audit.falseHits} / {audit.negativeCount}</p>
    <p>ภาพทดสอบแยกจากภาพเทรน ตัวเลขคือจำนวนภาพที่ผ่านเกณฑ์และกรอบตรง จาก 20 ภาพต่อตัว</p>
    <div className="audit-table"><table>
      <thead><tr><th>คลาส / ตัวละคร</th><th>นิ่ง</th><th>ขยับ</th><th>เดิม → ใหม่</th><th>MindAR¹</th></tr></thead>
      <tbody>{audit.rows.map(r=><tr key={r.id} className={view===r.id?'audit-selected':''}>
        <td><button type="button" onClick={()=>select(r.id)}>{r.index} · {short(r.id)} {targetFor(r.id)?.data.modelFile!==r.model?'⚠':''}</button></td>
        <td>{r.still}</td><td>{r.moving}</td><td>{r.previous} → {r.hits}</td><td>{scanTargets.filter(t=>t.id===r.id).length}</td>
      </tr>)}</tbody>
    </table></div>
    <small>¹ จำนวนภาพเป้าหมาย MindAR แยกจากชุดเทรน YOLO</small>
    <h3>{name(view)} · {view}</h3>
    <strong style={{color:linked?'#83ebcb':'#ffab92'}}>{linked?'พาธ GLB ตรงกับชุดเทรน':'ไฟล์เปลี่ยนแล้ว · งดเปิดด้วย YOLO จนกว่าจะเทรนใหม่'}</strong>
    {scanTargets.some(t=>t.id===view && t.conflict) && <p>พบภาพ MindAR ซ้ำกับตัวละครอื่น งดเปิดจากภาพซ้ำ {scanTargets.filter(t=>t.id===view && t.conflict).length} ภาพ</p>}
    <p className="audit-hash">SHA-256 · {row.sha256}</p>
    <button type="button" onClick={()=>verifyFile(row)}>ตรวจไฟล์ GLB ปัจจุบัน</button>
    <small role="status">{checks[view]}</small>
    <p>ภาพจาก GLB {row.still+row.moving} ภาพ · ภาพขาวดำเสริม {row.extra || 0} ภาพ{row.dim ? ' · ฉากแสงน้อยเพิ่ม '+row.dim+' ภาพ' : ''}</p>
    {row.vinylPhotos && <p>ปรับการตรวจบินคำระยะไกลจากภาพป้ายไวนิล {row.vinylPhotos} ภาพ สร้างตัวอย่างฝึก {row.vinylSamples} ภาพ</p>}
    {row.saPhotos && <p>ปรับการตรวจสาคำจากป้ายไวนิล {row.saPhotos} ภาพ สร้างตัวอย่างฝึก {row.saSamples} ภาพ</p>}
    {row.signPhotos && <p>ปรับการตรวจรวงคำจากป้ายไวนิล {row.signPhotos} ภาพ สร้างตัวอย่างฝึก {row.signSamples} ภาพ</p>}
    {row.ledPhotos && <p>ปรับการแยกรวงคำกับ Botan จากภาพจอ LED {row.ledPhotos} ภาพ สร้างตัวอย่างฝึก {row.ledSamples} ภาพ</p>}
    {row.figurePhotos && <p>ปรับ YOLO ด้วยภาพฟิกเกอร์จริง {row.figurePhotos} มุม สร้างตัวอย่างฝึก {row.figureSamples} ภาพ</p>}
    {row.portrait && <p>จำลองกล้องแนวตั้ง · ทายถูก {row.oldPortrait.hits} → {row.portrait.hits} จาก 20 ภาพ
      <br/>ทายผิดเป็นรวงคำ {row.oldPortrait.wrong.filter(i=>i===1).length} → {row.portrait.wrong.filter(i=>i===1).length} ภาพ</p>}
    <p>หมุนรอบตัว · มุมก้มเงย {row.minPitch}° ถึง {row.maxPitch}°</p>
    <p>ผ่าน {row.hits} · ต่ำกว่าเกณฑ์ {row.misses} · ผิดตัวหรือกรอบคลาด {row.wrong.length}</p>
    {row.wrong.length>0 && <p>ผลทายของภาพที่ผิดหรือกรอบคลาด · {row.wrong.map(i=>short(audit.rows[i].id)).join(' · ')}</p>}
    <p>{row.moving ? Object.entries(row.clips).map(([clip,n])=>clip+' × '+n).join(' · ') : 'GLB ไม่มีคลิปแอนิเมชัน ใช้ภาพนิ่งหลายมุมทั้งหมด'}</p>
    <div className="audit-pics">{row.examples.map(e=><figure key={e.n}>
      <img loading="lazy" src={samples['../assets/yolo-audit/'+row.index+'_'+e.n+'.jpg']} alt={name(view)+' '+e.yaw+'°'}/>
      <figcaption>{e.clip?e.clip+' '+e.time+'s':'ท่านิ่ง'}<br/>{e.yaw}° / {e.pitch}°</figcaption>
    </figure>)}</div>
    <small>ภาพเทรนจริง · มุมหมุน / มุมก้มเงย</small>
  </details>;
}
