import { renderPostsScreen } from "../posts/posts-screen.ts";

export function AdminPendingPostsPage() {
	renderPostsScreen(true);
}
