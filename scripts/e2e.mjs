// Orquesta la prueba E2E: debe ejecutarse dentro de `firebase emulators:exec` (ver `npm run test:e2e`).
// 1) datos sintéticos  2) servidor de la app apuntando a los emuladores  3) escenarios en navegador  4) limpieza
import { spawn } from 'node:child_process';

const PORT = 5173;
const run = (cmd, args, opts = {}) =>
  new Promise((ok, fail) =>
    spawn(cmd, args, { stdio: 'inherit', ...opts }).on('exit', (c) =>
      c === 0 ? ok() : fail(new Error(`${cmd} ${args.join(' ')} => ${c}`)),
    ),
  );

await run('node', ['scripts/seed.mjs']);
// Las cuentas de los botones «Entrar como…» deben estar bien configuradas (y el admin demo, bloqueado por las reglas).
await run('node', ['scripts/verificar-demo.mjs', '--emulador']);
const vite = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', '--mode', 'emulator', '--port', String(PORT), '--strictPort'],
  {
    env: { ...process.env, VITE_USE_EMULATORS: 'true' },
    stdio: 'ignore',
  },
);
try {
  for (let i = 0; i < 60; i++) {
    if (
      await fetch(`http://localhost:${PORT}`).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    if (i === 59) throw new Error('El servidor de la app no arrancó');
    await new Promise((r) => setTimeout(r, 500));
  }
  await run('node', ['tests/e2e/flujo.mjs'], { env: { ...process.env, APP_URL: `http://localhost:${PORT}` } });
} finally {
  vite.kill(); // proceso único (sin npx de por medio), se detiene limpiamente
}
