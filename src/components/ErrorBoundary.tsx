import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{children: React.ReactNode}, State> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || '发生未预期的渲染错误。',
    };
  }

  render() {
    if (this.state.hasError) {
      let displayDetail = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && parsed.operationType && parsed.error) {
          displayDetail = `数据库操作 (${parsed.operationType} @ ${parsed.path || 'unknown'}) 受阻：${parsed.error}`;
        }
      } catch {
        // Plain error text
      }

      return (
        <div className="min-h-screen bg-[#0e0e10] text-[#f4f1ea] flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-[#f4f1ea]/15 bg-[#16161a] p-8 space-y-4">
            <p className="font-mono text-xs tracking-widest text-[#c8a96e]">ARCHIVE RECOVERY</p>
            <h1 className="font-serif text-2xl font-semibold">档案馆视图暂时中断</h1>
            <p className="text-sm text-[#d6cfc2] leading-relaxed break-words">{displayDetail}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#c8a96e] text-[#0e0e10] text-sm font-medium hover:bg-[#dec38e] transition-colors cursor-pointer"
            >
              重新加载档案馆
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
