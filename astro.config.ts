import node from '@astrojs/node';
import { defineConfig } from 'astro/config';

// Eine App im Server-Modus als eigenständiger Node-Server (ADR 0001). HOST und PORT kommen aus der Umgebung.
export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
});
