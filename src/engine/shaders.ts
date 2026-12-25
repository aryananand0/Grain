/** All passes use uv (0,0) = top-left. Framebuffers keep that layout; only the final draw to the canvas flips. */
export const VERT = `#version 300 es
in vec2 aPos;
uniform float uFlip;
out vec2 vUv;
void main(){ vUv = aPos*.5+.5; gl_Position = vec4(aPos.x, aPos.y*uFlip, 0., 1.); }`

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
in vec2 vUv;
out vec4 o;
// Integer hashing: float sin() hashes differ between GPUs, which would break reproducible recipes.
uint pcg(uint v){ uint s=v*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
float h1(uint n){ return float(pcg(n)>>8u)/16777216.; }
float h2(ivec2 p, uint s){ return h1(uint(p.x+32768)+pcg(uint(p.y+32768)+pcg(s))); }
float vnoise(vec2 p, uint s){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); ivec2 q=ivec2(i);
  return mix(mix(h2(q,s),h2(q+ivec2(1,0),s),f.x),mix(h2(q+ivec2(0,1),s),h2(q+ivec2(1,1),s),f.x),f.y); }
vec3 toLin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045,c)); }
vec3 toSrgb(vec3 c){ c=max(c,0.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308,c)); }
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
#ifdef LDR
vec4 pk(vec4 v){ return sqrt(clamp(v/16.,0.,1.)); }
vec4 un(vec4 v){ return v*v*16.; }
#else
vec4 pk(vec4 v){ return v; }
vec4 un(vec4 v){ return v; }
#endif
`

/** Lens geometry and scene exposure, shared so the glow prepass sees exactly what the film sees. */
const SCENE = `
#ifndef SRC
#define SRC(t,p) texture(t,p)
#endif
uniform sampler2D uSrc, uSrc2;
uniform mat3 uMat, uMat2;
uniform vec2 uAsp;        // window size with the short side = 1
uniform float uDouble, uDistort, uFisheye, uVignette, uFlash;
uniform vec3 uGain;
float r2n(vec2 uv){ vec2 p=(uv-.5)*uAsp; return dot(p,p)/(dot(uAsp,uAsp)*.25); }
vec2 lens(vec2 uv, float s){
  vec2 p=(uv-.5)*uAsp*s;
  if(uDistort!=0.){ float r2=dot(p,p)/(dot(uAsp,uAsp)*.25); p*=(1.+uDistort*r2)/(1.+max(uDistort,0.)); }
  if(uFisheye>0.){
    float R=mix(length(uAsp)*.5, .485, smoothstep(.35,.7,uFisheye));
    float r=length(p)/R, a=mix(.35,1.32,uFisheye);
    p=r>1e-4 ? p/(r*R)*tan(min(r,1.)*a)/tan(a)*mix(R,.56,smoothstep(.35,.7,uFisheye)) : p;
  }
  return p/uAsp+.5;
}
float fishMask(vec2 uv){
  if(uFisheye<.35) return 1.;
  float R=mix(length(uAsp)*.5, .485, smoothstep(.35,.7,uFisheye));
  float r=length((uv-.5)*uAsp)/R;
  return (1.-smoothstep(.955,1.,r))*mix(1.,.55,smoothstep(.6,.97,r));
}
vec3 encAt(vec2 w){
  vec3 c=SRC(uSrc, clamp((uMat*vec3(w,1.)).xy,0.,1.)).rgb;
  if(uDouble>0.){ // two exposures on one frame add light
    vec3 d=toLin(SRC(uSrc2, clamp((uMat2*vec3(w,1.)).xy,0.,1.)).rgb);
    c=toSrgb(min(toLin(c)*(1.-.38*uDouble)+d*.62*uDouble, 1.));
  }
  return c;
}
vec3 expandHi(vec3 c){ float m=max(max(c.r,c.g),c.b); return c/(1.-.6*m*m); }
float shading(vec2 uv){
  float r2=r2n(uv);
  float v=1.; 
  if(uVignette!=0.){ float f=1./(1.+max(uVignette,0.)*1.35*r2); v=f*f; if(uVignette<0.) v=1.-uVignette*r2; }
  if(uFlash>0.){ float r=length((uv-vec2(.5,.47))*uAsp); v*=mix(1., mix(1.75,.16,smoothstep(.08,.78,r)), uFlash); }
  return v;
}
`

/** Reads the source at full size whatever the output is: averaging a small light first would hide it from the halation threshold. */
export const GLOW_SRC = HEAD + '\n#define SRC(t,p) textureLod(t,p,0.)\n' + SCENE + `
uniform vec2 uPx; uniform int uTaps; uniform float uHalThr;
void main(){
  vec3 s=vec3(0.); float a=0.;
  for(int y=0;y<uTaps;y++) for(int x=0;x<uTaps;x++){
    vec2 uv=vUv+((vec2(x,y)+.5)/float(uTaps)-.5)*uPx;
    vec3 c=expandHi(toLin(encAt(lens(uv,1.))))*uGain;
    float m=max(max(c.r,c.g),c.b);
    c*=1.+1.6*smoothstep(1.1,2.5,m);
    s+=c; a+=1.6*smoothstep(uHalThr,2.4,lum(c)*.55+c.r*.45)*min(m,6.);
  }
  float n=float(uTaps*uTaps), sh=shading(vUv)*fishMask(vUv);
  o=pk(vec4(s/n*sh, a/n*sh));
}`

/** 13-tap downsample; stable under motion, so highlights do not shimmer in video. */
export const DOWN = HEAD + `
uniform sampler2D uTex; uniform vec2 uPx;
vec4 t(float x,float y){ return un(texture(uTex, vUv+vec2(x,y)*uPx)); }
void main(){
  vec4 c=t(0.,0.)*.125;
  c+=(t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.))*.125;
  c+=(t(-2.,0.)+t(2.,0.)+t(0.,-2.)+t(0.,2.))*.0625;
  c+=(t(-2.,-2.)+t(2.,-2.)+t(-2.,2.)+t(2.,2.))*.03125;
  o=pk(c);
}`

export const UP = HEAD + `
uniform sampler2D uTex, uFine; uniform vec2 uPx; uniform float uMix;
vec4 t(float x,float y){ return un(texture(uTex, vUv+vec2(x,y)*uPx)); }
void main(){
  vec4 c=t(0.,0.)*.25+(t(-1.,0.)+t(1.,0.)+t(0.,-1.)+t(0.,1.))*.125+(t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.))*.0625;
  o=pk(mix(un(texture(uFine,vUv)), c, uMix));
}`

/** Directional blur used for anamorphic flares, star filters and CCD smear. */
export const STREAK = HEAD + `
uniform sampler2D uTex, uLocal; uniform vec2 uDir; uniform float uFall, uThr; uniform vec3 uTint;
void main(){
  vec3 s=vec3(0.); float w=0.;
  for(int i=-9;i<=9;i++){
    float k=exp(-abs(float(i))*uFall);
    vec3 c=un(texture(uTex, vUv+uDir*float(i))).rgb;
    // Only lights brighter than their surroundings streak; a bright sky must not.
    if(uThr>0.){ c=max(c-un(texture(uLocal,vUv+uDir*float(i))).rgb*1.5,0.); c*=smoothstep(uThr*.35,uThr,min(max(max(c.r,c.g),c.b),lum(c)*1.8)); }
    s+=c*k; w+=k;
  }
  o=pk(vec4(s/w*uTint,1.));
}`

export const FILM = HEAD + SCENE + `
uniform sampler2D uGlowT, uGlowW, uStreak, uGrain;
uniform sampler3D uLut;
uniform float uLutN, uIntensity;
uniform uint uSeed, uFrame;
uniform float uCa, uSoft, uSoftEdge, uSharp, uRad, uPrism, uPxH;
uniform float uHl, uSh, uContrast, uWhites, uBlacks, uFade, uSat, uVib;
uniform float uBloom, uDiffuse, uHal, uStreakAmt; uniform vec3 uHalTint;
uniform float uLeak, uLeakOdds, uLeakHue, uDust, uScratch;
uniform float uGrainAmt, uGrainCells, uGrainCol; uniform vec3 uGrainResp;
uniform float uChroma, uBits;
uniform float uGel; uniform vec3 uGelA, uGelB; uniform vec2 uGelDir;

