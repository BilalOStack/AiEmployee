/** ISO-8601 string. All dates cross the API boundary as ISO strings. */
export type ISODateString = string;

/** Standard envelope for every API response. */
export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  /** Firestore cursor for the next page, when cursor pagination is in use. */
  nextCursor?: string | null;
}

export interface PaginationQuery {
  page?: number;
  pageSize?: number;
  cursor?: string;
}

export interface SortQuery {
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/** Fields present on every persisted document. */
export interface BaseDocument {
  id: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}
