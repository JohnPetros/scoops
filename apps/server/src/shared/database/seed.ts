import 'reflect-metadata'

import { randomUUID } from 'node:crypto'
import { NestFactory } from '@nestjs/core'
import type { INestApplicationContext } from '@nestjs/common'
import { AppError } from '@scoops/core/shared/domain/errors'
import {
  NotificationKind,
  type NotificationCreate,
} from '@scoops/core/communication/domain/structures'
import {
  EstablishmentStatus,
  UserProfile,
  UserStatus,
} from '@scoops/core/identity/domain/structures'
import {
  ProductCategory,
  ProductStatus,
  ProductStockControl,
  ProductUnit,
} from '@scoops/core/mrp/domain/structures'
import type {
  ProductAccompanimentsRepository,
  ProductsRepository,
  ProductSizesRepository,
} from '@scoops/core/mrp/interfaces'
import type { OrderCreate } from '@scoops/core/pdv/domain/entities'
import {
  OrderPaymentMethod,
  SaleItemKind,
  type ComboCreate,
} from '@scoops/core/pdv/domain/structures'
import type { SalesChannelsRepository } from '@scoops/core/pdv/interfaces'

import { AppModule } from '@/app.module'
import {
  BillingPlanCode,
  SubscriptionStatus,
} from '@scoops/core/billing/domain/structures'
import type { TrialEmailHashProvider } from '@scoops/core/billing/interfaces'
import { BILLING_PROVIDERS } from '@/billing/constants'
import { BillingSeeder, type BillingSeed } from '@/billing/database/billing-seeder'
import { IDENTITY_PROVIDERS } from '@/identity/constants'
import type { BetterAuthInstance } from '@/identity/provision/auth'
import { IdentitySeeder } from '@/identity/database/identity-seeder'
import { MRP_REPOSITORIES } from '@/mrp/constants'
import { MrpSeeder } from '@/mrp/database/mrp-seeder'
import { PdvSeeder } from '@/pdv/database/pdv-seeder'
import { CommunicationSeeder } from '@/communication/database/communication-seeder'
import { parseSeedEnv } from '@/shared/database/seed-env'
import { PDV_REPOSITORIES } from '@/pdv/constants'

const SEED_ESTABLISHMENT_ID = '00000000-0000-4000-8000-000000000001'
const SEED_BLOCKED_ESTABLISHMENT_ID = '00000000-0000-4000-8000-000000000002'
const SEED_TIMESTAMP = new Date('2026-01-01T00:00:00.000Z')
const SEED_USERS = {
  manager: {
    id: '3d2396d2-b747-45cb-bb4a-89b25ed6b457',
    email: 'scoops.app.team+manager@gmail.com',
    name: 'Scoops Manager',
    profile: UserProfile.Manager,
  },
  operator: {
    id: '6fe71e88-eedc-44f8-aae5-3439b5495e8f',
    email: 'scoops.app.team+operator@gmail.com',
    name: 'Scoops Operator',
    profile: UserProfile.Operator,
  },
  blockedManager: {
    id: '9a0c4c1e-5d0a-4b7e-9d2f-1f6a3c8b2e41',
    email: 'scoops.app.team+manager.blocked@gmail.com',
    name: 'Scoops Blocked Manager',
    profile: UserProfile.Manager,
  },
  blockedOperator: {
    id: 'c3f7a9d2-2b6e-4f18-8a54-7e0d1b9c6a35',
    email: 'scoops.app.team+operator.blocked@gmail.com',
    name: 'Scoops Blocked Operator',
    profile: UserProfile.Operator,
  },
} as const

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000
const SEED_TRIAL_DURATION_IN_DAYS = 14

// Trial ages are relative to the moment of seeding, so the first shop always has
// four days left and the second one always ended six days ago.
const SEED_TRIALS = [
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    firstManagerEmail: SEED_USERS.manager.email,
    status: SubscriptionStatus.Trial,
    startedDaysAgo: 10,
  },
  {
    establishmentId: SEED_BLOCKED_ESTABLISHMENT_ID,
    firstManagerEmail: SEED_USERS.blockedManager.email,
    status: SubscriptionStatus.Blocked,
    startedDaysAgo: 20,
  },
] as const

