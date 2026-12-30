/** Procedural, tileable surface maps. Entirely original; no asset downloads.
 * Texture size stays 256 px at most to suit mobile GPUs.
 */
import * as T from 'three';
const cache = new Map();
const N=256,TAU=Math.PI*2;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const hash=(x,y,seed=1)=>{let i=Math.imul(x+seed*71,374761393)^Math.imul(y+seed*97,668265263);i=Math.imul(i^(i>>>13),1274126177);return ((i^(i>>>16))>>>0)/4294967295;};
function noise(x,y,scale,seed){
 const X=x/N*scale,Y=y/N*scale,i=Math.floor(X),j=Math.floor(Y),f=X-i,g=Y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);
 const a=hash(i%scale,j%scale,seed),b=hash((i+1)%scale,j%scale,seed),c=hash(i%scale,(j+1)%scale,seed),d=hash((i+1)%scale,(j+1)%scale,seed);
 return (a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v;
}
function baseTexture(type) {
 if(cache.has(type))return cache.get(type);
 const data=new Uint8Array(N*N*4);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const h=hash(x,y,17),n=noise(x,y,16,4),m=noise(x,y,4,6);let r,g,b;
  if(type==='grass'){
    const k=196+38*(m-.5)+23*(n-.5)+36*(h-.5);
    r=k*.91;g=k;b=k*.83;if(h>.96){r-=13;g-=4;b-=15;}
  }else if(type==='concrete'){
    const grout=x<2||y<2||x>=N-1||y>=N-1;
    const k=223+15*(m-.5)+15*(n-.5)+18*(h-.5)-(grout?61:0);
    r=k;g=k*.995;b=k*.973;
  }else if(type==='tile'){
    const u=x%64,v=y%64;const grout=u<1||v<1;
    const k=240+6*(m-.5)+8*(n-.5)+4*(h-.5)-((Math.floor(x/64)+Math.floor(y/64))%2)*7-(grout?43:0);
    r=k;g=k*.999;b=k*.991;
  }else if(type==='asphalt'){
    const k=219+22*(n-.5)+22*(h-.5)+10*(m-.5)-(h<.05?30:0)+(h>.98?28:0);
    r=k;g=k;b=k*.99;
  }else if(type==='roof'){
    const seam=x%32<2;const k=223+11*(m-.5)+8*(h-.5)-(seam?55:0);r=k;g=k;b=k;
  }else{
    const k=225+13*(m-.5)+17*(h-.5);r=k;g=k;b=k;
  }
  const i=(y*N+x)*4;data[i]=clamp(r,0,255);data[i+1]=clamp(g,0,255);data[i+2]=clamp(b,0,255);data[i+3]=255;
 }
 const t=new T.DataTexture(data,N,N,T.RGBAFormat);
 t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
 cache.set(type,t);return t;
}
export function surfaceMap(type,rx=1,ry=1){
 const tex=baseTexture(type).clone();tex.repeat.set(Math.max(.01,rx),Math.max(.01,ry));tex.needsUpdate=true;return tex;
}
const MATS=new Map();
export function surfaceMaterial(type,color,w=1,d=1,vertexColors=false){
 const tiles={grass:13,concrete:7.5,tile:4,asphalt:10,roof:8};
 const size=tiles[type]||10,key=[type,color,w,d,vertexColors].join('/');
 if(MATS.has(key))return MATS.get(key);
 const m=new T.MeshStandardMaterial({color,map:surfaceMap(type,w/size,d/size),roughness:type==='tile'?.47:type==='roof'?.56:.92,metalness:type==='roof'?.12:0,vertexColors});
 MATS.set(key,m);return m;
}
export function reflectionSky(){
 const w=256,h=128,data=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/w,v=y/h,sky=Math.pow(Math.max(0,1-v*2),.45),ground=Math.max(0,(v-.5)*2),sun=Math.exp(-((u-.25)**2+(v-.23)**2)*480);
  const k=(y*w+x)*4;data[k]=clamp(200+sky*22-ground*94+sun*50,0,255);
  data[k+1]=clamp(221+sky*12-ground*108+sun*40,0,255);data[k+2]=clamp(235+sky*9-ground*120+sun*25,0,255);data[k+3]=255;
 }
 const t=new T.DataTexture(data,w,h,T.RGBAFormat);t.colorSpace=T.SRGBColorSpace;t.mapping=T.EquirectangularReflectionMapping;t.needsUpdate=true;return t;
}
// Original vector text rendered to a canvas — crisp airport signs in a real browser.
const labels=new Map();
export function signTexture(text,{bg='#183749',fg='#f5f4ed',width=512,height=128}={}){
 if(typeof globalThis.document?.createElement!=='function')return null;
 const key=[text,bg,fg,width,height].join('|');if(labels.has(key))return labels.get(key);
 const c=document.createElement('canvas');c.width=width;c.height=height;const g=c.getContext('2d');if(!g)return null;
 g.fillStyle=bg;g.fillRect(0,0,width,height);
 g.fillStyle=fg;g.font=`700 ${Math.floor(height*.53)}px Arial, sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(text,width/2,height*.52,width*.94);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;labels.set(key,tex);return tex;
}
export function signMesh(text,w,h,opts={}){
 const tex=signTexture(text,opts);if(!tex)return null;
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:(opts.bg==='transparent'),side:T.DoubleSide,depthWrite:opts.bg!=='transparent'}));return m;
}
