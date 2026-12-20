import { createApp } from "vue";
import { applyKimaTheme } from "./utils/theme.ts";
import { applyMotion } from "./utils/motion.ts";
import "./styles/index.scss";

import "./elements.ts";
import App from "./App.vue";

applyKimaTheme();
applyMotion();
createApp(App).mount("#app");
