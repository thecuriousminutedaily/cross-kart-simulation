// Graphics for the Cross Kart Trainer: sky with volumetric clouds, ground materials, forest, kart paint, spray, rain and the
// post effects (bounced light, wet-road reflections, bloom). index.html owns the track, the physics and the frame loop.
//
// Two levels. "high" draws the scene into an HDR target and runs the post effects; it is for desktop GPUs. "light" draws straight
// to the screen with the same materials, forest, clouds and shadows but no post effects; phones start with it and VR always uses
// it, because r128 can't run post effects in a headset. "auto" starts on high where that looks safe and drops to light if frames are slow.
window.makeGFX=function({R,scene,cam,rig,sun,hemi,SUNDIR}){
const T=THREE,V=(x,y,z)=>new T.Vector3(x,y,z),TREES=23000,U={wet:{value:0},rain:{value:0},time:{value:0},hi:{value:0},lamp:{value:0},noise:{value:null},eye:{value:V(0,0,0)},near:{value:0},sunC:{value:new T.Color()},ambC:{value:new T.Color()},gndC:{value:new T.Color()},pt:{value:600}};
const vec=v=>`vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`,SUN=vec(SUNDIR);
// ---------- fog: mixed in before tone mapping, and brighter towards the sun ----------
const C=T.ShaderChunk;
C.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif';C.fog_vertex='#ifdef USE_FOG\nvFogV=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif';
C.fog_pars_fragment='#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;varying vec3 vFogV;\n#endif';C.fog_fragment='';
C.tonemapping_fragment=`#ifdef USE_FOG
{float fd=length(vFogV),fs=max(dot(vFogV/max(fd,.001),${SUN}),0.);fd*=fogDensity;gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*(1.+.55*fs*fs*fs*fs),1.-exp(-fd*fd));}
#endif
`+C.tonemapping_fragment;
scene.fog=new T.FogExp2(0xffffff,.002);
// ---------- quality ----------
const Q={mode:'auto',hi:false};
const software=(()=>{try{const gl=R.getContext(),e=gl.getExtension('WEBGL_debug_renderer_info');return /swiftshader|llvmpipe|software|basic render/i.test(e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'')}catch(e){return false}})();
const canHigh=R.capabilities.isWebGL2&&!!R.getContext().getExtension('EXT_color_buffer_float');
const autoHigh=()=>!software&&!matchMedia('(pointer:coarse)').matches;
// ---------- textures ----------
const TL=new T.TextureLoader(),load=(n,srgb,rep=true)=>{const t=TL.load('textures/'+n);if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;if(srgb)t.encoding=T.sRGBEncoding;t.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy());return t};
U.noise.value=load('noise.png');
// ---------- sky ----------
// Clouds are ray-marched through a 3D noise field, but into a map of the sky (stereographic, horizon on the rim) a strip at a time,
// so the cost per frame is small and VR gets them too. High keeps re-marching them as the wind moves; light does it once.
const quad=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)),null),qScene=new T.Scene(),qCam=new T.Camera();quad.frustumCulled=false;qScene.add(quad);
const FSV='varying vec2 uvS;void main(){uvS=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const pass=(fs,uniforms)=>new T.ShaderMaterial({vertexShader:FSV,fragmentShader:fs,uniforms,depthTest:false,depthWrite:false,toneMapped:false,fog:false,blending:T.NoBlending});
function draw(mat,rt){const xr=R.xr.enabled,tm=R.toneMapping;R.xr.enabled=false;R.toneMapping=T.NoToneMapping;quad.material=mat;R.setRenderTarget(rt);R.render(qScene,qCam);R.xr.enabled=xr;R.toneMapping=tm}
const n3=(()=>{const n=32,d=new Uint8Array(n*n*n);for(let i=0;i<d.length;i++)d[i]=Math.random()*256;const t=new T.DataTexture3D(d,n,n,n);t.format=T.RedFormat;t.type=T.UnsignedByteType;t.minFilter=t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping;t.unpackAlignment=1;t.needsUpdate=true;return t})();
const skyC={top:{value:new T.Color()},hor:{value:new T.Color()},haze:{value:0}},SKYF=`uniform vec3 top,hor;uniform float haze;
vec3 skyGrad(vec3 d){float h=max(d.y,0.),s=max(dot(d,${SUN}),0.);vec3 c=mix(hor,top,1.-exp(-h*(4.2-2.*haze)));return c+vec3(1.,.82,.58)*(pow(s,8.)*.22+pow(s,90.)*.5)*(1.-haze);}`;
const CU={...skyC,n3:{value:n3},cover:{value:.4},wind:{value:0},steps:{value:44},lit:{value:1}};
const cloudMat=pass(`precision highp sampler3D;uniform sampler3D n3;uniform float cover,wind,steps,lit;varying vec2 uvS;${SKYF}
float ns(vec3 p){p*=32.;vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(n3,(i+f+.5)/32.).r;}
float dens(vec3 p,bool fine){float h=(p.y-1500.)/1500.;if(h<0.||h>1.)return 0.;vec3 q=p*.0000105+vec3(wind,0.,wind*.4);
 float b=ns(q)*.62+ns(q*2.7+.31)*.38;float d=b-(1.-cover)*.72-.10+.2*cover*cover;d-=h*h*.22;d*=smoothstep(0.,.12,h);if(d<=0.)return 0.;
 if(fine)d-=(1.-ns(q*8.3+.7))*.075+(1.-ns(q*23.+.2))*.045;return clamp(d*7.,0.,1.);}
void main(){vec2 e=uvS*2.-1.;float r2=dot(e,e);if(r2>1.02){gl_FragColor=vec4(0.,0.,0.,1.);return;}
 vec3 d=normalize(vec3(2.*e.x,max(1.-r2,.012),2.*e.y));float t0=1500./d.y,t1=min(3000./d.y,t0+9000.),dt=(t1-t0)/steps;
 float t=t0+dt*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),Tr=1.;vec3 L=vec3(0.);float mu=dot(d,${SUN});
 float ph=mix(.75,2.6,pow(max(mu,0.),6.))*.62;vec3 amb=mix(top,hor,.55)*1.05,sc=vec3(1.,.93,.82)*3.1*lit;
 for(float i=0.;i<steps;i++){vec3 p=d*t;float a=dens(p,true);if(a>.004){float od=0.,l=60.;vec3 q=p;for(int k=0;k<5;k++){q+=${SUN}*l;od+=dens(q,k<2)*l;l*=1.7;}
   float h=(p.y-1500.)/1500.,s=exp(-od*.0065)*.8+exp(-od*.0014)*.2,ex=exp(-a*dt*.012);vec3 c=sc*s*ph*(1.-.55*exp(-a*5.))+amb*(.42+.58*h);L+=Tr*(1.-ex)*c;Tr*=ex;if(Tr<.02)break;}t+=dt;}
 float far_=1.-exp(-t0*.000032);gl_FragColor=vec4(mix(L,skyGrad(d)*(1.-Tr),far_),mix(Tr,mix(Tr,1.,.5),far_*far_));}`,CU);
