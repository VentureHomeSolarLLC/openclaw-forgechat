import type { OpenClawPluginApi } from "openclaw/plugin-sdk";
import { emptyPluginConfigSchema } from "openclaw/plugin-sdk";
import { forgechatPlugin, forgechatDock } from "./src/channel.js";
import { setForgeChatRuntime } from "./src/runtime.js";

const plugin = {
  id: "forgechat",
  name: "ForgeChat",
  description: "OpenClaw ForgeChat channel plugin — native Forge messaging",
  configSchema: emptyPluginConfigSchema(),
  register(api: OpenClawPluginApi) {
    setForgeChatRuntime(api.runtime);
    api.registerChannel({ plugin: forgechatPlugin, dock: forgechatDock });
  },
};

export default plugin;
