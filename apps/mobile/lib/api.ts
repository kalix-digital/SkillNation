import * as SecureStore from 'expo-secure-store';
import {
  DEVICE_HEADER,
  MOBILE_CLIENT_HEADER,
  MOBILE_CLIENT_VALUE,
  isApiFailure,
  isValidDeviceId,
  type ApiErrorCode,
  type ApiSuccess,
  type AuthTokens,
  type FeatureFlags,
  type LoginData,
  type PageInfo,
} from '@ednori/shared';
import type {
  BookmarkItem,
  Category,
  CourseDetail,
  CourseReviewPage,
  CourseSummary,
  EnrolmentSummary,
  EnrolOutcome,
  InAppNotification,
  LessonPayload,
  MeData,
  NotificationPage,
  ProgressUpdate,
  PublicInstructorProfile,
  QuizAttempt,
  QuizResultRow,
  FacePhotoResult,
  ProctoringEventType,
  ProctoringStatus,
  ReferralSummary,
  RegisterStatus,
  SearchOutput,
  StudentQuiz,
  StudentQuizLink,
  UnlockProgress,
} from './types';

/**
 * API client for the ednori mobile app (SN-MOB-001 §6, §8).
 *
 * Tokens live in expo-secure-store. Every request sends `x-sn-client: mobile`, so the server uses
 * the token session path, and `x-sn-device`, so the one-account-one-device rule still applies.
 * A 401 triggers one refresh attempt with the stored refresh token.
 */

const SESSION_KEY = 'ednori.session';
const DEVICE_KEY = 'ednori.deviceId';

/** Base URL from `EXPO_PUBLIC_API_URL`; falls back to the local web dev server. */
export function apiBaseUrl(): string {
  return (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
}

export class ApiError extends Error {
  status: number;
  code: ApiErrorCode | 'network_error';
  fields: Record<string, string>;

  constructor(status: number, code: ApiErrorCode | 'network_error', message: string, fields: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export type StoredSession = {
  tokens: AuthTokens;
  actor: { id: string; email: string };
};

export async function loadSession(): Promise<StoredSession | null> {
  const raw = await SecureStore.getItemAsync(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredSession;
    if (parsed?.tokens?.accessToken && parsed?.tokens?.refreshToken) return parsed;
  } catch {
    // A corrupt value is treated as signed out.
  }
  await SecureStore.deleteItemAsync(SESSION_KEY);
  return null;
}

export async function saveSession(session: StoredSession): Promise<void> {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(SESSION_KEY);
}

/** Stable device fingerprint for `x-sn-device`, kept in expo-secure-store (SN-MOB-001 §6). */
export async function getDeviceId(): Promise<string> {
  const stored = await SecureStore.getItemAsync(DEVICE_KEY);
  if (isValidDeviceId(stored) && stored) return stored;
  const value = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  await SecureStore.setItemAsync(DEVICE_KEY, value);
  return value;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
  auth?: boolean;
  retry?: boolean;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, retry = false } = options;
  const session = await loadSession();

  const headers: Record<string, string> = {
    Accept: 'application/json',
    [MOBILE_CLIENT_HEADER]: MOBILE_CLIENT_VALUE,
    [DEVICE_HEADER]: await getDeviceId(),
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && session?.tokens.accessToken) headers.Authorization = `Bearer ${session.tokens.accessToken}`;

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'network_error', 'Cannot reach ednori. Check your connection and try again.');
  }

  // SN-MOB-001 §6: refresh an expired token on 401, once, then repeat the request.
  if (response.status === 401 && auth && !retry && session?.tokens.refreshToken) {
    const refreshed = await tryRefresh(session.tokens.refreshToken, session.actor);
    if (refreshed) return request<T>(path, { ...options, retry: true });
    await clearSession();
    throw new ApiError(401, 'unauthenticated', 'Your session has ended. Sign in again.');
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    if (isApiFailure(parsed)) {
      throw new ApiError(response.status, parsed.error.code, parsed.error.message, parsed.error.fields ?? {});
    }
    throw new ApiError(response.status, 'internal_error', 'Something went wrong. Try again.');
  }

  return parsed as T;
}

