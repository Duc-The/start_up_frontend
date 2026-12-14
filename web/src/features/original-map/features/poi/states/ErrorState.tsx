import React from "react";

interface ErrorStateProps {
    isSecondary?: boolean;
    error?: string | null;
    onClose?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = React.memo(({
    isSecondary = false,
    error = null,
    onClose,
}) => {

    const content = (
      <>
        <div className="poi-header shrink-0">
          <span className="poi-tag" style={{ color: '#ef4444', background: 'rgba(239, 68, 68, 0.1)', borderColor: 'rgba(239, 68, 68, 0.2)' }}>
            Không tải được
          </span>
          {onClose && (
            <button className="poi-close-btn" onClick={onClose} title="Đóng">
              <svg viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" /></svg>
            </button>
          )}
        </div>
        <div className="poi-scroll-content flex-1 overflow-y-auto">
          <div role="alert" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px', color: '#2a1a05', fontSize: '0.875rem', lineHeight: 1.5 }}>
            <div style={{ fontWeight: 700, color: '#a3271b' }}>Không tải được thông tin địa điểm này.</div>
            <div>Kiểm tra kết nối mạng, rồi đóng thẻ và chọn lại địa điểm.</div>
            {error && <div style={{ color: '#5b6472', fontSize: '0.8rem' }}>Chi tiết: {error}</div>}
          </div>
        </div>
      </>
    );

    if (isSecondary) {
      return (
        <div className="poi-detail-card secondary-card">
          {content}
        </div>
      );
    }

    return (
      <div className="flex-1 flex flex-col overflow-hidden h-full bg-background text-foreground">
        {content}
      </div>
    );

});

export default ErrorState;
