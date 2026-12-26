import { Euler,Matrix3,Matrix4,Quaternion,Vector3 } from 'three'
import {cinderPeriod} from '../simulation/volcano'

export const ringTilt=new Euler(-1.37,0,.284,'ZXY')
const north=new Vector3(0,1,0)
const ringPole=new Vector3(0,0,1).applyEuler(ringTilt)
const turn=2*Math.PI

// Transform world directions into the rotating surface frame. The lighting,
// tidal deformation and rings keep their own world-space orientations.
export class PlanetSpin {
  readonly frame=new Matrix3()
  private align=new Matrix4()
  private rotation=new Matrix4()
  private lastId=-1
  private detail=new Vector3()
  private phase=0
  private period=1

  update(id:number,seconds:number,variation?:Vector3){
    // A replay can load a different seed into the same numbered slot.
    if(id!==this.lastId||(id>3&&variation&&!this.detail.equals(variation))){
      const pole=new Vector3()
      this.lastId=id
      this.phase=0
      if(id===1){
        pole.set(.12,1,-.06)
        this.period=cinderPeriod
      }else if(id===2){
        pole.copy(ringPole)
        this.period=18
      }else if(id===3){
        pole.set(-.266,.95,.162)
        this.period=11
      }else{
        const {x,y,z}=variation!
        this.detail.copy(variation!)
        pole.set(y-.5,1,.6*(x-.5))
        this.phase=turn*x
        this.period=12+9*z
      }
      this.align.makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(pole.normalize(),north))
    }
    // Sample absolute simulation time, including fractional physics ticks.
    const angle=this.phase+turn*((seconds%this.period)/this.period)
    this.frame.setFromMatrix4(this.rotation.makeRotationY(-angle).multiply(this.align))
  }
}