const mkMap=s=>new T.WebGLRenderTarget(s,s,{type:canHigh?T.HalfFloatType:T.UnsignedByteType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false});
const CL={maps:null,size:0,cur:0,at:0,mix:1,fast:true,wind:0,live:false};
const skyU={...skyC,a:{value:null},b:{value:null},mixK:{value:1},gnd:U.gndC,sunK:{value:1}};
const skyFS=env=>`uniform sampler2D a,b;uniform float mixK,sunK;uniform vec3 gnd;varying vec3 vd;${SKYF}
void main(){vec3 d=normalize(vd);vec3 c=skyGrad(d);vec2 q=vec2(d.x,d.z)/(1.+max(d.y,0.))*.5+.5;vec4 cl=mix(texture2D(a,q),texture2D(b,q),mixK);
${env?'':`float s=max(dot(d,${SUN}),0.);c+=vec3(1.,.9,.72)*(smoothstep(.99985,.99995,s)*42.+pow(s,1800.)*5.)*sunK;`}
c=c*cl.a+cl.rgb;${env?'if(d.y<0.)c=mix(hor,gnd,min(-d.y*9.,1.));':'if(d.y<0.)c=hor;'}gl_FragColor=vec4(c,1.);
${env?'':'#include <tonemapping_fragment>\n'}#include <encodings_fragment>
}`;
const skyVS='varying vec3 vd;void main(){vd=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const skyMat=env=>new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:skyU,vertexShader:skyVS,fragmentShader:skyFS(env)});
const skyG=new T.SphereGeometry(1200,32,16),sky=new T.Mesh(skyG,skyMat(false));sky.renderOrder=1;scene.add(sky); // drawn after the solid scenery, so hidden sky pixels are never shaded
const envScene=new T.Scene();envScene.add(new T.Mesh(skyG,skyMat(true)));const pmrem=new T.PMREMGenerator(R);let envRT=null;
function bakeEnv(){const old=envRT,xr=R.xr.enabled;R.xr.enabled=false;envRT=pmrem.fromScene(envScene,.015,.1,2000);R.xr.enabled=xr;scene.environment=envRT.texture;if(old)old.dispose()}
function cloudSize(){const s=Q.hi?1024:512;if(CL.size===s)return;if(CL.maps)CL.maps.forEach(m=>m.dispose());CL.size=s;CL.maps=[mkMap(s),mkMap(s)];CL.cur=0;for(const m of CL.maps){R.setRenderTarget(m);R.setClearColor(0,1);R.clear()}R.setRenderTarget(null);R.setClearColor(0,1);skyU.a.value=skyU.b.value=CL.maps[0].texture;CU.steps.value=Q.hi?44:28}
function startClouds(fast){CL.at=0;CL.fast=fast;CL.live=true;CU.wind.value=CL.wind}
function stepClouds(dt){CL.wind+=dt*.00011;if(CL.mix<1){CL.mix=Math.min(1,CL.mix+dt*(CL.quick?1.5:.35));skyU.mixK.value=CL.mix}
 if(!CL.live){if(Q.hi&&CL.mix>=1&&!R.xr.isPresenting)startClouds(false);return}if(CL.mix<1||(R.xr.isPresenting&&!CL.fast))return;
 const rt=CL.maps[1-CL.cur],n=CL.fast?16:96,h=CL.size/n;rt.scissorTest=true;rt.scissor.set(0,Math.floor(CL.at*h),CL.size,Math.ceil(h)+1);draw(cloudMat,rt);R.setRenderTarget(null);
 if(++CL.at>=n){CL.live=false;skyU.a.value=CL.maps[CL.cur].texture;skyU.b.value=rt.texture;CL.cur=1-CL.cur;CL.mix=skyU.mixK.value=CL.quick=CL.fast?1:0;if(CL.fast)bakeEnv()}}
