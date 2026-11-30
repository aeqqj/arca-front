// Only pass authored component templates here. API data is assigned through DOM properties.
export function renderProfileTemplate(host: HTMLElement, markup: string) {
	const range = document.createRange();
	range.selectNodeContents(host);
	host.replaceChildren(range.createContextualFragment(markup));
}
