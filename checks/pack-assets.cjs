// Package the original generated artwork as a web banner and a single transparent sprite sheet.
const sharp = require('sharp')
const source = process.argv[2], out = process.argv[3]
async function pack() {
  const {width,height}=await sharp(source).metadata()
  if(width!==1536||height!==1024) throw new Error('Expected the original 1536 by 1024 atlas')
  await sharp(source).extract({left:0,top:0,width,height:286}).webp({quality:94}).toFile(out+'/village.webp')
  const tiles=[]
  for(let y=0;y<3;y++)for(let x=0;x<5;x++) {
    const left=[42,340,639,925,1215][x],top=[314,535,778][y]
    const size={width:270,height:220,channels:4}
    const raw=await sharp(source).extract({left,top,width:size.width,height:size.height}).ensureAlpha().raw().toBuffer()
    for(let p=0;p<raw.length;p+=4){
      const excess = raw[p+1]-Math.max(raw[p],raw[p+2])
      if(excess>34) {
        raw[p+3]=Math.max(0,255-Math.round((excess-34)*2.6))
        raw[p+1]=Math.min(raw[p+1],Math.max(raw[p],raw[p+2]))
      }
    }
    const tile=await sharp(raw,{raw:size}).trim({threshold:10}).resize(120,120,{fit:'contain',background:'#00000000'}).png().toBuffer()
    tiles.push({input:tile,left:120*x,top:120*y})
  }
  await sharp({create:{width:600,height:360,channels:4,background:'#00000000'}}).composite(tiles).webp({quality:94,alphaQuality:100}).toFile(out+'/villagers.webp')
}
pack()
