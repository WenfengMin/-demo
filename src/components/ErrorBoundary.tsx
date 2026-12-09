import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || '系统运行出现异常' };
  }

  render() {
    if (this.state.hasError) {
      let friendlyMsg = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendlyMsg = `权限或数据访问异常（${parsed.operationType || 'read'} · ${
            parsed.path || ''
          }）：${parsed.error}`;
        }
      } catch {
        // non-json error
      }

      return (
        <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-md p-6 space-y-4">
            <h2 className="text-[16px] font-semibold text-slate-900">
              工作台遇到访问限制或运行异常
            </h2>
            <p className="text-[13px] text-slate-600 leading-relaxed break-all">
              {friendlyMsg}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-[13px] font-medium text-white bg-[#0F172A] hover:bg-slate-800 rounded cursor-pointer"
            >
              重新加载工作台
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
