/** 申請HTTPの入力schema・認可境界と、usecaseの結果変換を担当する。 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { RequestRepository } from "../../../application/ports/RequestRepository.js";
import { RequestVersionConflictError } from "../../../application/errors/RequestVersionConflictError.js";
import type { MutationInput } from "../../../application/requests/loadForMutation.js";
import type { ListRequestsInput, EditRequestInput, DecisionInput } from "@miniflow/shared";
import { InputValidationError } from "../../../application/errors/InputValidationError.js";
import { StateConflictError } from "../../../domain/errors/StateConflictError.js";
import { AuthorizationError } from "../../../application/errors/AuthorizationError.js";
import { createRequest } from "../../../application/requests/CreateRequest.js";
import { approveRequest } from "../../../application/requests/ApproveRequest.js";
import { deleteRequest } from "../../../application/requests/DeleteRequest.js";
import { getRequestById } from "../../../application/requests/GetRequestById.js";
import { getRequestSummary } from "../../../application/requests/GetRequestSummary.js";
import { listRequests } from "../../../application/requests/ListRequests.js";
import { rejectRequest } from "../../../application/requests/RejectRequest.js";
import { reviseRequest } from "../../../application/requests/ReviseRequest.js";
import { submitRequest } from "../../../application/requests/SubmitRequest.js";
import { updateRequest } from "../../../application/requests/UpdateRequest.js";
import { idParams, createRequestSchema, updateRequestSchema, versionSchema, decisionSchema, requestListSchema, requestSummarySchema } from "../validation/schemas.js";
import { toRequestDetailDto, toRequestDto } from "../mappers/toRequestDto.js";

/**
 * Routes stay thin on purpose. If a request workflow rule changes, update the
 * use case or domain first and keep this file focused on HTTP translation.
 */