// ---------- ground materials ----------
const GP=`uniform sampler2D uNoise;uniform float uWet,uRain,uTime,uHi;varying vec3 vW;varying float vEdge;varying vec2 vLane;
vec2 rip(vec2 p,float t){vec2 i=floor(p),f=fract(p)-.5;float h=fract(sin(dot(i,vec2(12.9898,78.233)))*43758.5453),q=fract(t+h);vec2 c=f-(vec2(h,fract(h*57.))-.5)*.5;float d=length(c);return c/max(d,.001)*sin(clamp((d-q*.42)*40.,-3.1416,3.1416))*(1.-q)*step(d,.47);}`;
function ground(name,o){const road=name!=='grass',m=new T.MeshStandardMaterial({map:load(name+'.webp',true),normalMap:load(name+'_n.webp',false),roughness:o.rough,metalness:0});m.normalScale.set(o.bump,o.bump);
 if(road){m.map.repeat.setScalar(o.rep||4);m.normalMap.repeat.setScalar(o.rep||4);if(o.tint)m.color.setRGB(...o.tint);Object.assign(m,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})}else{m.map.repeat.set(2.6,2.6);m.normalMap.repeat.set(2.6,2.6)}
 m.customProgramCacheKey=()=>'ground-'+name; // three.js would otherwise reuse the first surface's shader for all of them
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uNoise:U.noise,uWet:U.wet,uRain:U.rain,uTime:U.time,uHi:U.hi});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float edge;varying vec3 vW;varying float vEdge;varying vec2 vLane;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vEdge=edge;vLane=uv;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+GP).replace('#include <map_fragment>',`#include <map_fragment>
vec4 n1=texture2D(uNoise,vW.xz/67.),n2=texture2D(uNoise,vW.xz/12.7+.37),n4=texture2D(uNoise,vW.xz/3.1+.11);
{vec3 f=mapTexelToLinear(texture2D(map,vUv*.217+n1.rg*.4)).rgb;diffuseColor.rgb=mix(diffuseColor.rgb,f,${o.wear?'.16':'.38'})${o.wear?'*.62':''};} // second scale hides the tiling
diffuseColor.rgb*=.62+.5*n1.r+.32*n2.g;
${road?`float eM=(1.-abs(vLane.y*2.-1.))*5.5+(n2.r-.5)*1.7+(n4.r-.5)*.8;
${o.wear?`{float x=(vLane.y*2.-1.)*5.5+(n1.a-.5)*6.;float b=exp(-pow(abs(abs(x)-.72)/.42,2.));diffuseColor.rgb*=1.-.34*b*(.5+n2.a);}`:`{float x=(vLane.y*2.-1.)*5.5+(n1.a-.5)*5.;float b=exp(-pow(abs(abs(x)-.75)/.5,2.));diffuseColor.rgb*=1.-.2*b;}`}
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.062,.038)*(.7+.8*n4.g),smoothstep(1.0,-.1,eM)*${o.wear?'.9':'.6'});`:
`diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.5,1.2,.75),smoothstep(.54,.78,n1.b*.6+n2.b*.4)*.6);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.062,.038)*(.6+.9*n4.g),smoothstep(.42,.95,vEdge+(n2.r-.5)*1.1+(n4.r-.5)*.5)*.85*step(.01,vEdge));`}
float film=clamp(uWet*(.75+.6*(n2.g-.3)),0.,1.),pud=smoothstep(0.,.05,n1.g*.45+n2.b*.4+n4.b*.15-${(road?.665:.76).toFixed(3)}+.21*uWet)*step(.3,uWet)*${road?'1.':'.7'};
diffuseColor.rgb*=1.-film*${o.dark};diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.5,pud);`)
  .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(mix(roughness,${o.wetR},film),.04,pud);`)
  .replace('#include <normal_fragment_maps>',C.normal_fragment_maps.replace('mapN.xy *= normalScale;',`mapN.xy*=normalScale*(1.-.35*film)*(1.-.97*pud);
{float nd=length(vViewPosition);if(uRain>0.&&pud>.01&&nd<30.)mapN.xy+=(rip(vW.xz*2.3,uTime*1.3)+rip(vW.zx*3.1+7.,uTime*1.7+.5))*.16*pud*uRain*smoothstep(30.,12.,nd);}`))
  .replace('#include <dithering_fragment>','gl_FragColor.a=1.-uHi*clamp(pud+film*'+o.refl+',0.,1.);')}; // alpha tells the reflection pass how mirror-like a pixel is
 return m}
const MAT={tarmac:ground('tarmac',{rough:.88,bump:1.1,wear:true,dark:'.5',wetR:'.15',refl:'.8'}),gravel:ground('gravel',{rep:7,tint:[.62,.58,.52],rough:1,bump:1.2,dark:'.45',wetR:'.55',refl:'.08'}),dirt:ground('dirt',{tint:[.68,.68,.68],rough:.95,bump:1.1,dark:'.5',wetR:'.42',refl:'.15'}),
 mud:ground('mud',{tint:[.8,.7,.58],rough:.62,bump:1.2,dark:'.4',wetR:'.26',refl:'.3'}),sand:ground('sand',{rough:1,bump:1,dark:'.42',wetR:'.6',refl:'.05'}),grass:ground('grass',{rough:.95,bump:.9,dark:'.3',wetR:'.6',refl:'0.'})};
// ---------- weather ----------
const lampLevel=()=>U.wet.value>.3?(Q.hi?1:.12):0; // the rain light only outshines the scene where bloom can show it
function setWeather(wet){U.wet.value=wet;U.rain.value=wet>.6?(wet>.9?1:.6):0;U.lamp.value=lampLevel();const k=wet<.2?0:wet<.5?1:wet<.9?2:3;
 skyC.top.value.setRGB(...[[.075,.2,.52],[.14,.24,.42],[.2,.25,.31],[.13,.16,.2]][k]);skyC.hor.value.setRGB(...[[.62,.78,.98],[.56,.66,.78],[.42,.47,.52],[.27,.31,.35]][k]);skyC.haze.value=wet;skyU.sunK.value=[1,.5,0,0][k];
 CU.cover.value=[.47,.62,.86,1][k];CU.lit.value=[1,.8,.42,.24][k];scene.fog.color.copy(skyC.hor.value).multiplyScalar(.92);scene.fog.density=[.0021,.0032,.0052,.0075][k];
 sun.color.setRGB(1,.9,.74);sun.intensity=[3.6,2.3,.75,.4][k];hemi.color.copy(skyC.hor.value);U.gndC.value.setRGB(.07,.085,.04).multiplyScalar([2.6,1.8,.8,.5][k]);
 U.sunC.value.copy(sun.color).multiplyScalar(sun.intensity);U.ambC.value.copy(skyC.top.value).lerp(skyC.hor.value,.6).multiplyScalar(1.05);R.toneMappingExposure=[.78,.86,1.1,1.35][k];rain.visible=U.rain.value>0;rain.geometry.setDrawRange(0,U.rain.value>.9?RN*2:RN);
 cloudSize();CL.mix=skyU.mixK.value=1;startClouds(true);if(!envRT)bakeEnv()}
// The ground under the kart lights everything nearby from below, in its own colour: green on grass, warm on sand.
const bounce=new T.Color(),bT=new T.Color();function setBounce(c,dt){bT.setRGB(c[0]*c[0],c[1]*c[1],c[2]*c[2]).multiplyScalar(sun.intensity*.55);bounce.lerp(bT,Math.min(1,dt*3));hemi.groundColor.copy(bounce);hemi.intensity=.3}
// ---------- sun shadows: the box follows the view in whole texels, so edges don't crawl ----------
const sR=V(0,1,0).cross(SUNDIR).normalize(),sUp=SUNDIR.clone().cross(sR);let sHalf=24;
function setShadow(){sHalf=Q.hi?46:25;const s=Q.hi?4096:2048;Object.assign(sun.shadow.camera,{left:-sHalf,right:sHalf,top:sHalf,bottom:-sHalf,near:1,far:340});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0003;sun.shadow.normalBias=.035;
 if(sun.shadow.mapSize.x!==s){sun.shadow.mapSize.set(s,s);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}}
const sc=V(0,0,0),fw=V(0,0,0);function aimSun(x,y,z){cam.getWorldDirection(fw);fw.y=0;if(fw.lengthSq()>.01)fw.normalize();sc.set(x,y,z).addScaledVector(fw,sHalf*.62);const t=2*sHalf/sun.shadow.mapSize.x,a=sc.dot(sR),b=sc.dot(sUp);
 sc.addScaledVector(sR,Math.round(a/t)*t-a).addScaledVector(sUp,Math.round(b/t)*t-b);sun.target.position.copy(sc);sun.position.copy(sc).addScaledVector(SUNDIR,170)}
// ---------- forest: 23,000 instanced trees. Close ones are Blender models with shadows, the rest are pictures of those models ----------
const F={list:null,near:null,cells:[],at:V(1e9,0,0),r:0};
function forest(gl,list,place){const g=n=>{let m=null;gl.scene.updateMatrixWorld(true);gl.scene.traverse(o=>{if(!m&&o.isMesh&&o.name===n)m=o});return m.geometry};const leafT=load('foliage.webp',true,false);leafT.flipY=false;
 const leaf=new T.MeshStandardMaterial({map:leafT,alphaTest:.38,side:T.DoubleSide,vertexColors:true,roughness:.75,envMapIntensity:.9}),bark=new T.MeshStandardMaterial({color:0x5a4636,vertexColors:true,roughness:.95});
 leaf.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 geometryNormal=normal;')
  .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>\nreflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*(.16+.3*pow(max(dot(-geometry.viewDir,directionalLights[0].direction),0.),3.));reflectedLight.indirectDiffuse*=1.7;`)}; // light through the leaves
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:leafT,alphaTest:.38,side:T.DoubleSide});
 // pictures of the two trees for the far forest
 const AT=new T.WebGLRenderTarget(1024,1024,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,encoding:T.sRGBEncoding}),SZ=[[6.6,11.9],[8.2,9.2]];AT.texture.anisotropy=4;
 const shoot=()=>{const s=new T.Scene(),bl=new T.MeshBasicMaterial({map:leafT,alphaTest:.3,side:T.DoubleSide,vertexColors:true,fog:false,toneMapped:false}),bb=new T.MeshBasicMaterial({color:0x5a4636,vertexColors:true,fog:false,toneMapped:false}),xr=R.xr.enabled,tm=R.toneMapping;R.xr.enabled=false;R.toneMapping=T.NoToneMapping;
  ['pine','oak'].forEach((n,k)=>{while(s.children.length)s.remove(s.children[0]);s.add(new T.Mesh(g(n+'_leaf'),bl),new T.Mesh(g(n+'_wood'),bb));const[w,h]=SZ[k],c=new T.OrthographicCamera(-w/2,w/2,h-.3,-.3,.1,60);c.position.set(0,0,30);
   AT.viewport.set(k*512,0,512,1024);AT.scissor.copy(AT.viewport);AT.scissorTest=true;R.setRenderTarget(AT);R.setClearColor(k?0x43552a:0x2a3f24,0);R.clear();const ac=R.autoClear;R.autoClear=false;R.render(s,c);R.autoClear=ac});
  R.setRenderTarget(null);R.setClearColor(0,1);R.xr.enabled=xr;R.toneMapping=tm;F.at.x=1e9};
 const when=()=>leafT.image&&leafT.image.complete&&leafT.image.width?shoot():setTimeout(when,60);when();
 const far=new T.ShaderMaterial({fog:true,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),at:{value:AT.texture},eye:U.eye,near:U.near,sunC:U.sunC,ambC:U.ambC,gndC:U.gndC},
  vertexShader:`attribute vec4 tp;attribute vec4 tk;uniform vec3 eye;uniform float near;varying vec2 vA;varying vec3 vN,vT;varying float vH;
#include <fog_pars_vertex>
void main(){vec3 to=cameraPosition-tp.xyz;to.y=0.;vec3 f=normalize(to),r=vec3(f.z,0.,-f.x);float on=step(near,distance(eye.xz,tp.xz));vec2 sz=(tk.x<.5?vec2(${SZ[0]}):vec2(${SZ[1]}))*vec2(tp.w,tp.w*tk.y)*on;
 vec3 w=tp.xyz+r*position.x*sz.x+vec3(0.,(position.y*1.-.3/${SZ[0][1].toFixed(1)})*sz.y,0.);float flip=tk.z>.5?1.:-1.;vA=vec2((position.x*flip+.5)*.5+(tk.x<.5?0.:.5),position.y);vN=normalize(r*position.x*2.2+f*.75+vec3(0.,.2+.55*position.y,0.));vH=position.y;vT=vec3(tk.w);
 vec4 mvPosition=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
  fragmentShader:`uniform sampler2D at;uniform vec3 sunC,ambC,gndC;varying vec2 vA;varying vec3 vN,vT;varying float vH;
