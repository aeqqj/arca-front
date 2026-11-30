import { TLSSocket } from "node:tls";
import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), "ARCA_");
	return {
		plugins: [tailwindcss()],
		appType: "spa",
		server: {
			proxy: {
				"/api": {
					target:
						env.ARCA_API_PROXY_TARGET || "http://localhost:20255",
					changeOrigin: true,
					configure(proxy) {
						proxy.on("proxyReq", (outgoing, incoming) => {
							const { host, origin } = incoming.headers;
							const scheme =
								incoming.socket instanceof TLSSocket
									? "https"
									: "http";
							// Forward same-origin browser requests as server-to-server calls.
							if (host && origin === `${scheme}://${host}`) {
								outgoing.removeHeader("origin");
							}
						});
					},
				},
			},
		},
	};
});