const SEED_NOTIFICATION_TEMPLATES = [
  {
    slug: 'stock-below-ideal',
    kind: NotificationKind.StockBelowIdeal,
    title: 'Estoque abaixo do ideal',
    message: 'Açaí base está com 12 kg disponíveis. Ideal: 20 kg.',
  },
  {
    slug: 'stock-zero',
    kind: NotificationKind.StockZero,
    title: 'Estoque zerado',
    message: 'Leite condensado está com 0 kg disponíveis.',
  },
  {
    slug: 'user-added',
    kind: NotificationKind.UserAdded,
    title: 'Novo usuário adicionado',
    message: 'Ana Operadora agora faz parte do estabelecimento.',
  },
  {
    slug: 'user-promoted',
    kind: NotificationKind.UserPromoted,
    title: 'Usuário promovido',
    message: 'Ana Operadora agora possui o perfil Gerente.',
  },
  {
    slug: 'user-demoted',
    kind: NotificationKind.UserDemoted,
    title: 'Usuário alterado para Operador',
    message: 'Ana Operadora agora possui o perfil Operador.',
  },
  {
    slug: 'user-inactivated',
    kind: NotificationKind.UserInactivated,
    title: 'Usuário inativado',
    message: 'O acesso de Ana Operadora foi inativado.',
  },
  {
    slug: 'user-reactivated',
    kind: NotificationKind.UserReactivated,
    title: 'Usuário reativado',
    message: 'O acesso de Ana Operadora foi reativado.',
  },
] as const

const SEED_NOTIFICATION_DATES = ['2026-09-02', '2026-09-03', '2026-09-04'] as const

const SEED_NOTIFICATION_RECIPIENTS = [
  { key: 'manager', userId: SEED_USERS.manager.id },
  { key: 'operator', userId: SEED_USERS.operator.id },
] as const

const SEED_NOTIFICATIONS: NotificationCreate[] = [
  {
    sourceEventId: 'seed/notification/manager-stock-below-ideal',
    establishmentId: SEED_ESTABLISHMENT_ID,
    recipientUserId: SEED_USERS.manager.id,
    kind: NotificationKind.StockBelowIdeal,
    title: 'Estoque abaixo do ideal',
    message: 'Açaí base está com 12 kg disponíveis. Ideal: 20 kg.',
    occurredAt: new Date('2026-09-01T09:00:00.000Z'),
    createdAt: new Date('2026-09-01T09:00:01.000Z'),
  },
  {
    sourceEventId: 'seed/notification/operator-stock-zero',
    establishmentId: SEED_ESTABLISHMENT_ID,
    recipientUserId: SEED_USERS.operator.id,
    kind: NotificationKind.StockZero,
    title: 'Estoque zerado',
    message: 'Leite condensado está com 0 kg disponíveis.',
    occurredAt: new Date('2026-09-01T10:00:00.000Z'),
    createdAt: new Date('2026-09-01T10:00:01.000Z'),
  },
  ...SEED_NOTIFICATION_RECIPIENTS.flatMap(({ key, userId }) =>
    SEED_NOTIFICATION_DATES.flatMap((date, dateIndex) =>
      SEED_NOTIFICATION_TEMPLATES.map((template, templateIndex) => {
        const occurredAt = new Date(`${date}T12:00:00.000Z`)
        const createdAt = new Date(occurredAt.getTime() + 1000)
        const readAt = new Date(occurredAt.getTime() + 60_000)

        return {
          sourceEventId: `seed/notification/${key}/${date}/${template.slug}`,
          establishmentId: SEED_ESTABLISHMENT_ID,
          recipientUserId: userId,
          kind: template.kind,
          title: template.title,
          message: template.message,
          occurredAt,
          createdAt,
          ...(dateIndex === 1 && templateIndex % 2 === 0 ? { readAt } : {}),
        }
      }),
    ),
  ),
]

const SEED_ACCOMPANIMENT_TYPES = [
  { establishmentId: SEED_ESTABLISHMENT_ID, name: 'Caldas' },
  { establishmentId: SEED_ESTABLISHMENT_ID, name: 'Frutas' },
  { establishmentId: SEED_ESTABLISHMENT_ID, name: 'Granolas' },
  { establishmentId: SEED_ESTABLISHMENT_ID, name: 'Complementos' },
] as const

