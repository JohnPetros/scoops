import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  PaymentMethodStatus,
  PaymentMethodType,
  type PaymentMethodSnapshot,
} from '@scoops/core/billing/domain/structures'

export class PaymentMethodResponseDto {
  @ApiProperty({ enum: Object.values(PaymentMethodType) }) type!: PaymentMethodType
  @ApiProperty({ enum: Object.values(PaymentMethodStatus) }) status!: PaymentMethodStatus
  @ApiPropertyOptional() brand?: string
  @ApiPropertyOptional() lastFourDigits?: string
  @ApiPropertyOptional() expirationMonth?: number
  @ApiPropertyOptional() expirationYear?: number

  static from(paymentMethod: PaymentMethodSnapshot): PaymentMethodResponseDto {
    return Object.assign(new PaymentMethodResponseDto(), {
      type: paymentMethod.type,
      status: paymentMethod.status,
      brand: paymentMethod.brand,
      lastFourDigits: paymentMethod.lastFourDigits,
      expirationMonth: paymentMethod.expirationMonth,
      expirationYear: paymentMethod.expirationYear,
    })
  }
}
