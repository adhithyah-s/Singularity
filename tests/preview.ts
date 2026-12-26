import {preview} from 'vite'
import type {FullConfig} from '@playwright/test'

// Own the preview server in the runner. On Windows, stopping an npm shell
// can leave its Vite grandchild alive on the next run's port.
export default async function startPreview(config:FullConfig){
  const url=new URL(config.projects[0].use.baseURL!)
  const server=await preview({preview:{host:url.hostname,port:Number(url.port),strictPort:true}})
  return async()=>{
    if('closeAllConnections' in server.httpServer)server.httpServer.closeAllConnections()
    await server.close()
  }
}
