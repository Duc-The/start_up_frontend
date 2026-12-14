import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQueryClient } from "@tanstack/react-query"
import { authApi } from "../api/authApi"
import { schemaForMode, type AuthFields } from "../types/authSchema"
import { saveSession } from "@/stores/authStore"
export function useAuthForm(
  isRegister: boolean,
  onClose: () => void,
  onRegistered: (email: string) => void
) {
  const [error, setError] = useState(""),
    [success, setSuccess] = useState("")
  const client = useQueryClient()
  const form = useForm<AuthFields>({
    resolver: zodResolver(schemaForMode(isRegister)),
    defaultValues: {
      email: "",
      password: "",
      displayName: "",
      confirmPassword: "",
    },
    mode: "onTouched",
  })
  const submit = form.handleSubmit(async (fields) => {
    setError("")
    setSuccess("")
    try {
      if (isRegister) {
        const credentials = {
          email: fields.email.trim(),
          password: fields.password,
        }
        await authApi.register({
          ...credentials,
          displayName: fields.displayName?.trim() || "",
        })
        // The account exists now: sign in straight away. If that step fails, the
        // login page opens with the email filled in and a success notice.
        const session = await authApi.login(credentials).catch(() => null)
        if (session) {
          saveSession(session)
          void client.invalidateQueries()
          onClose()
        } else {
          onRegistered(fields.email)
          setSuccess("Đăng ký thành công. Bạn có thể đăng nhập ngay.")
        }
      } else {
        saveSession(
          await authApi.login({
            email: fields.email.trim(),
            password: fields.password,
          })
        )
        void client.invalidateQueries()
        onClose()
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Không thể đăng nhập. Vui lòng thử lại."
      )
    }
  })
  return {
    form,
    submit,
    error,
    success,
    busy: form.formState.isSubmitting,
    resetMessages() {
      setError("")
      setSuccess("")
      form.clearErrors()
    },
  }
}
