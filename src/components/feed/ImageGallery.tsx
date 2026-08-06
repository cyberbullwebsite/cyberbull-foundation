export function ImageGallery({ images }: { images: Array<{ url: string; type: 'image' | 'video'; mimeType: string }> }) {
  if (!images.length) return null

  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {images.map((image, index) => (
        <div key={`${image.url}-${index}`} className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
          {image.type === 'video' ? (
            <video src={image.url} controls preload="metadata" className="h-60 w-full object-cover" />
          ) : (
            <img src={image.url} alt="Post media" loading="lazy" className="h-60 w-full object-cover" />
          )}
        </div>
      ))}
    </div>
  )
}
