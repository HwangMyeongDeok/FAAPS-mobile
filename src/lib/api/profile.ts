/**
 * Profile service — the signed-in student's academic profile and advisor.
 */
import { Platform } from "react-native";

import { http, isNotFoundError } from "@/lib/http";
import type { AvatarFile } from "@/modules/profile/avatar";
import type {
  AcademicProgress,
  StudentAdvisor,
  StudentProfile,
  UpdateIdentityInput,
  UserIdentity,
} from "@/types";

/** `GET /api/student/profile` */
export async function getMyProfile(): Promise<StudentProfile> {
  return http.get<StudentProfile>("/api/student/profile");
}

/** `GET /api/profile` — name, contact details, avatar and sign-in method. */
export async function getMyIdentity(): Promise<UserIdentity> {
  return http.get<UserIdentity>("/api/profile");
}

/** `PUT /api/profile` — the endpoint web saves personal details with. */
export async function updateMyIdentity(input: UpdateIdentityInput): Promise<UserIdentity> {
  return http.put<UserIdentity>("/api/profile", input);
}

/** `POST /api/profile/avatar` — multipart, field `file`. */
export async function uploadAvatar(file: AvatarFile): Promise<UserIdentity> {
  const body = new FormData();
  if (Platform.OS === "web") {
    const blob = await (await fetch(file.uri)).blob();
    body.append("file", new File([blob], file.name, { type: blob.type || file.type }));
  } else {
    // React Native FormData: the part carries uri + name + type.
    body.append("file", file as unknown as Blob);
  }
  return http.post<UserIdentity>("/api/profile/avatar", body);
}

/** `DELETE /api/profile/avatar` */
export async function removeAvatar(): Promise<UserIdentity> {
  return http.delete<UserIdentity>("/api/profile/avatar");
}

/**
 * `GET /api/student/advisor` — the assigned advisor, or null.
 *
 * A 404 means the student simply has no advisor yet, which is a normal
 * state and resolves to `null`. Every other failure (500, timeout, offline)
 * is rethrown so the UI can show a retry instead of quietly pretending the
 * student has no advisor.
 */
export async function getMyAdvisor(): Promise<StudentAdvisor | null> {
  try {
    return await http.get<StudentAdvisor | null>("/api/student/advisor");
  } catch (error) {
    if (isNotFoundError(error)) return null;
    throw error;
  }
}

/** `GET /api/student/progress` */
export async function getMyProgress(): Promise<AcademicProgress> {
  return http.get<AcademicProgress>("/api/student/progress");
}
