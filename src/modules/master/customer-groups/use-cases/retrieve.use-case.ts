import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { hasAccess } from '@/modules/_shared/utils/authorization.utils';
import { logger } from '@/modules/_shared/utils/logger.utils';
import { redact } from '@/modules/_shared/utils/redact.utils';
import type { IAuthUser } from '@/modules/users/entities/entity';

import { MASTER_CUSTOMER_GROUPS_MODULE } from '../constants';
import type { IRetrieveOutput, IRetrieveRepository } from '../repositories/retrieve.repository';

/**
 * Defines the input required to retrieve a single master customergroup record.
 */
export interface IInput {
  /** The authenticated user requesting the record. */
  authUser: IAuthUser | null

  /** Unique identifier assigned to each incoming request. */
  requestId: string

  /** Filter criteria used to identify the record. */
  filter: {
    /** The unique ID of the master customergroup record. */
    _id: string
  }
}

/**
 * Defines the dependencies required by the retrieve use case.
 */
export interface IDeps {
  /** Repository responsible for retrieving a single master customergroup record. */
  retrieveRepository: IRetrieveRepository
}

/**
 * Use case for retrieving a single master customergroup record.
 */
export class RetrieveUseCase extends BaseUseCase<IInput, IDeps, IRetrieveOutput> {
  /**
   * Retrieves an master customergroup record by its ID.
   *
   * @param input - The authenticated user and record filter.
   * @returns The retrieved record or a failure response.
   */
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<IRetrieveOutput> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Master Master Customer Groups',
      feature: 'Retrieve',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser.role?.permissions, 'master:customer-groups:read')) {
      log.error('Forbidden request. User does not have permission "master:customer-groups:read".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Retrieve a record from the database.');
    const response = await this.deps.retrieveRepository.handle(input.filter._id);
    if (!response) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Return a success response.');
    return this.success(redact(response, MASTER_CUSTOMER_GROUPS_MODULE.REDACT_FIELDS));
  }
}