async function tryRefresh(refreshToken: string, actor: { id: string; email: string }): Promise<boolean> {
  try {
    const result = await request<ApiSuccess<AuthTokens>>('/api/v1/auth/refresh', {
      method: 'POST',
      body: { refreshToken },
      auth: false,
      retry: true,
    });
    await saveSession({ tokens: result.data, actor });
    return true;
  } catch {
    return false;
  }
}

export async function login(email: string, password: string): Promise<{ actor: { id: string; email: string }; redirectTo: string | null }> {
  const result = await request<ApiSuccess<LoginData>>('/api/v1/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
  });
  const { accessToken, refreshToken, expiresIn, actor, redirectTo } = result.data;
  if (!accessToken || !refreshToken) {
    throw new ApiError(500, 'internal_error', 'The server did not return a mobile session.');
  }
  await saveSession({ tokens: { accessToken, refreshToken, expiresIn }, actor });
  return { actor, redirectTo };
}

export async function register(displayName: string, email: string, password: string): Promise<RegisterStatus> {
  const result = await request<ApiSuccess<{ status: RegisterStatus }>>('/api/v1/auth/register', {
    method: 'POST',
    body: { displayName, email, password },
    auth: false,
  });
  return result.data.status;
}

export async function forgotPassword(email: string): Promise<void> {
  await request<ApiSuccess<{ status: string }>>('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: { email },
    auth: false,
  });
}

export async function logout(): Promise<void> {
  try {
    await request<ApiSuccess<{ signedOut: boolean }>>('/api/v1/auth/logout', { method: 'POST' });
  } catch {
    // Revocation failure must not keep the learner signed in on the device.
  } finally {
    await clearSession();
  }
}

export async function getConfig(): Promise<FeatureFlags> {
  const result = await request<ApiSuccess<{ features: FeatureFlags }>>('/api/v1/config', { auth: false });
  return result.data.features;
}

export async function getMe(): Promise<MeData> {
  const result = await request<ApiSuccess<MeData>>('/api/v1/me');
  return result.data;
}

export async function updateMe(input: { displayName?: string; bio?: string }): Promise<void> {
  await request<ApiSuccess<{ updated: boolean }>>('/api/v1/me', { method: 'PATCH', body: input });
}

export type CourseListParams = {
  search?: string;
  category?: string;
  price?: 'all' | 'free' | 'paid';
  sort?: 'newest' | 'popular' | 'price_asc' | 'price_desc';
  limit?: number;
  cursor?: string | null;
};

export async function listCourses(params: CourseListParams = {}): Promise<{ items: CourseSummary[]; page?: PageInfo }> {
  const query = new URLSearchParams();
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.category?.trim()) query.set('category', params.category.trim());
  if (params.price && params.price !== 'all') query.set('price', params.price);
  if (params.sort && params.sort !== 'newest') query.set('sort', params.sort);
  if (params.limit) query.set('limit', String(params.limit));
  if (params.cursor) query.set('cursor', params.cursor);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  const result = await request<ApiSuccess<CourseSummary[]>>(`/api/v1/courses${suffix}`, { auth: false });
  return { items: result.data, page: result.page };
}

export async function listCategories(): Promise<Category[]> {
  const result = await request<ApiSuccess<Category[]>>('/api/v1/categories', { auth: false });
  return result.data;
}

export async function getCourse(slug: string): Promise<CourseDetail> {
  const result = await request<ApiSuccess<CourseDetail>>(`/api/v1/courses/${encodeURIComponent(slug)}`, {
    auth: false,
  });
  return result.data;
}

export async function listEnrolments(limit = 50): Promise<EnrolmentSummary[]> {
  const result = await request<ApiSuccess<EnrolmentSummary[]>>(`/api/v1/me/enrolments?limit=${limit}`);
  return result.data;
}

