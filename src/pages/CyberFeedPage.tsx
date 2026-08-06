import { useEffect, useState } from 'react'
import { Loader2, Sparkles } from 'lucide-react'
import { PostComposer } from '@/components/feed/PostComposer'
import { PostCard } from '@/components/feed/PostCard'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageShell } from '@/components/ui/PageShell'
import { getPostsFeed, subscribePostsFeed } from '@/services/postService'
import type { FeedPost } from '@/types/post'
import { useToast } from '@/context/ToastContext'

const REALTIME_PAGE_SIZE = 20
const PAGINATION_PAGE_SIZE = 12

export function CyberFeedPage() {
  const { showToast } = useToast()
  const [posts, setPosts] = useState<FeedPost[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(true)

  useEffect(() => {
    document.title = 'CyberBull - CyberFeed'

    const unsubscribe = subscribePostsFeed(REALTIME_PAGE_SIZE, (nextPosts) => {
      setPosts((current) => {
        if (!current.length) return nextPosts
        const pinned = current.slice(REALTIME_PAGE_SIZE)
        return [...nextPosts, ...pinned]
      })
      setNextCursor(nextPosts[nextPosts.length - 1]?.id ?? null)
      setHasMore(nextPosts.length >= REALTIME_PAGE_SIZE)
      setLoading(false)
    })

    return () => unsubscribe()
  }, [])

  const loadPosts = async (cursor?: string) => {
    if (cursor) {
      setLoadingMore(true)
    } else {
      setLoading(true)
    }

    try {
      const result = await getPostsFeed(PAGINATION_PAGE_SIZE, cursor)
      setPosts((current) => {
        if (!cursor) return result.posts
        const seen = new Set(current.map((entry) => entry.id))
        const olderUnique = result.posts.filter((entry) => !seen.has(entry.id))
        return [...current, ...olderUnique]
      })
      setNextCursor(result.nextCursor)
      setHasMore(result.hasMore)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load feed posts.', 'error')
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  return (
    <PageShell title="CyberFeed" description="A private student feed built for communities, campus updates, and everyday conversation." maxWidth="4xl">
      <div className="space-y-6">
        <PostComposer />

        <Card className="p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Sparkles className="h-4 w-4 text-cyberblue" />
            Home feed
          </div>
          <p className="mt-2 text-sm leading-7 text-slate-600">This feed combines joined communities and personal posts while the architecture stays ready for future announcements and richer interactions.</p>
        </Card>

        {loading ? (
          <Card className="flex items-center justify-center gap-3 p-8 text-sm text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin text-cyberblue" />
            Loading feed...
          </Card>
        ) : null}

        {!loading && !posts.length ? (
          <Card className="p-8 text-center text-sm text-slate-600">No posts yet. Start the first conversation.</Card>
        ) : null}

        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>

        {hasMore ? (
          <div className="flex justify-center">
            <Button onClick={() => void loadPosts(nextCursor ?? undefined)} isLoading={loadingMore}>Load more</Button>
          </div>
        ) : null}
      </div>
    </PageShell>
  )
}
