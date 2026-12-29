export function SampleNotice({ children, className = 'px-4 py-3' }: { children: string; className?: string }) {
  return (
    <p role="note" className={`rounded-2xl border border-gray-700 text-sm text-gray-300 ${className}`}>
      <strong className="font-semibold text-white">Sample data.</strong> {children}
    </p>
  )
}
