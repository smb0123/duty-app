import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base: "./" 는 GitHub Pages의 하위 경로(https://아이디.github.io/저장소/)에서도 동작합니다.
export default defineConfig({ plugins: [react()], base: "./" });
