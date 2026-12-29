import { circularSpeed,contactRadius,displayRadius,softening, type Body, type Vector } from './gravity'
import { planets } from './firstLight'
import { horizonRadius,initialHoleMass,origin } from './horizon'

export const maxBodies=48
export const replayLimit=128
export const holdMs=180
export const fullGrowthMs=1500
export const growth=(ms:number)=>Math.max(0,Math.min(1,(ms-holdMs)/(fullGrowthMs-holdMs)))

export { displayRadius }

export function placementError(bodies:readonly Body[],body:Body,ignore=-1,limit=maxBodies){
  if(body.hole&&bodies.some(b=>b.hole&&b.id!==ignore)) return 'Only one black hole at a time'
  if(ignore<0 && bodies.length>=limit) return 'System full · '+limit+' bodies'
  const [x,y,z]=body.position
  if(![x,y,z,...body.velocity,body.mass,body.radius].every(Number.isFinite)||body.mass<=0||body.radius<=0) return 'Invalid placement'
  for(const other of bodies){
    if(other.id===ignore) continue
    const p=other.position
    const distance=Math.hypot(x-p[0],y-p[1],z-p[2])
    const contact=displayRadius(body)+displayRadius(other)
    // Deliberate drops snap just inside contact. Preserve the guard
    // against releasing a body deep inside the primary.
    if(ignore>=0&&(other.id!==0||distance>=contactRadius(body,other)*.99999)) continue
    if(distance<contact){
      return other.hole?'Too close to the black hole':other.id===0?'Too close to the Sun':other.star?'Too close to another star':'Too close to another planet'
    }
  }
  return ''
}

// A prograde tangent perpendicular to the star-relative position. Near
// the pole, use a different reference axis to avoid a zero cross product.
export function orbitVelocity(star:Body,body:Body):Vector{
  if(!star.mass) return [0,0,0]
  const [x,y,z]=body.position.map((v,k)=>v-star.position[k])
  const tangent=Math.hypot(x,z)>1e-6?[z,0,-x]:[-y,x,0]
  const speed=circularSpeed(star.mass+body.mass,Math.hypot(x,y,z))
  const scale=speed/Math.max(1e-12,Math.hypot(...tangent))
  return tangent.map((v,k)=>v*scale+star.velocity[k]) as Vector
}

// Orbit assist specifies relative speed. Share the recoil in the original
// center-of-mass frame so a massive companion takes the smaller orbit.
// Apply the same shift to satellites and debris to preserve their local motion.
export function balanceStar(bodies:Body[],star:Body,rocks:Pick<Body,'velocity'>[]=[]){
  const previous=bodies.find(b=>b.id===star.id)
  const total=bodies.reduce((sum,b)=>sum+b.mass,0)
  if(!total||!star.star)return
  const fraction=star.mass/(previous?total:total+star.mass)
  for(let k=0;k<3;k++){
    const drift=previous?.velocity[k]??bodies.reduce((sum,b)=>sum+b.mass*b.velocity[k],0)/total
    const shift=(drift-star.velocity[k])*fraction
    for(const b of bodies)if(b!==previous)b.velocity[k]+=shift
    for(const rock of rocks)rock.velocity[k]+=shift
    star.velocity[k]+=shift
  }
}

export function newBlackHole(host:Body,id:number,position:Vector):Body{
  // Share the host's drift. Giving the hole circular launch speed here
  // put the Sun into a permanent binary whenever orbit assist was on.
  return {id,hole:true,mass:initialHoleMass,radius:horizonRadius(initialHoleMass),
    position,velocity:[...host.velocity]}
}

export function newPlanet(star:Body,id:number,position:Vector,ms:number):Body{
  const g=growth(ms)
  const radius=.012+.027*g
  const mass=.03*(radius/.015)**3
  const body:Body={id,radius,surfaceRadius:radius*22,mass,position,velocity:[0,0,0]}
  body.velocity=orbitVelocity(star,body)
  return body
}

const names=['Aster','Lyra','Solace','Ember','Nix','Zephyr','Lumen','Iris','Echo','Rune']

// Pick a reference for launch and guide drawing only. Integration still
// includes every pair. A moving companion can have its own satellites.
export function dominantStar(bodies:readonly Body[],body:Body){
  let best=origin,pull=-1
  for(const b of bodies){
    if((!b.star&&!b.hole)||b.id===body.id) continue
    const x=b.position[0]-body.position[0],y=b.position[1]-body.position[1],z=b.position[2]-body.position[2]
    const r2=x*x+y*y+z*z
    const value=b.mass*Math.sqrt(r2)/(r2+softening*softening)**1.5
    if(value>pull){best=b;pull=value}
  }
  return best
}
const starNames=['Sirius','Vega','Altair','Rigel','Deneb','Arcturus','Capella','Polaris']
export function bodyName(id:number,star=false,hole=false){
  if(hole) return 'Black hole'
  return star&&id>0?starNames[id-4]??'Star '+(id-3):planetName(id)
}

// Scaled main-sequence approximation. Continuous growth passes through
// solar mass and radius before reaching the blue-white end of the range.
export function newStar(primary:Body,id:number,position:Vector,ms:number):Body{
  const g=growth(ms)
  const ratio=.22+2.18*g*g
  const body:Body={id,star:true,mass:100*ratio,radius:1.5*ratio**.62,position,velocity:[0,0,0]}
  body.velocity=orbitVelocity(primary,body)
  return body
}
export const temperature=(mass:number)=>Math.round(5770*(mass/100)**.48/10)*10
export function planetName(id:number){return id===0?'Sun':planets[id-1]?.name??names[id-4]??'Nova '+(id-3)}

// Equal planets approach from opposite sides of a circular orbit's plane.
// Their shared tangential velocity carries the debris into orbit.
export function impactPair(star:Body,id:number){
  const mid=[-10,-3,10]
  const tangent=[-3,20,3]
  const speed=circularSpeed(star.mass,Math.hypot(...mid))/Math.hypot(...tangent)
  return [1,-1].map((sign,i)=>{
    const position=mid.map((x,k)=>star.position[k]+x+(k===1?0:sign*4.2)) as Vector
    const body=newPlanet(star,id+i,position,1450)
    body.velocity=tangent.map((v,k)=>star.velocity[k]+v*speed-(k===1?0:sign*1.85)) as Vector
    return body
  })
}
