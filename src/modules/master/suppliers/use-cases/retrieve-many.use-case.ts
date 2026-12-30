import { BaseUseCase, type IPagination, type IQuery, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { ICacheService } from '@/modules/_shared/services/cache.service';
import { hasAccess } from '@/modules/_shared/utils/authorization.utils';
import { logger } from '@/modules/_shared/utils/logger.utils';
import { redact } from '@/modules/_shared/utils/redact.utils';
import type { IAuthUser } from '@/modules/users/entities/entity';

import { MASTER_SUPPLIERS_MODULE } from '../constants';
import type { IRetrieveOutput } from '../repositories/retrieve.repository';
import type { IRetrieveManyRepository } from '../repositories/retrieve-many.repository';

/**
 * Defines the input required to retrieve multiple master supplier records.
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
 * Defines the dependencies required by the retrieve-many use case.
 */
export interface IDeps {
  /** Repository responsible for retrieving multiple master supplier records. */
  retrieveManyRepository: IRetrieveManyRepository

  cacheService: ICacheService
}

/**
 * Defines the successful response data returned by the use case.
 */
export interface ISuccessData {
  /** The retrieved master supplier records. */
  data: IRetrieveOutput[]

  /** Pagination metadata for the retrieved records. */
  pagination: IPagination
}

/**
 * Use case for retrieving multiple master supplier records.
 */
export class RetrieveManyUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  /**
   * Retrieves master supplier records and returns them with pagination metadata.
   *
   * @param input - The authenticated user and query parameters.
   * @returns The retrieved records and pagination metadata, or a failure response.
   */
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Master Suppliers',
      feature: 'RetrieveMany',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser.role?.permissions, 'master:suppliers:read')) {
      log.error('Forbidden request. User does not have permission "master:suppliers:read".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Return response from cache if exists.');
    const cacheKey = await this.deps.cacheService.buildKey(MASTER_SUPPLIERS_MODULE.COLLECTION, input.query);
    try {
      const cached = cacheKey ? await this.deps.cacheService.get<ISuccessData>(cacheKey) : null;
      if (cached) {
        log.debug('Return a cached response.');
        return this.success(cached);
      }
    } catch {
      log.error('Cache read failed. Falling back to the database.');
    }

    log.debug('Retrieve filtered data from the database.');
    const response = await this.deps.retrieveManyRepository.handle(input.query);
    const result = {
      // Strip fields that must never reach the client.
      data: response.data.map(item => redact(item, MASTER_SUPPLIERS_MODULE.REDACT_FIELDS)),
      pagination: response.pagination,
    };

    log.debug('Cache the response.');
    if (cacheKey) {
      try {
        await this.deps.cacheService.set(cacheKey, result, 3600); // 5 minutes
      } catch {
        log.error('Cache write failed.');
      }
    }

    log.debug('Return a success response.');
    return this.success(result);
  }
}