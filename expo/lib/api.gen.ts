// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface AddFavoriteToTasksInput {
  id: string;
  taskId: string;
  due: string;
}
export interface AddFavoriteToTasksOutput {
  task: {
    id: string;
    title: string;
    notes: string | null;
    due: string | null;
    remindAt: string | null;
    recurrence: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly" | "__unknown__") | null;
    order: number;
    completed: boolean;
    completedAt: string | null;
    createdAt: string;
  };
  favorite: {
    id: string;
    title: string;
    notes: string | null;
    recurrence: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly" | "__unknown__") | null;
    pinned: boolean;
    usageCount: number;
    createdAt: string;
  };
}
export function addFavoriteToTasks(input: AddFavoriteToTasksInput): Promise<AddFavoriteToTasksOutput> {
  const { id, ...rest } = input;
  return api.post<AddFavoriteToTasksOutput>(`/api/public/favorites/${encodeURIComponent(String(id))}/add`, rest).then((data) => _knownEnums(data, {"props":{"task":{"props":{"recurrence":{"anyOf":{"string":{"enum":["daily","weekdays","weekends","weekly","monthly","yearly"]}}}}},"favorite":{"props":{"recurrence":{"anyOf":{"string":{"enum":["daily","weekdays","weekends","weekly","monthly","yearly"]}}}}}}}) as AddFavoriteToTasksOutput);
}

export interface ClearArchiveOutput {
  deleted: number;
}
export function clearArchive(): Promise<ClearArchiveOutput> {
  return api.delete<ClearArchiveOutput>(`/api/public/archive`);
}

export interface CompleteTaskInput {
  id: string;
  next?: {
    id: string;
    due: string;
    remindAt?: string | null;
  };
}
export interface CompleteTaskOutput {
  done: {
    id: string;
    title: string;
    notes: string | null;
    due: string | null;
    remindAt: string | null;
    recurrence: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly" | "__unknown__") | null;
    order: number;
    completed: boolean;
    completedAt: string | null;
    createdAt: string;
  };
  next: {
    id: string;
    title: string;
    notes: string | null;
    due: string | null;
    remindAt: string | null;
    recurrence: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly" | "__unknown__") | null;
    order: number;
    completed: boolean;
    completedAt: string | null;
    createdAt: string;
  } | null;
}
export function completeTask(input: CompleteTaskInput): Promise<CompleteTaskOutput> {
  const { id, ...rest } = input;
  return api.post<CompleteTaskOutput>(`/api/public/tasks/${encodeURIComponent(String(id))}/complete`, rest).then((data) => _knownEnums(data, {"props":{"done":{"props":{"recurrence":{"anyOf":{"string":{"enum":["daily","weekdays","weekends","weekly","monthly","yearly"]}}}}},"next":{"anyOf":{"object":{"props":{"recurrence":{"anyOf":{"string":{"enum":["daily","weekdays","weekends","weekly","monthly","yearly"]}}}}}}}}}) as CompleteTaskOutput);
}

export interface CreateFavoriteInput {
  id?: string;
  title: string;
  notes?: string | null;
  recurrence?: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly") | null;
  pinned?: boolean;
  usageCount?: number;
}
export interface CreateFavoriteOutput {
  id: string;
  title: string;
  notes: string | null;
  recurrence: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly" | "__unknown__") | null;
  pinned: boolean;
  usageCount: number;
  createdAt: string;
}
export function createFavorite(input: CreateFavoriteInput): Promise<CreateFavoriteOutput> {
  return api.post<CreateFavoriteOutput>(`/api/public/favorites`, input).then((data) => _knownEnums(data, {"props":{"recurrence":{"anyOf":{"string":{"enum":["daily","weekdays","weekends","weekly","monthly","yearly"]}}}}}) as CreateFavoriteOutput);
}

export interface CreateTaskInput {
  id?: string;
  title: string;
  notes?: string | null;
  due: string | null;
  remindAt?: string | null;
  recurrence?: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly") | null;
  order?: number;
}
export interface CreateTaskOutput {
  id: string;
  title: string;
  notes: string | null;
  due: string | null;
  remindAt: string | null;
  recurrence: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly" | "__unknown__") | null;
  order: number;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
}
export function createTask(input: CreateTaskInput): Promise<CreateTaskOutput> {
  return api.post<CreateTaskOutput>(`/api/public/tasks`, input).then((data) => _knownEnums(data, {"props":{"recurrence":{"anyOf":{"string":{"enum":["daily","weekdays","weekends","weekly","monthly","yearly"]}}}}}) as CreateTaskOutput);
}

export interface DeleteAccountOutput {
  deleted: true | "__unknown__";
}
export function deleteAccount(): Promise<DeleteAccountOutput> {
  return api.delete<DeleteAccountOutput>(`/api/public/account`).then((data) => _knownEnums(data, {"props":{"deleted":{"enum":[true]}}}) as DeleteAccountOutput);
}

