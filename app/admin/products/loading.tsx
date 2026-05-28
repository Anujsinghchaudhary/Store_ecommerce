export default function AdminProductsLoading() {
  return (
    <div className="container mx-auto px-4 sm:px-6 py-8 max-w-7xl animate-pulse">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <div className="h-10 w-48 bg-surface-100 rounded mb-2" />
          <div className="h-4 w-32 bg-surface-100 rounded" />
        </div>
        <div className="h-10 w-36 bg-surface-100 rounded-md" />
      </div>

      <div className="h-16 bg-surface-50 border border-line rounded-md mb-6" />

      <div className="border border-line rounded-md overflow-hidden">
        <div className="h-10 bg-surface-100 border-b border-line" />
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-14 border-b border-line bg-surface flex items-center px-4 gap-4"
          >
            <div className="w-10 h-10 bg-surface-100 rounded-md shrink-0" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3.5 w-48 bg-surface-100 rounded" />
              <div className="h-3 w-24 bg-surface-100 rounded" />
            </div>
            <div className="h-4 w-16 bg-surface-100 rounded hidden md:block" />
            <div className="h-4 w-20 bg-surface-100 rounded" />
            <div className="h-4 w-12 bg-surface-100 rounded hidden lg:block" />
            <div className="h-6 w-11 bg-surface-100 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
