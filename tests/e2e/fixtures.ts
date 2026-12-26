import {test as base,expect} from '@playwright/test'
export {expect}
export type {Page} from '@playwright/test'

// Apply to every scene and every browser, including navigation and teardown.
// Explicitly tested camera failures can emit ordinary network diagnostics.
export const test=base.extend({
  page:async({page},use)=>{
    const errors:string[]=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',msg=>{
      if(/Shader Error|VALIDATE_STATUS false|GL_INVALID|GL_OUT_OF_MEMORY|WebGL: INVALID/i.test(msg.text())){
        errors.push(msg.text())
      }
    })
    await use(page)
    expect(errors).toEqual([])
  }
})
