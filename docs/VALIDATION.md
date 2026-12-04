# Validation checklist

At packaging time all 19 dependency-free unit tests passed, and Node syntax checks passed for backend JavaScript and Vite configuration in the generation environment. npm registry DNS is unavailable and Docker is absent, so the full frontend build, Supertest suite, real database integration and Ollama model execution must be verified locally. No benchmark timing or screenshot is fabricated.

- [ ] npm install succeeds; commit package-lock.json.
- [ ] npm test passes.
- [ ] npm run test:api passes.
- [ ] npm run build passes.
- [ ] Demo login, six screens, chart, search, pagination, history and acknowledgement work.
- [ ] Socket connected indicator and refresh update live counts.
- [ ] Database mode connects to both stores; restart and verify data persistence.
- [ ] Ollama mode shows ollama-router in assistant; disable Ollama and verify rules mode.
- [ ] Bulk seed and benchmark succeed; record actual row count/timings.
- [ ] Test incorrect login, missing token, invalid query and unsupported assistant prompts.
- [ ] Check responsive UI on mobile viewport.
- [ ] Replace default credentials before any non-local deployment.
