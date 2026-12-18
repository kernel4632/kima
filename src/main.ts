import { createApp } from "vue";
import { applyKimaTheme } from "./utils/theme.ts";
import "./styles/index.scss";
import "./site/theme-transition.scss";
import "./elements.ts";
import App from "./App.vue";

applyKimaTheme();
createApp(App).mount("#app");
