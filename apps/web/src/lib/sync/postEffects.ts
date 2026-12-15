import type { Post } from '../api/posts';
import type { OutboxOp } from '../db/dexie';

export type PostEffect = { postId: string; remove: true } | {
  postId: string; remove: false; isLiked: boolean; likesCount: number;
};

export function interactionTarget(op: OutboxOp): string | undefined {
  if (op.type !== 'post.like' && op.type !== 'post.unlike' && op.type !== 'post.delete') return undefined;
  return typeof op.payload.postId === 'string' ? op.payload.postId : undefined;
}

export function applyPostEffect(posts: Post[], effect: PostEffect, filter: string): Post[] {
  return posts.flatMap((post) => {
    if (post.id !== effect.postId) return [post];
    if (effect.remove || (filter === 'liked' && !effect.isLiked)) return [];
    return [{ ...post, isLiked: effect.isLiked, likesCount: effect.likesCount }];
  });
}

export function settledPostEffect(op: OutboxOp, outcome: 'applied' | 'rejected', result: unknown): PostEffect | undefined {
  const postId = interactionTarget(op);
  if (!postId) return undefined;
  if (outcome === 'rejected') {
    return (result as { code?: string } | undefined)?.code === 'not_found' ? { postId, remove: true } : undefined;
  }
  if (op.type === 'post.delete') return { postId, remove: true };
  const value = result as { isLiked?: unknown; likesCount?: unknown } | undefined;
  if (typeof value?.isLiked !== 'boolean' || typeof value.likesCount !== 'number') return undefined;
  return { postId, remove: false, isLiked: value.isLiked, likesCount: value.likesCount };
}

/** Projectar intenções ainda não resolvidas sem alterar o cache base. */
export function projectPendingPosts(posts: Post[], ops: OutboxOp[], filter: string): Post[] {
  const intents = [...ops].filter((op) => op.status === 'pending' || op.status === 'syncing')
    .sort((a, b) => a.createdAt - b.createdAt);
  return posts.flatMap((post) => {
    let current = post;
    for (const op of intents) {
      if (interactionTarget(op) !== post.id) continue;
      if (op.type === 'post.delete') return [];
      const isLiked = op.type === 'post.like';
      if (current.isLiked !== isLiked) {
        current = { ...current, isLiked, likesCount: Math.max(0, current.likesCount + (isLiked ? 1 : -1)) };
      }
    }
    return filter === 'liked' && !current.isLiked ? [] : [current];
  });
}
