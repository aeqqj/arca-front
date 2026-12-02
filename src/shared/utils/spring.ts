export interface SpringConfig {
	mass?: number;
	tension?: number;
	friction?: number;
	precision?: number;
	velocity?: number;
}

export const SPRING_PRESETS = {
	/** Crisp, snappy UI feedback (buttons, votes, toggles) */
	snappy: { mass: 1, tension: 420, friction: 26 },
	/** Playful bounce with subtle overshoot (toasts, badges, save pop) */
	bouncy: { mass: 1, tension: 340, friction: 17 },
	/** Smooth, restrained settle (modals, page entrances, cropper zoom) */
	gentle: { mass: 1, tension: 220, friction: 24 },
	/** Fast micro-response (press, hover settle) */
	stiff: { mass: 0.8, tension: 520, friction: 30 },
} as const satisfies Record<string, SpringConfig>;

export interface SpringHandle {
	cancel(): void;
}

export function prefersReducedMotion(): boolean {
	return (
		typeof window !== "undefined" &&
		typeof window.matchMedia === "function" &&
		window.matchMedia("(prefers-reduced-motion: reduce)").matches
	);
}

/**
 * Damped harmonic-oscillator spring solver (same mass/tension/friction physics
 * model as react-spring) running on requestAnimationFrame with clamped dt.
 */
export function animateSpring(options: {
	from: number;
	to: number;
	config?: SpringConfig;
	onUpdate: (value: number) => void;
	onComplete?: () => void;
}): SpringHandle {
	const { from, to, onUpdate, onComplete } = options;
	const config: SpringConfig = options.config ?? SPRING_PRESETS.snappy;

	if (prefersReducedMotion() || from === to) {
		onUpdate(to);
		onComplete?.();
		return { cancel() {} };
	}

	const mass = config.mass ?? 1;
	const tension = config.tension ?? 300;
	const friction = config.friction ?? 24;
	const precision = config.precision ?? 0.001;

	let position = from;
	let velocity = config.velocity ?? 0;
	let lastTime = performance.now();
	let rafId = 0;
	let cancelled = false;

	const step = (now: number) => {
		if (cancelled) return;
		// Clamp dt to 32ms and sub-step at 4ms for numerical stability
		const rawDt = Math.min((now - lastTime) / 1000, 0.032);
		lastTime = now;

		const stepSize = 0.004;
		let remaining = rawDt;
		while (remaining > 0) {
			const dt = Math.min(remaining, stepSize);
			const force = -tension * (position - to);
			const damping = -friction * velocity;
			const acceleration = (force + damping) / mass;
			velocity += acceleration * dt;
			position += velocity * dt;
			remaining -= dt;
		}

		const isSettled =
			Math.abs(velocity) < precision &&
			Math.abs(position - to) < precision;

		if (isSettled) {
			onUpdate(to);
			onComplete?.();
			return;
		}

		onUpdate(position);
		rafId = requestAnimationFrame(step);
	};

	rafId = requestAnimationFrame(step);

	return {
		cancel() {
			if (cancelled) return;
			cancelled = true;
			cancelAnimationFrame(rafId);
		},
	};
}

const activeElementSprings = new WeakMap<HTMLElement, SpringHandle>();

function replaceElementSpring(el: HTMLElement, handle: SpringHandle) {
	activeElementSprings.get(el)?.cancel();
	activeElementSprings.set(el, handle);
}

/**
 * Tactile spring pop on an element (e.g. upvote, downvote, bookmark, copy).
 */
export function springPop(
	el: HTMLElement | null | undefined,
	options?: {
		scaleFrom?: number;
		translateY?: number;
		config?: SpringConfig;
	},
): void {
	if (!el || prefersReducedMotion()) return;
	const scaleFrom = options?.scaleFrom ?? 0.84;
	const translateY = options?.translateY ?? 0;
	const config = options?.config ?? SPRING_PRESETS.bouncy;

	const handle = animateSpring({
		from: 0,
		to: 1,
		config,
		onUpdate(t) {
			const scale = scaleFrom + (1 - scaleFrom) * t;
			const y = translateY * (1 - t);
			el.style.transform =
				translateY !== 0
					? `translate3d(0, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`
					: `scale(${scale.toFixed(4)})`;
		},
		onComplete() {
			el.style.transform = "";
		},
	});
	replaceElementSpring(el, handle);
}

/**
 * Spring entrance (opacity + vertical/horizontal glide + subtle scale).
 */
export function springEnter(
	el: HTMLElement | null | undefined,
	options?: {
		x?: number;
		y?: number;
		scale?: number;
		config?: SpringConfig;
		onComplete?: () => void;
	},
): SpringHandle {
	if (!el || prefersReducedMotion()) {
		options?.onComplete?.();
		return { cancel() {} };
	}
	const startX = options?.x ?? 0;
	const startY = options?.y ?? 10;
	const startScale = options?.scale ?? 0.985;
	const config = options?.config ?? SPRING_PRESETS.gentle;

	el.style.willChange = "transform, opacity";
	el.style.opacity = "0";
	el.style.transform = `translate3d(${startX}px, ${startY}px, 0) scale(${startScale})`;

	const handle = animateSpring({
		from: 0,
		to: 1,
		config,
		onUpdate(t) {
			const x = startX * (1 - t);
			const y = startY * (1 - t);
			const scale = startScale + (1 - startScale) * t;
			el.style.opacity = String(Math.max(0, Math.min(1, t * 1.15)));
			el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
		},
		onComplete() {
			el.style.opacity = "";
			el.style.transform = "";
			el.style.willChange = "";
			options?.onComplete?.();
		},
	});
	replaceElementSpring(el, handle);
	return handle;
}

/**
 * Spring exit before removing an element (e.g. toast dismiss).
 */
export function springExit(
	el: HTMLElement | null | undefined,
	options?: {
		x?: number;
		y?: number;
		scale?: number;
		config?: SpringConfig;
		onComplete?: () => void;
	},
): SpringHandle {
	if (!el || prefersReducedMotion()) {
		options?.onComplete?.();
		return { cancel() {} };
	}
	const endX = options?.x ?? 18;
	const endY = options?.y ?? 0;
	const endScale = options?.scale ?? 0.96;
	const config = options?.config ?? SPRING_PRESETS.stiff;

	el.style.willChange = "transform, opacity";
	const handle = animateSpring({
		from: 0,
		to: 1,
		config,
		onUpdate(t) {
			const x = endX * t;
			const y = endY * t;
			const scale = 1 - (1 - endScale) * t;
			el.style.opacity = String(Math.max(0, 1 - t * 1.25));
			el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
		},
		onComplete() {
			el.style.willChange = "";
			options?.onComplete?.();
		},
	});
	replaceElementSpring(el, handle);
	return handle;
}
