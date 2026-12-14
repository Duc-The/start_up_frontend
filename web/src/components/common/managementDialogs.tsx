import { Input, Modal } from "antd"
import { CircleHelp, MessageSquareText } from "lucide-react"
import { toast } from "sonner"
const common = {
  centered: true,
  className: "mg-confirm-modal",
  okText: "Xác nhận",
  cancelText: "Hủy",
  okButtonProps: { style: { background: "#fd9401", borderColor: "#fd9401" } },
  width: 440,
}
export function confirmManagementAction(
  title: string,
  description: string,
  okText = "Xác nhận"
): Promise<boolean> {
  return new Promise((resolve) => {
    Modal.confirm({
      ...common,
      title,
      content: <p className="mg-confirm-description">{description}</p>,
      icon: <CircleHelp color="#fd9401" size={24} />,
      okText,
      onOk: () => resolve(true),
      onCancel: () => resolve(false),
      afterClose: () => resolve(false),
    })
  })
}
export function requestManagementReason(title: string): Promise<string | null> {
  return new Promise((resolve) => {
    let value = ""
    Modal.confirm({
      ...common,
      title,
      icon: <MessageSquareText color="#fd9401" size={24} />,
      content: (
        <label className="mg-reason-field">
          Lý do
          <Input.TextArea
            autoFocus
            rows={4}
            maxLength={2000}
            placeholder="Nhập lý do để người quản lý nội dung có thể điều chỉnh…"
            onChange={(event) => {
              value = event.target.value
            }}
          />
        </label>
      ),
      onOk: (close: () => void) => {
        if (!value.trim()) {
          toast.error("Vui lòng nhập lý do trước khi xác nhận")
          return
        }
        resolve(value.trim())
        close()
      },
      onCancel: () => resolve(null),
      afterClose: () => resolve(null),
    })
  })
}
