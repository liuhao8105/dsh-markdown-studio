import type { StudioRemoteNamespace } from './controller.ts'
import { StudioController } from './controller.ts'

export class StudioControllerRegistry {
  private readonly controllers = new Map<string, StudioController>()
  private readonly keysByContentId = new Map<string, string>()

  constructor(private readonly remote: StudioRemoteNamespace) {}

  get(draftKey: string, contentId?: string): StudioController {
    if (contentId !== undefined) this.keysByContentId.set(contentId, draftKey)
    const held = this.controllers.get(draftKey)
    if (held !== undefined) return held
    const controller = new StudioController(this.remote, draftKey)
    controller.start()
    this.controllers.set(draftKey, controller)
    return controller
  }

  async releaseContent(contentId: string): Promise<void> {
    const draftKey = this.keysByContentId.get(contentId) ?? contentId
    this.keysByContentId.delete(contentId)
    const controller = this.controllers.get(draftKey)
    if (controller === undefined) return
    this.controllers.delete(draftKey)
    controller.stop()
    await controller.release()
  }

  stop(): void {
    for (const controller of this.controllers.values()) controller.stop()
    this.controllers.clear()
    this.keysByContentId.clear()
  }
}
