import { urlLocationHandler } from "./core/router/router.ts";
import { initCustomSelects } from "./shared/components/customSelect.ts";
import { initTopoBackground } from "./shared/components/topoCanvas.ts";
import "./style.css";

document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
`;
initTopoBackground();
initCustomSelects();
urlLocationHandler();
