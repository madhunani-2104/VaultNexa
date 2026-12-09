export default function LoadingSkeleton({ rows = 4, height = "h-12" }) {
  return (
    <div className="space-y-3 p-5">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className={`${height} animate-pulse rounded-lg bg-slate-100`}
        />
      ))}
    </div>
  );
}