#include <fog_pars_fragment>
void main(){vec4 c=texture2D(at,vA);if(c.a<.4)discard;c.rgb=pow(c.rgb,vec3(2.2))*(.7+.6*vT.x)*mix(vec3(1.),vec3(1.25,1.05,.7),vT.x*.5);vec3 n=normalize(vN);float d=max(dot(n,${SUN})*.75+.25,0.);
 gl_FragColor=vec4(c.rgb*(sunC*d*(.45+.55*vH)+mix(gndC,ambC,.5+.5*n.y)*1.35),1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
}`});
 const cells=new Map();list.forEach(t=>{const k=Math.floor(t[0]/110)+','+Math.floor(t[2]/110);(cells.get(k)||cells.set(k,[]).get(k)).push(t)});const base=new T.PlaneGeometry(1,1);base.translate(0,.5,0);
 for(const ts of cells.values()){const q=new T.InstancedBufferGeometry();q.index=base.index;q.attributes.position=base.attributes.position;const a=new Float32Array(ts.length*4),b=new Float32Array(ts.length*4),box=new T.Box3();
  ts.forEach((t,i)=>{a.set([t[0],t[1],t[2],t[3]],i*4);b.set([t[5],t[4],t[6]>3.14?1:0,t[7]],i*4);box.expandByPoint(V(t[0],t[1]+7,t[2]))});q.setAttribute('tp',new T.InstancedBufferAttribute(a,4));q.setAttribute('tk',new T.InstancedBufferAttribute(b,4));q.instanceCount=ts.length;
  q.boundingSphere=box.getBoundingSphere(new T.Sphere());q.boundingSphere.radius+=11;const m=new T.Mesh(q,far);m.userData.n=ts.length;F.cells.push(m);scene.add(m)}
 const CAP=520;F.near=[0,1].map(k=>['leaf','wood'].map(p=>{const m=new T.InstancedMesh(g((k?'oak_':'pine_')+p),p==='leaf'?leaf:bark,CAP);m.setColorAt(0,new T.Color(1,1,1));m.count=0;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;if(p==='leaf')m.customDepthMaterial=depth;scene.add(m);return m}));
 F.list=list;applyForest();
 // grandstand and marshal towers
 for(const[n,x,y,z,a]of place){const src=gl.scene.getObjectByName(n);if(!src)continue;const o=src.clone();o.traverse(q=>{if(q.isMesh)q.castShadow=q.receiveShadow=true});o.position.set(x,y,z);o.rotation.set(0,a,0);scene.add(o)}}
function applyForest(){F.r=Q.hi?62:34;F.at.x=1e9;for(const m of F.cells)m.geometry.instanceCount=Math.ceil(m.userData.n*(Q.hi?1:.5))}
const fM=new T.Matrix4(),fQ=new T.Quaternion(),fS=V(1,1,1),fP=V(0,0,0),fUp=V(0,1,0),fC=new T.Color();
function stepForest(ex,ey,ez){if(!F.list||(ex-F.at.x)**2+(ez-F.at.z)**2<16)return;F.at.set(ex,ey,ez);const n=[0,0],r2=F.r*F.r;let far2=r2;
 for(let i=0;i<F.list.length;i++){const t=F.list[i],d=(t[0]-ex)**2+(t[2]-ez)**2;if(d>=r2)continue;const k=t[5];if(n[k]>=520){far2=Math.min(far2,d);continue}
  fM.compose(fP.set(t[0],t[1],t[2]),fQ.setFromAxisAngle(fUp,t[6]),fS.set(t[3],t[3]*t[4],t[3]));const w=.7+.6*t[7];for(const m of F.near[k]){m.setMatrixAt(n[k],fM);m.setColorAt(n[k],fC.setRGB(w*(1+.12*t[7]),w,w*(1-.15*t[7])))}n[k]++}
 F.near.forEach((p,k)=>p.forEach(m=>{m.count=n[k];m.visible=n[k]>0;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}));U.eye.value.set(ex,ey,ez);U.near.value=F.r}
// ---------- kart: paint under clear lacquer, carbon weave, rubber, bare metal ----------
// One material for the whole kart. A lookup texture has one texel per part type: R clear coat, G roughness, B metalness, A kind.
const KIND={plain:0,carbon:85,rubber:170,lamp:255};
function partLook(mat,part){const n=mat.name;if(/^(airbox|seat|dash|chain-guard|skid)/.test(part))return{c:[.012,.012,.014],r:.42,m:0,coat:1,kind:KIND.carbon};
 if(n==='Rubber')return{c:[.017,.017,.018],r:.88,m:0,coat:0,kind:KIND.rubber};if(n==='RainLight')return{r:.25,m:0,coat:1,kind:KIND.lamp};
 if(/^(Body|Cream|Number|Frame)$/.test(n))return{r:n==='Frame'?.42:.36,m:n==='Body'?.35:0,coat:n==='Number'?.6:1,kind:0};
 if(/^(BareSteel|Rim|Exhaust|Aluminium|Steel|Engine)$/.test(n))return{r:Math.max(.24,mat.roughness-.12),m:.92,coat:0,kind:0};if(n==='Cage')return{r:.4,m:.3,coat:.5,kind:0};if(n==='Visor')return{r:.08,m:.6,coat:1,kind:0};return{r:mat.roughness,m:mat.metalness,coat:0,kind:0}}
function kartMaterial(looks,side){const px=new Uint8Array(looks.length*4);looks.forEach((l,i)=>px.set([l.coat*255,l.r*255,l.m*255,l.kind],i*4));const lut=new T.DataTexture(px,looks.length,1,T.RGBAFormat);lut.needsUpdate=true;
 const m=new T.MeshPhysicalMaterial({vertexColors:true,roughness:1,metalness:1,roughnessMap:lut,metalnessMap:lut,clearcoat:1,clearcoatMap:lut,clearcoatRoughness:.06,side});
 m.onBeforeCompile=s=>{s.uniforms.uLamp=U.lamp;s.uniforms.uNoise=U.noise;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO,vON;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;vON=normal;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vO,vON;uniform float uLamp;uniform sampler2D uNoise;').replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
float kd=texelRoughness.a*3.;vec3 aN=abs(vON);vec2 q=aN.x>aN.y&&aN.x>aN.z?vO.yz:aN.y>aN.z?vO.xz:vO.xy;vec2 tilt=vec2(0.);vec4 kn=texture2D(uNoise,q*1.7);
if(kd>.5&&kd<1.5){vec2 c=q*95.;float aa=1.-smoothstep(.25,.9,max(fwidth(c.x),fwidth(c.y)));float tw=step(2.,mod(floor(c.x)+floor(c.y),4.));vec2 f=fract(c)-.5;tilt=(tw>.5?vec2(f.x,0.):vec2(0.,f.y))*.9*aa;diffuseColor.rgb*=mix(1.,tw>.5?2.6:.8,aa);roughnessFactor=mix(.42,tw>.5?.34:.5,aa);}
else if(kd>1.5&&kd<2.5){tilt=(texture2D(uNoise,q*6.).ra-.5)*.5;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.066,.045),smoothstep(.45,.75,kn.g)*.4);}
else if(kd<.5){float g=smoothstep(.52,.8,kn.r+(.35-vO.y)*.35)*.5;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.075,.05),g*(1.-metalness*0.));roughnessFactor=mix(roughnessFactor,.85,g);} // road grime, thicker low down`)
  .replace('#include <clearcoat_normal_fragment_begin>','#include <clearcoat_normal_fragment_begin>\nif(tilt!=vec2(0.)){vec3 tx=normalize(cross(normal,vec3(.31,.93,.19)));normal=normalize(normal+tx*tilt.x+cross(normal,tx)*tilt.y);}')
  .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nif(kd>2.5)totalEmissiveRadiance+=diffuseColor.rgb*(.25+uLamp*9.);')};
 return m}
