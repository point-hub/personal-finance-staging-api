import type { IController, IControllerInput } from '@point-hub/papi';

import { CashBankReportRepository } from '../repositories/cash-bank-report.repository';
import { CashBankReportUseCase } from '../use-cases/cash-bank-report.use-case';

export const cashBankReportController: IController = async (controllerInput: IControllerInput) => {
  // Initialize repositories and utilities
  const cashBankReportRepository = new CashBankReportRepository(controllerInput.database);

  // Initialize use case with dependencies
  const cashBankReportUseCase = new CashBankReportUseCase({
    cashBankReportRepository,
  });

  // Execute business logic
  const response = await cashBankReportUseCase.handle({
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
