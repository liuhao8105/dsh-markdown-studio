export function SidebarHomeButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="markdownStudioHome" onClick={onClick}
      aria-label="返回侧栏主页" data-studio-hint="返回侧栏主页">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m9 5-6 6 6 6M3 11h11a6 6 0 0 1 6 6v2" />
      </svg>
    </button>
  )
}