const SEED_PRODUCT_ACCOMPANIMENTS = [
  {
    productName: 'Açaí tradicional',
    accompanimentProductName: 'Banana fatiada',
    accompanimentTypeName: 'Frutas',
    quantityPerPortion: 0.08,
    accompanimentPrice: 2,
  },
  {
    productName: 'Açaí tradicional',
    accompanimentProductName: 'Creme de avelã',
    accompanimentTypeName: 'Complementos',
    quantityPerPortion: 0.03,
    accompanimentPrice: 4,
  },
  {
    productName: 'Açaí tradicional',
    accompanimentProductName: 'Calda de chocolate',
    accompanimentTypeName: 'Caldas',
    quantityPerPortion: 0.02,
  },
  {
    productName: 'Açaí tropical',
    accompanimentProductName: 'Morango',
    accompanimentTypeName: 'Frutas',
    quantityPerPortion: 0.08,
    accompanimentPrice: 2.5,
  },
  {
    productName: 'Açaí tropical',
    accompanimentProductName: 'Creme de avelã',
    accompanimentTypeName: 'Complementos',
    quantityPerPortion: 0.03,
    accompanimentPrice: 4,
  },
  {
    productName: 'Açaí tropical',
    accompanimentProductName: 'Calda de chocolate',
    accompanimentTypeName: 'Caldas',
    quantityPerPortion: 0.02,
  },
] as const

const SEED_GLOBAL_ACCOMPANIMENTS = [
  {
    accompanimentProductName: 'Granola',
    accompanimentTypeName: 'Granolas',
    quantityPerPortion: 0.05,
    accompanimentPrice: 3,
  },
] as const

const SEED_PRODUCTS = [
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Açaí base',
    unit: ProductUnit.Kilogram,
    categories: [ProductCategory.Ingredient],
    stockControl: ProductStockControl.Single,
    status: ProductStatus.Active,
    idealStock: 20,
    initialStock: 100,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Leite condensado',
    unit: ProductUnit.Kilogram,
    categories: [ProductCategory.Ingredient],
    stockControl: ProductStockControl.ByBrand,
    status: ProductStatus.Active,
    idealStock: 12,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Granola',
    unit: ProductUnit.Kilogram,
    categories: [ProductCategory.Accompaniment],
    stockControl: ProductStockControl.ByBrand,
    accompanimentPrice: 3,
    status: ProductStatus.Active,
    idealStock: 8,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Banana fatiada',
    unit: ProductUnit.Kilogram,
    categories: [ProductCategory.Accompaniment],
    stockControl: ProductStockControl.ByBrand,
    accompanimentPrice: 2,
    status: ProductStatus.Active,
    idealStock: 5,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Creme de avelã',
    unit: ProductUnit.Kilogram,
    categories: [ProductCategory.Accompaniment, ProductCategory.Resale],
    stockControl: ProductStockControl.ByBrand,
    accompanimentPrice: 4,
    status: ProductStatus.Active,
    idealStock: 6,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Copo 300 ml',
    unit: ProductUnit.Unit,
    categories: [ProductCategory.Resale],
    stockControl: ProductStockControl.Single,
    status: ProductStatus.Active,
    idealStock: 100,
    initialStock: 500,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Copo 500 ml',
    unit: ProductUnit.Unit,
    categories: [ProductCategory.Resale],
    stockControl: ProductStockControl.Single,
    status: ProductStatus.Active,
    idealStock: 80,
    initialStock: 300,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Água mineral 500 ml',
    unit: ProductUnit.Unit,
    categories: [ProductCategory.Resale],
    stockControl: ProductStockControl.Single,
    status: ProductStatus.Active,
    idealStock: 60,
    initialStock: 200,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Açaí tradicional 300 ml',
    unit: ProductUnit.Unit,
    categories: [ProductCategory.Manufacturable],
    stockControl: ProductStockControl.Single,
    status: ProductStatus.Active,
    idealStock: 30,
    initialStock: 100,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Açaí tradicional 500 ml',
    unit: ProductUnit.Unit,
    categories: [ProductCategory.Manufacturable],
    stockControl: ProductStockControl.Single,
    status: ProductStatus.Active,
    idealStock: 20,
    initialStock: 80,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Açaí tradicional',
    unit: ProductUnit.Kilogram,
    categories: [ProductCategory.Manufacturable, ProductCategory.Portion],
    stockControl: ProductStockControl.Single,
    status: ProductStatus.Active,
    idealStock: 30,
    initialStock: 60,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Açaí tropical',
    unit: ProductUnit.Kilogram,
    categories: [ProductCategory.Manufacturable, ProductCategory.Portion],
    stockControl: ProductStockControl.Single,
    status: ProductStatus.Active,
    idealStock: 20,
    initialStock: 45,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Sorvete de morango',
    unit: ProductUnit.Kilogram,
    categories: [ProductCategory.Manufacturable, ProductCategory.Portion],
    stockControl: ProductStockControl.Single,
    status: ProductStatus.Active,
    idealStock: 18,
    initialStock: 40,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Açaí kids',
    unit: ProductUnit.Kilogram,
    categories: [ProductCategory.Manufacturable, ProductCategory.Portion],
    stockControl: ProductStockControl.Single,
    status: ProductStatus.Active,
    idealStock: 15,
    initialStock: 35,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Calda de chocolate',
    unit: ProductUnit.Liter,
    categories: [ProductCategory.Ingredient],
    stockControl: ProductStockControl.ByBrand,
    status: ProductStatus.Active,
    idealStock: 4,
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Morango',
    unit: ProductUnit.Kilogram,
    categories: [ProductCategory.Ingredient, ProductCategory.Accompaniment],
    stockControl: ProductStockControl.Single,
    accompanimentPrice: 2.5,
    status: ProductStatus.Active,
    idealStock: 10,
    initialStock: 40,
  },
] as const

