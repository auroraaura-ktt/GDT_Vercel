import PostCard from "./PostCard";
import "./PostList.css";

function PostSkeleton() {
  return (
    <article className="feed-post-skeleton" aria-hidden="true">
      <div className="feed-post-skeleton-header">
        <span className="feed-post-skeleton-avatar" />
        <div className="feed-post-skeleton-heading">
          <span className="feed-post-skeleton-line" />
          <span className="feed-post-skeleton-line short" />
        </div>
      </div>
      <div className="feed-post-skeleton-copy">
        <span className="feed-post-skeleton-line" />
        <span className="feed-post-skeleton-line" />
        <span className="feed-post-skeleton-line short" />
      </div>
      <div className="feed-post-skeleton-media" />
      <div className="feed-post-skeleton-actions">
        <span className="feed-post-skeleton-action" />
        <span className="feed-post-skeleton-action" />
        <span className="feed-post-skeleton-action" />
      </div>
    </article>
  );
}

export default function PostList({ posts = [], isLoading = false, onPostUpdated, onPostDeleted }) {
  if (posts.length === 0) {
    if (isLoading) {
      return (
        <div className="post-list-loading" role="status" aria-label="Loading feed posts">
          <span className="sr-only">Loading feed posts</span>
          {[0, 1, 2].map((item) => <PostSkeleton key={item} />)}
        </div>
      );
    }

    return (
      <div className="post-list-empty">
        No posts available yet.
      </div>
    );
  }

  return (
    <>
      {isLoading && (
        <div className="feed-post-refreshing" role="status">
          <span className="loading-spinner" aria-hidden="true" />
          Refreshing posts
        </div>
      )}
      <div className="post-list">
        {posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onPostUpdated={onPostUpdated}
            onPostDeleted={onPostDeleted}
          />
        ))}
      </div>
    </>
  );
}
