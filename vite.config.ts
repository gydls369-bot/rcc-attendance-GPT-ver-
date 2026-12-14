import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
const repository = process.env.GITHUB_REPOSITORY?.split('/')[1];
const owner = process.env.GITHUB_REPOSITORY?.split('/')[0];
const base = repository && owner && repository !== `${owner}.github.io` ? `/${repository}/` : '/';
export default defineConfig({ base, plugins: [react(), tailwindcss()] });