// ---------- dust, spray and stones ----------
const puffT=load('puff.webp',false,false);
function particles(n,{size=1,grow=1,op=1,solid=false,light=1}){const g=new T.BufferGeometry(),pos=new Float32Array(n*3),col=new Float32Array(n*3),dat=new Float32Array(n*3),v=[];for(let i=0;i<n;i++){pos[i*3+1]=-999;dat[i*3+2]=Math.random();v.push({x:0,y:0,z:0,vx:0,vy:0,vz:0,l:0,d:1,s:size})}
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(col,3));g.setAttribute('dat',new T.BufferAttribute(dat,3));
 const m=new T.Points(g,new T.ShaderMaterial({fog:true,transparent:true,depthWrite:false,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),tex:{value:puffT},pt:U.pt,sunC:U.sunC,ambC:U.ambC},
  vertexShader:`attribute vec3 color,dat;uniform float pt;varying vec3 vC,vS;varying float vA,vR;
#include <fog_pars_vertex>
void main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.);vC=color;vR=dat.z;vA=dat.y*smoothstep(.5,2.6,-mvPosition.z);vS=(viewMatrix*vec4(${SUN},0.)).xyz;gl_Position=projectionMatrix*mvPosition;gl_PointSize=min(dat.x*pt*projectionMatrix[1][1]/max(-mvPosition.z,.1),900.);if(vA<.004)gl_Position=vec4(2.,2.,2.,1.);
#include <fog_vertex>
}`,fragmentShader:`uniform sampler2D tex;uniform vec3 sunC,ambC;varying vec3 vC,vS;varying float vA,vR;
#include <fog_pars_fragment>
void main(){float an=vR*6.283,c=cos(an),s=sin(an);vec2 p=gl_PointCoord-.5;p.y=-p.y;vec2 q=mat2(c,s,-s,c)*p;if(max(abs(q.x),abs(q.y))>.49)discard;
${solid?'float d=length(q*vec2(1.,1.4));if(d>.34)discard;vec3 n=normalize(vec3(p*2.,.6));float a=1.;':'vec4 t=texture2D(tex,(q+.5+vec2(floor(vR*2.),floor(fract(vR*7.)*2.)))*.5);vec3 n=vec3(t.rg*2.-1.,0.);n.xy=mat2(c,-s,s,c)*n.xy;n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));float a=t.a*vA;'}
gl_FragColor=vec4(vC*vC*(sunC*(.18+.42*max(dot(n,vS)*.6+.4,0.))+ambC*(.75+.25*n.y))*${light.toFixed(2)},a);
#include <tonemapping_fragment>
#include <encodings_fragment>
}`}));m.frustumCulled=false;m.renderOrder=3;scene.add(m);
 return{m,g,pos,col,dat,v,n,i:0,size,grow,op}}
