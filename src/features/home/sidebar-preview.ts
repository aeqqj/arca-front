import type { CommunityPost } from "../post/components/communityPost.ts";

export const sampleAnnouncements = [
	{
		id: 1,
		title: "Programming lab moved to Room 204",
		body: "Bring your laptop and the starter files for the arrays exercise.",
	},
	{
		id: 2,
		title: "Peer review sign-ups are open",
		body: "Bring one draft or project you’d like feedback on to the next session.",
	},
];

export const samplePosts = [
	{
		id: 1,
		title: "A worked example of tracing recursion",
		firstName: "Maya",
		lastName: "Santos",
		postTag: "Data Structures & Algorithms",
		upvoteCount: 18,
		content:
			"Start with a three-node tree. Draw a row for each function call and write down its return value before moving back up the stack. This helped me see where the two branches combine.",
	},
	{
		id: 2,
		title: "Web dev lab setup checklist",
		firstName: "Sam",
		lastName: "Reyes",
		postTag: "Web Development I",
		upvoteCount: 12,
		content:
			"Install the project dependencies, then start the dev server from the same folder as package.json. If the default port is busy, use the local URL printed by the dev server.",
	},
	{
		id: 3,
		title: "Why is my LEFT JOIN dropping rows?",
		firstName: "Ana",
		lastName: "Cruz",
		postTag: "Information Management I",
		upvoteCount: 9,
		content:
			"My WHERE clause filtered out rows where the right-hand column was null. Moving that condition into the ON clause kept the unmatched rows from the left table.",
	},
] satisfies (CommunityPost & { title: string })[];
