import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import type { AfterCommit } from '@/database/transaction';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { type ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import type { IUniqueValidationService } from '@/modules/_shared/services/unique-validation.service';
import type { IUserAgent } from '@/modules/_shared/types/user-agent.type';
import { hasAccess } from '@/modules/_shared/utils/authorization.utils';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { IAblyService } from '@/modules/ably/services/ably.service';
import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';
import type { IAuditLogService } from '@/modules/audit-logs/services/audit-log.service';
import type { ICodeGeneratorService } from '@/modules/counters/services/code-generator.service';
import type { IJournalEntries, IJournalService } from '@/modules/journals/services/journal.service';
import type { IAuthUser } from '@/modules/users/entities/entity';

import { FINANCE_CASH_PAYMENTS_MODULE } from '../constants';
import { CreateFinanceCashPaymentEntity, type ICreateFinanceCashPayment } from '../entities/create.entity';
import type { ICreateRepository } from '../repositories/create.repository';
import { createPayRules } from '../rules/create-pay.rules';
import { createReceiveRules } from '../rules/create-receive.rules';

/**
 * Defines the input required to create an finance cashpayment record.
 */
export interface IInput {
  /** Client IP address. */
  ip: string

  /** Authenticated user performing the operation. */
  authUser: IAuthUser | null

  /** Unique identifier assigned to each incoming request. */
  requestId: string

  /** Information about the client's device, browser, and operating system. */
  userAgent: IUserAgent

  /** Data required to create an finance cashpayment record. */
  data: ICreateFinanceCashPayment
}

/**
 * Defines the dependencies required by the create use case.
 */
export interface IDeps {
  /** Callback for executing operations after a database transaction commits. */
  afterCommit: AfterCommit

  /** Repository for creating an finance cashpayment record. */
  createRepository: ICreateRepository

  /** Service for publishing realtime events. */
  ablyService: IAblyService

  /** Service for creating and managing audit log records. */
  auditLogService: IAuditLogService

  /** Service for generating and incrementing record codes. */
  codeGeneratorService: ICodeGeneratorService

  /** Service for validating unique field constraints. */
  uniqueValidationService: IUniqueValidationService

  /** Service for validating input against schema rules. */
  schemaValidationService: ISchemaValidationService

  journalService: IJournalService
}

/**
 * Represents the successful output of the create operation.
 */
export interface ISuccessData {
  /** ID of the newly created record. */
  inserted_id: string
}

/**
 * Use case for creating an finance cashpayment record.
 */
export class CreateUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  /**
   * Executes the create operation.
   *
   * @param input - Input containing the finance cashpayment data and authenticated user.
   * @returns The created record ID or a failure response.
   */
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Master Finance Cash Payments',
      feature: 'Create',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser.role?.permissions, 'finance:cash-payments:create')) {
      log.error('Forbidden request. User does not have permission "finance:cash-payments:update".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.data, input.data.type === 'pay' ? createPayRules : createReceiveRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Normalizes data.');
    const details = input.data.details?.map((detail) => {
      return {
        row_id: detail.row_id,
        account_id: detail.account_id,
        allocation_id: detail.allocation_id,
        description: detail.description,
        amount: detail.amount,
      };
    });

    const financeCashPaymentEntity = new CreateFinanceCashPaymentEntity({
      type: input.data.type,
      date: input.data.date,
      code: input.data.code,
      contact_id: input.data.contact_id,
      contact_type: input.data.contact_type,
      cash_account_id: input.data.cash_account_id,
      details: details,
      received: input.data.received,
      disbursed: input.data.disbursed,
      notes: input.data.notes,
      created_at: new Date(),
      created_by_id: input.authUser._id,
      updated_at: new Date(),
      updated_by_id: input.authUser._id,
    });

    log.debug('Validating unique code field.');
    const uniqueCodeErrors = await this.deps.uniqueValidationService.validate(FINANCE_CASH_PAYMENTS_MODULE.COLLECTION, { code: input.data.code });
    if (uniqueCodeErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueCodeErrors });
    }

    log.debug('Save the data to the database.');
    const createResponse = await this.deps.createRepository.handle(financeCashPaymentEntity.data);

    log.debug('Create the journal entries.');
    await this.deps.journalService.entry(
      this.buildJournalEntries(input, createResponse.inserted_id),
    );

    log.debug('Increment the code counter.');
    if (input.data.type === 'pay') {
      await this.deps.codeGeneratorService.increment(FINANCE_CASH_PAYMENTS_MODULE.COLLECTION + '_out');
    } else if (input.data.type === 'receive') {
      await this.deps.codeGeneratorService.increment(FINANCE_CASH_PAYMENTS_MODULE.COLLECTION + '_in');
    }

    log.debug('Rejecting update when no fields have changed.');
    const changes = this.deps.auditLogService.buildChanges(
      {},
      financeCashPaymentEntity.data,
      { redactFields: FINANCE_CASH_PAYMENTS_MODULE.REDACT_FIELDS },
    );
    if (changes.summary.fields?.length === 0) {
      log.error('No fields have changed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.NO_CHANGES });
    }

    log.debug('Create an audit log entry for this operation.');
    const dataLog = {
      operation_id: this.deps.auditLogService.generateOperationId(),
      entity_type: FINANCE_CASH_PAYMENTS_MODULE.COLLECTION,
      entity_id: createResponse.inserted_id,
      entity_ref: input.data.code,
      actor_type: AUDIT_LOGS_MODULE.ACTOR_TYPE.USER,
      actor_id: input.authUser._id,
      actor_name: input.authUser.username,
      action: FINANCE_CASH_PAYMENTS_MODULE.ACTION.CREATE,
      module: FINANCE_CASH_PAYMENTS_MODULE.NAME,
      changes: changes,
      metadata: {
        ip: input.ip,
        device: input.userAgent.device,
        browser: input.userAgent.browser,
        os: input.userAgent.os,
      },
      created_at: new Date(),
    };
    await this.deps.auditLogService.log(dataLog);

    const actorId = input.authUser._id;
    this.deps.afterCommit(async () => {
      log.debug('Publishing realtime notification event to the recipient channel.');
      this.deps.ablyService.publish(`notifications:${actorId}`, 'logs:new', {
        type: FINANCE_CASH_PAYMENTS_MODULE.NAME,
        actor_id: actorId,
        recipient_id: actorId,
        is_read: false,
        created_at: new Date(),
        entities: {
          [FINANCE_CASH_PAYMENTS_MODULE.COLLECTION]: createResponse.inserted_id,
        },
        data: dataLog,
      });
    });

    log.debug('Return a success response.');
    return this.success({
      inserted_id: createResponse.inserted_id,
    });
  }

  /**
   * Creates an offsetting pair for each detail.
   * Pay: debit the detail account, credit cash.
   * Receive: debit cash, credit the detail account.
   */
  private buildJournalEntries(input: IInput, sourceId: string): IJournalEntries[] {
    const { data } = input;
    const isPay = data.type === 'pay';
    const details = data.details ?? [];

    const source = {
      date: new Date(data.date as string),
      source_type: FINANCE_CASH_PAYMENTS_MODULE.COLLECTION,
      source_id: sourceId,
      created_by_id: input.authUser?._id,
    };

    const cashLine = (amount: number, description: string): IJournalEntries => ({
      ...source,
      chart_of_account_id: data.cash_account_id as string,
      description,
      // A negative amount goes to the opposite side.
      debit: isPay ? Math.max(-amount, 0) : Math.max(amount, 0),
      credit: isPay ? Math.max(amount, 0) : Math.max(-amount, 0),
    });

    const entries = details.flatMap((detail): IJournalEntries[] => {
      const amount = Number(detail.amount);
      const description = detail.description ?? data.notes ?? '';

      const detailLine: IJournalEntries = {
        ...source,
        chart_of_account_id: detail.account_id as string,
        allocation_id: detail.allocation_id,
        subledger_type: data.contact_type,
        subledger_id: data.contact_id,
        description,
        debit: isPay ? amount : 0,
        credit: isPay ? 0 : amount,
      };

      return [detailLine, cashLine(amount, description)];
    });

    // Cash total that the details don't cover, such as a rounding gap.
    const cashAmount = Number(isPay ? data.disbursed : data.received);
    const detailTotal = details.reduce((total, detail) => total + Number(detail.amount), 0);
    const gap = Number((cashAmount - detailTotal).toFixed(4));

    if (gap !== 0) {
      entries.push(cashLine(gap, 'Rounding difference'));
    }

    return entries;
  }
}