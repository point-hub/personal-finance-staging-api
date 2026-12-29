import type { IController, IControllerInput } from '@point-hub/papi';

import { GeneralLedgerRepository } from '../repositories/general-ledger.repository';
import { GeneralLedgerUseCase } from '../use-cases/general-ledger.use-case';

export const generalLedgerController: IController = async (controllerInput: IControllerInput) => {
  // Initialize repositories and utilities
  const generalLedgerRepository = new GeneralLedgerRepository(controllerInput.database);

  // Initialize use case with dependencies
  const generalLedgerUseCase = new GeneralLedgerUseCase({
    generalLedgerRepository,
  });

  // Execute business logic
  const response = await generalLedgerUseCase.handle({
    authUser: controllerInput.req['authUser'],
    requestId: controllerInput.req['requestId'],
    query: controllerInput.req['query'],
  });

  // Handle failed response
  if (response.status === 'failed') {
    controllerInput.res.status(response.error.code);
    controllerInput.res.statusMessage = response.error.message;
    controllerInput.res.json(response.error);
    return;
  }
  // Commit transaction and send response
  controllerInput.res.status(200);
  controllerInput.res.json(response.data);
};