export async function enrol(slug: string): Promise<EnrolOutcome> {
  return request<EnrolOutcome>(`/api/v1/courses/${encodeURIComponent(slug)}/enrol`, { method: 'POST' });
}

export async function getLesson(courseId: string, lessonId: string): Promise<LessonPayload> {
  const result = await request<ApiSuccess<LessonPayload>>(
    `/api/v1/learn/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`,
  );
  return result.data;
}

export async function completeLesson(courseId: string, lessonId: string): Promise<ProgressUpdate> {
  const result = await request<ApiSuccess<ProgressUpdate>>(
    `/api/v1/learn/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/complete`,
    { method: 'POST' },
  );
  return result.data;
}

export async function getCourseReviews(slug: string): Promise<CourseReviewPage> {
  const result = await request<ApiSuccess<CourseReviewPage>>(
    `/api/v1/courses/${encodeURIComponent(slug)}/reviews`,
  );
  return result.data;
}

export async function saveCourseReview(
  courseId: string,
  input: { rating: number; body: string },
): Promise<{ id: string }> {
  const result = await request<ApiSuccess<{ id: string }>>(
    `/api/v1/courses/${encodeURIComponent(courseId)}/reviews`,
    { method: 'POST', body: input },
  );
  return result.data;
}

export async function updateCourseReview(
  reviewId: string,
  input: { rating: number; body: string },
): Promise<{ id: string }> {
  const result = await request<ApiSuccess<{ id: string }>>(
    `/api/v1/reviews/${encodeURIComponent(reviewId)}`,
    { method: 'PATCH', body: input },
  );
  return result.data;
}

// ---------------------------------------------------------------- online quiz (SN-QZ-001 Phase 3)

/** The course's published quiz and the caller's attempt summary, or null (SN-API-218). */
export async function getCourseQuiz(courseId: string): Promise<StudentQuiz | null> {
  const result = await request<ApiSuccess<{ quiz: StudentQuiz | null }>>(
    `/api/v1/learn/${encodeURIComponent(courseId)}/quiz`,
  );
  return result.data.quiz;
}

/** Start or resume the course quiz attempt (SN-API-219). */
export async function startCourseQuizAttempt(courseId: string): Promise<string> {
  const result = await request<ApiSuccess<{ attemptId: string }>>(
    `/api/v1/learn/${encodeURIComponent(courseId)}/quiz/attempts`,
    { method: 'POST' },
  );
  return result.data.attemptId;
}

/** The caller's own attempt: questions while in progress, or the graded result (SN-API-220). */
export async function getQuizAttempt(attemptId: string): Promise<QuizAttempt> {
  const result = await request<ApiSuccess<QuizAttempt>>(
    `/api/v1/quiz-attempts/${encodeURIComponent(attemptId)}`,
  );
  return result.data;
}

/** Save one answer while the attempt is in progress (SN-API-221). */
export async function saveQuizAnswer(
  attemptId: string,
  questionId: string,
  answer: unknown,
): Promise<boolean> {
  const result = await request<ApiSuccess<{ saved: boolean }>>(
    `/api/v1/quiz-attempts/${encodeURIComponent(attemptId)}/answer`,
    { method: 'POST', body: { questionId, answer } },
  );
  return result.data.saved;
}

/** Grade and submit the attempt (SN-API-222). */
export async function submitQuizAttempt(attemptId: string): Promise<QuizAttempt> {
  const result = await request<ApiSuccess<QuizAttempt>>(
    `/api/v1/quiz-attempts/${encodeURIComponent(attemptId)}/submit`,
    { method: 'POST' },
  );
  return result.data;
}

/** A stand-alone quiz link's quiz, timing window, gates and the caller's summary, or null (SN-API-226). */
export async function getQuizLink(token: string): Promise<StudentQuizLink | null> {
  const result = await request<ApiSuccess<{ link: StudentQuizLink | null }>>(
    `/api/v1/quiz-links/${encodeURIComponent(token)}`,
  );
  return result.data.link;
}

