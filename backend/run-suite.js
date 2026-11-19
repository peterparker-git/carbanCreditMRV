import { spawn } from 'child_process';
import path from 'path';

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // Server not ready yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server did not respond at ${url} within ${timeoutMs}ms`);
}

function runScript(scriptPath) {
  return new Promise((resolve, reject) => {
    const proc = spawn('node', [scriptPath], { stdio: 'inherit' });
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Script ${scriptPath} exited with code ${code}`));
    });
  });
}

async function main() {
  console.log('Starting backend server for test suite...');
  const server = spawn('node', ['server.js'], {
    cwd: path.resolve('.'),
    stdio: 'inherit'
  });

  server.on('error', (err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });

  try {
    await waitForServer('http://localhost:5000/api/health');
    console.log('Server is healthy and ready.\n');

    console.log('>>> RUNNING TEST 1: DAY 7A AUTH & AUTHORIZATION TESTS <<<');
    await runScript('test-auth-day7a.js');

    console.log('\n>>> RUNNING TEST 2: DAY 7B EXHAUSTIVE ENDPOINT & HARDENING TESTS <<<');
    await runScript('test-day7b-endpoints.js');

    console.log('\n>>> RUNNING TEST 3: DAY 6 REGRESSION TESTS <<<');
    await runScript('test-day6.js');

    console.log('\n>>> RUNNING TEST 4: DAY 8 GIS LOCATION & POINT-IN-POLYGON TESTS <<<');
    await runScript('test-day8-location.js');

    console.log('\n=============================================');
    console.log('🎉 ALL INTEGRATION & REGRESSION TESTS PASSED!');
    console.log('=============================================');
  } finally {
    console.log('\nStopping backend server...');
    server.kill();
  }
}

main().catch((err) => {
  console.error('\nSuite failed:', err);
  process.exit(1);
});

