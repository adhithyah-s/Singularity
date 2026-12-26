uniform vec3 center;
uniform float kind;
uniform float heat;
uniform vec3 pigment,variation;
uniform float frost;
uniform vec3 companion,fillLight;
uniform float moon;
uniform vec4 casterA,casterB;

// Apparent disk overlap seen from this surface point. The partial phase
// uses the areas of the two circular segments at the common chord.
float obscured(vec4 caster,vec3 L){
  if(caster.w<=0.||sunSpread<=0.)return 0.;
  vec3 delta=caster.xyz-p;
  if(dot(delta,L)<=0.)return 0.;
  float inv=1./max(.0001,length(delta)*sunSpread);
  float r=caster.w*inv,d=length(cross(delta,L))*inv;
  if(d>=1.+r)return 0.;
  if(d<=abs(1.-r))return min(1.,r*r);
  float chord=(d*d+1.-r*r)/(2.*d);
  float lens=acos(clamp(chord,-1.,1.))+r*r*acos(clamp((d-chord)/r,-1.,1.))
             -d*sqrt(max(0.,1.-chord*chord));
  return clamp(lens/3.14159265,0.,1.);
}

// Scatter bowls in object-space cells. Each raised rim fits inside its cell,
// so the same feature crosses the longitude seam and rotates with the moon.
float craters(vec3 point){
  vec3 h=fract(floor(point)*vec3(.1031,.11369,.13787));
  h+=dot(h,h.yzx+19.19);
  vec3 seed=fract((h.xxy+h.yzz)*h.zyx);
  float r=length(fract(point)-.5+.26*(seed-.5))/(.13+.168*seed.x);
  float bowl=1.-smoothstep(.24,.94,r);
  float rim=1.-smoothstep(.0,.25,abs(r-.96));
  return .56*rim-bowl;
}
vec3 satellite(vec3 q,vec4 field,vec3 n,vec3 L){
  vec3 terrain=q+.048*(field.rbg-.5);
  vec3 skew=reflect(terrain,normalize(vec3(.62,-.32,.48)));
  float pits=craters(4.3*skew+5.83)+.45*craters(terrain.zxy*11.3+18.4)+.21*craters(skew.yzx*26.4+8.);
  float maria=smoothstep(.335,.654,field.r+.23*(field.b-.5));
  float h=.27*pits+.5*field.r+.18*field.b+.065*field.a;
  vec3 basalt=moon<1.5?vec3(.27,.162,.108):vec3(.15,.23,.33);
  vec3 crust=moon<1.5?vec3(.91,.77,.54):vec3(.83,.945,1.);
  return mix(basalt,crust,maria)*(.8+.38*field.b+.24*pits)*relief(n,L,h*.055);
}

// Elliptical vortices bend the same latitudes and fine material that form
// the surrounding jets. Project onto tangent planes to avoid a date line.
vec3 swirl(vec3 q,vec3 axis,float size,float spin){
  vec3 east=normalize(cross(vec3(0.,1.,0.),axis));
  vec3 north=cross(axis,east);
  vec2 offset=vec2(dot(q,east),dot(q,north)*1.86)/size;
  float r2=dot(offset,offset);
  float angle=spin*exp(-r2)*smoothstep(.4,.9,dot(q,axis));
  vec2 delta=(mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*offset-offset)*size;
  return normalize(q+east*delta.x+north*(delta.y/1.86));
}
vec3 giant(vec3 q,vec3 dark,vec3 mid,vec3 bright,float rate){
  q=swirl(q,normalize(vec3(-.31,.19,1.)),.332,5.6);
  q=swirl(q,normalize(vec3(.85,-.35,-.52)),.226,-4.7);
  q=swirl(q,normalize(vec3(-.8,.51,-.46)),.15,4.);
  float phase=weatherTime*rate;
  float drift=.29*phase+.13*sin(phase)*sin(q.y*21.);
  q.xz=mat2(cos(drift),sin(drift),-sin(drift),cos(drift))*q.xz;
  vec4 flow=climateAt(q);
  float lat=q.y+.084*(flow.r-.5)+.026*(flow.b-.5);
  float blur=min(1.,24.*fwidth(lat));
  float jet=.48+.21*sin(lat*22.+.5)+.14*sin(lat*61.);
  jet+=(1.-blur)*(.083*sin(lat*147.+flow.g)+.047*sin(lat*274.));
  jet+=.23*(flow.g-.5)+.15*(flow.b-.5);
  vec3 bands=mix(dark,mid,smoothstep(.15,.54,jet));
  return mix(bands,bright,smoothstep(.53,.82,jet));
}

vec3 volcanic(vec4 field,float h,float level){
  float seam=abs(h-level);
  float blur=min(.085,.48*fwidth(h));
  float channel=1.-smoothstep(.002,.011+blur,seam);
  float glow=exp(-seam*29.);
  float hot=smoothstep(.29,.76,field.g+.22*(field.b-.5));
  return (vec3(1.85,.44,.038)*channel*.011/(.011+blur)+vec3(.61,.063,.003)*glow)*(.09+hot);
}