/** Check the link's access code and remember it for this account (SN-API-227). */
export async function verifyQuizLinkCode(token: string, code: string): Promise<boolean> {
  const result = await request<ApiSuccess<{ verified: boolean }>>(
    `/api/v1/quiz-links/${encodeURIComponent(token)}/verify-code`,
    { method: 'POST', body: { code } },
  );
  return result.data.verified;
}

/** Start or resume a stand-alone quiz link attempt (SN-API-228). */
export async function startQuizLinkAttempt(token: string, code?: string): Promise<string> {
  const result = await request<ApiSuccess<{ attemptId: string }>>(
    `/api/v1/quiz-links/${encodeURIComponent(token)}/start`,
    { method: 'POST', body: code ? { code } : {} },
  );
  return result.data.attemptId;
}

/** Proctoring state of the caller's attempt (SN-QZ-001 Phase 4). */
export async function getAttemptProctoring(attemptId: string): Promise<ProctoringStatus> {
  const result = await request<ApiSuccess<ProctoringStatus>>(
    `/api/v1/quiz-attempts/${attemptId}/proctoring`,
  );
  return result.data;
}

/** Agree to proctoring before the quiz opens. */
export async function recordProctoringConsent(attemptId: string): Promise<string> {
  const result = await request<ApiSuccess<{ consentAt: string }>>(
    `/api/v1/quiz-attempts/${attemptId}/proctoring-consent`,
    { method: 'POST', body: {} },
  );
  return result.data.consentAt;
}

/** Record one proctoring behaviour event. */
export async function sendProctorEvent(
  attemptId: string,
  eventType: ProctoringEventType,
  detail: Record<string, unknown> = {},
): Promise<string> {
  const result = await request<ApiSuccess<{ eventId: string }>>(
    `/api/v1/quiz-attempts/${attemptId}/proctor-event`,
    { method: 'POST', body: { eventType, detail } },
  );
  return result.data.eventId;
}

/** Upload one face photo (JPEG base64) for the attempt. */
export async function uploadFacePhoto(
  attemptId: string,
  kind: 'reference' | 'capture',
  imageBase64: string,
): Promise<FacePhotoResult> {
  const result = await request<ApiSuccess<FacePhotoResult>>(
    `/api/v1/quiz-attempts/${attemptId}/face`,
    { method: 'POST', body: { kind, imageBase64 } },
  );
  return result.data;
}

/** The caller's submitted quiz attempts (SN-API-223). */
export async function listMyQuizResults(): Promise<QuizResultRow[]> {
  const result = await request<ApiSuccess<{ results: QuizResultRow[] }>>('/api/v1/me/quiz-results');
  return result.data.results;
}

export async function saveLessonPosition(
  courseId: string,
  lessonId: string,
  positionSeconds: number,
): Promise<number> {
  const result = await request<ApiSuccess<{ positionSeconds: number }>>(
    `/api/v1/learn/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/position`,
    { method: 'POST', body: { positionSeconds } },
  );
  return result.data.positionSeconds;
}

/** Signed download link for one lesson resource (SN-API-024 family). */
export async function getLessonResource(
  courseId: string,
  lessonId: string,
): Promise<{ url: string; name: string; expiresAt: string }> {
  const result = await request<ApiSuccess<{ url: string; name: string; expiresAt: string }>>(
    `/api/v1/learn/${encodeURIComponent(courseId)}/resources/${encodeURIComponent(lessonId)}`,
  );
  return result.data;
}

// ---------------------------------------------------------------- accounts, search, library

/** Public instructor profile (SN-API-015). */
export async function getInstructor(slug: string): Promise<PublicInstructorProfile> {
  const result = await request<ApiSuccess<PublicInstructorProfile>>(
    `/api/v1/instructors/${encodeURIComponent(slug)}`,
    { auth: false },
  );
  return result.data;
}

