export function VideoPlayer({ src }: { src: string }) {
  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
      <video controls className="h-72 w-full object-cover">
        <source src={src} />
      </video>
    </div>
  )
}
