export default function RootLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
      <div className="space-y-6 animate-pulse">
        <div className="h-64 rounded-2xl bg-muted/60" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="h-56 rounded-2xl bg-muted/60" />
          <div className="h-56 rounded-2xl bg-muted/60" />
          <div className="h-56 rounded-2xl bg-muted/60" />
          <div className="h-56 rounded-2xl bg-muted/60" />
        </div>
      </div>
    </div>
  );
}
