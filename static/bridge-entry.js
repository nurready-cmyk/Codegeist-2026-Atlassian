// Сборка `npm run build` кладёт это в static/app/bridge.js: дашборд ждёт глобальный `bridge`.
import { invoke } from '@forge/bridge';

window.bridge = { invoke };
