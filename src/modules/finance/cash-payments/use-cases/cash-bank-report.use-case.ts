import { BaseUseCase, type IPagination, type IQuery, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { hasAccess } from '@/modules/_shared/utils/authorization.utils';
import { logger } from '@/modules/_shared/utils/logger.utils';
import { redact } from '@/modules/_shared/utils/redact.utils';
import type { IAuthUser } from '@/modules/users/entities/entity';

import { FINANCE_CASH_PAYMENTS_MODULE } from '../constants';
import type { ICashBankReportRepository } from '../repositories/cash-bank-report.repository';
import type { IRetrieveOutput } from '../repositories/retrieve.repository';

/**
 * Defines the input required to retrieve multiple finance cashpayment records.
 */
export interface IInput {
  /** The authenticated user requesting the records. */
  authUser: IAuthUser | null

  /** Unique identifier assigned to each incoming request. */
  requestId: string

  /** Query parameters used for filtering, sorting, and pagination. */
  query: IQuery
}

/**
 * Defines the dependencies required by the cash-bank-report use case.
 */
export interface IDeps {
  /** Repository responsible for retrieving multiple finance cashpayment records. */
  cashBankReportRepository: ICashBankReportRepository
}

/**
 * Defines the successful response data returned by the use case.
 */
export interface ISuccessData {
  /** The retrieved finance cashpayment records. */
  data: IRetrieveOutput[]

  /** Pagination metadata for the retrieved records. */
  pagination: IPagination
}

/**
 * Use case for retrieving multiple finance cashpayment records.
 */
export class CashBankReportUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  /**
   * Retrieves finance cashpayment records and returns them with pagination metadata.
   *
   * @param input - The authenticated user and query parameters.
   * @returns The retrieved records and pagination metadata, or a failure response.
   */
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Master Finance Cash Payments',
      feature: 'CashBankReport',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser.role?.permissions, 'finance:cash-payments:read')) {
      log.error('Forbidden request. User does not have permission "finance:cash-payments:read".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Retrieve filtered data from the database.');
    input.query.user_id = input.authUser._id;
    input.query.private = hasAccess(input.authUser.role?.permissions, 'master:chart-of-accounts:private');
    const response = await this.deps.cashBankReportRepository.handle(input.query);

    log.debug('Return a success response.');
    return this.success({
      // Strip fields that must never reach the client.
      data: response.data.map(item => redact(item, FINANCE_CASH_PAYMENTS_MODULE.REDACT_FIELDS)),
      pagination: response.pagination,
    });
  }
}