export interface DeleteFavoriteInput {
  id: string;
}
export interface DeleteFavoriteOutput {
  id: string;
}
export function deleteFavorite(input: DeleteFavoriteInput): Promise<DeleteFavoriteOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteFavoriteOutput>(`/api/public/favorites/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface DeleteTaskInput {
  id: string;
}
export interface DeleteTaskOutput {
  id: string;
}
export function deleteTask(input: DeleteTaskInput): Promise<DeleteTaskOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteTaskOutput>(`/api/public/tasks/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetLinksOutput {
  privacyUrl: string;
}
export function getLinks(): Promise<GetLinksOutput> {
  return api.get<GetLinksOutput>(`/api/public/links`);
}

export interface ListArchiveOutput {
  tasks: {
    id: string;
    title: string;
    notes: string | null;
    due: string | null;
    remindAt: string | null;
    recurrence: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly" | "__unknown__") | null;
    order: number;
    completed: boolean;
    completedAt: string | null;
    createdAt: string;
  }[];
  total: number;
}
export function listArchive(): Promise<ListArchiveOutput> {
  return api.get<ListArchiveOutput>(`/api/public/archive`).then((data) => _knownEnums(data, {"props":{"tasks":{"items":{"props":{"recurrence":{"anyOf":{"string":{"enum":["daily","weekdays","weekends","weekly","monthly","yearly"]}}}}}}}}) as ListArchiveOutput);
}

export interface ListFavoritesOutput {
  favorites: {
    id: string;
    title: string;
    notes: string | null;
    recurrence: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly" | "__unknown__") | null;
    pinned: boolean;
    usageCount: number;
    createdAt: string;
  }[];
}
export function listFavorites(): Promise<ListFavoritesOutput> {
  return api.get<ListFavoritesOutput>(`/api/public/favorites`).then((data) => _knownEnums(data, {"props":{"favorites":{"items":{"props":{"recurrence":{"anyOf":{"string":{"enum":["daily","weekdays","weekends","weekly","monthly","yearly"]}}}}}}}}) as ListFavoritesOutput);
}

export interface ListTasksOutput {
  tasks: {
    id: string;
    title: string;
    notes: string | null;
    due: string | null;
    remindAt: string | null;
    recurrence: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly" | "__unknown__") | null;
    order: number;
    completed: boolean;
    completedAt: string | null;
    createdAt: string;
  }[];
}
export function listTasks(): Promise<ListTasksOutput> {
  return api.get<ListTasksOutput>(`/api/public/tasks`).then((data) => _knownEnums(data, {"props":{"tasks":{"items":{"props":{"recurrence":{"anyOf":{"string":{"enum":["daily","weekdays","weekends","weekly","monthly","yearly"]}}}}}}}}) as ListTasksOutput);
}

export interface ReopenTaskInput {
  id: string;
  nextId?: string;
}
export interface ReopenTaskOutput {
  id: string;
  title: string;
  notes: string | null;
  due: string | null;
  remindAt: string | null;
  recurrence: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly" | "__unknown__") | null;
  order: number;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
}
export function reopenTask(input: ReopenTaskInput): Promise<ReopenTaskOutput> {
  const { id, ...rest } = input;
  return api.post<ReopenTaskOutput>(`/api/public/tasks/${encodeURIComponent(String(id))}/reopen`, rest).then((data) => _knownEnums(data, {"props":{"recurrence":{"anyOf":{"string":{"enum":["daily","weekdays","weekends","weekly","monthly","yearly"]}}}}}) as ReopenTaskOutput);
}

export interface ReorderTasksInput {
  /**
   * @minItems 1
   * @maxItems 500
   */
  ids: string[];
}
export interface ReorderTasksOutput {
  ids: string[];
}
export function reorderTasks(input: ReorderTasksInput): Promise<ReorderTasksOutput> {
  return api.post<ReorderTasksOutput>(`/api/public/tasks/reorder`, input);
}

export interface UpdateFavoriteInput {
  id: string;
  title?: string;
  pinned?: boolean;
}
export interface UpdateFavoriteOutput {
  id: string;
  title: string;
  notes: string | null;
  recurrence: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly" | "__unknown__") | null;
  pinned: boolean;
  usageCount: number;
  createdAt: string;
}
export function updateFavorite(input: UpdateFavoriteInput): Promise<UpdateFavoriteOutput> {
  const { id, ...rest } = input;
  return api.patch<UpdateFavoriteOutput>(`/api/public/favorites/${encodeURIComponent(String(id))}`, rest).then((data) => _knownEnums(data, {"props":{"recurrence":{"anyOf":{"string":{"enum":["daily","weekdays","weekends","weekly","monthly","yearly"]}}}}}) as UpdateFavoriteOutput);
}

export interface UpdateTaskInput {
  id: string;
  title?: string;
  notes?: string | null;
  due?: string | null;
  remindAt?: string | null;
  recurrence?: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly") | null;
}
export interface UpdateTaskOutput {
  id: string;
  title: string;
  notes: string | null;
  due: string | null;
  remindAt: string | null;
  recurrence: ("daily" | "weekdays" | "weekends" | "weekly" | "monthly" | "yearly" | "__unknown__") | null;
  order: number;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
}
export function updateTask(input: UpdateTaskInput): Promise<UpdateTaskOutput> {
  const { id, ...rest } = input;
  return api.patch<UpdateTaskOutput>(`/api/public/tasks/${encodeURIComponent(String(id))}`, rest).then((data) => _knownEnums(data, {"props":{"recurrence":{"anyOf":{"string":{"enum":["daily","weekdays","weekends","weekly","monthly","yearly"]}}}}}) as UpdateTaskOutput);
}
