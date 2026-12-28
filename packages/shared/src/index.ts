export type HealthResponse = {
  status: "ok";
  service: "api";
  db: "connected" | "disconnected";
};

export type CreateRequestInput = {
  /** 表示互換用。APIでは認証ユーザーのチームを使い、この値を無視する。 */
  teamId?: string;
  title: string;
  body: string;
};

export type RequestStatus = "Draft" | "Pending" | "Approved" | "Rejected" | "Deleted";

/** 既存の申請を変更するときは、画面で確認した版を指定する。0も有効。 */
export type RequestVersionInput = { expectedVersion: number };
export type EditRequestInput = RequestVersionInput & { title?: string; body?: string };
export type DecisionInput = RequestVersionInput & { reason?: string };

/** 申請の保存時点の情報。versionは同じ申請の更新成功時だけ進む。 */
export type RequestDto = {
  version: number;
  id: string;
  teamId: string;
  createdBy: string;
  title: string;
  body: string;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type ApprovalDto = {
  id: string;
  requestId: string;
  actedBy: string;
  actionType: "Approved" | "Rejected";
  reason: string | null;
  createdAt: string;
};

/** 詳細取得時の表示用。更新を許可する証明には使わない。 */
export type RequestPermissions = {
  canEdit: boolean;
  canSubmit: boolean;
  canApprove: boolean;
  canReject: boolean;
  canRevise: boolean;
  canDelete: boolean;
};

export type RequestDetailDto = {
  permissions: RequestPermissions;
  request: RequestDto;
  approvals: ApprovalDto[];
};

export type LoginInput = {
  email: string;
  password: string;
};

export type AuthUserDto = {
  id: string;
  email: string;
  displayName: string | null;
  language: "ja" | "en";
  teamId: string;
  role: UserRole;
  isActive: boolean;
};

export type UserRole = "Applicant" | "Approver" | "Admin";

export type AuthMeDto = AuthUserDto;

export type CsrfTokenDto = {
  csrfToken: string;
};

export type UpdateAccountInput = {
  displayName?: string | null;
  language?: "ja" | "en";
};

export type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
};

export type UserManagementDto = AuthUserDto & {
  createdAt: string;
  updatedAt: string;
};

export type CreateUserInput = {
  email: string;
  password: string;
  displayName?: string | null;
  language?: "ja" | "en";
  teamId?: string;
  role?: UserRole;
};

export type UpdateUserInput = {
  displayName?: string | null;
  language?: "ja" | "en";
  teamId?: string;
  role?: UserRole;
  isActive?: boolean;
};

export type RequestListScope = "all" | "mine" | "pendingApprovals";

/** 同一teamの削除済み以外の全件集計。mineは認証本人の件数。 */
export type RequestSummary = { total: number; mine: number; pending: number; approved: number; rejected: number; drafts: number };

export type ListRequestsInput = {
  scope?: RequestListScope;
  teamId: string;
  status?: RequestStatus;
  includeDeleted?: boolean;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
};

export type ListRequestsResponse = {
  items: RequestDto[];
  page: number;
  limit: number;
  total: number;
};
