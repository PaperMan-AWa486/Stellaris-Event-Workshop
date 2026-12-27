// 静态星空，用固定种子绘制。只在工作区尺寸变化后重绘。
function paintSky(){
  const c=$('#stars'),w=c.clientWidth,h=c.clientHeight,d=Math.min(2,window.devicePixelRatio||1)
  if(!w||!h)return
  c.width=w*d;c.height=h*d
  const ctx=c.getContext('2d')
  let seed=15777
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const table=Float32Array.from({length:65536},rnd)
  function noise(x,y){
    let ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy
    a=a*a*(3-2*a);b=b*b*(3-2*b)
    let k=ix+iy*233
    return (table[k&65535]*(1-a)+table[(k+1)&65535]*a)*(1-b)+(table[(k+233)&65535]*(1-a)+table[(k+234)&65535]*a)*b
  }
  const dust=document.createElement('canvas')
  dust.width=Math.min(w,850);dust.height=Math.min(h,980)
  const dc=dust.getContext('2d'),buf=dc.createImageData(dust.width,dust.height)
  for(let j=0,q=0;j<dust.height;j++)for(let i=0;i<dust.width;i++){
    const x=i/dust.width,y=j/dust.height
    let a=0,f=1.9,g=.55
    for(let n=0;n<8;n++){a+=noise(x*f,y*f+25)*g;f*=2.18;g*=.55}
    const l=y+.63*x-.81+(a-.5)*.37,band=Math.exp(-l*l*10)
    const mist=band*(a*a*.88+.27)*(.78+noise(x*6+11,y*5)*.9)
    const glow=Math.max(0,mist-.57)
    const k=rnd()*3.4
    buf.data[q++]=6+k+9*mist+glow*17
    buf.data[q++]=13+k+24*mist+glow*24
    buf.data[q++]=23+k+40*mist+glow*31
    buf.data[q++]=255
  }
  dc.putImageData(buf,0,0);ctx.scale(d,d);ctx.drawImage(dust,0,0,w,h)
  for(let n=0;n<w*h/255;n++){
    const x=rnd()*w,y=rnd()*h,b=Math.pow(rnd(),6),r=.34+b*.68,o=.12+rnd()*.45
    ctx.fillStyle='rgba(196,224,251,'+o+')'
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
    if(b>.92){
      const grad=ctx.createRadialGradient(x,y,0,x,y,6)
      grad.addColorStop(0,'#b9e4ff8c');grad.addColorStop(.25,'#83c6ff35');grad.addColorStop(1,'#538cdb00')
      ctx.fillStyle=grad;ctx.fillRect(x-6,y-6,12,12)
    }
  }
  const fade=ctx.createLinearGradient(0,0,0,h)
  fade.addColorStop(0,'#060d18af');fade.addColorStop(.24,'#050c1500');fade.addColorStop(.78,'#050c1500');fade.addColorStop(1,'#060d18b0')
  ctx.fillStyle=fade;ctx.fillRect(0,0,w,h)
}
new ResizeObserver(paintSky).observe($('#stars'))