function emit(P,x,y,z,vx,vy,vz,life,c,size=P.size,op=P.op){const q=P.v[P.i];Object.assign(q,{x,y,z,vx,vy,vz,l:life,d:life,s:size,o:op});P.col.set(c,P.i*3);P.i=(P.i+1)%P.n}
function updP(P,dt,drag,grav){let live=false;for(let i=0;i<P.n;i++){const q=P.v[i];if(q.l<=0)continue;live=true;q.l-=dt;q.vy-=grav*dt;const k=Math.max(0,1-drag*dt);q.vx*=k;q.vz*=k;q.vy*=grav?1:k;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;
  if(grav&&q.y<q.g){q.y=q.g;q.vx*=.3;q.vz*=.3;q.vy=0}const a=Math.max(0,q.l/q.d),j=i*3;P.pos[j]=q.x;P.pos[j+1]=q.l>0?q.y:-999;P.pos[j+2]=q.z;P.dat[j]=q.s*(1+P.grow*(1-a*a));P.dat[j+1]=q.o*Math.min(1,a*1.4)*Math.min(1,(1-a)*9+.25)}
 P.m.visible=live;if(!live)return;for(const k of['position','color','dat'])P.g.attributes[k].needsUpdate=true}
// ---------- rain: streaks that wrap round the camera, moved on the GPU ----------
const RN=2600,rain=(()=>{const a=new Float32Array(RN*2*2*3),e=new Float32Array(RN*2*2);for(let i=0;i<RN*2;i++){const x=Math.random(),y=Math.random(),z=Math.random();a.set([x,y,z,x,y,z],i*6);e[i*2+1]=.6+.4*Math.random()}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(a,3));g.setAttribute('e',new T.BufferAttribute(e,1));
 const m=new T.LineSegments(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:U.time,ambC:U.ambC},vertexShader:`attribute float e;uniform float uTime;varying float vA;void main(){vec3 v=vec3(1.3,-15.,.7),b=vec3(36.,18.,36.);vec3 p=mod(position*b+v*uTime-cameraPosition,b)-b*.5;float d=length(p);vA=(1.-e*.8)*smoothstep(18.,7.,d)*smoothstep(.6,2.,d);gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition-v*.034*e,1.);}`,
  fragmentShader:'uniform vec3 ambC;varying float vA;void main(){gl_FragColor=vec4(ambC*1.7,vA*.42);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'}));m.frustumCulled=false;m.visible=false;m.renderOrder=4;scene.add(m);return m})();
