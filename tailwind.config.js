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
        // 对齐 Apple iOS 18 HIG 中性灰阶（浅色分组灰 / 暗黑 OLED 纯黑分层）
        slate: {
          50: '#F2F2F7',
          100: '#E5E5EA',
          200: '#D1D1D6',
          300: '#C7C7CC',
          400: '#8E8E93',
          500: '#6C6C70',
          600: '#48484A',
          700: '#38383A',
          800: '#1C1C1E',
          900: '#141416',
          950: '#000000'
        },
        // 对齐 Apple System Blue（#007AFF / 暗黑 #0A84FF）
        blue: {
          50: '#EBF5FF',
          100: '#D6EBFF',
          200: '#ADD6FF',
          300: '#66B2FF',
          400: '#0A84FF',
          500: '#007AFF',
          600: '#007AFF',
          700: '#0066D6',
          800: '#0051A8',
          900: '#003875',
          950: '#002247'
        },
        // 对齐 Apple iOS 18 System Indigo (#5856D6 / #5E5CE6)
        indigo: {
          50: '#EEEEFC',
          100: '#DCDCF9',
          200: '#B8B8F2',
          300: '#9190EA',
          400: '#5E5CE6',
          500: '#5856D6',
          600: '#5856D6',
          700: '#4543B8',
          800: '#353491',
          900: '#27266E',
          950: '#171645'
        },
        // 对齐 Apple iOS 18 System Purple (#AF52DE / #BF5AF2)
        purple: {
          50: '#F7ECFC',
          100: '#EED9FA',
          200: '#DCB3F4',
          300: '#CA8CEE',
          400: '#BF5AF2',
          500: '#AF52DE',
          600: '#AF52DE',
          700: '#8F3BB8',
          800: '#722D94',
          900: '#53206D',
          950: '#311142'
        },
        // 对齐 Apple iOS 18 System Orange (#FF9500 / #FF9F0A)
        amber: {
          50: '#FFF4E5',
          100: '#FFE8CC',
          200: '#FFD099',
          300: '#FFB866',
          400: '#FF9F0A',
          500: '#FF9500',
          600: '#E08200',
          700: '#B86A00',
          800: '#8F5200',
          900: '#663A00',
          950: '#3D2200'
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