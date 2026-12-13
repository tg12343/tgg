export default function Loading() {
  return (
    <div className="min-h-screen px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-6xl animate-pulse space-y-4">
        <div className="h-7 w-40 rounded-lg bg-line" />
        <div className="h-4 w-72 rounded bg-line" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl border border-line bg-white" />
          ))}
        </div>
        <div className="h-64 rounded-2xl border border-line bg-white" />
      </div>
    </div>
  );
}