const SEED_BRANDS = [
  {
    productName: 'Leite condensado',
    name: 'Moça',
    packageQuantity: 1,
    packagePrice: 8.5,
    isPrimary: true,
    initialStock: 40,
  },
  {
    productName: 'Leite condensado',
    name: 'Itambé',
    packageQuantity: 1,
    packagePrice: 8,
    isPrimary: false,
    initialStock: 20,
  },
  {
    productName: 'Granola',
    name: 'Granola tradicional',
    packageQuantity: 1,
    packagePrice: 16,
    isPrimary: true,
    initialStock: 50,
  },
  {
    productName: 'Banana fatiada',
    name: 'Banana premium',
    packageQuantity: 1,
    packagePrice: 9,
    isPrimary: true,
    initialStock: 30,
  },
  {
    productName: 'Creme de avelã',
    name: 'Nutella',
    packageQuantity: 0.35,
    packagePrice: 22,
    isPrimary: true,
    initialStock: 40,
  },
  {
    productName: 'Calda de chocolate',
    name: "Hershey's",
    packageQuantity: 1,
    packagePrice: 18,
    isPrimary: true,
    initialStock: 25,
  },
] as const

const SEED_SALES_CHANNELS = [
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Balcão',
    percentage: 0,
    status: 'active',
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'Delivery próprio',
    percentage: 10,
    status: 'active',
  },
  {
    establishmentId: SEED_ESTABLISHMENT_ID,
    name: 'iFood',
    percentage: 20,
    status: 'active',
  },
] satisfies {
  establishmentId: string
  name: string
  percentage: number
  status: 'active'
}[]

const SEED_COMBO_DEFINITIONS = [
  {
    name: 'Combo Açaí Clássico',
    status: 'active',
    timeZone: 'America/Sao_Paulo',
    fixedPrice: 39.9,
    components: [
      {
        productName: 'Açaí tradicional',
        sizeName: '300 g',
        accompanimentProductNames: ['Granola', 'Banana fatiada'],
      },
      {
        productName: 'Açaí tropical',
        sizeName: '300 g',
        accompanimentProductNames: ['Granola', 'Calda de chocolate'],
      },
    ],
  },
  {
    name: 'Combo Açaí Família',
    status: 'inactive',
    fixedPrice: 59.9,
    components: [
      {
        productName: 'Açaí tradicional',
        sizeName: '500 g',
        accompanimentProductNames: ['Granola', 'Creme de avelã'],
      },
      {
        productName: 'Açaí tropical',
        sizeName: '500 g',
        accompanimentProductNames: ['Granola', 'Calda de chocolate'],
      },
    ],
  },
] as const