export function registerRequestRoutes(server: FastifyInstance, repository: RequestRepository) {

  server.post("/requests", { schema: createRequestSchema, preHandler: [server.requireAuth, server.requireCsrf] }, async (request, reply) => {
    const body = (request.body ?? {}) as Partial<{
      title: string;
      body: string;
    }>;

    try {
      if (!request.currentUser) {
        return reply.code(401).send(notAuthorizedError());
      }

      const createdRequest = await createRequest(repository, {
        actorId: request.currentUser.id,
        teamId: request.currentUser.teamId,
        title: body.title ?? "",
        body: body.body ?? ""
      });

      return reply.code(201).send(toRequestDto(createdRequest));
    } catch (error) {
      return handleRouteError(request, reply, error, "failed to create request");
    }
  });

  server.get("/requests/:id", { schema: { params: idParams }, preHandler: [server.requireAuth] }, async (request, reply) => {
    const params = request.params as { id?: string };

    try {
      if (!request.currentUser) {
        return reply.code(401).send(notAuthorizedError());
      }

      const foundRequest = await ensureRequestBelongsToCurrentTeam(
        repository,
        params.id ?? "",
        request.currentUser.teamId
      );

      if (!foundRequest) {
        return reply.code(404).send(notFoundError());
      }

      return reply.send(toRequestDetailDto(foundRequest));
    } catch (error) {
      return handleRouteError(request, reply, error, "failed to fetch request");
    }
  });

  server.get("/requests/summary", { schema: requestSummarySchema, preHandler: [server.requireAuth] }, async (request, reply) => {
    try {
      if (!request.currentUser) return reply.code(401).send(notAuthorizedError());
      return reply.send(await getRequestSummary(repository, request.currentUser.teamId, request.currentUser.id));
    } catch (error) { return handleRouteError(request, reply, error, "failed to summarize requests"); }
  });

  server.get("/requests", { schema: requestListSchema, preHandler: [server.requireAuth] }, async (request, reply) => {
    const query = request.query as Partial<{
      scope: ListRequestsInput["scope"];
      status: ListRequestsInput["status"];
      includeDeleted: string;
      from: string;
      to: string;
      page: string;
      limit: string;
    }>;

    try {
      if (!request.currentUser) {
        return reply.code(401).send(notAuthorizedError());
      }

      const response = await listRequests(repository, {
        teamId: request.currentUser.teamId,
        scope: query.scope,
        status: query.status,
        includeDeleted: query.includeDeleted === "true",
        from: query.from,
        to: query.to,
        page: query.page !== undefined ? Number(query.page) : undefined,
        limit: query.limit !== undefined ? Number(query.limit) : undefined
      }, request.currentUser);

      return reply.send({
        items: response.items.map(toRequestDto),
        page: response.page,
        limit: response.limit,
        total: response.total
      });
    } catch (error) {
      return handleRouteError(request, reply, error, "failed to list requests");
    }
  });

  const preHandler = [server.requireAuth, server.requireCsrf];
  type MutationRoute = { Params: { id: string }; Body: EditRequestInput & DecisionInput };

  // 本文をそのまま渡すと、認証から解決した本人や所属を外部入力で上書きできてしまう。
  function mutation(
    execute: (input: MutationInput, body: MutationRoute["Body"]) => ReturnType<typeof submitRequest>
  ) {
    return async (request: FastifyRequest<MutationRoute>, reply: FastifyReply) => {
      const user = request.currentUser;
      if (!user) return reply.code(401).send(notAuthorizedError());
      try {
        const result = await execute({
          id: request.params.id,
          actorId: user.id,
          teamId: user.teamId,
          actorRole: user.role,
          expectedVersion: request.body.expectedVersion
        }, request.body);
        if (!result) return reply.code(404).send(notFoundError());
        return reply.send(toRequestDto(result));
      } catch (error) {
        return handleRouteError(request, reply, error, "failed to change request");
      }
    };
  }

  server.patch<MutationRoute>("/requests/:id", { schema: updateRequestSchema, preHandler },
    mutation((input, body) => updateRequest(repository, { ...input, title: body.title, body: body.body })));

  const transition = { schema: versionSchema, preHandler };
  server.post<MutationRoute>("/requests/:id/submit", transition, mutation(input => submitRequest(repository, input)));
  server.post<MutationRoute>("/requests/:id/revise", transition, mutation(input => reviseRequest(repository, input)));
  server.post<MutationRoute>("/requests/:id/delete", transition, mutation(input => deleteRequest(repository, input)));

  const decision = { schema: decisionSchema, preHandler };
  server.post<MutationRoute>("/requests/:id/approve", decision,
    mutation((input, body) => approveRequest(repository, { ...input, reason: body.reason })));
  server.post<MutationRoute>("/requests/:id/reject", decision,
    mutation((input, body) => rejectRequest(repository, { ...input, reason: body.reason })));
}

async function ensureRequestBelongsToCurrentTeam(
  repository: RequestRepository,
  id: string,
  currentTeamId: string
) {
  const foundRequest = await getRequestById(repository, id);
  if (!foundRequest) {
    return null;
  }

  if (foundRequest.teamId !== currentTeamId) {
    throw new AuthorizationError("request belongs to another team");
  }

  return foundRequest;
}

function handleRouteError(
  request: FastifyRequest,
  reply: FastifyReply,
  error: unknown,
  fallbackMessage: string
) {
  if (error instanceof InputValidationError) {
    const statusCode = error.statusCode;
    return reply.code(statusCode).send({
      error: {
        code: "INVALID_INPUT",
        message: error.message,
        status: statusCode
      }
    });
  }

  if (error instanceof RequestVersionConflictError) {
    return reply.code(409).send({
      error: { code: "VERSION_CONFLICT", message: error.message, status: 409 }
    });
  }

  if (error instanceof StateConflictError) {
    return reply.code(409).send({
      error: {
        code: "STATE_CONFLICT",
        message: error.message,
        status: 409
      }
    });
  }

  if (error instanceof AuthorizationError) {
    return reply.code(error.statusCode).send({
      error: {
        code: "FORBIDDEN",
        message: error.message,
        status: error.statusCode
      }
    });
  }


  return reply.code(500).send({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: fallbackMessage,
      status: 500
    }
  });
}

function notFoundError() {
  return {
    error: {
      code: "NOT_FOUND",
      message: "request not found",
      status: 404
    }
  };
}

function notAuthorizedError() {
  return {
    error: {
      code: "UNAUTHORIZED",
      message: "authentication required",
      status: 401
    }
  };
}
