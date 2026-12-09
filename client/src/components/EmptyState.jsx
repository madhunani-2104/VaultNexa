export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="py-16 text-center px-4">
      {Icon && (
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-[#07845E]">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <p className="mt-3 text-sm font-semibold text-[#171923]">{title}</p>
      {description && (
        <p className="mt-1 text-xs text-[#737B89]">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