async function buildSeedCombos(app: INestApplicationContext): Promise<ComboCreate[]> {
  const productsRepository = app.get<ProductsRepository>(MRP_REPOSITORIES.products)
  const productSizesRepository = app.get<ProductSizesRepository>(
    MRP_REPOSITORIES.productSizes,
  )
  const productAccompanimentsRepository = app.get<ProductAccompanimentsRepository>(
    MRP_REPOSITORIES.productAccompaniments,
  )

  async function findProduct(productName: string) {
    const product = await productsRepository.findByName(
      SEED_ESTABLISHMENT_ID,
      productName,
    )
    if (!product) {
      throw new AppError(
        `O produto do combo seed ${productName} não foi encontrado.`,
        'Seed PDV inválido',
      )
    }
    return product
  }

  return Promise.all(
    SEED_COMBO_DEFINITIONS.map(async (comboDefinition) => {
      const components = await Promise.all(
        comboDefinition.components.map(async (component) => {
          const product = await findProduct(component.productName)
          const sizes = await productSizesRepository.findManyByProductId(
            SEED_ESTABLISHMENT_ID,
            product.id,
          )
          const size = sizes.find((candidate) => candidate.name === component.sizeName)
          if (!size?.isActive) {
            throw new AppError(
              `O tamanho ${component.sizeName} do combo seed ${comboDefinition.name} não foi encontrado ou está inativo.`,
              'Seed PDV inválido',
            )
          }

          const links = await productAccompanimentsRepository.findManyByProductId(
            SEED_ESTABLISHMENT_ID,
            product.id,
          )
          const accompanimentIds = await Promise.all(
            component.accompanimentProductNames.map(async (accompanimentProductName) => {
              const accompanimentProduct = await findProduct(accompanimentProductName)
              const link = links.find(
                (candidate) =>
                  candidate.accompanimentProductId === accompanimentProduct.id,
              )
              if (!link) {
                throw new AppError(
                  `O acompanhamento ${accompanimentProductName} não está vinculado ao produto ${component.productName} do combo seed.`,
                  'Seed PDV inválido',
                )
              }
              return link.id
            }),
          )

          return {
            kind: 'portion' as const,
            productId: product.id,
            quantity: 1,
            sizeId: size.id,
            accompanimentIds,
          }
        }),
      )

      return {
        establishmentId: SEED_ESTABLISHMENT_ID,
        name: comboDefinition.name,
        status: comboDefinition.status,
        fixedPrice: comboDefinition.fixedPrice,
        components,
      }
    }),
  )
}

const SEED_PAYMENT_METHODS = Object.values(OrderPaymentMethod)

function seedPaymentMethod(index: number) {
  return SEED_PAYMENT_METHODS[index % SEED_PAYMENT_METHODS.length]
}

