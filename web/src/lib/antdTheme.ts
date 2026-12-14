import type { ThemeConfig } from "antd"
// Same palette as the /map page: OCOP orange on white, neutral gray text.
export const antdTheme: ThemeConfig = {
  token: {
    colorPrimary: "#fd9401",
    colorPrimaryHover: "#ffa52e",
    colorPrimaryActive: "#e08300",
    colorLink: "#c46a00",
    colorLinkHover: "#fd9401",
    controlOutline: "rgba(253, 148, 1, 0.18)",
    controlHeight: 40,
    controlHeightSM: 30,
    colorText: "#1f2937",
    colorTextSecondary: "#6b7280",
    colorBorder: "#e5e7eb",
    borderRadius: 7,
    fontFamily: '"Inter Variable",Inter,sans-serif',
    fontSize: 13,
  },
  components: {
    Select: {
      optionSelectedBg: "#fff4e0",
      optionSelectedColor: "#8a4b00",
      optionActiveBg: "#f9fafb",
      activeBorderColor: "#fd9401",
      hoverBorderColor: "#ffc46b",
      activeOutlineColor: "rgba(253, 148, 1, .15)",
    },
    Table: { headerBg: "#f9fafb", rowHoverBg: "#fffaf0", cellPaddingBlock: 18 },
  },
}
