import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import { dragScrollDirective } from './directives/dragScroll'

const app = createApp(App)
app.directive('drag-scroll', dragScrollDirective)
app.mount('#app')

const splash = document.getElementById('app-boot-splash')
if (splash) {
  requestAnimationFrame(() => {
    splash.classList.add('fade-out')
    setTimeout(() => splash.remove(), 260)
  })
}
