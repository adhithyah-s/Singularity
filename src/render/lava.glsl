uniform sampler2D basaltMap;
uniform vec3 vents[4];
uniform float magmaTime;

// Keep the black plates fixed while hotter material wells up through them.
vec3 lavaWorld(vec3 local,vec3 n,vec3 L,vec4 field,out vec3 emission){
  vec4 rock=surfaceMap(basaltMap,local);
  float flow=weatherTime*.89;
  float ripple=.5+.5*sin(14.*rock.a+23.*rock.b-flow+1.5*sin(7.*local.x+flow*.6));
  float basin=rock.b+.12*(field.r-.5)+.09*(rock.a-.5);
  float activeZone=smoothstep(.36,.58,basin);
  float lava=1.-smoothstep(.36,.422,basin);
  float width=.012+.064*activeZone*activeZone;
  float aa=min(.1,.45*fwidth(rock.r));
  float split=1.-smoothstep(width*.24,width+aa,rock.r);
  float seams=1.-smoothstep(.006,.059+aa,rock.g);
  float fissure=split*width/(width+aa)*(.13+1.1*activeZone);
  fissure+=seams*.53*smoothstep(.28,.68,field.g)*(.1+.9*activeZone);
  float raft=smoothstep(.28,.5,rock.a+.3*rock.g+.09*ripple);
  float liquid=lava*(.28+raft*.67);
  float heat=max(fissure,liquid)*(.67+.39*ripple+.31*field.b);
  float spill=exp(-8.*rock.r)*(.11+.67*activeZone)+.54*lava;
  vec3 light=mix(vec3(1.64,.18,.009),vec3(2.,1.1,.31),smoothstep(.28,1.08,heat));
  emission=light*heat+vec3(.77,.075,.012)*spill;
  if(weatherMode>3.5){
    for(int i=0;i<4;i++){
      float r=length(local-vents[i])*(.9+.24*rock.a);
      float beat=.5+.5*cos(2.9*magmaTime+float(i)*1.68+.67*sin(1.71*magmaTime+float(i)*1.68));
      float core=1.-smoothstep(.022,.062,r);
      float rim=exp(-abs(r-.092)*125.);
      emission+=vec3(1.6,.51,.062)*(.55+beat)*(.91*core+.42*rim+.43*exp(-15.*r));
    }
  }
  float ash=smoothstep(.32,.78,field.r*.54+rock.a*.46);
  float height=.56*rock.a+.23*rock.g+.21*field.b;
  vec3 stone=mix(vec3(.061,.046,.049),vec3(.40,.35,.32),ash);
  return stone*(.67+.74*height)*relief(n,L,height*.045)*(1.-.83*liquid);
}