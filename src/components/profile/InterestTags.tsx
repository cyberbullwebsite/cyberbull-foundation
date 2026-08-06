interface InterestTagsProps {
  interests: string[]
  emptyText?: string
}

export function InterestTags({ interests, emptyText = 'No interests added yet.' }: InterestTagsProps) {
  if (!interests.length) {
    return <p className="text-sm text-slate-500">{emptyText}</p>
  }

  return (
    <div className="flex flex-wrap gap-2">
      {interests.map((interest) => (
        <span key={interest} className="rounded-full border border-cyberblue/20 bg-cyberblue/5 px-3 py-1 text-xs font-medium text-cyberblue">
          #{interest}
        </span>
      ))}
    </div>
  )
}
