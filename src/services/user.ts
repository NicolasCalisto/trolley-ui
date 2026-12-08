import { request } from "./api";
import { type SessionUser, saveSession, saveUserInfo } from "./session";
import type { DeletedResponse } from "./types";

export type UserProfile = {
  id: string;
  username: string;
  email: string;
  avatar: string | null;
};

const toSessionUser = (profile: UserProfile): SessionUser => ({
  id: String(profile.id),
  username: profile.username,
  email: profile.email,
  avatar: profile.avatar ?? null,
});

export function getMe(signal?: AbortSignal): Promise<UserProfile> {
  return request<UserProfile>("/users/me", { signal });
}

// Atualiza nome e/ou avatar e mantém o armazenamento local em dia.
export async function updateProfile(changes: {
  username?: string;
  avatar?: string;
}): Promise<UserProfile> {
  const profile = await request<UserProfile>("/users/me", {
    method: "PATCH",
    body: changes,
  });
  await saveUserInfo(toSessionUser(profile));
  return profile;
}

// O e-mail identifica o token, então a API devolve um token novo.
export async function changeEmail(
  email: string,
  currentPassword: string,
): Promise<UserProfile> {
  const { token, user } = await request<{ token: string; user: UserProfile }>(
    "/users/me/email",
    { method: "PATCH", body: { email, currentPassword } },
  );
  await saveSession(token, toSessionUser(user));
  return user;
}

export function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<{ message?: string }> {
  return request("/users/me/password", {
    method: "PATCH",
    body: { currentPassword, newPassword },
  });
}

export function deleteAccount(password: string): Promise<DeletedResponse> {
  return request<DeletedResponse>("/users/me", {
    method: "DELETE",
    body: { password },
  });
}
