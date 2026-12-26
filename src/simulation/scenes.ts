import type { Body } from './gravity'
import { firstLightBodies } from './firstLight'
import { twinMoons } from './moons'
import { cometPassage } from './comet'
import { meteorShower } from './meteors'
import { weatherGiant } from './weather'
import { lavaWorld } from './volcano'
import { protostar } from './protostar'
import { compactPair } from './compactPair'
import { newBlackHole } from './placement'
import { origin } from './horizon'

function dwarf():Body[]{
  return [{id:4,star:true,mass:46,radius:.42,position:[0,0,0],velocity:[0,0,0]}]
}

function binary():Body[]{
  // Start at the wide end of an eccentric bound orbit. Its pericentre
  // lies inside the stars' combined radii. No scripted collision or drag.
  const a=58,b=174,total=a+b,separation=19,periapsis=2.55
  const speed=Math.sqrt(2*total*periapsis/(separation*(separation+periapsis)))
  return [a,b].map((mass,i)=>{
    const fraction=i?-a/total:b/total
    return {id:4+i,star:true,mass,radius:1.5*(mass/100)**.62,
      position:[separation*fraction,0,0],
      velocity:[0,.28*speed*fraction,-.96*speed*fraction]}
  })
}

function horizon():Body[]{
  const hole=newBlackHole(origin,4,[0,0,0])
  const world:Body={id:5,mass:.04,radius:.018,surfaceRadius:.38,
    position:[-5.1,.26,2.3],velocity:[4.1,1.6,10.35]}
  return [hole,world]
}

function encounter():Body[]{
  // A prograde, eccentric passage with angular momentum along the disk
  // normal. Place the two nuclei on either side of a stationary barycentre.
  const a=340,b=145
  return [a,b].map((mass,i)=>{
    const f=(i?a:-b)/(a+b)
    return {id:4+i,star:true,mass,radius:i ? .46:.68,
      position:[28*f,0,0],velocity:[-3.8*f,.24*f,-3.8*f]} as Body
  })
}

export const scenes={
  'first-light':{title:'First Light',seed:42,bodies:firstLightBodies,zoom:1,pitch:0,follow:-1},
  'twin-moons':{title:'Twin Moons',seed:345,bodies:twinMoons,zoom:1.13,pitch:-.18,follow:3},
  'comet-passage':{title:'Comet Passage',seed:367,bodies:cometPassage,zoom:.82,pitch:.02,follow:4},
  'meteor-shower':{title:'Meteor Shower',seed:378,bodies:meteorShower,zoom:1.53,pitch:-.34,follow:2},
  'polar-night':{title:'Polar Night',seed:386,bodies:()=>weatherGiant(-15,28),zoom:1.34,pitch:.12,follow:3},
  'storm-eye':{title:'Storm Eye',seed:397,bodies:()=>weatherGiant(30,-11),zoom:1.49,pitch:-.32,follow:3},
  protostar:{title:'Protostar',seed:402,bodies:protostar,zoom:1.2,pitch:-.03,follow:4},
  'stellar-jets':{title:'Stellar Jets',seed:402,bodies:protostar,zoom:1,pitch:-.31,follow:4},
  'neutron-binary':{title:'Neutron Binary',seed:426,bodies:()=>compactPair(),zoom:1.13,pitch:-.06,follow:-1},
  kilonova:{title:'Kilonova',seed:437,bodies:()=>compactPair(true),zoom:1.12,pitch:-.13,follow:-1},
  'planetary-nebula':{title:'Planetary Nebula',seed:448,bodies:dwarf,zoom:1.04,pitch:-.1,follow:4},
  'white-dwarf':{title:'White Dwarf',seed:459,bodies:dwarf,zoom:1.1,pitch:-.17,follow:4},
  'lava-world':{title:'Lava World',seed:461,bodies:lavaWorld,zoom:1.53,pitch:-.31,follow:1},
  'lava-fountains':{title:'Lava Fountains',seed:472,bodies:lavaWorld,zoom:1.21,pitch:-.34,follow:1},
  'binary-dawn':{title:'Binary Dawn',seed:711,bodies:binary,zoom:1.82,pitch:.24,follow:-1},
  'event-horizon':{title:'Event Horizon',seed:108,bodies:horizon,zoom:.9,pitch:.025,follow:4},
  galaxy:{title:'Galaxy Encounter',seed:2027,bodies:encounter,zoom:.96,pitch:.49,follow:-1},
  sandbox:{title:'Sandbox',seed:117,bodies:():Body[]=>[],zoom:1,pitch:0,follow:-1}
}
export type SceneId=keyof typeof scenes
export function sceneId(value:string|null):SceneId{
  return value&&Object.hasOwn(scenes,value)?value as SceneId:'first-light'
}
