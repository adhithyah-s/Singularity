uniform mat3 frame;
uniform vec3 light;
uniform float phase;
varying vec4 veil;

void main(){
  float second=float(gl_InstanceID%2);
  float pole=gl_InstanceID<2?1.:-1.;
  float a=uv.x*6.2831853;
  float t=phase*pole+second*1.43;
  // Integer harmonics keep the ends of each oval joined. Shear the
  // longitude before folding the curtain so crests curl back on themselves.
  float wave=3.*a+.61*t+1.1*sin(2.*a-.35*t);
  float fold=9.*a+1.65*sin(wave)+.85*t;
  float az=a+.083*sin(fold)+.022*sin(17.*a-t+sin(fold));
  float tilt=.65-.122*second+.074*sin(wave)+.046*cos(fold)+.012*sin(37.*a+2.*t);
  float envelope=.5+.5*sin(5.*a+.74*t+1.8*cos(wave));
  float altitude=.008+uv.y*(.112+.103*envelope+.024*sin(fold*2.));
  tilt-=.24*altitude;
  vec3 radial=vec3(sin(az)*sin(tilt),pole*cos(tilt),cos(az)*sin(tilt));
  // The magnetic pole is offset from the planet's rotation axis.
  radial.xy=mat2(.9848,.17365,-.17365,.9848)*radial.xy;
  vec3 dir=frame*radial;
  float sunlit=smoothstep(-.35,.19,dot(normalize(mat3(modelMatrix)*dir),light));
  float ribbon=(1.-.95*sunlit)*(1.-.51*second)*(.38+.62*envelope);
  veil=vec4(a+.012*sin(fold)+.009*t,uv.y,ribbon,second);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(dir*(1.+altitude),1.);
}
