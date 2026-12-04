/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // 对齐 VS Code Light Modern / Dark Modern 中性灰阶
        slate: {
          50: '#f8f8f8',
          100: '#f3f3f3',
          200: '#e5e5e5',
          300: '#cccccc',
          400: '#9d9d9d',
          500: '#6e7681',
          600: '#454545',
          700: '#333333',
          800: '#252526',
          900: '#1f1f1f',
          950: '#181818'
        },
        // 对齐 VS Code 官方强调色（#0078d4 / #3794ff / #04395e）
        blue: {
          50: '#eef6fc',
          100: '#d7eaf9',
          200: '#b3d7f4',
          300: '#7ebbef',
          400: '#3794ff',
          500: '#0078d4',
          600: '#0078d4',
          700: '#005fb8',
          800: '#004c94',
          900: '#04395e',
          950: '#022238'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace']
      }
    },
  },
  plugins: [],
}