/** Unified public search (SN-API-001 §3.10). */
export async function searchSite(q: string, type: SearchOutput['type'] = 'all'): Promise<SearchOutput> {
  const query = new URLSearchParams({ q });
  if (type !== 'all') query.set('type', type);
  const result = await request<ApiSuccess<SearchOutput>>(`/api/v1/search?${query.toString()}`, { auth: false });
  return result.data;
}

/** In-app notifications for the signed-in account. */
export async function listNotifications(limit = 30): Promise<NotificationPage> {
  const result = await request<ApiSuccess<NotificationPage>>(`/api/v1/me/notifications?limit=${limit}`);
  return result.data;
}

export async function markNotificationsRead(ids?: string[]): Promise<number> {
  const result = await request<ApiSuccess<{ updated: number }>>('/api/v1/me/notifications', {
    method: 'PATCH',
    body: ids === undefined ? {} : { ids },
  });
  return result.data.updated;
}

export async function getMyNotification(id: string): Promise<InAppNotification | null> {
  const result = await request<ApiSuccess<{ notification: InAppNotification | null }>>(
    `/api/v1/me/notifications/${encodeURIComponent(id)}`,
  );
  return result.data.notification;
}

/** Saved items (bookmarks). This route returns raw JSON without the data envelope. */
export async function listBookmarks(): Promise<BookmarkItem[]> {
  const result = await request<{ items: BookmarkItem[] }>('/api/v1/me/bookmarks');
  return result.items ?? [];
}

export async function toggleBookmark(
  kind: 'course' | 'instructor' | 'article',
  targetId: string,
): Promise<{ ok: boolean; bookmarked?: boolean; error?: string; message?: string }> {
  return request<{ ok: boolean; bookmarked?: boolean; error?: string; message?: string }>(
    '/api/v1/me/bookmarks',
    { method: 'POST', body: { kind, targetId } },
  );
}

/** The caller's referral code, counts and unlock progress per course (SN-API-070). */
export async function getReferralSummary(): Promise<ReferralSummary> {
  const result = await request<ApiSuccess<ReferralSummary>>('/api/v1/me/referral');
  return result.data;
}

/** Every published referral-unlock course and the caller's own progress (SN-API-073). */
export async function listUnlocks(): Promise<UnlockProgress[]> {
  const result = await request<ApiSuccess<UnlockProgress[]>>('/api/v1/me/unlocks');
  return result.data;
}

/** Save the caller's country and time zone (SN-API-211). */
export async function updateRegion(countryCode: string, timezone: string): Promise<void> {
  await request<ApiSuccess<{ updated: boolean }>>('/api/v1/account/region', {
    method: 'POST',
    body: { countryCode, timezone },
  });
}

/** Save the caller's date of birth (SN-API-212 family). */
export async function updateAge(dateOfBirth: string): Promise<void> {
  await request<ApiSuccess<{ updated: boolean }>>('/api/v1/account/age', {
    method: 'POST',
    body: { dateOfBirth },
  });
}

/** Change the password of the signed-in account (SN-API-010). */
export async function changePassword(password: string): Promise<void> {
  await request<null>('/api/v1/me/password', { method: 'POST', body: { password } });
}

/** Consume an email verification token (SN-API-002). The server sets a web session cookie only. */
export async function verifyEmail(tokenHash: string): Promise<{ verified: boolean; redirectTo: string }> {
  const result = await request<ApiSuccess<{ verified: boolean; redirectTo: string }>>(
    '/api/v1/auth/verify-email',
    { method: 'POST', body: { tokenHash }, auth: false },
  );
  return result.data;
}

/** Ask for a new verification email (SN-API-003). */
export async function resendVerification(email: string): Promise<void> {
  await request<null>('/api/v1/auth/resend-verification', {
    method: 'POST',
    body: { email },
    auth: false,
  });
}

/** Set a new password from a recovery link (SN-API-007). */
export async function resetPassword(tokenHash: string, password: string): Promise<void> {
  await request<ApiSuccess<{ reset: boolean }>>('/api/v1/auth/reset-password', {
    method: 'POST',
    body: { tokenHash, password },
    auth: false,
  });
}
