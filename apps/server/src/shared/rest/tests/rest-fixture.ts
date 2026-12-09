import type { INestApplication, Type } from '@nestjs/common'
import { HttpAdapterHost } from '@nestjs/core'
import { Test, type TestingModule, type TestingModuleBuilder } from '@nestjs/testing'

import { DatabaseFixture } from '@/shared/database/fixtures/database-fixture'
import { App } from '@/app'
import { GlobalErrorHandler } from '@/shared/rest/filters'
import { EnvProvider } from '@/shared/provision/env/env-provider'
import { SentryTelemetry } from '@/shared/provision/telemetry/sentry-telemetry-provider'

type TestingModuleMetadata = Parameters<typeof Test.createTestingModule>[0]

export class RestFixture {
  private constructor(
    readonly app: INestApplication,
    private readonly moduleRef: TestingModule,
    private readonly databaseFixture: DatabaseFixture,
  ) {}

  static async register(
    metadata: TestingModuleMetadata,
    configure?: (builder: TestingModuleBuilder) => TestingModuleBuilder,
  ) {
    const databaseFixture = await DatabaseFixture.register()
    let app: INestApplication | undefined

    try {
      const builder = Test.createTestingModule(metadata)
      const moduleRef = await (configure?.(builder) ?? builder).compile()
      app = moduleRef.createNestApplication()
      const testApp = new App(app)
      testApp.configureTrustProxy(
        moduleRef.get(EnvProvider).get('SCOOPS_SERVER_TRUSTED_PROXIES'),
      )
      testApp.configureHttpTelemetry(moduleRef.get(SentryTelemetry))
      app.use((request: { headers: { origin?: string } }, _response, next) => {
        request.headers.origin ??= 'http://localhost:4000'
        next()
      })
      // biome-ignore lint/correctness/useHookAtTopLevel: Nest global filter registration is not a React hook.
      app.useGlobalFilters(
        new GlobalErrorHandler(app.get(HttpAdapterHost), moduleRef.get(SentryTelemetry)),
      )
      await app.init()

      return new RestFixture(app, moduleRef, databaseFixture)
    } catch (error) {
      try {
        await app?.close()
      } finally {
        await databaseFixture.close()
      }

      throw error
    }
  }

  get<T>(typeOrToken: Type<T> | string | symbol) {
    return this.moduleRef.get<T>(typeOrToken)
  }

  resetDatabase() {
    return this.databaseFixture.reset()
  }

  async close() {
    try {
      await this.app.close()
    } finally {
      await this.databaseFixture.close()
    }
  }
}
