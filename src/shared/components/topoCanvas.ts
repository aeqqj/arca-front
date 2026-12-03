const CASES: Record<number, [number, number][]> = {
	1: [[3, 2]],
	2: [[2, 1]],
	3: [[3, 1]],
	4: [[0, 1]],
	5: [
		[3, 0],
		[2, 1],
	],
	6: [[0, 2]],
	7: [[3, 0]],
	8: [[3, 0]],
	9: [[0, 2]],
	10: [
		[0, 1],
		[3, 2],
	],
	11: [[0, 1]],
	12: [[3, 1]],
	13: [[2, 1]],
	14: [[3, 2]],
};

const LEVELS = [0.22, 0.28, 0.34, 0.4, 0.46, 0.52, 0.58, 0.64, 0.7, 0.76, 0.82];

function hash3(ix: number, iy: number, iz: number): number {
	let n =
		Math.imul(ix, 374761393) +
		Math.imul(iy, 668265263) +
		Math.imul(iz, 2147483647);
	n = Math.imul(n ^ (n >>> 13), 1274126177);
	return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smooth(t: number): number {
	return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

function noise3(x: number, y: number, z: number): number {
	const ix = Math.floor(x);
	const iy = Math.floor(y);
	const iz = Math.floor(z);
	const fx = smooth(x - ix);
	const fy = smooth(y - iy);
	const fz = smooth(z - iz);

	const n000 = hash3(ix, iy, iz);
	const n100 = hash3(ix + 1, iy, iz);
	const n010 = hash3(ix, iy + 1, iz);
	const n110 = hash3(ix + 1, iy + 1, iz);
	const n001 = hash3(ix, iy, iz + 1);
	const n101 = hash3(ix + 1, iy, iz + 1);
	const n011 = hash3(ix, iy + 1, iz + 1);
	const n111 = hash3(ix + 1, iy + 1, iz + 1);

	return lerp(
		lerp(lerp(n000, n100, fx), lerp(n010, n110, fx), fy),
		lerp(lerp(n001, n101, fx), lerp(n011, n111, fx), fy),
		fz,
	);
}

function fbm(x: number, y: number, z: number): number {
	return (
		0.65 * noise3(x, y, z) +
		0.35 * noise3(x * 2.05 + 7.1, y * 2.05 + 3.7, z * 1.3)
	);
}

let activeRaf = 0;
let initialized = false;

function mountTopoOnHost(host: HTMLElement) {
	if (host.querySelector(":scope > .arca-topo-wrap")) return;
	if (activeRaf) {
		cancelAnimationFrame(activeRaf);
		activeRaf = 0;
	}

	const wrap = document.createElement("div");
	wrap.className = "arca-topo-wrap";
	wrap.setAttribute("aria-hidden", "true");

	const canvas = document.createElement("canvas");
	canvas.className = "arca-topo-canvas";
	wrap.append(canvas);
	host.prepend(wrap);

	const ctx = canvas.getContext("2d");
	if (!ctx) return;

	const reducedMotion = window.matchMedia(
		"(prefers-reduced-motion: reduce)",
	).matches;
	let lastFrame = 0;
	const cols = 68;
	const rows = 46;
	const field = new Float32Array((cols + 1) * (rows + 1));

	const interp = (
		x1: number,
		y1: number,
		v1: number,
		x2: number,
		y2: number,
		v2: number,
		lv: number,
	): [number, number] => {
		const d = v2 - v1;
		const f = Math.abs(d) < 1e-6 ? 0.5 : (lv - v1) / d;
		return [x1 + f * (x2 - x1), y1 + f * (y2 - y1)];
	};

	const draw = (now: number) => {
		if (!canvas.isConnected) {
			activeRaf = 0;
			return;
		}
		if (document.hidden) {
			activeRaf = requestAnimationFrame(draw);
			return;
		}
		if (!reducedMotion && now - lastFrame < 33) {
			activeRaf = requestAnimationFrame(draw);
			return;
		}
		lastFrame = now;

		const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
		const rect = canvas.getBoundingClientRect();
		const cw = Math.max(1, Math.floor(rect.width));
		const ch = Math.max(1, Math.floor(rect.height));
		const targetW = Math.floor(cw * dpr);
		const targetH = Math.floor(ch * dpr);
		if (canvas.width !== targetW || canvas.height !== targetH) {
			canvas.width = targetW;
			canvas.height = targetH;
		}

		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, cw, ch);

		const dx = cw / cols;
		const dy = ch / rows;
		const freq = 0.0046;
		const t = now * 0.000028;
		const driftX = now * 0.000012;

		for (let j = 0; j <= rows; j++) {
			const rowOffset = j * (cols + 1);
			const ny = j * dy * freq;
			for (let i = 0; i <= cols; i++) {
				field[rowOffset + i] = fbm(i * dx * freq + driftX, ny, t);
			}
		}

		ctx.strokeStyle = "rgba(242, 242, 242, 0.032)";
		ctx.lineWidth = 1;
		ctx.beginPath();

		for (let l = 0; l < LEVELS.length; l++) {
			const lv = LEVELS[l];
			for (let j = 0; j < rows; j++) {
				const rowOff = j * (cols + 1);
				const nextOff = (j + 1) * (cols + 1);
				const y = j * dy;
				for (let i = 0; i < cols; i++) {
					const v0 = field[rowOff + i];
					const v1 = field[rowOff + i + 1];
					const v2 = field[nextOff + i + 1];
					const v3 = field[nextOff + i];
					const idx =
						(v0 >= lv ? 8 : 0) |
						(v1 >= lv ? 4 : 0) |
						(v2 >= lv ? 2 : 0) |
						(v3 >= lv ? 1 : 0);
					const pairs = CASES[idx];
					if (!pairs) continue;

					const x = i * dx;
					const pt = (edge: number): [number, number] => {
						if (edge === 0) return interp(x, y, v0, x + dx, y, v1, lv);
						if (edge === 1)
							return interp(x + dx, y, v1, x + dx, y + dy, v2, lv);
						if (edge === 2)
							return interp(x, y + dy, v3, x + dx, y + dy, v2, lv);
						return interp(x, y, v0, x, y + dy, v3, lv);
					};

					for (let k = 0; k < pairs.length; k++) {
						const a = pt(pairs[k][0]);
						const b = pt(pairs[k][1]);
						ctx.moveTo(a[0], a[1]);
						ctx.lineTo(b[0], b[1]);
					}
				}
			}
		}

		ctx.stroke();
		if (!reducedMotion) {
			activeRaf = requestAnimationFrame(draw);
		}
	};

	activeRaf = requestAnimationFrame(draw);
}

export function initTopoBackground() {
	if (initialized || typeof document === "undefined") return;
	initialized = true;

	const sync = () => {
		const host = document.querySelector<HTMLElement>(
			".community-scroll, .arca-auth-canvas, .admin-page-content",
		);
		if (host) mountTopoOnHost(host);
	};

	const app = document.getElementById("app") ?? document.body;
	new MutationObserver(sync).observe(app, { childList: true });
	sync();
}
