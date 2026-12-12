# Life App

Personal iPhone PWA: habits, training, finance and Chinese study in one place. All data stays on the phone.

- Live app: https://neilburt5.github.io/life-app/
- Install: open the URL in Safari → Share → **Add to Home Screen**.
- Updates: every push to `main` is deployed by GitHub Actions; the app shows "Nueva versión disponible" → **Actualizar**.

## Development

```bash
npm install
npm run dev      # dev server
npm test         # unit tests
npm run lint
npm run build    # production build
npm run preview  # http://localhost:4173/life-app/
```

## Documentation

- `CLAUDE.md`: working rules and fixed decisions
- `docs/STATUS.md`: phases and current state
- `docs/architecture.md`: layers, modules, data model
- `docs/decisions.md`: decisions and why