async function buildSeedOrders(
  app: INestApplicationContext,
  salesChannels: Awaited<ReturnType<SalesChannelsRepository['findMany']>>,
): Promise<readonly (OrderCreate & { createdAt: Date })[]> {
  const productsRepository = app.get<ProductsRepository>(MRP_REPOSITORIES.products)
  const productSizesRepository = app.get<ProductSizesRepository>(
    MRP_REPOSITORIES.productSizes,
  )

  async function findProduct(name: string) {
    const product = await productsRepository.findByName(SEED_ESTABLISHMENT_ID, name)
    if (!product) {
      throw new AppError(
        `O produto do pedido seed ${name} não foi encontrado.`,
        'Seed PDV inválido',
      )
    }
    return product
  }

  async function findSize(productId: string, productName: string, name: string) {
    const size = (
      await productSizesRepository.findManyByProductId(SEED_ESTABLISHMENT_ID, productId)
    ).find((candidate) => candidate.name === name && candidate.isActive)
    if (!size) {
      throw new AppError(
        `O tamanho ${name} do pedido seed ${productName} não foi encontrado.`,
        'Seed PDV inválido',
      )
    }
    return size
  }

  async function portionLine(
    productName: string,
    sizeName: string,
    costPerUnit: number,
    quantity = 1,
  ) {
    const product = await findProduct(productName)
    const size = await findSize(product.id, productName, sizeName)
    const subtotal = size.price * quantity
    const costQuantity = size.quantity * quantity
    const extendedCostCents = Math.round(costQuantity * costPerUnit * 100)

    return {
      product: { productId: product.id, name: product.name, kind: SaleItemKind.Portion },
      size: { sizeId: size.id, name: size.name, quantity: size.quantity },
      accompaniments: [],
      quantity,
      baseUnitPrice: size.price,
      finalUnitPrice: size.price,
      subtotal,
      allocatedNetSalesCents: Math.round(subtotal * 100),
      costComponents: [
        {
          kind: 'portion-base' as const,
          productId: product.id,
          quantity: costQuantity,
          unitCost: costPerUnit,
          extendedCostCents,
        },
      ],
      cogsCents: extendedCostCents,
      consumptions: [],
    }
  }

  async function resaleLine(
    productName: string,
    unitPrice: number,
    costPerUnit: number,
    quantity = 1,
  ) {
    const product = await findProduct(productName)
    const subtotal = unitPrice * quantity
    const extendedCostCents = Math.round(quantity * costPerUnit * 100)

    return {
      product: { productId: product.id, name: product.name, kind: SaleItemKind.Resale },
      accompaniments: [],
      quantity,
      baseUnitPrice: unitPrice,
      finalUnitPrice: unitPrice,
      subtotal,
      allocatedNetSalesCents: Math.round(subtotal * 100),
      costComponents: [
        {
          kind: 'resale-product' as const,
          productId: product.id,
          quantity,
          unitCost: costPerUnit,
          extendedCostCents,
        },
      ],
      cogsCents: extendedCostCents,
      consumptions: [],
    }
  }

  const channelByName = new Map(salesChannels.map((channel) => [channel.name, channel]))
  const channel = (name: string) => {
    const value = channelByName.get(name)
    if (!value)
      throw new AppError(
        `O canal do pedido seed ${name} não foi encontrado.`,
        'Seed PDV inválido',
      )
    return { channelId: value.id, name: value.name, percentage: value.percentage }
  }

  const orderTemplates = [
    {
      channel: channel('Balcão'),
      lines: [
        await portionLine('Açaí tradicional', '300 g', 2.4, 2),
        await resaleLine('Água mineral 500 ml', 3.5, 1.2),
      ],
    },
    {
      channel: channel('Delivery próprio'),
      lines: [
        await portionLine('Açaí tropical', '500 g', 2.8),
        await resaleLine('Copo 300 ml', 4.5, 0.8),
      ],
    },
    {
      channel: channel('iFood'),
      lines: [
        await portionLine('Açaí tradicional', '500 g', 2.4),
        await resaleLine('Água mineral 500 ml', 3.5, 1.2, 2),
      ],
    },
    {
      channel: channel('Balcão'),
      lines: [
        await portionLine('Açaí kids', '300 g', 2),
        await portionLine('Açaí tradicional', '300 g', 2.4),
      ],
    },
  ]

  const now = new Date()
  const dateParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const datePart = (type: string) =>
    Number(dateParts.find((part) => part.type === type)?.value)
  const currentYear = datePart('year')
  const currentMonth = datePart('month')
  const currentDay = datePart('day')
  const ordersPerDay = [
    2, 3, 1, 4, 2, 3, 1, 2, 4, 1, 3, 2, 4, 2, 3, 1, 2, 3, 4, 1, 3, 2, 4, 2, 3, 1, 2, 4, 3,
    2, 4,
  ]

  return Array.from({ length: currentDay }, (_, dayIndex) => {
    const day = dayIndex + 1
    const createdAt =
      day === currentDay
        ? new Date(now.getTime() - 60_000)
        : new Date(Date.UTC(currentYear, currentMonth - 1, day, 14))
    const ordersCount = ordersPerDay[dayIndex % ordersPerDay.length] ?? 1

    return Array.from({ length: ordersCount }, (_, orderIndex) => {
      const template = orderTemplates[(dayIndex + orderIndex) % orderTemplates.length]
      const idempotencyKey = `00000000-0000-4000-8000-${String(300 + day * 10 + orderIndex).padStart(12, '0')}`
      const subtotal = template.lines.reduce((sum, line) => sum + line.subtotal, 0)

      return {
        establishmentId: SEED_ESTABLISHMENT_ID,
        idempotencyKey,
        createdBy: SEED_USERS.manager.id,
        createdByName: SEED_USERS.manager.name,
        channel: template.channel,
        paymentMethod: seedPaymentMethod(dayIndex + orderIndex),
        lines: template.lines,
        discounts: [],
        subtotal,
        totalDiscount: 0,
        total: subtotal,
        createdAt,
      }
    })
  }).flat()
}

