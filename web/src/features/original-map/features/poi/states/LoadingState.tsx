import React from 'react';

interface LoadingStateProps {
    isSecondary?: boolean;
}

export const LoadingState: React.FC<LoadingStateProps> = React.memo(({
    isSecondary = false,
}) => {
    const content = (
      <div role="status" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '24px', height: '100%' }}>
        <svg className="spin-animation" viewBox="0 0 24 24" aria-hidden="true" style={{ width: '28px', height: '28px', fill: '#fd9401' }}>
          <path d="M12 4V2C6.48 2 2 6.48 2 12h2c0-4.41 3.59-8 8-8zm0 16c4.41 0 8-3.59 8-8h2c0 5.52-4.48 10-10 10v-2z" />
        </svg>
        <span style={{ fontSize: '13px', color: '#5b6472', fontWeight: 500 }}>Đang tải thông tin địa điểm…</span>
      </div>
    );

    if (isSecondary) {
      return (
        <div className="poi-detail-card secondary-card poi-loading-card">
          {content}
        </div>
      );
    }

    return (
      <div className="flex-1 flex flex-col h-full bg-background text-foreground overflow-hidden">
        {content}
      </div>
    );
});

export default LoadingState;
