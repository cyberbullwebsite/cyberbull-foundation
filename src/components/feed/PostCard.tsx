import { MessageCircleMore, MoreHorizontal, Heart } from 'lucide-react'
import { memo, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { createComment, deleteComment, deletePost, getComments, likePost, unlikePost, updateComment, updatePost } from '@/services/postService'
import { submitReport } from '@/services/moderationService'
import type { FeedComment, FeedPost } from '@/types/post'
import { ImageGallery } from './ImageGallery'
import { useToast } from '@/context/ToastContext'

function PostCardBase({ post }: { post: FeedPost }) {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [comments, setComments] = useState<FeedComment[]>([])
  const [commentBody, setCommentBody] = useState('')
  const [replyingToId, setReplyingToId] = useState<string | null>(null)
  const [replyBody, setReplyBody] = useState('')
  const [editingPost, setEditingPost] = useState(false)
  const [draftBody, setDraftBody] = useState(post.body)
  const [draftCaption, setDraftCaption] = useState(post.caption)
  const [liked, setLiked] = useState(post.likedByMe)
  const [likeCount, setLikeCount] = useState(post.likeCount)
  const [deleted, setDeleted] = useState(false)

  useEffect(() => {
    void loadComments()
  }, [post.id])

  useEffect(() => {
    setLiked(post.likedByMe)
    setLikeCount(post.likeCount)
  }, [post.likedByMe, post.likeCount])

  const loadComments = async () => {
    const nextComments = await getComments(post.id)
    setComments(nextComments)
  }

  const handleToggleLike = async () => {
    try {
      if (liked) {
        await unlikePost(post.id)
        setLikeCount((value) => Math.max(0, value - 1))
        setLiked(false)
      } else {
        await likePost(post.id)
        setLikeCount((value) => value + 1)
        setLiked(true)
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update like status.', 'error')
    }
  }

  const handleDeletePost = async () => {
    try {
      await deletePost(post.id)
      setDeleted(true)
      showToast('Post deleted.', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete post.', 'error')
    }
  }

  const handleSaveEdit = async () => {
    try {
      await updatePost(post.id, draftBody, draftCaption)
      setEditingPost(false)
      showToast('Post updated.', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update post.', 'error')
    }
  }

  const handleComment = async (parentId?: string) => {
    const body = parentId ? replyBody : commentBody
    if (!body.trim()) return
    try {
      await createComment(post.id, body, parentId)
      setCommentBody('')
      setReplyBody('')
      setReplyingToId(null)
      await loadComments()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create comment.', 'error')
    }
  }

  const handleDeleteComment = async (commentId: string) => {
    try {
      await deleteComment(commentId)
      await loadComments()
      showToast('Comment deleted.', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete comment.', 'error')
    }
  }

  const handleEditComment = async (commentId: string, body: string) => {
    if (!body.trim()) return
    try {
      await updateComment(commentId, body)
      await loadComments()
      showToast('Comment updated.', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to edit comment.', 'error')
    }
  }

  const handleReport = async (targetType: 'post' | 'user') => {
    const reason = window.prompt(`Reason for reporting this ${targetType}`)
    if (!reason?.trim()) return

    try {
      await submitReport({
        targetType,
        targetId: targetType === 'post' ? post.id : post.authorUid,
        communityId: post.communityId,
        reason: reason.trim(),
      })
      showToast('Report submitted. Moderators will review it.', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit report.', 'error')
    }
  }

  if (deleted) {
    return null
  }

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <button onClick={() => navigate(`/students/${post.authorUid}`)} className="text-base font-semibold text-slate-900 hover:text-cyberblue">
            {post.authorName}
          </button>
          <p className="text-sm text-slate-500">{post.communityName || 'Personal feed'}</p>
        </div>
        <div className="rounded-full border border-slate-200 bg-slate-50 p-2 text-slate-500">
          <MoreHorizontal className="h-4 w-4" />
        </div>
      </div>

      {editingPost ? (
        <div className="mt-4 space-y-3">
          <textarea value={draftBody} onChange={(event) => setDraftBody(event.target.value)} className="min-h-24 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm" />
          <input value={draftCaption} onChange={(event) => setDraftCaption(event.target.value)} className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm" />
          <div className="flex gap-2">
            <Button onClick={handleSaveEdit}>Save</Button>
            <Button variant="secondary" onClick={() => setEditingPost(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <p className="text-sm leading-7 text-slate-700">{post.body}</p>
          {post.caption ? <p className="text-sm text-slate-500">{post.caption}</p> : null}
        </div>
      )}

      {post.media?.length ? <ImageGallery images={post.media.map((item) => ({ url: item.url, type: item.type, mimeType: item.mimeType }))} /> : null}

      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate-600">
        <button onClick={handleToggleLike} className="flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2">
          <Heart className={`h-4 w-4 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
          {likeCount} likes
        </button>
        <div className="flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2">
          <MessageCircleMore className="h-4 w-4" />
          {comments.length} comments
        </div>
        <button onClick={() => setEditingPost(true)} className="rounded-full border border-slate-200 px-3 py-2">Edit</button>
        <button onClick={handleDeletePost} className="rounded-full border border-slate-200 px-3 py-2">Delete</button>
        {post.communityId ? <button onClick={() => void handleReport('post')} className="rounded-full border border-slate-200 px-3 py-2">Report post</button> : null}
        {post.communityId ? <button onClick={() => void handleReport('user')} className="rounded-full border border-slate-200 px-3 py-2">Report user</button> : null}
      </div>

      <div className="mt-5 space-y-3">
        {comments.filter((comment) => !comment.parentId).map((comment) => (
          <div key={comment.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-800">{comment.authorName}</p>
                <p className="text-xs text-slate-500">{comment.createdAt?.toLocaleString() ?? 'Just now'}</p>
              </div>
              <div className="flex gap-2 text-xs text-slate-500">
                <button onClick={() => {
                  const nextBody = prompt('Edit comment', comment.body)
                  if (nextBody == null) return
                  void handleEditComment(comment.id, nextBody)
                }}>Edit</button>
                <button onClick={() => void handleDeleteComment(comment.id)}>Delete</button>
                <button onClick={() => setReplyingToId(comment.id)}>Reply</button>
              </div>
            </div>
            <p className="mt-2 text-sm text-slate-700">{comment.body}</p>
            {comments.filter((child) => child.parentId === comment.id).map((child) => (
              <div key={child.id} className="mt-3 ml-4 rounded-2xl border border-slate-200 bg-white p-3">
                <p className="text-sm font-semibold text-slate-800">{child.authorName}</p>
                <p className="mt-1 text-sm text-slate-700">{child.body}</p>
              </div>
            ))}
            {replyingToId === comment.id ? (
              <div className="mt-3 space-y-2">
                <textarea value={replyBody} onChange={(event) => setReplyBody(event.target.value)} rows={2} className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm" placeholder="Write a reply..." />
                <div className="flex gap-2">
                  <Button onClick={() => void handleComment(comment.id)}>Reply</Button>
                  <Button variant="secondary" onClick={() => setReplyingToId(null)}>Cancel</Button>
                </div>
              </div>
            ) : null}
          </div>
        ))}

        <div className="space-y-2">
          <textarea value={commentBody} onChange={(event) => setCommentBody(event.target.value)} rows={3} className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm" placeholder="Write a comment..." />
          <Button onClick={() => void handleComment()}>Comment</Button>
        </div>
      </div>
    </Card>
  )
}

export const PostCard = memo(PostCardBase)
