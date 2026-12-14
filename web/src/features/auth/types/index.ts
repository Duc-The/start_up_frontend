/** Mirrors `entity.User.Status`. */
export type UserStatus = "ACTIVE" | "UNACTIVE"

/** Mirrors `dto/response/UserResponse`. */
export interface User {
  id: string
  userId: string
  email: string
  displayName: string
  avatarUrl: string | null
  status: UserStatus
  roles: string[]
}

/** Mirrors `dto/response/AuthResponse`. */
export interface AuthResponse {
  user: User
  tokenType: string
  accessToken: string
  refreshToken: string
  expiresIn: number
}

/** Mirrors `dto/request/LoginRequest`. */
export interface LoginRequest {
  email: string
  password: string
}

/** Mirrors `dto/request/RegisterRequest`. */
export interface RegisterRequest {
  email: string
  password: string
  displayName: string
}
