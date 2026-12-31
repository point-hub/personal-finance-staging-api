import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import type { AfterCommit } from '@/database/transaction';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import type { IUniqueValidationService } from '@/modules/_shared/services/unique-validation.service';
import type { IUserAgent } from '@/modules/_shared/types/user-agent.type';
import { hasAccess } from '@/modules/_shared/utils/authorization.utils';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { IAblyService } from '@/modules/ably/services/ably.service';
import type { IAccountingJournalService } from '@/modules/accounting/journals/services/journal.service';
import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';
import type { IAuditLogService } from '@/modules/audit-logs/services/audit-log.service';
import type { IAuthUser } from '@/modules/users/entities/entity';

import { FINANCE_CASH_PAYMENTS_MODULE } from '../constants';
import { type IUpdateFinanceCashPayment, UpdateFinanceCashPaymentEntity } from '../entities/update.entity';
import type { IRetrieveRawRepository } from '../repositories/retrieve-raw.repository';
import type { IUpdateRepository } from '../repositories/update.repository';
import { updatePayRules } from '../rules/update-pay.rules';
import { updateReceiveRules } from '../rules/update-receive.rules';
import { buildJournalEntries } from '../utils/build-journal-entries';

/**
 * Defines the input required to update an finance cashpayment record.
 */
export interface IInput {
  /** The IP address of the user making the request. */
  ip: string

  /** The authenticated user performing the update. */
  authUser: IAuthUser | null

  /** Unique identifier assigned to each incoming request. */
  requestId: string

  /** Information about the user's device, browser, and operating system. */
  userAgent: IUserAgent

  /** Filter criteria used to identify the record. */
  filter: {
    /** The unique ID of the finance cashpayment record. */
    _id: string
  }

  /** Fields to update on the finance cashpayment record. */
  data: IUpdateFinanceCashPayment & {
    /** Reason provided by the user for the update. */
    reason?: string
  }
}

/**
 * Defines the dependencies required by the update use case.
 */
export interface IDeps {
  /** Callback for executing operations after a database transaction commits. */
  afterCommit: AfterCommit

  /** Repository for updating an finance cashpayment record. */
  updateRepository: IUpdateRepository

  /** Repository for retrieving a raw finance cashpayment record. */
  retrieveRawRepository: IRetrieveRawRepository

  /** Service for publishing realtime events. */
  ablyService: IAblyService

  /** Service for creating and managing audit log records. */
  auditLogService: IAuditLogService

  /** Service for validating input against the schema rules. */
  schemaValidationService: ISchemaValidationService

  /** Service for checking unique field constraints. */
  uniqueValidationService: IUniqueValidationService

  /** Service for posting and reversing accounting journal entries. */
  journalService: IAccountingJournalService
}

/**
 * Defines the successful response data returned by the use case.
 */
export interface ISuccessData {
  /** Number of records matched by the update operation. */
  matched_count: number

  /** Number of records modified by the update operation. */
  modified_count: number
}

/**
 * Use case for updating an existing finance cashpayment record.
 */
export class UpdateUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  /**
   * Validates and updates an finance cashpayment record.
   *
   * @param input - The authenticated user, record ID, update data, and request metadata.
   * @returns The update result or a failure response.
   */
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Master Finance Cash Payments',
      feature: 'Update',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser.role?.permissions, 'finance:cash-payments:update')) {
      log.error('Forbidden request. User does not have permission "finance:cash-payments:update".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.data, input.data.type === 'pay' ? updatePayRules : updateReceiveRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Check if the record exists.');
    const existingRecord = await this.deps.retrieveRawRepository.handle(input.filter._id);
    if (!existingRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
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

    const financeCashPaymentEntity = new UpdateFinanceCashPaymentEntity({
      contact_id: input.data.contact_id,
      contact_type: input.data.contact_type,
      cash_account_id: input.data.cash_account_id,
      details: details,
      received: input.data.received,
      disbursed: input.data.disbursed,
      notes: input.data?.notes,
      updated_at: new Date(),
      updated_by_id: input.authUser._id,
    });

    log.debug('Validating unique code field.');
    const uniqueCodeErrors = await this.deps.uniqueValidationService.validate(
      FINANCE_CASH_PAYMENTS_MODULE.COLLECTION,
      { code: input.data?.code },
      { except: { _id: input.filter._id } },
    );
    if (uniqueCodeErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueCodeErrors });
    }

    log.debug('Save the data to the database.');
    const response = await this.deps.updateRepository.handle(input.filter._id, financeCashPaymentEntity.data);

    log.debug('Check if the updated record exists.');
    const updatedRecord = await this.deps.retrieveRawRepository.handle(input.filter._id);
    if (!updatedRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Create the journal entries.');
    await this.deps.journalService.reverse(FINANCE_CASH_PAYMENTS_MODULE.COLLECTION, input.filter._id, input.authUser._id);
    await this.deps.journalService.posting(
      buildJournalEntries(updatedRecord, input.filter._id, input.authUser._id),
    );

    log.debug('Rejecting update when no fields have changed.');
    const changes = this.deps.auditLogService.buildChanges(
      existingRecord,
      updatedRecord,
      { redactFields: FINANCE_CASH_PAYMENTS_MODULE.REDACT_FIELDS });
    if (changes.summary.fields?.length === 0) {
      log.error('No fields have changed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.NO_CHANGES });
    }

    log.debug('Create an audit log entry for this operation.');
    const dataLog = {
      operation_id: this.deps.auditLogService.generateOperationId(),
      entity_type: FINANCE_CASH_PAYMENTS_MODULE.COLLECTION,
      entity_id: input.filter._id,
      entity_ref: existingRecord.code,
      actor_type: AUDIT_LOGS_MODULE.ACTOR_TYPE.USER,
      actor_id: input.authUser._id,
      actor_name: input.authUser.username,
      action: FINANCE_CASH_PAYMENTS_MODULE.ACTION.UPDATE,
      module: FINANCE_CASH_PAYMENTS_MODULE.NAME,
      user_reason: input.data?.reason,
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
          [FINANCE_CASH_PAYMENTS_MODULE.COLLECTION]: input.filter._id,
        },
        data: dataLog,
      });
    });

    log.debug('Return a success response.');
    return this.success({
      matched_count: response.matched_count,
      modified_count: response.modified_count,
    });
  }
}