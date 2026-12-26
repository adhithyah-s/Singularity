import {expect,test,vi} from 'vitest'
import {Mesh,PerspectiveCamera,Points,Scene,Texture} from 'three'
import {Simulation} from '../../src/core/simulation'
import {recording,validateReplay} from '../../src/core/replay'
import {scenes} from '../../src/simulation/scenes'
import {newPlanet} from '../../src/simulation/placement'
import {remnantField} from '../../src/render/remnantField'

for(const id of ['planetary-nebula','white-dwarf'] as const){
  test(id+' keeps an added planet in orbit and restores the stellar core',()=>{
    const preset=scenes[id]
    const sim=new Simulation(preset.seed,preset.bodies())
    const [core]=sim.bodies
    sim.enqueue({type:'create',body:newPlanet(core,sim.nextId,[7,0,0],240)})
    for(let i=0;i<=360;i++)sim.frame(1000*i/60)
    expect(sim.bodies[1].position[0]).toBeLessThan(0)
    expect(Math.hypot(...sim.bodies[1].position)).toBeCloseTo(7,2)
    sim.enqueue({type:'supernova',id:4})
    sim.frame(6050)
    expect(sim.bodies[0].neutron).toBe(true)
    const tape=recording(sim,id,preset.seed)
    expect(validateReplay(JSON.stringify(tape))).toEqual(tape)
    sim.enqueue({type:'reset'})
    sim.frame(6100)
    expect(sim.bodies).toEqual(preset.bodies())
  })
}

test('gas and fragments switch without respawning particles or rebaking the texture',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera()
  const map=vi.fn(()=>new Texture())
  const field=remnantField(scene,new Texture(),map)
  const [body]=scenes['white-dwarf'].bodies()
  body.position=[2,1,3]
  const draw=(nebula:boolean,eco=false,reduced=false)=>field.render(body,2,camera,768,eco,reduced,nebula)
  draw(false)
  const root=scene.children[0],disk=root.children.find(m=>m instanceof Points)!
  const shells=root.children.filter(m=>m instanceof Mesh)
  expect(root.position.toArray()).toEqual(body.position)
  expect(root.scale.x).toBe(body.radius)
  expect(map).not.toHaveBeenCalled()
  expect(disk.geometry.drawRange.count).toBe(48000)
  const buffer=disk.geometry.attributes.position
  const clock=disk.material.uniforms.phase.value
  expect(clock).toBeCloseTo(2*Math.sqrt(body.mass/body.radius**3))
  draw(false,true)
  expect(disk.geometry.drawRange.count).toBe(24000)
  expect(disk.material.uniforms.phase.value).toBe(clock)
  draw(true)
  draw(true,true)
  expect(map).toHaveBeenCalledTimes(1)
  expect(shells.filter(m=>m.visible)).toHaveLength(3)
  expect(disk.visible).toBe(false)
  draw(false,false,true)
  expect(shells.some(m=>m.visible)).toBe(false)
  expect(disk.visible).toBe(true)
  expect(disk.geometry.attributes.position).toBe(buffer)
  expect(disk.material.uniforms.phase.value).toBeCloseTo(.32*clock)
  field.render(undefined,2,camera,768,false,false,false)
  expect(root.visible).toBe(false)
  field.dispose()
  expect(scene.children).toHaveLength(0)
})
