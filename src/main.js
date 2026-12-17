import { createApp } from "vue";
import { applyKimaTheme } from "./utils/theme.js";
import "./styles/index.scss";
import "./site/theme-transition.scss";
import "./elements.js";
import App from "./App.vue";

applyKimaTheme();
createApp(App).mount("#app");
