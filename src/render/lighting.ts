import * as T from 'three'

// The art shaders author their palettes in sRGB. Keep those values (including
// overbright highlights on float targets) until the optical pass. Accumulate
// light in linear space and convert once, on the way to the display.
export function lighting(renderer:T.WebGLRenderer){
  const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  const frame=new T.WebGLRenderTarget(1,1,{type})
  const glow=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type})
  const blur=glow.clone()
  const geometry=new T.PlaneGeometry(2,2)
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
  const scene=new T.Scene()
  const step=new T.Vector2()
  const uniforms={image:{value:frame.texture},bloom:{value:blur.texture},pixel:{value:step},amount:{value:0}}
  function pass(fragment:string){
    return new T.ShaderMaterial({
      uniforms,depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`
        varying vec2 coord;
        uniform sampler2D image,bloom;
        uniform vec2 pixel;
        uniform float amount;
        vec3 lightAt(vec2 p){
          vec3 c=clamp(texture2D(image,p).rgb,0.,3.);
          // Cubic approximation of the display palette's inverse transfer.
          return max(c/12.92,c*(c*(c*.305306+.682171)+.012523));
        }
      `+fragment
    })
  }
  // Filter at half size. The bright pass ignores the sky and dim trails.
  const bright=pass(`
    vec3 extract(vec2 p){
      vec3 c=lightAt(p);
      return min(c,vec3(2.))*smoothstep(.31,.84,dot(c,vec3(.30,.60,.10)));
    }
    void main(){
      vec2 d=vec2(pixel.x,0.);
      vec3 v=extract(coord)*.24;
      v+=.26*(extract(coord-1.36*d)+extract(coord+1.36*d));
      v+=.12*(extract(coord-3.22*d)+extract(coord+3.22*d));
      gl_FragColor=vec4(v,1.);
    }`)
  const vertical=pass(`
    void main(){
      vec2 d=vec2(0.,pixel.y);
      vec3 v=texture2D(image,coord).rgb*.24;
      v+=.26*(texture2D(image,coord-1.36*d).rgb+texture2D(image,coord+1.36*d).rgb);
      v+=.12*(texture2D(image,coord-3.22*d).rgb+texture2D(image,coord+3.22*d).rgb);
      gl_FragColor=vec4(v,1.);
    }`)
  const composite=pass(`
    void main(){
      vec3 c=lightAt(coord);
      // Suppress spill into the horizon and preserve the eclipse silhouette.
      vec3 halo=texture2D(bloom,coord).rgb;
      c+=halo*amount*smoothstep(0.,.025,dot(c,vec3(.33)));
      vec3 high=max(vec3(0.),c-.66);
      c=min(c,vec3(.66))+.34*(1.-exp(-high*3.8));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`)
  const quad=new T.Mesh(geometry,bright)
  quad.frustumCulled=false
  scene.add(quad)
  function draw(material:T.ShaderMaterial,input:T.WebGLRenderTarget,output:T.WebGLRenderTarget|null){
    uniforms.image.value=input.texture
    quad.material=material
    renderer.setRenderTarget(output)
    renderer.render(scene,camera)
  }
  return {
    begin(detail:number){
      const {width,height}=renderer.domElement
      frame.setSize(width,height)
      const divisor=detail===0?4:2
      const w=Math.ceil(width/divisor),h=Math.ceil(height/divisor)
      glow.setSize(w,h)
      blur.setSize(w,h)
      step.set(1/w,1/h)
      renderer.setRenderTarget(frame)
    },
    finish(zoom:number,reduced:boolean){
      uniforms.amount.value=(reduced ? .085:.145)/Math.max(1,zoom)
      draw(bright,frame,glow)
      draw(vertical,glow,blur)
      draw(composite,frame,null)
    },
    dispose(){
      geometry.dispose()
      for(const item of [bright,vertical,composite,frame,glow,blur])item.dispose()
    }
  }
}
