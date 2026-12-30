import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import type { AfterCommit } from '@/database/transaction';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { ICacheService } from '@/modules/_shared/services/cache.service';
import { type ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import type { IUniqueValidationService } from '@/modules/_shared/services/unique-validation.service';
import type { IUserAgent } from '@/modules/_shared/types/user-agent.type';
import { hasAccess } from '@/modules/_shared/utils/authorization.utils';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { IAblyService } from '@/modules/ably/services/ably.service';
import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';
import type { IAuditLogService } from '@/modules/audit-logs/services/audit-log.service';
import type { ICodeGeneratorService } from '@/modules/counters/services/code-generator.service';
import type { IAuthUser } from '@/modules/users/entities/entity';

import { MASTER_SUPPLIERS_MODULE } from '../constants';
import { CreateMasterSupplierEntity, type ICreateMasterSupplier } from '../entities/create.entity';
import type { ICreateRepository } from '../repositories/create.repository';
import { createRules } from '../rules/create.rules';

/**
 * Defines the input required to create an master supplier record.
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

  /** Data required to create an master supplier record. */
  data: ICreateMasterSupplier
}

/**
 * Defines the dependencies required by the create use case.
 */
export interface IDeps {
  /** Callback for executing operations after a database transaction commits. */
  afterCommit: AfterCommit

  /** Repository for creating an master supplier record. */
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

  /** Service for caching query results and invalidating them when data changes. */
  cacheService: ICacheService
}

/**
 * Represents the successful output of the create operation.
 */
export interface ISuccessData {
  /** ID of the newly created record. */
  inserted_id: string
}

/**
 * Use case for creating an master supplier record.
 */
export class CreateUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  /**
   * Executes the create operation.
   *
   * @param input - Input containing the master supplier data and authenticated user.
   * @returns The created record ID or a failure response.
   */
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Master Suppliers',
      feature: 'Create',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser.role?.permissions, 'master:suppliers:create')) {
      log.error('Forbidden request. User does not have permission "master:suppliers:create".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.data, createRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Normalizes data.');
    const masterSupplierEntity = new CreateMasterSupplierEntity({
      code: input.data.code,
      name: input.data.name,
      email: input.data.email,
      phone: input.data.phone,
      address: input.data.address,
      group_id: input.data.group_id,
      notes: input.data.notes,
      is_archived: false,
      created_at: new Date(),
      created_by_id: input.authUser._id,
      updated_at: new Date(),
      updated_by_id: input.authUser._id,
    });

    log.debug('Validating unique code field.');
    const uniqueCodeErrors = await this.deps.uniqueValidationService.validate(MASTER_SUPPLIERS_MODULE.COLLECTION, { code: input.data.code });
    if (uniqueCodeErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueCodeErrors });
    }

    log.debug('Validating unique name field.');
    const uniqueNameErrors = await this.deps.uniqueValidationService.validate(MASTER_SUPPLIERS_MODULE.COLLECTION, { name: input.data.name });
    if (uniqueNameErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueNameErrors });
    }

    log.debug('Save the data to the database.');
    const createResponse = await this.deps.createRepository.handle(masterSupplierEntity.data);

    log.debug('Increment the code counter.');
    await this.deps.codeGeneratorService.increment(MASTER_SUPPLIERS_MODULE.COLLECTION);

    log.debug('Rejecting update when no fields have changed.');
    const changes = this.deps.auditLogService.buildChanges(
      {},
      masterSupplierEntity.data,
      { redactFields: MASTER_SUPPLIERS_MODULE.REDACT_FIELDS },
    );
    if (changes.summary.fields?.length === 0) {
      log.error('No fields have changed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.NO_CHANGES });
    }

    log.debug('Create an audit log entry for this operation.');
    const dataLog = {
      operation_id: this.deps.auditLogService.generateOperationId(),
      entity_type: MASTER_SUPPLIERS_MODULE.COLLECTION,
      entity_id: createResponse.inserted_id,
      entity_ref: input.data.code,
      actor_type: AUDIT_LOGS_MODULE.ACTOR_TYPE.USER,
      actor_id: input.authUser._id,
      actor_name: input.authUser.username,
      action: MASTER_SUPPLIERS_MODULE.ACTION.CREATE,
      module: MASTER_SUPPLIERS_MODULE.NAME,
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
        type: MASTER_SUPPLIERS_MODULE.NAME,
        actor_id: actorId,
        recipient_id: actorId,
        is_read: false,
        created_at: new Date(),
        entities: {
          [MASTER_SUPPLIERS_MODULE.COLLECTION]: createResponse.inserted_id,
        },
        data: dataLog,
      });
    });

    this.deps.afterCommit(async () => {
      log.debug('Invalidate the cache.');
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await this.deps.cacheService.invalidate(MASTER_SUPPLIERS_MODULE.COLLECTION);
          return;
        } catch {
          log.error(`Cache invalidation failed (attempt ${attempt} of 3).`);
          if (attempt < 3) await new Promise(resolve => setTimeout(resolve, attempt * 100));
        }
      }
    });

    log.debug('Return a success response.');
    return this.success({
      inserted_id: createResponse.inserted_id,
    });
  }
}