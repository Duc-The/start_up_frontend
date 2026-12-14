import { api, logout } from "@/services/httpClient"
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  User,
} from "../types"

export const authApi = {
  login: (request: LoginRequest, signal?: AbortSignal) =>
    api<AuthResponse>("/auths/login", {
      method: "POST",
      body: JSON.stringify(request),
      signal,
    }),
  register: (request: RegisterRequest, signal?: AbortSignal) =>
    api<User>("/auths/register", {
      method: "POST",
      body: JSON.stringify(request),
      signal,
    }),
  logout,
}