void main(){
  vec3 n=normalize(p-center);
  vec3 L=normalize(sun-p);
  vec3 V=normalize(cameraPosition-p);
  float mu=clamp(dot(n,V),0.,1.);
  float d=dot(n,L);
  vec3 local=surfaceFrame*n;
  float eclipse=(1.-obscured(casterA,L))*(1.-obscured(casterB,L));
  float transmission=eclipse;
  vec4 field=climateAt(local);
  vec3 air,albedo,emission=vec3(0.);
  if(moon>0.){
    air=vec3(0.);
    albedo=satellite(local,field,n,L);
  }else if(weatherMode>2.5){
    air=vec3(1.,.23,.04);
    albedo=lavaWorld(local,n,L,field,emission);
  }else if(kind<.5){
    float h=field.r+.24*(field.b-.5)+.057*(field.a-.5);
    float shelf=smoothstep(.42,.66,h);
    float ash=smoothstep(.32,.72,field.b);
    air=vec3(1.,.31,.06);
    albedo=mix(vec3(.076,.033,.028),vec3(.83,.37,.142),shelf);
    albedo=mix(albedo,vec3(.81,.64,.49),ash*shelf*.79)*relief(n,L,.021*h);
    emission=volcanic(field,h,.513)+vec3(.4,.028,.002)*pow(field.g,4.);
  }else if(kind<1.5){
    air=vec3(.14,.57,1.);
    float glint;
    albedo=oceanWorld(n,V,L,local,field,glint);
    transmission*=ringLight(local,L);
    emission=vec3(1.,.84,.57)*glint*transmission+aurora(local,d,mu);
  }else if(kind<2.5){
    air=vec3(.29,.81,1.);
    if(weatherMode>1.5){
      air=vec3(.93,.44,.24);
      albedo=cyclone(local,n,L,emission);
    }else{
      albedo=giant(local,vec3(.022,.082,.22),vec3(.125,.58,.74),vec3(.99,.925,.76),.092);
      if(weatherMode>.5){
        float oval=abs(dot(local,vec3(-.17365,.9848,0.)));
        float shine=exp(-abs(oval-.825)*16.)*(1.-smoothstep(-.36,.06,d));
        emission=vec3(.026,.16,.15)*shine*(.43+.87*field.g);
      }else emission=aurora(local,d,mu)*.71;
    }
  }else{
    // The seed determines geography and type. Only the climate tracks distance.
    vec3 q=normalize(local+(.19+.25*variation.x)*(field.brg-.5));
    vec4 rock=climateAt(q);
    float h=mix(rock.r,field.b,.12+.36*variation.y)+.058*(rock.a-.5);
    float level=.44+.16*variation.z;
    vec3 bright=mix(pigment,vec3(1.),.22+.32*frost);
    if(variation.y>.72){
      albedo=giant(q,pigment*.24,pigment*.87,bright,.04+.056*variation.x);
    }else{
      float high=smoothstep(level-.087,level+.13,h);
      vec3 basalt=mix(vec3(.017,.011,.013),pigment,.13+.88*high);
      vec3 ice=mix(pigment*.51,bright,high);
      albedo=mix(basalt,ice,frost)*relief(n,L,h*.022);
      float snow=smoothstep(.91-.43*frost,1.,abs(local.y)+.29*(h-.5));
      albedo=mix(albedo,bright,snow*frost);
      if(variation.y<.36){
        emission=volcanic(rock,h,level)*pow(1.-frost,3.)*(.65+heat);
      }else{
        float vapor=cloudCover(n,V)*(.21+.61*frost);
        albedo=mix(albedo,bright,vapor);
      }
    }
    air=mix(pigment,bright,.3);
    emission+=albedo*(.27+.15*frost+heat*.2)+pigment*(.07+.085*frost)*heat;
  }
  float limb=pow(1.-mu,3.);
  float daylight=smoothstep(-.17,.27,d)*eclipse;
  float key=kind>2.5&&moon==0.?(.83-.35*frost-.21*heat):1.;
  vec3 ambient=kind<2.5?vec3(.11,.15,.21):vec3(.046,.069,.11);
  vec3 col=albedo*(ambient+key*transmission*vec3(1.42,1.28,1.13)*pow(max(0.,d),.62));
  col+=air*(.12*exp(-abs(d)*7.)+limb*(.35+.8*daylight));
  if(fillLight.r>0.){
    float fill=max(0.,dot(n,normalize(companion-p)));
    col+=fillLight*(albedo*pow(fill,.7)+air*limb*fill*.68);
  }
  if(moon==0.)col+=vec3(1.,.83,.62)*daylight*pow(1.-mu,8.)*.76;
  col+=emission;
  gl_FragColor=vec4(col,1.);
}
