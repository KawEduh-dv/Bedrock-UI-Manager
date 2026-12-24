// Simula a máquina cheia nos testes unitários (BLD-24), carregado com --import:
//   - prende o laço de eventos por STUDIO_SLOW_LOOP_MS (30 ms por padrão) a cada 10 ms, e timer e
//     resposta de worker chegam atrasados, como quando a suíte roda junto com outras frentes;
//   - com STUDIO_CLOCK_STEP_MS, cada Date.now() anda esse tanto, como se o tempo passasse entre
//     dois passos seguidos do teste.
// Teste que depende de "esperar N ms basta" ou de dois passos caírem no mesmo segundo reprova aqui;
// teste que espera a condição passa.
//
//   node --import ./test/slow-event-loop.mjs --test test/recovery.test.js
const hold = Number(process.env.STUDIO_SLOW_LOOP_MS ?? 30);
if (hold > 0)
  setInterval(() => {
    const until = performance.now() + hold;
    while (performance.now() < until);
  }, 10).unref();
const step = Number(process.env.STUDIO_CLOCK_STEP_MS || 0);
if (step > 0) {
  const now = Date.now;
  let passed = 0;
  Date.now = () => now() + (passed += step);
}
