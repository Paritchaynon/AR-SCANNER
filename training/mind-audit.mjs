import {loadImages, readImages} from '../mindTargets.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
const out=process.argv[2]
mkdirSync(out,{recursive:true})
const hashes=new Map(), conflicts=[]
function inspect(i,k,rows,file='base'){
 for(const [n,row] of rows.entries()){
  const {data,width,height}=row.trackingData[0]
  const hash=createHash('sha256').update(data).digest('hex')
  const item={id:'target_'+i,file,n}
  if(hashes.has(hash)&&hashes.get(hash).id!==item.id) conflicts.push([hashes.get(hash),item])
  hashes.set(hash,item)
  writeFileSync(join(out,i+'_'+k+'_'+n+'.pgm'),Buffer.concat([Buffer.from('P5\n'+width+' '+height+'\n255\n'),Buffer.from(data)]))
 }
}
const base=readImages(readFileSync('public/targets.mind'))
console.log('base',base.length)
base.forEach((row,i)=>inspect(i,0,[row]))
for(let i=0;i<11;i++){
 const {minds}=JSON.parse(readFileSync('src/config/edited/target_'+i+'.json'))
 for(const [k,m] of minds.entries())inspect(i,k+1,await loadImages('.',m.hash),m.hash)
}
console.log(hashes.size,conflicts.length)
writeFileSync('src/config/mindConflicts.json',JSON.stringify(conflicts,null,2))