vec3 lookup(vec3 x){
  // Tetrahedral: greys stay exactly on the cube's diagonal, where box interpolation would ripple into rings in a smooth sky.
  vec3 u=clamp(log2(48.*max(x,0.)+1.)/9.172427,0.,1.)*(uLutN-1.);
  vec3 b=min(floor(u),uLutN-2.), f=u-b;
  vec3 g=step(f.yzx,f.xyz), l=1.-g;
  ivec3 i=ivec3(b), i1=ivec3(min(g.xyz,l.zxy)), i2=ivec3(max(g.xyz,l.zxy));
  float hi=max(max(f.x,f.y),f.z), lo=min(min(f.x,f.y),f.z), mid=f.x+f.y+f.z-hi-lo;
  return texelFetch(uLut,i,0).rgb*(1.-hi)+texelFetch(uLut,i+i1,0).rgb*(hi-mid)+texelFetch(uLut,i+i2,0).rgb*(mid-lo)+texelFetch(uLut,i+1,0).rgb*lo;
}
vec3 leaks(vec2 uv){
  // Light that got in around the back door: it starts at an edge, burns out there and dies away red.
  vec3 s=vec3(0.);
  if(h1(uSeed*13u+5u)>uLeakOdds) return s;
  vec3 far=mix(vec3(1.,.13,.03), vec3(.8,.07,.4), clamp(uLeakHue,0.,1.)), near=vec3(1.,.5,.1);
  far=mix(far, vec3(.12,.5,1.), clamp(-uLeakHue,0.,1.)); near=mix(near, vec3(.7,.95,1.), clamp(-uLeakHue,0.,1.));
  for(uint i=0u;i<2u;i++){
    uint k=uSeed*7u+i*101u;
    if(i>0u&&h1(k+9u)>.4) continue;
    float side=floor(h1(k)*5.); // the long edges leak most often
    vec2 q=side<2.?vec2(uv.y*uAsp.y,uv.x*uAsp.x): side<3.?vec2(uv.y*uAsp.y,(1.-uv.x)*uAsp.x): side<4.?vec2(uv.x*uAsp.x,uv.y*uAsp.y):vec2(uv.x*uAsp.x,(1.-uv.y)*uAsp.y);
    float n=vnoise(vec2(q.x*2.1,float(i)*7.+.5),k)*.65+vnoise(vec2(q.x*6.,q.y*3.+9.),k+1u)*.35;
    float deep=(.10+.30*h1(k+2u))*(.45+1.1*n);
    float part=h1(k+3u)<.45?1.:exp(-pow(abs(q.x-h1(k+4u)*1.1)/(.22+.3*h1(k+5u)),3.));
    float I=part*(.7+.5*h1(k+6u))*exp(-pow(q.y/deep,1.7));
    s+=far*I+near*I*I*I*.8;
  }
  return s;
}
vec2 dust(vec2 uv){ // x = light specks, y = dark specks
  vec2 p=uv*uAsp; vec2 r=vec2(0.);
  for(uint l=0u;l<2u;l++){
    float g=l==0u?9.:26.; vec2 c=floor(p*g); ivec2 q=ivec2(c); uint s=uFrame*31u+l*977u;
    float v=h2(q,s);
    if(v<uDust*(l==0u?.16:.10)){
      vec2 ctr=vec2(h2(q,s+1u),h2(q,s+2u))*.7+.15; vec2 d=fract(p*g)-ctr;
      float a=h2(q,s+3u)*6.283; d=mat2(cos(a),-sin(a),sin(a),cos(a))*d; d.x*=mix(1.,.35,h2(q,s+4u));
      d+=(vnoise(p*g*6.,s)-.5)*.06;
      float rad=(l==0u?.018:.035)*(1.+2.*h2(q,s+5u));
      float m=1.-smoothstep(rad*.6,rad*1.3,length(d));
      if(h2(q,s+6u)<.72) r.x=max(r.x,m); else r.y=max(r.y,m);
    }
  }
  if(uDust>.25) for(uint i=0u;i<2u;i++){ // fibres
    uint s=uFrame*17u+i*53u; if(h1(s)>uDust*.75) continue;
    vec2 c=vec2(h1(s+1u),h1(s+2u))*uAsp; float a=h1(s+3u)*6.283; vec2 d=mat2(cos(a),-sin(a),sin(a),cos(a))*(p-c);
    float len=.02+.05*h1(s+4u); float y=d.y-(h1(s+5u)-.5)*26.*d.x*d.x-.004*sin(d.x*90.);
    r.x=max(r.x,(1.-smoothstep(.0006,.0018,abs(y)))*(1.-smoothstep(len*.9,len,abs(d.x)))*.85);
  }
  return r;
}
void main(){
  vec2 uv=vUv; float r2=r2n(uv);
  // --- lens ---
  float ca=uCa*.011*(.25+r2);
  vec3 c;
  if(uCa>0.) c=vec3(encAt(lens(uv,1.-ca)).r, encAt(lens(uv,1.)).g, encAt(lens(uv,1.+ca)).b);
  else c=encAt(lens(uv,1.));
  float soft=clamp(uSoft+uSoftEdge*smoothstep(.12,1.,r2),0.,1.);
  if(soft>0.||uSharp>0.){
    float a0=h2(ivec2(gl_FragCoord.xy),3u)*6.283; vec3 b=vec3(0.);
    float R=uRad*(1.+uSoftEdge*2.5*r2);
    for(int i=0;i<8;i++){ float a=a0*step(.004,uRad)+float(i)*.7854; b+=encAt(lens(uv+vec2(cos(a),sin(a))*R*((i&1)==0?1.:.55)/uAsp,1.)); }
    b*=.125;
    vec3 hi=c-b;
    c=mix(c,b,soft)+clamp(hi*uSharp*2.2,-.18,.18);
  }
  if(uPrism>0.){
    vec3 g=vec3(0.);
    for(int i=0;i<3;i++){
      float a=float(i)*2.0944+.6; vec2 d=vec2(cos(a),sin(a))*.17*uPrism/uAsp; vec2 q=(uv-.5)*.94+.5;
      g+=vec3(encAt(lens(q+d*.88,1.)).r, encAt(lens(q+d,1.)).g, encAt(lens(q+d*1.12,1.)).b);
    }
    float w=smoothstep(.02,.55,r2)*.78*min(uPrism*1.4,1.);
    c=mix(c, max(g/3., c*.35), w);
  }
  c=clamp(c,0.,1.);
  // --- light reaching the film ---
  vec3 x=expandHi(toLin(c))*uGain;
  float fm=fishMask(uv);
  x*=shading(uv)*fm;
  vec4 gt=un(texture(uGlowT,uv)), gw=un(texture(uGlowW,uv));
  if(uHl!=0.||uSh!=0.){
    float L=log2(max(mix(lum(x),lum(gt.rgb),.65),1e-4)/.18);
    x*=exp2(uHl*1.7*smoothstep(-.6,2.6,L)+uSh*1.9*(1.-smoothstep(-4.2,.4,L)));
  }
  if(uGel>0.) x*=mix(vec3(1.), mix(uGelA,uGelB,smoothstep(.12,.88,dot(uv-.5,uGelDir)+.5)), uGel);
  x=mix(x, gt.rgb*.45+gw.rgb*.55, clamp(uDiffuse*.55,0.,.9));
  // Scattered light is taken from the picture, not added to it, so only real highlights glow.
  x=mix(x,gw.rgb,min(uBloom*.09,.5)); x+=max(gw.rgb-.9,0.)*uBloom*.4;
  float halo=gt.a*.6+gw.a*.55;
  // Light bounced off the film base shows around a highlight, not inside it: there the layer is already spent.
  x+=uHalTint*halo*uHal*.62*(1.-.94*smoothstep(.45,1.7,max(lum(x),x.r*.8)));
  x+=un(texture(uStreak,uv)).rgb*uStreakAmt;
  if(uLeak>0.) x+=leaks(uv)*uLeak*1.9;
  // --- film ---
  vec3 y=lookup(x);
  if(uIntensity<1.){ // unprocessed rendition of the same exposure
    float m=max(max(x.r,x.g),x.b); vec3 d=toSrgb(m>1e-4? x/m*(sqrt(1.+2.4*m*m)-1.)/(1.2*m) : x);
    y=mix(min(d,1.),y,uIntensity);
  }
  // --- print adjustments ---
  y+=uContrast*1.8*y*(1.-y)*(y-.46);
  y+=uWhites*.24*y*y*y+uBlacks*.2*(1.-y)*(1.-y)*(1.-y);
  y=mix(y, y*.8+.115, uFade);
  float l=lum(y), mx=max(max(y.r,y.g),y.b), mn=min(min(y.r,y.g),y.b);
  y=mix(vec3(l), y, 1.+uSat+uVib*(1.-smoothstep(0.,.65,mx-mn)));
  y=clamp(y,0.,1.); l=clamp(lum(y),0.,1.);
  // --- emulsion ---
  if(uGrainAmt>0.){
    vec2 off=vec2(h1(uFrame*3u+1u),h1(uFrame*3u+2u)), off2=vec2(h1(uFrame*5u+3u),h1(uFrame*5u+4u));
    vec2 gp=uv*uAsp*uGrainCells/170.;
    vec3 g=(texture(uGrain,gp+off).rgb+texture(uGrain,mat2(.8,.6,-.6,.8)*gp*1.31+off2).gbr-1.)*1.3;
    g+=(texture(uGrain,mat2(.6,-.8,.8,.6)*gp*.47+off2.yx).brg-.5)*.32; // grains gather in loose clumps
    g=mix(vec3(g.r+g.g+g.b)*.58, g, uGrainCol*.6);
    g-=(g*g-.12)*.35; // dark specks are smaller and denser than light ones
    float amp=l<.5?mix(uGrainResp.x,uGrainResp.y,l*2.):mix(uGrainResp.y,uGrainResp.z,l*2.-1.);
    // Bare paper and solid black hold no visible grain; it lives in the tones between.
    vec3 room=pow(clamp(4.*y*(1.-y),0.,1.), vec3(.55));
    y+=g*pow(uGrainAmt,1.45)*amp*.27*(.1+.9*room)*fm;
  }
  if(uChroma>0.){
    vec2 np=uv*uAsp*2.1; vec2 off=vec2(h1(uFrame*11u),h1(uFrame*13u+1u));
    vec3 n=texture(uGrain,np+off).rgb-.5, f=texture(uGrain,np*2.7-off).rgb-.5;
    n-=dot(n,vec3(.333));
    y+=(n*1.5+vec3(f.g)*.6)*uChroma*.5*mix(1.,.12,smoothstep(.05,.7,l));
  }
  if(uBits<8.){ float q=exp2(uBits)-1.; y=floor(y*q+h2(ivec2(gl_FragCoord.xy),uFrame))/q; }
  if(uScratch>0.) for(uint i=0u;i<3u;i++){ // gate scratches hold position for a few frames
    uint s=(uFrame/6u)*19u+i*7u; if(h1(s)>uScratch) continue;
    float X=h1(s+1u)+.0015*sin(uv.y*9.+float(i)); float d=abs(uv.x-X)*uAsp.x;
    y=mix(y, vec3(h1(s+3u)<.7?.92:.05), (1.-smoothstep(.0004,.0014,d))*.5*vnoise(vec2(uv.y*14.,2.),s));
  }
  if(uDust>0.){ vec2 d=dust(uv); y=mix(y,vec3(.95,.93,.88),d.x*.85); y=mix(y,vec3(.04),d.y*.75); }
  y+=(h2(ivec2(gl_FragCoord.xy),uFrame+77u)-.5)/255.;
  o=vec4(clamp(y,0.,1.)*mix(fm,1.,step(.999,fm)),1.);
}`

export const TAPE = HEAD + `
uniform sampler2D uTex; uniform uint uFrame;
uniform float uLinePx; // output pixels per tape line
uniform float uLines,uLuma,uChromaBw,uBleed,uJit,uTrack,uNoise,uHead,uDrop,uScan,uRing;
const mat3 Y=mat3(.299,.596,.211, .587,-.274,-.523, .114,-.322,.312);
const mat3 R=mat3(1.,1.,1., .956,-.272,-1.106, .621,-.647,1.703);
void main(){
  vec2 uv=vUv; float ln=floor(uv.y*uLines); int li=int(ln);
  float fy=(ln+.5)/uLines; uv.y=mix(uv.y,fy,.75);
  float t=float(uFrame);
  // time-base error: per-line jitter over a slow wander
  uv.x+=(h2(ivec2(li,7),uFrame)-.5)*uJit*.0035+(vnoise(vec2(uv.y*6.,t*.35),5u)-.5)*uJit*.006;
  // tracking band drifting up the frame
  float ty=fract(1.1-t*.0041-h1(uFrame/240u)*.4), band=exp(-pow((uv.y-ty)/.045,2.))*uTrack;
  uv.x+=band*(vnoise(vec2(uv.y*42.,t),9u)-.35)*.09;
  // head-switching noise along the bottom edge
  float hs=uHead*smoothstep(1.-.032,1.-.012,uv.y);
  uv.x+=hs*(.05+.10*(uv.y-.968)/.032)+hs*(h2(ivec2(li,3),uFrame)-.5)*.05;
  float dx=1./uLuma, dc=1./uChromaBw;
  float y=0.,wy=0.; vec2 iq=vec2(0.); float wc=0.;
  for(int i=-3;i<=3;i++){ float f=float(i)*.5, w=exp(-f*f*1.6); y+=(Y*texture(uTex,uv+vec2(f*dx,0.)).rgb).x*w; wy+=w; }
  for(int i=-5;i<=5;i++){ float f=float(i)*.45, w=exp(-f*f*.8); iq+=(Y*texture(uTex,uv+vec2(f*dc-uBleed*.006,0.)).rgb).yz*w; wc+=w; }
  y/=wy; iq/=wc;
  float wide=(Y*texture(uTex,uv-vec2(dx*2.2,0.)).rgb).x; y+=(y-wide)*uRing; // edge ringing trails to the right
  vec2 np=vec2(uv.x*uLuma*.55,ln);
  float n=vnoise(np+vec2(h1(uFrame)*91.,0.),uFrame), n2=vnoise(np*vec2(.18,.5)+vec2(h1(uFrame+3u)*37.,0.),uFrame+5u);
  y+=((n-.5)*.75+(n2-.5)*.5)*uNoise*mix(.32,.12,y);
  iq+=(vec2(vnoise(np*vec2(.12,.4),uFrame+11u),vnoise(np*vec2(.12,.4),uFrame+12u))-.5)*uNoise*.15;
  y+=band*(h2(ivec2(int(uv.x*260.),li),uFrame)-.35)*.55; iq*=1.-band*.7;
  if(hs>0.){ y=mix(y,h2(ivec2(int(uv.x*200.),li),uFrame+2u)*.8,hs*.55); iq*=1.-hs*.6; }
  float d=h2(ivec2(li,int(uv.x*7.)),uFrame+21u);
  if(d<uDrop*.0045){ float x=fract(uv.x*7.); y=mix(y,.95,smoothstep(0.,.06,x)*(1.-smoothstep(.1,.75,x))*.85); }
  vec3 c=R*vec3(y,iq);
  c*=1.-uScan*.16*smoothstep(1.2,1.9,uLinePx)*mod(ln+float(uFrame&1u),2.);
  o=vec4(clamp(c,0.,1.),1.);
}`

export const COMPOSE = HEAD + `
uniform sampler2D uTex,uOver; uniform vec4 uWin; uniform float uHasOver;
void main(){
  vec2 p=(vUv-uWin.xy)/uWin.zw; vec3 c=vec3(0.);
  if(p.x>=0.&&p.y>=0.&&p.x<=1.&&p.y<=1.) c=texture(uTex,p).rgb;
  if(uHasOver>0.){ vec4 v=texture(uOver,vUv); c=c*(1.-v.a)+v.rgb; }
  o=vec4(c,1.);
}`