// ---------- post effects (high only) ----------
const P={w:0,h:0},PU={tC:{value:null},tD:{value:null},tG:{value:null},tB:{value:null},pInv:{value:new T.Matrix4()},proj:{value:new T.Matrix4()},up:{value:V(0,1,0)},px:{value:new T.Vector2()},wet:U.wet,expo:{value:1},time:U.time};
const VP=`uniform sampler2D tC,tD;uniform mat4 pInv,proj;uniform vec2 px;varying vec2 uvS;
float dz(vec2 u){return texture2D(tD,u).x;}vec3 vp(vec2 u,float d){vec4 p=pInv*vec4(vec3(u,d)*2.-1.,1.);return p.xyz/p.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
// Bounced light: each pixel looks at lit surfaces around it. Those above its own surface shade it (alpha) and lend it their colour (rgb).
const giMat=pass(VP+`void main(){float d=dz(uvS);if(d>=1.){gl_FragColor=vec4(0.);return;}vec3 p=vp(uvS,d);
 vec3 r=vp(uvS+vec2(px.x,0.),dz(uvS+vec2(px.x,0.)))-p,l=p-vp(uvS-vec2(px.x,0.),dz(uvS-vec2(px.x,0.))),u=vp(uvS+vec2(0.,px.y),dz(uvS+vec2(0.,px.y)))-p,b=p-vp(uvS-vec2(0.,px.y),dz(uvS-vec2(0.,px.y)));
 vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(b.z)?u:b));float rad=1.3,s=clamp(rad*proj[1][1]*.5/-p.z,px.y*3.,.22),a0=ign(gl_FragCoord.xy)*6.2832,ao=0.;vec3 gi=vec3(0.);
 for(float i=0.;i<14.;i++){float q=(i+.5)/14.,a=a0+i*2.39996;vec2 o=uvS+vec2(cos(a)*px.x/px.y,sin(a))*s*q;if(o.x<0.||o.y<0.||o.x>1.||o.y>1.)continue;float e=dz(o);if(e>=1.)continue;vec3 v=vp(o,e)-p;float L=length(v),c=max(dot(n,v)/max(L,.001)-.08-.004*-p.z,0.),f=c/(1.+L*L/(rad*rad)*3.);if(L>rad*3.)f=0.;ao+=f;gi+=min(texture2D(tC,o).rgb,vec3(4.))*f;}
 gl_FragColor=vec4(gi/14.,ao/14.);}`,PU);
const ssr=`vec4 mirror(vec3 p,vec3 n,float j){vec3 v=normalize(p),r=reflect(v,n);float t=.12+-p.z*.01,st=.16+-p.z*.012,last=0.;for(int i=0;i<34;i++){vec3 q=p+r*(t+st*j);if(q.z>-.06)break;vec4 c=proj*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float e=dz(u),z=vp(u,e).z,df=z-q.z;
  if(e<1.&&df>0.&&df<st*2.2+.25){float a=last,b=t+st*j;for(int k=0;k<5;k++){float m=(a+b)*.5;vec3 w=p+r*m;vec4 h=proj*vec4(w,1.);u=h.xy/h.w*.5+.5;if(vp(u,dz(u)).z>w.z)b=m;else a=m;}
   vec2 ed=smoothstep(vec2(0.),vec2(.09),u)*smoothstep(vec2(1.),vec2(.91),u);return vec4(min(texture2D(tC,u).rgb,vec3(8.)),ed.x*ed.y);}last=t+st*j;t+=st;st*=1.16;}return vec4(0.);}`;
const compMat=pass(VP+`uniform sampler2D tG;uniform vec3 up;uniform float wet,time;${ssr}
void main(){vec4 c=texture2D(tC,uvS);float d=dz(uvS);if(d>=1.){gl_FragColor=vec4(c.rgb,1.);return;}vec3 p=vp(uvS,d);vec4 g=vec4(0.);float ws=0.;
 for(int y=0;y<4;y++)for(int x=0;x<4;x++){vec2 u=uvS+(vec2(float(x),float(y))-1.5)*px*2.;float w=1./(.02+abs(vp(u,dz(u)).z-p.z)/(-p.z)*8.);g+=texture2D(tG,u)*w;ws+=w;}g/=ws;
 float fade=exp(p.z*.018),ao=1.-clamp(g.a*2.1,0.,.72)*fade;vec3 al=c.rgb/(max(c.r,max(c.g,c.b))+.12);c.rgb=c.rgb*ao+al*g.rgb*1.15*fade;
 float m=1.-c.a;if(m>.02){vec3 v=normalize(p);float j=ign(gl_FragCoord.xy);vec3 n=normalize(up+(vec3(j,ign(gl_FragCoord.yx+17.),ign(gl_FragCoord.xy+41.))-.5)*.05*(1.-m));float f=.05+.95*pow(1.-max(dot(-v,up),0.),3.2);vec4 h=mirror(p,n,.75+.25*j);c.rgb=mix(c.rgb,h.rgb,h.a*f*smoothstep(0.,.8,m)*.92);}
 gl_FragColor=vec4(c.rgb,1.);}`,PU);
const BU={t:{value:null},px:{value:new T.Vector2()},first:{value:0},k:{value:1}},S4='uniform sampler2D t;uniform vec2 px;uniform float first,k;varying vec2 uvS;';
const downMat=pass(S4+`vec3 s(vec2 o){vec3 c=min(texture2D(t,uvS+o*px).rgb,vec3(40.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(1.1,2.6,l)/(1.+l*.08);}return c;}void main(){gl_FragColor=vec4((s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.2+s(vec2(0.))*.2,1.);}`,BU);
const upMat=pass(S4+'vec3 s(vec2 o){return texture2D(t,uvS+o*px).rgb;}void main(){gl_FragColor=vec4((s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.))+2.*(s(vec2(0.,1.))+s(vec2(0.,-1.))+s(vec2(1.,0.))+s(vec2(-1.,0.)))+4.*s(vec2(0.)))/16.*k,1.);}',BU);upMat.blending=T.CustomBlending;upMat.blendSrc=upMat.blendDst=T.OneFactor;upMat.transparent=true;
const outMat=pass(`uniform sampler2D tC,tB;uniform float expo;varying vec2 uvS;vec3 fit(vec3 v){vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return a/b;}
void main(){vec3 c=texture2D(tC,uvS).rgb+texture2D(tB,uvS).rgb*.16;c*=expo/.6;c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=fit(c);c=clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);
 c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c+(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.,1.);}`,PU);
const sz=new T.Vector2();
function targets(){R.getDrawingBufferSize(sz);const w=Math.max(2,sz.x),h=Math.max(2,sz.y);if(P.w===w&&P.h===h&&P.scene)return;freeTargets();P.w=w;P.h=h;const o={type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false},rt=(a,b)=>new T.WebGLRenderTarget(Math.max(1,a|0),Math.max(1,b|0),o);
 P.scene=new T.WebGLMultisampleRenderTarget(w,h,{...o,depthBuffer:true,stencilBuffer:false});P.scene.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);P.gi=rt(w/2,h/2);P.comp=rt(w,h);P.mips=[];for(let i=1;i<=6;i++)P.mips.push(rt(w>>i,h>>i))}
function freeTargets(){for(const t of[P.scene,P.gi,P.comp,...(P.mips||[])])if(t){if(t.depthTexture)t.depthTexture.dispose();t.dispose()}P.scene=null;P.mips=null}
function render(){U.pt.value=R.xr.isPresenting?xrH()*.5:R.getDrawingBufferSize(sz).y*.5;
 if(!Q.hi||R.xr.isPresenting){R.render(scene,cam);return}
 targets();R.setRenderTarget(P.scene);R.render(scene,cam);PU.tC.value=P.scene.texture;PU.tD.value=P.scene.depthTexture;PU.tG.value=P.gi.texture;PU.proj.value.copy(cam.projectionMatrix);PU.pInv.value.copy(cam.projectionMatrixInverse);PU.px.value.set(1/P.w,1/P.h);PU.up.value.copy(upW).transformDirection(cam.matrixWorldInverse);
 draw(giMat,P.gi);draw(compMat,P.comp);let src=P.comp;const ac=R.autoClear;P.mips.forEach((m,i)=>{BU.t.value=src.texture;BU.px.value.set(1/src.width,1/src.height);BU.first.value=i?0:1;draw(downMat,m);src=m});
 R.autoClear=false;for(let i=P.mips.length-1;i>0;i--){BU.t.value=P.mips[i].texture;BU.px.value.set(1/P.mips[i].width,1/P.mips[i].height);BU.k.value=.85;draw(upMat,P.mips[i-1])}R.autoClear=ac;
 PU.tC.value=P.comp.texture;PU.tB.value=P.mips[0].texture;PU.expo.value=R.toneMappingExposure;draw(outMat,null)}
function xrH(){try{return R.xr.getSession().renderState.baseLayer.framebufferHeight}catch(e){return 1800}}
// ---------- switching level ----------
function apply(){const hi=canHigh&&!R.xr.isPresenting&&(Q.mode==='high'||(Q.mode==='auto'&&autoHigh()&&!Q.slow));Q.hi=hi;U.hi.value=hi?1:0;U.lamp.value=lampLevel();const tm=hi?T.NoToneMapping:T.ACESFilmicToneMapping;
 if(R.toneMapping!==tm){R.toneMapping=tm;scene.traverse(o=>{if(o.material)for(const m of[].concat(o.material))m.needsUpdate=true})}
 if(!hi)freeTargets();setShadow();applyForest();if(CL.maps&&!R.xr.isPresenting){const s=CL.size;cloudSize();if(CL.size!==s){CL.mix=skyU.mixK.value=1;startClouds(true)}}}
R.xr.addEventListener('sessionstart',apply);R.xr.addEventListener('sessionend',apply);
const upW=V(0,1,0),upT=V(0,1,0);
return{MAT,U,Q,TREES,load,setWeather,forest,partLook,kartMaterial,particles,emit,updP,render,
 setMode(m){Q.mode=['high','light'].includes(m)?m:'auto';Q.slow=false;apply()},
 // Called when frames are slow. True means it had something to give up.
 slower(){if(Q.mode!=='auto'||!Q.hi)return false;Q.slow=true;apply();return true},
 frame(dt,x,y,z,gx,gz,c){U.time.value+=dt;setBounce(c,dt);aimSun(x,y,z);upW.lerp(upT.set(-gx,1,-gz).normalize(),Math.min(1,dt*6)).normalize();sky.position.set(x,0,z);stepClouds(dt)},
 look(e){stepForest(e.x,e.y,e.z)}}};