function buildSeedBilling(trialEmailHashProvider: TrialEmailHashProvider): BillingSeed {
  const now = Date.now()
  const trials = SEED_TRIALS.map((trial) => {
    const startedAt = new Date(now - trial.startedDaysAgo * DAY_IN_MILLISECONDS)
    const endsAt = new Date(
      startedAt.getTime() + SEED_TRIAL_DURATION_IN_DAYS * DAY_IN_MILLISECONDS,
    )

    return { ...trial, startedAt, endsAt }
  })

  return {
    subscriptions: trials.map(({ establishmentId, status, startedAt, endsAt }) => ({
      establishmentId,
      planCode: BillingPlanCode.Complete,
      status,
      trialStartedAt: startedAt,
      trialEndsAt: endsAt,
    })),
    trialEligibilities: trials.map(
      ({ establishmentId, firstManagerEmail, startedAt, endsAt }) => ({
        establishmentId,
        emailHash: trialEmailHashProvider.hash(firstManagerEmail),
        startedAt,
        endsAt,
      }),
    ),
  }
}

async function seedDatabase() {
  let app: INestApplicationContext | undefined

  try {
    app = await NestFactory.createApplicationContext(AppModule, {
      logger: ['error', 'warn'],
    })
    const { SCOOPS_SEED_USER_PASSWORD: seedUserPassword } = parseSeedEnv()
    const auth = app.get<BetterAuthInstance>(IDENTITY_PROVIDERS.betterAuth)
    const identitySeeder = app.get(IdentitySeeder)
    const billingSeeder = app.get(BillingSeeder)
    const mrpSeeder = app.get(MrpSeeder)
    const pdvSeeder = app.get(PdvSeeder)
    const communicationSeeder = app.get(CommunicationSeeder)

    await resetSeedUsers(auth, seedUserPassword)
    await communicationSeeder.clear()
    await billingSeeder.clear()
    await identitySeeder.clear()
    await mrpSeeder.clear()
    await pdvSeeder.clear()
    await identitySeeder.run({
      establishments: [
        {
          id: SEED_ESTABLISHMENT_ID,
          name: 'Scoops Seed Establishment',
          status: EstablishmentStatus.Active,
          timeZone: 'America/Sao_Paulo',
          createdAt: SEED_TIMESTAMP,
          updatedAt: SEED_TIMESTAMP,
        },
        {
          id: SEED_BLOCKED_ESTABLISHMENT_ID,
          name: 'Scoops Blocked Establishment',
          status: EstablishmentStatus.Active,
          timeZone: 'America/Sao_Paulo',
          createdAt: SEED_TIMESTAMP,
          updatedAt: SEED_TIMESTAMP,
        },
      ],
      users: [
        {
          id: SEED_USERS.manager.id,
          establishmentId: SEED_ESTABLISHMENT_ID,
          name: SEED_USERS.manager.name,
          email: SEED_USERS.manager.email,
          profile: SEED_USERS.manager.profile,
          status: UserStatus.Active,
          createdAt: SEED_TIMESTAMP,
          updatedAt: SEED_TIMESTAMP,
        },
        {
          id: SEED_USERS.operator.id,
          establishmentId: SEED_ESTABLISHMENT_ID,
          name: SEED_USERS.operator.name,
          email: SEED_USERS.operator.email,
          profile: SEED_USERS.operator.profile,
          status: UserStatus.Active,
          createdAt: SEED_TIMESTAMP,
          updatedAt: SEED_TIMESTAMP,
        },
        ...[SEED_USERS.blockedManager, SEED_USERS.blockedOperator].map((user) => ({
          ...user,
          establishmentId: SEED_BLOCKED_ESTABLISHMENT_ID,
          status: UserStatus.Active,
          createdAt: SEED_TIMESTAMP,
          updatedAt: SEED_TIMESTAMP,
        })),
      ],
      registrationAttempts: [],
    })
    await billingSeeder.run(
      buildSeedBilling(app.get<TrialEmailHashProvider>(BILLING_PROVIDERS.trialEmailHash)),
    )
    await communicationSeeder.run({ notifications: SEED_NOTIFICATIONS })
    await verifySeedUsers(auth, seedUserPassword)
    await mrpSeeder.run({
      accompanimentTypes: [...SEED_ACCOMPANIMENT_TYPES],
      products: [...SEED_PRODUCTS],
      brands: [...SEED_BRANDS],
      resaleConfigurations: [
        {
          productName: 'Copo 300 ml',
          price: 4.5,
          isActive: true,
        },
        {
          productName: 'Creme de avelã',
          brandName: 'Nutella',
          price: 75,
          isActive: true,
        },
        {
          productName: 'Copo 500 ml',
          price: 6.5,
          isActive: true,
        },
        {
          productName: 'Água mineral 500 ml',
          price: 3.5,
          isActive: true,
        },
      ],
      stockBalances: [],
      productSizes: [
        {
          productName: 'Açaí tradicional',
          name: '300 g',
          quantity: 0.3,
          price: 19.9,
          isActive: true,
        },
        {
          productName: 'Açaí tradicional',
          name: '500 g',
          quantity: 0.5,
          price: 29.9,
          isActive: true,
        },
        {
          productName: 'Açaí tropical',
          name: '300 g',
          quantity: 0.3,
          price: 21.9,
          isActive: true,
        },
        {
          productName: 'Açaí tropical',
          name: '500 g',
          quantity: 0.5,
          price: 32.9,
          isActive: true,
        },
        {
          productName: 'Sorvete de morango',
          name: '200 g',
          quantity: 0.2,
          price: 15.9,
          isActive: true,
        },
        {
          productName: 'Sorvete de morango',
          name: '400 g',
          quantity: 0.4,
          price: 25.9,
          isActive: true,
        },
        {
          productName: 'Açaí kids',
          name: '200 g',
          quantity: 0.2,
          price: 12.9,
          isActive: true,
        },
        {
          productName: 'Açaí kids',
          name: '300 g',
          quantity: 0.3,
          price: 17.9,
          isActive: true,
        },
      ],
      productAccompaniments: [...SEED_PRODUCT_ACCOMPANIMENTS],
      globalAccompaniments: [...SEED_GLOBAL_ACCOMPANIMENTS],
    })
    await pdvSeeder.run({
      salesChannels: [...SEED_SALES_CHANNELS],
      combos: await buildSeedCombos(app),
    })

    const salesChannelsRepository = app.get<SalesChannelsRepository>(
      PDV_REPOSITORIES.salesChannels,
    )
    await pdvSeeder.run({
      orders: await buildSeedOrders(
        app,
        await salesChannelsRepository.findMany(SEED_ESTABLISHMENT_ID),
      ),
    })
  } finally {
    await app?.close()
  }
}

async function verifySeedUsers(auth: BetterAuthInstance, password: string) {
  for (const seedUser of Object.values(SEED_USERS)) {
    const result = await auth.api.signInEmail({
      body: { email: seedUser.email, password },
    })

    if (result.user?.id !== seedUser.id) {
      throw new AppError(
        `O usuário Better Auth ${seedUser.email} não corresponde ao UUID seed configurado.`,
        'Usuário seed inválido',
      )
    }
  }
}

async function resetSeedUsers(auth: BetterAuthInstance, password: string): Promise<void> {
  const context = await auth.$context
  const users = await context.internalAdapter.listUsers()

  for (const user of users) await context.internalAdapter.deleteUser(user.id)

  for (const seedUser of Object.values(SEED_USERS)) {
    const user = await context.internalAdapter.createUser({
      id: seedUser.id,
      email: seedUser.email,
      name: seedUser.name,
      emailVerified: true,
    })

    await context.internalAdapter.createAccount({
      id: randomUUID(),
      accountId: user.id,
      providerId: 'credential',
      userId: user.id,
      password: await context.password.hash(password),
    })
  }
}

void seedDatabase().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
