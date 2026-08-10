export default function TrainLoading() {
  return (
    <div className="space-y-4 py-2">
      {/* Top bar */}
      <div className="flex items-center justify-between">
        <div className="h-9 w-24 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="flex items-center gap-2">
          <div className="h-7 w-20 rounded-full bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="h-9 w-9 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="h-9 w-9 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="h-9 w-24 rounded-xl bg-rail-blue/20 animate-pulse" />
        </div>
      </div>

      {/* Mobile summary */}
      <div className="h-32 w-full rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse md:hidden" />

      {/* Hero card */}
      <div className="hidden md:block h-40 w-full rounded-3xl bg-slate-200 dark:bg-slate-800 animate-pulse" />

      {/* Prediction */}
      <div className="h-24 w-full rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />

      {/* Tab selector */}
      <div className="h-10 w-80 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />

      {/* Main content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 xl:col-span-8 h-[480px] rounded-3xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="lg:col-span-5 xl:col-span-4 space-y-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-16 w-full rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  );
}
