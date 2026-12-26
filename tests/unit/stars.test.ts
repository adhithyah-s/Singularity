import { expect,test } from 'vitest'
import { firstLightBodies } from '../../src/simulation/firstLight'
import { collisionStep,type Impact } from '../../src/simulation/collisions'
import { dominantStar,newStar,newPlanet,placementError,temperature } from '../../src/simulation/placement'
import { launch } from '../../src/simulation/throw'

test('a small assisted planet stays bound to a moving merged companion',()=>{
  const [sun]=firstLightBodies()
  const a=newStar(sun,4,[40,0,30],800)
  const b=newStar(sun,5,[41,0,30],800)
  const bodies=[sun,a,b]
  collisionStep(bodies,1/120,0,()=>{})
  expect(bodies).toHaveLength(2)
  const star=bodies[1]
  const [x,y,z]=star.position
  const p=newPlanet(sun,6,[x+4,y,z],190)
  const host=dominantStar(bodies,p)
  expect(host).toBe(star)
  launch(host,p,[0,0,0],true)
  bodies.push(p)
  let opposite=false
  for(let i=0;i<720;i++){
    collisionStep(bodies,1/120,i/120,()=>{})
    const d=p.position.map((v,k)=>v-star.position[k])
    if(d[0]<-3.9)opposite=true
    expect(Math.abs(Math.hypot(...d)-4)).toBeLessThan(.1)
  }
  expect(opposite).toBe(true)
})

test('a nearby companion dominates a launch without attracting itself',()=>{
  const bodies=firstLightBodies()
  const companion=newStar(bodies[0],4,[25,0,0],800)
  bodies.push(companion)
  expect(dominantStar(bodies,newPlanet(bodies[0],5,[29,0,0],500))).toBe(companion)
  expect(dominantStar(bodies,companion)).toBe(bodies[0])
})

test('growing a companion changes temperature and exclusion radius',()=>{
  const [sun]=firstLightBodies()
  const small=newStar(sun,4,[3,0,0],180)
  const large=newStar(sun,4,[3,0,0],1500)
  expect(small.mass).toBeCloseTo(22)
  expect(large.mass).toBeCloseTo(240)
  expect(temperature(small.mass)).toBeLessThan(temperature(sun.mass))
  expect(temperature(large.mass)).toBeGreaterThan(temperature(sun.mass))
  expect(placementError([sun],small)).toBe('')
  expect(placementError([sun],large)).toMatch(/Sun/)
  expect(placementError([large],newPlanet(sun,5,[4,0,0],700))).toMatch(/star/)
})

test('orbit assist gives two moving stars a circular relative orbit',()=>{
  const [sun]=firstLightBodies()
  const [x,y,z]=sun.position
  const companion=newStar(sun,4,[x+18,y,z],1350)
  const events:Impact[]=[]
  const pair=[sun,companion]
  for(let i=0;i<4800;i++) collisionStep(pair,1/120,i/120,e=>events.push(e))
  expect(events).toHaveLength(0)
  expect(Math.hypot(...sun.position)).toBeGreaterThan(1)
  expect(Math.hypot(...sun.position.map((x,i)=>companion.position[i]-x))).toBeCloseTo(18,4)
})

test('stellar mergers conserve volume and momentum, even for a heavier companion',()=>{
  const [sun]=firstLightBodies()
  const other=newStar(sun,4,[3,0,0],1500)
  const volume=sun.radius**3+other.radius**3
  const pair=[sun,other]
  const events:Impact[]=[]
  other.velocity=[-3,0,0]
  const momentum=sun.velocity.map((v,i)=>sun.mass*v+other.mass*other.velocity[i])
  collisionStep(pair,1/120,0,e=>events.push(e))
  expect(pair).toHaveLength(1)
  expect(events).toHaveLength(1)
  expect(events[0]).toMatchObject({survivor:0,absorbed:4,survivorStar:true,absorbedStar:true})
  expect(sun.mass).toBeCloseTo(340)
  expect(sun.radius**3).toBeCloseTo(volume)
  momentum.forEach((p,i)=>expect(sun.mass*sun.velocity[i]).toBeCloseTo(p,10))
})
