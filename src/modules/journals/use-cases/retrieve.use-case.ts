import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { hasAccess } from '@/modules/_shared/utils/authorization.utils';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { IAuthUser } from '@/modules/users/entities/entity';

import type { IRetrieveRepository } from '../repositories/retrieve.repository';

export interface IInput {
  authUser: IAuthUser | null
  requestId: string
  filter: {
    _id: string
  }
}

export interface IDeps {
  retrieveRepository: IRetrieveRepository
}

export interface ISuccessData {
  _id?: string
  date?: Date
  source_type?: string
  source_id?: string
  chart_of_account_id?: string
  subledger_type?: string
  subledger_id?: string
  allocation_id?: string
  description?: string
  debit?: number
  credit?: number
  created_at?: Date
  created_by_id?: string
}

export class RetrieveUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Journals',
      feature: 'Retrieve',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser.role?.permissions, 'journals:read')) {
      log.error('Forbidden request. User does not have permission "journals:read".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Retrieve a journal by its _id.');
    const response = await this.deps.retrieveRepository.handle(input.filter._id);
    if (!response) {
      log.error(`Requested resource "${input.filter._id}" was not found.`);
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Return a success response.');
    return this.success(response);
  }
}