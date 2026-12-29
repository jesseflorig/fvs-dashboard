export function SampleNotice({ children }: { children: string }) {
  return (
    <p role="note" className="rounded-2xl border border-gray-700 px-4 py-3 text-sm text-gray-300">
      <strong className="font-semibold text-white">Sample data.</strong> {children}
    </p>
  )
}
