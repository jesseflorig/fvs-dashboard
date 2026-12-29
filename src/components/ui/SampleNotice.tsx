export function SampleNotice({ children }: { children: string }) {
  return (
    <p role="note" className="rounded-2xl glass px-3 py-1 text-sm text-gray-200">
      <strong className="font-semibold text-white">Sample data.</strong> {children}
    </p>
  )
}
