import { AppError } from '#shared/domain/errors/app-error.ts'

export class PaymentRequiredError extends AppError {
  constructor(message = 'É necessária uma assinatura ativa para acessar este recurso.') {
    super(message, 'Pagamento Necessário')
  }
}
