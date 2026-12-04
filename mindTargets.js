import { decode, encode } from '@msgpack/msgpack'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'

export function readImages(bytes) {
  const { v, dataList } = decode(bytes)
  if (v !== 2 || !Array.isArray(dataList) || !dataList.length ||
      !dataList.every(row => row?.targetImage?.width > 0 && row.targetImage.height > 0 &&
        Array.isArray(row.trackingData) && row.trackingData.length &&
        Array.isArray(row.matchingData) && row.matchingData.length))
    throw new Error('ไฟล์นี้ไม่มีข้อมูลภาพสำหรับ MindAR รุ่น 2')
  return dataList
}

export async function storeMind(root, bytes) {
  const count = readImages(bytes).length
  const hash = createHash('sha256').update(bytes).digest('hex')
  const dir = path.join(root,'src/config/mind')
  await mkdir(dir,{recursive:true})
  await writeFile(path.join(dir,hash+'.mind'),bytes)
  return {hash,count}
}

export async function loadImages(root, hash) {
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error('รหัสไฟล์ไม่ถูกต้อง')
  return readImages(await readFile(path.join(root,'src/config/mind',hash+'.mind')))
}

export async function compileTargets(root, mobile = false) {
  const original = await readFile(path.join(root,'public/targets.mind'))
  const images = readImages(original)
  const baseCount = images.length
  const catalog = JSON.parse(await readFile(path.join(root,'src/config/character_database.json'),'utf8'))
  const owners = Object.entries(catalog).sort((a,b) => a[1].index-b[1].index)
  for (const [id] of owners) {
    let record
    try { record = JSON.parse(await readFile(path.join(root,'src/config/edited',id+'.json'),'utf8')) }
    catch (error) { if (error.code === 'ENOENT') continue; throw error }
    for (const source of record.minds || []) {
      const rows = await loadImages(root,source.hash)
      if (rows.length !== source.count) throw new Error('จำนวนภาพในไฟล์ไม่ตรงกับข้อมูลที่บันทึก')
      images.push(...rows)
    }
  }
  if (mobile) {
    // Keep each target and both tracking levels. Sample its recognition pyramid
    // across near and far scales to limit the decoded feature tables in the worker.
    for (const image of images) {
      const levels = image.matchingData
      image.matchingData = levels.filter((_, i) => i % 3 === 0 || i === levels.length - 1)
    }
    return {baseCount, bytes: encode({v:2, dataList:images})}
  }
  return {baseCount, bytes: images.length === baseCount ? original : encode({v:2,dataList:images})}
}

export function mindBundlePlugin() {
  let root
  return {
    name:'scanner-mind-bundle',
    async config(config) {
      root = path.resolve(config.root || '.')
      const base = readImages(await readFile(path.join(root,'public/targets.mind')))
      return {define:{__BASE_MIND_COUNT__:JSON.stringify(base.length)}}
    },
    configureServer(server) {
      for (const mobile of [false, true]) {
        const file = mobile ? 'scanner-mobile.mind' : 'scanner-targets.mind'
        server.middlewares.use(server.config.base+file,async (_req,res) => {
        try {
          const {bytes} = await compileTargets(root, mobile)
          res.writeHead(200,{'Content-Type':'application/octet-stream','Cache-Control':'no-store'})
          res.end(Buffer.from(bytes))
        } catch { res.writeHead(500); res.end('Cannot load scan targets') }
        })
      }
    },
    async generateBundle() {
      for (const mobile of [false, true]) {
        const {bytes} = await compileTargets(root, mobile)
        const fileName = mobile ? 'scanner-mobile.mind' : 'scanner-targets.mind'
        this.emitFile({type:'asset', fileName, source:bytes})
      }
    }
  }
}

