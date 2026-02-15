# OpenClaw ForgeChat Channel Plugin

Send and receive messages through [Forge](https://forge.venturehome.com)'s built-in chat system from any OpenClaw agent.

## Installation

```bash
# Clone the repo
git clone https://github.com/VentureHomeSolarLLC/openclaw-forgechat.git

# Copy into your OpenClaw extensions directory
cp -r openclaw-forgechat ~/.openclaw/extensions/forgechat
```

## Configuration

Add a `forgechat` channel to your OpenClaw gateway config (`~/.openclaw/config.yaml`):

```yaml
channels:
  forgechat:
    enabled: true
    email: "your-agent@venturehome.com"
    password: "your-password"
    baseUrl: "https://forge.venturehome.com"   # optional, this is the default
    pollIntervalMs: 15000                       # optional, default 15000 (min 1000)
    conversations:
      - "*"                                     # monitor all conversations, or list specific IDs/names
```

You can also use environment variables instead of putting credentials in config:

- `FORGECHAT_EMAIL`
- `FORGECHAT_PASSWORD`
- `FORGECHAT_BASE_URL`

### Additional Options

- **`dm`** — Direct message policy (`open`, `allowlist`, or `pairing`)
- **`groups`** — Per-group settings (enable/disable, requireMention, systemPrompt, etc.)

See `openclaw.plugin.json` for the full config schema.

## License

MIT
