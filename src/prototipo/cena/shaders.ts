// Shaders dos planetas: textura 100% procedural (ruído), sem imagens.
// Ruído simplex 3D: Ian McEwan / Ashima Arts (licença MIT, domínio público na
// prática), https://github.com/ashima/webgl-noise. Ruído celular: Stefan Gustavson (MIT).

const RUIDO = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+10.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
  return 105.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*snoise(p);p*=2.03;a*=.5;}return s;}
// distância à célula mais próxima (crateras)
float celular(vec3 p){
  vec3 i=floor(p),f=fract(p);float d=1.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
    vec3 g=vec3(x,y,z);vec3 o=fract(sin(vec3(dot(i+g,vec3(127.1,311.7,74.7)),dot(i+g,vec3(269.5,183.3,246.1)),dot(i+g,vec3(113.5,271.9,124.6))))*43758.5453);
    d=min(d,length(g+o-f));}
  return d;
}
`

export const VERTICE = /* glsl */ `
varying vec3 vObj; varying vec3 vNormal; varying vec3 vPos;
void main(){
  vObj=normalize(position);
  vNormal=normalize(mat3(modelMatrix)*normal);
  vec4 w=modelMatrix*vec4(position,1.);vPos=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`

const CABECALHO = /* glsl */ `
uniform vec3 uLuz; uniform float uTempo;
varying vec3 vObj; varying vec3 vNormal; varying vec3 vPos;
${RUIDO}
`

export const TERRA = /* glsl */ `${CABECALHO}
void main(){
  vec3 N=normalize(vNormal),V=normalize(cameraPosition-vPos);
  float h=fbm(vObj*1.5+3.1)+fbm(vObj*6.)*.12;
  float lat=abs(vObj.y);
  float terra=smoothstep(.06,.1,h);
  vec3 oceano=mix(vec3(.015,.06,.16),vec3(.04,.19,.36),smoothstep(-.4,.08,h));
  vec3 solo=mix(vec3(.11,.24,.09),vec3(.48,.40,.24),smoothstep(.05,.5,h+fbm(vObj*3.3)*.35-lat*.2));
  vec3 cor=mix(oceano,solo,terra);
  float gelo=smoothstep(.8,.87,lat+fbm(vObj*4.)*.07);
  cor=mix(cor,vec3(.9,.94,.97),gelo);
  float nuvem=smoothstep(.05,.55,fbm(vObj*2.4+vec3(uTempo*.006,0.,uTempo*.003))+fbm(vObj*9.)*.22);
  float luz=dot(N,uLuz),dif=max(luz,0.);
  float brilho=pow(max(dot(reflect(-uLuz,N),V),0.),48.)*(1.-terra)*(1.-nuvem)*.7;
  vec3 col=mix(cor,vec3(.96),nuvem*.85)*dif+brilho;
  float noite=smoothstep(.05,-.2,luz);
  float cidades=terra*(1.-gelo)*(1.-nuvem)*smoothstep(.45,.7,fbm(vObj*24.));
  col+=vec3(1.,.66,.3)*cidades*noite*.8;
  float borda=pow(1.-max(dot(N,V),0.),3.);
  col+=vec3(.32,.58,1.)*borda*(.08+smoothstep(-.3,.6,luz)*.9);
  gl_FragColor=vec4(col,1.);
}`

// Halo da atmosfera: esfera um pouco maior, só a borda, somando luz.
export const ATMOSFERA = /* glsl */ `${CABECALHO}
void main(){
  vec3 N=normalize(vNormal),V=normalize(cameraPosition-vPos);
  float borda=pow(1.-max(dot(N,V),0.),4.);
  float lado=smoothstep(-.25,.5,dot(N,uLuz));
  gl_FragColor=vec4(vec3(.3,.55,1.)*borda*lado*1.4,1.); // mistura aditiva
}`

export const LUA = /* glsl */ `${CABECALHO}
void main(){
  vec3 N=normalize(vNormal);
  float mar=smoothstep(.0,.3,fbm(vObj*1.2+7.));
  float base=.62-mar*.24+fbm(vObj*7.)*.08+snoise(vObj*40.)*.025;
  float c1=celular(vObj*6.),c2=celular(vObj*15.);
  float cratera=-smoothstep(.32,.0,c1)*.12+smoothstep(.3,.36,c1)*smoothstep(.42,.36,c1)*.1
               -smoothstep(.3,.0,c2)*.06+smoothstep(.28,.34,c2)*smoothstep(.4,.34,c2)*.05;
  vec3 cor=vec3(base+cratera)*vec3(1.,.98,.95);
  float dif=pow(max(dot(N,uLuz),0.),.8);
  gl_FragColor=vec4(cor*dif,1.);
}`

export const JUPITER = /* glsl */ `${CABECALHO}
void main(){
  vec3 N=normalize(vNormal),V=normalize(cameraPosition-vPos);
  float lat=vObj.y;
  float turb=fbm(vObj*vec3(2.,8.,2.)+vec3(uTempo*.003,0.,0.));
  float b=sin(lat*17.+turb*2.6),b2=sin(lat*43.+turb*4.);
  vec3 cor=mix(vec3(.93,.87,.76),vec3(.72,.53,.36),smoothstep(-.2,.7,b));
  cor=mix(cor,vec3(.5,.33,.22),smoothstep(.55,1.,b2)*.4);
  float lon=atan(vObj.z,vObj.x);
  vec2 q=vec2((lon-.6)*1.3,(asin(clamp(lat,-1.,1.))+.38)*3.);
  float r=length(q)+fbm(vObj*12.)*.05;
  cor=mix(cor,vec3(.74,.34,.2),smoothstep(.24,.12,r)*.9);
  cor=mix(cor,vec3(.95,.9,.82),smoothstep(.26,.24,r)*smoothstep(.2,.24,r)*.4);
  float dif=max(dot(N,uLuz),0.);
  float limbo=pow(max(dot(N,V),0.),.35);
  gl_FragColor=vec4(cor*dif*limbo,1.);
}`

export const SATURNO = /* glsl */ `${CABECALHO}
void main(){
  vec3 N=normalize(vNormal),V=normalize(cameraPosition-vPos);
  float lat=vObj.y;
  float turb=fbm(vObj*vec3(1.5,6.,1.5));
  float b=sin(lat*15.+turb*1.4);
  vec3 cor=mix(vec3(.94,.86,.66),vec3(.8,.68,.47),smoothstep(-.3,.8,b));
  cor=mix(cor,vec3(.62,.6,.5),smoothstep(.75,.95,abs(lat))*.5);
  float dif=max(dot(N,uLuz),0.);
  float limbo=pow(max(dot(N,V),0.),.3);
  gl_FragColor=vec4(cor*dif*limbo,1.);
}`

// Anéis: densidade em função do raio; sombra do planeta testada pelo raio de luz.
export const ANEIS_VERTICE = /* glsl */ `
varying vec3 vPos; varying vec3 vLocal;
void main(){vLocal=position;vec4 w=modelMatrix*vec4(position,1.);vPos=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`

export const ANEIS = /* glsl */ `
uniform vec3 uLuz; uniform vec3 uCentro; uniform float uRaio; uniform float uInterno; uniform float uExterno;
varying vec3 vPos; varying vec3 vLocal;
void main(){
  float t=(length(vLocal.xy)-uInterno)/(uExterno-uInterno);
  float d=.6+.22*sin(t*38.)+.14*sin(t*97.+1.)+.06*sin(t*151.+2.);
  d*=smoothstep(0.,.08,t)*smoothstep(1.,.9,t);
  d*=1.-smoothstep(.6,.62,t)*smoothstep(.68,.66,t)*.92; // divisão de Cassini
  d*=mix(.45,1.,smoothstep(.0,.35,t));
  vec3 cor=mix(vec3(.62,.54,.42),vec3(.93,.86,.7),smoothstep(.2,.8,t));
  vec3 p=vPos-uCentro;float bb=dot(p,uLuz),cc=dot(p,p)-uRaio*uRaio;
  float sombra=(bb<0.&&bb*bb-cc>0.)?.12:1.;
  gl_FragColor=vec4(cor*sombra*.9,clamp(d,0.,1.)*.85);
}`

export const ESTRELAS_VERTICE = /* glsl */ `
attribute float aTam; attribute float aFase; attribute vec3 aCor;
uniform float uTempo; uniform float uPixel;
varying vec3 vCor; varying float vBrilho;
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.);
  float pisca=.8+.2*sin(uTempo*(.6+aFase)+aFase*40.);
  vBrilho=pisca;vCor=aCor;
  gl_PointSize=clamp(aTam*uPixel*(260./-mv.z),1.,6.*uPixel);
  gl_Position=projectionMatrix*mv;
}`

export const ESTRELAS = /* glsl */ `
varying vec3 vCor; varying float vBrilho;
void main(){
  float d=length(gl_PointCoord-.5);
  float a=pow(smoothstep(.5,0.,d),2.2)*vBrilho;
  gl_FragColor=vec4(vCor*a,a);
}`
